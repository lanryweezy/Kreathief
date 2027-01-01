import { CanvasSize } from '../types';
import type { StarterTemplate } from './templates';
import { singleArtboardState, imgLayer, txtLayer, rectLayer, fullBleedTextureUrl } from './flagshipTemplates';

const ALBUM_SQUARE: CanvasSize = { width: 1080, height: 1080, name: 'Album Cover (1:1)' };

function radialGlowUrl(color: string, peakOpacity = 0.65): string {
  const safeOpacity = Math.max(0.05, Math.min(1, peakOpacity));
  const midOpacity = +(safeOpacity * 0.48).toFixed(3);
  const tailOpacity = +(safeOpacity * 0.14).toFixed(3);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><defs><radialGradient id="g" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="${color}" stop-opacity="${safeOpacity}"/><stop offset="40%" stop-color="${color}" stop-opacity="${midOpacity}"/><stop offset="74%" stop-color="${color}" stop-opacity="${tailOpacity}"/><stop offset="100%" stop-color="${color}" stop-opacity="0"/></radialGradient></defs><rect width="400" height="400" fill="url(#g)"/></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function radialGlowLayer(
  id: string,
  name: string,
  x: number,
  y: number,
  size: number,
  color: string,
  opacity = 0.56,
  zIndex = 1
) {
  return imgLayer(id, name, radialGlowUrl(color, opacity), x, y, size, size, {
    opacity: 1,
    zIndex,
  });
}

function parentalAdvisoryUrl(): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 138"><rect x="2" y="2" width="216" height="134" fill="#FFFFFF" stroke="#09090B" stroke-width="5"/><rect x="8" y="8" width="204" height="32" fill="#09090B"/><text x="110" y="30" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="900" font-size="22" letter-spacing="3.5" fill="#FFFFFF">PARENTAL</text><text x="110" y="92" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="900" font-size="40" letter-spacing="-1" fill="#09090B">ADVISORY</text><rect x="8" y="102" width="204" height="28" fill="#09090B"/><text x="110" y="121" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="800" font-size="16" letter-spacing="2" fill="#FFFFFF">EXPLICIT CONTENT</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function paBadge(id: string, x = 860, y = 928, zIndex = 9) {
  return imgLayer(id, 'Parental Advisory Badge', parentalAdvisoryUrl(), x, y, 152, 95, {
    opacity: 0.96,
    zIndex,
  });
}

/**
 * 20 Studio-Grade Editable Album Art & Music Cover Templates (1080x1080, scalable to 3000x3000 DSP Spec).
 * Engineered around core album-art psychology principles:
 * - Scroll-stopping color dominance & high luminance contrast
 * - 64px playlist thumbnail legibility
 * - Strong focal gaze magnets (portraits, apex creatures, sculptural music hardware)
 * - Genre-authentic typography voices (Afrobeats, Hyperpop, Trap, R&B, Alte, Y2K, Gospel, Amapiano, Jazz, Rock, Drill, Lo-Fi)
 * Every text, shape, badge, and cutout layer is 100% live and editable.
 */
export const ALBUM_ART_TEMPLATES_2027: StarterTemplate[] = [
  // 1. EKO ROYALTY — Afrobeats Gold & Obsidian Center-Lock Cover
  {
    id: 'alb27-afrobeats-gold-lagos',
    name: 'Eko Royalty — Afrobeats Album Cover',
    category: 'Album Art & Music',
    description:
      'High-contrast obsidian and 24k gold Afrobeats cover with centerpiece portrait, talking drum accent, and monumental type.',
    size: ALBUM_SQUARE,
    state: singleArtboardState(ALBUM_SQUARE, '#09080A', [
      radialGlowLayer('alb1_glow1', 'Amber Studio Halo', 140, 120, 820, '#F59E0B', 0.52, 1),
      radialGlowLayer('alb1_glow2', 'Deep Ember Glow', -60, 560, 620, '#B45309', 0.34, 1),
      imgLayer('alb1_grain', 'Film Grain Overlay', fullBleedTextureUrl('filmGrain', 1080, 1080), 0, 0, 1080, 1080, {
        opacity: 0.24,
        blendMode: 'overlay',
        zIndex: 2,
      }),
      rectLayer('alb1_border', 'Gold Editorial Frame', 38, 38, 1004, 1004, 'transparent', {
        stroke: { enabled: true, color: '#F59E0B', width: 2 },
        opacity: 0.6,
        zIndex: 3,
      }),
      txtLayer('alb1_artist', 'Artist Name', 'ADETOLA  •  THE LP', 80, 68, 920, 24, '#FDE68A', {
        fontFamily: 'Inter',
        fontWeight: '700',
        letterSpacing: 8,
        textAlign: 'center',
        zIndex: 5,
      }),
      txtLayer('alb1_bg_type', 'Monumental Depth Title', 'ROYALTY', 30, 118, 1020, 178, '#F59E0B', {
        fontFamily: 'Anton',
        fontWeight: '900',
        letterSpacing: 4,
        textAlign: 'center',
        opacity: 0.94,
        zIndex: 4,
      }),
      imgLayer(
        'alb1_hero',
        'Lagos Fashion Queen Portrait',
        '/images/studio-2026/nb3-27-chr-lagos-fashion-queen.webp',
        180,
        205,
        720,
        850,
        { zIndex: 6 }
      ),
      imgLayer(
        'alb1_drum',
        'Talking Drum Accent',
        '/images/studio-2026/nb3-27-music-talking-drum.webp',
        66,
        740,
        235,
        235,
        { rotation: -12, zIndex: 7 }
      ),
      rectLayer('alb1_bar', 'Bottom Title Strip', 0, 880, 1080, 200, '#09080A', { opacity: 0.78, zIndex: 7 }),
      txtLayer('alb1_title', 'Album Title', 'EKO ROYALTY', 72, 912, 740, 88, '#FFFFFF', {
        fontFamily: 'Bebas Neue',
        fontWeight: '900',
        letterSpacing: 4,
        zIndex: 8,
      }),
      txtLayer('alb1_sub', 'Release Metadata', 'LAGOS  //  DELUXE EDITION  //  2027', 74, 1008, 620, 18, '#FCD34D', {
        fontFamily: 'IBM Plex Mono',
        fontWeight: '600',
        letterSpacing: 3,
        zIndex: 8,
      }),
      paBadge('alb1_pa', 874, 932, 9),
    ]),
  },

  // 2. LOUD. — Acid Chartreuse Hyperpop Minimalist Cover (Brat Psychology)
  {
    id: 'alb27-brat-acid-hyperpop',
    name: 'Loud. — Acid Chartreuse Hyperpop Cover',
    category: 'Album Art & Music',
    description:
      'Radical color-dominance minimalist cover built for instant 64px thumbnail recognition and viral remixability.',
    size: ALBUM_SQUARE,
    state: singleArtboardState(ALBUM_SQUARE, '#8ACE00', [
      imgLayer('alb2_grain', 'Analog Print Grain', fullBleedTextureUrl('filmGrain', 1080, 1080), 0, 0, 1080, 1080, {
        opacity: 0.16,
        blendMode: 'multiply',
        zIndex: 2,
      }),
      txtLayer('alb2_title', 'Centerpiece Hyperpop Title', 'loud.', 60, 395, 960, 230, '#0A0A0A', {
        fontFamily: 'Inter',
        fontWeight: '700',
        letterSpacing: -10,
        textAlign: 'center',
        zIndex: 5,
      }),
      txtLayer('alb2_sub', 'Lowercase Artist Credit', 'and it is still loud (deluxe)', 90, 648, 900, 34, '#141A00', {
        fontFamily: 'Inter',
        fontWeight: '600',
        letterSpacing: -1,
        textAlign: 'center',
        zIndex: 5,
      }),
      txtLayer('alb2_top', 'Track Index', 'SIDE A  /  01-14', 64, 54, 420, 20, '#141A00', {
        fontFamily: 'IBM Plex Mono',
        fontWeight: '700',
        letterSpacing: 2,
        zIndex: 6,
      }),
      txtLayer('alb2_tr', 'Catalog Number', 'CAT. 2027-CLUB', 620, 54, 396, 20, '#141A00', {
        fontFamily: 'IBM Plex Mono',
        fontWeight: '700',
        letterSpacing: 2,
        textAlign: 'right',
        zIndex: 6,
      }),
      rectLayer('alb2_rule', 'Bottom Hairline', 64, 960, 952, 2, '#0A0A0A', { opacity: 0.65, zIndex: 6 }),
      txtLayer('alb2_foot', 'Label Footer', 'CLUB CLASSICS  •  365BPM EDITION', 64, 982, 720, 20, '#0A0A0A', {
        fontFamily: 'IBM Plex Mono',
        fontWeight: '700',
        letterSpacing: 2,
        zIndex: 6,
      }),
    ]),
  },

  // 3. NIGHT SHIFT — Black Panther Trap / Hip-Hop Cover
  {
    id: 'alb27-black-panther-trap',
    name: 'Night Shift — Black Panther Trap Cover',
    category: 'Album Art & Music',
    description:
      'Prowling black panther cutout with crimson backlight, spiked chrome halo crown, and razor-sharp trap typography.',
    size: ALBUM_SQUARE,
    state: singleArtboardState(ALBUM_SQUARE, '#070709', [
      radialGlowLayer('alb3_glow1', 'Crimson Underlight', 120, 170, 840, '#DC2626', 0.56, 1),
      radialGlowLayer('alb3_glow2', 'Cold Steel Rim', 290, 80, 500, '#E4E4E7', 0.22, 1),
      txtLayer('alb3_artist', 'Artist Header', 'KAIRO VEX', 70, 56, 940, 26, '#FCA5A5', {
        fontFamily: 'Space Grotesk',
        fontWeight: '700',
        letterSpacing: 10,
        textAlign: 'center',
        zIndex: 5,
      }),
      txtLayer('alb3_title', 'Headline Trap Title', 'NIGHT SHIFT', 40, 108, 1000, 162, '#FFFFFF', {
        fontFamily: 'Anton',
        fontWeight: '900',
        letterSpacing: 3,
        textAlign: 'center',
        zIndex: 4,
      }),
      imgLayer(
        'alb3_halo',
        'Spiked Chrome Halo Crown',
        '/images/studio-2026/nb3-27-chrome-spiked-chrome-halo-crown.webp',
        345,
        245,
        390,
        220,
        { opacity: 0.9, zIndex: 5 }
      ),
      imgLayer(
        'alb3_panther',
        'Prowling Black Panther',
        '/images/studio-2026/nb3-27-mammal-black-panther-prowling.webp',
        105,
        310,
        870,
        620,
        { zIndex: 6 }
      ),
      rectLayer('alb3_line', 'Crimson Rule', 72, 916, 750, 3, '#EF4444', { zIndex: 7 }),
      txtLayer('alb3_sub', 'Tape Tagline', 'NO SLEEP AFTER MIDNIGHT  //  VOL. II', 72, 944, 720, 22, '#E4E4E7', {
        fontFamily: 'IBM Plex Mono',
        fontWeight: '700',
        letterSpacing: 3,
        zIndex: 8,
      }),
      paBadge('alb3_pa', 864, 922, 9),
    ]),
  },

  // 4. MERCURY TEARS — Chrome R&B / Future Soul Cover
  {
    id: 'alb27-chrome-rnb-diva',
    name: 'Mercury Tears — Liquid Chrome R&B Cover',
    category: 'Album Art & Music',
    description: 'High-fashion silver fingerwaves portrait encased in a molten chrome frame with ice-blue rim glow.',
    size: ALBUM_SQUARE,
    state: singleArtboardState(ALBUM_SQUARE, '#0A0D14', [
      radialGlowLayer('alb4_glow1', 'Ice Cobalt Halo', 150, 120, 780, '#38BDF8', 0.45, 1),
      radialGlowLayer('alb4_glow2', 'Silver Mist', 220, 320, 640, '#E2E8F0', 0.25, 1),
      imgLayer(
        'alb4_frame',
        'Molten Chrome Frame',
        '/images/studio-2026/nb3-27-chrome-molten-chrome-poster-frame.webp',
        44,
        44,
        992,
        992,
        { opacity: 0.92, zIndex: 3 }
      ),
      imgLayer(
        'alb4_hero',
        'Liquid Silver R&B Portrait',
        '/images/studio-2026/nb3-27-baddie-fingerwaves-liquid-silver.webp',
        180,
        140,
        720,
        780,
        { zIndex: 5 }
      ),
      rectLayer('alb4_scrim', 'Title Backing Strip', 120, 760, 840, 210, '#0A0D14', {
        opacity: 0.84,
        cornerRadius: 16,
        zIndex: 6,
      }),
      txtLayer('alb4_artist', 'Artist Name', 'SELENA VANE', 140, 782, 800, 24, '#7DD3FC', {
        fontFamily: 'Inter',
        fontWeight: '700',
        letterSpacing: 9,
        textAlign: 'center',
        zIndex: 7,
      }),
      txtLayer('alb4_title', 'Album Title', 'MERCURY TEARS', 110, 824, 860, 102, '#FFFFFF', {
        fontFamily: 'Cormorant Garamond',
        fontWeight: '700',
        letterSpacing: 2,
        textAlign: 'center',
        zIndex: 8,
      }),
    ]),
  },

  // 5. PALMWINE TAPES — Lagos Alte / Indie Afro-Fusion Cover
  {
    id: 'alb27-alte-lagos-sun',
    name: 'Palmwine Tapes — Lagos Alte Cover',
    category: 'Album Art & Music',
    description:
      'Sun-drenched terracotta and cream editorial cover with dynamic off-center Alte styling and djembe accent.',
    size: ALBUM_SQUARE,
    state: singleArtboardState(ALBUM_SQUARE, '#F4E8D4', [
      radialGlowLayer('alb5_sun', 'Warm Sunset Disc', 470, 50, 540, '#EA580C', 0.52, 1),
      imgLayer('alb5_grain', 'Warm Paper Grain', fullBleedTextureUrl('filmGrain', 1080, 1080), 0, 0, 1080, 1080, {
        opacity: 0.22,
        blendMode: 'multiply',
        zIndex: 2,
      }),
      txtLayer('alb5_tag', 'Volume Label', 'SIDE A  //  IKOYI SUNSET SESSIONS', 68, 60, 640, 20, '#9A3412', {
        fontFamily: 'IBM Plex Mono',
        fontWeight: '700',
        letterSpacing: 3,
        zIndex: 5,
      }),
      txtLayer('alb5_title', 'Alte Display Title', 'PALMWINE', 58, 108, 960, 152, '#1C1917', {
        fontFamily: 'Playfair Display',
        fontWeight: '900',
        letterSpacing: -3,
        zIndex: 5,
      }),
      txtLayer('alb5_title2', 'Subtitle Line', 'TAPES VOL. 3', 64, 266, 620, 66, '#C2410C', {
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        letterSpacing: 2,
        zIndex: 5,
      }),
      imgLayer(
        'alb5_hero',
        'Lagos Alte Artist Portrait',
        '/images/studio-2026/nb3-27-boy-lagos-alte-terracotta.webp',
        340,
        245,
        690,
        835,
        { zIndex: 6 }
      ),
      imgLayer(
        'alb5_drum',
        'Afrobeat Djembe Drum',
        '/images/studio-2026/nb3-27-music-afrobeat-djembe-drum.webp',
        64,
        660,
        290,
        340,
        { rotation: -8, zIndex: 7 }
      ),
      txtLayer('alb5_artist', 'Artist Footer', 'TOBI & THE COLLECTIVE', 68, 990, 560, 24, '#1C1917', {
        fontFamily: 'Inter',
        fontWeight: '800',
        letterSpacing: 4,
        zIndex: 8,
      }),
    ]),
  },

  // 6. 2000.WAV — Y2K Holographic CD-R Mixtape Cover
  {
    id: 'alb27-y2k-cyber-mixtape',
    name: '2000.WAV — Y2K Holographic CD-R Cover',
    category: 'Album Art & Music',
    description:
      'Iridescent rainbow CD-R disc floating over deep cobalt cyber-grid with dichroic starburst and pixel-crisp Y2K type.',
    size: ALBUM_SQUARE,
    state: singleArtboardState(ALBUM_SQUARE, '#090D24', [
      radialGlowLayer('alb6_glow1', 'Electric Cyan Glow', 160, 160, 760, '#06B6D4', 0.52, 1),
      radialGlowLayer('alb6_glow2', 'Magenta Prism Aura', 380, 420, 620, '#EC4899', 0.42, 1),
      rectLayer('alb6_box', 'Jewel Case Spine', 42, 42, 86, 996, '#FFFFFF', {
        opacity: 0.12,
        cornerRadius: 8,
        zIndex: 3,
      }),
      txtLayer('alb6_title', 'Headline Title', '2000.WAV', 150, 72, 870, 148, '#FFFFFF', {
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        letterSpacing: -4,
        textAlign: 'center',
        zIndex: 5,
      }),
      imgLayer(
        'alb6_cd',
        'Holographic Rainbow CD-R',
        '/images/studio-2026/nb3-27-y2k-holographic-rainbow-cdr-disc.webp',
        215,
        245,
        650,
        650,
        { rotation: 11, zIndex: 6 }
      ),
      imgLayer(
        'alb6_star',
        'Dichroic Crystal Starburst',
        '/images/studio-2026/nb3-27-y2k-dichroic-crystal-starburst.webp',
        765,
        210,
        215,
        215,
        { rotation: -14, zIndex: 7 }
      ),
      rectLayer('alb6_pill', 'Format Pill', 175, 926, 730, 74, '#090D24', {
        opacity: 0.85,
        cornerRadius: 37,
        stroke: { enabled: true, color: '#38BDF8', width: 2 },
        zIndex: 7,
      }),
      txtLayer(
        'alb6_sub',
        'Artist & Mixtape Info',
        'NOVA.EXE  •  BOOTLEG MIXTAPE 24-BIT',
        195,
        949,
        690,
        24,
        '#E0F2FE',
        {
          fontFamily: 'IBM Plex Mono',
          fontWeight: '700',
          letterSpacing: 3,
          textAlign: 'center',
          zIndex: 8,
        }
      ),
    ]),
  },

  // 7. HEAVEN'S ECHO — Contemporary Gospel / Worship Live Cover
  {
    id: 'alb27-gospel-worship-glory',
    name: "Heaven's Echo — Gospel & Worship Cover",
    category: 'Album Art & Music',
    description:
      'Luminous cathedral ivory and royal gold worship cover with vocal lead, chrome stage mic, and serene serif authority.',
    size: ALBUM_SQUARE,
    state: singleArtboardState(ALBUM_SQUARE, '#120E1D', [
      radialGlowLayer('alb7_glow1', 'Golden Sanctuary Beam', 140, 60, 800, '#FBBF24', 0.56, 1),
      radialGlowLayer('alb7_glow2', 'Violet Choir Aura', 180, 420, 720, '#8B5CF6', 0.36, 1),
      txtLayer('alb7_artist', 'Worship Ministry', 'GRACE COLLECTIVE LIVE', 80, 64, 920, 22, '#FDE68A', {
        fontFamily: 'Inter',
        fontWeight: '700',
        letterSpacing: 8,
        textAlign: 'center',
        zIndex: 5,
      }),
      txtLayer('alb7_title', 'Worship Album Title', "HEAVEN'S ECHO", 50, 114, 980, 112, '#FFFFFF', {
        fontFamily: 'Playfair Display',
        fontWeight: '900',
        letterSpacing: 1,
        textAlign: 'center',
        zIndex: 5,
      }),
      imgLayer(
        'alb7_hero',
        'Vocalist Portrait',
        '/images/studio-2026/nb3-27-chr-female-singer-diva.webp',
        195,
        245,
        690,
        790,
        { zIndex: 6 }
      ),
      imgLayer(
        'alb7_mic',
        'Chrome Stage Microphone',
        '/images/studio-2026/nb3-27-music-chrome-stage-mic.webp',
        780,
        670,
        230,
        340,
        { rotation: 10, zIndex: 7 }
      ),
      rectLayer('alb7_footbg', 'Caption Scrim', 160, 938, 760, 74, '#120E1D', {
        opacity: 0.86,
        cornerRadius: 12,
        stroke: { enabled: true, color: '#F59E0B', width: 1.5 },
        zIndex: 7,
      }),
      txtLayer(
        'alb7_sub',
        'Recording Note',
        'RECORDED LIVE IN WORSHIP  •  ACOUSTIC EDITION',
        180,
        963,
        720,
        20,
        '#FEF3C7',
        {
          fontFamily: 'Inter',
          fontWeight: '700',
          letterSpacing: 3,
          textAlign: 'center',
          zIndex: 8,
        }
      ),
    ]),
  },

  // 8. PRIVATE SCHOOL — Amapiano / Afro-House Cover
  {
    id: 'alb27-amapiano-logdrum',
    name: 'Private School — Amapiano Album Cover',
    category: 'Album Art & Music',
    description:
      'Deep emerald and burnished bronze Amapiano cover pairing Fulani braids editorial portrait with beaded shekere percussion.',
    size: ALBUM_SQUARE,
    state: singleArtboardState(ALBUM_SQUARE, '#071F18', [
      radialGlowLayer('alb8_glow1', 'Emerald Spotlight', 160, 140, 760, '#10B981', 0.45, 1),
      radialGlowLayer('alb8_glow2', 'Warm Gold Rim', 520, 480, 520, '#F59E0B', 0.36, 1),
      txtLayer('alb8_top', 'City & Genre Tag', 'JOHANNESBURG  ×  LAGOS  //  113 BPM', 70, 58, 940, 20, '#6EE7B7', {
        fontFamily: 'IBM Plex Mono',
        fontWeight: '700',
        letterSpacing: 4,
        textAlign: 'center',
        zIndex: 5,
      }),
      txtLayer('alb8_title', 'Amapiano Title', 'PRIVATE SCHOOL', 48, 104, 984, 134, '#FEF3C7', {
        fontFamily: 'Bebas Neue',
        fontWeight: '900',
        letterSpacing: 6,
        textAlign: 'center',
        zIndex: 4,
      }),
      imgLayer(
        'alb8_hero',
        'Fulani Braids Editorial Portrait',
        '/images/studio-2026/nb3-27-baddie-fulani-braids-alte.webp',
        180,
        220,
        720,
        820,
        { zIndex: 6 }
      ),
      imgLayer(
        'alb8_shekere',
        'Beaded Gold Shekere',
        '/images/studio-2026/nb3-27-music-shekere-beaded-gold.webp',
        62,
        710,
        250,
        290,
        { rotation: -14, zIndex: 7 }
      ),
      rectLayer('alb8_bar', 'Artist Nameplate', 560, 916, 456, 88, '#04120E', {
        opacity: 0.9,
        cornerRadius: 10,
        stroke: { enabled: true, color: '#34D399', width: 2 },
        zIndex: 7,
      }),
      txtLayer('alb8_artist', 'Producer Credit', 'KABZA & ZURI', 580, 940, 416, 36, '#FFFFFF', {
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        letterSpacing: 3,
        textAlign: 'center',
        zIndex: 8,
      }),
    ]),
  },

  // 9. VELVET HOUR — Luxury Soul / Quiet Storm Cover
  {
    id: 'alb27-luxury-soul-satin',
    name: 'Velvet Hour — Luxury Soul & R&B Cover',
    category: 'Album Art & Music',
    description:
      'Deep burgundy satin palette with champagne gold vinyl record, glass-skin editorial portrait, and gallery serif spacing.',
    size: ALBUM_SQUARE,
    state: singleArtboardState(ALBUM_SQUARE, '#240710', [
      radialGlowLayer('alb9_glow1', 'Rose Gold Glow', 200, 120, 740, '#F43F5E', 0.42, 1),
      radialGlowLayer('alb9_glow2', 'Champagne Glow', 460, 260, 560, '#FDE68A', 0.28, 1),
      imgLayer(
        'alb9_vinyl',
        'Gold Vinyl Disc',
        '/images/studio-2026/nb3-27-music-gold-vinyl.webp',
        440,
        150,
        560,
        560,
        { opacity: 0.94, zIndex: 4 }
      ),
      imgLayer(
        'alb9_hero',
        'Cream Satin Editorial Portrait',
        '/images/studio-2026/nb3-27-baddie-glass-skin-cream-satin.webp',
        95,
        155,
        660,
        790,
        { zIndex: 6 }
      ),
      rectLayer('alb9_band', 'Editorial Band', 0, 825, 1080, 255, '#19040B', { opacity: 0.88, zIndex: 7 }),
      txtLayer('alb9_title', 'Album Title', 'VELVET HOUR', 68, 858, 944, 114, '#FFF1F2', {
        fontFamily: 'Playfair Display',
        fontWeight: '700',
        letterSpacing: 6,
        textAlign: 'center',
        zIndex: 8,
      }),
      txtLayer(
        'alb9_artist',
        'Artist & Side Info',
        'AMARA SOL  •  SIDE A & B  •  33 RPM',
        68,
        992,
        944,
        22,
        '#FDE68A',
        {
          fontFamily: 'Inter',
          fontWeight: '600',
          letterSpacing: 7,
          textAlign: 'center',
          zIndex: 8,
        }
      ),
    ]),
  },

  // 10. CONCRETE POETRY — 90s Boom-Bap / Conscious Hip-Hop Cover (Illmatic Inspired)
  {
    id: 'alb27-boombox-hiphop-90s',
    name: 'Concrete Poetry — 90s Boom-Bap Cover',
    category: 'Album Art & Music',
    description:
      'Gritty monochrome-and-amber street classic with retro chrome boombox, MC stance, and authoritative condensed type.',
    size: ALBUM_SQUARE,
    state: singleArtboardState(ALBUM_SQUARE, '#171717', [
      radialGlowLayer('alb10_glow', 'Streetlamp Amber', 240, 120, 680, '#D97706', 0.44, 1),
      imgLayer('alb10_grain', '35mm Gritty Grain', fullBleedTextureUrl('filmGrain', 1080, 1080), 0, 0, 1080, 1080, {
        opacity: 0.34,
        blendMode: 'overlay',
        zIndex: 2,
      }),
      rectLayer('alb10_top', 'Top Caution Bar', 0, 0, 1080, 148, '#F59E0B', { zIndex: 4 }),
      txtLayer('alb10_title', 'Hip-Hop Title', 'CONCRETE POETRY', 40, 14, 1000, 118, '#09090B', {
        fontFamily: 'Anton',
        fontWeight: '900',
        letterSpacing: 4,
        textAlign: 'center',
        zIndex: 5,
      }),
      imgLayer(
        'alb10_rapper',
        'MC Mic Pose Cutout',
        '/images/studio-2026/nb3-27-chr-rapper-mic-pose.webp',
        110,
        165,
        620,
        780,
        { zIndex: 6 }
      ),
      imgLayer(
        'alb10_boombox',
        'Chrome Retro Boombox',
        '/images/studio-2026/nb3-27-music-chrome-boombox-retro.webp',
        555,
        560,
        470,
        355,
        { rotation: 6, zIndex: 7 }
      ),
      txtLayer('alb10_artist', 'Artist Signature', 'DANTE K.  //  PROD. BY THE ROOFTOP', 64, 964, 740, 28, '#FFFFFF', {
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        letterSpacing: 3,
        zIndex: 8,
      }),
      paBadge('alb10_pa', 864, 926, 9),
    ]),
  },

  // 11. STATIC NOISE — Alt-Rock / Punk Crimson Cover
  {
    id: 'alb27-rock-guitar-crimson',
    name: 'Static Noise — Alt-Rock & Punk Cover',
    category: 'Album Art & Music',
    description:
      'High-voltage scarlet and black cover with tilted kinetic rockstar guitarist, chrome lightning bolt, and torn-zine urgency.',
    size: ALBUM_SQUARE,
    state: singleArtboardState(ALBUM_SQUARE, '#B91C1C', [
      radialGlowLayer('alb11_glow', 'Black Vignette Core', 190, 200, 720, '#09090B', 0.65, 1),
      imgLayer('alb11_grain', 'Xerox Noise Texture', fullBleedTextureUrl('filmGrain', 1080, 1080), 0, 0, 1080, 1080, {
        opacity: 0.3,
        blendMode: 'multiply',
        zIndex: 2,
      }),
      rectLayer('alb11_slash', 'Diagonal Tape Strip', -60, 130, 1200, 190, '#09090B', { rotation: -4, zIndex: 3 }),
      txtLayer('alb11_title', 'Rock Album Title', 'STATIC NOISE', 40, 148, 1000, 142, '#FFFFFF', {
        fontFamily: 'Anton',
        fontWeight: '900',
        letterSpacing: 5,
        textAlign: 'center',
        rotation: -4,
        zIndex: 5,
      }),
      imgLayer(
        'alb11_guitar',
        'Rockstar Guitarist Cutout',
        '/images/studio-2026/nb3-27-chr-guitarist-rockstar.webp',
        165,
        285,
        750,
        770,
        { rotation: 3, zIndex: 6 }
      ),
      imgLayer(
        'alb11_bolt',
        'Sculpted Chrome Lightning',
        '/images/studio-2026/nb3-27-chrome-sculpted-chrome-lightning-bolt.webp',
        760,
        320,
        245,
        310,
        { rotation: 14, zIndex: 7 }
      ),
      txtLayer('alb11_band', 'Band Name', 'THE DEAD VOLTAGE', 64, 960, 700, 42, '#FFFFFF', {
        fontFamily: 'Bebas Neue',
        fontWeight: '900',
        letterSpacing: 5,
        zIndex: 8,
      }),
      paBadge('alb11_pa', 864, 926, 9),
    ]),
  },

  // 12. COLD BLOODED — UK/NY Drill White Tiger Cover
  {
    id: 'alb27-white-tiger-drill',
    name: 'Cold Blooded — Drill & Grime Cover',
    category: 'Album Art & Music',
    description:
      'Glacial ice-blue and charcoal cover anchoring an intense white Bengal tiger gaze with barbed-wire chrome halo.',
    size: ALBUM_SQUARE,
    state: singleArtboardState(ALBUM_SQUARE, '#070B12', [
      radialGlowLayer('alb12_glow', 'Glacier Cyan Rim', 150, 140, 780, '#0EA5E9', 0.5, 1),
      txtLayer('alb12_artist', 'Artist Header', 'NORTHSIDE DRILL  //  EP', 70, 56, 940, 22, '#7DD3FC', {
        fontFamily: 'IBM Plex Mono',
        fontWeight: '700',
        letterSpacing: 6,
        textAlign: 'center',
        zIndex: 5,
      }),
      txtLayer('alb12_title', 'Drill Headline', 'COLD BLOODED', 36, 102, 1008, 142, '#F8FAFC', {
        fontFamily: 'Bebas Neue',
        fontWeight: '900',
        letterSpacing: 5,
        textAlign: 'center',
        zIndex: 4,
      }),
      imgLayer(
        'alb12_halo',
        'Chrome Barbed Wire Halo',
        '/images/studio-2026/nb3-27-chrome-chrome-barbed-wire-halo.webp',
        265,
        215,
        550,
        220,
        { opacity: 0.9, zIndex: 5 }
      ),
      imgLayer(
        'alb12_tiger',
        'White Bengal Tiger Cutout',
        '/images/studio-2026/nb3-27-mammal-white-bengal-tiger.webp',
        120,
        280,
        840,
        660,
        { zIndex: 6 }
      ),
      txtLayer('alb12_sub', 'Producer Footer', 'ZERO DEGREES  •  LONDON TO LAGOS', 68, 964, 720, 22, '#BAE6FD', {
        fontFamily: 'Inter',
        fontWeight: '700',
        letterSpacing: 4,
        zIndex: 8,
      }),
      paBadge('alb12_pa', 864, 924, 9),
    ]),
  },

  // 13. SUNDAY TAPE — Lo-Fi / Matcha Chill Beats Cover
  {
    id: 'alb27-lofi-matcha-beats',
    name: 'Sunday Tape — Lo-Fi & Chill Beats Cover',
    category: 'Album Art & Music',
    description:
      'Calm sage-matcha editorial cover pairing minimal Scandi portrait, frosted cassette tape, and crisp typewriter metadata.',
    size: ALBUM_SQUARE,
    state: singleArtboardState(ALBUM_SQUARE, '#DDE7D5', [
      radialGlowLayer('alb13_glow', 'Soft Sunlit Halo', 420, 60, 560, '#FEF9C3', 0.65, 1),
      rectLayer('alb13_card', 'Inner Matte Border', 44, 44, 992, 992, 'transparent', {
        stroke: { enabled: true, color: '#1F3A2C', width: 3 },
        zIndex: 3,
      }),
      txtLayer('alb13_meta', 'Tape Speed', '82 BPM  •  SIDE B  •  LO-FI INSTRUMENTALS', 78, 76, 924, 20, '#1F3A2C', {
        fontFamily: 'IBM Plex Mono',
        fontWeight: '700',
        letterSpacing: 3,
        zIndex: 5,
      }),
      txtLayer('alb13_title', 'Lo-Fi Album Title', 'SUNDAY TAPE', 72, 118, 936, 132, '#10241A', {
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        letterSpacing: -4,
        zIndex: 5,
      }),
      imgLayer(
        'alb13_hero',
        'Scandi Matcha Portrait',
        '/images/studio-2026/nb3-27-baddie-scandi-trench-matcha.webp',
        345,
        255,
        665,
        780,
        { zIndex: 6 }
      ),
      imgLayer(
        'alb13_tape',
        'Frosted Magenta Cassette Tape',
        '/images/studio-2026/nb3-27-y2k-frosted-magenta-cassette-tape.webp',
        80,
        635,
        320,
        245,
        { rotation: -11, zIndex: 7 }
      ),
      txtLayer('alb13_artist', 'Beatmaker Name', 'MOCHI & RAIN', 82, 944, 420, 32, '#10241A', {
        fontFamily: 'Playfair Display',
        fontWeight: '700',
        letterSpacing: 1,
        zIndex: 8,
      }),
    ]),
  },

  // 14. WAREHOUSE 04 — Acid House / Underground Rave Cover
  {
    id: 'alb27-house-rave-acid',
    name: 'Warehouse 04 — Acid House & Techno Cover',
    category: 'Album Art & Music',
    description:
      'High-impact acid-lime and pitch-black rave cover with jelly smiley centerpiece, DJ mixer hardware, and industrial typography.',
    size: ALBUM_SQUARE,
    state: singleArtboardState(ALBUM_SQUARE, '#070807', [
      radialGlowLayer('alb14_glow', 'Acid Lime Flood', 150, 150, 780, '#A3E635', 0.52, 1),
      rectLayer('alb14_strip', 'Industrial Top Bar', 48, 48, 984, 58, '#A3E635', { zIndex: 4 }),
      txtLayer(
        'alb14_bar_txt',
        'BPM & Warehouse Info',
        'ACID HOUSE  //  132 BPM  //  04:00 AM WAREHOUSE SET',
        64,
        65,
        952,
        22,
        '#070807',
        {
          fontFamily: 'IBM Plex Mono',
          fontWeight: '700',
          letterSpacing: 3,
          textAlign: 'center',
          zIndex: 5,
        }
      ),
      imgLayer(
        'alb14_smiley',
        'Acid Lime Jelly Smiley',
        '/images/studio-2026/nb3-27-y2k-acid-lime-jelly-smiley.webp',
        255,
        155,
        570,
        570,
        { rotation: -8, zIndex: 6 }
      ),
      imgLayer(
        'alb14_mixer',
        'DJ Mixer Controller',
        '/images/studio-2026/nb3-27-music-dj-mixer-controller.webp',
        585,
        575,
        435,
        310,
        { rotation: 9, zIndex: 7 }
      ),
      txtLayer('alb14_title', 'EP Title', 'WAREHOUSE 04', 56, 775, 968, 152, '#ECFCCB', {
        fontFamily: 'Anton',
        fontWeight: '900',
        letterSpacing: 4,
        zIndex: 8,
      }),
      txtLayer('alb14_artist', 'DJ Credit', 'DJ KINETIC  •  EXTENDED CLUB MIXES', 60, 954, 920, 24, '#A3E635', {
        fontFamily: 'Space Grotesk',
        fontWeight: '700',
        letterSpacing: 4,
        zIndex: 8,
      }),
    ]),
  },

  // 15. MAIN CHARACTER — Gen-Z Pop Star Gloss Cover
  {
    id: 'alb27-pop-star-baddie',
    name: 'Main Character — Pop Star Album Cover',
    category: 'Album Art & Music',
    description:
      'Hot magenta and chrome pop-star cover built around direct eye contact, holographic disco star, and glossy centerpiece lettering.',
    size: ALBUM_SQUARE,
    state: singleArtboardState(ALBUM_SQUARE, '#3B0726', [
      radialGlowLayer('alb15_glow1', 'Hot Magenta Spotlight', 140, 120, 800, '#EC4899', 0.62, 1),
      radialGlowLayer('alb15_glow2', 'Soft Pink Highlight', 260, 240, 540, '#FBCFE8', 0.28, 1),
      txtLayer('alb15_top', 'Artist Monogram', 'ZARA NOVA', 80, 52, 920, 26, '#FBCFE8', {
        fontFamily: 'Inter',
        fontWeight: '800',
        letterSpacing: 11,
        textAlign: 'center',
        zIndex: 5,
      }),
      txtLayer('alb15_bg', 'Big Pop Background Type', 'ICON', 40, 96, 1000, 236, '#F472B6', {
        fontFamily: 'Anton',
        fontWeight: '900',
        letterSpacing: 8,
        textAlign: 'center',
        opacity: 0.45,
        zIndex: 3,
      }),
      imgLayer(
        'alb15_star',
        'Holographic Disco Star',
        '/images/studio-2026/nb3-27-y2k-holographic-mirror-disco-star.webp',
        760,
        150,
        245,
        245,
        { rotation: 16, zIndex: 5 }
      ),
      imgLayer(
        'alb15_hero',
        'Afro Chrome Corset Portrait',
        '/images/studio-2026/nb3-27-baddie-afro-chrome-corset.webp',
        180,
        170,
        720,
        850,
        { zIndex: 6 }
      ),
      rectLayer('alb15_strip', 'Bottom Title Ribbon', 0, 864, 1080, 216, '#1F0314', { opacity: 0.86, zIndex: 7 }),
      txtLayer('alb15_title', 'Pop Album Title', 'MAIN CHARACTER', 48, 892, 984, 110, '#FFFFFF', {
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        letterSpacing: -2,
        textAlign: 'center',
        zIndex: 8,
      }),
      txtLayer('alb15_sub', 'Track Teaser', '12 TRACKS  •  THE DEBUT STUDIO ALBUM', 48, 1014, 984, 20, '#F9A8D4', {
        fontFamily: 'Inter',
        fontWeight: '700',
        letterSpacing: 5,
        textAlign: 'center',
        zIndex: 8,
      }),
    ]),
  },

  // 16. DUST & GOLD — Modern Country / Americana Western Cover
  {
    id: 'alb27-desert-stallion-country',
    name: 'Dust & Gold — Modern Country & Folk Cover',
    category: 'Album Art & Music',
    description:
      'Warm saddle-brown and sunlit ivory Americana cover featuring a rearing white Arabian stallion and classic slab-serif presence.',
    size: ALBUM_SQUARE,
    state: singleArtboardState(ALBUM_SQUARE, '#1E140D', [
      radialGlowLayer('alb16_glow', 'Desert Gold Sun', 160, 120, 760, '#D97706', 0.56, 1),
      imgLayer('alb16_grain', 'Analog Vintage Grain', fullBleedTextureUrl('filmGrain', 1080, 1080), 0, 0, 1080, 1080, {
        opacity: 0.28,
        blendMode: 'overlay',
        zIndex: 2,
      }),
      rectLayer('alb16_frame', 'Western Double Border', 40, 40, 1000, 1000, 'transparent', {
        stroke: { enabled: true, color: '#FDE68A', width: 2 },
        opacity: 0.7,
        zIndex: 3,
      }),
      txtLayer('alb16_artist', 'Artist Header', 'WYATT COLE', 80, 68, 920, 26, '#FDE68A', {
        fontFamily: 'Inter',
        fontWeight: '700',
        letterSpacing: 9,
        textAlign: 'center',
        zIndex: 5,
      }),
      txtLayer('alb16_title', 'Country Album Title', 'DUST & GOLD', 48, 114, 984, 134, '#FFFBEB', {
        fontFamily: 'Alfa Slab One',
        fontWeight: '400',
        letterSpacing: 2,
        textAlign: 'center',
        zIndex: 5,
      }),
      imgLayer(
        'alb16_horse',
        'White Arabian Stallion',
        '/images/studio-2026/nb3-27-mammal-white-arabian-stallion.webp',
        160,
        265,
        760,
        720,
        { zIndex: 6 }
      ),
      imgLayer(
        'alb16_ticket',
        'Golden Ticket Stub',
        '/images/studio-2026/nb3-27-music-golden-ticket-stub.webp',
        760,
        825,
        245,
        155,
        { rotation: -9, zIndex: 7 }
      ),
      txtLayer('alb16_sub', 'Session Credits', 'NASHVILLE SESSIONS  •  ACOUSTIC STEREO', 74, 976, 680, 20, '#FCD34D', {
        fontFamily: 'IBM Plex Mono',
        fontWeight: '700',
        letterSpacing: 3,
        zIndex: 8,
      }),
    ]),
  },

  // 17. BLUE MIDNIGHT — Classic Blue Note Swiss-Jazz Cover
  {
    id: 'alb27-midnight-jazz-vinyl',
    name: 'Blue Midnight — Blue Note Jazz Cover',
    category: 'Album Art & Music',
    description:
      'Asymmetric mid-century Swiss-Jazz grid in electric cobalt and ivory with sharp pinstripe portrait and platinum record detail.',
    size: ALBUM_SQUARE,
    state: singleArtboardState(ALBUM_SQUARE, '#0A2463', [
      rectLayer('alb17_panel', 'Ivory Typographic Column', 0, 0, 440, 1080, '#F8F5EE', { zIndex: 3 }),
      rectLayer('alb17_accent', 'Cobalt Rule', 440, 0, 12, 1080, '#38BDF8', { zIndex: 4 }),
      txtLayer('alb17_cat', 'Catalog Index', 'HI-FI STEREO  //  BLP-2027', 44, 58, 360, 18, '#0A2463', {
        fontFamily: 'IBM Plex Mono',
        fontWeight: '700',
        letterSpacing: 2,
        zIndex: 5,
      }),
      txtLayer('alb17_title1', 'Jazz Title Line 1', 'BLUE', 42, 130, 370, 124, '#0A2463', {
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        letterSpacing: -4,
        zIndex: 5,
      }),
      txtLayer('alb17_title2', 'Jazz Title Line 2', 'MID', 42, 256, 370, 124, '#0A2463', {
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        letterSpacing: -4,
        zIndex: 5,
      }),
      txtLayer('alb17_title3', 'Jazz Title Line 3', 'NIGHT', 42, 382, 370, 124, '#1D4ED8', {
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        letterSpacing: -4,
        zIndex: 5,
      }),
      txtLayer(
        'alb17_musicians',
        'Quartet Credits',
        'MARCUS COLE QUARTET\nTENOR SAX • UPRIGHT BASS\nRHODES • DRUMS',
        44,
        830,
        360,
        22,
        '#0F172A',
        {
          fontFamily: 'Inter',
          fontWeight: '700',
          letterSpacing: 1,
          lineHeight: 1.5,
          zIndex: 5,
        }
      ),
      radialGlowLayer('alb17_glow', 'Cobalt Stage Halo', 470, 140, 580, '#60A5FA', 0.45, 2),
      imgLayer(
        'alb17_hero',
        'Pinstripe Suit Portrait',
        '/images/studio-2026/nb3-27-boy-pinstripe-suit-shades.webp',
        455,
        150,
        610,
        880,
        { zIndex: 6 }
      ),
      imgLayer(
        'alb17_plaque',
        'Platinum Record Plaque',
        '/images/studio-2026/nb3-27-music-platinum-record-plaque.webp',
        825,
        62,
        195,
        195,
        { rotation: 7, zIndex: 7 }
      ),
    ]),
  },

  // 18. OVERDRIVE — EDM / Cyber Rave DJ Cover
  {
    id: 'alb27-cyber-rave-dj',
    name: 'Overdrive — EDM & Cyber DJ Cover',
    category: 'Album Art & Music',
    description:
      'High-energy electric violet and cyan festival cover featuring DJ headphones cutout, cyber boombox, and kinetic slanted title.',
    size: ALBUM_SQUARE,
    state: singleArtboardState(ALBUM_SQUARE, '#090617', [
      radialGlowLayer('alb18_glow1', 'Ultraviolet Burst', 120, 100, 820, '#7C3AED', 0.62, 1),
      radialGlowLayer('alb18_glow2', 'Electric Cyan Rim', 460, 480, 580, '#06B6D4', 0.48, 1),
      txtLayer('alb18_eyebrow', 'Festival Tag', 'MAIN STAGE ANTHEM  //  140 BPM', 64, 52, 952, 22, '#67E8F9', {
        fontFamily: 'IBM Plex Mono',
        fontWeight: '700',
        letterSpacing: 5,
        textAlign: 'center',
        zIndex: 5,
      }),
      txtLayer('alb18_title', 'EDM Title', 'OVERDRIVE', 34, 96, 1012, 166, '#FFFFFF', {
        fontFamily: 'Russo One',
        fontWeight: '400',
        letterSpacing: 3,
        textAlign: 'center',
        zIndex: 4,
      }),
      imgLayer(
        'alb18_dj',
        'DJ Headphones Cutout',
        '/images/studio-2026/nb3-27-chr-dj-headphones.webp',
        160,
        220,
        740,
        820,
        { zIndex: 6 }
      ),
      imgLayer(
        'alb18_boom',
        'Iridescent Cyber Boombox',
        '/images/studio-2026/nb3-27-y2k-iridescent-cyber-boombox.webp',
        56,
        705,
        320,
        245,
        { rotation: -10, zIndex: 7 }
      ),
      rectLayer('alb18_pill', 'Artist Pill', 560, 932, 464, 78, '#090617', {
        opacity: 0.88,
        cornerRadius: 39,
        stroke: { enabled: true, color: '#A78BFA', width: 2 },
        zIndex: 7,
      }),
      txtLayer('alb18_artist', 'DJ Name', 'SYNTHIA × KROWN', 580, 955, 424, 30, '#FFFFFF', {
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        letterSpacing: 3,
        textAlign: 'center',
        zIndex: 8,
      }),
    ]),
  },

  // 19. LUCID DRIFT — Dream Pop / Ethereal Synthwave Cover
  {
    id: 'alb27-indie-dream-opal',
    name: 'Lucid Drift — Dream Pop & Synth Cover',
    category: 'Album Art & Music',
    description:
      'Ethereal midnight lavender and opal dream-pop cover with floating liquid crescent moon and holographic portrait.',
    size: ALBUM_SQUARE,
    state: singleArtboardState(ALBUM_SQUARE, '#140F2D', [
      radialGlowLayer('alb19_glow1', 'Lavender Dream Aura', 180, 120, 760, '#C084FC', 0.48, 1),
      radialGlowLayer('alb19_glow2', 'Opal Teal Horizon', 220, 520, 680, '#2DD4BF', 0.32, 1),
      imgLayer(
        'alb19_moon',
        'Liquid Opal Crescent Moon',
        '/images/studio-2026/nb3-27-y2k-liquid-opal-crescent-moon.webp',
        720,
        82,
        285,
        285,
        { rotation: 12, zIndex: 5 }
      ),
      imgLayer(
        'alb19_hero',
        'Cyber Holo Puffer Portrait',
        '/images/studio-2026/nb3-27-baddie-cyber-holo-puffer.webp',
        175,
        165,
        730,
        810,
        { zIndex: 6 }
      ),
      rectLayer('alb19_glass', 'Lower Frosted Band', 68, 795, 944, 224, '#0D0920', {
        opacity: 0.84,
        cornerRadius: 20,
        stroke: { enabled: true, color: '#E9D5FF', width: 1.5 },
        zIndex: 7,
      }),
      txtLayer('alb19_title', 'Dream Pop Title', 'LUCID DRIFT', 96, 822, 888, 108, '#FAF5FF', {
        fontFamily: 'Cormorant Garamond',
        fontWeight: '700',
        letterSpacing: 8,
        textAlign: 'center',
        zIndex: 8,
      }),
      txtLayer('alb19_artist', 'Artist & Format', 'LUNA PARK  •  DREAM POP EP  •  2027', 96, 956, 888, 22, '#D8B4FE', {
        fontFamily: 'Inter',
        fontWeight: '600',
        letterSpacing: 6,
        textAlign: 'center',
        zIndex: 8,
      }),
    ]),
  },

  // 20. CROWN HEAVY — African Male Lion Anthem / Afro-Rap Cover
  {
    id: 'alb27-lion-king-anthem',
    name: 'Crown Heavy — Lion Anthem Album Cover',
    category: 'Album Art & Music',
    description:
      'Commanding obsidian-and-gold anthem cover anchored by a majestic African male lion, gold disco orb, and monumental serif type.',
    size: ALBUM_SQUARE,
    state: singleArtboardState(ALBUM_SQUARE, '#0B0907', [
      radialGlowLayer('alb20_glow1', 'Royal Gold Backlight', 150, 120, 780, '#EAB308', 0.56, 1),
      radialGlowLayer('alb20_glow2', 'Warm Bronze Glow', 210, 440, 660, '#92400E', 0.38, 1),
      txtLayer('alb20_artist', 'Artist Header', 'ZION KINGSLEY', 70, 56, 940, 26, '#FDE047', {
        fontFamily: 'Inter',
        fontWeight: '800',
        letterSpacing: 10,
        textAlign: 'center',
        zIndex: 5,
      }),
      txtLayer('alb20_title', 'Anthem Title', 'CROWN HEAVY', 42, 102, 996, 136, '#FFFFFF', {
        fontFamily: 'Cinzel',
        fontWeight: '900',
        letterSpacing: 4,
        textAlign: 'center',
        zIndex: 4,
      }),
      imgLayer(
        'alb20_disco',
        'Gold Disco Orb Accent',
        '/images/studio-2026/nb3-27-music-disco-ball-gold.webp',
        815,
        220,
        200,
        200,
        { opacity: 0.9, zIndex: 5 }
      ),
      imgLayer(
        'alb20_lion',
        'African Male Lion Cutout',
        '/images/studio-2026/nb3-27-mammal-african-male-lion.webp',
        125,
        255,
        830,
        710,
        { zIndex: 6 }
      ),
      rectLayer('alb20_rule', 'Gold Accent Rule', 68, 922, 740, 2, '#EAB308', { opacity: 0.85, zIndex: 7 }),
      txtLayer('alb20_sub', 'Album Edition', 'THE SOVEREIGN ALBUM  •  LAGOS TO LONDON', 68, 948, 740, 22, '#FEF08A', {
        fontFamily: 'IBM Plex Mono',
        fontWeight: '700',
        letterSpacing: 3,
        zIndex: 8,
      }),
      paBadge('alb20_pa', 864, 924, 9),
    ]),
  },
];
