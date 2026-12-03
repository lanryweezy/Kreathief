import qrcode from 'qrcode-generator';

export type QrMode = 'url' | 'whatsapp' | 'wifi' | 'email' | 'text';
export type QrStyle = 'square' | 'rounded' | 'dots';
export type QrEcc = 'L' | 'M' | 'Q' | 'H';

function escapeXml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export interface QrPayloadFields {
  text: string;
  whatsappNumber?: string;
  whatsappMessage?: string;
  wifiSsid?: string;
  wifiPassword?: string;
  emailAddress?: string;
  emailSubject?: string;
  [key: string]: string | undefined;
}

/**
 * Extensibility Point: QrPayloadFormatter Strategy Registry.
 * Replaces the 5-case switch with a Map strategy; register custom QR types (vCard, SMS, payment URI)
 * via registerQrPayloadFormatter(mode, fn) without editing core dispatch (falls back to 'text').
 */
export type QrPayloadFormatter = (fields: QrPayloadFields) => string;

const qrPayloadFormatters = new Map<string, QrPayloadFormatter>(
  Object.entries<QrPayloadFormatter>({
    whatsapp: (f) => {
      const base = `https://wa.me/${(f.whatsappNumber || '').replace(/[^\d]/g, '') || '2348000000000'}`;
      return f.whatsappMessage?.trim() ? `${base}?text=${encodeURIComponent(f.whatsappMessage.trim())}` : base;
    },
    wifi: (f) =>
      `WIFI:T:${(f.wifiPassword || '').replace(/[;:,\\]/g, '') ? 'WPA' : 'nopass'};S:${(f.wifiSsid || 'GuestWiFi').replace(/[;:,\\]/g, '')};P:${(f.wifiPassword || '').replace(/[;:,\\]/g, '')};;`,
    email: (f) => {
      const addr = (f.emailAddress || 'hello@kreathief.com').trim();
      return f.emailSubject?.trim()
        ? `mailto:${addr}?subject=${encodeURIComponent(f.emailSubject.trim())}`
        : `mailto:${addr}`;
    },
    url: (f) => {
      const raw = (f.text || '').trim() || 'https://kreathief.com';
      return /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    },
    text: (f) => (f.text || '').trim() || 'https://kreathief.com',
  })
);

export function registerQrPayloadFormatter(mode: string, formatter: QrPayloadFormatter): () => void {
  const prev = qrPayloadFormatters.get(mode);
  qrPayloadFormatters.set(mode, formatter);
  return () => void (prev ? qrPayloadFormatters.set(mode, prev) : qrPayloadFormatters.delete(mode));
}

export function formatQrPayload(mode: QrMode | (string & NonNullable<unknown>), fields: QrPayloadFields): string {
  return (qrPayloadFormatters.get(mode) ?? qrPayloadFormatters.get('text')!)(fields);
}

export function buildQrSvg(options: {
  data: string;
  fgColor: string;
  bgColor: string;
  style: QrStyle;
  caption?: string;
  ecc?: QrEcc;
}): string {
  const payload = (options.data || 'https://kreathief.com').trim() || 'https://kreathief.com';
  const qr = qrcode(0, options.ecc || 'M');
  qr.addData(payload);
  qr.make();

  const count = qr.getModuleCount();
  const quiet = 3;
  const totalModules = count + quiet * 2;
  const width = 320;
  const cell = width / totalModules;
  const captionText = (options.caption || '').trim();
  const height = captionText ? 364 : 320;
  const fg = escapeXml(options.fgColor || '#0B0D14');
  const bg = escapeXml(options.bgColor || '#FFFFFF');

  const elements: string[] = [];
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (!qr.isDark(row, col)) {
        continue;
      }
      const x = (col + quiet) * cell;
      const y = (row + quiet) * cell;

      if (options.style === 'dots') {
        const cx = (x + cell / 2).toFixed(2);
        const cy = (y + cell / 2).toFixed(2);
        const r = (cell * 0.44).toFixed(2);
        elements.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fg}"/>`);
      } else if (options.style === 'rounded') {
        const rx = (cell * 0.32).toFixed(2);
        elements.push(
          `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${(cell * 0.94).toFixed(2)}" height="${(cell * 0.94).toFixed(2)}" rx="${rx}" fill="${fg}"/>`
        );
      } else {
        elements.push(
          `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${(cell + 0.08).toFixed(2)}" height="${(cell + 0.08).toFixed(2)}" fill="${fg}"/>`
        );
      }
    }
  }

  const captionSvg = captionText
    ? `<rect x="24" y="314" width="272" height="34" rx="10" fill="${fg}"/>
       <text x="160" y="336" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-weight="800" font-size="14" letter-spacing="2" fill="${bg}">${escapeXml(captionText.toUpperCase())}</text>`
    : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  <rect width="${width}" height="${height}" rx="22" fill="${bg}"/>
  ${elements.join('\n  ')}
  ${captionSvg}
</svg>`;
}
