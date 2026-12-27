import type { VercelRequest, VercelResponse } from '@vercel/node';
import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';
import getRawBody from 'raw-body';
import { recordWebhookAudit } from './_webhookAudit.js';
import { sendTransactionalBillingEmail } from './_notifications.js';

// IMPORTANT: Webhooks require the raw body to verify the cryptographic signature
export const config = {
  api: { bodyParser: false },
};

function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) {
    throw new Error('STRIPE_SECRET_KEY is not configured');
  }
  return new Stripe(key);
}

function getSupabase() {
  const url = process.env.VITE_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error('Supabase server credentials not configured');
  }
  return createClient(url, key);
}

interface StripeFulfillmentTier {
  credits: number;
  targetPlan: 'pro' | 'team' | null;
}

const STRIPE_FULFILLMENT_TIERS: Record<string, StripeFulfillmentTier & { label: string }> = {
  credit_topup_mini: { credits: 200, targetPlan: null, label: '200 AI Credit Top-Up' },
  credit_pack: { credits: 1000, targetPlan: null, label: '1,000 AI Credit Pack' },
  credit_topup_bulk: { credits: 2500, targetPlan: null, label: '2,500 AI Credit Bulk Pack' },
  pro_monthly: { credits: 500, targetPlan: 'pro', label: 'Studio Pro (Monthly)' },
  pro_annual: { credits: 6000, targetPlan: 'pro', label: 'Studio Pro (Annual)' },
  team_monthly: { credits: 2000, targetPlan: 'team', label: 'Team Studio (Monthly)' },
  team_annual: { credits: 24000, targetPlan: 'team', label: 'Team Studio (Annual)' },
};

function resolveTierFromPriceId(priceId: string | null | undefined): {
  tierType: string;
  tier: StripeFulfillmentTier;
} | null {
  if (!priceId) {
    return null;
  }
  const mappings: Array<[string, string | undefined]> = [
    ['pro_monthly', process.env.STRIPE_PRO_MONTHLY_PRICE_ID],
    ['pro_annual', process.env.STRIPE_PRO_ANNUAL_PRICE_ID],
    ['team_monthly', process.env.STRIPE_TEAM_MONTHLY_PRICE_ID],
    ['team_annual', process.env.STRIPE_TEAM_ANNUAL_PRICE_ID],
  ];
  for (const [tierType, envVal] of mappings) {
    if (envVal && envVal.trim() === priceId.trim()) {
      return { tierType, tier: STRIPE_FULFILLMENT_TIERS[tierType] };
    }
  }
  return null;
}

async function upsertSubscriptionForUser(
  supabase: any,
  userId: string,
  patch: Record<string, unknown>
): Promise<{ error: any }> {
  const table = supabase.from('user_subscriptions');
  if (typeof table.upsert === 'function') {
    return table.upsert({ user_id: userId, ...patch }, { onConflict: 'user_id' });
  }
  return table.update(patch).eq('user_id', userId);
}

async function syncProfilePlan(
  supabase: any,
  target: { userId?: string | null; stripeCustomerId?: string | null },
  plan: 'free' | 'pro' | 'team'
): Promise<void> {
  try {
    let resolvedUserId = target.userId || null;
    if (!resolvedUserId && target.stripeCustomerId) {
      const subTable = supabase.from('user_subscriptions');
      if (typeof subTable?.select === 'function') {
        const res = await subTable.select('user_id').eq('stripe_customer_id', target.stripeCustomerId).maybeSingle?.();
        resolvedUserId = res?.data?.user_id || null;
      }
    }
    if (!resolvedUserId) {
      return;
    }
    const profilesTable = supabase.from('profiles');
    if (typeof profilesTable?.update === 'function') {
      const { error } = await profilesTable.update({ plan }).eq('id', resolvedUserId);
      if (error) {
        console.error('Stripe profiles.plan sync failed:', error);
      }
    }
  } catch (err) {
    console.error('Stripe profiles.plan sync threw:', err);
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const sig = req.headers['stripe-signature'] as string;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    console.error('STRIPE_WEBHOOK_SECRET is not configured');
    return res.status(500).json({ error: 'Webhook not configured' });
  }

  let stripe: Stripe;
  let supabase: ReturnType<typeof getSupabase>;
  try {
    stripe = getStripe();
    supabase = getSupabase();
  } catch (err) {
    console.error('Stripe webhook misconfigured:', err);
    return res.status(500).json({ error: 'Webhook not configured' });
  }

  let event: Stripe.Event;

  try {
    const rawBody = await getRawBody(req);
    // Verify the webhook is actually from Stripe
    event = stripe.webhooks.constructEvent(rawBody, sig, webhookSecret);
  } catch (err: any) {
    console.error('Webhook signature verification failed.', err.message);
    return res.status(400).json({ error: 'Invalid webhook signature' });
  }

  // Handle the event
  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session;

        // Retrieve the userId and tier we passed in the metadata during checkout
        const userId = session.metadata?.userId;
        const tierType = session.metadata?.type;
        const tier = tierType && tierType in STRIPE_FULFILLMENT_TIERS ? STRIPE_FULFILLMENT_TIERS[tierType] : null;

        if (userId && session.payment_status === 'paid' && tier) {
          // Verify non-zero paid amount before crediting or upgrading plan
          const minStripeAmount = Number(process.env.STRIPE_MIN_CREDIT_PACK_AMOUNT || 100);
          const amountTotal = typeof session.amount_total === 'number' ? session.amount_total : 0;
          if (amountTotal < minStripeAmount) {
            console.error('Stripe payment amount below expected threshold', {
              amountTotal,
              minStripeAmount,
              sessionId: session.id,
              userId,
              tierType,
            });
            return res.status(400).json({ error: 'Invalid payment amount' });
          }

          // Idempotency guard: claim this event id and credit atomically in one RPC.
          const { data: result, error } = await supabase.rpc('apply_paid_event_credits', {
            p_idempotency_key: `stripe:${event.id}`,
            p_provider: 'stripe',
            p_event_type: event.type,
            p_reference_id: session.id,
            p_user_id: userId,
            p_credits: tier.credits,
          });

          if (error) {
            await recordWebhookAudit(supabase, {
              provider: 'stripe',
              eventId: event.id,
              eventType: event.type,
              referenceId: session.id,
              userId,
              credits: tier.credits,
              status: 'failed',
              errorMessage: error.message,
              payload: { sessionId: session.id, tierType },
            });
            console.error('Stripe credit RPC failed:', error.message);
            throw error;
          }

          await recordWebhookAudit(supabase, {
            provider: 'stripe',
            eventId: event.id,
            eventType: event.type,
            referenceId: session.id,
            userId,
            credits: tier.credits,
            status: result === 'credited' ? 'credited' : 'duplicate',
            payload: { sessionId: session.id, tierType },
          });

          if (result === 'credited') {
            const stripeCustomerId = typeof session.customer === 'string' && session.customer ? session.customer : null;
            const stripeSubscriptionId =
              typeof session.subscription === 'string' && session.subscription ? session.subscription : null;

            if (tier.targetPlan) {
              const subPatch: Record<string, unknown> = {
                plan_id: tier.targetPlan,
                plan: tier.targetPlan,
                status: 'active',
              };
              if (stripeCustomerId) {
                subPatch.stripe_customer_id = stripeCustomerId;
              }
              if (stripeSubscriptionId) {
                subPatch.stripe_subscription_id = stripeSubscriptionId;
              }
              const { error: subErr } = await upsertSubscriptionForUser(supabase, userId, subPatch);
              if (subErr) {
                console.error('Stripe subscription upsert failed:', subErr);
              }
              await syncProfilePlan(supabase, { userId }, tier.targetPlan);
            } else if (stripeCustomerId) {
              await upsertSubscriptionForUser(supabase, userId, { stripe_customer_id: stripeCustomerId });
            }
            const customerEmail = session.customer_details?.email || session.customer_email || null;
            await sendTransactionalBillingEmail({
              to: customerEmail,
              subject: `Kreathief Receipt: ${tier.label}`,
              headline: `Thank you for upgrading to ${tier.label}`,
              body: `We have added ${tier.credits.toLocaleString()} AI credits to your Kreathief studio account (reference: ${session.id}). You can manage your plan anytime from Profile > Manage Billing.`,
              ctaLabel: 'Open Kreathief Studio',
              ctaUrl: 'https://www.kreathief.com/editor',
            });
            console.log(`Successfully added ${tier.credits} credits (${tierType}) to user ${userId}`);
          } else {
            console.log(`Skipping duplicate Stripe event ${event.id} for user ${userId}`);
          }
        }
        break;
      }
      case 'invoice.paid': {
        const invoice = event.data.object as Stripe.Invoice & {
          billing_reason?: string | null;
          subscription?: string | { id?: string } | null;
          subscription_details?: { metadata?: Record<string, string> } | null;
          parent?: { subscription_details?: { metadata?: Record<string, string>; subscription?: string } } | null;
        };

        // Do NOT double-credit initial subscription creation (already fulfilled by checkout.session.completed)
        if (invoice.billing_reason === 'subscription_create') {
          break;
        }

        const amountPaid = typeof invoice.amount_paid === 'number' ? invoice.amount_paid : 0;
        if (amountPaid <= 0) {
          break;
        }

        const stripeCustomerId = typeof invoice.customer === 'string' ? invoice.customer : invoice.customer?.id || null;
        const stripeSubscriptionId =
          typeof invoice.subscription === 'string'
            ? invoice.subscription
            : invoice.subscription?.id || invoice.parent?.subscription_details?.subscription || null;

        const firstLine = (invoice.lines?.data?.[0] as any) || null;
        const subMeta: Record<string, string> = {
          ...(firstLine?.metadata || {}),
          ...(invoice.subscription_details?.metadata || {}),
          ...(invoice.parent?.subscription_details?.metadata || {}),
        };

        let userId: string | null = subMeta.userId || null;
        let storedPlanId: string | null = null;

        if ((!userId || !subMeta.type) && stripeCustomerId) {
          const subTable = supabase.from('user_subscriptions') as any;
          if (typeof subTable?.select === 'function') {
            const lookup = await subTable
              .select('user_id, plan_id, plan')
              .eq('stripe_customer_id', stripeCustomerId)
              .maybeSingle?.();
            if (lookup?.data) {
              userId = userId || lookup.data.user_id || null;
              storedPlanId = lookup.data.plan_id || lookup.data.plan || null;
            }
          }
        }

        let resolvedTierType: string | null =
          subMeta.type && subMeta.type in STRIPE_FULFILLMENT_TIERS ? subMeta.type : null;
        let resolvedTier: StripeFulfillmentTier | null = resolvedTierType
          ? STRIPE_FULFILLMENT_TIERS[resolvedTierType]
          : null;

        if (!resolvedTier) {
          const linePriceId =
            firstLine?.price?.id || firstLine?.pricing?.price_details?.price || firstLine?.plan?.id || null;
          const byPrice = resolveTierFromPriceId(linePriceId);
          if (byPrice) {
            resolvedTierType = byPrice.tierType;
            resolvedTier = byPrice.tier;
          }
        }

        if (!resolvedTier && storedPlanId) {
          const normalized = storedPlanId.toLowerCase();
          const interval = firstLine?.price?.recurring?.interval || firstLine?.plan?.interval;
          if (normalized === 'team') {
            resolvedTierType = interval === 'year' ? 'team_annual' : 'team_monthly';
            resolvedTier = STRIPE_FULFILLMENT_TIERS[resolvedTierType];
          } else if (normalized === 'pro') {
            resolvedTierType = interval === 'year' ? 'pro_annual' : 'pro_monthly';
            resolvedTier = STRIPE_FULFILLMENT_TIERS[resolvedTierType];
          }
        }

        if (!userId || !resolvedTier || !resolvedTier.targetPlan) {
          console.warn('Stripe invoice.paid renewal could not resolve user or plan tier', {
            invoiceId: invoice.id,
            stripeCustomerId,
            billingReason: invoice.billing_reason,
          });
          break;
        }

        const { data: result, error } = await supabase.rpc('apply_paid_event_credits', {
          p_idempotency_key: `stripe:invoice.paid:${invoice.id}`,
          p_provider: 'stripe',
          p_event_type: event.type,
          p_reference_id: invoice.id,
          p_user_id: userId,
          p_credits: resolvedTier.credits,
        });

        if (error) {
          await recordWebhookAudit(supabase, {
            provider: 'stripe',
            eventId: event.id,
            eventType: event.type,
            referenceId: invoice.id,
            userId,
            credits: resolvedTier.credits,
            status: 'failed',
            errorMessage: error.message,
            payload: { invoiceId: invoice.id, stripeCustomerId, tierType: resolvedTierType },
          });
          console.error('Stripe renewal credit RPC failed:', error.message);
          throw error;
        }

        await recordWebhookAudit(supabase, {
          provider: 'stripe',
          eventId: event.id,
          eventType: event.type,
          referenceId: invoice.id,
          userId,
          credits: resolvedTier.credits,
          status: result === 'credited' ? 'credited' : 'duplicate',
          payload: { invoiceId: invoice.id, stripeCustomerId, tierType: resolvedTierType },
        });

        if (result === 'credited') {
          const periodEndUnix = firstLine?.period?.end || invoice.period_end;
          const subPatch: Record<string, unknown> = {
            plan_id: resolvedTier.targetPlan,
            plan: resolvedTier.targetPlan,
            status: 'active',
          };
          if (stripeCustomerId) {
            subPatch.stripe_customer_id = stripeCustomerId;
          }
          if (stripeSubscriptionId) {
            subPatch.stripe_subscription_id = stripeSubscriptionId;
          }
          if (typeof periodEndUnix === 'number' && Number.isFinite(periodEndUnix) && periodEndUnix > 0) {
            subPatch.current_period_end = new Date(periodEndUnix * 1000).toISOString();
          }
          const { error: subErr } = await upsertSubscriptionForUser(supabase, userId, subPatch);
          if (subErr) {
            console.error('Stripe renewal subscription upsert failed:', subErr);
          }
          await syncProfilePlan(supabase, { userId }, resolvedTier.targetPlan);
          const renewalEmail = invoice.customer_email || null;
          const renewalLabel =
            resolvedTierType && resolvedTierType in STRIPE_FULFILLMENT_TIERS
              ? STRIPE_FULFILLMENT_TIERS[resolvedTierType].label
              : `Kreathief ${resolvedTier.targetPlan.toUpperCase()}`;
          await sendTransactionalBillingEmail({
            to: renewalEmail,
            subject: `Kreathief Renewal Receipt: ${renewalLabel}`,
            headline: `Your ${renewalLabel} plan has renewed`,
            body: `We have added ${resolvedTier.credits.toLocaleString()} AI credits to your Kreathief studio account (invoice: ${invoice.id}).`,
            ctaLabel: 'Open Kreathief Studio',
            ctaUrl: 'https://www.kreathief.com/editor',
          });
          console.log(`Renewed ${resolvedTierType} (+${resolvedTier.credits} credits) for user ${userId}`);
        }
        break;
      }
      case 'customer.subscription.deleted': {
        const subscription = event.data.object as Stripe.Subscription;
        const metaUserId = subscription.metadata?.userId;
        const stripeCustomerId =
          typeof subscription.customer === 'string' ? subscription.customer : subscription.customer?.id;

        if (metaUserId) {
          const { error: cancelErr } = await supabase
            .from('user_subscriptions')
            .update({ plan_id: 'free', plan: 'free', status: 'canceled' })
            .eq('user_id', metaUserId);
          if (cancelErr) {
            console.error('Stripe subscription cancellation update failed:', cancelErr);
          }
          await syncProfilePlan(supabase, { userId: metaUserId }, 'free');
        } else if (stripeCustomerId) {
          const { error: cancelErr } = await supabase
            .from('user_subscriptions')
            .update({ plan_id: 'free', plan: 'free', status: 'canceled' })
            .eq('stripe_customer_id', stripeCustomerId);
          if (cancelErr) {
            console.error('Stripe subscription cancellation update failed:', cancelErr);
          }
          await syncProfilePlan(supabase, { stripeCustomerId }, 'free');
        }
        break;
      }
      case 'invoice.payment_failed': {
        const invoice = event.data.object as Stripe.Invoice;
        const stripeCustomerId = typeof invoice.customer === 'string' ? invoice.customer : invoice.customer?.id;
        if (stripeCustomerId) {
          const { error: pastDueErr } = await supabase
            .from('user_subscriptions')
            .update({ status: 'past_due' })
            .eq('stripe_customer_id', stripeCustomerId);
          if (pastDueErr) {
            console.error('Stripe invoice.payment_failed update failed:', pastDueErr);
          }
          await sendTransactionalBillingEmail({
            to: invoice.customer_email || null,
            subject: 'Action required: Your Kreathief payment failed',
            headline: 'We could not process your recent Kreathief payment',
            body: 'Your subscription is currently marked past due. Please update your payment method in Profile > Manage Billing to keep your Pro credits and features active.',
            ctaLabel: 'Update Payment Method',
            ctaUrl: 'https://www.kreathief.com/dashboard',
          });
          await recordWebhookAudit(supabase, {
            provider: 'stripe',
            eventId: event.id,
            eventType: event.type,
            referenceId: invoice.id,
            status: pastDueErr ? 'failed' : 'received',
            errorMessage: pastDueErr?.message || null,
            payload: { stripeCustomerId, invoiceId: invoice.id },
          });
        }
        break;
      }
      case 'charge.refunded': {
        const charge = event.data.object as Stripe.Charge & { invoice?: string | { id?: string } | null };
        const stripeCustomerId = typeof charge.customer === 'string' ? charge.customer : charge.customer?.id;
        const meta = (charge.metadata || {}) as Record<string, string | undefined>;
        const metaType = (meta.type || '').toLowerCase();
        const metaPlan = (meta.plan || '').toLowerCase();
        const hasInvoice = Boolean(charge.invoice);
        const isCreditPackRefund =
          !hasInvoice &&
          (metaType === 'credit_pack' ||
            (Number(meta.credits) > 0 && metaPlan !== 'pro' && metaPlan !== 'team' && metaPlan !== 'enterprise'));

        if (charge.refunded === true && (stripeCustomerId || meta.userId)) {
          if (isCreditPackRefund) {
            const packCredits =
              Number(meta.credits) > 0 ? Number(meta.credits) : STRIPE_FULFILLMENT_TIERS.credit_pack.credits;
            const clawbackCredits =
              typeof charge.amount === 'number' && charge.amount > 0 && typeof charge.amount_refunded === 'number'
                ? Math.min(packCredits, Math.round((packCredits * charge.amount_refunded) / charge.amount))
                : packCredits;

            let targetUserId = meta.userId || null;
            let currentBalance = 0;
            const subTable = supabase.from('user_subscriptions') as any;
            if (typeof subTable?.select === 'function') {
              const lookup = targetUserId
                ? await subTable.select('user_id, ai_credits_balance').eq('user_id', targetUserId).maybeSingle?.()
                : stripeCustomerId
                  ? await subTable
                      .select('user_id, ai_credits_balance')
                      .eq('stripe_customer_id', stripeCustomerId)
                      .maybeSingle?.()
                  : null;
              if (lookup?.data) {
                targetUserId = targetUserId || lookup.data.user_id || null;
                currentBalance = Number(lookup.data.ai_credits_balance || 0);
              }
            }

            let refundErr: { message?: string } | null = null;
            let isDuplicateRefund = false;
            if (targetUserId) {
              // Claim idempotency key first so replayed Stripe refund webhooks never double-clawback credits.
              const ledgerTable = supabase.from('processed_webhook_events') as any;
              if (typeof ledgerTable?.insert === 'function') {
                const { error: claimErr } = await ledgerTable.insert({
                  idempotency_key: `stripe:charge.refunded:${event.id}`,
                  provider: 'stripe',
                  event_type: event.type,
                  reference_id: charge.id,
                  user_id: targetUserId,
                  credits: -clawbackCredits,
                });
                if (claimErr) {
                  if (claimErr.code === '23505' || /duplicate/i.test(String(claimErr.message || ''))) {
                    isDuplicateRefund = true;
                  } else {
                    console.error('Stripe credit-pack refund idempotency insert failed:', claimErr);
                  }
                }
              }

              if (!isDuplicateRefund) {
                const nextBalance = Math.max(0, currentBalance - clawbackCredits);
                const { error } = await supabase
                  .from('user_subscriptions')
                  .update({ ai_credits_balance: nextBalance })
                  .eq('user_id', targetUserId);
                refundErr = error;
              }
            }
            if (refundErr) {
              console.error('Stripe credit-pack refund credit clawback failed:', refundErr);
            }
            await recordWebhookAudit(supabase, {
              provider: 'stripe',
              eventId: event.id,
              eventType: event.type,
              referenceId: charge.id,
              userId: targetUserId,
              credits: isDuplicateRefund ? 0 : -clawbackCredits,
              status: refundErr ? 'failed' : isDuplicateRefund ? 'duplicate' : 'received',
              errorMessage: refundErr?.message || null,
              payload: {
                stripeCustomerId,
                chargeId: charge.id,
                amountRefunded: charge.amount_refunded,
                refundType: 'credit_pack',
              },
            });
          } else if (stripeCustomerId) {
            const { error: refundErr } = await supabase
              .from('user_subscriptions')
              .update({ plan_id: 'free', plan: 'free', status: 'canceled' })
              .eq('stripe_customer_id', stripeCustomerId);
            if (refundErr) {
              console.error('Stripe charge.refunded update failed:', refundErr);
            }
            await syncProfilePlan(supabase, { stripeCustomerId }, 'free');
            await recordWebhookAudit(supabase, {
              provider: 'stripe',
              eventId: event.id,
              eventType: event.type,
              referenceId: charge.id,
              status: refundErr ? 'failed' : 'received',
              errorMessage: refundErr?.message || null,
              payload: {
                stripeCustomerId,
                chargeId: charge.id,
                amountRefunded: charge.amount_refunded,
                refundType: 'subscription',
              },
            });
          }
        }
        break;
      }
      case 'customer.subscription.updated': {
        const sub = event.data.object as Stripe.Subscription;
        const stripeCustomerId = typeof sub.customer === 'string' ? sub.customer : sub.customer?.id;
        if (stripeCustomerId) {
          const rawStatus = sub.status || 'active';
          const mappedStatus =
            rawStatus === 'canceled' || rawStatus === 'unpaid' || rawStatus === 'incomplete_expired'
              ? 'canceled'
              : rawStatus === 'past_due'
                ? 'past_due'
                : 'active';
          const targetPlanFromMeta = (sub.metadata?.targetPlan || '').toLowerCase();
          const periodEndUnix = (sub as any).current_period_end;
          const periodEndIso =
            typeof periodEndUnix === 'number' && periodEndUnix > 0
              ? new Date(periodEndUnix * 1000).toISOString()
              : undefined;
          const updatePatch: Record<string, unknown> = {
            status: mappedStatus,
            cancel_at_period_end: Boolean(sub.cancel_at_period_end),
            ...(periodEndIso ? { current_period_end: periodEndIso } : {}),
          };
          if (mappedStatus === 'canceled') {
            updatePatch.plan_id = 'free';
            updatePatch.plan = 'free';
          } else if (targetPlanFromMeta === 'pro' || targetPlanFromMeta === 'team') {
            updatePatch.plan_id = targetPlanFromMeta;
            updatePatch.plan = targetPlanFromMeta;
          }
          const { error: updateErr } = await supabase
            .from('user_subscriptions')
            .update(updatePatch)
            .eq('stripe_customer_id', stripeCustomerId);
          if (updateErr) {
            console.error('Stripe customer.subscription.updated DB sync failed:', updateErr);
          }
          if (mappedStatus === 'canceled') {
            await syncProfilePlan(supabase, { stripeCustomerId }, 'free');
          } else if (targetPlanFromMeta === 'pro' || targetPlanFromMeta === 'team') {
            await syncProfilePlan(supabase, { stripeCustomerId }, targetPlanFromMeta);
          }
          await recordWebhookAudit(supabase, {
            provider: 'stripe',
            eventId: event.id,
            eventType: event.type,
            referenceId: sub.id,
            status: updateErr ? 'failed' : 'received',
            errorMessage: updateErr?.message || null,
            payload: {
              stripeCustomerId,
              subscriptionId: sub.id,
              status: mappedStatus,
              cancelAtPeriodEnd: Boolean(sub.cancel_at_period_end),
            },
          });
        }
        break;
      }
      default:
        console.log(`Unhandled event type ${event.type}`);
    }

    return res.json({ received: true });
  } catch (err: any) {
    console.error('Webhook handler failed:', err);
    return res.status(500).json({ error: 'Webhook handler failed' });
  }
}
