import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { fuzzyMatch, getDamerauLevenshteinDistance, phoneticKey, stemWord } from '../../utils/search';
import {
  buildCatalogVocabulary,
  buildElementSearchPlan,
  scoreElementCandidate,
  smartElementMatches,
} from '../../utils/elementSearchEngine';
import { STUDIO_VECTOR_SYSTEMS_2027_PACKS } from '../../constants/studioVectorSystems2027';
import { FRAME_LIBRARY } from '../../constants/frameLibrary';

const ROOT = process.cwd();
const NB3_CATALOG_PATH = path.resolve(ROOT, 'public/data/nb3-studio-packs.json');

interface CatalogPack {
  id: string;
  title: string;
  subtitle?: string;
  items: Array<{ id: string; name: string; keywords?: string[] }>;
}

function loadRealNb3Packs(): CatalogPack[] {
  const raw = JSON.parse(fs.readFileSync(NB3_CATALOG_PATH, 'utf8'));
  return raw.packs || [];
}

function searchRealCatalog(query: string, packs: CatalogPack[], vocab: Set<string>) {
  const plan = buildElementSearchPlan(query, vocab);
  const scored: Array<{ id: string; name: string; packTitle: string; score: number }> = [];
  for (const pack of packs) {
    for (const item of pack.items) {
      const score = scoreElementCandidate(
        {
          name: item.name,
          keywords: item.keywords || [],
          packTitle: pack.title,
          packSubtitle: pack.subtitle,
        },
        plan
      );
      if (score > 0) {
        scored.push({ id: item.id, name: item.name, packTitle: pack.title, score });
      }
    }
  }
  scored.sort((a, b) => b.score - a.score);
  return { plan, hits: scored };
}

describe('Elements Smart Search — Typo Tolerance, Phonetics & Semantic Relations', () => {
  const packs = loadRealNb3Packs();
  const vocab = buildCatalogVocabulary(packs);

  it('handles Damerau-Levenshtein transpositions, irregular plurals, and phonetic misspellings', () => {
    expect(getDamerauLevenshteinDistance('chari', 'chair')).toBe(1);
    expect(getDamerauLevenshteinDistance('lino', 'lion')).toBe(1);
    expect(stemWord('wolves')).toBe('wolf');
    expect(stemWord('baddies')).toBe('baddie');
    expect(stemWord('fishes')).toBe('fish');
    expect(phoneticKey('elefant')).toBe(phoneticKey('elephant'));
    expect(phoneticKey('holografic')).toBe(phoneticKey('holographic'));
    expect(fuzzyMatch('chari', 'Cream Boucle Togo Lounge Chair')).toBe(true);
    expect(fuzzyMatch('elefant', 'African Bull Elephant')).toBe(true);
    expect(fuzzyMatch('wolves', 'Gray Timber Wolf')).toBe(true);
  });

  it('auto-corrects misspelled queries against the real 71-pack Studio catalog and ranks exact targets first', () => {
    const cases: Array<{ typo: string; expectedCorrectedContains: string; expectedHitPattern: RegExp }> = [
      { typo: 'elefant', expectedCorrectedContains: 'elephant', expectedHitPattern: /elephant/i },
      { typo: 'chari', expectedCorrectedContains: 'chair', expectedHitPattern: /chair/i },
      { typo: 'holografic', expectedCorrectedContains: 'holographic', expectedHitPattern: /holographic/i },
      { typo: 'baddis', expectedCorrectedContains: 'baddie', expectedHitPattern: /baddie/i },
      { typo: 'sniker', expectedCorrectedContains: 'sneaker', expectedHitPattern: /sneaker/i },
      { typo: 'tigr', expectedCorrectedContains: 'tiger', expectedHitPattern: /tiger/i },
      { typo: 'girafe', expectedCorrectedContains: 'giraffe', expectedHitPattern: /giraffe/i },
      { typo: 'koffee', expectedCorrectedContains: 'coffee', expectedHitPattern: /coffee|espresso|kettle|matcha/i },
    ];

    for (const tc of cases) {
      const { plan, hits } = searchRealCatalog(tc.typo, packs, vocab);
      expect(plan.correctedQuery, `Expected typo "${tc.typo}" to correct`).toContain(tc.expectedCorrectedContains);
      expect(hits.length, `Expected hits for typo "${tc.typo}"`).toBeGreaterThan(0);
      expect(
        hits.slice(0, 5).some((h) => tc.expectedHitPattern.test(h.name)),
        `Expected top 5 hits for "${tc.typo}" to match ${tc.expectedHitPattern}, got: ${hits
          .slice(0, 5)
          .map((h) => h.name)
          .join(', ')}`
      ).toBe(true);
    }
  });

  it('understands conceptual and multi-word semantic relations across all major design niches', () => {
    // Living room -> sofas, chairs, lamps, tables, mirrors
    const livingRoom = searchRealCatalog('living room', packs, vocab);
    expect(livingRoom.hits.length).toBeGreaterThanOrEqual(15);
    expect(livingRoom.hits.slice(0, 20).some((h) => /sofa|chair|lamp|table|mirror/i.test(h.name))).toBe(true);
    expect(livingRoom.plan.relatedChips.length).toBeGreaterThan(0);

    // Jungle / Safari -> lions, tigers, elephants, gorillas, leopards
    const jungle = searchRealCatalog('jungle', packs, vocab);
    expect(jungle.hits.length).toBeGreaterThanOrEqual(15);
    expect(
      jungle.hits.slice(0, 20).some((h) => /lion|tiger|panther|jaguar|elephant|gorilla|leopard/i.test(h.name))
    ).toBe(true);

    // Girl -> Gen-Z Fashion & Editorial Baddies
    const girl = searchRealCatalog('girl', packs, vocab);
    expect(girl.hits.some((h) => /baddie/i.test(h.name))).toBe(true);

    // Guy / Menswear -> Gen-Z Fashion & Streetwear Boys
    const guy = searchRealCatalog('guy', packs, vocab);
    expect(guy.hits.some((h) => /\bboy\b/i.test(h.name))).toBe(true);

    // Pet -> editorial dogs & cats
    const pet = searchRealCatalog('pet', packs, vocab);
    expect(pet.hits.some((h) => /doberman|husky|bulldog|persian|sphynx/i.test(h.name))).toBe(true);

    // Rave / Club -> disco, boombox, headphones, whistle
    const rave = searchRealCatalog('rave', packs, vocab);
    expect(rave.hits.some((h) => /disco|boombox|whistle|headphones|smiley/i.test(h.name))).toBe(true);
  });

  it('ranks direct exact hits above indirect semantic relation hits', () => {
    const { hits } = searchRealCatalog('lion', packs, vocab);
    expect(hits.length).toBeGreaterThan(3);
    expect(hits[0].name.toLowerCase()).toContain('lion');
  });

  it('matches shapes and frames via smartElementMatches for related concepts', () => {
    const plan = buildElementSearchPlan('chat');
    expect(smartElementMatches({ name: 'Speech Bubble', keywords: ['speech-bubble', 'bubble'] }, plan)).toBe(true);
  });

  it('validates all 60 new non-NB3 scalable SVG studio vector assets and 8 new photo-masking frames', () => {
    expect(STUDIO_VECTOR_SYSTEMS_2027_PACKS).toHaveLength(5);
    const totalAssets = STUDIO_VECTOR_SYSTEMS_2027_PACKS.reduce((sum, p) => sum + p.items.length, 0);
    expect(totalAssets).toBe(60);

    const seenIds = new Set<string>();
    for (const pack of STUDIO_VECTOR_SYSTEMS_2027_PACKS) {
      expect(pack.items.length).toBe(12);
      for (const item of pack.items) {
        expect(seenIds.has(item.id), `Duplicate vector asset ID: ${item.id}`).toBe(false);
        seenIds.add(item.id);
        expect(item.svgData.trim().startsWith('<svg')).toBe(true);
        expect(item.svgData.trim().endsWith('</svg>')).toBe(true);
        expect(item.src).toBeUndefined();
      }
    }

    // Verify typo + relation discoverability for new non-NB3 packs
    const vecVocab = buildCatalogVocabulary(STUDIO_VECTOR_SYSTEMS_2027_PACKS);
    const wallpaperHits = searchRealCatalog('wallpaper', STUDIO_VECTOR_SYSTEMS_2027_PACKS, vecVocab);
    expect(wallpaperHits.hits.length).toBeGreaterThanOrEqual(12);
    expect(wallpaperHits.hits[0].packTitle).toContain('Mesh Aura');

    const ankaraHits = searchRealCatalog('ankara', STUDIO_VECTOR_SYSTEMS_2027_PACKS, vecVocab);
    expect(ankaraHits.hits.some((h) => h.id === 'tx-ankara-adire-weave')).toBe(true);

    const saasHits = searchRealCatalog('before after', STUDIO_VECTOR_SYSTEMS_2027_PACKS, vecVocab);
    expect(saasHits.hits.some((h) => h.id === 'ui-before-after-divider')).toBe(true);

    // Verify 8 new 2027 editorial photo-masking frames exist in FRAME_LIBRARY
    const expectedFrames = [
      'frame-wavy-ultrafragola',
      'frame-postage-stamp-27',
      'frame-y2k-sparkle-4pt',
      'frame-squircle-app',
      'frame-cathedral-arch',
      'frame-pond-organic',
      'frame-keyhole-portal',
      'frame-capsule-pill',
    ];
    for (const fid of expectedFrames) {
      expect(
        FRAME_LIBRARY.some((f) => f.id === fid),
        `Missing frame ${fid}`
      ).toBe(true);
    }
  });

  it('validates all 50 Handmade & Analog Craft cutouts exist on disk and are searchable via semantic & typo queries', () => {
    const analogPack = packs.find((p) => p.id === 'nb3-handmade-analog-2027');
    expect(analogPack).toBeDefined();
    expect(analogPack!.items).toHaveLength(50);

    const publicDir = path.resolve(process.cwd(), 'public');
    for (const item of analogPack!.items) {
      expect(item.src).toBeDefined();
      const diskPath = path.join(publicDir, item.src!.replace(/^\//, ''));
      expect(fs.existsSync(diskPath), `Missing analog cutout on disk: ${item.src}`).toBe(true);
    }

    const scrapbookHits = searchRealCatalog('scrapbook', packs, vocab);
    expect(scrapbookHits.hits.length).toBeGreaterThanOrEqual(20);
    expect(scrapbookHits.hits.some((h) => h.id.startsWith('nb3-27-analog-'))).toBe(true);

    const typoPolaroid = searchRealCatalog('polroid', packs, vocab);
    expect(typoPolaroid.hits.some((h) => /polaroid/i.test(h.name))).toBe(true);
  });
});
