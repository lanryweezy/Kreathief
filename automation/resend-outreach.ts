/**
 * Kreathief Branded Resend Outreach Templates & Safe Batch Sender
 *
 * Segments:
 *   - print_shops        (300 DPI CMYK PDF, bleed/crop marks, online PSD editor)
 *   - graphic_designers  (1 workspace instead of 4 subscriptions, editable AI layers)
 *   - marketing_agencies (Brief-to-motion 4-scene MP4 ads, multi-format campaigns)
 *
 * Safety:
 *   - Uses process.env.RESEND_API_KEY (never hardcoded)
 *   - Dry-run by default; requires explicit send: true to dispatch
 *   - Includes List-Unsubscribe header and visible opt-out footer
 *   - Sends one recipient per request (never mass BCC) with configurable delay
 */

export type OutreachSegment = 'print_shops' | 'graphic_designers' | 'marketing_agencies' | 'streetwear_brands';

export interface OutreachRecipient {
  email: string;
  company: string;
  firstName?: string;
  city?: string;
  segment: OutreachSegment;
  storeDomain?: string;
  mockupPreviewUrl?: string;
}

interface SegmentCopy {
  subject: (r: OutreachRecipient) => string;
  preheader: string;
  eyebrow: string;
  headline: string;
  intro: (r: OutreachRecipient) => string;
  bullets: string[];
  ctaLabel: string;
  ctaUrl: string;
  closing: string;
}

const SEGMENT_COPY: Record<OutreachSegment, SegmentCopy> = {
  print_shops: {
    subject: (r) => `Stop fixing 72 DPI client files for ${r.company}`,
    preheader: '300 DPI CMYK print-ready PDFs with bleed and crop marks — free in the browser.',
    eyebrow: 'FOR PRINT SHOPS  /  KREATHIEF',
    headline: 'Print-ready files in minutes, not back-and-forth emails.',
    intro: (r) =>
      `Hi${r.firstName ? ` ${r.firstName}` : ''}, most print teams${r.city ? ` in ${r.city}` : ''} lose hours every week fixing blurry 72 DPI Canva exports, RGB colors, and missing bleed lines sent by clients at ${r.company}.`,
    bullets: [
      'Export true 300 DPI CMYK PDFs with bleed and crop marks in one click',
      'Open and edit client PSD files directly in the browser — no desktop install',
      'Fix text typos or swap logos on editable AI-generated layouts before press',
      'Free Starter plan includes unlimited projects, zero watermarks, and commercial rights',
    ],
    ctaLabel: 'Try Kreathief Free',
    ctaUrl:
      'https://www.kreathief.com/tools/cmyk-print-pdf?utm_source=resend&utm_medium=email&utm_campaign=print_shops',
    closing:
      'If you want, reply and I will send you a quick checklist template you can share with walk-in clients so their files arrive press-ready.',
  },
  graphic_designers: {
    subject: (r) => `One workspace instead of 4 design subscriptions`,
    preheader: 'Vectors, 3D mockups, PSD editing, motion, and 300 DPI CMYK PDFs — free to start.',
    eyebrow: 'FOR DESIGNERS  /  KREATHIEF',
    headline: 'Stop paying $60–$70/mo across four disconnected apps.',
    intro: (r) =>
      `Hi${r.firstName ? ` ${r.firstName}` : ''}, saw ${r.company}${r.city ? ` in ${r.city}` : ''} doing graphic design work. We built Kreathief so designers can handle flyers, vectors, 3D mockups, PSD edits, and motion ads in one browser tab.`,
    bullets: [
      'Precision vector editing, auto-layout, and built-in 3D product mockups',
      'Editable AI layers (change dates, copy, or logos — never flat unusable PNGs)',
      'Online PSD editor plus 4-scene 24fps MP4 motion export in the browser',
      'Free plan: unlimited canvases, 50 AI credits/mo, zero watermarks, full commercial rights',
    ],
    ctaLabel: 'Watch Live Demo & Try Free',
    ctaUrl: 'https://www.kreathief.com/showcase?utm_source=resend&utm_medium=email&utm_campaign=graphic_designers',
    closing:
      'Try it on your next client brief and hit reply with the one feature you wish every design tool got right.',
  },
  marketing_agencies: {
    subject: (r) => `Faster campaign creative turnaround for ${r.company}`,
    preheader: 'Turn briefs into editable multi-format campaigns and 24fps MP4 motion ads in seconds.',
    eyebrow: 'FOR AGENCIES  /  KREATHIEF',
    headline: 'From brief to editable campaign and MP4 ad in one workspace.',
    intro: (r) =>
      `Hi${r.firstName ? ` ${r.firstName}` : ''}, reaching out because teams at ${r.company}${r.city ? ` in ${r.city}` : ''} constantly juggle social sizing, motion ads, client revisions, and print handoffs under tight deadlines.`,
    bullets: [
      'Turn any post or brief into a 4-scene editable motion campaign (0 AI credits)',
      'One-click storyboard QC sheet PNG + deterministic 24fps H.264 MP4 export',
      'Keep every headline, brand color, logo, and card editable for last-minute client tweaks',
      'Export transparent PNG, SVG, layered PSD, Lottie JSON, and 300 DPI CMYK PDFs',
    ],
    ctaLabel: 'Watch Live Demo & Try Free',
    ctaUrl: 'https://www.kreathief.com/showcase?utm_source=resend&utm_medium=email&utm_campaign=marketing_agencies',
    closing:
      'Happy to record a 90-second walkthrough tailored to one of your active client formats — just reply "DEMO".',
  },
  streetwear_brands: {
    subject: (r) => `Rendered a 450GSM hoodie mockup for ${r.company} (takes 8 seconds)`,
    preheader: 'Custom 450GSM boxy hoodie mockup with your brand mark — zero Photoshop or sample shoot.',
    eyebrow: 'FOR INDIE STREETWEAR  /  KREATHIEF MOCKUP STUDIO',
    headline: 'Preview your next 450GSM heavyweight drop before paying for samples.',
    intro: (r) =>
      `Hi${r.firstName ? ` ${r.firstName}` : ''}, I was checking out ${r.company}${r.city ? ` out of ${r.city}` : ''} and dropped your mark onto a 450GSM heavyweight hoodie blank in Kreathief so you can see how fast pre-order mockups can look without Photoshop PSDs.`,
    bullets: [
      'True 450GSM heavyweight cotton grain, acid wash, and raised 3D puff-ink / embroidery finishes',
      'Multi-zone chest + sleeve + neck-tag printing simultaneously on the same garment',
      '1-Click Shopify ZIP Pack: 1:1 Main, 4:5 IG Feed, 9:16 Story, transparent PNG, and 4 colorways',
      'Free to start — zero watermarks, 300 DPI print preflight, and full commercial rights',
    ],
    ctaLabel: 'Open 450GSM Hoodie Studio Free',
    ctaUrl:
      'https://www.kreathief.com/tools/450gsm-hoodie-mockup?utm_source=resend&utm_medium=email&utm_campaign=streetwear_visual_hook',
    closing:
      'Want me to send over the editable 4-colorway Shopify ZIP pack for this blank? Just reply "ZIP" and I will share the 1-click Remix link.',
  },
};

function escapeHtml(input: string): string {
  return String(input || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildKreathiefEmail(recipient: OutreachRecipient): {
  subject: string;
  html: string;
  text: string;
  unsubscribeUrl: string;
} {
  const copy = SEGMENT_COPY[recipient.segment];
  const subject = copy.subject(recipient);
  const intro = copy.intro(recipient);
  const unsubscribeUrl = `https://kreathief.com/unsubscribe?email=${encodeURIComponent(recipient.email)}`;

  const bulletHtml = copy.bullets
    .map(
      (b) => `
      <tr>
        <td style="padding:12px 14px;background:#131317;border:1px solid #2A2A32;border-radius:10px;color:#F5F5F2;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:14px;line-height:1.45;">
          <span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:#10B981;margin-right:10px;vertical-align:middle;"></span>${escapeHtml(b)}
        </td>
      </tr>
      <tr><td style="height:8px;line-height:8px;font-size:8px;">&nbsp;</td></tr>`
    )
    .join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background:#050507;color:#F5F5F2;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(copy.preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#050507;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:580px;background:#09090B;border:1px solid #22222A;border-radius:16px;overflow:hidden;">
          <!-- Header -->
          <tr>
            <td style="padding:28px 32px 16px 32px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td style="width:32px;height:32px;background:#F5F5F2;border-radius:8px;text-align:center;vertical-align:middle;font-family:'Space Grotesk',Inter,Arial,sans-serif;font-weight:800;font-size:17px;color:#09090B;">K</td>
                  <td style="padding-left:10px;font-family:'Space Grotesk',Inter,Arial,sans-serif;font-weight:700;font-size:14px;letter-spacing:2.4px;color:#F5F5F2;">KREATHIEF</td>
                </tr>
              </table>
            </td>
          </tr>
          <!-- Eyebrow + Headline -->
          <tr>
            <td style="padding:8px 32px 0 32px;">
              <div style="font-family:'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;letter-spacing:2px;color:#10B981;font-weight:600;margin-bottom:14px;">
                ${escapeHtml(copy.eyebrow)}
              </div>
              <h1 style="margin:0 0 14px 0;font-family:'Space Grotesk',Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:28px;line-height:1.15;letter-spacing:-0.6px;color:#F5F5F2;font-weight:700;">
                ${escapeHtml(copy.headline)}
              </h1>
              <p style="margin:0 0 22px 0;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:15px;line-height:1.6;color:#C4C4CC;">
                ${escapeHtml(intro)}
              </p>
              ${
                recipient.mockupPreviewUrl
                  ? `<div style="margin:0 0 22px 0;border:1px solid #2A2A32;border-radius:14px;overflow:hidden;background:#111116;">
                <img src="${escapeHtml(recipient.mockupPreviewUrl)}" alt="${escapeHtml(recipient.company)} 450GSM Hoodie Mockup" style="display:block;width:100%;height:auto;border:0;" />
                <div style="padding:10px 14px;font-family:'JetBrains Mono',ui-monospace,monospace;font-size:11px;color:#A1A1AA;border-top:1px solid #22222A;">
                  Custom 450GSM Heavyweight Mockup rendered for ${escapeHtml(recipient.company)} in Kreathief
                </div>
              </div>`
                  : ''
              }
            </td>
          </tr>
          <!-- Value Stack -->
          <tr>
            <td style="padding:0 32px 16px 32px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                ${bulletHtml}
              </table>
            </td>
          </tr>
          <!-- CTA -->
          <tr>
            <td style="padding:6px 32px 24px 32px;">
              <a href="${copy.ctaUrl}" style="display:inline-block;background:#10B981;color:#04120C;text-decoration:none;font-family:'Space Grotesk',Inter,Arial,sans-serif;font-weight:700;font-size:14px;padding:13px 26px;border-radius:10px;">
                ${escapeHtml(copy.ctaLabel)} &rarr;
              </a>
              <p style="margin:18px 0 0 0;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:13.5px;line-height:1.6;color:#A1A1AA;">
                ${escapeHtml(copy.closing)}
              </p>
              <p style="margin:16px 0 0 0;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:13.5px;line-height:1.5;color:#F5F5F2;">
                <strong>Sulaiman Adebayo</strong><br />
                <span style="color:#8A8A94;">Founder, Kreathief &middot; Street Heart Technologies</span>
              </p>
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="padding:18px 32px 24px 32px;border-top:1px solid #1E1E24;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:11.5px;line-height:1.5;color:#71717A;">
              Kreathief &middot; <a href="https://kreathief.com" style="color:#A1A1AA;text-decoration:none;">kreathief.com</a> &middot; Lagos, Nigeria<br />
              You received this because we thought Kreathief could save time for ${escapeHtml(recipient.company)}.
              <a href="${unsubscribeUrl}" style="color:#A1A1AA;text-decoration:underline;">Unsubscribe</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    copy.eyebrow,
    '',
    copy.headline,
    '',
    intro,
    '',
    ...copy.bullets.map((b) => `- ${b}`),
    '',
    `${copy.ctaLabel}: ${copy.ctaUrl}`,
    '',
    copy.closing,
    '',
    'Sulaiman Adebayo',
    'Founder, Kreathief | Street Heart Technologies',
    'https://kreathief.com',
    '',
    `Unsubscribe: ${unsubscribeUrl}`,
  ].join('\n');

  return { subject, html, text, unsubscribeUrl };
}

export async function sendBatchViaResend(
  recipients: OutreachRecipient[],
  options: {
    from?: string;
    replyTo?: string;
    dryRun?: boolean;
    delayMs?: number;
    maxPerDay?: number;
    enforceSecondaryDomain?: boolean;
  } = {}
): Promise<{ sent: number; skipped: number; failed: Array<{ email: string; error: string }> }> {
  const from = options.from || 'Sulaiman from Kreathief <sulaiman@mail.kreathief.com>';
  const replyTo = options.replyTo || 'sulaiman@kreathief.com';
  const dryRun = options.dryRun !== false;
  const delayMs = options.delayMs ?? 1200;
  const maxPerDay = Math.max(1, Math.min(25, options.maxPerDay ?? 25));
  const enforceSecondaryDomain = options.enforceSecondaryDomain !== false;
  const apiKey = process.env.RESEND_API_KEY;

  if (!dryRun && enforceSecondaryDomain && /@kreathief\.com\b/i.test(from)) {
    throw new Error(
      'Primary domain @kreathief.com is blocked for cold outreach. Use a dedicated secondary domain (e.g. sulaiman@trykreathief.com).'
    );
  }

  if (!dryRun && !apiKey) {
    throw new Error('Missing RESEND_API_KEY environment variable.');
  }

  const cappedRecipients = recipients.slice(0, maxPerDay);
  let sent = 0;
  let skipped = Math.max(0, recipients.length - cappedRecipients.length);
  const failed: Array<{ email: string; error: string }> = [];

  for (const r of cappedRecipients) {
    if (!r.email || !r.email.includes('@')) {
      skipped++;
      continue;
    }
    const msg = buildKreathiefEmail(r);
    if (dryRun) {
      sent++;
      continue;
    }
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from,
          to: [r.email],
          reply_to: replyTo,
          subject: msg.subject,
          html: msg.html,
          text: msg.text,
          headers: {
            'List-Unsubscribe': `<${msg.unsubscribeUrl}>`,
            'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
          },
        }),
      });
      if (!res.ok) {
        const errBody = await res.text();
        failed.push({ email: r.email, error: `HTTP ${res.status}: ${errBody.slice(0, 180)}` });
      } else {
        sent++;
      }
    } catch (err) {
      failed.push({ email: r.email, error: err instanceof Error ? err.message : String(err) });
    }
    if (delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  return { sent, skipped, failed };
}
