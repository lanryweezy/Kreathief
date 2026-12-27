/**
 * Email Open Tracking Endpoint
 *
 * Records when recipients open emails via 1x1 tracking pixel
 */

import type { APIRoute } from 'astro';
import { supabase } from '@/lib/supabase';

export const GET: APIRoute = async ({ request, url }) => {
  const campaignId = url.searchParams.get('id');
  const profileUrl = url.searchParams.get('profile');

  if (campaignId && profileUrl) {
    try {
      // Record email open in Supabase
      await supabase.from('email_tracking').insert({
        campaign_id: campaignId,
        profile_url: decodeURIComponent(profileUrl),
        opened_at: new Date().toISOString(),
        user_agent: request.headers.get('user-agent'),
        ip_address: request.headers.get('x-forwarded-for') || 'unknown',
      });

      console.log(`📧 Email opened: ${campaignId} - ${profileUrl}`);
    } catch (error) {
      console.error('Failed to track email open:', error);
    }
  }

  // Return 1x1 transparent GIF
  const pixel = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');

  return new Response(pixel, {
    headers: {
      'Content-Type': 'image/gif',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      Pragma: 'no-cache',
      Expires: '0',
    },
  });
};
