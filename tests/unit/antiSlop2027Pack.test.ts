import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { ANTI_SLOP_2027_TEMPLATES } from '../../data/antiSlop2027Templates';
import { STARTER_TEMPLATES } from '../../data/templates';
import { promptArchetypeStrategies } from '../../services/promptArchetypes';
import { retrieveCalRagExemplars } from '../../services/aiDirector/calRagExemplarRetriever';
import { selectRotatedExemplars } from '../../services/aiDirector/rotatedExemplarLibrary';
import {
  applyHumanizeAnalogPass,
  hasHumanizeSnapshot,
  resetHumanizeAnalogPass,
} from '../../utils/humanizeAnalogEngine';
import type { Layer } from '../../types';

describe('Anti-Slop 2027 Upgrade Pack (AI Prompt Library + Humanize Engine + 14 Templates)', () => {
  it('registers all 7 new 2027 Anti-Slop prompt archetypes in promptArchetypes.ts', () => {
    const expectedIds = [
      'analog_craft_2027',
      'friendly_mascot_2027',
      'process_blueprint_2027',
      'real_texture_2027',
      'surreal_editorial_2027',
      'custom_type_zine_2027',
      'anti_slop_riso_2027',
    ];
    for (const id of expectedIds) {
      const strat = promptArchetypeStrategies.get(id);
      expect(strat, `Missing 2027 prompt archetype: ${id}`).toBeDefined();
      expect(strat!.guidance.length).toBeGreaterThan(40);
      expect(strat!.localSuffix).toContain('no text');
    }
  });

  it('retrieves 2027 Anti-Slop CAL-RAG and rotated exemplars for analog, mascot, process, and riso briefs', () => {
    const analogMatches = retrieveCalRagExemplars(
      'handmade analog polaroid masking tape lookbook',
      { width: 1080, height: 1350 },
      2
    );
    expect(analogMatches[0].exemplar.id).toBe('calrag-2027-analog-craft-polaroid');

    const mascotMatches = retrieveCalRagExemplars(
      'friendly brand mascot vinyl toy saas launch',
      { width: 1080, height: 1080 },
      2
    );
    expect(mascotMatches[0].exemplar.id).toBe('calrag-2027-friendly-mascot-ad');

    const risoMatches = retrieveCalRagExemplars(
      'risograph anti-slop imperfect zine club poster',
      { width: 1080, height: 1080 },
      2
    );
    expect(risoMatches[0].exemplar.id).toBe('calrag-2027-imperfect-riso-anti-slop');

    const rotated = selectRotatedExemplars('handmade tactile craft coffee batch analog poster', 2);
    expect(rotated.some((e) => e.id === 'analog_craft_collage_2027')).toBe(true);
  });

  it('registers exactly 14 distinct Anti-Slop 2027 templates (2 per trend) with 100% verified on-disk WebP cutouts', () => {
    expect(ANTI_SLOP_2027_TEMPLATES).toHaveLength(14);

    const ids = new Set(ANTI_SLOP_2027_TEMPLATES.map((t) => t.id));
    expect(ids.size).toBe(14);

    const mountedIds = new Set(STARTER_TEMPLATES.map((t) => t.id));
    const publicDir = path.resolve(process.cwd(), 'public');
    let verifiedCutouts = 0;

    for (const tmpl of ANTI_SLOP_2027_TEMPLATES) {
      expect(mountedIds.has(tmpl.id)).toBe(true);
      expect(tmpl.category).toBe('Anti-Slop 2027');
      const layers: Layer[] = tmpl.state.artboards?.[0]?.layers || tmpl.state.layers || [];
      for (const l of layers) {
        if (l.type === 'image' && typeof (l as any).src === 'string' && (l as any).src.startsWith('/images/')) {
          const diskPath = path.join(publicDir, (l as any).src.replace(/^\//, ''));
          expect(fs.existsSync(diskPath), `Missing image for ${tmpl.id}: ${(l as any).src}`).toBe(true);
          verifiedCutouts += 1;
        }
      }
    }

    expect(verifiedCutouts).toBeGreaterThanOrEqual(40);
  });

  it('applies micro-jitter, riso ink misregistration, and paper grain reversibly via Humanize engine', () => {
    const sample = ANTI_SLOP_2027_TEMPLATES[2]; // Shiba Coder SaaS
    const origLayers: Layer[] = sample.state.artboards?.[0]?.layers || [];
    const origTitle = origLayers.find((l) => l.id === 'as3_title') as any;
    const origMascot = origLayers.find((l) => l.id === 'as3_mascot') as any;

    const fullPass = applyHumanizeAnalogPass(origLayers, 1080, 1080, {
      preset: 'full-anti-slop',
      intensity: 'balanced',
      seed: 2027,
    });

    expect(fullPass.affectedLayerCount).toBeGreaterThanOrEqual(3);
    expect(fullPass.textureOverlay?.id).toBe('humanize-paperGrain');
    expect(fullPass.canvasFiltersPatch?.contrast).toBeGreaterThan(100);
    expect(hasHumanizeSnapshot(fullPass.layers)).toBe(true);

    const nextTitle = fullPass.layers.find((l) => l.id === 'as3_title') as any;
    const nextMascot = fullPass.layers.find((l) => l.id === 'as3_mascot') as any;
    expect(nextTitle.shadow?.enabled).toBe(true);
    expect(nextTitle.shadow?.blur).toBe(0);
    expect(nextMascot.rotation).not.toBe(origMascot.rotation);

    // Cleanly reset back to exact original coordinates, rotation & shadow
    const reset = resetHumanizeAnalogPass(fullPass.layers);
    expect(hasHumanizeSnapshot(reset.layers)).toBe(false);
    const restoredTitle = reset.layers.find((l) => l.id === 'as3_title') as any;
    const restoredMascot = reset.layers.find((l) => l.id === 'as3_mascot') as any;
    expect(restoredTitle.x).toBe(origTitle.x);
    expect(restoredTitle.rotation).toBe(origTitle.rotation || 0);
    expect(restoredTitle.shadow).toBeUndefined();
    expect(restoredMascot.rotation).toBe(origMascot.rotation);
  });
});
