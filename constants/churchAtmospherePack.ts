import type { PremiumGraphicPack } from './premiumGraphicPacks';

/**
 * 16 Scalable SVG Church Backgrounds, Heavenly Light Rays, Gold Dust Bokeh,
 * Stage Spotlights, Cathedral Borders & Lens Flares for Nigerian Church Flyers
 * and Gospel Event Posters.
 */
export const CHURCH_ATMOSPHERE_OVERLAY_PACKS: PremiumGraphicPack[] = [
  {
    id: 'chu-atmosphere-overlays-2027',
    title: 'Church Backgrounds, Heavenly Light Rays & Gold Dust',
    subtitle:
      '24 scalable SVG light rays, Shekinah sunbeams, gold bokeh dust, revival backdrops & cathedral glory scenes',
    accentColor: '#eab308',
    badge: 'CHURCH FX',
    items: [
      {
        id: 'chu-fx-heavenly-rays-gold',
        name: 'Golden Heavenly Light Rays Burst Overlay',
        keywords: ['light rays', 'heavenly', 'sunburst', 'shekinah', 'glory', 'church', 'overlay', 'gold', 'glow'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600">
          <defs>
            <radialGradient id="chRayCore1" cx="50%" cy="18%" r="72%">
              <stop offset="0%" stop-color="#FEF9C3" stop-opacity="0.92"/>
              <stop offset="35%" stop-color="#FACC15" stop-opacity="0.45"/>
              <stop offset="75%" stop-color="#D97706" stop-opacity="0.12"/>
              <stop offset="100%" stop-color="#D97706" stop-opacity="0"/>
            </radialGradient>
            <linearGradient id="chBeamFade1" x1="50%" y1="0%" x2="50%" y2="100%">
              <stop offset="0%" stop-color="#FEF08A" stop-opacity="0.72"/>
              <stop offset="60%" stop-color="#F59E0B" stop-opacity="0.18"/>
              <stop offset="100%" stop-color="#F59E0B" stop-opacity="0"/>
            </linearGradient>
          </defs>
          <rect width="600" height="600" fill="url(#chRayCore1)"/>
          <g fill="url(#chBeamFade1)">
            <polygon points="300,0 20,600 120,600"/>
            <polygon points="300,0 165,600 245,600"/>
            <polygon points="300,0 270,600 330,600"/>
            <polygon points="300,0 355,600 435,600"/>
            <polygon points="300,0 480,600 580,600"/>
            <polygon points="300,0 0,380 0,480"/>
            <polygon points="300,0 600,380 600,480"/>
          </g>
        </svg>`,
      },
      {
        id: 'chu-fx-shekinah-beams-white',
        name: 'Cathedral White Shekinah Diagonal Sunbeams',
        keywords: ['sunbeams', 'light beams', 'shekinah', 'cathedral', 'church', 'white light', 'overlay', 'glory'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600">
          <defs>
            <linearGradient id="chBeamWhite1" x1="0%" y1="0%" x2="70%" y2="100%">
              <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.75"/>
              <stop offset="55%" stop-color="#E0F2FE" stop-opacity="0.22"/>
              <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
            </linearGradient>
          </defs>
          <g fill="url(#chBeamWhite1)">
            <polygon points="0,0 110,0 410,600 240,600"/>
            <polygon points="150,0 230,0 560,600 450,600"/>
            <polygon points="280,0 335,0 600,460 600,560"/>
            <polygon points="0,120 0,240 200,600 70,600"/>
          </g>
        </svg>`,
      },
      {
        id: 'chu-fx-gold-dust-bokeh',
        name: 'Floating 24k Gold Dust & Bokeh Sparkles Overlay',
        keywords: ['gold dust', 'bokeh', 'sparkles', 'particles', 'glitter', 'church', 'luxury', 'overlay'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600">
          <defs>
            <radialGradient id="chBokeh1" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#FEF9C3" stop-opacity="0.95"/>
              <stop offset="45%" stop-color="#FACC15" stop-opacity="0.45"/>
              <stop offset="100%" stop-color="#D97706" stop-opacity="0"/>
            </radialGradient>
          </defs>
          <g fill="url(#chBokeh1)">
            <circle cx="84" cy="92" r="24"/>
            <circle cx="512" cy="118" r="30"/>
            <circle cx="192" cy="184" r="14"/>
            <circle cx="430" cy="230" r="18"/>
            <circle cx="96" cy="390" r="28"/>
            <circle cx="520" cy="440" r="34"/>
            <circle cx="290" cy="105" r="16"/>
            <circle cx="356" cy="498" r="22"/>
            <circle cx="155" cy="510" r="15"/>
            <circle cx="475" cy="310" r="13"/>
          </g>
          <g fill="#FEF08A">
            <circle cx="62" cy="145" r="2.6" opacity="0.85"/>
            <circle cx="132" cy="70" r="2.2" opacity="0.75"/>
            <circle cx="242" cy="128" r="3" opacity="0.9"/>
            <circle cx="385" cy="82" r="2.5" opacity="0.8"/>
            <circle cx="465" cy="160" r="2.8" opacity="0.85"/>
            <circle cx="548" cy="212" r="2.2" opacity="0.7"/>
            <circle cx="72" cy="280" r="2.5" opacity="0.8"/>
            <circle cx="144" cy="332" r="3.2" opacity="0.9"/>
            <circle cx="488" cy="356" r="2.6" opacity="0.85"/>
            <circle cx="540" cy="512" r="3" opacity="0.8"/>
            <circle cx="230" cy="472" r="2.4" opacity="0.75"/>
            <circle cx="412" cy="542" r="2.8" opacity="0.85"/>
            <path d="M120 220 L123 232 L135 235 L123 238 L120 250 L117 238 L105 235 L117 232 Z" opacity="0.9"/>
            <path d="M492 184 L495 196 L507 199 L495 202 L492 214 L489 202 L477 199 L489 196 Z" opacity="0.9"/>
            <path d="M312 68 L314 78 L324 80 L314 82 L312 92 L310 82 L300 80 L310 78 Z" opacity="0.85"/>
            <path d="M98 466 L101 477 L112 480 L101 483 L98 494 L95 483 L84 480 L95 477 Z" opacity="0.85"/>
          </g>
        </svg>`,
      },
      {
        id: 'chu-fx-fire-embers-revival',
        name: 'Rising Revival Fire Embers & Sparks Overlay',
        keywords: ['fire', 'embers', 'sparks', 'revival', 'night of fire', 'deliverance', 'vigil', 'church', 'overlay'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600">
          <defs>
            <radialGradient id="chEmberGlow1" cx="50%" cy="95%" r="65%">
              <stop offset="0%" stop-color="#F97316" stop-opacity="0.72"/>
              <stop offset="45%" stop-color="#DC2626" stop-opacity="0.32"/>
              <stop offset="100%" stop-color="#7F1D1D" stop-opacity="0"/>
            </radialGradient>
          </defs>
          <rect width="600" height="600" fill="url(#chEmberGlow1)"/>
          <g fill="#FDE047">
            <ellipse cx="92" cy="520" rx="5" ry="2.2" transform="rotate(-35 92 520)" opacity="0.9"/>
            <ellipse cx="168" cy="465" rx="4" ry="2" transform="rotate(-28 168 465)" opacity="0.85"/>
            <ellipse cx="248" cy="532" rx="6" ry="2.4" transform="rotate(-40 248 532)" opacity="0.95"/>
            <ellipse cx="342" cy="478" rx="4.5" ry="2" transform="rotate(-22 342 478)" opacity="0.85"/>
            <ellipse cx="436" cy="518" rx="5.5" ry="2.2" transform="rotate(-30 436 518)" opacity="0.9"/>
            <ellipse cx="512" cy="442" rx="4" ry="1.8" transform="rotate(-45 512 442)" opacity="0.8"/>
            <ellipse cx="122" cy="364" rx="3.5" ry="1.6" transform="rotate(-35 122 364)" opacity="0.7"/>
            <ellipse cx="478" cy="332" rx="4" ry="1.8" transform="rotate(-25 478 332)" opacity="0.75"/>
            <ellipse cx="295" cy="396" rx="3.8" ry="1.8" transform="rotate(-32 295 396)" opacity="0.75"/>
            <ellipse cx="78" cy="240" rx="3" ry="1.5" transform="rotate(-40 78 240)" opacity="0.6"/>
            <ellipse cx="534" cy="252" rx="3.2" ry="1.5" transform="rotate(-30 534 252)" opacity="0.65"/>
          </g>
          <g fill="#FB923C" opacity="0.85">
            <circle cx="140" cy="550" r="3"/>
            <circle cx="212" cy="492" r="2.4"/>
            <circle cx="388" cy="544" r="3.4"/>
            <circle cx="468" cy="470" r="2.6"/>
            <circle cx="318" cy="312" r="2.2"/>
            <circle cx="190" cy="296" r="2"/>
          </g>
        </svg>`,
      },
      {
        id: 'chu-fx-royal-purple-backdrop',
        name: 'Royal Purple & 24k Gold Convention Backdrop',
        keywords: ['royal purple', 'background', 'backdrop', 'convention', 'shiloh', 'church', 'gold', 'luxury'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 750">
          <defs>
            <linearGradient id="chPurpBg1" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#1E0836"/>
              <stop offset="50%" stop-color="#3B0764"/>
              <stop offset="100%" stop-color="#0F0520"/>
            </linearGradient>
            <radialGradient id="chPurpHalo1" cx="50%" cy="32%" r="58%">
              <stop offset="0%" stop-color="#FACC15" stop-opacity="0.34"/>
              <stop offset="45%" stop-color="#A855F7" stop-opacity="0.22"/>
              <stop offset="100%" stop-color="#0F0520" stop-opacity="0"/>
            </radialGradient>
          </defs>
          <rect width="600" height="750" fill="url(#chPurpBg1)"/>
          <rect width="600" height="750" fill="url(#chPurpHalo1)"/>
          <circle cx="300" cy="240" r="210" fill="none" stroke="#FACC15" stroke-opacity="0.14" stroke-width="1.5"/>
          <circle cx="300" cy="240" r="275" fill="none" stroke="#FACC15" stroke-opacity="0.08" stroke-width="1"/>
        </svg>`,
      },
      {
        id: 'chu-fx-midnight-gold-backdrop',
        name: 'Midnight Cathedral & Shekinah Gold Backdrop',
        keywords: ['midnight blue', 'navy', 'background', 'backdrop', 'crossover', 'open heavens', 'church', 'gold'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 750">
          <defs>
            <linearGradient id="chNavyBg1" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#071330"/>
              <stop offset="55%" stop-color="#0C2152"/>
              <stop offset="100%" stop-color="#040A1A"/>
            </linearGradient>
            <radialGradient id="chNavyHalo1" cx="50%" cy="28%" r="55%">
              <stop offset="0%" stop-color="#FEF08A" stop-opacity="0.42"/>
              <stop offset="45%" stop-color="#38BDF8" stop-opacity="0.16"/>
              <stop offset="100%" stop-color="#040A1A" stop-opacity="0"/>
            </radialGradient>
          </defs>
          <rect width="600" height="750" fill="url(#chNavyBg1)"/>
          <rect width="600" height="750" fill="url(#chNavyHalo1)"/>
        </svg>`,
      },
      {
        id: 'chu-fx-revival-crimson-backdrop',
        name: 'Obsidian Crimson & Holy Fire Revival Backdrop',
        keywords: ['crimson', 'red', 'fire', 'revival', 'deliverance', 'vigil', 'background', 'backdrop', 'church'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 750">
          <defs>
            <linearGradient id="chFireBg1" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#1A0406"/>
              <stop offset="45%" stop-color="#450A0A"/>
              <stop offset="100%" stop-color="#0B0305"/>
            </linearGradient>
            <radialGradient id="chFireHalo1" cx="50%" cy="40%" r="58%">
              <stop offset="0%" stop-color="#F97316" stop-opacity="0.48"/>
              <stop offset="45%" stop-color="#DC2626" stop-opacity="0.25"/>
              <stop offset="100%" stop-color="#0B0305" stop-opacity="0"/>
            </radialGradient>
          </defs>
          <rect width="600" height="750" fill="url(#chFireBg1)"/>
          <rect width="600" height="750" fill="url(#chFireHalo1)"/>
        </svg>`,
      },
      {
        id: 'chu-fx-sunday-sky-backdrop',
        name: 'Morning Glory Sky-Blue & Gold Sunday Backdrop',
        keywords: ['sky blue', 'sunday service', 'bright', 'background', 'backdrop', 'church', 'morning glory'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 750">
          <defs>
            <linearGradient id="chSkyBg1" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#0B2D6B"/>
              <stop offset="48%" stop-color="#1D4ED8"/>
              <stop offset="100%" stop-color="#081C44"/>
            </linearGradient>
            <radialGradient id="chSkyHalo1" cx="50%" cy="24%" r="58%">
              <stop offset="0%" stop-color="#FEF9C3" stop-opacity="0.62"/>
              <stop offset="45%" stop-color="#60A5FA" stop-opacity="0.24"/>
              <stop offset="100%" stop-color="#081C44" stop-opacity="0"/>
            </radialGradient>
          </defs>
          <rect width="600" height="750" fill="url(#chSkyBg1)"/>
          <rect width="600" height="750" fill="url(#chSkyHalo1)"/>
        </svg>`,
      },
      {
        id: 'chu-fx-harvest-emerald-backdrop',
        name: 'Royal Emerald & Gold Harvest Thanksgiving Backdrop',
        keywords: ['emerald', 'green', 'harvest', 'thanksgiving', 'background', 'backdrop', 'church', 'nigeria'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600">
          <defs>
            <linearGradient id="chEmBg1" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#063022"/>
              <stop offset="50%" stop-color="#065F46"/>
              <stop offset="100%" stop-color="#022017"/>
            </linearGradient>
            <radialGradient id="chEmHalo1" cx="50%" cy="38%" r="58%">
              <stop offset="0%" stop-color="#FDE047" stop-opacity="0.34"/>
              <stop offset="55%" stop-color="#10B981" stop-opacity="0.16"/>
              <stop offset="100%" stop-color="#022017" stop-opacity="0"/>
            </radialGradient>
          </defs>
          <rect width="600" height="600" fill="url(#chEmBg1)"/>
          <rect width="600" height="600" fill="url(#chEmHalo1)"/>
        </svg>`,
      },
      {
        id: 'chu-fx-concert-spotlight-cones',
        name: 'Gospel Concert Stage Dual Spotlight Beams',
        keywords: ['spotlight', 'stage', 'concert', 'praise night', 'the experience', 'beams', 'church', 'overlay'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600">
          <defs>
            <linearGradient id="chSpotGold" x1="0%" y1="0%" x2="80%" y2="100%">
              <stop offset="0%" stop-color="#FDE047" stop-opacity="0.65"/>
              <stop offset="70%" stop-color="#F59E0B" stop-opacity="0.14"/>
              <stop offset="100%" stop-color="#F59E0B" stop-opacity="0"/>
            </linearGradient>
            <linearGradient id="chSpotViolet" x1="100%" y1="0%" x2="20%" y2="100%">
              <stop offset="0%" stop-color="#E879F9" stop-opacity="0.58"/>
              <stop offset="70%" stop-color="#7C3AED" stop-opacity="0.14"/>
              <stop offset="100%" stop-color="#7C3AED" stop-opacity="0"/>
            </linearGradient>
          </defs>
          <polygon points="30,0 70,0 540,600 280,600" fill="url(#chSpotGold)"/>
          <polygon points="570,0 530,0 320,600 60,600" fill="url(#chSpotViolet)"/>
          <circle cx="50" cy="14" r="14" fill="#FEF9C3" opacity="0.9"/>
          <circle cx="550" cy="14" r="14" fill="#F5D0FE" opacity="0.9"/>
        </svg>`,
      },
      {
        id: 'chu-fx-gold-cathedral-border',
        name: 'Luxury 24k Gold Poster Border Frame',
        keywords: ['gold border', 'frame', 'cathedral', 'poster frame', 'church flyer', 'luxury', 'ornamental'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 750">
          <defs>
            <linearGradient id="chBordGold1" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#FEF08A"/>
              <stop offset="35%" stop-color="#D97706"/>
              <stop offset="70%" stop-color="#FDE047"/>
              <stop offset="100%" stop-color="#B45309"/>
            </linearGradient>
          </defs>
          <rect x="18" y="18" width="564" height="714" rx="14" fill="none" stroke="url(#chBordGold1)" stroke-width="3.5"/>
          <rect x="28" y="28" width="544" height="694" rx="9" fill="none" stroke="url(#chBordGold1)" stroke-width="1.2" stroke-opacity="0.65"/>
          <path d="M18 68 L68 18 M532 18 L582 68 M18 682 L68 732 M532 732 L582 682" stroke="url(#chBordGold1)" stroke-width="2.5"/>
          <circle cx="34" cy="34" r="5" fill="#FEF08A"/>
          <circle cx="566" cy="34" r="5" fill="#FEF08A"/>
          <circle cx="34" cy="716" r="5" fill="#FEF08A"/>
          <circle cx="566" cy="716" r="5" fill="#FEF08A"/>
        </svg>`,
      },
      {
        id: 'chu-fx-luxury-gold-divider',
        name: 'Royal Gold Cross & Filigree Text Divider',
        keywords: ['divider', 'gold line', 'cross', 'ornament', 'separator', 'church flyer', 'heading'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 80">
          <defs>
            <linearGradient id="chDivGold1" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#FACC15" stop-opacity="0"/>
              <stop offset="28%" stop-color="#FDE047" stop-opacity="0.95"/>
              <stop offset="50%" stop-color="#FEF9C3" stop-opacity="1"/>
              <stop offset="72%" stop-color="#FDE047" stop-opacity="0.95"/>
              <stop offset="100%" stop-color="#FACC15" stop-opacity="0"/>
            </linearGradient>
          </defs>
          <line x1="20" y1="40" x2="215" y2="40" stroke="url(#chDivGold1)" stroke-width="2.5"/>
          <line x1="285" y1="40" x2="480" y2="40" stroke="url(#chDivGold1)" stroke-width="2.5"/>
          <polygon points="250,14 264,40 250,66 236,40" fill="none" stroke="#FDE047" stroke-width="2.2"/>
          <rect x="247.5" y="23" width="5" height="34" rx="1.5" fill="#FEF08A"/>
          <rect x="238" y="34" width="24" height="5" rx="1.5" fill="#FEF08A"/>
          <circle cx="215" cy="40" r="3.5" fill="#FDE047"/>
          <circle cx="285" cy="40" r="3.5" fill="#FDE047"/>
        </svg>`,
      },
      {
        id: 'chu-fx-gold-flare-streak',
        name: '24k Gold Anamorphic Headline Lens Flare',
        keywords: ['lens flare', 'gold flare', 'shine', 'sparkle', 'glow', 'church flyer', 'headline', 'overlay'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 160">
          <defs>
            <radialGradient id="chFlareOrb1" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#FFFFFF" stop-opacity="1"/>
              <stop offset="22%" stop-color="#FEF08A" stop-opacity="0.85"/>
              <stop offset="55%" stop-color="#F59E0B" stop-opacity="0.28"/>
              <stop offset="100%" stop-color="#F59E0B" stop-opacity="0"/>
            </radialGradient>
            <linearGradient id="chFlareLine1" x1="0%" y1="50%" x2="100%" y2="50%">
              <stop offset="0%" stop-color="#F59E0B" stop-opacity="0"/>
              <stop offset="45%" stop-color="#FEF9C3" stop-opacity="0.95"/>
              <stop offset="50%" stop-color="#FFFFFF" stop-opacity="1"/>
              <stop offset="55%" stop-color="#FEF9C3" stop-opacity="0.95"/>
              <stop offset="100%" stop-color="#F59E0B" stop-opacity="0"/>
            </linearGradient>
          </defs>
          <ellipse cx="300" cy="80" rx="285" ry="6" fill="url(#chFlareLine1)"/>
          <circle cx="300" cy="80" r="64" fill="url(#chFlareOrb1)"/>
          <path d="M300 22 L304 76 L358 80 L304 84 L300 138 L296 84 L242 80 L296 76 Z" fill="#FFFFFF" opacity="0.9"/>
        </svg>`,
      },
      {
        id: 'chu-fx-crimson-flare-streak',
        name: 'Revival Fire Amber-Red Optical Lens Flare',
        keywords: ['red flare', 'fire flare', 'revival', 'lens flare', 'glow', 'vigil', 'church flyer', 'overlay'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 160">
          <defs>
            <radialGradient id="chFlareRed1" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#FFFBEB" stop-opacity="1"/>
              <stop offset="25%" stop-color="#FB923C" stop-opacity="0.88"/>
              <stop offset="60%" stop-color="#DC2626" stop-opacity="0.32"/>
              <stop offset="100%" stop-color="#DC2626" stop-opacity="0"/>
            </radialGradient>
            <linearGradient id="chFlareRedLine" x1="0%" y1="50%" x2="100%" y2="50%">
              <stop offset="0%" stop-color="#DC2626" stop-opacity="0"/>
              <stop offset="45%" stop-color="#FDBA74" stop-opacity="0.95"/>
              <stop offset="50%" stop-color="#FFFFFF" stop-opacity="1"/>
              <stop offset="55%" stop-color="#FDBA74" stop-opacity="0.95"/>
              <stop offset="100%" stop-color="#DC2626" stop-opacity="0"/>
            </linearGradient>
          </defs>
          <ellipse cx="300" cy="80" rx="285" ry="7" fill="url(#chFlareRedLine)"/>
          <circle cx="300" cy="80" r="66" fill="url(#chFlareRed1)"/>
        </svg>`,
      },
      {
        id: 'chu-fx-cloud-glory-mist',
        name: 'Soft Luminous Cloud Mist Portrait Blend',
        keywords: ['cloud', 'mist', 'smoke', 'fade', 'portrait blend', 'pastor cutout', 'church flyer', 'overlay'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 260">
          <defs>
            <radialGradient id="chMist1" cx="50%" cy="75%" r="55%">
              <stop offset="0%" stop-color="#FEF9C3" stop-opacity="0.65"/>
              <stop offset="55%" stop-color="#FDE68A" stop-opacity="0.22"/>
              <stop offset="100%" stop-color="#FDE68A" stop-opacity="0"/>
            </radialGradient>
          </defs>
          <ellipse cx="160" cy="185" rx="170" ry="75" fill="url(#chMist1)"/>
          <ellipse cx="315" cy="170" rx="200" ry="85" fill="url(#chMist1)"/>
          <ellipse cx="465" cy="190" rx="165" ry="70" fill="url(#chMist1)"/>
        </svg>`,
      },
      {
        id: 'chu-fx-info-pill-gold-bar',
        name: 'Royal Navy & Gold Date-Time-Venue Footer Bar',
        keywords: ['footer bar', 'date bar', 'venue', 'pill', 'church flyer', 'schedule', 'gold frame'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 140">
          <defs>
            <linearGradient id="chBarBg" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#0B1120" stop-opacity="0.92"/>
              <stop offset="50%" stop-color="#1E1B4B" stop-opacity="0.95"/>
              <stop offset="100%" stop-color="#0B1120" stop-opacity="0.92"/>
            </linearGradient>
            <linearGradient id="chBarGold" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#D97706"/>
              <stop offset="50%" stop-color="#FEF08A"/>
              <stop offset="100%" stop-color="#D97706"/>
            </linearGradient>
          </defs>
          <rect x="8" y="8" width="784" height="124" rx="22" fill="url(#chBarBg)" stroke="url(#chBarGold)" stroke-width="3"/>
          <line x1="270" y1="32" x2="270" y2="108" stroke="#FACC15" stroke-opacity="0.35" stroke-width="1.5"/>
          <line x1="530" y1="32" x2="530" y2="108" stroke="#FACC15" stroke-opacity="0.35" stroke-width="1.5"/>
        </svg>`,
      },
      {
        id: 'chu-fx-heavenly-throne-beams',
        name: 'Volumetric Cathedral Throne Twin Light Rays',
        keywords: [
          'heavenly light rays',
          'cathedral',
          'throne',
          'god rays',
          'church',
          'gold beams',
          'overlay',
          'screen',
        ],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000">
          <defs>
            <linearGradient id="throneRay1" x1="50%" y1="0%" x2="50%" y2="100%">
              <stop offset="0%" stop-color="#FFFBEB" stop-opacity="0.95"/>
              <stop offset="32%" stop-color="#FDE047" stop-opacity="0.48"/>
              <stop offset="72%" stop-color="#D97706" stop-opacity="0.14"/>
              <stop offset="100%" stop-color="#D97706" stop-opacity="0"/>
            </linearGradient>
            <radialGradient id="throneCrown" cx="50%" cy="6%" r="50%">
              <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.96"/>
              <stop offset="38%" stop-color="#FEF08A" stop-opacity="0.48"/>
              <stop offset="100%" stop-color="#F59E0B" stop-opacity="0"/>
            </radialGradient>
          </defs>
          <ellipse cx="400" cy="60" rx="340" ry="220" fill="url(#throneCrown)"/>
          <g fill="url(#throneRay1)">
            <polygon points="350,0 450,0 640,1000 160,1000"/>
            <polygon points="290,0 340,0 130,1000 0,1000"/>
            <polygon points="460,0 510,0 800,1000 670,1000"/>
            <polygon points="382,0 418,0 480,1000 320,1000"/>
          </g>
        </svg>`,
      },
      {
        id: 'chu-fx-shiloh-starburst-glory',
        name: 'Shiloh Convention 16-Ray Golden Glory Halo',
        keywords: [
          'shiloh',
          'starburst',
          'halo',
          'heavenly rays',
          'glory',
          'sunburst',
          'church',
          'convention',
          'overlay',
        ],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800">
          <defs>
            <radialGradient id="shilohCore" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.95"/>
              <stop offset="28%" stop-color="#FEF08A" stop-opacity="0.62"/>
              <stop offset="68%" stop-color="#F59E0B" stop-opacity="0.18"/>
              <stop offset="100%" stop-color="#B45309" stop-opacity="0"/>
            </radialGradient>
          </defs>
          <circle cx="400" cy="400" r="360" fill="url(#shilohCore)"/>
          <g fill="#FEF08A" fill-opacity="0.34">
            <polygon points="400,400 368,0 432,0"/>
            <polygon points="400,400 570,22 630,62"/>
            <polygon points="400,400 738,170 778,230"/>
            <polygon points="400,400 800,368 800,432"/>
            <polygon points="400,400 778,570 738,630"/>
            <polygon points="400,400 630,738 570,778"/>
            <polygon points="400,400 432,800 368,800"/>
            <polygon points="400,400 230,778 170,738"/>
            <polygon points="400,400 62,630 22,570"/>
            <polygon points="400,400 0,432 0,368"/>
            <polygon points="400,400 22,230 62,170"/>
            <polygon points="400,400 170,62 230,22"/>
          </g>
        </svg>`,
      },
      {
        id: 'chu-fx-vigil-fire-ring-halo',
        name: 'Night of Fire Flaming Altar Ring & Embers Overlay',
        keywords: [
          'night of fire',
          'vigil',
          'fire ring',
          'altar fire',
          'embers',
          'revival',
          'deliverance',
          'church',
          'overlay',
        ],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800">
          <defs>
            <radialGradient id="fireRingGlow" cx="50%" cy="50%" r="50%">
              <stop offset="56%" stop-color="#F97316" stop-opacity="0"/>
              <stop offset="72%" stop-color="#FACC15" stop-opacity="0.72"/>
              <stop offset="82%" stop-color="#EA580C" stop-opacity="0.62"/>
              <stop offset="94%" stop-color="#DC2626" stop-opacity="0.22"/>
              <stop offset="100%" stop-color="#7F1D1D" stop-opacity="0"/>
            </radialGradient>
          </defs>
          <circle cx="400" cy="400" r="340" fill="url(#fireRingGlow)"/>
          <circle cx="400" cy="400" r="248" fill="none" stroke="#FEF08A" stroke-width="3" stroke-opacity="0.75"/>
          <g fill="#FDE047" opacity="0.9">
            <circle cx="152" cy="312" r="4"/>
            <circle cx="645" cy="278" r="5"/>
            <circle cx="220" cy="186" r="3.5"/>
            <circle cx="590" cy="592" r="4.5"/>
            <circle cx="204" cy="605" r="4"/>
            <circle cx="410" cy="122" r="5"/>
            <circle cx="672" cy="462" r="3.5"/>
          </g>
        </svg>`,
      },
      {
        id: 'chu-fx-praise-night-magenta-rays',
        name: 'Praise & Worship Concert Violet-Gold Stage Rays',
        keywords: [
          'praise night',
          'worship concert',
          'stage rays',
          'violet',
          'gold',
          'light rays',
          'church',
          'overlay',
        ],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 900">
          <defs>
            <linearGradient id="prRayV" x1="20%" y1="0%" x2="75%" y2="100%">
              <stop offset="0%" stop-color="#F0ABFC" stop-opacity="0.82"/>
              <stop offset="55%" stop-color="#9333EA" stop-opacity="0.24"/>
              <stop offset="100%" stop-color="#581C87" stop-opacity="0"/>
            </linearGradient>
            <linearGradient id="prRayG" x1="80%" y1="0%" x2="25%" y2="100%">
              <stop offset="0%" stop-color="#FEF08A" stop-opacity="0.85"/>
              <stop offset="55%" stop-color="#F59E0B" stop-opacity="0.24"/>
              <stop offset="100%" stop-color="#78350F" stop-opacity="0"/>
            </linearGradient>
          </defs>
          <polygon points="40,0 130,0 640,900 320,900" fill="url(#prRayV)"/>
          <polygon points="200,0 260,0 800,720 620,900" fill="url(#prRayV)"/>
          <polygon points="760,0 670,0 160,900 480,900" fill="url(#prRayG)"/>
          <polygon points="600,0 540,0 0,720 180,900" fill="url(#prRayG)"/>
        </svg>`,
      },
      {
        id: 'chu-bg-cathedral-stained-arch-backdrop',
        name: 'Cathedral Stained-Glass Midnight & Gold Backdrop',
        keywords: ['background', 'backdrop', 'church', 'cathedral', 'stained glass', 'sunday service', 'gold', 'navy'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1350">
          <defs>
            <linearGradient id="cathBg1" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#060D24"/>
              <stop offset="52%" stop-color="#13204A"/>
              <stop offset="100%" stop-color="#040814"/>
            </linearGradient>
            <radialGradient id="cathGlow1" cx="50%" cy="28%" r="55%">
              <stop offset="0%" stop-color="#FEF08A" stop-opacity="0.48"/>
              <stop offset="48%" stop-color="#F59E0B" stop-opacity="0.16"/>
              <stop offset="100%" stop-color="#060D24" stop-opacity="0"/>
            </radialGradient>
          </defs>
          <rect width="1080" height="1350" fill="url(#cathBg1)"/>
          <rect width="1080" height="1350" fill="url(#cathGlow1)"/>
          <path d="M160 1350 L160 520 Q160 140 540 120 Q920 140 920 520 L920 1350" fill="none" stroke="#FACC15" stroke-opacity="0.22" stroke-width="3"/>
          <path d="M210 1350 L210 535 Q210 195 540 175 Q870 195 870 535 L870 1350" fill="none" stroke="#FEF08A" stroke-opacity="0.12" stroke-width="1.5"/>
          <circle cx="540" cy="340" r="145" fill="none" stroke="#FDE047" stroke-opacity="0.16" stroke-width="2"/>
        </svg>`,
      },
      {
        id: 'chu-bg-anointing-velvet-gold-backdrop',
        name: 'Royal Burgundy Velvet & 24K Gold Anointing Backdrop',
        keywords: ['background', 'backdrop', 'church', 'burgundy', 'velvet', 'anointing', 'gold', 'revival', 'royal'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1350">
          <defs>
            <linearGradient id="velBg1" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#220512"/>
              <stop offset="50%" stop-color="#4A0926"/>
              <stop offset="100%" stop-color="#14030A"/>
            </linearGradient>
            <radialGradient id="velGold1" cx="50%" cy="30%" r="58%">
              <stop offset="0%" stop-color="#FDE047" stop-opacity="0.44"/>
              <stop offset="50%" stop-color="#BE185D" stop-opacity="0.2"/>
              <stop offset="100%" stop-color="#14030A" stop-opacity="0"/>
            </radialGradient>
          </defs>
          <rect width="1080" height="1350" fill="url(#velBg1)"/>
          <rect width="1080" height="1350" fill="url(#velGold1)"/>
          <rect x="36" y="36" width="1008" height="1278" rx="20" fill="none" stroke="#FACC15" stroke-opacity="0.34" stroke-width="2.5"/>
        </svg>`,
      },
      {
        id: 'chu-bg-women-of-glory-rose-gold',
        name: 'Women of Glory Rose-Gold & Plum Silk Backdrop',
        keywords: ['background', 'backdrop', 'women conference', 'rose gold', 'plum', 'church', 'gospel', 'elegant'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1350">
          <defs>
            <linearGradient id="womBg1" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#260A1F"/>
              <stop offset="48%" stop-color="#4C1D3D"/>
              <stop offset="100%" stop-color="#1A0716"/>
            </linearGradient>
            <radialGradient id="womRose1" cx="50%" cy="28%" r="56%">
              <stop offset="0%" stop-color="#FBCFE8" stop-opacity="0.45"/>
              <stop offset="45%" stop-color="#F472B6" stop-opacity="0.22"/>
              <stop offset="100%" stop-color="#1A0716" stop-opacity="0"/>
            </radialGradient>
            <radialGradient id="womGold1" cx="80%" cy="78%" r="48%">
              <stop offset="0%" stop-color="#FDE68A" stop-opacity="0.32"/>
              <stop offset="100%" stop-color="#1A0716" stop-opacity="0"/>
            </radialGradient>
          </defs>
          <rect width="1080" height="1350" fill="url(#womBg1)"/>
          <rect width="1080" height="1350" fill="url(#womRose1)"/>
          <rect width="1080" height="1350" fill="url(#womGold1)"/>
          <circle cx="540" cy="400" r="320" fill="none" stroke="#F9A8D4" stroke-opacity="0.18" stroke-width="2"/>
        </svg>`,
      },
      {
        id: 'chu-bg-crossover-aurora-2027',
        name: 'Crossover Night Open-Heavens Starlight Horizon Backdrop',
        keywords: ['background', 'backdrop', 'crossover', 'new year', 'open heavens', 'starlight', 'church', '2027'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1350">
          <defs>
            <linearGradient id="xovBg1" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#030712"/>
              <stop offset="56%" stop-color="#0F172A"/>
              <stop offset="100%" stop-color="#1E1B4B"/>
            </linearGradient>
            <radialGradient id="xovSun" cx="50%" cy="68%" r="60%">
              <stop offset="0%" stop-color="#FEF08A" stop-opacity="0.65"/>
              <stop offset="40%" stop-color="#F59E0B" stop-opacity="0.26"/>
              <stop offset="100%" stop-color="#030712" stop-opacity="0"/>
            </radialGradient>
          </defs>
          <rect width="1080" height="1350" fill="url(#xovBg1)"/>
          <rect width="1080" height="1350" fill="url(#xovSun)"/>
          <g fill="#FEF9C3" opacity="0.8">
            <circle cx="150" cy="180" r="3"/><circle cx="310" cy="110" r="2.5"/><circle cx="520" cy="160" r="3.5"/>
            <circle cx="740" cy="120" r="2.8"/><circle cx="920" cy="210" r="3.2"/><circle cx="240" cy="340" r="2.2"/>
            <circle cx="830" cy="310" r="2.6"/><circle cx="420" cy="260" r="2"/><circle cx="660" cy="240" r="3"/>
          </g>
        </svg>`,
      },
    ],
  },
];
