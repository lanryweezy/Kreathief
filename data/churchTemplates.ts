import type { StarterTemplate } from './templates';
import { singleArtboardState, imgLayer, txtLayer, rectLayer, svgDataUrl } from './flagshipTemplates';
import { CHURCH_ATMOSPHERE_OVERLAY_PACKS } from '../constants/churchAtmospherePack';

const FLYER_PORTRAIT = { width: 1080, height: 1350, name: 'Church Flyer (4:5)' };
const FLYER_SQUARE = { width: 1080, height: 1080, name: 'Church Square (1:1)' };

const CHURCH_3D_BASE =
  'https://alssgjiisoleisuvmwvd.supabase.co/storage/v1/object/public/studio-assets/nb3/nb3-nigeria-church-gospel-2027/full';

function church3d(slug: string): string {
  return `${CHURCH_3D_BASE}/nb3-27-${slug}.webp`;
}

function churchFx(id: string): string {
  const pack = CHURCH_ATMOSPHERE_OVERLAY_PACKS[0];
  const item = pack?.items.find((i) => i.id === id);
  return item ? svgDataUrl(item.svgData) : '';
}

/**
 * 6 Fully Editable Nigerian Church Flyer Templates built with Kreathief's live
 * 30-asset Nigerian Church & Gospel 3D cutout pack + scalable light-ray/gold-dust overlays.
 * Every headline, theme scripture, pastor name, date, time, venue, and 3D prop is 100% editable.
 */
export const CHURCH_TEMPLATES: StarterTemplate[] = [
  // =========================================================================
  // 1. SUPER SUNDAY & ANOINTING SERVICE (4:5 Portrait)
  // =========================================================================
  {
    id: 'church-sunday-anointing',
    name: 'Super Sunday & Anointing Service (Nigeria)',
    category: 'Church & Gospel',
    description:
      'Uplifting royal blue & 24k gold Nigerian Sunday Service & Anointing flyer with glowing Bible, descending dove, anointing oil flask, and hollow gold minister portrait frame.',
    size: FLYER_PORTRAIT,
    state: singleArtboardState(FLYER_PORTRAIT, '#081C44', [
      imgLayer('cs-bg', 'Morning Glory Backdrop', churchFx('chu-fx-sunday-sky-backdrop'), 0, 0, 1080, 1350),
      imgLayer('cs-rays', 'Golden Heavenly Light Rays', churchFx('chu-fx-heavenly-rays-gold'), 0, 0, 1080, 960, {
        opacity: 0.78,
        blendMode: 'screen',
      }),
      imgLayer('cs-dust', 'Gold Dust Bokeh Overlay', churchFx('chu-fx-gold-dust-bokeh'), 0, 0, 1080, 1350, {
        opacity: 0.62,
      }),
      imgLayer('cs-border', 'Gold Cathedral Border', churchFx('chu-fx-gold-cathedral-border'), 22, 22, 1036, 1306, {
        opacity: 0.85,
      }),
      txtLayer(
        'cs-ministry',
        'Ministry Header',
        'GRACE TABERNACLE INTERNATIONAL • LAGOS',
        100,
        68,
        880,
        22,
        '#FEF08A',
        {
          fontFamily: 'Inter',
          fontWeight: '700',
          textAlign: 'center',
          letterSpacing: 5,
        }
      ),
      txtLayer('cs-presents', 'Sub-eyebrow', 'INVITES YOU TO A SPECIAL', 140, 108, 800, 18, '#DBEAFE', {
        fontFamily: 'Inter',
        fontWeight: '600',
        textAlign: 'center',
        letterSpacing: 4,
      }),
      imgLayer('cs-dove', 'Descending White Dove 3D', church3d('chu-white-dove-wings'), 70, 120, 230, 230, {
        rotation: -8,
      }),
      imgLayer('cs-oil', 'Anointing Oil Flask 3D', church3d('chu-anointing-oil-flask'), 790, 145, 220, 220, {
        rotation: 8,
      }),
      imgLayer('cs-flare', 'Gold Headline Flare', churchFx('chu-fx-gold-flare-streak'), 140, 210, 800, 180, {
        opacity: 0.72,
      }),
      txtLayer('cs-title-1', 'Main Headline Top', 'SUPER SUNDAY', 60, 165, 960, 114, '#FFFFFF', {
        fontFamily: 'Outfit',
        fontWeight: '900',
        textAlign: 'center',
        letterSpacing: 2,
        textShadow: { offsetX: 0, offsetY: 8, blur: 24, color: 'rgba(2, 6, 23, 0.72)' },
      }),
      txtLayer('cs-title-2', 'Main Headline Accent', '& ANOINTING SERVICE', 60, 290, 960, 56, '#FACC15', {
        fontFamily: 'Outfit',
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 4,
        textShadow: { offsetX: 0, offsetY: 4, blur: 16, color: 'rgba(2, 6, 23, 0.65)' },
      }),
      imgLayer('cs-div', 'Royal Gold Cross Divider', churchFx('chu-fx-luxury-gold-divider'), 240, 368, 600, 74),
      txtLayer(
        'cs-theme',
        'Theme Scripture',
        'THEME: FRESH OIL FOR NEXT LEVEL  •  PSALM 23:5',
        80,
        452,
        920,
        24,
        '#FEF9C3',
        {
          fontFamily: 'Inter',
          fontWeight: '700',
          textAlign: 'center',
          letterSpacing: 3,
        }
      ),
      imgLayer('cs-mist', 'Cloud Glory Blend', churchFx('chu-fx-cloud-glory-mist'), 180, 760, 720, 240, {
        opacity: 0.55,
      }),
      imgLayer(
        'cs-pastor-frame',
        'Pastor Portrait Gold Frame (Drop Photo Behind)',
        church3d('chu-pastor-frame-circle'),
        335,
        515,
        410,
        410
      ),
      txtLayer('cs-drop-hint', 'Host Portrait Label', 'DROP PASTOR\nPHOTO HERE', 415, 685, 250, 20, '#BFDBFE', {
        fontFamily: 'Inter',
        fontWeight: '700',
        textAlign: 'center',
        letterSpacing: 2,
        opacity: 0.78,
      }),
      imgLayer('cs-bible', 'Open Holy Bible 3D', church3d('chu-open-bible-gold'), 64, 710, 260, 260, {
        rotation: -6,
      }),
      imgLayer('cs-chalice', 'Communion Chalice 3D', church3d('chu-communion-chalice-bread'), 760, 720, 250, 250),
      txtLayer('cs-host-role', 'Host Role', 'MINISTERING / HOST', 240, 945, 600, 18, '#FACC15', {
        fontFamily: 'Inter',
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 4,
      }),
      txtLayer(
        'cs-host-name',
        'Host Pastor Name',
        'PASTOR DAVID & PASTOR MRS. GRACE ADEYEMI',
        100,
        976,
        880,
        28,
        '#FFFFFF',
        {
          fontFamily: 'Outfit',
          fontWeight: '800',
          textAlign: 'center',
          letterSpacing: 1,
        }
      ),
      imgLayer('cs-info-bar', 'Schedule Footer Bar', churchFx('chu-fx-info-pill-gold-bar'), 65, 1040, 950, 155),
      txtLayer('cs-date', 'Service Date', 'DATE\nTHIS SUNDAY\n8:00 AM & 10:30 AM', 90, 1068, 280, 21, '#FEF08A', {
        fontFamily: 'Inter',
        fontWeight: '800',
        textAlign: 'center',
        lineHeight: 1.35,
      }),
      txtLayer(
        'cs-venue',
        'Church Venue',
        'VENUE\n14 ADMIRALTY WAY\nLEKKI PHASE 1, LAGOS',
        395,
        1068,
        290,
        21,
        '#FFFFFF',
        {
          fontFamily: 'Inter',
          fontWeight: '700',
          textAlign: 'center',
          lineHeight: 1.35,
        }
      ),
      txtLayer(
        'cs-live',
        'Online Stream',
        'WATCH LIVE\nYOUTUBE & FACEBOOK\n@GRACETABERNACLENG',
        710,
        1068,
        280,
        20,
        '#BAE6FD',
        {
          fontFamily: 'Inter',
          fontWeight: '700',
          textAlign: 'center',
          lineHeight: 1.35,
        }
      ),
      txtLayer(
        'cs-cta',
        'Footer CTA',
        'COME WITH YOUR FAMILY & FRIENDS  •  COME EXPECTING A MIRACLE!',
        80,
        1235,
        920,
        19,
        '#FEF08A',
        {
          fontFamily: 'Inter',
          fontWeight: '700',
          textAlign: 'center',
          letterSpacing: 2.5,
        }
      ),
    ]),
  },

  // =========================================================================
  // 2. NIGHT OF FIRE — REVIVAL & DELIVERANCE VIGIL (4:5 Portrait)
  // =========================================================================
  {
    id: 'church-night-of-fire-vigil',
    name: 'Night of Fire — Revival & Deliverance Vigil',
    category: 'Church & Gospel',
    description:
      'High-impact crimson, obsidian & blazing gold Nigerian revival vigil flyer featuring 3D holy fire flame, breaking chains, burning torch, praying hands, and cathedral arch frame.',
    size: FLYER_PORTRAIT,
    state: singleArtboardState(FLYER_PORTRAIT, '#0B0305', [
      imgLayer('cf-bg', 'Revival Crimson Backdrop', churchFx('chu-fx-revival-crimson-backdrop'), 0, 0, 1080, 1350),
      imgLayer('cf-embers', 'Rising Revival Fire Embers', churchFx('chu-fx-fire-embers-revival'), 0, 180, 1080, 1170, {
        opacity: 0.92,
      }),
      imgLayer('cf-border', 'Gold Cathedral Border', churchFx('chu-fx-gold-cathedral-border'), 22, 22, 1036, 1306, {
        opacity: 0.72,
      }),
      txtLayer(
        'cf-ministry',
        'Ministry Name',
        'FIREBRAND DELIVERANCE MINISTRIES • ABUJA & LAGOS',
        80,
        68,
        920,
        20,
        '#FDBA74',
        {
          fontFamily: 'Inter',
          fontWeight: '800',
          textAlign: 'center',
          letterSpacing: 4.5,
        }
      ),
      imgLayer('cf-flame-left', 'Holy Fire Flame Left', church3d('chu-holy-fire-flame'), 45, 110, 210, 210),
      imgLayer('cf-torch-right', 'Revival Fire Torch 3D', church3d('chu-burning-torch-flame'), 825, 110, 210, 210, {
        rotation: 8,
      }),
      imgLayer('cf-flare', 'Crimson Fire Flare', churchFx('chu-fx-crimson-flare-streak'), 110, 225, 860, 170, {
        opacity: 0.82,
      }),
      txtLayer('cf-title-1', 'Hero Title', 'NIGHT OF', 80, 135, 920, 82, '#FDE047', {
        fontFamily: 'Outfit',
        fontWeight: '900',
        textAlign: 'center',
        letterSpacing: 8,
      }),
      txtLayer('cf-title-2', 'Hero Title Fire', 'HOLY FIRE', 60, 215, 960, 134, '#FFFFFF', {
        fontFamily: 'Outfit',
        fontWeight: '900',
        textAlign: 'center',
        letterSpacing: 3,
        textShadow: { offsetX: 0, offsetY: 8, blur: 28, color: 'rgba(220, 38, 38, 0.85)' },
      }),
      rectLayer('cf-pill', 'Tagline Pill', 175, 372, 730, 52, '#DC2626', {
        cornerRadius: 999,
        stroke: '#FDE047',
        strokeWidth: 2,
      }),
      txtLayer(
        'cf-pill-txt',
        'Tagline Text',
        'MONTHLY PROPHETIC DELIVERANCE & BREAKTHROUGH VIGIL',
        185,
        386,
        710,
        20,
        '#FFFFFF',
        {
          fontFamily: 'Inter',
          fontWeight: '800',
          textAlign: 'center',
          letterSpacing: 2,
        }
      ),
      imgLayer('cf-chains', 'Breaking Iron Chains 3D', church3d('chu-breaking-chains'), 290, 428, 500, 180),
      imgLayer(
        'cf-arch',
        'Cathedral Arch Minister Frame (Drop Photo Behind)',
        church3d('chu-pastor-frame-arch'),
        345,
        570,
        390,
        420
      ),
      txtLayer('cf-drop', 'Minister Photo Guide', 'DROP MINISTER\nPORTRAIT HERE', 425, 760, 230, 19, '#FED7AA', {
        fontFamily: 'Inter',
        fontWeight: '700',
        textAlign: 'center',
        letterSpacing: 2,
        opacity: 0.78,
      }),
      imgLayer('cf-hands', 'Gold Praying Hands 3D', church3d('chu-praying-hands-gold'), 60, 690, 245, 245),
      imgLayer('cf-flame-r', 'Holy Fire Flame Right', church3d('chu-holy-fire-flame'), 775, 690, 245, 245),
      txtLayer(
        'cf-host',
        'Ministering Block',
        'MINISTERING: APOSTLE SAMUEL OKECHUKWU & ANOINTED GUESTS',
        80,
        1008,
        920,
        23,
        '#FEF08A',
        {
          fontFamily: 'Outfit',
          fontWeight: '800',
          textAlign: 'center',
          letterSpacing: 1.5,
        }
      ),
      imgLayer('cf-info-bar', 'Vigil Schedule Footer', churchFx('chu-fx-info-pill-gold-bar'), 65, 1060, 950, 150),
      txtLayer('cf-date', 'Vigil Date', 'LAST FRIDAY\nOF THE MONTH\n10:00 PM TILL DAWN', 90, 1086, 280, 20, '#FDBA74', {
        fontFamily: 'Inter',
        fontWeight: '800',
        textAlign: 'center',
        lineHeight: 1.35,
      }),
      txtLayer(
        'cf-venue',
        'Vigil Venue',
        'FIRE ARENA AUDITORIUM\nALLEN AVENUE, IKEJA\nLAGOS, NIGERIA',
        395,
        1086,
        290,
        20,
        '#FFFFFF',
        {
          fontFamily: 'Inter',
          fontWeight: '700',
          textAlign: 'center',
          lineHeight: 1.35,
        }
      ),
      txtLayer(
        'cf-scripture',
        'Anchor Scripture',
        'HEBREWS 12:29\nFOR OUR GOD IS A\nCONSUMING FIRE',
        710,
        1086,
        280,
        20,
        '#FDE047',
        {
          fontFamily: 'Inter',
          fontWeight: '800',
          textAlign: 'center',
          lineHeight: 1.35,
        }
      ),
      txtLayer(
        'cf-cta',
        'Footer Note',
        'FREE BUS SHUTTLE FROM BERGER, OSHODI & CMS  •  ENQUIRIES: +234 800 000 0000',
        70,
        1245,
        940,
        18,
        '#FCA5A5',
        {
          fontFamily: 'Inter',
          fontWeight: '700',
          textAlign: 'center',
          letterSpacing: 1.5,
        }
      ),
    ]),
  },

  // =========================================================================
  // 3. SHILOH / ANNUAL HOLY CONVOCATION & CONVENTION (4:5 Portrait)
  // =========================================================================
  {
    id: 'church-shiloh-convention',
    name: 'Annual Holy Convocation & Convention (Royal Gold)',
    category: 'Church & Gospel',
    description:
      'Regal deep-purple and 24k gold Nigerian church convention flyer (Shiloh / Holy Ghost Congress aesthetic) with Lion of Judah, royal crown, shofar horn, gold ribbon banner, and dual speaker frames.',
    size: FLYER_PORTRAIT,
    state: singleArtboardState(FLYER_PORTRAIT, '#1E0836', [
      imgLayer('cc-bg', 'Royal Purple Backdrop', churchFx('chu-fx-royal-purple-backdrop'), 0, 0, 1080, 1350),
      imgLayer('cc-rays', 'Golden Heavenly Light Rays', churchFx('chu-fx-heavenly-rays-gold'), 0, 0, 1080, 880, {
        opacity: 0.65,
        blendMode: 'screen',
      }),
      imgLayer('cc-dust', 'Gold Dust Bokeh', churchFx('chu-fx-gold-dust-bokeh'), 0, 0, 1080, 1350, {
        opacity: 0.68,
      }),
      imgLayer('cc-border', 'Gold Cathedral Border', churchFx('chu-fx-gold-cathedral-border'), 22, 22, 1036, 1306),
      imgLayer('cc-crown', 'Royal Gold Crown 3D', church3d('chu-royal-gold-crown'), 445, 58, 190, 190),
      txtLayer('cc-ministry', 'Ministry Name', 'KINGDOM DOMINION ASSEMBLY WORLDWIDE', 100, 248, 880, 22, '#FEF08A', {
        fontFamily: 'Inter',
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 5,
      }),
      imgLayer('cc-ribbon', 'Royal Theme Banner Ribbon 3D', church3d('chu-theme-ribbon-gold'), 120, 272, 840, 170),
      txtLayer('cc-ribbon-txt', 'Ribbon Title', 'ANNUAL HOLY CONVOCATION 2027', 190, 336, 700, 25, '#FEF9C3', {
        fontFamily: 'Outfit',
        fontWeight: '900',
        textAlign: 'center',
        letterSpacing: 3,
      }),
      txtLayer('cc-title', 'Convention Theme', 'GREATER GLORY', 60, 435, 960, 108, '#FFFFFF', {
        fontFamily: 'Playfair Display',
        fontWeight: '900',
        textAlign: 'center',
        textShadow: { offsetX: 0, offsetY: 8, blur: 24, color: 'rgba(15, 5, 32, 0.85)' },
      }),
      txtLayer(
        'cc-scripture',
        'Convention Scripture',
        'HAGGAI 2:9  •  A SEASON OF UNCOMMON DOMINION',
        100,
        558,
        880,
        22,
        '#FACC15',
        {
          fontFamily: 'Inter',
          fontWeight: '700',
          textAlign: 'center',
          letterSpacing: 4,
        }
      ),
      imgLayer('cc-lion', 'Lion of Judah Emblem 3D', church3d('chu-lion-of-judah-gold'), 435, 610, 210, 210),
      imgLayer('cc-frame-1', 'Host Minister Gold Frame', church3d('chu-pastor-frame-circle'), 95, 635, 320, 320),
      imgLayer('cc-frame-2', 'Guest Minister Gold Frame', church3d('chu-pastor-frame-circle'), 665, 635, 320, 320),
      txtLayer('cc-h1', 'Host Caption', 'HOST: BISHOP EMMANUEL\nOKONKWO (G.O.)', 75, 964, 360, 20, '#FFFFFF', {
        fontFamily: 'Outfit',
        fontWeight: '800',
        textAlign: 'center',
        lineHeight: 1.3,
      }),
      txtLayer('cc-h2', 'Guest Caption', 'GUEST MINISTER:\nREV. DR. CHIDI NWOSU', 645, 964, 360, 20, '#FEF08A', {
        fontFamily: 'Outfit',
        fontWeight: '800',
        textAlign: 'center',
        lineHeight: 1.3,
      }),
      imgLayer('cc-shofar', 'Prophetic Shofar Horn 3D', church3d('chu-shofar-horn-gold'), 430, 845, 220, 175),
      imgLayer('cc-info-bar', 'Convention Footer Bar', churchFx('chu-fx-info-pill-gold-bar'), 65, 1052, 950, 152),
      txtLayer(
        'cc-dates',
        'Convention Dates',
        'DEC 8 – 13, 2027\nMORNING: 8:00 AM\nEVENING: 5:30 PM',
        90,
        1076,
        280,
        20,
        '#FEF08A',
        {
          fontFamily: 'Inter',
          fontWeight: '800',
          textAlign: 'center',
          lineHeight: 1.35,
        }
      ),
      txtLayer(
        'cc-venue',
        'Convention Venue',
        'DOMINION CITY CAMP\nLAGOS-IBADAN EXP.\nOGUN STATE, NIGERIA',
        395,
        1076,
        290,
        20,
        '#FFFFFF',
        {
          fontFamily: 'Inter',
          fontWeight: '700',
          textAlign: 'center',
          lineHeight: 1.35,
        }
      ),
      txtLayer(
        'cc-reg',
        'Registration Info',
        'FREE REGISTRATION\nSTREAMING LIVE\n@KINGDOMDOMINION',
        710,
        1076,
        280,
        20,
        '#E9D5FF',
        {
          fontFamily: 'Inter',
          fontWeight: '700',
          textAlign: 'center',
          lineHeight: 1.35,
        }
      ),
      txtLayer(
        'cc-footer',
        'Footer Line',
        'WORD  •  WORSHIP  •  HEALING  •  PROPHETIC IMPARTATION',
        100,
        1238,
        880,
        20,
        '#FACC15',
        {
          fontFamily: 'Inter',
          fontWeight: '800',
          textAlign: 'center',
          letterSpacing: 4,
        }
      ),
    ]),
  },

  // =========================================================================
  // 4. HALLELUJAH PRAISE & WORSHIP CONCERT NIGHT (4:5 Portrait)
  // =========================================================================
  {
    id: 'church-praise-worship-concert',
    name: 'Hallelujah Praise & Worship Concert Night',
    category: 'Church & Gospel',
    description:
      'Electric midnight-stage gospel concert flyer (The Experience / Hallelujah Challenge vibe) with stage spotlight beams, gold mic, trumpet, saxophone, and Yoruba talking drum.',
    size: FLYER_PORTRAIT,
    state: singleArtboardState(FLYER_PORTRAIT, '#040A1A', [
      imgLayer('cp-bg', 'Midnight Stage Backdrop', churchFx('chu-fx-midnight-gold-backdrop'), 0, 0, 1080, 1350),
      imgLayer('cp-spots', 'Dual Stage Spotlight Cones', churchFx('chu-fx-concert-spotlight-cones'), 0, 0, 1080, 1080, {
        opacity: 0.85,
        blendMode: 'screen',
      }),
      imgLayer('cp-dust', 'Gold Dust Bokeh', churchFx('chu-fx-gold-dust-bokeh'), 0, 0, 1080, 1350, {
        opacity: 0.72,
      }),
      imgLayer('cp-truss-l', 'Stage Spotlight Left 3D', church3d('chu-stage-spotlight-truss'), 35, 30, 185, 185, {
        rotation: 18,
      }),
      imgLayer('cp-truss-r', 'Stage Spotlight Right 3D', church3d('chu-stage-spotlight-truss'), 860, 30, 185, 185, {
        flipX: true,
        rotation: -18,
      }),
      txtLayer(
        'cp-ministry',
        'Host Choir Header',
        'THE LEVITE MASS CHOIR & YOUTH MINISTRY PRESENTS',
        120,
        88,
        840,
        20,
        '#FDE047',
        {
          fontFamily: 'Inter',
          fontWeight: '800',
          textAlign: 'center',
          letterSpacing: 4,
        }
      ),
      imgLayer('cp-flare', 'Gold Headline Flare', churchFx('chu-fx-gold-flare-streak'), 110, 240, 860, 180, {
        opacity: 0.82,
      }),
      txtLayer('cp-title-1', 'Concert Headline 1', 'HALLELUJAH', 60, 150, 960, 118, '#FFFFFF', {
        fontFamily: 'Outfit',
        fontWeight: '900',
        textAlign: 'center',
        letterSpacing: 3,
        textShadow: { offsetX: 0, offsetY: 10, blur: 28, color: 'rgba(124, 58, 237, 0.85)' },
      }),
      txtLayer('cp-title-2', 'Concert Headline 2', 'PRAISE NIGHT', 60, 275, 960, 92, '#FACC15', {
        fontFamily: 'Outfit',
        fontWeight: '900',
        textAlign: 'center',
        letterSpacing: 5,
      }),
      txtLayer(
        'cp-sub',
        'Concert Tagline',
        '6 HOURS OF UNINTERRUPTED WORSHIP, TRUMPETS & AFRICAN PRAISE',
        90,
        392,
        900,
        21,
        '#E0F2FE',
        {
          fontFamily: 'Inter',
          fontWeight: '700',
          textAlign: 'center',
          letterSpacing: 2.5,
        }
      ),
      imgLayer('cp-mic', 'Gold Worship Microphone 3D', church3d('chu-gospel-mic-gold'), 375, 450, 330, 330),
      imgLayer('cp-trumpet', 'Gold Praise Trumpet 3D', church3d('chu-brass-trumpet-gold'), 65, 480, 290, 290, {
        rotation: -12,
      }),
      imgLayer('cp-sax', 'Gold Gospel Saxophone 3D', church3d('chu-gospel-saxophone'), 725, 470, 290, 290, {
        rotation: 8,
      }),
      imgLayer('cp-drum', 'Yoruba Talking Drum 3D', church3d('chu-talking-drum-gospel'), 105, 760, 250, 250),
      imgLayer('cp-keys', 'Worship Stage Keyboard 3D', church3d('chu-grand-keyboard-synth'), 700, 775, 290, 240),
      imgLayer('cp-drumkit', 'White & Gold Drum Kit 3D', church3d('chu-worship-drumkit'), 410, 765, 260, 260),
      imgLayer('cp-info-bar', 'Concert Footer Bar', churchFx('chu-fx-info-pill-gold-bar'), 65, 1050, 950, 152),
      txtLayer(
        'cp-date',
        'Concert Date',
        'FRIDAY, DEC 18\nRED CARPET: 6 PM\nCONCERT: 7 PM',
        90,
        1076,
        280,
        20,
        '#FDE047',
        {
          fontFamily: 'Inter',
          fontWeight: '800',
          textAlign: 'center',
          lineHeight: 1.35,
        }
      ),
      txtLayer(
        'cp-venue',
        'Concert Venue',
        'TAFAWA BALEWA SQUARE\nONIKAN, LAGOS ISLAND\nNIGERIA',
        395,
        1076,
        290,
        20,
        '#FFFFFF',
        {
          fontFamily: 'Inter',
          fontWeight: '700',
          textAlign: 'center',
          lineHeight: 1.35,
        }
      ),
      txtLayer(
        'cp-entry',
        'Entry Badge',
        'ADMISSION IS FREE\nCOME WITH YOUR\nPRAISE GARMENT',
        710,
        1076,
        280,
        20,
        '#F5D0FE',
        {
          fontFamily: 'Inter',
          fontWeight: '800',
          textAlign: 'center',
          lineHeight: 1.35,
        }
      ),
      txtLayer(
        'cp-live',
        'Guest Artists',
        'FEATURING: MASS CHOIR  •  SOUND OF HEAVEN BAND  •  ANOINTED GOSPEL MINISTERS',
        70,
        1242,
        940,
        18,
        '#93C5FD',
        {
          fontFamily: 'Inter',
          fontWeight: '700',
          textAlign: 'center',
          letterSpacing: 1.8,
        }
      ),
    ]),
  },

  // =========================================================================
  // 5. ANNUAL HARVEST & THANKSGIVING SUNDAY (1:1 Square)
  // =========================================================================
  {
    id: 'church-harvest-thanksgiving',
    name: 'Annual Harvest & Thanksgiving Sunday',
    category: 'Church & Gospel',
    description:
      'Joyful royal emerald-green and burnished-gold Nigerian Harvest & Thanksgiving flyer with overflowing fruit basket, gold wax-seal seed envelope, laurel crest, and talking drum.',
    size: FLYER_SQUARE,
    state: singleArtboardState(FLYER_SQUARE, '#042218', [
      imgLayer('ch-bg', 'Emerald Harvest Backdrop', churchFx('chu-fx-harvest-emerald-backdrop'), 0, 0, 1080, 1080),
      imgLayer('ch-rays', 'Golden Heavenly Rays', churchFx('chu-fx-heavenly-rays-gold'), 0, 0, 1080, 760, {
        opacity: 0.6,
        blendMode: 'screen',
      }),
      imgLayer('ch-dust', 'Gold Dust Bokeh', churchFx('chu-fx-gold-dust-bokeh'), 0, 0, 1080, 1080, {
        opacity: 0.65,
      }),
      imgLayer('ch-border', 'Gold Cathedral Border', churchFx('chu-fx-gold-cathedral-border'), 20, 20, 1040, 1040, {
        opacity: 0.85,
      }),
      txtLayer(
        'ch-ministry',
        'Church Name',
        'NEW COVENANT CATHEDRAL • VICTORIA ISLAND, LAGOS',
        90,
        58,
        900,
        20,
        '#FEF08A',
        {
          fontFamily: 'Inter',
          fontWeight: '800',
          textAlign: 'center',
          letterSpacing: 4,
        }
      ),
      imgLayer('ch-laurel', 'Royal Gold Laurel Crest 3D', church3d('chu-golden-laurel-crest'), 425, 92, 230, 210),
      txtLayer('ch-year', 'Laurel Year Text', '2027', 475, 178, 130, 42, '#FEF9C3', {
        fontFamily: 'Playfair Display',
        fontWeight: '900',
        textAlign: 'center',
      }),
      txtLayer('ch-title-1', 'Harvest Headline', 'ANNUAL HARVEST', 60, 295, 960, 82, '#FFFFFF', {
        fontFamily: 'Playfair Display',
        fontWeight: '900',
        textAlign: 'center',
        textShadow: { offsetX: 0, offsetY: 6, blur: 20, color: 'rgba(2, 24, 16, 0.8)' },
      }),
      txtLayer('ch-title-2', 'Thanksgiving Subtitle', '& THANKSGIVING SUNDAY', 60, 385, 960, 48, '#FACC15', {
        fontFamily: 'Outfit',
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 5,
      }),
      txtLayer(
        'ch-theme',
        'Harvest Theme',
        'THEME: ABUNDANT HARVEST OF JOY  •  PSALM 67:6',
        90,
        452,
        900,
        21,
        '#A7F3D0',
        {
          fontFamily: 'Inter',
          fontWeight: '700',
          textAlign: 'center',
          letterSpacing: 3,
        }
      ),
      imgLayer('ch-basket', 'Harvest Fruit Basket 3D', church3d('chu-harvest-fruit-basket'), 345, 495, 390, 340),
      imgLayer('ch-envelope', 'Gold Seed Envelope 3D', church3d('chu-offering-envelope-gold'), 68, 565, 250, 240, {
        rotation: -10,
      }),
      imgLayer('ch-drum', 'Talking Drum Praise 3D', church3d('chu-talking-drum-gospel'), 760, 565, 250, 250, {
        rotation: 8,
      }),
      imgLayer('ch-info-bar', 'Harvest Schedule Bar', churchFx('chu-fx-info-pill-gold-bar'), 65, 855, 950, 138),
      txtLayer('ch-date', 'Harvest Date', 'SUNDAY, NOV 29\n9:00 AM PROMPT', 90, 886, 280, 22, '#FEF08A', {
        fontFamily: 'Inter',
        fontWeight: '800',
        textAlign: 'center',
        lineHeight: 1.4,
      }),
      txtLayer('ch-venue', 'Harvest Venue', 'CHURCH AUDITORIUM\nADEOLA ODEKU ST., VI', 395, 886, 290, 21, '#FFFFFF', {
        fontFamily: 'Inter',
        fontWeight: '700',
        textAlign: 'center',
        lineHeight: 1.4,
      }),
      txtLayer('ch-dress', 'Dress Code', 'DRESS CODE:\nTOUCH OF GOLD / TRAD', 710, 886, 280, 21, '#A7F3D0', {
        fontFamily: 'Inter',
        fontWeight: '800',
        textAlign: 'center',
        lineHeight: 1.4,
      }),
      txtLayer(
        'ch-cta',
        'Footer Blessing',
        'COME DANCING WITH YOUR THANKSGIVING OFFERING!',
        100,
        1012,
        880,
        18,
        '#FEF08A',
        {
          fontFamily: 'Inter',
          fontWeight: '700',
          textAlign: 'center',
          letterSpacing: 3,
        }
      ),
    ]),
  },

  // =========================================================================
  // 6. CROSSOVER NIGHT / WATCHNIGHT — OPEN HEAVENS 2027 (4:5 Portrait)
  // =========================================================================
  {
    id: 'church-crossover-open-heavens',
    name: 'Crossover Night — Open Heavens 2027 Watchnight',
    category: 'Church & Gospel',
    description:
      'Majestic midnight-navy & 24k gold Nigerian December 31st Crossover Watchnight flyer featuring golden cathedral gates, breakthrough key, royal cross, angel wings, and ministry shield.',
    size: FLYER_PORTRAIT,
    state: singleArtboardState(FLYER_PORTRAIT, '#040A1A', [
      imgLayer('co-bg', 'Midnight Cathedral Backdrop', churchFx('chu-fx-midnight-gold-backdrop'), 0, 0, 1080, 1350),
      imgLayer('co-rays', 'Golden Heavenly Light Rays', churchFx('chu-fx-heavenly-rays-gold'), 0, 0, 1080, 1000, {
        opacity: 0.85,
        blendMode: 'screen',
      }),
      imgLayer('co-dust', 'Gold Dust Bokeh', churchFx('chu-fx-gold-dust-bokeh'), 0, 0, 1080, 1350, {
        opacity: 0.78,
      }),
      imgLayer('co-border', 'Gold Cathedral Border', churchFx('chu-fx-gold-cathedral-border'), 22, 22, 1036, 1306),
      imgLayer('co-shield', 'Royal Ministry Shield Crest 3D', church3d('chu-ornate-shield-crest'), 470, 56, 140, 140),
      txtLayer('co-ministry', 'Ministry Header', 'CITY OF GRACE CHAPEL • ABUJA & LAGOS', 100, 206, 880, 20, '#BAE6FD', {
        fontFamily: 'Inter',
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 5,
      }),
      imgLayer('co-flare', 'Gold Headline Flare', churchFx('chu-fx-gold-flare-streak'), 110, 290, 860, 180, {
        opacity: 0.85,
      }),
      txtLayer('co-title-1', 'Crossover Headline', 'CROSSOVER', 60, 240, 960, 118, '#FFFFFF', {
        fontFamily: 'Outfit',
        fontWeight: '900',
        textAlign: 'center',
        letterSpacing: 4,
        textShadow: { offsetX: 0, offsetY: 8, blur: 26, color: 'rgba(2, 6, 23, 0.85)' },
      }),
      txtLayer('co-title-2', 'Watchnight Accent', 'WATCHNIGHT SERVICE', 60, 365, 960, 48, '#FACC15', {
        fontFamily: 'Outfit',
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 7,
      }),
      imgLayer('co-div', 'Gold Cross Divider', churchFx('chu-fx-luxury-gold-divider'), 240, 424, 600, 72),
      txtLayer(
        'co-prophecy',
        'Prophetic Theme',
        'CROSSING INTO 2027: OUR YEAR OF OPEN HEAVENS',
        80,
        502,
        920,
        25,
        '#FEF9C3',
        {
          fontFamily: 'Playfair Display',
          fontWeight: '700',
          textAlign: 'center',
          letterSpacing: 2,
        }
      ),
      imgLayer('co-wings', 'Ivory & Gold Glory Wings 3D', church3d('chu-angel-wings-gold'), 265, 555, 550, 280, {
        opacity: 0.88,
      }),
      imgLayer('co-gates', 'Golden Open Heavens Gates 3D', church3d('chu-heavenly-gold-gates'), 345, 575, 390, 390),
      imgLayer('co-key', 'Golden Breakthrough Key 3D', church3d('chu-golden-key-breakthrough'), 70, 695, 240, 240, {
        rotation: -18,
      }),
      imgLayer('co-cross', 'Royal 24k Gold Cross 3D', church3d('chu-golden-cross-rays'), 775, 695, 235, 235, {
        rotation: 8,
      }),
      txtLayer(
        'co-scripture',
        'Prophetic Word',
        'REVELATION 3:8  •  I HAVE SET BEFORE YOU AN OPEN DOOR',
        90,
        982,
        900,
        22,
        '#93C5FD',
        {
          fontFamily: 'Inter',
          fontWeight: '700',
          textAlign: 'center',
          letterSpacing: 3,
        }
      ),
      imgLayer('co-info-bar', 'Crossover Schedule Bar', churchFx('chu-fx-info-pill-gold-bar'), 65, 1042, 950, 155),
      txtLayer(
        'co-date',
        'Crossover Date',
        'DECEMBER 31ST\n9:00 PM TILL 2027\nMIDNIGHT COUNTDOWN',
        90,
        1068,
        280,
        20,
        '#FEF08A',
        {
          fontFamily: 'Inter',
          fontWeight: '800',
          textAlign: 'center',
          lineHeight: 1.35,
        }
      ),
      txtLayer(
        'co-venue',
        'Crossover Venue',
        'GLORY DOME CATHEDRAL\nWUSE II, ABUJA &\nALL BRANCHES',
        395,
        1068,
        290,
        20,
        '#FFFFFF',
        {
          fontFamily: 'Inter',
          fontWeight: '700',
          textAlign: 'center',
          lineHeight: 1.35,
        }
      ),
      txtLayer(
        'co-host',
        'Host Pastor',
        'HOST:\nPASTOR DR. MICHAEL\n& PASTOR RUTH BELLO',
        710,
        1068,
        280,
        20,
        '#BAE6FD',
        {
          fontFamily: 'Inter',
          fontWeight: '800',
          textAlign: 'center',
          lineHeight: 1.35,
        }
      ),
      txtLayer(
        'co-cta',
        'Footer Invitation',
        'PROPHETIC DECLARATIONS  •  COMMUNION  •  MIDNIGHT PRAISE  •  LIVE ON YOUTUBE',
        65,
        1236,
        950,
        18,
        '#FACC15',
        {
          fontFamily: 'Inter',
          fontWeight: '700',
          textAlign: 'center',
          letterSpacing: 2,
        }
      ),
    ]),
  },

  // =========================================================================
  // 7. YOUTH ABLAZE GENERATION CONFERENCE (4:5 Portrait)
  // =========================================================================
  {
    id: 'church-youth-ablaze-conference',
    name: 'Youth Ablaze Generation Conference Flyer',
    category: 'Church & Gospel',
    description:
      'High-energy Nigerian youth revival & campus conference poster with fire glow, gold gospel mic, smart circular speaker portrait frame, and modern bold typography.',
    size: FLYER_PORTRAIT,
    state: singleArtboardState(FLYER_PORTRAIT, '#14051F', [
      imgLayer('ya-bg', 'Revival Royal Purple Backdrop', churchFx('chu-fx-midnight-gold-backdrop'), 0, 0, 1080, 1350),
      imgLayer('ya-rays', 'Golden Heavenly Light Rays', churchFx('chu-fx-heavenly-rays-gold'), 0, 0, 1080, 960, {
        opacity: 0.78,
        blendMode: 'screen',
      }),
      imgLayer('ya-dust', 'Gold Dust Bokeh', churchFx('chu-fx-gold-dust-bokeh'), 0, 0, 1080, 1350, {
        opacity: 0.72,
      }),
      txtLayer(
        'ya-org',
        'Youth Ministry Header',
        'KINGDOM YOUTH FELLOWSHIP LAGOS PRESENTS',
        100,
        74,
        880,
        21,
        '#FDE047',
        {
          fontFamily: 'Inter',
          fontWeight: '800',
          textAlign: 'center',
          letterSpacing: 4,
        }
      ),
      txtLayer('ya-title-1', 'Conference Headline 1', 'YOUTH', 60, 128, 960, 118, '#FFFFFF', {
        fontFamily: 'Outfit',
        fontWeight: '900',
        textAlign: 'center',
        letterSpacing: 4,
      }),
      txtLayer('ya-title-2', 'Conference Headline 2', 'ABLAZE 2027', 60, 248, 960, 104, '#FACC15', {
        fontFamily: 'Outfit',
        fontWeight: '900',
        textAlign: 'center',
        letterSpacing: 4,
        textShadow: { offsetX: 0, offsetY: 8, blur: 24, color: 'rgba(234, 88, 12, 0.7)' },
      }),
      txtLayer(
        'ya-theme',
        'Theme Verse',
        'THEME: ARISING IN FIRE & PURPOSE  |  ACTS 2:17',
        100,
        374,
        880,
        22,
        '#E0F2FE',
        {
          fontFamily: 'Inter',
          fontWeight: '700',
          textAlign: 'center',
          letterSpacing: 2.5,
        }
      ),
      imgLayer(
        'ya-frame',
        'Gold Circular Minister Portrait Frame 3D',
        church3d('chu-pastor-frame-circle'),
        330,
        445,
        420,
        420
      ),
      imgLayer('ya-mic', 'Gold Worship Microphone 3D', church3d('chu-gospel-mic-gold'), 64, 520, 250, 250, {
        rotation: -12,
      }),
      imgLayer('ya-trumpet', 'Gold Praise Trumpet 3D', church3d('chu-brass-trumpet-gold'), 765, 520, 250, 250, {
        rotation: 12,
      }),
      txtLayer(
        'ya-speaker',
        'Guest Speaker Label',
        'GUEST MINISTER: PASTOR JOSHUA ADEYEMI\nDROP SPEAKER PHOTO INSIDE RING FRAME',
        120,
        888,
        840,
        22,
        '#FEF08A',
        {
          fontFamily: 'Inter',
          fontWeight: '800',
          textAlign: 'center',
          lineHeight: 1.4,
        }
      ),
      imgLayer('ya-bar', 'Schedule Footer Bar', churchFx('chu-fx-info-pill-gold-bar'), 65, 1018, 950, 165),
      txtLayer('ya-date', 'Event Date', 'SAT. OCT 17, 2027\n9:00 AM - 4:00 PM', 95, 1052, 290, 21, '#FDE047', {
        fontFamily: 'Inter',
        fontWeight: '800',
        textAlign: 'center',
        lineHeight: 1.4,
      }),
      txtLayer('ya-venue', 'Event Venue', 'UNILAG MAIN AUDITORIUM\nAKOKA, YABA, LAGOS', 395, 1052, 290, 21, '#FFFFFF', {
        fontFamily: 'Inter',
        fontWeight: '700',
        textAlign: 'center',
        lineHeight: 1.4,
      }),
      txtLayer(
        'ya-reg',
        'Registration Info',
        'FREE REGISTRATION\nBUSES FROM IKEJA & LEKKI',
        695,
        1052,
        290,
        21,
        '#BAE6FD',
        {
          fontFamily: 'Inter',
          fontWeight: '800',
          textAlign: 'center',
          lineHeight: 1.4,
        }
      ),
      txtLayer(
        'ya-footer',
        'Social Handle',
        'WORSHIP  •  PANEL SESSIONS  •  PROPHETIC IMPARTATION  •  @KINGDOMYOUTHLAGOS',
        65,
        1236,
        950,
        18,
        '#FACC15',
        {
          fontFamily: 'Inter',
          fontWeight: '700',
          textAlign: 'center',
          letterSpacing: 1.8,
        }
      ),
    ]),
  },

  // =========================================================================
  // 8. MIDWEEK BREAKTHROUGH & MIRACLE HOUR (1:1 Square)
  // =========================================================================
  {
    id: 'church-midweek-breakthrough-hour',
    name: 'Midweek Breakthrough & Miracle Hour Square',
    category: 'Church & Gospel',
    description:
      'Clean WhatsApp & Instagram square Nigerian church flyer for Wednesday Miracle Service with arched gold portrait frame, open Bible, white dove, and heavenly rays.',
    size: FLYER_SQUARE,
    state: singleArtboardState(FLYER_SQUARE, '#071126', [
      imgLayer('mb-bg', 'Royal Navy Gold Backdrop', churchFx('chu-fx-midnight-gold-backdrop'), 0, 0, 1080, 1080),
      imgLayer('mb-rays', 'Shekinah Diagonal Beams', churchFx('chu-fx-shekinah-beams-white'), 0, 0, 1080, 1080, {
        opacity: 0.45,
        blendMode: 'screen',
      }),
      imgLayer('mb-dust', 'Gold Dust Bokeh', churchFx('chu-fx-gold-dust-bokeh'), 0, 0, 1080, 1080, {
        opacity: 0.65,
      }),
      txtLayer('mb-top', 'Service Tag', 'EVERY WEDNESDAY  •  MIDWEEK MIRACLE SERVICE', 80, 56, 920, 21, '#FDE047', {
        fontFamily: 'Inter',
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 3.5,
      }),
      txtLayer('mb-h1', 'Service Headline 1', 'HOUR OF', 80, 114, 920, 84, '#FFFFFF', {
        fontFamily: 'Outfit',
        fontWeight: '900',
        textAlign: 'center',
        letterSpacing: 4,
      }),
      txtLayer('mb-h2', 'Service Headline 2', 'BREAKTHROUGH', 60, 198, 960, 96, '#FACC15', {
        fontFamily: 'Outfit',
        fontWeight: '900',
        textAlign: 'center',
        letterSpacing: 3,
      }),
      imgLayer(
        'mb-arch',
        'Gold Arched Minister Portrait Frame 3D',
        church3d('chu-pastor-frame-arch'),
        355,
        326,
        370,
        390
      ),
      imgLayer('mb-dove', 'White Holy Dove 3D', church3d('chu-holy-dove-white'), 75, 360, 240, 240, {
        rotation: -8,
      }),
      imgLayer('mb-bible', 'Open Holy Bible 3D', church3d('chu-open-bible-gold'), 755, 420, 250, 250, {
        rotation: 8,
      }),
      imgLayer('mb-bar', 'Bottom Details Strip', churchFx('chu-fx-info-pill-gold-bar'), 70, 770, 940, 148),
      txtLayer('mb-time', 'Service Time', 'WEDNESDAYS\n5:30 PM PROMPT', 100, 804, 280, 22, '#FDE047', {
        fontFamily: 'Inter',
        fontWeight: '800',
        textAlign: 'center',
        lineHeight: 1.4,
      }),
      txtLayer('mb-loc', 'Church Location', 'COVENANT SANCTUARY\nALLEN AVENUE, IKEJA', 395, 804, 290, 22, '#FFFFFF', {
        fontFamily: 'Inter',
        fontWeight: '700',
        textAlign: 'center',
        lineHeight: 1.4,
      }),
      txtLayer('mb-host', 'Ministering', 'MINISTERING:\nPASTOR SAMUEL OKAFOR', 700, 804, 280, 22, '#BAE6FD', {
        fontFamily: 'Inter',
        fontWeight: '800',
        textAlign: 'center',
        lineHeight: 1.4,
      }),
      txtLayer(
        'mb-cta',
        'Footer Callout',
        'COME EXPECTING YOUR TESTIMONY  •  INVITE A FRIEND  •  STREAMING LIVE',
        70,
        968,
        940,
        19,
        '#FDE047',
        {
          fontFamily: 'Inter',
          fontWeight: '700',
          textAlign: 'center',
          letterSpacing: 2,
        }
      ),
    ]),
  },
];
