import type { PremiumGraphicPack } from './premiumGraphicPacks';

/**
 * 48 Hand-Crafted Editorial Vector & People Illustrations (4 Packs x 12 SVGs).
 * Crisp scalable vector art across People & Portraits, Expressive Hands & Gestures,
 * Human Craft Ink Doodles, and Modern Lifestyle & Startup Spots.
 */
export const EDITORIAL_VECTOR_PEOPLE_PACKS: PremiumGraphicPack[] = [
  // =========================================================================
  // 1. EDITORIAL PEOPLE & AFRO-POP PORTRAITS (12 SVGs)
  // =========================================================================
  {
    id: 'vec27-editorial-people',
    title: 'Editorial People & Afro-Pop Portraits',
    subtitle: '12 scalable flat-editorial characters, Lagos portraits, creators, DJs & founders',
    accentColor: '#f97316',
    badge: 'PEOPLE SVG',
    items: [
      {
        id: 'vec27-ppl-afro-queen',
        name: 'Afro & Gold Hoops Creative Portrait',
        keywords: ['woman', 'portrait', 'afro', 'people', 'character', 'vector', 'illustration', 'fashion', 'black'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <circle cx="60" cy="60" r="54" fill="#fef3c7"/>
          <circle cx="60" cy="46" r="32" fill="#18181b"/>
          <circle cx="38" cy="36" r="14" fill="#18181b"/>
          <circle cx="82" cy="36" r="14" fill="#18181b"/>
          <circle cx="60" cy="24" r="15" fill="#18181b"/>
          <path d="M26 108 C28 84 42 78 60 78 C78 78 92 84 94 108 Z" fill="#ea580c"/>
          <path d="M48 79 L60 92 L72 79" fill="#fed7aa"/>
          <rect x="52" y="66" width="16" height="16" rx="7" fill="#8d5524"/>
          <path d="M42 46 C42 35 78 35 78 46 L77 59 C77 68 69 74 60 74 C51 74 43 68 43 59 Z" fill="#8d5524"/>
          <circle cx="39" cy="60" r="7" fill="none" stroke="#f59e0b" stroke-width="2.8"/>
          <circle cx="81" cy="60" r="7" fill="none" stroke="#f59e0b" stroke-width="2.8"/>
          <path d="M49 52 Q52 49 55 52" fill="none" stroke="#18181b" stroke-width="2.2" stroke-linecap="round"/>
          <path d="M65 52 Q68 49 71 52" fill="none" stroke="#18181b" stroke-width="2.2" stroke-linecap="round"/>
          <path d="M54 63 Q60 68 66 63" fill="none" stroke="#fff7ed" stroke-width="2.4" stroke-linecap="round"/>
          <circle cx="48" cy="58" r="3" fill="#c2410c" opacity="0.35"/>
          <circle cx="72" cy="58" r="3" fill="#c2410c" opacity="0.35"/>
        </svg>`,
      },
      {
        id: 'vec27-ppl-lagos-gele',
        name: 'Lagos Queen in Gold Gele & Coral Beads',
        keywords: ['gele', 'owambe', 'lagos', 'nigeria', 'woman', 'portrait', 'coral', 'people', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <circle cx="60" cy="60" r="54" fill="#ecfdf5"/>
          <path d="M22 44 C26 16 94 16 98 44 C88 38 74 34 60 34 C46 34 32 38 22 44 Z" fill="#d97706"/>
          <path d="M26 38 C40 24 80 24 94 38" fill="none" stroke="#fbbf24" stroke-width="3.5" stroke-linecap="round"/>
          <path d="M30 30 C44 18 76 18 90 30" fill="none" stroke="#fef08a" stroke-width="2.5" stroke-linecap="round"/>
          <path d="M26 108 C28 84 42 78 60 78 C78 78 92 84 94 108 Z" fill="#047857"/>
          <rect x="52" y="65" width="16" height="16" rx="7" fill="#6b3e26"/>
          <path d="M43 44 C43 36 77 36 77 44 L76 58 C76 67 68 73 60 73 C52 73 44 67 44 58 Z" fill="#6b3e26"/>
          <path d="M44 82 Q60 94 76 82" fill="none" stroke="#dc2626" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 7"/>
          <path d="M40 88 Q60 102 80 88" fill="none" stroke="#ef4444" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 7"/>
          <circle cx="52" cy="52" r="2.2" fill="#18181b"/>
          <circle cx="68" cy="52" r="2.2" fill="#18181b"/>
          <path d="M54 62 Q60 66 66 62" fill="none" stroke="#fde68a" stroke-width="2.2" stroke-linecap="round"/>
          <circle cx="42" cy="60" r="3" fill="#f59e0b"/>
          <circle cx="78" cy="60" r="3" fill="#f59e0b"/>
        </svg>`,
      },
      {
        id: 'vec27-ppl-streetwear-guy',
        name: 'Streetwear Guy in Bucket Hat & Shades',
        keywords: ['man', 'streetwear', 'bucket hat', 'sunglasses', 'portrait', 'people', 'hiphop', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <circle cx="60" cy="60" r="54" fill="#ede9fe"/>
          <path d="M24 108 C26 82 40 76 60 76 C80 76 94 82 96 108 Z" fill="#18181b"/>
          <path d="M46 77 L60 94 L74 77" fill="none" stroke="#a855f7" stroke-width="4" stroke-linecap="round"/>
          <rect x="52" y="65" width="16" height="15" rx="6" fill="#7c4727"/>
          <path d="M42 46 C42 36 78 36 78 46 L77 60 C77 68 69 74 60 74 C51 74 43 68 43 60 Z" fill="#7c4727"/>
          <path d="M36 39 L42 22 C48 18 72 18 78 22 L84 39 Z" fill="#7c3aed"/>
          <path d="M28 41 C40 35 80 35 92 41 C80 46 40 46 28 41 Z" fill="#5b21b6"/>
          <rect x="43" y="48" width="15" height="9" rx="3" fill="#09090b"/>
          <rect x="62" y="48" width="15" height="9" rx="3" fill="#09090b"/>
          <line x1="58" y1="52" x2="62" y2="52" stroke="#09090b" stroke-width="2.5"/>
          <path d="M46 50 L50 50 M65 50 L69 50" stroke="#c084fc" stroke-width="1.5" stroke-linecap="round"/>
          <path d="M55 64 Q60 67 65 64" fill="none" stroke="#18181b" stroke-width="2.2" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'vec27-ppl-startup-founder',
        name: 'Startup Founder with Glasses & Turtleneck',
        keywords: ['founder', 'ceo', 'startup', 'business', 'glasses', 'person', 'people', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <circle cx="60" cy="60" r="54" fill="#dbeafe"/>
          <path d="M26 108 C28 84 42 78 60 78 C78 78 92 84 94 108 Z" fill="#1e293b"/>
          <rect x="51" y="68" width="18" height="14" rx="4" fill="#0f172a"/>
          <path d="M43 44 C43 32 77 32 77 44 L76 58 C76 66 68 72 60 72 C52 72 44 66 44 58 Z" fill="#f1c27d"/>
          <path d="M41 42 C41 26 79 26 79 42 C74 34 48 34 41 42 Z" fill="#1e293b"/>
          <circle cx="51" cy="52" r="7" fill="none" stroke="#0f172a" stroke-width="2.4"/>
          <circle cx="69" cy="52" r="7" fill="none" stroke="#0f172a" stroke-width="2.4"/>
          <line x1="58" y1="52" x2="62" y2="52" stroke="#0f172a" stroke-width="2.4"/>
          <circle cx="51" cy="52" r="2" fill="#0f172a"/>
          <circle cx="69" cy="52" r="2" fill="#0f172a"/>
          <path d="M55 62 Q60 66 65 62" fill="none" stroke="#0f172a" stroke-width="2.2" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'vec27-ppl-dj-headphones',
        name: 'DJ Character with Studio Headphones',
        keywords: ['dj', 'music', 'headphones', 'club', 'party', 'character', 'people', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <circle cx="60" cy="60" r="54" fill="#fce7f3"/>
          <path d="M25 108 C28 84 42 78 60 78 C78 78 92 84 95 108 Z" fill="#be185d"/>
          <path d="M36 52 C36 28 84 28 84 52" fill="none" stroke="#0f172a" stroke-width="6" stroke-linecap="round"/>
          <rect x="52" y="65" width="16" height="15" rx="6" fill="#8d5524"/>
          <path d="M43 44 C43 34 77 34 77 44 L76 59 C76 67 68 73 60 73 C52 73 44 67 44 59 Z" fill="#8d5524"/>
          <path d="M42 42 C44 30 76 30 78 42 C72 37 48 37 42 42 Z" fill="#18181b"/>
          <rect x="33" y="45" width="10" height="20" rx="5" fill="#ec4899"/>
          <rect x="77" y="45" width="10" height="20" rx="5" fill="#ec4899"/>
          <circle cx="53" cy="53" r="2.2" fill="#18181b"/>
          <circle cx="67" cy="53" r="2.2" fill="#18181b"/>
          <path d="M54 62 Q60 67 66 62" fill="none" stroke="#fff1f2" stroke-width="2.4" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'vec27-ppl-joyful-dancer',
        name: 'Joyful Dancer in Dynamic Groove',
        keywords: ['dancer', 'dance', 'party', 'music', 'afrobeats', 'pose', 'people', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <circle cx="60" cy="60" r="54" fill="#ffedd5"/>
          <circle cx="62" cy="24" r="10" fill="#7c4727"/>
          <circle cx="66" cy="20" r="6" fill="#18181b"/>
          <path d="M54 36 L68 38 L74 68 L48 66 Z" fill="#f97316"/>
          <path d="M55 39 L30 28" stroke="#7c4727" stroke-width="7" stroke-linecap="round"/>
          <path d="M68 41 L92 30" stroke="#7c4727" stroke-width="7" stroke-linecap="round"/>
          <path d="M53 66 L36 96" stroke="#1e293b" stroke-width="9" stroke-linecap="round"/>
          <path d="M68 66 L86 94" stroke="#1e293b" stroke-width="9" stroke-linecap="round"/>
          <ellipse cx="33" cy="98" rx="7" ry="4" fill="#fbbf24"/>
          <ellipse cx="89" cy="96" rx="7" ry="4" fill="#fbbf24"/>
          <path d="M22 24 L26 20 M96 22 L100 18 M92 52 L98 50" stroke="#ea580c" stroke-width="2.5" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'vec27-ppl-remote-creator',
        name: 'Remote Creator Working on Laptop',
        keywords: ['remote', 'laptop', 'work', 'developer', 'designer', 'creator', 'people', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <rect x="10" y="14" width="100" height="92" rx="22" fill="#e0f2fe"/>
          <circle cx="56" cy="36" r="13" fill="#6b3e26"/>
          <path d="M44 32 C46 20 68 20 70 32" fill="#18181b"/>
          <path d="M32 82 C34 58 46 52 56 52 C68 52 78 58 80 82 Z" fill="#0284c7"/>
          <path d="M46 68 L84 68 L92 86 L40 86 Z" fill="#1e293b"/>
          <rect x="44" y="64" width="38" height="22" rx="3" fill="#334155"/>
          <circle cx="63" cy="75" r="3" fill="#38bdf8"/>
          <line x1="22" y1="88" x2="98" y2="88" stroke="#0369a1" stroke-width="4" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'vec27-ppl-fashion-editorial',
        name: 'Fashion Model in Oversized Trench',
        keywords: ['fashion', 'model', 'editorial', 'style', 'trench', 'sunglasses', 'people', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <rect x="14" y="10" width="92" height="100" rx="46" fill="#fef2f2"/>
          <path d="M42 26 C42 16 78 16 78 26 L80 48 L40 48 Z" fill="#18181b"/>
          <ellipse cx="60" cy="34" rx="11" ry="13" fill="#d99b66"/>
          <rect x="51" y="31" width="18" height="5" rx="2.5" fill="#18181b"/>
          <path d="M36 52 L84 52 L92 108 L28 108 Z" fill="#d97706"/>
          <path d="M48 52 L60 74 L72 52" fill="#92400e"/>
          <line x1="34" y1="78" x2="86" y2="78" stroke="#78350f" stroke-width="5"/>
          <rect x="55" y="74" width="10" height="8" rx="1.5" fill="#fbbf24"/>
        </svg>`,
      },
      {
        id: 'vec27-ppl-podcast-host',
        name: 'Podcast Host Speaking into Mic',
        keywords: ['podcast', 'host', 'microphone', 'speaker', 'creator', 'voice', 'people', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <circle cx="60" cy="60" r="54" fill="#f3e8ff"/>
          <path d="M22 106 C24 80 38 74 52 74 C66 74 78 80 80 106 Z" fill="#7c3aed"/>
          <circle cx="52" cy="48" r="15" fill="#8d5524"/>
          <path d="M36 46 C36 28 68 28 68 46" fill="none" stroke="#18181b" stroke-width="5" stroke-linecap="round"/>
          <rect x="33" y="43" width="7" height="13" rx="3.5" fill="#f43f5e"/>
          <rect x="64" y="43" width="7" height="13" rx="3.5" fill="#f43f5e"/>
          <rect x="80" y="44" width="14" height="24" rx="7" fill="#18181b"/>
          <path d="M76 58 C76 70 98 70 98 58" fill="none" stroke="#475569" stroke-width="3"/>
          <line x1="87" y1="68" x2="87" y2="90" stroke="#475569" stroke-width="3.5" stroke-linecap="round"/>
          <path d="M72 48 Q75 52 72 56" fill="none" stroke="#a855f7" stroke-width="2.5" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'vec27-ppl-athlete-runner',
        name: 'Sprinter Athlete in Motion Stride',
        keywords: ['runner', 'athlete', 'fitness', 'sport', 'marathon', 'running', 'people', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <circle cx="60" cy="60" r="54" fill="#dcfce7"/>
          <circle cx="72" cy="26" r="10" fill="#6b3e26"/>
          <path d="M56 38 L76 42 L64 68 L44 62 Z" fill="#16a34a"/>
          <path d="M68 44 L92 52" stroke="#6b3e26" stroke-width="7" stroke-linecap="round"/>
          <path d="M54 44 L34 52" stroke="#6b3e26" stroke-width="7" stroke-linecap="round"/>
          <path d="M62 66 L86 92" stroke="#0f172a" stroke-width="9" stroke-linecap="round"/>
          <path d="M48 64 L26 84" stroke="#0f172a" stroke-width="9" stroke-linecap="round"/>
          <path d="M18 40 H36 M14 52 H28 M20 64 H32" stroke="#22c55e" stroke-width="3" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'vec27-ppl-chef-pot',
        name: 'Smiling Chef Character with Toque',
        keywords: ['chef', 'cooking', 'food', 'restaurant', 'kitchen', 'character', 'people', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <circle cx="60" cy="60" r="54" fill="#fef9c3"/>
          <path d="M40 34 C34 22 48 16 54 22 C58 14 68 14 72 22 C80 16 90 24 82 34 L80 42 L40 42 Z" fill="#ffffff" stroke="#e2e8f0" stroke-width="2"/>
          <path d="M26 108 C28 82 42 76 60 76 C78 76 92 82 94 108 Z" fill="#ffffff"/>
          <path d="M48 78 L60 88 L72 78" fill="#dc2626"/>
          <circle cx="60" cy="56" r="16" fill="#8d5524"/>
          <circle cx="54" cy="54" r="2.2" fill="#18181b"/>
          <circle cx="66" cy="54" r="2.2" fill="#18181b"/>
          <path d="M53 62 Q60 67 67 62" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round"/>
          <circle cx="56" cy="94" r="2.2" fill="#94a3b8"/>
          <circle cx="64" cy="94" r="2.2" fill="#94a3b8"/>
        </svg>`,
      },
      {
        id: 'vec27-ppl-team-highfive',
        name: 'Creative Team Duo High-Five',
        keywords: ['team', 'collaboration', 'high five', 'startup', 'friends', 'community', 'people', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <rect x="8" y="14" width="104" height="92" rx="26" fill="#eef2ff"/>
          <circle cx="34" cy="40" r="11" fill="#8d5524"/>
          <circle cx="86" cy="40" r="11" fill="#f1c27d"/>
          <path d="M18 104 C20 72 28 62 36 62 C44 62 48 72 50 104 Z" fill="#4f46e5"/>
          <path d="M70 104 C72 72 76 62 84 62 C92 62 100 72 102 104 Z" fill="#ec4899"/>
          <path d="M42 66 L58 34" stroke="#8d5524" stroke-width="7" stroke-linecap="round"/>
          <path d="M78 66 L62 34" stroke="#f1c27d" stroke-width="7" stroke-linecap="round"/>
          <path d="M60 18 L60 26 M48 22 L53 27 M72 22 L67 27" stroke="#f59e0b" stroke-width="3" stroke-linecap="round"/>
        </svg>`,
      },
    ],
  },

  // =========================================================================
  // 2. EXPRESSIVE HANDS & GESTURES VECTOR (12 SVGs)
  // =========================================================================
  {
    id: 'vec27-expressive-hands',
    title: 'Expressive Hands & Gestures Vector',
    subtitle: '12 bold editorial hand gestures for callouts, promos, phone mockups & social posts',
    accentColor: '#ec4899',
    badge: 'HANDS SVG',
    items: [
      {
        id: 'vec27-hnd-peace',
        name: 'Peace Sign Victory Hand Vector',
        keywords: ['peace', 'victory', 'hand', 'gesture', 'fingers', 'cool', 'vector', 'illustration'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <path d="M46 56 L38 20 C37 15 45 13 47 18 L56 50 L62 16 C63 11 71 13 70 18 L66 54 L76 54 C81 54 84 58 83 64 L80 86 C78 98 68 106 56 106 C43 106 36 96 36 82 L36 64 C36 58 41 55 46 56 Z" fill="#8d5524" stroke="#18181b" stroke-width="3" stroke-linejoin="round"/>
          <path d="M38 72 C46 68 58 68 62 76 C64 81 56 84 48 83" fill="#a16236" stroke="#18181b" stroke-width="2.5" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'vec27-hnd-pointing',
        name: 'Pointing Index Finger Callout Hand',
        keywords: ['point', 'finger', 'callout', 'cta', 'click', 'hand', 'gesture', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <path d="M22 52 L74 52 C80 52 84 56 84 60 C84 64 80 68 74 68 L58 68 L66 76 C70 80 66 88 58 88 L36 88 C24 88 18 78 18 66 C18 58 20 52 22 52 Z" fill="#f59e0b" stroke="#18181b" stroke-width="3" stroke-linejoin="round"/>
          <path d="M74 52 L102 52 C107 52 108 60 102 60 L74 60" fill="#f59e0b" stroke="#18181b" stroke-width="3" stroke-linecap="round"/>
          <rect x="8" y="54" width="14" height="32" rx="4" fill="#1e293b"/>
        </svg>`,
      },
      {
        id: 'vec27-hnd-thumbs-up',
        name: 'Thumbs Up Approval Hand',
        keywords: ['thumbs up', 'like', 'approve', 'good', 'review', 'hand', 'gesture', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <rect x="14" y="56" width="20" height="44" rx="5" fill="#2563eb" stroke="#18181b" stroke-width="3"/>
          <path d="M34 60 L48 34 C51 26 60 26 60 36 L58 50 L86 50 C93 50 96 57 93 63 C96 68 94 75 89 78 C91 84 88 90 82 92 C82 97 76 100 68 100 L34 98 Z" fill="#fbbf24" stroke="#18181b" stroke-width="3" stroke-linejoin="round"/>
        </svg>`,
      },
      {
        id: 'vec27-hnd-holding-phone',
        name: 'Hand Holding Smartphone Screen',
        keywords: ['phone', 'mobile', 'app', 'hand', 'holding', 'mockup', 'fintech', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <rect x="38" y="14" width="44" height="78" rx="9" fill="#0f172a" stroke="#18181b" stroke-width="3"/>
          <rect x="43" y="21" width="34" height="62" rx="4" fill="#38bdf8"/>
          <path d="M30 68 C26 56 32 48 40 50 L40 84 L74 84 C84 84 90 76 90 66 L82 64 L82 96 C82 104 72 110 58 110 C42 110 34 100 30 88 Z" fill="#8d5524" stroke="#18181b" stroke-width="3" stroke-linejoin="round"/>
          <circle cx="60" cy="46" r="8" fill="#ffffff" opacity="0.9"/>
        </svg>`,
      },
      {
        id: 'vec27-hnd-snap-sparkle',
        name: 'Snapping Fingers Magic Sparkle Hand',
        keywords: ['snap', 'magic', 'easy', 'sparkle', 'hand', 'gesture', 'instant', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <path d="M30 96 L46 66 L66 42 C70 38 78 44 74 50 L62 66 L82 62 C88 62 90 70 84 74 L74 86 C68 96 58 104 44 104 Z" fill="#d99b66" stroke="#18181b" stroke-width="3" stroke-linejoin="round"/>
          <path d="M58 16 L60 28 M76 20 L70 30 M88 32 L78 38 M44 26 L52 34" stroke="#f59e0b" stroke-width="3.5" stroke-linecap="round"/>
          <path d="M74 12 L77 20 L85 23 L77 26 L74 34 L71 26 L63 23 L71 20 Z" fill="#ec4899"/>
        </svg>`,
      },
      {
        id: 'vec27-hnd-megaphone',
        name: 'Hand Holding Promo Megaphone',
        keywords: ['megaphone', 'promo', 'announce', 'sale', 'marketing', 'hand', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <path d="M26 54 L82 28 L82 82 L26 68 Z" fill="#ef4444" stroke="#18181b" stroke-width="3" stroke-linejoin="round"/>
          <ellipse cx="82" cy="55" rx="8" ry="27" fill="#fbbf24" stroke="#18181b" stroke-width="3"/>
          <path d="M36 70 L42 96 L54 94 L48 72 Z" fill="#1e293b" stroke="#18181b" stroke-width="2.5"/>
          <rect x="34" y="80" width="22" height="14" rx="6" fill="#8d5524" stroke="#18181b" stroke-width="2.5"/>
          <path d="M96 42 L106 36 M98 55 L110 55 M96 68 L106 74" stroke="#f59e0b" stroke-width="3.5" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'vec27-hnd-raised-fist',
        name: 'Raised Fist Empowerment Vector',
        keywords: ['fist', 'power', 'strength', 'protest', 'unity', 'bold', 'hand', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <rect x="44" y="74" width="32" height="34" rx="6" fill="#6b3e26" stroke="#18181b" stroke-width="3"/>
          <path d="M34 40 C34 26 86 26 86 40 L86 64 C86 76 76 82 60 82 C44 82 34 76 34 64 Z" fill="#6b3e26" stroke="#18181b" stroke-width="3"/>
          <line x1="47" y1="30" x2="47" y2="52" stroke="#18181b" stroke-width="2.8"/>
          <line x1="60" y1="28" x2="60" y2="52" stroke="#18181b" stroke-width="2.8"/>
          <line x1="73" y1="30" x2="73" y2="52" stroke="#18181b" stroke-width="2.8"/>
          <path d="M36 56 L66 56 C72 56 72 68 64 68 L44 68" fill="#8d5524" stroke="#18181b" stroke-width="2.8" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'vec27-hnd-coffee-cup',
        name: 'Hand Holding Takeaway Coffee Cup',
        keywords: ['coffee', 'cafe', 'cup', 'hand', 'morning', 'drink', 'lifestyle', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <path d="M40 34 L80 34 L74 100 L46 100 Z" fill="#fef3c7" stroke="#18181b" stroke-width="3" stroke-linejoin="round"/>
          <rect x="35" y="24" width="50" height="10" rx="4" fill="#18181b"/>
          <path d="M42 54 L78 54 L76 76 L44 76 Z" fill="#f97316"/>
          <path d="M22 64 C32 56 44 58 46 66 L46 82 C36 86 24 84 18 76 Z" fill="#8d5524" stroke="#18181b" stroke-width="3"/>
          <path d="M76 58 L88 58 C94 58 94 74 86 76 L75 76" fill="#8d5524" stroke="#18181b" stroke-width="3"/>
        </svg>`,
      },
      {
        id: 'vec27-hnd-finger-heart',
        name: 'Finger Heart Love Gesture',
        keywords: ['heart', 'love', 'finger heart', 'cute', 'kpop', 'valentine', 'hand', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <path d="M60 36 C54 24 38 26 42 38 C45 45 60 52 60 52 C60 52 75 45 78 38 C82 26 66 24 60 36 Z" fill="#ef4444"/>
          <path d="M42 66 L54 52 L68 58 L78 72 L74 102 L44 102 Z" fill="#f1c27d" stroke="#18181b" stroke-width="3" stroke-linejoin="round"/>
          <path d="M48 64 L66 56" stroke="#18181b" stroke-width="3" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'vec27-hnd-writing-pen',
        name: 'Hand Sketching with Stylus Pen',
        keywords: ['write', 'draw', 'design', 'pen', 'stylus', 'sign', 'hand', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <path d="M24 94 L76 34 L86 42 L34 102 L20 104 Z" fill="#6366f1" stroke="#18181b" stroke-width="3" stroke-linejoin="round"/>
          <path d="M56 54 C64 46 84 48 92 60 C98 70 92 86 78 88 L56 84 C48 80 48 62 56 54 Z" fill="#d99b66" stroke="#18181b" stroke-width="3"/>
          <path d="M22 104 Q40 98 54 104 T88 102" fill="none" stroke="#ec4899" stroke-width="3.5" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'vec27-hnd-clapping',
        name: 'Celebration Clapping Hands Vector',
        keywords: ['clap', 'applause', 'congrats', 'celebrate', 'winner', 'hands', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <path d="M36 96 L24 62 C22 54 30 50 36 56 L48 70 L46 34 C46 28 54 28 56 36 L60 70 L50 96 Z" fill="#8d5524" stroke="#18181b" stroke-width="3" stroke-linejoin="round"/>
          <path d="M84 96 L96 62 C98 54 90 50 84 56 L72 70 L74 34 C74 28 66 28 64 36 L60 70 L70 96 Z" fill="#f1c27d" stroke="#18181b" stroke-width="3" stroke-linejoin="round"/>
          <path d="M60 12 L60 22 M44 18 L50 25 M76 18 L70 25" stroke="#f59e0b" stroke-width="3.5" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'vec27-hnd-open-palm',
        name: 'Open Presenting Palm Hand',
        keywords: ['present', 'offer', 'care', 'support', 'palm', 'hand', 'gesture', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <path d="M16 74 L48 74 C56 74 62 70 72 64 L96 58 C102 57 104 64 98 68 L74 84 C66 89 56 92 44 92 L16 90 Z" fill="#8d5524" stroke="#18181b" stroke-width="3" stroke-linejoin="round"/>
          <circle cx="64" cy="36" r="14" fill="#fbbf24"/>
          <path d="M64 14 L64 20 M42 36 L48 36 M80 36 L86 36" stroke="#f59e0b" stroke-width="3" stroke-linecap="round"/>
        </svg>`,
      },
    ],
  },

  // =========================================================================
  // 3. HUMAN CRAFT INK & NAIVE DOODLES (12 SVGs — Top 2027 Trend!)
  // =========================================================================
  {
    id: 'vec27-human-craft-ink',
    title: 'Human Craft Ink & Naive Doodles',
    subtitle: '12 organic hand-drawn line art illustrations, botanicals, stars & artisan stamps',
    accentColor: '#eab308',
    badge: 'CRAFT SVG',
    items: [
      {
        id: 'vec27-crf-wobbly-sun',
        name: 'Hand-Drawn Sun with Wobbly Rays',
        keywords: ['sun', 'handmade', 'doodle', 'naive', 'craft', 'summer', 'organic', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <circle cx="60" cy="60" r="24" fill="#fde047" stroke="#18181b" stroke-width="3.5"/>
          <path d="M60 12 L59 26 M60 94 L61 108 M12 60 L26 59 M94 61 L108 60 M26 26 L36 36 M84 84 L94 94 M94 26 L84 36 M36 84 L26 94" stroke="#18181b" stroke-width="3.5" stroke-linecap="round"/>
          <circle cx="52" cy="56" r="2.3" fill="#18181b"/>
          <circle cx="68" cy="56" r="2.3" fill="#18181b"/>
          <path d="M53 65 Q60 72 67 65" fill="none" stroke="#18181b" stroke-width="2.8" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'vec27-crf-wildflower-bouquet',
        name: 'Naive Sketch Wildflower Bouquet',
        keywords: ['flowers', 'bouquet', 'botanical', 'hand drawn', 'organic', 'craft', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <path d="M60 104 Q58 70 42 42 M60 104 Q62 66 62 30 M60 104 Q66 72 82 46" fill="none" stroke="#15803d" stroke-width="3.5" stroke-linecap="round"/>
          <circle cx="42" cy="40" r="10" fill="#fb7185" stroke="#18181b" stroke-width="2.5"/>
          <circle cx="42" cy="40" r="3.5" fill="#fef08a"/>
          <circle cx="62" cy="28" r="11" fill="#facc15" stroke="#18181b" stroke-width="2.5"/>
          <circle cx="62" cy="28" r="4" fill="#ea580c"/>
          <circle cx="82" cy="44" r="10" fill="#a78bfa" stroke="#18181b" stroke-width="2.5"/>
          <circle cx="82" cy="44" r="3.5" fill="#fef08a"/>
          <path d="M46 84 L74 84" stroke="#ea580c" stroke-width="5" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'vec27-crf-ink-coffee',
        name: 'Ink-Drawn Artisan Coffee Cup',
        keywords: ['coffee', 'cafe', 'sketch', 'ink', 'handmade', 'artisan', 'bakery', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <path d="M28 52 L84 52 L78 92 C76 98 36 98 34 92 Z" fill="#fffbeb" stroke="#18181b" stroke-width="3.5" stroke-linejoin="round"/>
          <path d="M84 58 C98 58 98 80 80 80" fill="none" stroke="#18181b" stroke-width="3.5" stroke-linecap="round"/>
          <path d="M22 98 Q58 106 94 98" fill="none" stroke="#18181b" stroke-width="3.5" stroke-linecap="round"/>
          <path d="M44 42 Q40 30 48 22 M58 40 Q54 28 62 18 M72 42 Q68 30 76 22" fill="none" stroke="#d97706" stroke-width="3" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'vec27-crf-sparkle-cluster',
        name: 'Wobbly Doodle Sparkle Star Cluster',
        keywords: ['sparkle', 'stars', 'doodle', 'hand drawn', 'magic', 'accent', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <path d="M56 16 C58 44 68 54 96 56 C68 58 58 68 56 96 C54 68 44 58 16 56 C44 54 54 44 56 16 Z" fill="#fef08a" stroke="#18181b" stroke-width="3.2" stroke-linejoin="round"/>
          <path d="M90 18 C91 27 94 30 103 31 C94 32 91 35 90 44 C89 35 86 32 77 31 C86 30 89 27 90 18 Z" fill="#f472b6" stroke="#18181b" stroke-width="2.5"/>
          <circle cx="28" cy="86" r="5" fill="#38bdf8" stroke="#18181b" stroke-width="2.5"/>
        </svg>`,
      },
      {
        id: 'vec27-crf-ribbon-banner',
        name: 'Hand-Drawn Blank Ribbon Banner',
        keywords: ['ribbon', 'banner', 'label', 'frame', 'hand drawn', 'craft', 'vintage', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <path d="M12 46 L28 46 L28 74 L12 74 L20 60 Z" fill="#f97316" stroke="#18181b" stroke-width="3" stroke-linejoin="round"/>
          <path d="M108 46 L92 46 L92 74 L108 74 L100 60 Z" fill="#f97316" stroke="#18181b" stroke-width="3" stroke-linejoin="round"/>
          <path d="M24 38 Q60 32 96 38 L96 72 Q60 66 24 72 Z" fill="#fef3c7" stroke="#18181b" stroke-width="3.2" stroke-linejoin="round"/>
        </svg>`,
      },
      {
        id: 'vec27-crf-idea-bulb',
        name: 'Sketchbook Lightbulb Idea Burst',
        keywords: ['idea', 'lightbulb', 'creative', 'sketch', 'doodle', 'education', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <path d="M44 74 C36 66 34 54 38 44 C44 30 76 30 82 44 C86 54 84 66 76 74 L74 84 L46 84 Z" fill="#fef08a" stroke="#18181b" stroke-width="3.5" stroke-linejoin="round"/>
          <rect x="48" y="84" width="24" height="14" rx="4" fill="#cbd5e1" stroke="#18181b" stroke-width="3"/>
          <path d="M60 12 L60 22 M22 32 L30 38 M98 32 L90 38 M16 58 L26 58 M94 58 L104 58" stroke="#f59e0b" stroke-width="3.5" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'vec27-crf-smiling-moon',
        name: 'Naive Crescent Moon & Stars',
        keywords: ['moon', 'night', 'dream', 'cute', 'whimsical', 'doodle', 'craft', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <path d="M74 20 C44 22 24 46 28 74 C32 98 62 110 88 94 C64 94 52 74 56 50 C58 36 66 26 74 20 Z" fill="#fde68a" stroke="#18181b" stroke-width="3.5" stroke-linejoin="round"/>
          <circle cx="44" cy="64" r="2.5" fill="#18181b"/>
          <path d="M40 73 Q46 78 52 74" fill="none" stroke="#18181b" stroke-width="2.6" stroke-linecap="round"/>
          <circle cx="84" cy="40" r="4" fill="#818cf8" stroke="#18181b" stroke-width="2"/>
          <circle cx="96" cy="58" r="3" fill="#f472b6" stroke="#18181b" stroke-width="2"/>
        </svg>`,
      },
      {
        id: 'vec27-crf-sketch-crown',
        name: 'Hand-Drawn Doodle Crown Emblem',
        keywords: ['crown', 'king', 'queen', 'vip', 'doodle', 'hand drawn', 'streetwear', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <path d="M20 84 L16 38 L42 58 L60 28 L78 58 L104 38 L100 84 Z" fill="#facc15" stroke="#18181b" stroke-width="3.5" stroke-linejoin="round"/>
          <rect x="20" y="84" width="80" height="12" rx="4" fill="#f59e0b" stroke="#18181b" stroke-width="3"/>
          <circle cx="16" cy="34" r="4" fill="#ef4444" stroke="#18181b" stroke-width="2"/>
          <circle cx="60" cy="24" r="5" fill="#ef4444" stroke="#18181b" stroke-width="2"/>
          <circle cx="104" cy="34" r="4" fill="#ef4444" stroke="#18181b" stroke-width="2"/>
        </svg>`,
      },
      {
        id: 'vec27-crf-loop-arrow',
        name: 'Editorial Hand-Drawn Loop Arrow',
        keywords: ['arrow', 'pointer', 'loop', 'doodle', 'callout', 'hand drawn', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <path d="M18 86 C34 86 58 66 54 44 C50 28 32 34 38 50 C46 68 78 66 96 36" fill="none" stroke="#18181b" stroke-width="5" stroke-linecap="round"/>
          <path d="M78 36 L98 34 L96 54" fill="none" stroke="#f97316" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`,
      },
      {
        id: 'vec27-crf-monstera-leaf',
        name: 'Botanical Ink Monstera Leaf',
        keywords: ['leaf', 'monstera', 'plant', 'botanical', 'organic', 'nature', 'eco', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <path d="M60 16 C32 22 20 50 28 74 C36 94 52 98 60 98 C68 98 84 94 92 74 C100 50 88 22 60 16 Z" fill="#22c55e" stroke="#18181b" stroke-width="3.2"/>
          <path d="M60 18 L60 108 M60 44 L36 38 M60 62 L32 62 M60 44 L84 38 M60 62 L88 62 M60 80 L40 82 M60 80 L80 82" stroke="#14532d" stroke-width="3" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'vec27-crf-hatched-heart',
        name: 'Hand-Drawn Pop Heart Sticker',
        keywords: ['heart', 'love', 'sticker', 'doodle', 'craft', 'valentine', 'cute', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <path d="M60 98 C30 78 16 58 18 40 C20 22 44 18 60 36 C76 18 100 22 102 40 C104 58 90 78 60 98 Z" fill="#fb7185" stroke="#18181b" stroke-width="3.8" stroke-linejoin="round"/>
          <path d="M34 38 C30 44 32 52 38 58" fill="none" stroke="#fff1f2" stroke-width="4" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'vec27-crf-scallop-seal',
        name: 'Artisan Scalloped Stamp Seal Frame',
        keywords: ['seal', 'stamp', 'badge', 'frame', 'label', 'bakery', 'craft', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <circle cx="60" cy="60" r="46" fill="#fef3c7" stroke="#18181b" stroke-width="3.5" stroke-dasharray="10 6"/>
          <circle cx="60" cy="60" r="36" fill="#f59e0b" stroke="#18181b" stroke-width="2.5"/>
          <circle cx="60" cy="60" r="28" fill="#fffbeb"/>
        </svg>`,
      },
    ],
  },

  // =========================================================================
  // 4. MODERN LIFESTYLE, TECH & CULTURE SPOTS (12 SVGs)
  // =========================================================================
  {
    id: 'vec27-lifestyle-startup-spots',
    title: 'Modern Lifestyle, Tech & Culture Spots',
    subtitle: '12 flat-editorial spot illustrations for landing pages, flyers, pitch decks & social',
    accentColor: '#3b82f6',
    badge: 'SPOTS SVG',
    items: [
      {
        id: 'vec27-spt-creator-desk',
        name: 'Cozy Creator Desk Setup Spot',
        keywords: ['desk', 'workspace', 'computer', 'remote', 'office', 'startup', 'vector', 'illustration'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <rect x="10" y="14" width="100" height="92" rx="20" fill="#eff6ff"/>
          <rect x="28" y="32" width="54" height="36" rx="5" fill="#1e293b" stroke="#0f172a" stroke-width="2.5"/>
          <rect x="33" y="37" width="44" height="24" rx="2" fill="#38bdf8"/>
          <rect x="50" y="68" width="10" height="12" fill="#64748b"/>
          <rect x="42" y="78" width="26" height="4" rx="2" fill="#334155"/>
          <rect x="86" y="64" width="14" height="18" rx="3" fill="#f97316"/>
          <path d="M93 64 Q88 52 93 46 Q98 52 93 64 Z" fill="#22c55e"/>
          <line x1="18" y1="84" x2="102" y2="84" stroke="#1e293b" stroke-width="4" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'vec27-spt-rocket-launch',
        name: 'Startup Rocket Launch Spot',
        keywords: ['rocket', 'launch', 'startup', 'growth', 'saas', 'tech', 'vector', 'illustration'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <circle cx="60" cy="60" r="52" fill="#1e1b4b"/>
          <path d="M60 18 C74 34 76 58 72 78 L48 78 C44 58 46 34 60 18 Z" fill="#f8fafc"/>
          <path d="M60 18 C67 26 71 34 72 40 L48 40 C49 34 53 26 60 18 Z" fill="#ef4444"/>
          <circle cx="60" cy="52" r="7" fill="#38bdf8" stroke="#1e293b" stroke-width="2.5"/>
          <path d="M48 64 L34 78 L48 78 Z M72 64 L86 78 L72 78 Z" fill="#f97316"/>
          <path d="M52 80 Q60 104 68 80 Z" fill="#facc15"/>
        </svg>`,
      },
      {
        id: 'vec27-spt-vinyl-turntable',
        name: 'Vinyl Turntable & Music Waves',
        keywords: ['vinyl', 'music', 'dj', 'record', 'audio', 'concert', 'vector', 'illustration'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <rect x="14" y="24" width="92" height="72" rx="14" fill="#18181b" stroke="#3f3f46" stroke-width="3"/>
          <circle cx="52" cy="60" r="28" fill="#27272a" stroke="#71717a" stroke-width="2"/>
          <circle cx="52" cy="60" r="19" fill="none" stroke="#52525b" stroke-width="1.5"/>
          <circle cx="52" cy="60" r="9" fill="#ef4444"/>
          <circle cx="52" cy="60" r="2.5" fill="#fafafa"/>
          <circle cx="92" cy="38" r="5" fill="#a1a1aa"/>
          <path d="M92 38 L86 68 L76 74" fill="none" stroke="#e4e4e7" stroke-width="3.5" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'vec27-spt-lagos-danfo-vec',
        name: 'Lagos Yellow Danfo Bus Vector',
        keywords: ['danfo', 'lagos', 'nigeria', 'bus', 'africa', 'culture', 'transport', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <circle cx="60" cy="60" r="52" fill="#fef9c3"/>
          <rect x="18" y="34" width="84" height="48" rx="10" fill="#facc15" stroke="#18181b" stroke-width="3.5"/>
          <rect x="26" y="42" width="22" height="16" rx="3" fill="#bae6fd" stroke="#18181b" stroke-width="2.5"/>
          <rect x="52" y="42" width="22" height="16" rx="3" fill="#bae6fd" stroke="#18181b" stroke-width="2.5"/>
          <rect x="78" y="42" width="18" height="16" rx="3" fill="#bae6fd" stroke="#18181b" stroke-width="2.5"/>
          <rect x="18" y="63" width="84" height="6" fill="#18181b"/>
          <circle cx="36" cy="84" r="9" fill="#18181b"/>
          <circle cx="36" cy="84" r="4" fill="#e2e8f0"/>
          <circle cx="84" cy="84" r="9" fill="#18181b"/>
          <circle cx="84" cy="84" r="4" fill="#e2e8f0"/>
        </svg>`,
      },
      {
        id: 'vec27-spt-street-sneaker',
        name: 'Editorial High-Top Sneaker Spot',
        keywords: ['sneaker', 'shoes', 'streetwear', 'fashion', 'drop', 'hype', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <circle cx="60" cy="60" r="52" fill="#f5f3ff"/>
          <path d="M22 76 L26 38 L46 38 L58 58 L96 64 C102 66 102 78 96 82 L22 82 Z" fill="#7c3aed" stroke="#18181b" stroke-width="3.2" stroke-linejoin="round"/>
          <rect x="20" y="78" width="80" height="10" rx="4" fill="#ffffff" stroke="#18181b" stroke-width="3"/>
          <path d="M46 46 L56 44 M50 54 L60 52 M36 66 L76 70" stroke="#fde047" stroke-width="3.5" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'vec27-spt-tropical-arch',
        name: 'Tropical Sunset & Palm Arch Scene',
        keywords: ['tropical', 'beach', 'palm', 'sunset', 'travel', 'vacation', 'summer', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <path d="M20 104 L20 56 C20 30 100 30 100 56 L100 104 Z" fill="#fed7aa"/>
          <circle cx="62" cy="54" r="18" fill="#f97316"/>
          <path d="M20 82 Q60 72 100 82 L100 104 L20 104 Z" fill="#0ea5e9"/>
          <path d="M36 96 Q44 68 50 48" fill="none" stroke="#78350f" stroke-width="5" stroke-linecap="round"/>
          <path d="M50 48 Q32 42 26 52 M50 48 Q40 32 52 28 M50 48 Q68 38 74 48" fill="none" stroke="#15803d" stroke-width="4.5" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'vec27-spt-shop-bag',
        name: 'Boutique Shopping Bag & Sparkles',
        keywords: ['shopping', 'ecommerce', 'sale', 'store', 'retail', 'bag', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <path d="M44 42 C44 24 76 24 76 42" fill="none" stroke="#18181b" stroke-width="4.5" stroke-linecap="round"/>
          <path d="M26 42 L94 42 L88 102 L32 102 Z" fill="#ec4899" stroke="#18181b" stroke-width="3.5" stroke-linejoin="round"/>
          <circle cx="48" cy="54" r="3" fill="#ffffff"/>
          <circle cx="72" cy="54" r="3" fill="#ffffff"/>
          <path d="M98 22 L101 29 L108 32 L101 35 L98 42 L95 35 L88 32 L95 29 Z" fill="#facc15"/>
        </svg>`,
      },
      {
        id: 'vec27-spt-growth-trophy',
        name: 'Ascending Chart & Gold Trophy Spot',
        keywords: ['growth', 'finance', 'trophy', 'success', 'revenue', 'business', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <rect x="12" y="14" width="96" height="92" rx="22" fill="#ecfdf5"/>
          <rect x="26" y="68" width="14" height="24" rx="3" fill="#34d399"/>
          <rect x="46" y="54" width="14" height="38" rx="3" fill="#10b981"/>
          <rect x="66" y="38" width="14" height="54" rx="3" fill="#059669"/>
          <path d="M24 58 L52 40 L76 26 L94 26" fill="none" stroke="#f59e0b" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M86 18 L96 26 L86 34" fill="none" stroke="#f59e0b" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`,
      },
      {
        id: 'vec27-spt-vintage-camera',
        name: 'Editorial Rangefinder Camera Spot',
        keywords: ['camera', 'photography', 'creator', 'travel', 'film', 'vintage', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <rect x="16" y="36" width="88" height="58" rx="12" fill="#1e293b" stroke="#0f172a" stroke-width="3.5"/>
          <rect x="16" y="36" width="88" height="16" rx="6" fill="#cbd5e1"/>
          <rect x="28" y="26" width="18" height="10" rx="3" fill="#f97316"/>
          <circle cx="62" cy="68" r="18" fill="#0f172a" stroke="#e2e8f0" stroke-width="4"/>
          <circle cx="62" cy="68" r="10" fill="#38bdf8"/>
          <circle cx="58" cy="64" r="3" fill="#ffffff"/>
        </svg>`,
      },
      {
        id: 'vec27-spt-bistro-croissant',
        name: 'Parisian Bakery Croissant & Cup',
        keywords: ['croissant', 'bakery', 'cafe', 'brunch', 'breakfast', 'food', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <circle cx="60" cy="60" r="52" fill="#fff7ed"/>
          <path d="M20 72 C24 44 52 32 60 32 C68 32 96 44 100 72 C90 80 78 76 74 68 C66 76 54 76 46 68 C42 76 30 80 20 72 Z" fill="#f59e0b" stroke="#78350f" stroke-width="3.5" stroke-linejoin="round"/>
          <path d="M44 38 L46 68 M76 38 L74 68 M60 32 L60 72" stroke="#b45309" stroke-width="3" stroke-linecap="round"/>
        </svg>`,
      },
      {
        id: 'vec27-spt-travel-globe',
        name: 'World Globe & Paper Plane Travel',
        keywords: ['globe', 'travel', 'flight', 'world', 'international', 'airline', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <circle cx="56" cy="64" r="36" fill="#38bdf8" stroke="#0f172a" stroke-width="3.5"/>
          <path d="M36 48 Q52 44 58 58 Q48 70 34 68 Z M66 44 Q80 50 82 64 Q70 72 64 60 Z" fill="#22c55e"/>
          <path d="M20 44 Q60 12 96 28" fill="none" stroke="#f97316" stroke-width="3" stroke-dasharray="6 5" stroke-linecap="round"/>
          <path d="M84 16 L108 26 L90 36 L92 26 Z" fill="#ffffff" stroke="#0f172a" stroke-width="2.5" stroke-linejoin="round"/>
        </svg>`,
      },
      {
        id: 'vec27-spt-podcast-emblem',
        name: 'Podcast Soundwaves & Mic Emblem',
        keywords: ['podcast', 'audio', 'radio', 'mic', 'sound', 'creator', 'show', 'vector'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
          <circle cx="60" cy="60" r="52" fill="#0f172a"/>
          <rect x="48" y="28" width="24" height="40" rx="12" fill="#f43f5e"/>
          <path d="M38 56 C38 74 82 74 82 56" fill="none" stroke="#f8fafc" stroke-width="4.5" stroke-linecap="round"/>
          <line x1="60" y1="74" x2="60" y2="90" stroke="#f8fafc" stroke-width="4.5" stroke-linecap="round"/>
          <line x1="46" y1="90" x2="74" y2="90" stroke="#f8fafc" stroke-width="4.5" stroke-linecap="round"/>
          <path d="M24 48 V64 M30 42 V70 M90 42 V70 M96 48 V64" stroke="#38bdf8" stroke-width="3.5" stroke-linecap="round"/>
        </svg>`,
      },
    ],
  },
];
