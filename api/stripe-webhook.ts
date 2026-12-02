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

        // Retrieve the userId we passed in the metadata during checkout
        const userId = session.metadata?.userId;

        if (userId && session.payment_status === 'paid') {
          // If they bought the Credit Pack, verify non-zero paid amount before adding 1000 credits
          if (session.metadata?.type === 'credit_pack') {
            const minStripeAmount = Number(process.env.STRIPE_MIN_CREDIT_PACK_AMOUNT || 100);
            const amountTotal = typeof session.amount_total === 'number' ? session.amount_total : 0;
            if (amountTotal < minStripeAmount) {
              console.error('Stripe credit pack amount below expected threshold', {
                amountTotal,
                minStripeAmount,
                sessionId: session.id,
                userId,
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
              p_credits: 1000,
            });

            if (error) {
              await recordWebhookAudit(supabase, {
                provider: 'stripe',
                eventId: event.id,
                eventType: event.type,
                referenceId: session.id,
                userId,
                credits: 1000,
                status: 'failed',
                errorMessage: error.message,
                payload: { sessionId: session.id },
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
              credits: 1000,
              status: result === 'credited' ? 'credited' : 'duplicate',
              payload: { sessionId: session.id },
            });

            if (result === 'credited') {
              console.log(`Successfully added 1000 credits to user ${userId}`);
            } else {
              console.log(`Skipping duplicate Stripe event ${event.id} for user ${userId}`);
            }
          }
        }
        break;
      }
      // Add other events here like 'customer.subscription.deleted'
      default:
        console.log(`Unhandled event type ${event.type}`);
    }

    res.json({ received: true });
  } catch (err: any) {
    console.error('Webhook handler failed:', err);
    res.status(500).json({ error: 'Webhook handler failed' });
  }
}
