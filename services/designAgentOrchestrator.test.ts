import { describe, it, expect } from 'vitest';
import { sanitizeBlueprint } from './designAgentOrchestrator';
import { getAssetRouterTelemetry, healGeneratedLayers } from './aiDesignDirector';
import { selectReasoningModelForRole, REASONING_MODEL_PORTFOLIO } from './geminiService';
import {
  assessDesignRequest,
  applyClarificationAnswer,
  classifyPromptVaguenessLevel,
  calculateClarificationEfficiency,
} from './clarificationEngine';
import { evaluateClarificationSuite } from './kdabBenchmarkService';

describe('designAgentOrchestrator.sanitizeBlueprint', () => {
  it('normalizes circle, star, rect, and image aliases instead of dropping layers', () => {
    const raw = {
      canvas: { width: 1080, height: 1080, background: '#111111' },
      layers: [
        {
          id: 'badge_1',
          type: 'circle',
          name: 'Price Tag',
          zIndex: 5,
          properties: { x: 800, y: 120, width: 140, height: 140, fill: '#f59e0b' },
        },
        {
          id: 'hero_1',
          type: 'image',
          role: 'hero-cutout',
          name: 'Hero Subject',
          zIndex: 6,
          properties: { x: 200, y: 200, width: 680, height: 700, prompt: '3D chrome sneaker' },
        },
        {
          id: 'title_1',
          type: 'text',
          role: 'typography',
          name: 'Headline',
          zIndex: 8,
          properties: {
            x: 80,
            y: 60,
            width: 920,
            height: 200,
            text: 'DROP 2026',
            fontSize: 160,
            styleType: 'echo',
            depth: 14,
            depthColor: '#31058a',
            warpStyle: 'arc',
          },
        },
      ],
    };

    const sanitized = sanitizeBlueprint(raw, { width: 1080, height: 1080 });
    expect(sanitized).not.toBeNull();
    expect(sanitized!.layers).toHaveLength(3);

    const badge = sanitized!.layers[0];
    expect(badge.type).toBe('shape');
    expect((badge.properties as any).shapeType).toBe('circle');

    const hero = sanitized!.layers[1];
    expect(hero.type).toBe('generated-image');

    const title = sanitized!.layers[2];
    expect(title.properties.fontSize).toBe(160);
    expect(title.properties.styleType).toBe('echo');
    expect(title.properties.depth).toBe(14);
    expect(title.properties.warpStyle).toBe('arc');
  });

  it('preserves multi-layer golden archetypes (fintech, nightlife, podcast, hiring) with safe bounds and hierarchy', () => {
    const goldenBlueprints = [
      {
        name: 'Fintech Split Ad',
        canvas: { width: 1080, height: 1080, background: '#0a192f' },
        layers: [
          {
            id: 'bg',
            type: 'background',
            role: 'background',
            zIndex: 1,
            properties: { x: 0, y: 0, width: 1080, height: 1080, fill: '#0a192f' },
          },
          {
            id: 'card',
            type: 'rectangle',
            role: 'shape-container',
            zIndex: 3,
            properties: { x: 60, y: 700, width: 960, height: 300, fill: '#ff6b00', cornerRadius: 24 },
          },
          {
            id: 'hero',
            type: 'image',
            role: 'hero-cutout',
            zIndex: 6,
            properties: { x: 520, y: 140, width: 500, height: 700, prompt: 'Nigerian fintech founder holding phone' },
          },
          {
            id: 'h1',
            type: 'text',
            role: 'typography',
            zIndex: 8,
            properties: {
              x: 60,
              y: 120,
              width: 460,
              height: 180,
              text: 'SEND MONEY INSTANTLY',
              fontSize: 72,
              color: '#ffffff',
            },
          },
          {
            id: 'cta',
            type: 'text',
            role: 'typography',
            zIndex: 9,
            properties: {
              x: 100,
              y: 780,
              width: 400,
              height: 80,
              text: '₦500,000 BONUS',
              fontSize: 48,
              color: '#0a192f',
            },
          },
        ],
      },
      {
        name: 'Dual-Host Podcast Cover',
        canvas: { width: 1080, height: 1080, background: '#120924' },
        layers: [
          {
            id: 'bg',
            type: 'background',
            role: 'background',
            zIndex: 1,
            properties: { x: 0, y: 0, width: 1080, height: 1080, fill: '#120924' },
          },
          {
            id: 'host_a',
            type: 'image',
            role: 'hero-cutout',
            zIndex: 5,
            properties: { x: 40, y: 280, width: 480, height: 760, prompt: 'Left podcast host portrait cutout' },
          },
          {
            id: 'host_b',
            type: 'image',
            role: 'hero-cutout',
            zIndex: 6,
            properties: { x: 560, y: 280, width: 480, height: 760, prompt: 'Right podcast host portrait cutout' },
          },
          {
            id: 'title',
            type: 'text',
            role: 'typography',
            zIndex: 8,
            properties: {
              x: 80,
              y: 60,
              width: 920,
              height: 160,
              text: 'FOUNDERS UNFILTERED',
              fontSize: 88,
              styleType: 'hollow',
              color: '#f59e0b',
            },
          },
        ],
      },
      {
        name: 'Real Estate Investment Flyer',
        canvas: { width: 1080, height: 1080, background: '#0f172a' },
        layers: [
          {
            id: 'bg',
            type: 'background',
            role: 'background',
            zIndex: 1,
            properties: { x: 0, y: 0, width: 1080, height: 1080, fill: '#0f172a' },
          },
          {
            id: 'villa',
            type: 'image',
            role: 'hero-cutout',
            zIndex: 4,
            properties: { x: 80, y: 220, width: 920, height: 520, prompt: 'Modern Lekki luxury duplex architecture' },
          },
          {
            id: 'price_card',
            type: 'rectangle',
            role: 'shape-container',
            zIndex: 6,
            properties: { x: 80, y: 780, width: 920, height: 220, fill: '#059669', cornerRadius: 20 },
          },
          {
            id: 'h1',
            type: 'text',
            role: 'typography',
            zIndex: 8,
            properties: {
              x: 80,
              y: 60,
              width: 920,
              height: 120,
              text: 'OWN A PIECE OF LEKKI',
              fontSize: 68,
              color: '#ffffff',
            },
          },
          {
            id: 'price',
            type: 'text',
            role: 'cta',
            zIndex: 9,
            properties: {
              x: 120,
              y: 830,
              width: 600,
              height: 90,
              text: '₦45,000,000 INITIAL DEPOSIT',
              fontSize: 44,
              color: '#ffffff',
            },
          },
        ],
      },
      {
        name: 'Nightlife Concert Poster',
        canvas: { width: 1080, height: 1350, background: '#090a0f' },
        layers: [
          {
            id: 'bg',
            type: 'background',
            role: 'background',
            zIndex: 1,
            properties: { x: 0, y: 0, width: 1080, height: 1350, fill: '#090a0f' },
          },
          {
            id: 'artist',
            type: 'image',
            role: 'hero-cutout',
            zIndex: 5,
            properties: {
              x: 180,
              y: 240,
              width: 720,
              height: 860,
              prompt: 'Afrobeats headliner performer in neon rim light',
            },
          },
          {
            id: 'title',
            type: 'text',
            role: 'typography',
            zIndex: 7,
            properties: {
              x: 60,
              y: 80,
              width: 960,
              height: 200,
              text: 'LAGOS NIGHTS LIVE',
              fontSize: 132,
              styleType: 'echo',
              depth: 12,
              color: '#f97316',
            },
          },
          {
            id: 'date_pill',
            type: 'rectangle',
            role: 'shape-container',
            zIndex: 8,
            properties: { x: 340, y: 1160, width: 400, height: 90, fill: '#f97316', cornerRadius: 999 },
          },
          {
            id: 'date_txt',
            type: 'text',
            role: 'cta',
            zIndex: 9,
            properties: {
              x: 380,
              y: 1185,
              width: 320,
              height: 48,
              text: 'DEC 24 • EKO HOTEL',
              fontSize: 32,
              color: '#090a0f',
            },
          },
        ],
      },
      {
        name: 'Corporate Hiring Flyer',
        canvas: { width: 1080, height: 1080, background: '#f8fafc' },
        layers: [
          {
            id: 'bg',
            type: 'background',
            role: 'background',
            zIndex: 1,
            properties: { x: 0, y: 0, width: 1080, height: 1080, fill: '#f8fafc' },
          },
          {
            id: 'exec',
            type: 'image',
            role: 'hero-cutout',
            zIndex: 5,
            properties: {
              x: 540,
              y: 180,
              width: 480,
              height: 840,
              prompt: 'Professional Nigerian corporate woman portrait cutout',
            },
          },
          {
            id: 'badge',
            type: 'rectangle',
            role: 'shape-container',
            zIndex: 6,
            properties: { x: 60, y: 80, width: 280, height: 64, fill: '#059669', cornerRadius: 12 },
          },
          {
            id: 'h1',
            type: 'text',
            role: 'typography',
            zIndex: 8,
            properties: {
              x: 60,
              y: 180,
              width: 460,
              height: 180,
              text: 'WE ARE HIRING!',
              fontSize: 76,
              color: '#0f172a',
            },
          },
          {
            id: 'role_list',
            type: 'text',
            role: 'typography',
            zIndex: 9,
            properties: {
              x: 60,
              y: 400,
              width: 440,
              height: 220,
              text: '• Senior Product Designer\n• Full-Stack Engineer\n• Growth Lead',
              fontSize: 28,
              color: '#1e293b',
            },
          },
        ],
      },
    ];

    for (const bp of goldenBlueprints) {
      const sanitized = sanitizeBlueprint(bp, bp.canvas);
      expect(sanitized).not.toBeNull();
      expect(sanitized!.layers.length).toBeGreaterThanOrEqual(4);
      const cutouts = sanitized!.layers.filter((l) => l.role === 'hero-cutout');
      expect(cutouts.length).toBeGreaterThanOrEqual(1);
      for (const layer of sanitized!.layers) {
        expect(layer.properties.x).toBeGreaterThanOrEqual(0);
        expect(layer.properties.y).toBeGreaterThanOrEqual(0);
      }
    }

    const telemetry = getAssetRouterTelemetry();
    expect(telemetry['hero-cutout']).toBeDefined();
    expect(telemetry['vector-accent']).toBeDefined();
    expect(telemetry.background).toBeDefined();
  });

  it('auto-heals low-contrast text on backing cards, clamps out-of-bounds coordinates, and injects scrims over full-bleed photos', () => {
    const healedBacking = healGeneratedLayers(
      [
        {
          id: 'card',
          type: 'rectangle',
          name: 'Yellow Card',
          x: 60,
          y: 700,
          width: 400,
          height: 120,
          color: '#fbbf24',
        } as any,
        {
          id: 'cta_txt',
          type: 'text',
          name: 'Unreadable White on Yellow',
          x: 80,
          y: 720,
          width: 320,
          height: 60,
          text: 'APPLY NOW',
          fontSize: 36,
          color: '#ffffff',
        } as any,
        {
          id: 'stray_txt',
          type: 'text',
          name: 'Stray Headline',
          x: -45,
          y: 1200,
          width: 1400,
          height: 80,
          text: 'CLAMP ME',
          fontSize: 8,
          color: '#111111',
        } as any,
      ],
      1080,
      1080,
      '#090a0f',
      false
    );

    const cta = healedBacking.find((l) => l.id === 'cta_txt') as any;
    expect(cta.color).toBe('#090a0f');

    const stray = healedBacking.find((l) => l.id === 'stray_txt') as any;
    expect(stray.x).toBeGreaterThanOrEqual(16);
    expect(stray.y).toBeLessThanOrEqual(1080 - 80 - 16);
    expect(stray.width).toBeLessThanOrEqual(1080 - 32);
    expect(stray.fontSize).toBeGreaterThanOrEqual(12);
    expect(stray.color).toBe('#ffffff');

    // Full-bleed photo scrim injection check
    const healedWithPhoto = healGeneratedLayers(
      [
        {
          id: 'photo_bg',
          type: 'image',
          name: 'Full Bleed Photo',
          x: 0,
          y: 0,
          width: 1080,
          height: 1080,
          src: 'data:image/png;base64,iVBORw0KGgo=',
        } as any,
        {
          id: 'hero_h1',
          type: 'text',
          name: 'Headline Over Photo',
          x: 80,
          y: 120,
          width: 600,
          height: 100,
          text: 'BOLD TITLE',
          fontSize: 64,
          color: '#cccccc',
        } as any,
      ],
      1080,
      1080,
      '#000000',
      false
    );

    const scrim = healedWithPhoto.find((l) => l.id === 'scrim_edge_top' || l.id === 'scrim_hero_h1') as any;
    expect(scrim).toBeDefined();
    expect(scrim.type).toBe('rectangle');
    expect(scrim.gradient?.type).toBe('linear');
  });

  it('evaluates the 7 prompt vagueness levels, 8 adaptive clarification scenarios, CreativeBriefMemory, and Clarification Efficiency', () => {
    expect(classifyPromptVaguenessLevel('Make me a poster').level).toBe(4);
    expect(classifyPromptVaguenessLevel('Make me something beautiful').level).toBe(5);
    expect(
      classifyPromptVaguenessLevel('Make the design minimal, but fill every available space with graphics').level
    ).toBe(6);
    expect(classifyPromptVaguenessLevel('Change everything', { hasExistingDesign: true }).level).toBe(7);

    // Scenario 3: "Design an Instagram post" locks platform assumption and only asks what the post is about
    const igAssessment = assessDesignRequest('Design an Instagram post', {
      hasExistingDesign: false,
      canvasSize: { width: 1080, height: 1080 },
    });
    expect(igAssessment.status).toBe('needs_questions');
    expect(igAssessment.questions[0].question).toContain('Instagram post about');
    expect(igAssessment.assumptions.some((a) => a.category === 'Platform')).toBe(true);
    expect(igAssessment.brief.memory?.deliverables).toContain('instagram_post');

    // Scenario 7: Answering "Change everything" updates CreativeBriefMemory with user_explicit provenance
    const resolvedBrand = applyClarificationAnswer(
      'Create a poster for my business',
      { hasExistingDesign: false, canvasSize: { width: 1080, height: 1350 } },
      'subject',
      'Street Heart'
    );
    expect(resolvedBrand.brief.memory?.brand?.name).toBe('Street Heart');
    expect(resolvedBrand.brief.memory?.brand?.identity_source).toBe('user_explicit');
    expect(resolvedBrand.brief.memory?.revision_history.length).toBeGreaterThanOrEqual(1);

    // Full KDAB clarification suite (12 scenarios across all 7 levels)
    const suite = evaluateClarificationSuite();
    expect(suite.passedCases).toBe(suite.totalCases);
    expect(suite.precision).toBe(1);
    expect(suite.recall).toBe(1);
    expect(suite.unnecessaryQuestionRate).toBe(0);

    expect(calculateClarificationEfficiency(2, 2)).toBe(1);
  });

  it('selects appropriate reasoning models by cognitive role and honors explicit model overrides', () => {
    expect(selectReasoningModelForRole('planning')).toBe(REASONING_MODEL_PORTFOLIO.planning);
    expect(selectReasoningModelForRole('fast_routing')).toBe(REASONING_MODEL_PORTFOLIO.fast_routing);
    expect(selectReasoningModelForRole('creative_chat')).toBe(REASONING_MODEL_PORTFOLIO.creative_chat);
    expect(selectReasoningModelForRole('planning', 'openai/gpt-6.2-astra')).toBe('openai/gpt-6.2-astra');
  });
});
