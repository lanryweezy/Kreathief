import { describe, it, expect, beforeEach } from 'vitest';
import {
  scoreBriefCompleteness,
  inferDesignGoal,
  detectFormatMismatch,
  detectUploadedHeroAssetOpportunity,
  inferChannelFraming,
  extractNegativeConstraints,
  isComplexBriefForPlanApproval,
  buildCreativePlanProposal,
  formatReasoningScratchpadDirective,
  detectEditAmbiguity,
} from '../../services/preFlightBriefEngine';
import { assessDesignRequest, applyClarificationAnswer } from '../../services/clarificationEngine';
import { runStudioAgentTurn } from '../../services/studioAgentRuntime';
import { useStore } from '../../store/useStore';

describe('Phase 1: Think Before Designing (Brief Triage, Strategy & Clarification)', () => {
  beforeEach(() => {
    useStore.getState().reset();
  });

  it('#1 Mandatory Pre-Flight 5-Axis Brief Completeness Score pauses when 2+ axes are missing', () => {
    const vague = scoreBriefCompleteness('make a flyer for my shoe brand');
    expect(vague.missingCount).toBeGreaterThanOrEqual(2);
    expect(vague.shouldPauseAndThink).toBe(true);
    expect(vague.thinkingAloudSummary).toContain('/5');

    const full = scoreBriefCompleteness(
      'Bold luxury Instagram post (1080x1350) promoting our weekend sneaker drop 40% off for Gen Z collectors'
    );
    expect(full.total).toBe(5);
    expect(full.missingCount).toBe(0);
    expect(full.shouldPauseAndThink).toBe(false);
  });

  it('#2 2-Question Maximum Creative Intake caps clarifying questions at 2 with mood chips', () => {
    const res = assessDesignRequest('make a flyer for my shoe brand', { hasExistingDesign: false });
    expect(res.status).toBe('needs_questions');
    expect(res.questions.length).toBeGreaterThan(0);
    expect(res.questions.length).toBeLessThanOrEqual(2);
    expect(res.completenessScore?.missingCount).toBeGreaterThanOrEqual(2);
  });

  it('#3 Interactive Creative Plan Approval pauses complex briefs with a 4-line Art Direction Plan', () => {
    const prompt =
      'Full brand launch campaign for Solara Luxury Oud targeting high-net-worth collectors — dark obsidian editorial 1080x1350 Instagram launch';
    expect(isComplexBriefForPlanApproval(prompt)).toBe(true);

    const res = assessDesignRequest(prompt, {
      hasExistingDesign: false,
      canvasSize: { width: 1080, height: 1350 },
    });
    expect(res.status).toBe('needs_plan_approval');
    expect(res.executionMode).toBe('require_plan_approval');
    expect(res.creativePlan).toBeDefined();
    expect(res.creativePlan?.concept).toBeTruthy();
    expect(res.creativePlan?.palette.length).toBeGreaterThanOrEqual(2);
    expect(res.creativePlan?.typographyPairing.displayFont).toBeTruthy();
    expect(res.creativePlan?.heroVisual).toBeTruthy();

    const approved = applyClarificationAnswer(
      prompt,
      { hasExistingDesign: false, canvasSize: { width: 1080, height: 1350 } },
      'planApproved',
      'true'
    );
    expect(approved.status).toBe('ready');
    expect(approved.nextAction).toBe('generate');
  });

  it('#4 Explicit "Do Not Rush" Reasoning Scratchpad defines focal point, reading order, and negative space', () => {
    const plan = buildCreativePlanProposal('Flash sale 50% off running shoes for athletes, no neon', {
      canvasSize: { width: 1080, height: 1080 },
    });
    expect(plan.scratchpad.readingOrder).toBe('Z-pattern');
    expect(plan.scratchpad.focalPoint).toBeTruthy();
    expect(plan.scratchpad.negativeSpaceRatio).toBeTruthy();
    expect(plan.scratchpad.constraintsEnforced.some((c) => /neon/i.test(c))).toBe(true);

    const directive = formatReasoningScratchpadDirective(plan);
    expect(directive).toContain('PRE-FLIGHT ART DIRECTION SCRATCHPAD');
    expect(directive).toContain('Z-pattern');
    expect(directive).toContain('STRICT NEGATIVE CONSTRAINTS');
  });

  it('#5 Ambiguity Detection on Edits pauses vague edits on multi-layer canvases when nothing is selected', async () => {
    const board: any = {
      id: 'ab_ambig',
      name: 'Poster',
      x: 0,
      y: 0,
      width: 1080,
      height: 1080,
      backgroundColor: '#09090B',
      layers: [
        {
          id: 'bg',
          type: 'rectangle',
          name: 'Background',
          x: 0,
          y: 0,
          width: 1080,
          height: 1080,
          visible: true,
          opacity: 1,
          rotation: 0,
        },
        {
          id: 'txt_1',
          type: 'text',
          name: 'Hero Headline',
          text: 'SOLARA',
          x: 80,
          y: 120,
          width: 600,
          height: 100,
          fontSize: 96,
          color: '#FFFFFF',
          visible: true,
          opacity: 1,
          rotation: 0,
        },
        {
          id: 'txt_2',
          type: 'text',
          name: 'Subheadline',
          text: 'Limited Release',
          x: 80,
          y: 240,
          width: 500,
          height: 48,
          fontSize: 32,
          color: '#A1A1AA',
          visible: true,
          opacity: 1,
          rotation: 0,
        },
        {
          id: 'btn_1',
          type: 'rectangle',
          name: 'CTA Button',
          x: 80,
          y: 800,
          width: 280,
          height: 64,
          visible: true,
          opacity: 1,
          rotation: 0,
        },
      ],
    };

    const check = detectEditAmbiguity('make it pop', board, [], null, false);
    expect(check.isAmbiguous).toBe(true);
    expect(check.quickReplies?.length).toBeGreaterThanOrEqual(2);

    // When a layer IS selected, ambiguity clears immediately
    const grounded = detectEditAmbiguity('make it pop', board, ['txt_1'], null, false);
    expect(grounded.isAmbiguous).toBe(false);

    // End-to-end inside runStudioAgentTurn (no LLM call wasted on ambiguous edit)
    useStore.setState({ artboards: [board], activeArtboardId: 'ab_ambig', selectedLayerIds: [] } as any);
    const turn = await runStudioAgentTurn('fix the text');
    expect(turn.didMutate).toBe(false);
    expect(turn.needsClarification).toBe(true);
    expect(turn.quickReplies?.length).toBeGreaterThanOrEqual(2);
  });

  it('#6 Goal-First Layout Selection distinguishes awareness, conversion/promo, and informational briefs', () => {
    expect(inferDesignGoal('Luxury editorial perfume poster for Vogue readers').goal).toBe('awareness');
    expect(inferDesignGoal('Flash sale 40% off sneakers — shop now').goal).toBe('conversion_promo');
    expect(inferDesignGoal('Conference schedule and speaker lineup infographic').goal).toBe('informational');
  });

  it('#7 Format-Aware Rethinking proactively flags YouTube thumbnail on a 1080x1080 canvas', () => {
    const mismatch = detectFormatMismatch('Design a bold YouTube thumbnail for my coding tutorial', {
      width: 1080,
      height: 1080,
    });
    expect(mismatch).not.toBeNull();
    expect(mismatch?.recommendedSize.width).toBe(1280);
    expect(mismatch?.recommendedSize.height).toBe(720);
    expect(mismatch?.switchOption).toContain('1280x720');

    const assessment = assessDesignRequest('Design a bold YouTube thumbnail for developers learning Rust', {
      hasExistingDesign: false,
      canvasSize: { width: 1080, height: 1080 },
    });
    expect(assessment.status).toBe('needs_questions');
    expect(assessment.questions[0].requirementKey).toBe('formatMismatch');
  });

  it('#8 Asset Availability Check asks to use uploaded product photo before generating synthetic imagery', () => {
    const opportunity = detectUploadedHeroAssetOpportunity(
      'Create a luxury perfume product poster for Aura Oud targeting collectors, dark minimal 1080x1350',
      [{ id: 'up_1', name: 'aura-bottle.png', src: 'https://example.com/aura-bottle.png', kind: 'upload' }],
      false
    );
    expect(opportunity).not.toBeNull();
    expect(opportunity?.question).toContain('aura-bottle.png');

    const assessment = assessDesignRequest(
      'Create a luxury perfume product poster for Aura Oud targeting collectors, dark minimal 1080x1350',
      {
        hasExistingDesign: false,
        canvasSize: { width: 1080, height: 1350 },
        uploadedAssets: [
          { id: 'up_1', name: 'aura-bottle.png', src: 'https://example.com/aura-bottle.png', kind: 'upload' },
        ],
      }
    );
    expect(assessment.status).toBe('needs_questions');
    expect(assessment.questions.some((q) => q.requirementKey === 'assetAvailability')).toBe(true);
  });

  it('#9 Audience & Channel Framing adapts typography minimums and bleed notes by channel', () => {
    const wa = inferChannelFraming('Promo flyer for WhatsApp status');
    expect(wa.channel).toBe('whatsapp_status');
    expect(wa.minBodyPx).toBeGreaterThanOrEqual(28);

    const print = inferChannelFraming('A4 print poster for outdoor billboard exhibition');
    expect(print.channel).toBe('print_billboard');
    expect(print.dpiRecommendation).toBe(300);
    expect(print.bleedNote).toBeTruthy();

    const ig = inferChannelFraming('Instagram feed post for our coffee drop', { width: 1080, height: 1080 });
    expect(ig.channel).toBe('instagram_feed');
    expect(ig.minHeadlinePx).toBeGreaterThanOrEqual(68);
  });

  it('#10 Constraint & Negative-Preference Extraction locks prohibitions into creativeBriefMemory', () => {
    const extracted = extractNegativeConstraints(
      "Create a minimalist perfume ad, no neon, nothing cheesy, don't cover the face, avoid purple"
    );
    expect(extracted.some((c) => /no neon/i.test(c))).toBe(true);
    expect(extracted.some((c) => /nothing cheesy/i.test(c))).toBe(true);
    expect(extracted.some((c) => /cover the face/i.test(c))).toBe(true);
    expect(extracted.some((c) => /avoid purple/i.test(c))).toBe(true);

    const res = assessDesignRequest(
      "Bold editorial perfume ad for Zaria Oud targeting collectors, 1080x1350, no neon, don't cover the face",
      { hasExistingDesign: false, canvasSize: { width: 1080, height: 1350 } }
    );
    expect(res.brief.memory?.negative_constraints?.some((c) => /neon/i.test(c))).toBe(true);
    expect(res.brief.memory?.negative_constraints?.some((c) => /cover the face/i.test(c))).toBe(true);
  });
});
