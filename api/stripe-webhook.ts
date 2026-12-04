import type { VercelRequest, VercelResponse } from '@vercel/node';
import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';
import getRawBody from 'raw-body';
import { recordWebhookAudit } from './_webhookAudit.js';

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

const STRIPE_FULFILLMENT_TIERS: Record<string, StripeFulfillmentTier> = {
  credit_pack: { credits: 1000, targetPlan: null },
  pro_monthly: { credits: 500, targetPlan: 'pro' },
  pro_annual: { credits: 6000, targetPlan: 'pro' },
  team_monthly: { credits: 2000, targetPlan: 'team' },
  team_annual: { credits: 24000, targetPlan: 'team' },
};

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
  let supabase: ReturnType<typeof createClient>;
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
          // Stripe retries deliveries, so the same event.id can arrive more than once;
          // a duplicate claim returns 'duplicate' and credits nothing.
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
            if (tier.targetPlan) {
              const subPatch: Record<string, unknown> = {
                plan_id: tier.targetPlan,
                plan: tier.targetPlan,
                status: 'active',
              };
              if (typeof session.customer === 'string' && session.customer) {
                subPatch.stripe_customer_id = session.customer;
              }
              const { error: subErr } = await supabase
                .from('user_subscriptions')
                .update(subPatch)
                .eq('user_id', userId);
              if (subErr) {
                console.error('Stripe subscription update failed:', subErr);
              }
            }
            console.log(`Successfully added ${tier.credits} credits (${tierType}) to user ${userId}`);
          } else {
            console.log(`Skipping duplicate Stripe event ${event.id} for user ${userId}`);
          }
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
        } else if (stripeCustomerId) {
          const { error: cancelErr } = await supabase
            .from('user_subscriptions')
            .update({ plan_id: 'free', plan: 'free', status: 'canceled' })
            .eq('stripe_customer_id', stripeCustomerId);
          if (cancelErr) {
            console.error('Stripe subscription cancellation update failed:', cancelErr);
          }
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
        const charge = event.data.object as Stripe.Charge;
        const stripeCustomerId = typeof charge.customer === 'string' ? charge.customer : charge.customer?.id;
        if (charge.refunded === true && stripeCustomerId) {
          const { error: refundErr } = await supabase
            .from('user_subscriptions')
            .update({ plan_id: 'free', plan: 'free', status: 'canceled' })
            .eq('stripe_customer_id', stripeCustomerId);
          if (refundErr) {
            console.error('Stripe charge.refunded update failed:', refundErr);
          }
          await recordWebhookAudit(supabase, {
            provider: 'stripe',
            eventId: event.id,
            eventType: event.type,
            referenceId: charge.id,
            status: refundErr ? 'failed' : 'received',
            errorMessage: refundErr?.message || null,
            payload: { stripeCustomerId, chargeId: charge.id, amountRefunded: charge.amount_refunded },
          });
        }
        break;
      }
      default:
        console.log(`Unhandled event type ${event.type}`);
    }

    res.json({ received: true });
  } catch (err: any) {
    console.error('Webhook handler failed:', err);
    res.status(500).json({ error: 'Webhook handler failed' });
  }
}
