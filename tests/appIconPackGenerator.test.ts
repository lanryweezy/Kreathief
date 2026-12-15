import { describe, it, expect } from 'vitest';
import {
  APP_ICON_PACK_SPECS,
  buildHeadTagsSnippet,
  buildMultiResIcoBuffer,
  buildReadmeText,
  buildSiteWebManifest,
  buildXcodeContentsJson,
  sanitizeAppSlug,
} from '../utils/appIconPackGenerator';
import { resolveFeaturePage } from '../data/featuresData';

describe('1-Click App Icon & Launch Pack Generator', () => {
  it('defines complete iOS, Android, and Web/PWA icon specifications', () => {
    const ios = APP_ICON_PACK_SPECS.filter((s) => s.platform === 'ios');
    const android = APP_ICON_PACK_SPECS.filter((s) => s.platform === 'android');
    const web = APP_ICON_PACK_SPECS.filter((s) => s.platform === 'web');

    expect(ios.length).toBe(10);
    expect(ios.some((s) => s.size === 1024)).toBe(true);
    expect(android.length).toBe(7);
    expect(android.some((s) => s.path.includes('playstore-512.png') && s.size === 512)).toBe(true);
    expect(android.some((s) => s.transparentBg && s.size === 432)).toBe(true);
    expect(web.length).toBe(7);
    expect(web.some((s) => s.path.includes('icon-maskable-512.png') && (s.safePaddingRatio ?? 0) > 0)).toBe(true);
  });

  it('builds valid Xcode AppIcon.appiconset/Contents.json and PWA site.webmanifest', () => {
    const xcode = JSON.parse(buildXcodeContentsJson());
    expect(xcode.info.author).toBe('kreathief');
    expect(xcode.images.some((img: any) => img.idiom === 'ios-marketing' && img.filename === 'icon-1024.png')).toBe(
      true
    );

    const manifest = JSON.parse(buildSiteWebManifest('Kreathief Studio Pro', '#0f172a', '#0f172a'));
    expect(manifest.name).toBe('Kreathief Studio Pro');
    expect(manifest.short_name.length).toBeLessThanOrEqual(14);
    expect(manifest.icons.some((i: any) => i.purpose === 'maskable')).toBe(true);
  });

  it('encodes a valid multi-resolution binary .ICO buffer with exact directory offsets', () => {
    const fakePng16 = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4]);
    const fakePng32 = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 5, 6, 7, 8, 9, 10]);

    const ico = buildMultiResIcoBuffer([
      { size: 16, pngBytes: fakePng16 },
      { size: 32, pngBytes: fakePng32 },
    ]);

    const view = new DataView(ico.buffer);
    // Header: reserved 0, type 1 (ICO), count 2
    expect(view.getUint16(0, true)).toBe(0);
    expect(view.getUint16(2, true)).toBe(1);
    expect(view.getUint16(4, true)).toBe(2);

    // Entry 0 (16x16) starts at byte offset 6 + 2 * 16 = 38
    expect(ico[6]).toBe(16);
    expect(ico[7]).toBe(16);
    expect(view.getUint32(6 + 8, true)).toBe(fakePng16.byteLength);
    expect(view.getUint32(6 + 12, true)).toBe(38);

    // Entry 1 (32x32) starts at 38 + 8 = 46
    expect(ico[22]).toBe(32);
    expect(ico[23]).toBe(32);
    expect(view.getUint32(22 + 8, true)).toBe(fakePng32.byteLength);
    expect(view.getUint32(22 + 12, true)).toBe(46);

    // Verify embedded PNG signatures
    expect(Array.from(ico.slice(38, 46))).toEqual(Array.from(fakePng16));
    expect(Array.from(ico.slice(46, 56))).toEqual(Array.from(fakePng32));
  });

  it('generates safe HTML head tags, sanitized zip slugs, and registers /tools/app-icon-generator', () => {
    const tags = buildHeadTagsSnippet('Acme "Pro" App', '#4f46e5');
    expect(tags).toContain('favicon.ico');
    expect(tags).toContain('apple-touch-icon.png');
    expect(tags).toContain('site.webmanifest');
    expect(tags).toContain('og-launch-card-1200x630.png');
    expect(tags).toContain('Acme &quot;Pro&quot; App');

    expect(sanitizeAppSlug('My Super App!! 2027')).toBe('my-super-app-2027');
    expect(buildReadmeText('Kreathief')).toContain('Assets.xcassets');

    const feature = resolveFeaturePage('app-icon-generator');
    expect(feature?.slug).toBe('app-icon-generator');
    expect(feature?.metaTitle).toContain('App Icon Generator');
  });
});
