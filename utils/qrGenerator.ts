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

export function formatQrPayload(
  mode: QrMode,
  fields: {
    text: string;
    whatsappNumber?: string;
    whatsappMessage?: string;
    wifiSsid?: string;
    wifiPassword?: string;
    emailAddress?: string;
    emailSubject?: string;
  }
): string {
  switch (mode) {
    case 'whatsapp': {
      const digits = (fields.whatsappNumber || '').replace(/[^\d]/g, '');
      const base = `https://wa.me/${digits || '2348000000000'}`;
      return fields.whatsappMessage?.trim()
        ? `${base}?text=${encodeURIComponent(fields.whatsappMessage.trim())}`
        : base;
    }
    case 'wifi': {
      const ssid = (fields.wifiSsid || 'GuestWiFi').replace(/[;:,\\]/g, '');
      const pass = (fields.wifiPassword || '').replace(/[;:,\\]/g, '');
      return `WIFI:T:${pass ? 'WPA' : 'nopass'};S:${ssid};P:${pass};;`;
    }
    case 'email': {
      const addr = (fields.emailAddress || 'hello@kreathief.com').trim();
      return fields.emailSubject?.trim()
        ? `mailto:${addr}?subject=${encodeURIComponent(fields.emailSubject.trim())}`
        : `mailto:${addr}`;
    }
    case 'url': {
      const raw = (fields.text || '').trim() || 'https://kreathief.com';
      return /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    }
    default:
      return (fields.text || '').trim() || 'https://kreathief.com';
  }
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
