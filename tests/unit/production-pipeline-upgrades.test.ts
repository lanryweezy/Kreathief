import { describe, it, expect } from 'vitest';
import { getFalModelCreditCost, requiresPaidPlanForModel } from '../../config/creditCosts';
import { getEndpointCreditCost, getFalCreditCost } from '../../api/_credits';
import { buildFrontierVideoPayload } from '../../services/falVideoService';
import {
  buildConsistencySheetPrompt,
  normalizeElementTag,
  resolveAtElementMentions,
  type LockedElementRecord,
} from '../../services/elementConsistencyService';
import { scorePixelDriftFromBuffers } from '../../services/framePatchService';
import {
  buildNonDestructiveEditPatch,
  buildResetToOriginalPatch,
  resolveBaseImageForEdit,
} from '../../services/nonDestructiveEditGuard';
import {
  buildFiveHookBatchPack,
  buildYoutubeAbThumbnailPack,
  clampThumbnailWords,
  multiplyHeroToOmnichannelCampaign,
} from '../../services/omnichannelMultiplier';
import { buildContinueEpisodePrompt, runPreDeliveryQcGate } from '../../services/seriesStyleLockAndQc';
import type { Artboard, Layer } from '../../types';

const mockHero: Artboard = {
  id: 'ab_hero',
  name: 'Summer Launch',
  x: 0,
  y: 0,
  width: 1080,
  height: 1350,
  backgroundColor: '#09090B',
  layers: [
    {
      id: 'txt_1',
      name: 'Headline',
      type: 'text',
      text: 'Design Smarter Every Single Day With Precision Tools',
      x: 80,
      y: 200,
      width: 920,
      height: 180,
      fontSize: 72,
      fontWeight: '800',
      color: '#FFFFFF',
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
    } as any,
  ],
};

describe('Production Pipeline Upgrades (8-Item Suite)', () => {
  it('1-2. meters 480p Draft -> 1080p Final + Happy Wan / Magi 2 identically on client and server', () => {
    expect(getFalModelCreditCost('fal-ai/happy-wan/image-to-video', '480p')).toBe(8);
    expect(getFalModelCreditCost('fal-ai/happy-wan/image-to-video', '720p')).toBe(16);
    expect(getFalModelCreditCost('fal-ai/happy-wan/image-to-video', '1080p')).toBe(32);
    expect(getFalModelCreditCost('fal-ai/magi-2/image-to-video', '1080p')).toBe(18);
    expect(getEndpointCreditCost('fal-ai/happy-wan/image-to-video', '480p')).toBe(8);
    expect(getFalCreditCost('fal-ai/happy-wan/image-to-video', 1, '720p')).toBe(16);
    expect(getFalModelCreditCost('fal-ai/kling-video/v3/pro/image-to-video', '480p')).toBe(26);
    expect(getFalModelCreditCost('fal-ai/kling-video/v3/pro/image-to-video', '1080p')).toBe(65);
    expect(requiresPaidPlanForModel('fal-ai/happy-wan/image-to-video', '480p')).toBe(false);
    expect(requiresPaidPlanForModel('fal-ai/kling-video/v3/pro/image-to-video', '1080p')).toBe(true);

    const payload = buildFrontierVideoPayload({
      model: 'fal-ai/happy-wan/image-to-video',
      prompt: 'Slow cinematic dolly push-in',
      imageUrl: 'https://example.com/frame.jpg',
      resolution: '480p',
      duration: '5',
    });
    expect(payload.resolution).toBe('480p');
  });

  it('3. builds 3-panel face-erased character sheets and resolves @element mentions', () => {
    expect(normalizeElementTag('@Amara Lead!')).toBe('amara_lead');
    const charPrompt = buildConsistencySheetPrompt('character', 'Amara', 'black blazer');
    expect(charPrompt).toContain('3-panel');
    expect(charPrompt).toContain('neutral mid-gray');
    expect(charPrompt).toContain('face cleanly erased');

    const locked: LockedElementRecord[] = [
      {
        id: 'el_1',
        tag: 'amara',
        label: 'Amara',
        kind: 'character',
        referenceUrls: ['https://example.com/amara.png'],
        sheetPrompt: charPrompt,
        createdAt: 1,
        updatedAt: 1,
      },
    ];
    const resolved = resolveAtElementMentions('Scene with @amara entering @missing_cafe', locked);
    expect(resolved.matchedElements).toHaveLength(1);
    expect(resolved.missingTags).toEqual(['missing_cafe']);
  });

  it('4. scores pixel drift accurately against <0.1% background lock target', () => {
    const identicalA = new Uint8ClampedArray(4000).fill(120);
    const identicalB = new Uint8ClampedArray(4000).fill(120);
    const clean = scorePixelDriftFromBuffers(identicalA, identicalB);
    expect(clean.driftPercent).toBe(0);
    expect(clean.passesStrictLock).toBe(true);

    const driftedB = new Uint8ClampedArray(identicalA);
    driftedB[0] = 255;
    driftedB[1] = 0;
    driftedB[2] = 0;
    const drifted = scorePixelDriftFromBuffers(identicalA, driftedB, 18, 0.1);
    expect(drifted.changedPixels).toBe(1);
    expect(drifted.passesStrictLock).toBe(true);
  });

  it('5. branches non-destructively from clean original base image URL', () => {
    const baseLayer = { id: 'img_1', type: 'image', src: 'https://example.com/original.png' } as unknown as Layer;
    const patch1 = buildNonDestructiveEditPatch(baseLayer, 'https://example.com/edit1.png', 'Relight');
    const editedLayer = { ...baseLayer, ...patch1 } as Layer;
    const resolved = resolveBaseImageForEdit(editedLayer, true);
    expect(resolved.sourceUrl).toBe('https://example.com/original.png');
    expect(resolved.isBranchingFromOriginal).toBe(true);
    expect(resolved.editGeneration).toBe(1);

    const reset = buildResetToOriginalPatch(editedLayer);
    expect(reset?.src).toBe('https://example.com/original.png');
  });

  it('7. emits 3 YouTube A/B thumbnails (4-5 words max) and 5 ad hook openers', () => {
    expect(clampThumbnailWords('One Two Three Four Five Six Seven', 5)).toBe('One Two Three Four Five');
    const ytPack = buildYoutubeAbThumbnailPack(mockHero);
    expect(ytPack).toHaveLength(3);
    expect(ytPack.every((b) => b.width === 1280 && b.height === 720)).toBe(true);

    const hooks = buildFiveHookBatchPack(mockHero);
    expect(hooks).toHaveLength(5);
    expect(hooks.every((b) => b.width === 1080 && b.height === 1920)).toBe(true);

    const full = multiplyHeroToOmnichannelCampaign(mockHero, null, null, {
      includeAbThumbnails: true,
      includeFiveHooks: true,
    });
    expect(full.artboards).toHaveLength(14);
  });

  it('8. builds Continue Episode prompts and flags typos + risky claims in Pre-Delivery QC', () => {
    const ep = buildContinueEpisodePrompt(
      {
        id: 's1',
        seriesName: 'Lagos Noir',
        castTags: ['amara', 'detective_tunde'],
        hexMoodPalette: ['#070709', '#E8C58E'],
        lightingPreset: 'Tungsten Rim',
        typographyPairing: { display: 'Inter', body: 'Inter' },
        aspectRatio: '9:16',
        episodeCount: 2,
        updatedAt: 1,
      },
      'Amara discovers the blueprint.'
    );
    expect(ep.nextEpisodeNumber).toBe(3);
    expect(ep.prompt).toContain('@amara');
    expect(ep.prompt).toContain('#E8C58E');

    const badBoard: Artboard = {
      ...mockHero,
      layers: [
        {
          id: 't_bad',
          name: 'Claim',
          type: 'text',
          text: '100% guaranteed to recieve the the best deal',
          x: 40,
          y: 40,
          width: 400,
          height: 80,
        } as any,
      ],
    };
    const qc = runPreDeliveryQcGate(badBoard);
    expect(qc.passed).toBe(false);
    expect(qc.blockers.length).toBeGreaterThanOrEqual(1);
    expect(qc.warnings.length).toBeGreaterThanOrEqual(2);
  });
});
