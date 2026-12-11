import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';
import getRawBody from 'raw-body';
import { PAYSTACK_TIERS, resolvePaystackTier } from './_paystackTiers.js';
import { recordWebhookAudit } from './_webhookAudit.js';
import { sendTransactionalBillingEmail } from './_notifications.js';

export const config = {
  api: { bodyParser: false },
};

function getSupabase() {
  const url = process.env.VITE_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error('Supabase server credentials not configured');
  }
  return createClient(url, key);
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
  target: { userId?: string | null; paystackCustomerId?: string | null },
  plan: 'free' | 'pro' | 'team'
): Promise<void> {
  try {
    let resolvedUserId = target.userId || null;
    if (!resolvedUserId && target.paystackCustomerId) {
      const subTable = supabase.from('user_subscriptions');
      if (typeof subTable?.select === 'function') {
        const res = await subTable
          .select('user_id')
          .eq('paystack_customer_id', target.paystackCustomerId)
          .maybeSingle?.();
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
        console.error('Paystack profiles.plan sync failed:', error);
      }
    }
  } catch (err) {
    console.error('Paystack profiles.plan sync threw:', err);
  }
}

async function updatePaystackSubscriptionStatus(
  supabase: any,
  data: Record<string, any>,
  patch: Record<string, unknown>,
  eventType: string,
  syncPlanToFree = false
) {
  const customerCode = data?.customer?.customer_code;
  const userId = data?.metadata?.userId;
  const refId = String(data?.id ?? data?.subscription_code ?? data?.reference ?? eventType);
  const query = customerCode
    ? supabase.from('user_subscriptions').update(patch).eq('paystack_customer_id', customerCode)
    : userId
      ? supabase.from('user_subscriptions').update(patch).eq('user_id', userId)
      : null;
  if (!query) {
    return;
  }

  const { error: updateErr } = await query;
  if (updateErr) {
    console.error(`Paystack ${eventType} subscription update failed:`, updateErr);
  }
  if (syncPlanToFree) {
    await syncProfilePlan(supabase, { userId, paystackCustomerId: customerCode }, 'free');
  }
  await recordWebhookAudit(supabase, {
    provider: 'paystack',
    eventId: `${eventType}:${refId}`,
    eventType,
    referenceId: refId,
    userId: userId || null,
    status: updateErr ? 'failed' : 'received',
    errorMessage: updateErr?.message || null,
    payload: { customerCode, subscriptionCode: data?.subscription_code },
  });
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const supabase = getSupabase();
    const secret = process.env.PAYSTACK_SECRET_KEY;
    if (!secret) {
      console.error('PAYSTACK_SECRET_KEY is not configured');
      return res.status(500).json({ error: 'Webhook not configured' });
    }

    const rawBody = await getRawBody(req);
    const signature = req.headers['x-paystack-signature'] as string;

    // Verify Paystack Signature (timing-safe comparison of the HMAC-SHA512 hex digest)
    const hash = crypto.createHmac('sha512', secret).update(rawBody).digest('hex');
    const sigBuf = Buffer.from(signature || '', 'utf8');
    const hashBuf = Buffer.from(hash, 'utf8');

    if (sigBuf.length !== hashBuf.length || !crypto.timingSafeEqual(hashBuf, sigBuf)) {
      console.error('Invalid Paystack signature');
      return res.status(400).json({ error: 'Invalid signature' });
    }

    const event = JSON.parse(rawBody.toString('utf8'));

    // Handle the successful charge event
    if (event.event === 'charge.success') {
      const data = event.data;
      const userId = data.metadata?.userId;
      const customerCode = data.customer?.customer_code;
      const rawType = data.metadata?.type;
      const tier = resolvePaystackTier(rawType, Number(data.amount));
      const paidAmount = Number(data.amount);

      if (userId && data.status === 'success') {
        if (rawType && rawType in PAYSTACK_TIERS) {
          const expectedCurrency = (process.env.PAYSTACK_CURRENCY || 'NGN').toUpperCase();
          const paidCurrency = String(data.currency || '').toUpperCase();
          if (paidCurrency !== expectedCurrency) {
            console.error('Paystack currency mismatch', { paidCurrency, expectedCurrency, userId, tier: tier.id });
            return res.status(400).json({ error: 'Invalid payment currency' });
          }
          if (!Number.isInteger(paidAmount) || paidAmount < tier.amountKobo) {
            console.error('Paystack amount below expected threshold', {
              paidAmount,
              expectedAmount: tier.amountKobo,
              userId,
              tier: tier.id,
            });
            return res.status(400).json({ error: 'Invalid payment amount' });
          }

          const referenceId = String(data.id ?? data.reference ?? '').trim();
          if (!referenceId) {
            console.error('Paystack webhook missing payment reference', { userId, tier: tier.id });
            return res.status(400).json({ error: 'Missing payment reference' });
          }

          const { data: result, error } = await supabase.rpc('apply_paid_event_credits', {
            p_idempotency_key: `paystack:charge.success:${referenceId}`,
            p_provider: 'paystack',
            p_event_type: 'charge.success',
            p_reference_id: referenceId,
            p_user_id: userId,
            p_credits: tier.credits,
          });

          if (error) {
            await recordWebhookAudit(supabase, {
              provider: 'paystack',
              eventId: referenceId,
              eventType: 'charge.success',
              referenceId,
              userId,
              credits: tier.credits,
              status: 'failed',
              errorMessage: error.message,
              payload: { reference: data.reference, tierId: tier.id },
            });
            console.error('Paystack credit RPC failed:', error.message);
            throw error;
          }

          await recordWebhookAudit(supabase, {
            provider: 'paystack',
            eventId: referenceId,
            eventType: 'charge.success',
            referenceId,
            userId,
            credits: tier.credits,
            status: result === 'credited' ? 'credited' : 'duplicate',
            payload: { reference: data.reference, tierId: tier.id },
          });

          if (result === 'credited') {
            const subPatch: Record<string, unknown> = { paystack_customer_id: customerCode };
            if (tier.targetPlan) {
              const durationDays = tier.id.includes('annual') ? 365 : 30;
              const periodEnd = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000).toISOString();
              subPatch.plan_id = tier.targetPlan;
              subPatch.plan = tier.targetPlan;
              subPatch.status = 'active';
              subPatch.current_period_end = periodEnd;
            }
            const { error: subErr } = await upsertSubscriptionForUser(supabase, userId, subPatch);
            if (subErr) {
              console.error('Paystack subscription upsert failed:', subErr);
            }
            if (tier.targetPlan) {
              await syncProfilePlan(supabase, { userId }, tier.targetPlan);
            }
            await sendTransactionalBillingEmail({
              to: data?.customer?.email,
              subject: `Kreathief Receipt: ${tier.label}`,
              headline: `Thank you for upgrading to ${tier.label}`,
              body: `We have added ${tier.credits.toLocaleString()} AI credits to your Kreathief studio account (reference: ${referenceId}). You can manage your plan anytime from Profile > Manage Billing.`,
              ctaLabel: 'Open Kreathief Studio',
              ctaUrl: 'https://www.kreathief.com/editor',
            });
            console.log(`Added ${tier.credits} credits (${tier.id}) to user ${userId} via Paystack`);
          } else {
            console.log(`Skipping duplicate Paystack charge ${referenceId} for user ${userId}`);
          }
        }
      }
    } else if (event.event === 'subscription.disable') {
      await updatePaystackSubscriptionStatus(
        supabase,
        event.data || {},
        { plan_id: 'free', plan: 'free', status: 'canceled' },
        'subscription.disable',
        true
      );
    } else if (event.event === 'invoice.payment_failed') {
      await updatePaystackSubscriptionStatus(
        supabase,
        event.data || {},
        { status: 'past_due' },
        'invoice.payment_failed',
        false
      );
      await sendTransactionalBillingEmail({
        to: event.data?.customer?.email,
        subject: 'Action required: Your Kreathief payment failed',
        headline: 'We could not process your latest renewal',
        body: 'Your Kreathief subscription renewal failed. Please update your payment method in Profile > Manage Billing to keep your Studio Pro credits active.',
        ctaLabel: 'Update Payment Method',
        ctaUrl: 'https://www.kreathief.com/editor',
      });
    }

    return res.status(200).json({ received: true });
  } catch (err: any) {
    console.error('Paystack Webhook failed:', err);
    return res.status(500).json({ error: 'Webhook handler failed' });
  }
}
