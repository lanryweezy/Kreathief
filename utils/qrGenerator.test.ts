import { describe, it, expect } from 'vitest';
import { formatQrPayload, registerQrPayloadFormatter, buildQrSvg, type QrMode, type QrStyle } from './qrGenerator';

describe('utils/qrGenerator', () => {
  describe('formatQrPayload', () => {
    it.each<{ mode: QrMode; input: Parameters<typeof formatQrPayload>[1]; expected: string }>([
      { mode: 'url', input: { text: 'kreathief.com/pro' }, expected: 'https://kreathief.com/pro' },
      { mode: 'url', input: { text: 'http://localhost:3000' }, expected: 'http://localhost:3000' },
      { mode: 'url', input: { text: '   ' }, expected: 'https://kreathief.com' },
      {
        mode: 'whatsapp',
        input: { text: '', whatsappNumber: '+234 803-123-4567', whatsappMessage: 'Hi there!' },
        expected: 'https://wa.me/2348031234567?text=Hi%20there!',
      },
      { mode: 'whatsapp', input: { text: '' }, expected: 'https://wa.me/2348000000000' },
      {
        mode: 'wifi',
        input: { text: '', wifiSsid: 'Studio:Guest;', wifiPassword: 'pass\\,word:1' },
        expected: 'WIFI:T:WPA;S:StudioGuest;P:password1;;',
      },
      { mode: 'wifi', input: { text: '', wifiSsid: 'OpenCafe' }, expected: 'WIFI:T:nopass;S:OpenCafe;P:;;' },
      {
        mode: 'email',
        input: { text: '', emailAddress: ' team@kreathief.com ', emailSubject: 'Project Quote' },
        expected: 'mailto:team@kreathief.com?subject=Project%20Quote',
      },
      { mode: 'email', input: { text: '' }, expected: 'mailto:hello@kreathief.com' },
      { mode: 'text', input: { text: '  Scan for menu  ' }, expected: 'Scan for menu' },
      { mode: 'text', input: { text: '' }, expected: 'https://kreathief.com' },
    ])('formats $mode QR payloads and defaults safely', ({ mode, input, expected }) => {
      const payload = formatQrPayload(mode, input);

      expect(payload).toBe(expected);
    });

    it('supports registering custom QR payload formatters and disposing them cleanly', () => {
      const dispose = registerQrPayloadFormatter(
        'sms',
        (fields) => `sms:${fields.phone || ''}?body=${encodeURIComponent(fields.body || '')}`
      );

      expect(formatQrPayload('sms', { text: 'fallback', phone: '+2348031234567', body: 'Hello' })).toBe(
        'sms:+2348031234567?body=Hello'
      );

      dispose();
      expect(formatQrPayload('sms', { text: 'fallback', phone: '+2348031234567' })).toBe('fallback');
    });
  });

  describe('buildQrSvg', () => {
    it.each<{ style: QrStyle; expectedSelector: string }>([
      { style: 'square', expectedSelector: '<rect ' },
      { style: 'rounded', expectedSelector: 'rx="' },
      { style: 'dots', expectedSelector: '<circle ' },
    ])('renders $style vector modules inside a 320x320 SVG', ({ style, expectedSelector }) => {
      const svg = buildQrSvg({
        data: 'https://kreathief.com',
        fgColor: '#111111',
        bgColor: '#FFFFFF',
        style,
      });

      expect(svg).toContain('viewBox="0 0 320 320"');
      expect(svg).toContain(expectedSelector);
      expect(svg).not.toContain('<text ');
    });

    it('expands canvas height to 364 and uppercases caption when caption is provided', () => {
      const svg = buildQrSvg({
        data: 'https://kreathief.com',
        fgColor: '#000000',
        bgColor: '#FFFFFF',
        style: 'square',
        caption: 'Scan Me Now',
        ecc: 'H',
      });

      expect(svg).toContain('viewBox="0 0 320 364"');
      expect(svg).toContain('>SCAN ME NOW</text>');
    });

    it('escapes XML metacharacters in captions and colors to prevent SVG injection', () => {
      const svg = buildQrSvg({
        data: 'https://kreathief.com',
        fgColor: '#111" onclick="alert(1)',
        bgColor: '#FFF',
        style: 'dots',
        caption: '<script>&"\'</script>',
      });

      expect(svg).not.toContain('<script>');
      expect(svg).toContain('&lt;SCRIPT&gt;&amp;&quot;&apos;&lt;/SCRIPT&gt;');
      expect(svg).toContain('fill="#111&quot; onclick=&quot;alert(1)"');
    });

    it('falls back to default URL and palette when blank strings are passed', () => {
      const svg = buildQrSvg({
        data: '   ',
        fgColor: '',
        bgColor: '',
        style: 'rounded',
        caption: '   ',
      });

      expect(svg).toContain('viewBox="0 0 320 320"');
      expect(svg).toContain('fill="#0B0D14"');
      expect(svg).toContain('fill="#FFFFFF"');
    });
  });
});
