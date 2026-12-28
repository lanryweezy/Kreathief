import { describe, it, expect, vi, afterEach } from 'vitest';
import { scrubImagePromptSlop, enhancePromptWithArchetype } from '../../services/geminiService';
import { composeGenerationPrompt, scrubPromptBuzzwords } from '../../services/imageGenService';
import { criticAgentReview, researchAgentStrategy } from '../../services/aiService';
import {
  runCopywriterSubagent,
  runCriticPanelSubagent,
  runLayoutArchitectSubagent,
} from '../../services/aiDirector/specialistSubagents';
import { FALLBACK_ARCHETYPES } from '../../services/ai/fallbackArchetypes';
import { buildVoiceoverScriptFromArtboard } from '../../services/falAudioService';
import { evaluateCreativeQualityIndex } from '../../services/designEvaluationIndices';
import { runPostGenerationDesignCritic } from '../../services/aiDirector/postGenerationCritic';
import { collectAgentDesignViolations } from '../../services/aiDirector/agentDesignLint';
import { applyCriticPatch } from '../../services/visualCriticService';
import { planSemanticDesign } from '../../services/aiSemanticPlanner';
import { extractCampaignCopy } from '../../services/campaignGeneratorService';
import { runBestOfNExploration } from '../../services/aiDirector/bestOfNDirector';
import { getHexContrastRatio } from '../../lib/utils';
import type { Artboard } from '../../types';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('AI prompt enhancer & image generation prompt architecture', () => {
  it('scrubs legacy buzzword spam and deduplicates no-text / no-watermark clauses', () => {
    const raw =
      'Espresso cup on marble, 8k resolution, masterpiece, octane render, trending on artstation, no text, no watermark, no text, no watermarks';
    const clean = scrubImagePromptSlop(raw);
    expect(clean.toLowerCase()).not.toContain('8k');
    expect(clean.toLowerCase()).not.toContain('masterpiece');
    expect(clean.toLowerCase()).not.toContain('octane render');
    expect(clean.toLowerCase()).not.toContain('artstation');
    expect(clean).toContain('Espresso cup on marble');
    expect((clean.match(/no text/gi) || []).length).toBe(1);
    expect((clean.match(/no watermark/gi) || []).length).toBe(1);

    expect(scrubPromptBuzzwords('Sneaker studio shot, ultra detailed, award-winning')).toBe('Sneaker studio shot');
  });

  it('enhancePromptWithArchetype strips slop even in local fallback', async () => {
    const out = await enhancePromptWithArchetype('Matte ceramic bottle, 8k, masterpiece, no text', 'product');
    expect(out.toLowerCase()).not.toContain('8k');
    expect(out.toLowerCase()).not.toContain('masterpiece');
    expect(out.toLowerCase()).toContain('studio product photography');
    expect((out.match(/no text/gi) || []).length).toBe(1);
  });

  it('composeGenerationPrompt avoids double periods and adds orientation-aware safe-space framing', () => {
    const portrait = composeGenerationPrompt({
      prompt: 'Matte black sneaker on concrete, 8k resolution.',
      campaignGoal: 'Launch campaign.',
      canvasSize: { width: 1080, height: 1350 },
      negativePrompt: 'clutter.',
      assetMode: true,
    });
    expect(portrait).not.toContain('..');
    expect(portrait.toLowerCase()).not.toContain('8k resolution');
    expect(portrait).toContain('upper or lower third');

    const landscape = composeGenerationPrompt({
      prompt: 'Minimal titanium laptop on warm stone',
      canvasSize: { width: 1920, height: 1080 },
      assetMode: true,
    });
    expect(landscape).toContain('left or right column');
  });
});

describe('Strategy Agent & Critic Agent hardening', () => {
  it('researchAgentStrategy fallback uses style atlas fonts and includes anti-slop bans', async () => {
    const strategy = await researchAgentStrategy('Minimalist Swiss fintech summit poster');
    expect(strategy.creativeDirections).toHaveLength(3);
    expect(strategy.creativeDirections[0].headlineFont).not.toBe('Kreathief023');
    expect(strategy.antiCliches.join(' ').toLowerCase()).toContain('neon glow orbs');
    expect(strategy.avoidanceRules.join(' ').toLowerCase()).toContain('buzzword copy');
  });

  it('criticAgentReview ignores invalid patches and preserves locked layers', async () => {
    const fakeResponse = JSON.stringify([
      {
        id: 'v1',
        criticFeedback: ['Tightened headline position'],
        layers: [
          {
            id: 'locked_1',
            type: 'image',
            x: 999,
            y: 999,
            width: -50,
            height: 0,
            color: 'not-a-color',
          },
          {
            id: 't1',
            type: 'shape',
            x: 80.4,
            y: 120.2,
            width: -10,
            height: 100,
            fontSize: 6,
            color: '#F5F5F2',
            text: 'LIVE TONIGHT',
          },
        ],
      },
    ]);
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ text: fakeResponse }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    const inputVariants: any[] = [
      {
        id: 'v1',
        themeIdea: 'Editorial',
        layers: [
          {
            id: 'locked_1',
            type: 'text',
            text: 'KEEP',
            x: 50,
            y: 50,
            width: 200,
            height: 60,
            locked: true,
            fontSize: 32,
          },
          {
            id: 't1',
            type: 'text',
            text: 'OLD',
            x: 60,
            y: 100,
            width: 400,
            height: 80,
            fontSize: 48,
            color: '#111111',
          },
        ],
      },
    ];
    const [out] = await criticAgentReview(inputVariants);
    const lockedLayer = out.layers.find((l: any) => l.id === 'locked_1');
    const textLayer = out.layers.find((l: any) => l.id === 't1');

    expect(lockedLayer.x).toBe(50);
    expect(lockedLayer.width).toBe(200);
    expect(textLayer.type).toBe('text');
    expect(textLayer.x).toBe(80);
    expect(textLayer.width).toBe(400);
    expect(textLayer.fontSize).toBe(48);
    expect(textLayer.color).toBe('#F5F5F2');
  });
});

describe('Specialist Subagents (Copywriter, Layout Architect, Critic Panel)', () => {
  it('produces distinct voice-matched fallback copy and CTAs without AI slop', async () => {
    const lux = await runCopywriterSubagent('Luxury perfume editorial campaign', null);
    const fin = await runCopywriterSubagent('B2B fintech SaaS launch', null);
    const sw = await runCopywriterSubagent('Limited streetwear hoodie drop', null);

    expect(lux.headline).not.toBe(fin.headline);
    expect(sw.cta).toBe('SHOP THE DROP');
    expect(fin.cta).toBe('LEARN MORE');
  });

  it('Layout Architect skips locked layers and compacts dense vertical stacks inside safe bounds', () => {
    const board: Artboard = {
      id: 'b1',
      name: 'Dense',
      x: 0,
      y: 0,
      width: 1080,
      height: 1080,
      backgroundColor: '#09090B',
      layers: [
        {
          id: 'lock',
          type: 'text',
          text: 'LOCKED',
          x: 40,
          y: 40,
          width: 300,
          height: 50,
          fontSize: 28,
          locked: true,
          visible: true,
        } as any,
        {
          id: 'h1',
          type: 'text',
          text: 'HEADLINE ONE TWO THREE FOUR FIVE',
          x: 40,
          y: 100,
          width: 800,
          height: 180,
          fontSize: 96,
          visible: true,
        } as any,
        {
          id: 's1',
          type: 'text',
          text: 'Subheading copy line detailing the core proposition cleanly.',
          x: 40,
          y: 300,
          width: 800,
          height: 140,
          fontSize: 40,
          visible: true,
        } as any,
        {
          id: 'b1',
          type: 'text',
          text: 'Supporting paragraph one explaining workflow benefits in detail.',
          x: 40,
          y: 480,
          width: 800,
          height: 140,
          fontSize: 32,
          visible: true,
        } as any,
        {
          id: 'b2',
          type: 'text',
          text: 'Supporting paragraph two with event timing and location.',
          x: 40,
          y: 650,
          width: 800,
          height: 140,
          fontSize: 28,
          visible: true,
        } as any,
        {
          id: 'cta',
          type: 'text',
          text: 'RESERVE NOW',
          x: 40,
          y: 860,
          width: 400,
          height: 50,
          fontSize: 24,
          visible: true,
        } as any,
      ],
    };

    const res = runLayoutArchitectSubagent(board);
    expect(res.patches.some((p) => p.id === 'lock')).toBe(false);
    const ctaPatch = res.patches.find((p) => p.id === 'cta');
    expect(ctaPatch).toBeTruthy();
    expect((ctaPatch!.updates.y as number) + (ctaPatch!.updates.height as number)).toBeLessThanOrEqual(1080);
  });

  it('Critic Panel puts hard violations ahead of soft warnings and deduplicates topFixes', () => {
    const board: Artboard = {
      id: 'b2',
      name: 'Violations',
      x: 0,
      y: 0,
      width: 1080,
      height: 1080,
      backgroundColor: '#FFFFFF',
      layers: [
        {
          id: 't1',
          type: 'text',
          text: 'Elevate your seamless experience',
          x: -100,
          y: 200,
          width: 600,
          height: 80,
          fontSize: 48,
          color: '#EEEEEE',
          visible: true,
        } as any,
        {
          id: 't2',
          type: 'text',
          text: 'Second line',
          x: 100,
          y: 210,
          width: 400,
          height: 80,
          fontSize: 44,
          color: '#111111',
          visible: true,
        } as any,
      ],
    };
    const res = runCriticPanelSubagent(board, { generatorModel: 'google/gemini-3.8-flash' });
    expect(res.verdict).toBe('revise');
    expect(res.judgeModel).toBe('anthropic/claude-sonnet-5.6');
    expect(res.topFixes.length).toBeLessThanOrEqual(3);
    expect(new Set(res.topFixes).size).toBe(res.topFixes.length);
  });
});

describe('Fallback archetypes, voiceover, CQI, and post-gen critic hardening', () => {
  it('all FALLBACK_ARCHETYPES emit clean UTF-8 text free of mojibake and banned AI slop', () => {
    const mojibakeRe = /ðŸ|â†|âš|âœ|â˜|Â·|â€”|â€¢|â”€|Ã‰|Ã—/;
    const slopRe = /\b(?:elevate your|unleash your|unlock your potential|seamless experience|game-changer)\b/i;

    for (const [key, builder] of Object.entries(FALLBACK_ARCHETYPES)) {
      const board = builder(1080, 1350, '');
      const texts = board.layers
        .filter((l: any) => l.type === 'text' && typeof l.text === 'string')
        .map((l: any) => l.text as string);

      for (const text of texts) {
        expect(mojibakeRe.test(text), `mojibake found in archetype "${key}": ${text}`).toBe(false);
        expect(slopRe.test(text), `AI slop found in archetype "${key}": ${text}`).toBe(false);
      }
    }
  });

  it('buildVoiceoverScriptFromArtboard avoids AI buzzword cliches', () => {
    const reScript = buildVoiceoverScriptFromArtboard('real_estate', ['Lagos Bayfront'], 10);
    const prodScript = buildVoiceoverScriptFromArtboard('product', ['Kora Chrono'], 10);
    expect(reScript.toLowerCase()).not.toContain('elevate your');
    expect(prodScript.toLowerCase()).not.toContain('upgrade your game');
    expect(reScript).toContain('Lagos Bayfront');
    expect(prodScript).toContain('Kora Chrono');
  });

  it('evaluateCreativeQualityIndex penalizes expanded slop phrases and mojibake', () => {
    const cqi = evaluateCreativeQualityIndex(
      'Fintech summit poster',
      [
        {
          id: 't1',
          type: 'text',
          name: 'Headline',
          text: 'A game-changer â€” discover more',
          x: 80,
          y: 200,
          width: 900,
          height: 120,
          fontSize: 64,
          fontFamily: 'Space Grotesk',
          color: '#111111',
          visible: true,
        } as any,
      ],
      { width: 1080, height: 1080 }
    );
    const notes = cqi.rationale.join(' ').toLowerCase();
    expect(notes).toContain('game-changer');
    expect(notes).toContain('discover more');
    expect(notes).toContain('mojibake');
    expect(cqi.originality).toBeLessThanOrEqual(2.0);
  });

  it('runPostGenerationDesignCritic persists bottom-bound clamp and font resize repairs', () => {
    const board: Artboard = {
      id: 'pgc_1',
      name: 'Bottom Overflow',
      x: 0,
      y: 0,
      width: 1080,
      height: 1080,
      backgroundColor: '#0B0D14',
      layers: [
        {
          id: 'foot',
          type: 'text',
          name: 'Footer',
          text: 'Line one of long footer copy that pushes past the bottom edge of the safe zone area clearly.',
          x: 100,
          y: 940,
          width: 800,
          height: 180,
          fontSize: 38,
          lineHeight: 1.3,
          color: '#F8FAFC',
          visible: true,
        } as any,
      ],
    };
    const { artboard } = runPostGenerationDesignCritic(board);
    const footer = artboard.layers[0] as any;
    expect(footer.y + footer.height).toBeLessThanOrEqual(1080);
  });

  it('collectAgentDesignViolations flags expanded AI cliches', () => {
    const board: Artboard = {
      id: 'lint_1',
      name: 'Cliche Test',
      x: 0,
      y: 0,
      width: 1080,
      height: 1080,
      backgroundColor: '#0B0D14',
      layers: [
        {
          id: 'h1',
          type: 'text',
          name: 'Headline',
          text: 'A game-changer to unleash your limits',
          x: 100,
          y: 200,
          width: 800,
          height: 100,
          fontSize: 56,
          fontFamily: 'Space Grotesk',
          color: '#F8FAFC',
          visible: true,
        } as any,
      ],
    };
    const violations = collectAgentDesignViolations(board);
    expect(violations.some((v) => v.code === 'cliche_copy')).toBe(true);
  });

  it('applyCriticPatch never mutates locked layers', () => {
    const locked = {
      id: 'locked_layer',
      type: 'text',
      name: 'Brand Mark',
      text: 'KREATHIEF',
      x: 64,
      y: 64,
      width: 240,
      height: 40,
      fontSize: 28,
      color: '#FFFFFF',
      locked: true,
      visible: true,
    } as any;
    const out = applyCriticPatch(locked, { x: 400, color: '#000000', text: 'HIJACKED' });
    expect(out).toBe(locked);
    expect((out as any).x).toBe(64);
    expect((out as any).text).toBe('KREATHIEF');
  });

  it('planSemanticDesign retries bad JSON, requires score >= 8, and clamps canvas/padding', async () => {
    const responses = [
      // Attempt 1: invalid planner output
      JSON.stringify({}),
      // Attempt 2: valid planner AST with wrong canvas size & huge padding
      JSON.stringify({
        canvas: { width: 500, height: 500, backgroundColor: '#111111' },
        root: { id: 'root', type: 'container', direction: 'col', padding: 900, gap: 24, children: [] },
        metadata: { theme: 'Editorial', vibe: 'Calm' },
      }),
      // Attempt 2 critic: hallucinated passed: true with score 4
      JSON.stringify({ score: 4, passed: true, feedback: 'Needs stronger hierarchy.' }),
      // Attempt 3: corrected planner AST
      JSON.stringify({
        canvas: { width: 999, height: 999, backgroundColor: '#111111' },
        root: { id: 'root', type: 'container', direction: 'col', padding: 400, gap: 24, children: [] },
        metadata: { theme: 'Editorial', vibe: 'Sharp' },
      }),
      // Attempt 3 critic: legitimate pass
      JSON.stringify({ score: 9, passed: true, feedback: 'Strong hierarchy and clean rhythm.' }),
    ];
    let callIdx = 0;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      const text = responses[callIdx++] || '{}';
      return new Response(JSON.stringify({ text }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    const result = await planSemanticDesign('Swiss fintech launch poster', 1080, 1350);
    expect(callIdx).toBe(5);
    expect(result.blueprint.canvas.width).toBe(1080);
    expect(result.blueprint.canvas.height).toBe(1350);
    expect(result.blueprint.root.padding).toBe(160);
  });

  it('extractCampaignCopy avoids AI slop and decorative glyph clutter', () => {
    const shortCopy = extractCampaignCopy('Kora Launch');
    const longCopy = extractCampaignCopy('Autumn collection launch poster for independent runners');
    expect(shortCopy.subheadline.toLowerCase()).not.toContain('elevate');
    expect(longCopy.subheadline.toLowerCase()).not.toContain('visionary creators');
    expect(shortCopy.featureTag).toBe('OFFICIAL RELEASE');
  });

  it('runBestOfNExploration preserves locked layers and maintains readable CTA text contrast over accent buttons', async () => {
    const board: Artboard = {
      id: 'bon_1',
      name: 'Streetwear Rave Club Drop',
      x: 0,
      y: 0,
      width: 1080,
      height: 1080,
      backgroundColor: '#101113',
      layers: [
        {
          id: 'locked_logo',
          type: 'text',
          name: 'Brand Mark',
          text: 'KORA',
          x: 64,
          y: 64,
          width: 200,
          height: 40,
          fontSize: 28,
          fontFamily: 'Inter',
          color: '#123456',
          locked: true,
          visible: true,
        } as any,
        {
          id: 'headline',
          type: 'text',
          name: 'Headline',
          text: 'NIGHT SHIFT',
          x: 64,
          y: 260,
          width: 900,
          height: 120,
          fontSize: 88,
          fontFamily: 'Space Grotesk',
          color: '#FFFFFF',
          visible: true,
        } as any,
        {
          id: 'cta_bg',
          type: 'rectangle',
          name: 'CTA Button',
          x: 64,
          y: 720,
          width: 320,
          height: 76,
          color: '#FF3B1F',
          visible: true,
        } as any,
        {
          id: 'cta_txt',
          type: 'text',
          name: 'CTA Label',
          text: 'GET TICKETS',
          x: 84,
          y: 738,
          width: 280,
          height: 40,
          fontSize: 24,
          fontFamily: 'Inter',
          color: '#FFFFFF',
          visible: true,
        } as any,
      ],
    };

    const res = await runBestOfNExploration('give me 3 options for this club concert poster', board);
    expect(res.candidates).toHaveLength(3);

    for (const candidate of res.candidates) {
      const locked = candidate.artboard.layers.find((l) => l.id === 'locked_logo') as any;
      expect(locked.color).toBe('#123456');
      expect(locked.fontFamily).toBe('Inter');

      const ctaBg = candidate.artboard.layers.find((l) => l.id === 'cta_bg') as any;
      const ctaTxt = candidate.artboard.layers.find((l) => l.id === 'cta_txt') as any;
      expect(getHexContrastRatio(ctaTxt.color, ctaBg.color)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
