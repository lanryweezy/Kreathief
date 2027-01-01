/**
 * Live Supabase, NVIDIA SimReady & Anti-Slop Human Cutout Ingredient Resolver (Pillar 3, Item 21)
 *
 * Zero-cost AI Asset Grounding (`falCalls = 0`):
 * Wires the AI Director directly to FOUR transparent cutout & 3D asset sources:
 *  1) All live Supabase `studio_assets` cutouts via `/api/assets` + cached cloud packs
 *  2) Lazy-loaded local NB3 Studio 3D JSON catalog (49 packs, 800+ WebPs)
 *  3) Curated NVIDIA SimReady 3D Props catalog (500 CC-BY-4.0 objects / 1,500 multi-angle cutouts)
 *  4) 3,000 Multiracial Anti-Slop Human Cutouts index (25 commercial domains across 4 tracks)
 */

import type { DesignBlueprint } from '../aiDesignDirector';
import { fetchCloudStudioPacks, searchCloudStudioAssets, type Studio3DAssetHit } from '../cloudAssetsService';
import { loadNb3StudioPacks } from '../nb3PackCatalogLoader';
import {
  getPublicStudioAssetUrl,
  loadHumanCutoutsIndex,
  loadSimReady3DCatalog,
  resolveSimReadyPreviewUrl,
  SIMREADY_LICENSE_INFO,
} from '../simready3dCatalogService';
import { log } from '../../utils/log';

export interface Live3DCutoutIngredient extends Studio3DAssetHit {
  score: number;
  matchedTokens: number;
  vertical: string;
  isLiveCdn?: boolean;
  isHumanCutout?: boolean;
}

interface VerticalProfile {
  id: string;
  pattern: RegExp;
  seedTerms: string[];
  preferredPackIds: string[];
}

const VERTICAL_PROFILES: VerticalProfile[] = [
  {
    id: 'marine-fish-seafood',
    pattern:
      /\b(fish|fishes|seafood|aquarium|reef|coral|shark|manta\s*ray|stingray|clownfish|tang|angelfish|lionfish|seahorse|seadragon|koi|betta|goldfish|arowana|tuna|marlin|sailfish|swordfish|mahi|barracuda|snapper|grouper|salmon|trout|bass|pike|tilapia|catfish|sturgeon|anglerfish|oarfish|ocean|marine|sushi|fishing|pescatarian|pepper\s*soup)\b/i,
    seedTerms: ['fish', 'koi', 'shark', 'clownfish', 'salmon', 'snapper', 'tilapia', 'catfish', 'reef', 'ocean'],
    preferredPackIds: ['nb3-fish-reef-tropical-2027', 'nb3-fish-ocean-predators-freshwater-2027'],
  },
  {
    id: 'birds-wildlife-nature',
    pattern:
      /\b(bird|birds|eagle|falcon|hawk|owl|dove|raven|crow|crane|heron|swan|flamingo|penguin|puffin|pelican|albatross|ostrich|duck|macaw|parrot|toucan|cockatoo|peacock|hummingbird|kingfisher|quetzal|roller|ibis|cardinal|blue\s*jay|robin|swallow|goldfinch|woodpecker|hoopoe|shoebill|kiwi|pheasant|magpie|wildlife|ornithology|safari|nature|tropical|rainforest|botanical|wings|feather|feathers|avian)\b/i,
    seedTerms: ['bird', 'eagle', 'owl', 'dove', 'macaw', 'flamingo', 'peacock', 'hummingbird', 'swan', 'wildlife'],
    preferredPackIds: [
      'nb3-birds-raptors-wildlife-2027',
      'nb3-birds-tropical-songbirds-2027',
      'nb3-natural-botanical-props-2027',
    ],
  },
  {
    id: 'brand-mascots-3d',
    pattern:
      /\b(mascot|character|cute|chibi|blind\s*box|vinyl\s*toy|avatar|buddy|cartoon|animal|corgi|shiba|fox|panda|lion|dragon|robot|owl|bear|cat|dog|bunny|penguin|unicorn|gaming|esports|rpg|knight|samurai|ninja|pirate|viking)\b/i,
    seedTerms: ['mascot', '3d', 'character', 'robot', 'lion', 'fox', 'panda', 'corgi', 'shiba'],
    preferredPackIds: [
      'nb3-mascots-tech-startup-2027',
      'nb3-mascots-street-afro-2027',
      'nb3-mascots-food-cafe-2027',
      'nb3-mascots-business-pro-2027',
      'nb3-mascots-fantasy-gaming-2027',
      'nb3-mascots-african-global-2027',
      'nb3-mascots-holidays-celebration-2027',
      'nb3-mascots-objects-lifestyle-2027',
      'nb3-mascots-sports-fitness-2027',
      'nb3-mascots-music-creator-2027',
      'nb3-mascots-science-space-2027',
      'nb3-mascots-commerce-pets-2027',
    ],
  },
  {
    id: 'church-gospel',
    pattern:
      /\b(church|gospel|sunday\s*service|vigil|shiloh|revival|pastor|minister|praise|worship|harvest|crossover|bible|anointing|miracle|fellowship|crusade)\b/i,
    seedTerms: ['church', 'bible', 'dove', 'pastor', 'gold mic', 'trumpet', 'pulpit', 'worship'],
    preferredPackIds: [
      'nb3-nigeria-church-gospel-2027',
      'nb3-birds-raptors-wildlife-2027',
      'nb3-hum27-church-faith-speakers',
      'nb3-mascots-holidays-celebration-2027',
    ],
  },
  {
    id: 'club-nightlife',
    pattern:
      /\b(club|dj|party|rave|detty\s*december|nightlife|lounge|vip|bottle\s*service|champagne|afrobeats|concert|afterparty|turn\s*up|friday\s*night|rooftop|music|band|festival|jazz|rock|guitar|piano|violin|drums|singer|album|podcast|vinyl)\b/i,
    seedTerms: ['club', 'disco ball', 'dj', 'champagne', 'vip', 'neon ring', 'stage mic', 'music', 'afrobeats'],
    preferredPackIds: [
      'nb3-mascots-music-creator-2027',
      'nb3-club-party-dj-2027',
      'nb3-afrobeats-nightlife-2027',
      'nb3-hum27-music-dj-nightlife',
    ],
  },
  {
    id: 'lagos-abuja-landmarks',
    pattern:
      /\b(lagos|abuja|nigeria|naija|eko|lekki|ikoyi|vi\b|victoria\s*island|danfo|keke|agbada|gele|owambe|kente|ankara|aso\s*rock|zuma\s*rock|national\s*theatre|third\s*mainland|balogun|landmark)\b/i,
    seedTerms: ['lagos', 'abuja', 'danfo', 'agbada', 'gele', 'lekki bridge', 'landmark', 'talking drum', 'eyo'],
    preferredPackIds: [
      'nb3-mascots-african-global-2027',
      'nb3-mascots-street-afro-2027',
      'nb3-lagos-eko-culture-2027',
      'nb3-nigeria-landmarks-2027',
      'nb3-african-contemporary-2027',
    ],
  },
  {
    id: 'medical-healthcare',
    pattern:
      /\b(medical|hospital|clinic|doctor|nurse|health|healthcare|pharmacy|dental|xray|x-ray|lab|laboratory|diagnostic|stethoscope|surgeon|patient|clinical|vaccine|ppe|science|chemistry|biology|physics|astronomy|space|nasa|mars|education|edtech|school|university|graduation|vet|stem)\b/i,
    seedTerms: ['medical', 'hospital', 'doctor', 'xray', 'lab', 'equipment', 'science', 'astronaut', 'clinic'],
    preferredPackIds: ['nb3-mascots-science-space-2027', 'simready-medical-lab', 'nb3-hum27-healthcare-medical'],
  },
  {
    id: 'automotive-industrial',
    pattern:
      /\b(automotive|mechanic|garage|car\s*part|engine|tire|wheel|brake|suspension|exhaust|workshop|power\s*tool|drill|wrench|hammer|hardware|paint\s*can|diy|contractor|carpenter)\b/i,
    seedTerms: ['engine', 'wheel', 'tire', 'brake', 'wrench', 'drill', 'tool', 'paint', 'mechanic'],
    preferredPackIds: [
      'simready-automotive-garage',
      'simready-tools-hardware',
      'nb3-hum27-automotive-mechanics-logistics',
    ],
  },
  {
    id: 'logistics-warehouse',
    pattern:
      /\b(warehouse|logistics|shipping|delivery|cargo|pallet|crate|cardboard\s*box|package|parcel|courier|freight|supply\s*chain|fulfillment|forklift|storage|inventory)\b/i,
    seedTerms: ['box', 'pallet', 'crate', 'warehouse', 'package', 'container', 'shipping', 'rack', 'courier'],
    preferredPackIds: ['nb3-mascots-commerce-pets-2027', 'simready-warehouse-logistics', 'simready-packaging-retail'],
  },
  {
    id: 'food-qsr',
    pattern:
      /\b(food|menu|burger|pizza|jollof|suya|pepper\s*soup|puff\s*puff|restaurant|cafe|qsr|kitchen|grill|shawarma|chicken|coffee|espresso|kettle|brunch|catering|buka|meal|dish|chef|bakery|sushi|taco|donut|gelato|ice\s*cream|avocado|pastry|barista)\b/i,
    seedTerms: ['burger', 'jollof', 'pizza', 'coffee', 'kettle', 'mug', 'kitchen', 'chef', 'plate', 'bakery'],
    preferredPackIds: [
      'nb3-mascots-food-cafe-2027',
      'nb3-mascots-commerce-pets-2027',
      'nb3-mascots-african-global-2027',
      'nb3-food-cafe-2027',
      'nb3-fish-ocean-predators-freshwater-2027',
      'nb3-nigeria-brands-qsr-2027',
      'simready-cafe-food',
      'nb3-hum27-food-chefs-hospitality',
    ],
  },
  {
    id: 'luxury-beauty',
    pattern:
      /\b(perfume|fragrance|cologne|eau\s*de|scent|oud|cosmetic|skincare|serum|lotion|lipstick|beauty|atelier|maison|luxury\s*bottle|watch|timepiece|jewelry|candle|makeup|salon)\b/i,
    seedTerms: ['perfume', 'bottle', 'fragrance', 'serum', 'cosmetic', 'luxury', 'watch', 'skincare'],
    preferredPackIds: [
      'nb3-beauty-skincare-2027',
      'nb3-fashion-luxury-2027',
      'nb3-luxury-editorial-2027',
      'nb3-streetwear-archive-2027',
      'nb3-hum27-beauty-skincare',
    ],
  },
  {
    id: 'tech-ai',
    pattern:
      /\b(tech|ai|robot|robotics|software|saas|startup|chip|gpu|drone|spatial|cyber|hackathon|developer|app\s*launch|web3|crypto|fintech|banking|card|transfer|settlement|currency|currencies|fx|laptop|monitor|desk|office)\b/i,
    seedTerms: ['fintech', 'payment card', 'laptop', 'monitor', 'desk', 'robot', 'chip', 'phone', 'founder'],
    preferredPackIds: [
      'nb3-mascots-tech-startup-2027',
      'nb3-mascots-science-space-2027',
      'nb3-mascots-objects-lifestyle-2027',
      'nb3-fintech-banking-2026',
      'nb3-ai-robotics-2027',
      'nb3-crypto-web3-2026',
      'nb3-creator-gaming-2027',
      'simready-desk-tech',
      'nb3-hum27-founders-corporate',
    ],
  },
  {
    id: 'sports-fitness',
    pattern:
      /\b(sport|sports|football|soccer|basketball|nba|nfl|boxing|ufc|mma|fight\s*night|gym|fitness|workout|marathon|trophy|championship|matchday|tournament|jersey|athlete|runner|tennis|yoga|pilates|cycling|swimming|golf|baseball|karate|f1|racing|snowboard|volleyball|rugby|cricket|archery|coach|referee)\b/i,
    seedTerms: ['basketball', 'football', 'trophy', 'boxing', 'dumbbell', 'sneaker', 'athlete', 'fitness', 'mascot'],
    preferredPackIds: [
      'nb3-mascots-sports-fitness-2027',
      'nb3-basketball-hoops-2027',
      'nb3-gridiron-football-2027',
      'nb3-football-fightnight-2027',
      'nb3-fitness-sports-2027',
      'nb3-hum27-fitness-athletes',
    ],
  },
  {
    id: 'streetwear-fashion',
    pattern:
      /\b(streetwear|hoodie|sneaker|fashion|drop|merch|lookbook|popup|pop-up|y2k|chrome|jacket|luxury|watch|perfume|chain|hip.?hop|rap)\b/i,
    seedTerms: ['hoodie', 'sneaker', 'jacket', 'chrome', 'cuban chain', 'boombox', 'crown', 'streetwear'],
    preferredPackIds: [
      'nb3-streetwear-archive-2027',
      'nb3-streetwear-prints-2027',
      'nb3-y2k-chrome-3d-2027',
      'nb3-hiphop-culture-2027',
      'nb3-hum27-fashion-streetwear',
    ],
  },
  {
    id: 'real-estate',
    pattern:
      /\b(real\s*estate|property|duplex|villa|house|apartment|shortlet|land|estate|plot|office\s*space|tower|to\s*let|for\s*sale|solar|realtor|furniture|interior|decor|chair|sofa|lamp|hotel|travel|tourism|florist|lawyer|accountant|tax)\b/i,
    seedTerms: ['villa', 'keys', 'tower', 'chair', 'lamp', 'furniture', 'decor', 'house', 'realtor', 'hotel', 'travel'],
    preferredPackIds: [
      'nb3-mascots-commerce-pets-2027',
      'nb3-realestate-green-2027',
      'simready-interior-decor',
      'nb3-hum27-realestate-property',
    ],
  },
  {
    id: 'human-creators-portraits',
    pattern:
      /\b(youtube|thumbnail|creator|reaction|shocked|pointing|founder|ceo|executive|shopper|ecommerce|podcast|influencer|speaker|student|graduate|wedding|bride|groom|portrait|person|people|model|vlog|vlogger|streamer|film|photographer|painter)\b/i,
    seedTerms: ['creator', 'reaction', 'founder', 'shopper', 'speaker', 'portrait', 'editorial', 'vlogger'],
    preferredPackIds: [
      'nb3-mascots-music-creator-2027',
      'nb3-hum27-creators-reactions',
      'nb3-hum27-founders-corporate',
      'nb3-hum27-ecommerce-shoppers',
      'nb3-hum27-lifestyle-family-archviz',
      'nb3-hum27-weddings-cultural-events',
    ],
  },
];

const STOPWORDS = new Set([
  'the',
  'and',
  'with',
  'for',
  'from',
  'into',
  'this',
  'that',
  'design',
  'poster',
  'flyer',
  'banner',
  'card',
  'image',
  'hero',
  'cutout',
  'prop',
  'object',
  'studio',
  'modern',
  'isolated',
  'transparent',
  'background',
  '3d',
  'nb3',
  'create',
  'make',
  'build',
]);

const HUMAN_PORTRAIT_SUBJECT_RE =
  /\b(portrait|person|people|model|man\b|woman\b|lady|girl|boy|athlete|runner|dancer|singer|celebrity|family|couple|crowd|face|headshot|selfie|pastor\s+photo|dj\s+photo|creator|founder|ceo|doctor|nurse|chef|shopper|bride|groom|student)\b/i;

export function detectDesignVertical(query: string): VerticalProfile | null {
  for (const profile of VERTICAL_PROFILES) {
    if (profile.pattern.test(query)) {
      return profile;
    }
  }
  return null;
}

function extractTokens(text: string): string[] {
  return Array.from(
    new Set(
      text
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, ' ')
        .split(/\s+/)
        .filter((t) => t.length >= 3 && !STOPWORDS.has(t))
    )
  );
}

function isHumanPackOrId(packId: string, id: string): boolean {
  const p = (packId || '').toLowerCase();
  const i = (id || '').toLowerCase();
  return p.startsWith('nb3-hum27-') || i.startsWith('nb3-hum27-');
}

function scoreCutoutCandidate(
  hit: Studio3DAssetHit & { isLiveCdn?: boolean; isHumanCutout?: boolean },
  tokens: string[],
  rawQueryLower: string,
  vertical: VerticalProfile | null,
  wantsHuman: boolean
): { score: number; matchedTokens: number } {
  const lowerName = hit.name.toLowerCase();
  const lowerPack = (hit.packTitle || '').toLowerCase();
  const lowerPackId = (hit.packId || '').toLowerCase();
  const lowerKws = (hit.keywords || []).map((k) => k.toLowerCase());

  let score = 0;
  let matchedTokens = 0;

  if (rawQueryLower && lowerName === rawQueryLower) {
    score += 100;
  } else if (rawQueryLower && lowerName.includes(rawQueryLower)) {
    score += 55;
  }

  if (vertical && vertical.preferredPackIds.some((pid) => lowerPackId === pid || lowerPackId.includes(pid))) {
    score += 34;
    matchedTokens += 1;
  }

  if (hit.isLiveCdn || hit.source === 'cloud-nb3') {
    score += 8;
  }
  if (wantsHuman && hit.isHumanCutout) {
    score += 24;
  } else if (!wantsHuman && hit.isHumanCutout) {
    // Prevent human cutouts from hijacking pure product/prop queries
    score -= 22;
  }

  for (const token of tokens) {
    let hitToken = false;
    if (lowerName.includes(token)) {
      score += 26;
      hitToken = true;
    }
    if (lowerKws.some((k) => k === token)) {
      score += 22;
      hitToken = true;
    } else if (lowerKws.some((k) => k.includes(token))) {
      score += 12;
      hitToken = true;
    }
    if (lowerPack.includes(token) || lowerPackId.includes(token)) {
      score += 10;
      hitToken = true;
    }
    if (hitToken) {
      matchedTokens += 1;
    }
  }

  return { score, matchedTokens };
}

/**
 * Resolves ranked live 3D & Human transparent cutouts from ALL FOUR catalogs ($0 Fal calls):
 *  1) Live Supabase `studio_assets` cutouts via `/api/assets?q=...` + cloud packs
 *  2) Lazy-loaded local NB3 Studio 3D JSON catalog (49 packs, 800+ WebPs)
 *  3) Curated NVIDIA SimReady 3D Props catalog (500 CC-BY-4.0 objects / 1,500 multi-angle cutouts)
 *  4) 3,000 Multiracial Anti-Slop Human Cutouts index (25 domains across African/Diaspora, Asian/MENA, Americas/Euro & Matte 3D)
 */
export async function resolveLive3DCutoutIngredients(
  query: string,
  options: {
    limit?: number;
    excludeIds?: Set<string>;
    /** When true, also returns indexed catalog entries whose Colab WebP upload may still be pending */
    includePendingCatalog?: boolean;
    /** Restrict matches to human cutouts only (for human portrait blueprint slots) */
    humanOnly?: boolean;
  } = {}
): Promise<Live3DCutoutIngredient[]> {
  const limit = options.limit ?? 12;
  const excludeIds = options.excludeIds;
  const includePendingCatalog = Boolean(options.includePendingCatalog);
  const humanOnly = Boolean(options.humanOnly);
  const cleanQuery = (query || '').trim();
  if (!cleanQuery) {
    return [];
  }

  const vertical = detectDesignVertical(cleanQuery);
  const wantsHuman = humanOnly || HUMAN_PORTRAIT_SUBJECT_RE.test(cleanQuery);
  const rawTokens = extractTokens(cleanQuery);
  const expandedTokens = vertical
    ? Array.from(new Set([...rawTokens, ...extractTokens(vertical.seedTerms.join(' '))]))
    : rawTokens;
  const searchQueryForCloud = rawTokens.slice(0, 4).join(' ') || vertical?.seedTerms[0] || cleanQuery;

  const candidateMap = new Map<string, Studio3DAssetHit & { isLiveCdn?: boolean; isHumanCutout?: boolean }>();
  const liveCloudUrlsById = new Map<string, { full: string; thumb: string }>();

  // 1. Live Supabase studio_assets query + cached cloud packs (includes any uploaded SimReady & Human cutouts)
  try {
    const [cloudSearchHits, cloudPacks] = await Promise.all([
      searchCloudStudioAssets(searchQueryForCloud, 80).catch(() => []),
      fetchCloudStudioPacks().catch(() => []),
    ]);

    for (const hit of cloudSearchHits) {
      if (hit.src && !candidateMap.has(hit.id)) {
        const isHuman = isHumanPackOrId(hit.packId, hit.id);
        candidateMap.set(hit.id, {
          ...hit,
          source: isHuman ? 'human-cutouts' : hit.packId.startsWith('simready-') ? 'simready-3d' : 'cloud-nb3',
          license: hit.packId.startsWith('simready-') ? SIMREADY_LICENSE_INFO.id : undefined,
          isLiveCdn: true,
          isHumanCutout: isHuman,
        });
        liveCloudUrlsById.set(hit.id, { full: hit.src, thumb: hit.thumbSrc || hit.src });
      }
    }

    for (const pack of cloudPacks) {
      for (const item of pack.items) {
        if (!item.src) {
          continue;
        }
        liveCloudUrlsById.set(item.id, { full: item.src, thumb: item.thumbSrc || item.src });
        if (candidateMap.has(item.id)) {
          continue;
        }
        const isHuman = isHumanPackOrId(pack.id, item.id);
        candidateMap.set(item.id, {
          id: item.id,
          name: item.name,
          src: item.src,
          thumbSrc: item.thumbSrc || item.src,
          packId: pack.id,
          packTitle: pack.title,
          keywords: item.keywords || [],
          source: isHuman ? 'human-cutouts' : pack.id.startsWith('simready-') ? 'simready-3d' : 'cloud-nb3',
          license: pack.id.startsWith('simready-') ? SIMREADY_LICENSE_INFO.id : undefined,
          isLiveCdn: true,
          isHumanCutout: isHuman,
        });
      }
    }
  } catch (err) {
    log.warn('[live3DCutoutIngredientResolver] Cloud catalog fetch skipped', err);
  }

  // 2. Lazy-loaded local NB3 Studio 3D JSON catalog (49 packs, 800+ WebPs)
  if (!humanOnly) {
    try {
      const localPacks = await loadNb3StudioPacks();
      for (const pack of localPacks) {
        for (const item of pack.items) {
          if (!item.src || candidateMap.has(item.id)) {
            continue;
          }
          const isHuman = isHumanPackOrId(pack.id, item.id);
          candidateMap.set(item.id, {
            id: item.id,
            name: item.name,
            src: item.src,
            thumbSrc: item.thumbSrc || item.src,
            packId: pack.id,
            packTitle: pack.title,
            keywords: item.keywords || [],
            source: 'local-nb3',
            isLiveCdn: true,
            isHumanCutout: isHuman,
          });
        }
      }
    } catch (err) {
      log.warn('[live3DCutoutIngredientResolver] Local NB3 catalog load failed', err);
    }

    // 3. Curated NVIDIA SimReady 3D Props catalog (500 commercial CC-BY-4.0 objects -> live CDN WebP or HF preview)
    try {
      const simReady = await loadSimReady3DCatalog();
      if (simReady?.objects) {
        for (const obj of simReady.objects) {
          const heroAngle = obj.angles[0];
          const assetId = heroAngle?.assetId || obj.id;
          if (candidateMap.has(assetId)) {
            continue;
          }
          const preview = resolveSimReadyPreviewUrl(obj, heroAngle?.angleId || 'hero_3q', liveCloudUrlsById);
          if (!preview.fullUrl) {
            continue;
          }
          candidateMap.set(assetId, {
            id: assetId,
            name: obj.name,
            src: preview.fullUrl,
            thumbSrc: preview.thumbUrl,
            packId: obj.packId,
            packTitle: obj.packTitle,
            keywords: obj.keywords,
            source: 'simready-3d',
            license: obj.license || SIMREADY_LICENSE_INFO.id,
            isLiveCdn: true, // Guaranteed HTTP 200 (either Supabase CDN cutout or official NVIDIA HF preview)
            isHumanCutout: false,
          });
        }
      }
    } catch (err) {
      log.warn('[live3DCutoutIngredientResolver] SimReady catalog load failed', err);
    }
  }

  // 4. 3,000 Multiracial Anti-Slop Human Cutouts runtime index
  if (wantsHuman || includePendingCatalog) {
    try {
      const humanIdx = await loadHumanCutoutsIndex();
      if (humanIdx?.items) {
        for (const item of humanIdx.items) {
          if (candidateMap.has(item.id)) {
            continue;
          }
          const liveHit = liveCloudUrlsById.get(item.id);
          const resolvedUrl = liveHit?.full || (includePendingCatalog ? getPublicStudioAssetUrl(item.fullKey) : '');
          if (!resolvedUrl) {
            continue;
          }
          candidateMap.set(item.id, {
            id: item.id,
            name: item.name,
            src: resolvedUrl,
            thumbSrc: liveHit?.thumb || getPublicStudioAssetUrl(item.thumbKey) || resolvedUrl,
            packId: item.packId,
            packTitle: item.packTitle,
            keywords: [...item.keywords, item.track, item.regionGroup, item.framing],
            source: 'human-cutouts',
            license: humanIdx.license,
            isLiveCdn: Boolean(liveHit?.full),
            isHumanCutout: true,
          });
        }
      }
    } catch (err) {
      log.warn('[live3DCutoutIngredientResolver] Human cutouts index load failed', err);
    }
  }

  const lowerQuery = cleanQuery.toLowerCase();
  const scored: Live3DCutoutIngredient[] = [];

  for (const hit of candidateMap.values()) {
    if (excludeIds?.has(hit.id)) {
      continue;
    }
    if (humanOnly && !hit.isHumanCutout) {
      continue;
    }
    const { score, matchedTokens } = scoreCutoutCandidate(hit, expandedTokens, lowerQuery, vertical, wantsHuman);
    if (score > 0) {
      scored.push({
        ...hit,
        score,
        matchedTokens,
        vertical: vertical?.id || 'general',
      });
    }
  }

  scored.sort((a, b) => b.score - a.score || b.matchedTokens - a.matchedTokens);
  return scored.slice(0, limit);
}

/**
 * Grounds AI Director blueprint image slots directly with live Supabase, NB3, NVIDIA SimReady,
 * and live Anti-Slop Human Cutouts (`falCalls = 0`).
 */
export async function groundBlueprintWithLiveSupabase3DCutouts(
  blueprint: DesignBlueprint,
  intent: string,
  usedAssetIds: Set<string>
): Promise<Map<string, string>> {
  const preHydrated = new Map<string, string>();
  if (!blueprint || !Array.isArray(blueprint.layers)) {
    return preHydrated;
  }

  const eligibleSlots = blueprint.layers.filter((layer) => {
    const isImageSlot =
      layer.type === 'generated-image' || ((layer.type as string) === 'image' && !layer.properties?.imageUrl);
    if (!isImageSlot) {
      return false;
    }
    if (layer.role === 'background') {
      return false;
    }
    const combined = `${layer.name || ''} ${String(layer.properties?.prompt || '')}`.trim();
    return Boolean(combined);
  });

  if (eligibleSlots.length === 0) {
    return preHydrated;
  }

  for (const layer of eligibleSlots) {
    const slotText = `${layer.name || ''} ${String(layer.properties?.prompt || '')}`.trim();
    const isHumanSlot = HUMAN_PORTRAIT_SUBJECT_RE.test(slotText) || HUMAN_PORTRAIT_SUBJECT_RE.test(intent);
    const combinedQuery = `${slotText} ${intent}`.trim();

    const candidates = await resolveLive3DCutoutIngredients(combinedQuery, {
      limit: 10,
      excludeIds: usedAssetIds,
      humanOnly: isHumanSlot,
    });

    const minScore = isHumanSlot ? 28 : 22;
    const best = candidates.find((c) => c.score >= minScore && c.matchedTokens >= 1 && c.isLiveCdn !== false);
    if (best) {
      usedAssetIds.add(best.id);
      preHydrated.set(layer.id, best.src);
      log.info('[live3DCutoutIngredientResolver] Grounded AI Director slot with zero-cost cutout', {
        layerId: layer.id,
        assetId: best.id,
        source: best.source,
        vertical: best.vertical,
        score: best.score,
        isHumanCutout: Boolean(best.isHumanCutout),
      });
    }
  }

  return preHydrated;
}

/**
 * Last-resort live Supabase / NB3 / SimReady / Human cutout fallback when external image generation fails
 * (e.g. Fal quota/403). Avoids leaving an empty placeholder box on the artboard.
 */
export async function fallbackMatchLive3DCutout(
  layerName: string,
  layerPrompt: string,
  intent = '',
  excludeIds?: Set<string>
): Promise<Live3DCutoutIngredient | null> {
  const slotText = `${layerName || ''} ${layerPrompt || ''}`.trim();
  const combined = `${slotText} ${intent || ''}`.trim();
  if (!combined) {
    return null;
  }
  const isHumanSlot = HUMAN_PORTRAIT_SUBJECT_RE.test(slotText);
  const candidates = await resolveLive3DCutoutIngredients(combined, {
    limit: 6,
    excludeIds,
    humanOnly: isHumanSlot,
  });
  return candidates.find((c) => c.score >= 14 && c.matchedTokens >= 1 && c.isLiveCdn !== false) || null;
}
