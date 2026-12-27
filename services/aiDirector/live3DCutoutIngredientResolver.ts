/**
 * Live Supabase 3D Cutout Ingredient Resolver (Item 23)
 * Wires the AI Director directly to all 1,307+ live Supabase 3D cutouts (Church, Club/DJ,
 * Lagos/Abuja landmarks, Food, Tech, Sports, Streetwear, Fintech) plus the lazy-loaded
 * local NB3 catalog as its primary visual ingredient library.
 */

import type { DesignBlueprint } from '../aiDesignDirector';
import { fetchCloudStudioPacks, searchCloudStudioAssets, type Studio3DAssetHit } from '../cloudAssetsService';
import { loadNb3StudioPacks } from '../nb3PackCatalogLoader';
import { log } from '../../utils/log';

export interface Live3DCutoutIngredient extends Studio3DAssetHit {
  score: number;
  matchedTokens: number;
  vertical: string;
}

interface VerticalProfile {
  id: string;
  pattern: RegExp;
  seedTerms: string[];
  preferredPackIds: string[];
}

const VERTICAL_PROFILES: VerticalProfile[] = [
  {
    id: 'church-gospel',
    pattern:
      /\b(church|gospel|sunday\s*service|vigil|shiloh|revival|pastor|minister|praise|worship|harvest|crossover|bible|anointing|miracle|fellowship|crusade)\b/i,
    seedTerms: ['church', 'bible', 'dove', 'pastor frame', 'gold mic', 'trumpet', 'pulpit'],
    preferredPackIds: ['nb3-nigeria-church-gospel-2027'],
  },
  {
    id: 'club-nightlife',
    pattern:
      /\b(club|dj|party|rave|detty\s*december|nightlife|lounge|vip|bottle\s*service|champagne|afrobeats|concert|afterparty|turn\s*up|friday\s*night|rooftop)\b/i,
    seedTerms: ['club', 'disco ball', 'dj', 'champagne', 'vip', 'neon ring', 'stage mic'],
    preferredPackIds: ['nb3-club-party-dj-2027', 'nb3-afrobeats-nightlife-2027'],
  },
  {
    id: 'lagos-abuja-landmarks',
    pattern:
      /\b(lagos|abuja|nigeria|naija|eko|lekki|ikoyi|vi\b|victoria\s*island|danfo|keke|aso\s*rock|zuma\s*rock|national\s*theatre|third\s*mainland|balogun|landmark)\b/i,
    seedTerms: ['lagos', 'abuja', 'danfo', 'lekki bridge', 'landmark', 'talking drum', 'eyo'],
    preferredPackIds: ['nb3-lagos-eko-culture-2027', 'nb3-nigeria-landmarks-2027', 'nb3-african-contemporary-2027'],
  },
  {
    id: 'food-qsr',
    pattern:
      /\b(food|menu|burger|pizza|jollof|suya|pepper\s*soup|puff\s*puff|restaurant|cafe|qsr|kitchen|grill|shawarma|chicken|coffee|brunch|catering|buka|meal|dish)\b/i,
    seedTerms: ['burger', 'jollof', 'pizza', 'suya', 'pepper soup', 'coffee', 'puff puff'],
    preferredPackIds: ['nb3-food-cafe-2027', 'nb3-nigeria-brands-qsr-2027'],
  },
  {
    id: 'luxury-beauty',
    pattern:
      /\b(perfume|fragrance|cologne|eau\s*de|scent|oud|cosmetic|skincare|serum|lotion|lipstick|beauty|atelier|maison|luxury\s*bottle|watch|timepiece|jewelry|candle)\b/i,
    seedTerms: ['perfume', 'bottle', 'fragrance', 'serum', 'cosmetic', 'luxury', 'watch', 'gold'],
    preferredPackIds: [
      'nb3-beauty-skincare-2027',
      'nb3-fashion-luxury-2027',
      'nb3-luxury-editorial-2027',
      'nb3-streetwear-archive-2027',
    ],
  },
  {
    id: 'tech-ai',
    pattern:
      /\b(tech|ai|robot|robotics|software|saas|startup|chip|gpu|drone|spatial|cyber|hackathon|developer|app\s*launch|web3|crypto|fintech|banking|card|transfer|settlement|currency|currencies|fx)\b/i,
    seedTerms: ['fintech', 'payment card', 'credit card', 'wallet', 'globe', 'mobile pay', 'robot', 'chip', 'phone'],
    preferredPackIds: [
      'nb3-fintech-banking-2026',
      'nb3-ai-robotics-2027',
      'nb3-crypto-web3-2026',
      'nb3-creator-gaming-2027',
    ],
  },
  {
    id: 'sports-fitness',
    pattern:
      /\b(sport|sports|football|soccer|basketball|nba|nfl|boxing|ufc|fight\s*night|gym|fitness|workout|marathon|trophy|championship|matchday|tournament|jersey)\b/i,
    seedTerms: ['basketball', 'football', 'trophy', 'boxing', 'dumbbell', 'sneaker', 'jersey'],
    preferredPackIds: [
      'nb3-basketball-hoops-2027',
      'nb3-gridiron-football-2027',
      'nb3-football-fightnight-2027',
      'nb3-fitness-sports-2027',
    ],
  },
  {
    id: 'streetwear-fashion',
    pattern:
      /\b(streetwear|hoodie|sneaker|fashion|drop|merch|lookbook|popup|pop-up|y2k|chrome|jacket|luxury|watch|perfume|chain|hip.?hop|rap)\b/i,
    seedTerms: ['hoodie', 'sneaker', 'jacket', 'chrome', 'cuban chain', 'boombox', 'crown'],
    preferredPackIds: [
      'nb3-streetwear-archive-2027',
      'nb3-streetwear-prints-2027',
      'nb3-y2k-chrome-3d-2027',
      'nb3-hiphop-culture-2027',
    ],
  },
  {
    id: 'real-estate',
    pattern:
      /\b(real\s*estate|property|duplex|villa|house|apartment|shortlet|land|estate|plot|office\s*space|tower|to\s*let|for\s*sale|solar|realtor)\b/i,
    seedTerms: ['villa', 'keys', 'tower', 'chair', 'solar', 'house'],
    preferredPackIds: ['nb3-realestate-green-2027'],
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
  /\b(portrait|person|people|model|man\b|woman\b|lady|girl|boy|athlete|runner|dancer|singer|celebrity|family|couple|crowd|face|headshot|selfie|pastor\s+photo|dj\s+photo)\b/i;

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

function scoreCutoutCandidate(
  hit: Studio3DAssetHit,
  tokens: string[],
  rawQueryLower: string,
  vertical: VerticalProfile | null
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

  if (hit.source === 'cloud-nb3') {
    // Slight tie-break bonus for live Supabase 1,307+ studio_assets cutouts
    score += 6;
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
 * Resolves ranked live 3D transparent cutouts from BOTH:
 * 1) All 1,307+ live Supabase `studio_assets` cutouts via `/api/assets?q=...` + cloud packs
 * 2) The 800+ lazy-loaded local NB3 JSON catalog (`loadNb3StudioPacks`)
 */
export async function resolveLive3DCutoutIngredients(
  query: string,
  options: { limit?: number; excludeIds?: Set<string> } = {}
): Promise<Live3DCutoutIngredient[]> {
  const limit = options.limit ?? 12;
  const excludeIds = options.excludeIds;
  const cleanQuery = (query || '').trim();
  if (!cleanQuery) {
    return [];
  }

  const vertical = detectDesignVertical(cleanQuery);
  const rawTokens = extractTokens(cleanQuery);
  const expandedTokens = vertical
    ? Array.from(new Set([...rawTokens, ...extractTokens(vertical.seedTerms.join(' '))]))
    : rawTokens;
  const searchQueryForCloud = rawTokens.slice(0, 4).join(' ') || vertical?.seedTerms[0] || cleanQuery;

  const candidateMap = new Map<string, Studio3DAssetHit>();

  // 1. Live Supabase 1,307+ studio_assets query + cached cloud packs
  try {
    const [cloudSearchHits, cloudPacks] = await Promise.all([
      searchCloudStudioAssets(searchQueryForCloud, 80).catch(() => []),
      fetchCloudStudioPacks().catch(() => []),
    ]);

    for (const hit of cloudSearchHits) {
      if (hit.src && !candidateMap.has(hit.id)) {
        candidateMap.set(hit.id, hit);
      }
    }

    for (const pack of cloudPacks) {
      for (const item of pack.items) {
        if (!item.src || candidateMap.has(item.id)) {
          continue;
        }
        candidateMap.set(item.id, {
          id: item.id,
          name: item.name,
          src: item.src,
          thumbSrc: item.thumbSrc || item.src,
          packId: pack.id,
          packTitle: pack.title,
          keywords: item.keywords || [],
          source: 'cloud-nb3',
        });
      }
    }
  } catch (err) {
    log.warn('[live3DCutoutIngredientResolver] Cloud catalog fetch skipped', err);
  }

  // 2. Lazy-loaded local NB3 Studio 3D JSON catalog (49 packs, 800+ WebPs)
  try {
    const localPacks = await loadNb3StudioPacks();
    for (const pack of localPacks) {
      for (const item of pack.items) {
        if (!item.src || candidateMap.has(item.id)) {
          continue;
        }
        candidateMap.set(item.id, {
          id: item.id,
          name: item.name,
          src: item.src,
          thumbSrc: item.thumbSrc || item.src,
          packId: pack.id,
          packTitle: pack.title,
          keywords: item.keywords || [],
          source: 'local-nb3',
        });
      }
    }
  } catch (err) {
    log.warn('[live3DCutoutIngredientResolver] Local NB3 catalog load failed', err);
  }

  const lowerQuery = cleanQuery.toLowerCase();
  const scored: Live3DCutoutIngredient[] = [];

  for (const hit of candidateMap.values()) {
    if (excludeIds?.has(hit.id)) {
      continue;
    }
    const { score, matchedTokens } = scoreCutoutCandidate(hit, expandedTokens, lowerQuery, vertical);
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
 * Grounds AI Director blueprint image slots directly with crisp live Supabase + NB3 3D cutouts
 * so generated flyers use studio 3D cutouts as primary visual ingredients instead of generic shapes.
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
    if (!combined) {
      return false;
    }
    if (HUMAN_PORTRAIT_SUBJECT_RE.test(combined) || HUMAN_PORTRAIT_SUBJECT_RE.test(intent)) {
      return false;
    }
    return true;
  });

  if (eligibleSlots.length === 0) {
    return preHydrated;
  }

  for (const layer of eligibleSlots) {
    const combinedQuery = `${layer.name || ''} ${String(layer.properties?.prompt || '')} ${intent}`.trim();
    const candidates = await resolveLive3DCutoutIngredients(combinedQuery, {
      limit: 10,
      excludeIds: usedAssetIds,
    });
    const best = candidates.find((c) => c.score >= 22 && c.matchedTokens >= 1);
    if (best) {
      usedAssetIds.add(best.id);
      preHydrated.set(layer.id, best.src);
      log.info('[live3DCutoutIngredientResolver] Grounded AI Director slot with live 3D cutout', {
        layerId: layer.id,
        assetId: best.id,
        source: best.source,
        vertical: best.vertical,
        score: best.score,
      });
    }
  }

  return preHydrated;
}

/**
 * Last-resort live Supabase/NB3 3D cutout fallback when external image generation fails
 * (e.g. Fal quota/403). Avoids leaving an empty beige placeholder box on the artboard.
 */
export async function fallbackMatchLive3DCutout(
  layerName: string,
  layerPrompt: string,
  intent = '',
  excludeIds?: Set<string>
): Promise<Live3DCutoutIngredient | null> {
  const combined = `${layerName || ''} ${layerPrompt || ''} ${intent || ''}`.trim();
  if (!combined || HUMAN_PORTRAIT_SUBJECT_RE.test(`${layerName} ${layerPrompt}`)) {
    return null;
  }
  const candidates = await resolveLive3DCutoutIngredients(combined, {
    limit: 6,
    excludeIds,
  });
  return candidates.find((c) => c.score >= 14 && c.matchedTokens >= 1) || null;
}
