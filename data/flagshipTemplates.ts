import { CanvasSize } from '../types';
import type { StarterTemplate, TemplateState } from './templates';
import { CORE_VECTOR_GRAPHIC_PACKS } from '../constants/coreVectorGraphicPacks';
import { FRAME_LIBRARY } from '../constants/frameLibrary';
import {
  FLUENT_3D_CATALOG,
  PROMO_BADGE_PALETTES,
  buildEditablePromoBadgeSvg,
  PromoBadgeShape,
} from '../services/scalableAssetsService';
import { TEXTURE_DEFINITIONS } from '../services/textureOverlayEngine';

export function svgDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

function packAssetUrl(packId: string, assetId: string): string {
  const pack = CORE_VECTOR_GRAPHIC_PACKS.find((p) => p.id === packId);
  const item = pack?.items.find((i) => i.id === assetId);
  return item ? svgDataUrl(item.svgData) : '';
}

function fluent3dUrl(id: string): string {
  const item = FLUENT_3D_CATALOG.find((i) => i.id === id);
  return item?.url || '';
}

export function badgeUrl(text: string, shape: PromoBadgeShape, paletteId: string): string {
  const pal = PROMO_BADGE_PALETTES.find((p) => p.id === paletteId) || PROMO_BADGE_PALETTES[0];
  return svgDataUrl(buildEditablePromoBadgeSvg(text, shape, pal));
}

export function fullBleedTextureUrl(textureId: string, w: number, h: number): string {
  const def = TEXTURE_DEFINITIONS[textureId];
  if (!def) {
    return '';
  }
  const raw = def.generateSvgUri();
  const wrapped = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><image href="${raw}" width="${w}" height="${h}" preserveAspectRatio="none" /></svg>`;
  return svgDataUrl(wrapped);
}

const DEFAULT_FILTERS = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  blur: 0,
  opacity: 1,
  vignette: 0,
  sepia: 0,
  grayscale: 0,
  hueRotate: 0,
};

export function singleArtboardState(size: CanvasSize, bg: string, layers: any[]): TemplateState {
  return {
    artboards: [
      {
        id: 'ab-1',
        name: 'Artboard 1',
        x: 0,
        y: 0,
        width: size.width,
        height: size.height,
        backgroundColor: bg,
        layers,
      },
    ],
    layers,
    activeArtboardId: 'ab-1',
    canvasSize: size,
    canvasBackgroundColor: bg,
    canvasFilters: { ...DEFAULT_FILTERS },
  };
}

export function imgLayer(
  id: string,
  name: string,
  src: string,
  x: number,
  y: number,
  width: number,
  height: number,
  extra: Record<string, any> = {}
) {
  return {
    id,
    type: 'image',
    name,
    src,
    x,
    y,
    width,
    height,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    ...extra,
  };
}

export function txtLayer(
  id: string,
  name: string,
  text: string,
  x: number,
  y: number,
  width: number,
  fontSize: number,
  color: string,
  extra: Record<string, any> = {}
) {
  return {
    id,
    type: 'text',
    name,
    text,
    x,
    y,
    width,
    height: Math.round(fontSize * 1.3),
    fontSize,
    fontFamily: 'Space Grotesk',
    fontWeight: '900',
    fontStyle: 'normal',
    textAlign: 'left',
    color,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    ...extra,
  };
}

export function rectLayer(
  id: string,
  name: string,
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
  extra: Record<string, any> = {}
) {
  return {
    id,
    type: 'rectangle',
    name,
    x,
    y,
    width,
    height,
    color,
    cornerRadius: 0,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    ...extra,
  };
}

export function photoFrameLayer(
  id: string,
  name: string,
  frameId: string,
  photoSrc: string,
  x: number,
  y: number,
  width: number,
  height: number,
  extra: Record<string, any> = {}
) {
  const frame = FRAME_LIBRARY.find((f) => f.id === frameId) || FRAME_LIBRARY[0];
  return {
    id,
    type: 'path',
    name,
    isFrame: true,
    pathData: frame.pathData,
    viewBox: frame.viewBox,
    x,
    y,
    width,
    height,
    color: '#18181b',
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    imageFill: {
      src: photoSrc,
      fit: 'cover',
      offsetX: 0,
      offsetY: 0,
      scale: 1,
    },
    ...extra,
  };
}

/**
 * 12 Flagship Agency-Grade Studio Templates
 * Built with Liquid Chrome, Bubble 3D Text, Thermal Heatmaps, 118 Fluent 3D Vault renders,
 * 18 Studio Graphic Packs, Full-Bleed Film Burns, and Multi-Artboard Carousels.
 */
export const FLAGSHIP_STUDIO_TEMPLATES: StarterTemplate[] = [
  // 1. Y2K Liquid Chrome Streetwear Drop Poster
  {
    id: 'flagship_y2k_chrome_drop',
    name: 'Y2K Liquid Chrome Streetwear Drop',
    category: 'Social',
    description: 'Liquid Chrome typography, Neo-Tribal wings, 3D sneaker render, barcode tag & 35mm film burn.',
    size: { width: 1080, height: 1350, name: 'Instagram Portrait' },
    state: singleArtboardState({ width: 1080, height: 1350, name: 'Instagram Portrait' }, '#07070b', [
      imgLayer('fl1_spot', 'Studio Spotlight', fullBleedTextureUrl('obsidianViolet', 1080, 1350), 0, 0, 1080, 1350, {
        opacity: 0.85,
        blendMode: 'screen',
      }),
      imgLayer(
        'fl1_burn',
        '35mm Crimson Film Burn',
        fullBleedTextureUrl('filmBurnCrimson', 1080, 1350),
        0,
        0,
        1080,
        1350,
        {
          opacity: 0.45,
          blendMode: 'screen',
        }
      ),
      imgLayer(
        'fl1_wings',
        'Neo-Tribal Cyber Wings',
        packAssetUrl('neo-tribal', 'nt-cyber-wings'),
        140,
        120,
        800,
        400,
        {
          opacity: 0.25,
        }
      ),
      photoFrameLayer(
        'fl1_photo_frame',
        'Editorial Streetwear Photo Frame',
        'frame-torn-paper',
        '/styles/acid_streetwear.jpg',
        160,
        540,
        760,
        490,
        { opacity: 0.85 }
      ),
      imgLayer(
        'fl1_world',
        'Worldwide Certified Badge',
        packAssetUrl('streetwear-stamps', 'st-worldwide-globe'),
        64,
        58,
        220,
        94
      ),
      imgLayer(
        'fl1_star_tr',
        'Stretched Y2K Sparkle',
        packAssetUrl('starburst-vault', 'sb-stretched-spark'),
        880,
        56,
        130,
        130
      ),
      txtLayer('fl1_title1', 'Chrome Headline', 'ARCHIVE', 64, 178, 952, 152, '#e4e4e7', {
        textAlign: 'center',
        letterSpacing: -4,
        surfaceEffect: { enabled: true, preset: 'liquid-chrome', intensity: 1.2 },
      }),
      txtLayer('fl1_title2', 'Chrome Drop Number', 'DROP 04', 64, 386, 952, 138, '#e4e4e7', {
        textAlign: 'center',
        letterSpacing: 4,
        surfaceEffect: { enabled: true, preset: 'liquid-chrome', intensity: 1.15 },
      }),
      imgLayer(
        'fl1_shoe',
        '3D Streetwear Sneaker',
        '/images/studio-2026/nb3-27-bb-hightop-court-sneaker.webp',
        260,
        500,
        560,
        560,
        {
          rotation: -12,
        }
      ),
      imgLayer('fl1_badge', 'Acid Limited Badge', badgeUrl('LIMITED', 'starburst', 'acid'), 740, 540, 250, 250, {
        rotation: 12,
      }),
      imgLayer(
        'fl1_barcode',
        'Industrial Barcode Tag',
        packAssetUrl('streetwear-stamps', 'st-barcode-block'),
        64,
        1130,
        260,
        148
      ),
      imgLayer('fl1_care', 'Garment Care Spec', packAssetUrl('streetwear-stamps', 'st-care-icons'), 740, 1175, 276, 98),
      txtLayer('fl1_sub', 'Drop Date', 'ONLINE & IN-STORE  //  NOV 2026', 64, 1055, 952, 26, '#c4f135', {
        textAlign: 'center',
        fontWeight: '800',
        letterSpacing: 5,
      }),
    ]),
  },

  // 5. E-Commerce 3-Slide Flash Sale Carousel (Multi-Artboard!)
  {
    id: 'flagship_ecommerce_carousel_3slide',
    name: 'E-Commerce 3-Slide Flash Sale Carousel',
    category: 'Business',
    description: 'Complete 3-slide Instagram Carousel with Gold Chrome headline, 50% OFF badge, 5-star proof & CTA.',
    size: { width: 1080, height: 1080, name: 'Instagram Carousel (3 Slides)' },
    state: {
      artboards: [
        {
          id: 'ab-slide-1',
          name: 'Slide 1 — Hook',
          x: 0,
          y: 0,
          width: 1080,
          height: 1080,
          backgroundColor: '#09090b',
          layers: [
            imgLayer('fl5_s1_spot', 'Spotlight', fullBleedTextureUrl('obsidianViolet', 1080, 1080), 0, 0, 1080, 1080, {
              opacity: 0.85,
              blendMode: 'screen',
            }),
            imgLayer(
              'fl5_s1_badge',
              '50% OFF Starburst',
              badgeUrl('50% OFF', 'starburst', 'crimson'),
              740,
              70,
              260,
              260,
              {
                rotation: 10,
              }
            ),
            txtLayer('fl5_s1_t1', 'Gold Headline', 'FLASH', 70, 120, 720, 148, '#facc15', {
              surfaceEffect: { enabled: true, preset: 'gold-chrome', intensity: 1.15 },
            }),
            txtLayer('fl5_s1_t2', 'White Headline', 'SALE', 70, 326, 720, 148, '#ffffff'),
            imgLayer(
              'fl5_s1_bags',
              '3D Luxury Product Drop',
              '/images/studio-2026/nb3-27-beauty-crystal-perfume-flacon.webp',
              310,
              460,
              460,
              460
            ),
            imgLayer(
              'fl5_s1_swipe',
              'Swipe Up Pill',
              packAssetUrl('ui-saas-cards', 'ui-swipe-pill'),
              360,
              930,
              360,
              116
            ),
          ],
        },
        {
          id: 'ab-slide-2',
          name: 'Slide 2 — Proof',
          x: 1180,
          y: 0,
          width: 1080,
          height: 1080,
          backgroundColor: '#0f172a',
          layers: [
            imgLayer('fl5_s2_aur', 'Aurora Mesh', fullBleedTextureUrl('auroraBorealis', 1080, 1080), 0, 0, 1080, 1080, {
              opacity: 0.45,
              blendMode: 'screen',
            }),
            imgLayer(
              'fl5_s2_stars',
              '5-Star Rating Pill',
              packAssetUrl('ui-saas-cards', 'ui-five-stars'),
              320,
              110,
              440,
              132
            ),
            txtLayer('fl5_s2_t1', 'Proof Title', 'RATED #1 BY\n12,000+ BUYERS', 80, 290, 920, 92, '#ffffff', {
              textAlign: 'center',
              lineHeight: 1.1,
            }),
            imgLayer(
              'fl5_s2_trophy',
              '3D Championship Trophy',
              '/images/studio-2026/nb3-27-bb-championship-trophy.webp',
              150,
              520,
              360,
              360
            ),
            imgLayer(
              'fl5_s2_card',
              'Growth Metric Card',
              packAssetUrl('ui-saas-cards', 'ui-growth-sparkline'),
              530,
              580,
              420,
              252
            ),
          ],
        },
        {
          id: 'ab-slide-3',
          name: 'Slide 3 — CTA',
          x: 2360,
          y: 0,
          width: 1080,
          height: 1080,
          backgroundColor: '#c4f135',
          layers: [
            imgLayer(
              'fl5_s3_rocket',
              '3D Chrome Lightning Emblem',
              '/images/studio-2026/nb3-27-chrome-sculpted-chrome-lightning-bolt.webp',
              330,
              90,
              420,
              420
            ),
            txtLayer('fl5_s3_t1', 'CTA Headline', 'SHOP NOW', 70, 530, 940, 154, '#09090b', {
              textAlign: 'center',
              letterSpacing: -3,
            }),
            imgLayer('fl5_s3_tag', '24H Only Badge', badgeUrl('24 HOURS ONLY', 'pill', 'obsidian'), 280, 760, 520, 208),
          ],
        },
      ],
      activeArtboardId: 'ab-slide-1',
      canvasSize: { width: 1080, height: 1080, name: 'Instagram Carousel (3 Slides)' },
      canvasBackgroundColor: '#09090b',
      canvasFilters: { ...DEFAULT_FILTERS },
    },
  },

  // 6. Viral High-CTR YouTube / CapCut-Killer Thumbnail
  {
    id: 'flagship_viral_yt_thumbnail',
    name: 'Viral Creator Thumbnail (High-CTR)',
    category: 'Video',
    description: 'Punchy slanted headline, 3D lightning & flame, marker circle callout, Live pill & aurora backdrop.',
    size: { width: 1280, height: 720, name: 'YouTube Thumbnail' },
    state: singleArtboardState({ width: 1280, height: 720, name: 'YouTube Thumbnail' }, '#06070d', [
      imgLayer('fl6_aur', 'Northern Aurora Mesh', fullBleedTextureUrl('auroraBorealis', 1280, 720), 0, 0, 1280, 720, {
        opacity: 0.55,
        blendMode: 'screen',
      }),
      imgLayer('fl6_live', 'Live Pill', packAssetUrl('ui-saas-cards', 'ui-live-pill'), 56, 48, 170, 66),
      txtLayer('fl6_t1', 'Main Hook 1', 'THIS CHANGED', 56, 150, 760, 108, '#ffffff', {
        textStroke: { width: 3, color: '#09090b' },
        textShadow: { offsetX: 6, offsetY: 6, blur: 0, color: '#7c3aed' },
        rotation: -2,
      }),
      txtLayer('fl6_t2', 'Main Hook 2', 'EVERYTHING.', 56, 285, 780, 122, '#c4f135', {
        textStroke: { width: 3, color: '#09090b' },
        textShadow: { offsetX: 6, offsetY: 6, blur: 0, color: '#09090b' },
        rotation: -2,
      }),
      imgLayer(
        'fl6_underline',
        'Marker Underline',
        packAssetUrl('marker-doodles', 'md-double-underline'),
        56,
        430,
        520,
        110
      ),
      imgLayer(
        'fl6_arrow',
        'Curved Marker Arrow',
        packAssetUrl('marker-doodles', 'md-curved-arrow'),
        640,
        440,
        180,
        180
      ),
      imgLayer(
        'fl6_bolt',
        '3D Chrome Lightning Bolt',
        '/images/studio-2026/nb3-27-chrome-sculpted-chrome-lightning-bolt.webp',
        840,
        70,
        360,
        360,
        {
          rotation: 12,
        }
      ),
      imgLayer(
        'fl6_fire',
        '3D Mercury Flame Crest',
        '/images/studio-2026/nb3-27-chrome-neotribal-mercury-flame-crest.webp',
        920,
        350,
        280,
        280
      ),
      imgLayer(
        'fl6_cursor',
        'Acid Pointer Cursor',
        packAssetUrl('promo-marketing', 'pm-neon-cursor'),
        760,
        240,
        140,
        140
      ),
    ]),
  },

  // 7. Luxury Editorial Magazine Cover ("AURA")
  {
    id: 'flagship_luxury_magazine',
    name: 'Luxury Editorial Magazine Cover',
    category: 'Social',
    description: 'High-fashion serif masthead, Gold Chrome diamond star, woven spec tag & frosted vellum overlay.',
    size: { width: 1080, height: 1350, name: 'Magazine Cover' },
    state: singleArtboardState({ width: 1080, height: 1350, name: 'Magazine Cover' }, '#f5f1e8', [
      imgLayer('fl7_vellum', 'Frosted Vellum Sheet', fullBleedTextureUrl('tornVellum', 1080, 1350), 0, 0, 1080, 1350, {
        opacity: 0.35,
      }),
      txtLayer('fl7_mast', 'Editorial Masthead', 'AURA', 60, 40, 960, 216, '#111111', {
        fontFamily: 'Playfair Display',
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 18,
      }),
      rectLayer('fl7_rule', 'Editorial Hairline', 80, 326, 920, 3, '#111111'),
      txtLayer('fl7_issue', 'Issue Line', 'ISSUE NO. 04  —  THE CHROME & FORM EDITION', 80, 348, 920, 22, '#52525b', {
        textAlign: 'center',
        fontWeight: '700',
        letterSpacing: 5,
      }),
      photoFrameLayer(
        'fl7_arch_photo',
        'Editorial Arch Photo Frame',
        'frame-retro-arch',
        '/styles/chrome_editorial.jpg',
        190,
        400,
        700,
        730
      ),
      imgLayer(
        'fl7_star',
        'Faceted Diamond Star',
        packAssetUrl('starburst-vault', 'sb-chrome-diamond-star'),
        80,
        520,
        140,
        140,
        {
          surfaceEffect: { enabled: true, preset: 'gold-chrome', intensity: 1.1 },
        }
      ),
      imgLayer('fl7_spec', 'Woven Spec Label', packAssetUrl('streetwear-stamps', 'st-size-tab'), 770, 1140, 230, 134),
      txtLayer('fl7_cover_story', 'Cover Story', 'THE NEW\nMINIMALISM', 80, 1145, 520, 52, '#111111', {
        fontFamily: 'Playfair Display',
        fontWeight: '700',
        lineHeight: 1.1,
      }),
    ]),
  },

  // 12. Brand Identity Guidelines Sheet (Landscape)
  {
    id: 'flagship_brand_identity_sheet',
    name: 'Brand Identity & Style Sheet',
    category: 'Business',
    description:
      'Clean agency brand sheet with kraft paper texture, color palette swatches, 3D product & typography specimen.',
    size: { width: 1440, height: 1080, name: 'Brand Guidelines Sheet' },
    state: singleArtboardState({ width: 1440, height: 1080, name: 'Brand Guidelines Sheet' }, '#f5f1e8', [
      imgLayer('fl12_kraft', 'Paper Grain', fullBleedTextureUrl('paperGrain', 1440, 1080), 0, 0, 1440, 1080, {
        opacity: 0.22,
        blendMode: 'multiply',
      }),
      txtLayer('fl12_kicker', 'Brand Header', 'BRAND IDENTITY GUIDELINES  //  2026', 80, 68, 720, 22, '#71717a', {
        fontWeight: '800',
        letterSpacing: 5,
      }),
      txtLayer('fl12_logo', 'Brand Wordmark', 'ATELIER NOIR', 80, 120, 820, 104, '#09090b', {
        fontFamily: 'Playfair Display',
        fontWeight: '800',
      }),
      rectLayer('fl12_rule', 'Divider', 80, 265, 1280, 2, '#18181b'),
      // Swatches
      rectLayer('fl12_sw1', 'Swatch Obsidian', 80, 320, 240, 200, '#09090b', { cornerRadius: 16 }),
      txtLayer('fl12_sw1_t', 'Hex 1', 'OBSIDIAN  #09090B', 80, 536, 240, 20, '#18181b', { fontWeight: '800' }),
      rectLayer('fl12_sw2', 'Swatch Violet', 350, 320, 240, 200, '#7c3aed', { cornerRadius: 16 }),
      txtLayer('fl12_sw2_t', 'Hex 2', 'STUDIO VIOLET  #7C3AED', 350, 536, 240, 20, '#18181b', { fontWeight: '800' }),
      rectLayer('fl12_sw3', 'Swatch Acid', 620, 320, 240, 200, '#c4f135', { cornerRadius: 16 }),
      txtLayer('fl12_sw3_t', 'Hex 3', 'ACID LIME  #C4F135', 620, 536, 240, 20, '#18181b', { fontWeight: '800' }),
      // Typography specimen
      txtLayer('fl12_type_h', 'Type Specimen Title', 'Aa Bb Cc — Editorial Serif', 80, 640, 760, 56, '#09090b', {
        fontFamily: 'Playfair Display',
        fontWeight: '700',
      }),
      txtLayer(
        'fl12_type_b',
        'Type Specimen Body',
        'Clean geometric sans-serif paired with high-contrast serif display headlines for modern luxury and digital products.',
        80,
        735,
        740,
        26,
        '#3f3f46',
        {
          fontFamily: 'Inter',
          fontWeight: '500',
          lineHeight: 1.5,
        }
      ),
      // Hero product block on right
      rectLayer('fl12_card', 'Dark Showcase Card', 920, 320, 440, 660, '#09090b', { cornerRadius: 28 }),
      imgLayer(
        'fl12_bottle',
        '3D Skincare Serum Dropper',
        '/images/studio-2026/nb3-27-beauty-serum-dropper.webp',
        955,
        410,
        370,
        370
      ),
      imgLayer(
        'fl12_stamp',
        'Archive Stamp',
        packAssetUrl('scifi-hud-collage', 'sh-vintage-stamp'),
        1010,
        810,
        260,
        110
      ),
    ]),
  },
];
