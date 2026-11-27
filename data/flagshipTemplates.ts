import { CanvasSize } from '../types';
import type { StarterTemplate, TemplateState } from './templates';
import { PREMIUM_GRAPHIC_PACKS } from '../constants/premiumGraphicPacks';
import { FRAME_LIBRARY } from '../constants/frameLibrary';
import {
  FLUENT_3D_CATALOG,
  PROMO_BADGE_PALETTES,
  buildEditablePromoBadgeSvg,
  PromoBadgeShape,
} from '../services/scalableAssetsService';
import { TEXTURE_DEFINITIONS } from '../services/textureOverlayEngine';

function svgDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

function packAssetUrl(packId: string, assetId: string): string {
  const pack = PREMIUM_GRAPHIC_PACKS.find((p) => p.id === packId);
  const item = pack?.items.find((i) => i.id === assetId);
  return item ? svgDataUrl(item.svgData) : '';
}

function fluent3dUrl(id: string): string {
  const item = FLUENT_3D_CATALOG.find((i) => i.id === id);
  return item?.url || '';
}

function badgeUrl(text: string, shape: PromoBadgeShape, paletteId: string): string {
  const pal = PROMO_BADGE_PALETTES.find((p) => p.id === paletteId) || PROMO_BADGE_PALETTES[0];
  return svgDataUrl(buildEditablePromoBadgeSvg(text, shape, pal));
}

function fullBleedTextureUrl(textureId: string, w: number, h: number): string {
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

function singleArtboardState(size: CanvasSize, bg: string, layers: any[]): TemplateState {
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

function imgLayer(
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

function txtLayer(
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

function rectLayer(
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

function photoFrameLayer(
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
      txtLayer('fl1_title1', 'Chrome Headline', 'ARCHIVE', 64, 210, 952, 168, '#e4e4e7', {
        textAlign: 'center',
        letterSpacing: -4,
        surfaceEffect: { enabled: true, preset: 'liquid-chrome', intensity: 1.2 },
      }),
      txtLayer('fl1_title2', 'Chrome Drop Number', 'DROP 04', 64, 385, 952, 148, '#e4e4e7', {
        textAlign: 'center',
        letterSpacing: 4,
        surfaceEffect: { enabled: true, preset: 'liquid-chrome', intensity: 1.15 },
      }),
      imgLayer('fl1_shoe', '3D Streetwear Sneaker', fluent3dUrl('f3d-sneaker'), 280, 520, 520, 520, {
        rotation: -14,
      }),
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

  // 2. Bubble Gum Pop — Viral Music / Event Cover
  {
    id: 'flagship_bubble_pop_cover',
    name: 'Bubble Gum Pop — Viral Event Cover',
    category: 'Social',
    description: 'Inflated 3D Bubble Gum typography, 3D disco ball, twin sparkles & VIP event ticket badge.',
    size: { width: 1080, height: 1080, name: 'Instagram Square' },
    state: singleArtboardState({ width: 1080, height: 1080, name: 'Instagram Square' }, '#1a0624', [
      imgLayer('fl2_vapor', 'Miami Sunset Vapor', fullBleedTextureUrl('sunsetHaze', 1080, 1080), 0, 0, 1080, 1080, {
        opacity: 0.65,
        blendMode: 'screen',
      }),
      photoFrameLayer(
        'fl2_cloud_photo',
        'Y2K Puffy Cloud Photo Frame',
        'frame-puffy-cloud',
        '/styles/barbiecore.jpg',
        180,
        90,
        720,
        440,
        { opacity: 0.82 }
      ),
      imgLayer('fl2_disco', '3D Disco Ball', fluent3dUrl('f3d-mirror-ball'), 350, 70, 380, 380),
      imgLayer(
        'fl2_sparks',
        'Twin Editorial Sparkles',
        packAssetUrl('starburst-vault', 'sb-twin-sparkles'),
        80,
        120,
        160,
        160
      ),
      imgLayer(
        'fl2_puffy',
        'Puffy Sticker Star',
        packAssetUrl('starburst-vault', 'sb-chubby-5pt'),
        830,
        150,
        160,
        160,
        {
          rotation: 18,
        }
      ),
      txtLayer('fl2_title1', 'Bubble Headline 1', 'SUGAR', 60, 420, 960, 164, '#ff6ec7', {
        fontFamily: 'Fredoka',
        fontWeight: '700',
        textAlign: 'center',
        letterSpacing: 4,
        textStroke: { width: 4, color: '#ffffff' },
        textShadow: { offsetX: 0, offsetY: 8, blur: 0, color: '#be185d' },
        surfaceEffect: { enabled: true, preset: 'bubble-gloss', intensity: 1.2 },
      }),
      txtLayer('fl2_title2', 'Bubble Headline 2', 'RUSH 26', 60, 595, 960, 148, '#38bdf8', {
        fontFamily: 'Fredoka',
        fontWeight: '700',
        textAlign: 'center',
        letterSpacing: 4,
        textStroke: { width: 4, color: '#e0f2fe' },
        textShadow: { offsetX: 0, offsetY: 8, blur: 0, color: '#0369a1' },
        surfaceEffect: { enabled: true, preset: 'bubble-gloss', intensity: 1.2 },
      }),
      imgLayer('fl2_ticket', 'VIP Event Ticket', badgeUrl('VIP PASS', 'ticket', 'acid'), 360, 815, 360, 144, {
        rotation: -4,
      }),
      txtLayer('fl2_foot', 'Event Meta', 'SATURDAY NIGHT  •  DOORS OPEN 10PM', 60, 985, 960, 24, '#ffffff', {
        textAlign: 'center',
        fontWeight: '700',
        letterSpacing: 4,
      }),
    ]),
  },

  // 3. Thermal Heatmap — Underground Rave / Album Cover
  {
    id: 'flagship_thermal_rave',
    name: 'Thermal Heatmap — Underground Album Cover',
    category: 'Personal',
    description: '1-Click Thermal Heatmap effect, Sci-Fi HUD reticle, Archive stamp & 35mm dust scan.',
    size: { width: 1080, height: 1080, name: 'Album Cover' },
    state: singleArtboardState({ width: 1080, height: 1080, name: 'Album Cover' }, '#050508', [
      photoFrameLayer(
        'fl3_tribal_photo',
        'Thermal Cyber Photo Frame',
        'frame-tribal-shield',
        '/styles/cyber_y2k.jpg',
        170,
        110,
        740,
        740,
        {
          surfaceEffect: { enabled: true, preset: 'thermal-heatmap', intensity: 1.1 },
          opacity: 0.94,
        }
      ),
      imgLayer('fl3_hud', 'Sci-Fi HUD Reticle', packAssetUrl('scifi-hud-collage', 'sh-hud-reticle'), 50, 50, 980, 630, {
        opacity: 0.85,
      }),
      imgLayer(
        'fl3_dust',
        '35mm Dust & Scratches',
        fullBleedTextureUrl('dustAndScratches', 1080, 1080),
        0,
        0,
        1080,
        1080,
        {
          opacity: 0.55,
          blendMode: 'screen',
        }
      ),
      imgLayer(
        'fl3_spine',
        'Symmetrical Spine Sigil',
        packAssetUrl('neo-tribal', 'nt-spine-emblem'),
        390,
        280,
        300,
        300,
        {
          surfaceEffect: { enabled: true, preset: 'liquid-chrome', intensity: 1.15 },
        }
      ),
      txtLayer('fl3_title', 'Album Title', 'THERMAL', 60, 620, 960, 152, '#ffffff', {
        textAlign: 'center',
        letterSpacing: 12,
        textShadow: { offsetX: 0, offsetY: 6, blur: 24, color: 'rgba(239,68,68,0.65)' },
      }),
      txtLayer('fl3_sub', 'Subtitle', 'NIGHT SHIFT VOL. 09  //  LAGOS • LONDON • TOKYO', 60, 810, 960, 24, '#facc15', {
        textAlign: 'center',
        fontWeight: '800',
        letterSpacing: 4,
      }),
      imgLayer(
        'fl3_stamp',
        'Archive 2026 Stamp',
        packAssetUrl('scifi-hud-collage', 'sh-vintage-stamp'),
        710,
        895,
        290,
        124
      ),
      imgLayer('fl3_radar', 'Scientific Radar', packAssetUrl('scifi-hud-collage', 'sh-radar-scope'), 80, 880, 130, 130),
    ]),
  },

  // 4. Swiss Bauhaus Music Festival Poster
  {
    id: 'flagship_swiss_bauhaus_fest',
    name: 'Swiss Bauhaus Music Festival Poster',
    category: 'Personal',
    description: 'International Typographic Style grid, Swiss cross, hazard bar, 3D electric guitar & paper grain.',
    size: { width: 1080, height: 1350, name: 'Festival Poster' },
    state: singleArtboardState({ width: 1080, height: 1350, name: 'Festival Poster' }, '#f5f1e8', [
      imgLayer('fl4_paper', 'Vintage Paper Grain', fullBleedTextureUrl('paperGrain', 1080, 1350), 0, 0, 1080, 1350, {
        opacity: 0.28,
        blendMode: 'multiply',
      }),
      rectLayer('fl4_red_block', 'Swiss Accent Column', 0, 0, 340, 1350, '#ef4444'),
      imgLayer(
        'fl4_cross',
        'Swiss Modernist Cross',
        packAssetUrl('swiss-editorial', 'sw-swiss-cross'),
        70,
        70,
        140,
        140
      ),
      imgLayer(
        'fl4_grid',
        'Bauhaus 3x3 Dot Matrix',
        packAssetUrl('swiss-editorial', 'sw-modular-grid'),
        70,
        1080,
        180,
        180
      ),
      txtLayer('fl4_kicker', 'Festival Edition', '04TH ANNUAL SOUND ARCHITECTURE', 390, 84, 620, 24, '#18181b', {
        fontWeight: '800',
        letterSpacing: 4,
      }),
      txtLayer('fl4_title1', 'Headline 1', 'SONIC', 380, 150, 650, 178, '#111111', {
        letterSpacing: -6,
      }),
      txtLayer('fl4_title2', 'Headline 2', 'FEST 26', 380, 330, 650, 152, '#ef4444', {
        letterSpacing: -4,
      }),
      imgLayer(
        'fl4_hazard',
        'Diagonal Caution Bar',
        packAssetUrl('swiss-editorial', 'sw-hazard-stripes'),
        390,
        520,
        610,
        48
      ),
      imgLayer('fl4_guitar', '3D Electric Guitar', fluent3dUrl('f3d-guitar'), 480, 590, 480, 480, {
        rotation: 12,
      }),
      imgLayer('fl4_badge', 'Live 2026 Badge', badgeUrl('LIVE 2026', 'acid-tag', 'obsidian'), 390, 1090, 320, 134),
      txtLayer('fl4_meta', 'Venue Details', 'ZURICH  /  BERLIN\nOCT 18—20', 740, 1115, 280, 28, '#18181b', {
        fontWeight: '800',
        lineHeight: 1.35,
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
            txtLayer('fl5_s1_t1', 'Gold Headline', 'FLASH', 70, 140, 720, 164, '#facc15', {
              surfaceEffect: { enabled: true, preset: 'gold-chrome', intensity: 1.15 },
            }),
            txtLayer('fl5_s1_t2', 'White Headline', 'SALE', 70, 315, 720, 164, '#ffffff'),
            imgLayer('fl5_s1_bags', '3D Shopping Bags', fluent3dUrl('f3d-shopping-bags'), 320, 470, 440, 440),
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
            imgLayer('fl5_s2_trophy', '3D Gold Trophy', fluent3dUrl('f3d-trophy'), 160, 540, 340, 340),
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
            imgLayer('fl5_s3_rocket', '3D Rocket', fluent3dUrl('f3d-rocket'), 330, 90, 420, 420),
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
      imgLayer('fl6_bolt', '3D Lightning Bolt', fluent3dUrl('f3d-high-voltage'), 840, 70, 360, 360, {
        rotation: 12,
      }),
      imgLayer('fl6_fire', '3D Flame', fluent3dUrl('f3d-fire'), 930, 360, 260, 260),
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
      txtLayer('fl7_mast', 'Editorial Masthead', 'AURA', 60, 40, 960, 236, '#111111', {
        fontFamily: 'Playfair Display',
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 18,
      }),
      rectLayer('fl7_rule', 'Editorial Hairline', 80, 315, 920, 3, '#111111'),
      txtLayer('fl7_issue', 'Issue Line', 'ISSUE NO. 04  —  THE CHROME & FORM EDITION', 80, 336, 920, 22, '#52525b', {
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

  // 8. Afro-Fusion / Lagos Live Concert Flyer
  {
    id: 'flagship_lagos_live_concert',
    name: 'Afro-Fusion Lagos Live Concert Flyer',
    category: 'African Market',
    description: 'Gold Chrome headline, 3D royal crown, 3D studio mic, golden hour burn & VIP ticket badge.',
    size: { width: 1080, height: 1350, name: 'Concert Flyer' },
    state: singleArtboardState({ width: 1080, height: 1350, name: 'Concert Flyer' }, '#0a0705', [
      imgLayer(
        'fl8_gold_leak',
        '35mm Golden Hour Burn',
        fullBleedTextureUrl('goldenHourEdge', 1080, 1350),
        0,
        0,
        1080,
        1350,
        {
          opacity: 0.72,
          blendMode: 'screen',
        }
      ),
      imgLayer('fl8_crown', '3D Royal Crown', fluent3dUrl('f3d-crown'), 390, 68, 300, 300),
      txtLayer('fl8_kicker', 'Tour Kicker', 'DETTY DECEMBER EXPERIENCE  •  LAGOS', 60, 375, 960, 26, '#fde047', {
        textAlign: 'center',
        fontWeight: '800',
        letterSpacing: 6,
      }),
      txtLayer('fl8_title1', 'Gold Headline 1', 'LAGOS', 60, 430, 960, 178, '#facc15', {
        textAlign: 'center',
        surfaceEffect: { enabled: true, preset: 'gold-chrome', intensity: 1.2 },
      }),
      txtLayer('fl8_title2', 'Gold Headline 2', 'LIVE 26', 60, 610, 960, 152, '#ffffff', {
        textAlign: 'center',
        letterSpacing: 6,
      }),
      imgLayer('fl8_mic', '3D Studio Mic', fluent3dUrl('f3d-microphone'), 360, 770, 360, 360),
      imgLayer('fl8_star1', '16-Point Burst', packAssetUrl('starburst-vault', 'sb-16pt-burst'), 80, 810, 170, 170),
      imgLayer('fl8_ticket', 'Ticket Badge', badgeUrl('DEC 22 • EKO', 'ticket', 'gold'), 310, 1140, 460, 176),
    ]),
  },

  // 9. SaaS Product Launch / Pitch Hero Card
  {
    id: 'flagship_saas_launch_card',
    name: 'SaaS Product Launch & Metrics Card',
    category: 'Business',
    description: 'Swiss dot-matrix backdrop, 3D laptop, Growth Metric Card (+248%), 5-star proof & crisp typography.',
    size: { width: 1200, height: 630, name: 'Social OG / LinkedIn Card' },
    state: singleArtboardState({ width: 1200, height: 630, name: 'Social OG / LinkedIn Card' }, '#09090f', [
      imgLayer('fl9_dots', 'Swiss Dot Grid', fullBleedTextureUrl('dotMatrixBoard', 1200, 630), 0, 0, 1200, 630, {
        opacity: 0.45,
      }),
      imgLayer('fl9_spot', 'Studio Spotlight', fullBleedTextureUrl('obsidianViolet', 1200, 630), 0, 0, 1200, 630, {
        opacity: 0.65,
        blendMode: 'screen',
      }),
      imgLayer('fl9_badge', 'Launch Pill', badgeUrl('VERSION 2.0', 'pill', 'purple'), 64, 56, 240, 96),
      txtLayer('fl9_title', 'Hero Title', 'DESIGN AT THE\nSPEED OF THOUGHT.', 64, 175, 680, 74, '#ffffff', {
        lineHeight: 1.08,
        letterSpacing: -2,
      }),
      txtLayer(
        'fl9_sub',
        'Subcopy',
        'Deterministic vector studio + AI direction in one workspace.',
        64,
        365,
        620,
        26,
        '#a1a1aa',
        {
          fontWeight: '500',
          lineHeight: 1.4,
        }
      ),
      imgLayer('fl9_stars', '5-Star Rating Pill', packAssetUrl('ui-saas-cards', 'ui-five-stars'), 64, 475, 310, 92),
      imgLayer('fl9_laptop', '3D Laptop', fluent3dUrl('f3d-laptop'), 760, 60, 380, 380),
      imgLayer(
        'fl9_metric',
        'Growth Metric Card',
        packAssetUrl('ui-saas-cards', 'ui-growth-sparkline'),
        780,
        380,
        340,
        204
      ),
    ]),
  },

  // 10. Street Food / Burger Brand Promo Story (9:16 Reel Cover)
  {
    id: 'flagship_street_food_story',
    name: 'Street Food Burger Promo Story (9:16)',
    category: 'Social',
    description:
      '9:16 vertical Reel/Story cover with Bubble 3D title, 3D burger & fries, starburst price & doodle arrow.',
    size: { width: 1080, height: 1920, name: 'Instagram Story / Reel' },
    state: singleArtboardState({ width: 1080, height: 1920, name: 'Instagram Story / Reel' }, '#1a0805', [
      imgLayer('fl10_vapor', 'Warm Dusk Wash', fullBleedTextureUrl('sunsetHaze', 1080, 1920), 0, 0, 1080, 1920, {
        opacity: 0.55,
        blendMode: 'soft-light',
      }),
      imgLayer('fl10_crown', 'Doodle Crown', packAssetUrl('marker-doodles', 'md-scribble-crown'), 430, 120, 220, 146),
      txtLayer('fl10_t1', 'Bubble Title 1', 'SMASH', 60, 270, 960, 176, '#facc15', {
        fontFamily: 'Fredoka',
        fontWeight: '700',
        textAlign: 'center',
        textStroke: { width: 4, color: '#ffffff' },
        textShadow: { offsetX: 0, offsetY: 9, blur: 0, color: '#b45309' },
        surfaceEffect: { enabled: true, preset: 'bubble-gloss', intensity: 1.2 },
      }),
      txtLayer('fl10_t2', 'Bubble Title 2', 'BURGER', 60, 465, 960, 168, '#fb7185', {
        fontFamily: 'Fredoka',
        fontWeight: '700',
        textAlign: 'center',
        textStroke: { width: 4, color: '#fff1f2' },
        textShadow: { offsetX: 0, offsetY: 9, blur: 0, color: '#9f1239' },
        surfaceEffect: { enabled: true, preset: 'bubble-gloss', intensity: 1.2 },
      }),
      imgLayer('fl10_burger', '3D Burger', fluent3dUrl('f3d-burger'), 220, 690, 640, 640),
      imgLayer('fl10_fries', '3D French Fries', fluent3dUrl('f3d-fries'), 70, 1080, 320, 320, {
        rotation: -14,
      }),
      imgLayer('fl10_price', 'Price Starburst', badgeUrl('$9.99 COMBO', 'starburst', 'acid'), 690, 1040, 310, 310, {
        rotation: 10,
      }),
      imgLayer('fl10_cta', 'Order Now Pill', badgeUrl('ORDER NOW', 'pill', 'crimson'), 260, 1520, 560, 224),
    ]),
  },

  // 11. Podcast Episode Drop — Dark Studio Audio Card
  {
    id: 'flagship_podcast_drop',
    name: 'Podcast Episode Drop — Audio Card',
    category: 'Video',
    description: 'Dark studio spotlight, live audio waveform widget, 3D studio mic & Live Now status pill.',
    size: { width: 1080, height: 1080, name: 'Podcast Square' },
    state: singleArtboardState({ width: 1080, height: 1080, name: 'Podcast Square' }, '#09090d', [
      imgLayer('fl11_spot', 'Studio Spotlight', fullBleedTextureUrl('obsidianViolet', 1080, 1080), 0, 0, 1080, 1080, {
        opacity: 0.9,
        blendMode: 'screen',
      }),
      imgLayer('fl11_live', 'Live Status Pill', packAssetUrl('ui-saas-cards', 'ui-live-pill'), 70, 64, 210, 80),
      imgLayer('fl11_ver', 'Verified Check', packAssetUrl('ui-saas-cards', 'ui-verified-seal'), 900, 64, 104, 104),
      photoFrameLayer(
        'fl11_photo_frame',
        'Studio Guest Photo Frame',
        'frame-torn-paper',
        '/styles/neon_noir.jpg',
        260,
        130,
        560,
        410,
        { opacity: 0.9 }
      ),
      imgLayer('fl11_mic', '3D Studio Mic', fluent3dUrl('f3d-microphone'), 690, 290, 240, 240),
      txtLayer('fl11_ep', 'Episode Number', 'EPISODE 42  //  NEW RELEASE', 70, 565, 940, 26, '#c084fc', {
        textAlign: 'center',
        fontWeight: '800',
        letterSpacing: 6,
      }),
      txtLayer('fl11_title', 'Episode Title', 'DESIGNING THE\nFUTURE OF AI', 70, 620, 940, 96, '#ffffff', {
        textAlign: 'center',
        lineHeight: 1.08,
      }),
      imgLayer(
        'fl11_wave',
        'Audio Waveform Player',
        packAssetUrl('ui-saas-cards', 'ui-audio-wave'),
        210,
        860,
        660,
        220
      ),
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
      imgLayer('fl12_bottle', '3D Skincare Bottle', fluent3dUrl('f3d-lotion-bottle'), 970, 430, 340, 340),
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
