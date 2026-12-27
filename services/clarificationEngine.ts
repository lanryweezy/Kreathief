import {
  CreativeBrief,
  IntentParsingResult,
  BriefClarificationQuestion,
  CreativeBriefDimensions,
} from '../types/brief';
import { rankStylesForPrompt } from './designStyleDatabase';
import {
  buildCreativePlanProposal,
  detectFormatMismatch,
  detectUploadedHeroAssetOpportunity,
  extractNegativeConstraints,
  formatReasoningScratchpadDirective,
  inferChannelFraming,
  inferDesignGoal,
  isComplexBriefForPlanApproval,
  scoreBriefCompleteness,
  type AssetOpportunityProposal,
  type BriefCompletenessScore,
  type ChannelFramingProfile,
  type CreativePlanProposal,
  type DesignGoalProfile,
  type FormatMismatchProposal,
  type UploadedAssetSummary,
} from './preFlightBriefEngine';

export type {
  AssetOpportunityProposal,
  BriefCompletenessScore,
  ChannelFramingProfile,
  CreativePlanProposal,
  DesignGoalProfile,
  FormatMismatchProposal,
  UploadedAssetSummary,
};

export type ClarificationKey =
  | 'subject'
  | 'format'
  | 'formatMismatch'
  | 'assetAvailability'
  | 'planApproved'
  | 'tone'
  | 'audience'
  | 'callToAction'
  | 'channel'
  | 'contradiction'
  | 'improvementScope'
  | 'exactContent'
  | string;

export interface ClarificationContext {
  hasExistingDesign: boolean;
  canvasSize?: { width: number; height: number };
  hasBrandKit?: boolean;
  brandName?: string;
  brandPalette?: string[];
  hasStyleReference?: boolean;
  styleReferenceName?: string;
  hasLockedProduct?: boolean;
  uploadedAssets?: UploadedAssetSummary[];
  selectedLayerIds?: string[];
  existingNegativeConstraints?: string[];
  designWeaknesses?: string[];
  sessionAnswers?: Record<string, string>;
  projectId?: string;
}

export type PromptVaguenessLevel =
  | 1 // Level 1 — Clear instructions -> Execute
  | 2 // Level 2 — Slightly incomplete -> Infer / Inspect
  | 3 // Level 3 — Broad creative instruction -> Offer directions
  | 4 // Level 4 — Missing essential information -> Clarify
  | 5 // Level 5 — Subjective creative direction -> Explore visual directions
  | 6 // Level 6 — Conflicting instructions -> Resolve
  | 7; // Level 7 — High-impact or destructive operation -> Confirm

export type ResponseStrategy = 'execute' | 'assume' | 'explore' | 'clarify' | 'confirm';

export type QuestionInteractionType =
  | 'single_choice'
  | 'multi_choice'
  | 'visual_board'
  | 'text_answer'
  | 'reference_upload'
  | 'color_picker'
  | 'range_control'
  | 'brand_selector'
  | 'format_selector'
  | 'approval_card';

export interface CreativeBriefMemory {
  project_id: string;
  objective: string;
  brand?: {
    name: string;
    identity_source: 'user_explicit' | 'brand_library' | 'inferred';
  };
  audience?: string;
  creative_direction?: string;
  palette: string[];
  deliverables: string[];
  dimensions: { width: number; height: number };
  references: string[];
  assumptions: Assumption[];
  unresolved_questions: string[];
  user_approved: string[];
  rejected_decisions?: string[];
  negative_constraints?: string[];
  revision_history: Array<{ timestamp: number; field: string; value: string }>;
}

export interface DesignBrief {
  subject?: string;
  format?: string;
  tone?: string[];
  audience?: string;
  callToAction?: string;
  channel?: string;
  confidence?: Record<string, number>;
  memory?: CreativeBriefMemory;
  [key: string]: any;
}

export interface ClarificationQuestion {
  requirementKey: ClarificationKey;
  question: string;
  options: string[];
  optionSwatches?: Record<string, string[]>;
  optionDescriptions?: Record<string, string>;
  interactionType?: QuestionInteractionType;
  rangeConfig?: { min: number; max: number; step?: number; unit?: string; defaultValue?: number };
  suggestedDefault?: string;
  allowFreeText?: boolean;
}

export interface Assumption {
  id: string;
  category: string;
  statement: string;
  source: 'user_explicit' | 'system_default' | 'inferred' | 'reference_extracted';
  reversible: boolean;
  userConfirmed: boolean;
}

export interface ClarificationResult {
  status: 'ready' | 'ready_with_assumptions' | 'needs_questions' | 'needs_plan_approval';
  executionMode: 'direct' | 'require_clarification' | 'ask_targeted_questions' | 'require_plan_approval';
  vaguenessLevel?: PromptVaguenessLevel;
  responseStrategy?: ResponseStrategy;
  nextAction?: 'generate' | 'clarify' | 'approve_plan';
  confidence: number;
  brief: DesignBrief;
  questions: ClarificationQuestion[];
  assumptions: Assumption[];
  missingRequirements: Array<{ key: string; importance: 'blocking' | 'important' | 'nice_to_have' }>;
  enrichedIntent: string;
  completenessScore?: BriefCompletenessScore;
  designGoal?: DesignGoalProfile;
  channelFraming?: ChannelFramingProfile;
  extractedNegativeConstraints?: string[];
  creativePlan?: CreativePlanProposal;
  formatMismatch?: FormatMismatchProposal | null;
  assetCheck?: AssetOpportunityProposal | null;
}

/**
 * Maps geometry audit findings into human-readable weakness phrases, deduplicated.
 */
export function geometryIssuesToWeaknesses(issues: string[]): string[] {
  const ISSUE_MAP: Record<string, string> = {
    out_of_bounds: 'elements hanging off the edge',
    text_overlap: 'colliding text blocks',
    low_contrast: 'low text contrast',
    misaligned: 'misaligned elements',
  };

  const results: string[] = [];
  for (const issue of issues) {
    const mapped = ISSUE_MAP[issue];
    if (mapped && !results.includes(mapped)) {
      results.push(mapped);
    }
  }
  return results;
}

/**
 * Returns plain-text summaries of assumption provenance and confirmation status.
 */
export function describeAssumptions(assumptions: Assumption[]): string[] {
  return assumptions.map(
    (a) =>
      `[${a.category}] ${a.statement} (${a.userConfirmed ? 'confirmed' : 'not confirmed, needs confirmation'}, source: ${a.source})`
  );
}

/**
 * Generates an enriched multi-agent execution prompt from a user prompt and resolved brief.
 */
export function briefToPrompt(prompt: string, brief: DesignBrief): string {
  const parts = [
    `Design brief (from user request): ${prompt}`,
    `Subject: ${brief.subject || prompt || 'Not specified'}`,
    `Format: ${brief.format || 'Standard'}`,
    `Audience: ${brief.audience || 'General'}`,
  ];
  if (brief.designDirection) {
    parts.push(`Design Direction: ${brief.designDirection}`);
  }
  if (brief.headline) {
    parts.push(`Headline Direction: ${brief.headline}`);
  }
  if (brief.tone && brief.tone.length > 0) {
    parts.push(`Tone: ${brief.tone.join(', ')}`);
  }
  if (brief.memory?.brand?.name) {
    parts.push(`Brand: ${brief.memory.brand.name}`);
  }
  if (brief.memory?.palette?.length) {
    parts.push(`Palette: ${brief.memory.palette.join(', ')}`);
  }
  if (brief.memory?.negative_constraints?.length) {
    parts.push(`Rejected / Never Use: ${brief.memory.negative_constraints.join(', ')}`);
  }
  if (brief.callToAction) {
    parts.push(`Call to Action: ${brief.callToAction}`);
  }
  if (brief.designGoal?.directive) {
    parts.push(`Design Goal: ${brief.designGoal.label} — ${brief.designGoal.directive}`);
  }
  if (brief.channelFraming?.directive) {
    parts.push(`Channel Framing: ${brief.channelFraming.label} — ${brief.channelFraming.directive}`);
  }
  if (brief.creativePlan) {
    parts.push(formatReasoningScratchpadDirective(brief.creativePlan));
  }
  return parts.join('\n');
}

/**
 * Extracts structured multi-field facts (brand, palette, dimensions, audience, deliverables)
 * from a free-text clarification reply so a single rich answer fills every relevant brief slot.
 */
export function parseMultiFieldClarificationAnswer(
  answer: string,
  existingAnswers: Partial<Record<ClarificationKey, string>> = {},
  fallbackKey: ClarificationKey = 'subject'
): {
  answers: Partial<Record<ClarificationKey, string>>;
  extractedDimensions?: { width: number; height: number };
} {
  const trimmed = (answer || '').trim();
  const next: Partial<Record<ClarificationKey, string>> = { ...existingAnswers };
  if (!trimmed) {
    return { answers: next };
  }

  // Always preserve the primary slot answer
  next[fallbackKey] = trimmed;

  // 1. Dimensions: explicit WxH (e.g. 1080x1350, 1080×1920)
  let extractedDimensions: { width: number; height: number } | undefined;
  const dimMatch = trimmed.match(/\b(\d{3,4})\s*[x×]\s*(\d{3,4})\b/i);
  if (dimMatch) {
    const w = parseInt(dimMatch[1], 10);
    const h = parseInt(dimMatch[2], 10);
    if (w >= 200 && w <= 8000 && h >= 200 && h <= 8000) {
      extractedDimensions = { width: w, height: h };
      next.format = `${w}x${h}`;
    }
  } else if (/\b9:16|story|reel\b/i.test(trimmed)) {
    extractedDimensions = { width: 1080, height: 1920 };
    next.format = '1080x1920';
  } else if (/\b4:5|portrait\b/i.test(trimmed)) {
    extractedDimensions = { width: 1080, height: 1350 };
    next.format = '1080x1350';
  }

  // 2. Brand / Subject extraction (quoted, "brand is X", "called X", or ALL-CAPS multi-word brand like ZARIA OUD)
  const explicitBrand =
    trimmed.match(/\bbrand(?:\s+name)?\s*(?:is|:|=)\s*["']?([A-Z0-9][A-Za-z0-9\s&'-]{1,32}?)(?=[.,;\n]|$)/i) ||
    trimmed.match(/\bcalled\s+["']?([A-Z0-9][A-Za-z0-9\s&'-]{1,32}?)(?=[.,;\n]|$)/i) ||
    trimmed.match(/\b([A-Z]{2,}(?:\s+[A-Z]{2,}){1,3})\b/);
  if (explicitBrand && explicitBrand[1]) {
    const cleanBrand = explicitBrand[1].trim();
    next.brandName = cleanBrand;
    next.subject = cleanBrand;
  } else if (!next.subject && fallbackKey !== 'audience') {
    next.subject = trimmed.slice(0, 80);
  }

  // 3. Palette extraction (hex codes + curated color words)
  const hexes = trimmed.match(/#[0-9a-f]{3,8}\b/gi) || [];
  const colorKeywords = [
    'amber',
    'obsidian',
    'gold',
    'champagne',
    'ivory',
    'emerald',
    'onyx',
    'charcoal',
    'burgundy',
    'bronze',
    'crimson',
    'navy',
    'cream',
    'black',
    'white',
    'sand',
    'terracotta',
    'silver',
  ];
  const matchedColors = colorKeywords.filter((c) => new RegExp(`\\b${c}\\b`, 'i').test(trimmed));
  const combinedPalette = Array.from(new Set([...hexes, ...matchedColors]));
  if (combinedPalette.length > 0) {
    next.palette = combinedPalette.join(', ');
  }

  // 4. Audience extraction if not already set cleanly
  const audienceClause = trimmed.match(/\baudience(?:\s+is|:)?\s*([^.;\n]{4,120})/i);
  if (audienceClause && audienceClause[1]) {
    next.audience = audienceClause[1].trim();
  }

  return { answers: next, extractedDimensions };
}

/**
 * Classifies a prompt into one of the 7 vagueness levels and maps it to its response strategy:
 * - Level 1: Clear instructions -> execute
 * - Level 2: Slightly incomplete (on existing design) -> assume / inspect
 * - Level 3: Broad creative instruction -> clarify / offer directions
 * - Level 4: Missing essential information -> clarify
 * - Level 5: Subjective creative direction -> explore visual directions
 * - Level 6: Conflicting instructions -> clarify / resolve
 * - Level 7: High-impact or destructive operation -> confirm
 */
export function classifyPromptVaguenessLevel(
  prompt: string,
  context: ClarificationContext = { hasExistingDesign: false }
): { level: PromptVaguenessLevel; strategy: ResponseStrategy } {
  const raw = (prompt || '').trim();
  const lower = raw.toLowerCase();

  // Level 7 — High-impact or destructive operation
  if (
    /\b(change\s+everything|replace\s+all|delete\s+all|wipe\s+(?:the\s+)?canvas|start\s+from\s+scratch|clear\s+everything|overwrite\s+project)\b/i.test(
      lower
    )
  ) {
    return { level: 7, strategy: 'confirm' };
  }

  // Level 6 — Conflicting instructions
  if (
    /\b(playful,?\s+but\s+corporate|corporate,?\s+but\s+playful|cheap,?\s+but\s+luxury|minimal,?\s+but\s+(?:dense|fill\s+every|cluttered)|dark,?\s+but\s+bright\s+white)\b/i.test(
      lower
    )
  ) {
    return { level: 6, strategy: 'clarify' };
  }

  // Level 5 — Subjective creative direction / creative discovery
  if (
    /^(?:make\s+(?:me\s+)?something\s+(?:beautiful|extraordinary|amazing|cool|stunning|unique)|i\s+don'?t\s+know\s+what\s+i\s+want|surprise\s+me\s+with\s+something|inspire\s+me)$/i.test(
      lower
    )
  ) {
    return { level: 5, strategy: 'explore' };
  }

  // Level 2 — Slightly incomplete refinement on an existing design
  if (
    context.hasExistingDesign &&
    /^(?:make\s+(?:it|this(?:\s+poster|\s+flyer|\s+design)?)\s+(?:better|more\s+professional|cleaner|pop|modern)|improve\s+(?:it|this)|fix\s+(?:it|this)|polish\s+this|make\s+this\s+look\s+good)\b/i.test(
      lower
    )
  ) {
    return { level: 2, strategy: 'clarify' };
  }

  // Level 4 — Missing essential information (bare deliverable with no subject, e.g. "Make me a poster", "Design an invitation", "Create a logo", "Design an Instagram post")
  if (
    /^(?:make|create|design|build|generate)\s+(?:me\s+)?(?:a|an)\s+(?:poster|flyer|invitation|invite|logo|instagram\s+post|social\s+media\s+post|banner|ad|advertisement|card|brochure)\.?$/i.test(
      lower
    )
  ) {
    return { level: 4, strategy: 'clarify' };
  }

  // Level 3 — Broad creative instruction ("Create a poster for my business", "Create a campaign for my new product")
  if (
    /\b(for\s+my\s+business|for\s+our\s+app|for\s+my\s+new\s+product|for\s+my\s+company|for\s+an\s+event|i\s+need\s+something\s+for\s+my\s+business)\b/i.test(
      lower
    )
  ) {
    return { level: 3, strategy: 'clarify' };
  }

  // Level 1 — Clear instruction
  return { level: 1, strategy: 'execute' };
}

/**
 * Builds or updates the structured CreativeBriefMemory object for the active project,
 * strictly separating user-provided facts, reference-extracted signals, AI assumptions,
 * user-approved decisions, and unresolved questions.
 */
export function buildCreativeBriefMemory(
  prompt: string,
  brief: DesignBrief,
  context: ClarificationContext,
  assumptions: Assumption[],
  questions: ClarificationQuestion[]
): CreativeBriefMemory {
  const answers = context.sessionAnswers || {};
  const size = context.canvasSize || { width: 1080, height: 1080 };
  const palette: string[] = [];
  if (answers['palette']) {
    palette.push(
      ...answers['palette']
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    );
  } else if (context.brandPalette?.length) {
    palette.push(...context.brandPalette);
  }

  const deliverables: string[] = [];
  if (brief.format) {
    deliverables.push(brief.format);
  }
  if (/\b(instagram|post|story|reel|poster|flyer|logo|banner|invitation)\b/i.test(prompt)) {
    const match = prompt.match(/\b(instagram\s+post|story|reel|poster|flyer|logo|banner|invitation)\b/i);
    if (match) {
      deliverables.push(match[1].toLowerCase().replace(/\s+/g, '_'));
    }
  }

  const brandName = answers['subject'] || answers['brandName'] || context.brandName;
  const brandSource: 'user_explicit' | 'brand_library' | 'inferred' =
    answers['subject'] || answers['brandName'] ? 'user_explicit' : context.hasBrandKit ? 'brand_library' : 'inferred';

  const revisionHistory = Object.entries(answers).map(([field, value], idx) => ({
    timestamp: Date.now() - (Object.keys(answers).length - idx) * 1000,
    field,
    value,
  }));

  const negativeConstraints = Array.from(
    new Set([
      ...(context.existingNegativeConstraints || []),
      ...extractNegativeConstraints(prompt),
      ...Object.values(answers).flatMap((v) => extractNegativeConstraints(String(v || ''))),
    ])
  );

  return {
    project_id: context.projectId || 'project_active',
    objective: brief.subject || prompt.slice(0, 80) || 'graphic_design',
    ...(brandName ? { brand: { name: brandName, identity_source: brandSource } } : {}),
    audience: brief.audience || answers['audience'],
    creative_direction: brief.designDirection || answers['designDirection'],
    palette,
    deliverables: deliverables.length > 0 ? deliverables : ['canvas_design'],
    dimensions: { width: size.width, height: size.height },
    references: context.hasStyleReference ? [context.styleReferenceName || 'uploaded_reference'] : [],
    assumptions,
    unresolved_questions: questions.map((q) => q.requirementKey),
    user_approved: assumptions.filter((a) => a.userConfirmed).map((a) => a.id),
    ...(negativeConstraints.length > 0 ? { negative_constraints: negativeConstraints } : {}),
    revision_history: revisionHistory,
  };
}

/**
 * Computes Clarification Efficiency:
 * CE = Useful ambiguities resolved / Clarification interactions
 */
export function calculateClarificationEfficiency(
  usefulAmbiguitiesResolved: number,
  clarificationInteractions: number
): number {
  if (clarificationInteractions <= 0) {
    return 1;
  }
  return Math.round((usefulAmbiguitiesResolved / clarificationInteractions) * 100) / 100;
}

/**
 * Core Assessment Kernel: Evaluates a design request against context and intent.
 */
export function assessDesignRequest(
  prompt: string,
  context: ClarificationContext = { hasExistingDesign: false }
): ClarificationResult {
  const raw = (prompt || '').trim();
  const lower = raw.toLowerCase();
  const answers = context.sessionAnswers || {};

  // Phase 1 Pre-Flight Intelligence: 5-axis score, goal, channel framing, negative constraints, format/asset checks
  const extractedNegativeConstraints = Array.from(
    new Set([
      ...(context.existingNegativeConstraints || []),
      ...extractNegativeConstraints(raw),
      ...Object.values(answers).flatMap((v) => extractNegativeConstraints(String(v || ''))),
    ])
  );
  const designGoal = inferDesignGoal(raw);
  const channelFraming = inferChannelFraming(raw, context.canvasSize);
  const completenessScore = scoreBriefCompleteness(raw, context);
  const formatMismatch =
    !answers['formatMismatch'] && !answers['judgment'] ? detectFormatMismatch(raw, context.canvasSize) : null;
  const assetCheck =
    !answers['assetAvailability'] && !answers['judgment']
      ? detectUploadedHeroAssetOpportunity(raw, context.uploadedAssets, context.hasLockedProduct)
      : null;
  const chosenUploadedHeroName =
    answers['assetAvailability'] && /^yes\b/i.test(answers['assetAvailability'])
      ? context.uploadedAssets?.[0]?.name
      : undefined;
  const creativePlan = buildCreativePlanProposal(raw, {
    canvasSize: context.canvasSize,
    brandName: answers['subject'] || context.brandName,
    brandPalette: context.brandPalette,
    negativeConstraints: extractedNegativeConstraints,
    uploadedHeroName: chosenUploadedHeroName,
  });

  const phase1Meta = {
    completenessScore,
    designGoal,
    channelFraming,
    extractedNegativeConstraints,
    creativePlan,
    formatMismatch,
    assetCheck,
  };

  const brief: DesignBrief = {
    subject: answers['subject'] || undefined,
    format: answers['format'] || undefined,
    audience: answers['audience'] || undefined,
    callToAction: answers['callToAction'] || undefined,
    designDirection: answers['designDirection'] || undefined,
    headline: answers['headline'] || undefined,
    designGoal,
    channelFraming,
    creativePlan,
    confidence: {},
  };

  const questions: ClarificationQuestion[] = [];
  const assumptions: Assumption[] = [];
  const missingRequirements: Array<{ key: string; importance: 'blocking' | 'important' | 'nice_to_have' }> = [];
  const { level: vaguenessLevel, strategy: responseStrategy } = classifyPromptVaguenessLevel(raw, context);

  // Format handling from canvas context
  if (context.canvasSize) {
    const fmt = `${context.canvasSize.width}×${context.canvasSize.height}`;
    brief.format = fmt;
    assumptions.push({
      id: 'a_format',
      category: 'Format',
      statement: `Dimensions set to active canvas size ${fmt}`,
      source: 'system_default',
      reversible: true,
      userConfirmed: false,
    });
  }

  // 0. Level 7 — High-impact or destructive operation (Scenario 7: "Change everything", "Replace all images")
  if (vaguenessLevel === 7 && !answers['destructiveApproval'] && !answers['judgment']) {
    questions.push({
      requirementKey: 'destructiveApproval',
      question:
        'Do you want a complete redesign while preserving the existing content, or should I replace the entire composition?',
      options: [
        'Redesign layout, keep existing text & content',
        'Replace the entire composition (create beside current board)',
        'Cancel — keep my current design',
      ],
      interactionType: 'approval_card',
      allowFreeText: true,
    });
    missingRequirements.push({ key: 'destructiveApproval', importance: 'blocking' });
    brief.memory = buildCreativeBriefMemory(raw, brief, context, assumptions, questions);
    return {
      status: 'needs_questions',
      executionMode: 'require_clarification',
      vaguenessLevel,
      responseStrategy,
      confidence: 0.45,
      brief,
      questions,
      assumptions,
      missingRequirements,
      enrichedIntent: raw,
    };
  }

  // 0b. Scenario 6 — Reference Image Intent ("Make it like this", "Use this style") when styleReference is attached
  if (
    context.hasStyleReference &&
    /^(?:make\s+it\s+like\s+this|use\s+this(?:\s+style|\s+reference)?|match\s+this|copy\s+this\s+style|design\s+something\s+like\s+this)\.?$/i.test(
      lower
    ) &&
    !answers['referenceUsage'] &&
    !answers['judgment']
  ) {
    questions.push({
      requirementKey: 'referenceUsage',
      question: `How would you like to use "${context.styleReferenceName || 'your reference image'}"?`,
      options: [
        'Match the overall visual style & color palette',
        'Follow the layout & spatial composition',
        'Create a fresh concept inspired by this reference',
      ],
      interactionType: 'single_choice',
      allowFreeText: true,
    });
    missingRequirements.push({ key: 'referenceUsage', importance: 'blocking' });
    brief.memory = buildCreativeBriefMemory(raw, brief, context, assumptions, questions);
    return {
      status: 'needs_questions',
      executionMode: 'require_clarification',
      vaguenessLevel: 3,
      responseStrategy: 'clarify',
      confidence: 0.65,
      brief,
      questions,
      assumptions,
      missingRequirements,
      enrichedIntent: raw,
    };
  }

  // 0c. Level 5 — Subjective Creative Discovery (Scenario 1: "Make me something beautiful", Scenario 8: "I don't know what I want")
  if (vaguenessLevel === 5 && !answers['designDirection'] && !answers['judgment']) {
    const visualSwatches: Record<string, string[]> = {
      'Luxury Editorial (Elegant, restrained, premium)': ['#090a0f', '#f5f5f4', '#d4af37'],
      'Experimental Brutalist (Bold typography, high contrast)': ['#111111', '#ff3b00', '#ffffff'],
      'Swiss Minimal (Clean, structured, intentional)': ['#f8fafc', '#0f172a', '#2563eb'],
      'Futuristic Chromatic (Digital, immersive, neon accents)': ['#090418', '#a855f7', '#06b6d4'],
    };
    const visualDescriptions: Record<string, string> = {
      'Luxury Editorial (Elegant, restrained, premium)':
        'High-contrast serif display, generous negative space, studio lighting',
      'Experimental Brutalist (Bold typography, high contrast)':
        'Oversized condensed grotesk, asymmetric grid, kinetic energy',
      'Swiss Minimal (Clean, structured, intentional)':
        'Strict modular grid, crisp sans-serif hierarchy, disciplined palette',
      'Futuristic Chromatic (Digital, immersive, neon accents)':
        '3D chrome & glass depth, atmospheric glow, contemporary tech feel',
    };
    questions.push(
      {
        requirementKey: 'subject',
        question: "I'd love to explore something visually striking. What are you creating?",
        options: [
          'A poster or advertisement',
          'A social media graphic',
          'A brand identity',
          'An event or product launch flyer',
        ],
        interactionType: 'single_choice',
        allowFreeText: true,
      },
      {
        requirementKey: 'designDirection',
        question: 'Which visual direction feels closest to what you imagine?',
        options: Object.keys(visualSwatches),
        optionSwatches: visualSwatches,
        optionDescriptions: visualDescriptions,
        interactionType: 'visual_board',
        allowFreeText: true,
      }
    );
    missingRequirements.push(
      { key: 'subject', importance: 'blocking' },
      { key: 'designDirection', importance: 'important' }
    );
    brief.memory = buildCreativeBriefMemory(raw, brief, context, assumptions, questions);
    return {
      status: 'needs_questions',
      executionMode: 'require_clarification',
      vaguenessLevel,
      responseStrategy,
      confidence: 0.5,
      brief,
      questions,
      assumptions,
      missingRequirements,
      enrichedIntent: raw,
    };
  }

  // 0d. Level 4 — Bare Deliverable Without Subject (Scenario 2: "Create a logo", Scenario 3: "Design an Instagram post", "Make me a poster", "Design an invitation")
  if (vaguenessLevel === 4 && !answers['subject'] && !answers['judgment']) {
    if (/\blogo\b/i.test(lower)) {
      questions.push(
        {
          requirementKey: 'subject',
          question: 'What is the brand name and what does the business do?',
          options: ['Tech & AI Startup', 'Fashion & Streetwear Brand', 'Fintech & Payments', 'Food & Hospitality'],
          interactionType: 'single_choice',
          allowFreeText: true,
        },
        {
          requirementKey: 'designDirection',
          question: 'Should the logo be typographic, symbolic, or a combination?',
          options: [
            'Combination Mark (Icon + Wordmark)',
            'Bold Typographic Wordmark',
            'Minimal Geometric Symbol / Monogram',
          ],
          interactionType: 'visual_board',
          allowFreeText: true,
        }
      );
    } else if (/\b(?:invitation|invite)\b/i.test(lower)) {
      questions.push({
        requirementKey: 'subject',
        question: 'What occasion is this invitation for?',
        options: ['Wedding Celebration', 'Birthday / VIP Party', 'Corporate Launch Event', ' Gala / Award Night'],
        interactionType: 'single_choice',
        allowFreeText: true,
      });
    } else if (/\binstagram\s+post\b/i.test(lower)) {
      // Scenario 3: Do NOT ask what platform — the user already said Instagram post!
      assumptions.push({
        id: 'a_platform_ig',
        category: 'Platform',
        statement: 'Optimized for Instagram Feed (1:1 / 4:5)',
        source: 'user_explicit',
        reversible: true,
        userConfirmed: true,
      });
      questions.push({
        requirementKey: 'subject',
        question: 'What is the Instagram post about?',
        options: [
          'Product Launch / Promotion',
          'Brand Announcement / Story',
          'Educational Carousel / Tip',
          'Event / Sale Countdown',
        ],
        interactionType: 'single_choice',
        allowFreeText: true,
      });
    } else {
      questions.push({
        requirementKey: 'subject',
        question: 'What kind of poster or flyer are we creating?',
        options: [
          'Promotional / Product Advertisement',
          'Concert / Nightlife / Event Poster',
          'Corporate Hiring / Business Flyer',
          'Brand Awareness Campaign',
        ],
        interactionType: 'single_choice',
        allowFreeText: true,
      });
    }
    missingRequirements.push({ key: 'subject', importance: 'blocking' });
    brief.memory = buildCreativeBriefMemory(raw, brief, context, assumptions, questions);
    return {
      status: 'needs_questions',
      executionMode: 'require_clarification',
      vaguenessLevel,
      responseStrategy,
      confidence: 0.55,
      brief,
      questions: questions.slice(0, 3),
      assumptions,
      missingRequirements,
      enrichedIntent: raw,
    };
  }

  // 1. Existing Design with vague refinement (e.g. "make it better", "make this poster more professional")
  if (
    context.hasExistingDesign &&
    /^(?:make\s+(?:it|this(?:\s+poster|\s+flyer|\s+design)?)\s+(?:better|more\s+professional|cleaner|pop|modern)|improve\s+(?:it|this)|fix\s+(?:it|this)|polish\s+this|make\s+this\s+look\s+good)\b/i.test(
      lower
    )
  ) {
    if (!answers['improvementScope']) {
      const weaknesses = context.designWeaknesses || [];
      const notice = weaknesses.length > 0 ? `I noticed: ${weaknesses.join(', ')}. ` : '';
      questions.push({
        requirementKey: 'improvementScope',
        question: `${notice}What would you like to improve first?`,
        options: ['All of them, worst first', 'Just alignment', 'Just contrast and colors'],
        interactionType: 'single_choice',
        allowFreeText: true,
      });
      brief.memory = buildCreativeBriefMemory(raw, brief, context, assumptions, questions);
      return {
        status: 'needs_questions',
        executionMode: 'ask_targeted_questions',
        vaguenessLevel,
        responseStrategy,
        confidence: 0.7,
        brief,
        questions,
        assumptions,
        missingRequirements: [{ key: 'improvementScope', importance: 'important' }],
        enrichedIntent: `Improve active design: ${raw}`,
      };
    }
  }

  // 2. Contradiction Detection (e.g. "playful but corporate", "minimal, but fill every available space")
  const hasContradiction =
    /\b(playful,?\s+but\s+corporate|corporate,?\s+but\s+playful|cheap,?\s+but\s+luxury|minimal,?\s+but\s+(?:dense|fill\s+every|cluttered)|dark,?\s+but\s+bright\s+white)\b/i.test(
      lower
    );
  if (hasContradiction && !answers['contradiction']) {
    const isMinimalVsDense = /minimal,?\s+but\s+(?:dense|fill\s+every|cluttered)/i.test(lower);
    questions.push({
      requirementKey: 'contradiction',
      question: isMinimalVsDense
        ? 'How should we balance a minimal aesthetic with rich graphic detail?'
        : 'How should we balance playful and corporate elements?',
      options: isMinimalVsDense
        ? [
            'A blend — structured Swiss grid with rich focal graphics',
            'Keep it clean and minimal with generous breathing room',
            'Go maximalist and dense with layered collage graphics',
          ]
        : [
            'A blend — one clearly dominant',
            'More playful with clean typography',
            'Strictly corporate with energetic colors',
          ],
      interactionType: 'single_choice',
      allowFreeText: true,
    });
    missingRequirements.push({ key: 'contradiction', importance: 'blocking' });
    brief.memory = buildCreativeBriefMemory(raw, brief, context, assumptions, questions);
    return {
      status: 'needs_questions',
      executionMode: 'require_clarification',
      vaguenessLevel: 6,
      responseStrategy: 'clarify',
      confidence: 0.5,
      brief,
      questions,
      assumptions,
      missingRequirements,
      enrichedIntent: raw,
    };
  }

  // If contradiction was answered with "A blend", proceed under assumptions
  if (answers['contradiction'] === 'A blend — one clearly dominant') {
    assumptions.push({
      id: 'a_blend',
      category: 'Style balance',
      statement: 'Balancing corporate structure with playful accents (needs confirmation)',
      source: 'user_explicit',
      reversible: true,
      userConfirmed: false,
    });
  }

  // 3. Judgment / Escape Hatch (e.g. "use your judgment", "surprise me", "you decide", "first draft")
  const isJudgmentRequest = /\b(use your judgment|surprise me|you decide|first draft|take creative liberty)\b/i.test(
    lower
  );
  if (isJudgmentRequest) {
    assumptions.push(
      {
        id: 'a_tone',
        category: 'Tone',
        statement: 'Modern, high-impact aesthetic selected by AI (needs confirmation)',
        source: 'system_default',
        reversible: true,
        userConfirmed: false,
      },
      {
        id: 'a_audience',
        category: 'Audience',
        statement: 'Broad audience target (needs confirmation)',
        source: 'system_default',
        reversible: true,
        userConfirmed: false,
      },
      {
        id: 'a_cta',
        category: 'Call to action',
        statement: 'Standard placeholder call to action (needs confirmation)',
        source: 'system_default',
        reversible: true,
        userConfirmed: false,
      }
    );

    if (/\b(phone number|price|contact)\b/i.test(lower)) {
      assumptions.push({
        id: 'a_contact',
        category: 'Contact details',
        statement:
          'MISSING: phone number and price will use clear placeholder text (never a made-up value, not a made-up value)',
        source: 'system_default',
        reversible: true,
        userConfirmed: false,
      });
    }

    const assumptionText = describeAssumptions(assumptions).join('\n• ');
    brief.memory = buildCreativeBriefMemory(raw, brief, context, assumptions, []);
    return {
      status: 'ready_with_assumptions',
      executionMode: 'direct',
      nextAction: 'generate',
      confidence: 0.88,
      brief,
      questions: [],
      assumptions,
      missingRequirements: [],
      enrichedIntent: `Design brief (from user request): ${raw}\n\nWorking assumptions:\n• ${assumptionText}`,
      ...phase1Meta,
    };
  }

  // 3b. Format-Aware Rethinking (#7): proactively catch format vs canvas mismatch before designing
  if (formatMismatch && !context.hasExistingDesign) {
    questions.push({
      requirementKey: 'formatMismatch',
      question: formatMismatch.question,
      options: [formatMismatch.switchOption, formatMismatch.keepOption],
      suggestedDefault: formatMismatch.switchOption,
      interactionType: 'format_selector',
      allowFreeText: false,
    });
    missingRequirements.push({ key: 'formatMismatch', importance: 'blocking' });
  }

  // 3c. Asset Availability Check (#8): ask before generating synthetic photos when user already uploaded an asset
  if (assetCheck && !context.hasExistingDesign && questions.length < 2) {
    questions.push({
      requirementKey: 'assetAvailability',
      question: assetCheck.question,
      options: [assetCheck.useUploadedOption, assetCheck.generateFreshOption],
      suggestedDefault: assetCheck.useUploadedOption,
      interactionType: 'single_choice',
      allowFreeText: true,
    });
    missingRequirements.push({ key: 'assetAvailability', importance: 'important' });
  }

  // 4. Missing exact content request (e.g. "include the date and price" without providing them)
  const asksForUnspecifiedFacts = /\b(include (the )?(date|price|phone|contact))\b/i.test(lower);
  if (asksForUnspecifiedFacts && !answers['exactContent'] && !/\d/.test(lower)) {
    questions.push({
      requirementKey: 'exactContent',
      question: 'What exact date, price, or contact info should be included?',
      options: ['I will add them later', 'Use placeholder text'],
      suggestedDefault: 'Use placeholder text',
      allowFreeText: true,
    });
    missingRequirements.push({ key: 'exactContent', importance: 'blocking' });
  }

  // 5. Subject & Design Direction requirement
  // (a) Explicit vague ownership ("Make a flyer for my business")
  const isVagueSubject =
    /\b(for my business|for our app|for my new product|for my company|for an event)\b/i.test(lower) &&
    !answers['subject'];

  if (isVagueSubject) {
    questions.unshift({
      requirementKey: 'subject',
      question: 'What is the business or product name?',
      options: ['Restaurant / Food', 'Tech / SaaS', 'Fashion & Retail', 'Fitness & Wellness'],
      suggestedDefault: 'Enter your brand name',
      allowFreeText: true,
    });
    missingRequirements.unshift({ key: 'subject', importance: 'blocking' });
  }

  // (b) Bare subject-only phrase (e.g. "little school girl", "luxury perfume", "coffee shop")
  // where the user hasn't specified what kind of graphic design or message they want built around it.
  const wordCount = raw.split(/\s+/).filter(Boolean).length;
  const hasDesignDeliverableKeyword =
    /\b(flyer|poster|banner|post|ad|advertisement|cover|card|invite|invitation|menu|logo|billboard|thumbnail|story|reel|brochure|header|launch|promote|announcement|sale|discount|event|summit|conference|festival|concert|hackathon|workshop|cook-off|headline|cta)\b/i.test(
      lower
    );
  const isBareSubjectOnly =
    !context.hasExistingDesign &&
    !isVagueSubject &&
    wordCount >= 1 &&
    wordCount <= 5 &&
    !hasDesignDeliverableKeyword &&
    !answers['designDirection'];

  if (isBareSubjectOnly) {
    const matchedStyles = rankStylesForPrompt(raw, 3);
    const optionSwatches: Record<string, string[]> = {};
    const styleOptionLabels = matchedStyles.map((s) => {
      const label = `${s.name} (${s.tagline})`;
      optionSwatches[label] = [s.palette.background, s.palette.primary, s.palette.accent];
      return label;
    });

    questions.unshift(
      {
        requirementKey: 'designDirection',
        question: `What kind of graphic design or aesthetic direction should we build around "${raw}"?`,
        options: [
          ...styleOptionLabels,
          'Social Media Campaign Post',
          'Editorial Poster / Flyer',
          'Use your judgment — surprise me',
        ],
        optionSwatches,
        suggestedDefault: styleOptionLabels[0] || 'Social Media Campaign Post',
        allowFreeText: true,
      },
      {
        requirementKey: 'headline',
        question: 'What headline or message should appear on the design?',
        options: [
          'Write a creative headline for me',
          'Minimal text — focus on the visual',
          'Bold title + Call to Action',
        ],
        suggestedDefault: 'Write a creative headline for me',
        allowFreeText: true,
      }
    );
    missingRequirements.unshift(
      { key: 'designDirection', importance: 'blocking' },
      { key: 'headline', importance: 'important' }
    );
  }

  // Soft targeting requirement: audience (important, never blocking, never on existing design)
  const hasAudience =
    context.hasExistingDesign ||
    Boolean(context.hasBrandKit) ||
    Boolean(brief.headline) ||
    /\b(young|professionals?|founders?|creators?|collectors?|shoppers?|executives?|developers?|students?|parents?|audiences?|banking|card|consumers?|businesses?|clients?|customers?|men|women|gen\s*z|millennials?)\b/i.test(
      lower
    ) ||
    /\b(?:targeting|aimed\s+at|built\s+for|geared\s+toward)\s+[a-z0-9\s]{3,}/i.test(lower) ||
    Boolean(answers['audience']);

  if (!hasAudience && questions.length < 2) {
    questions.push({
      requirementKey: 'audience',
      question: 'Who is the target audience?',
      options: ['Broad Audience', 'Young Adults / Gen Z', 'Corporate Professionals'],
      suggestedDefault: 'Broad Audience',
      allowFreeText: true,
    });
    missingRequirements.push({ key: 'audience', importance: 'important' });
  }

  // 5b. Pre-Flight 5-Axis Completeness Check (#1 + #2): if 2+ axes are missing (e.g. missing Mood + Goal/CTA)
  // and no taste question has been queued yet, ask ONE visual mood board question (capped at 2 total).
  if (
    completenessScore.shouldPauseAndThink &&
    !context.hasExistingDesign &&
    !answers['designDirection'] &&
    !answers['judgment'] &&
    questions.length < 2 &&
    completenessScore.missingAxes.includes('mood_tone') &&
    !questions.some((q) => q.requirementKey === 'designDirection')
  ) {
    const matchedStyles = rankStylesForPrompt(raw, 3);
    const optionSwatches: Record<string, string[]> = {};
    const optionDescriptions: Record<string, string> = {};
    const styleLabels = matchedStyles.map((s) => {
      const label = s.name;
      optionSwatches[label] = [s.palette.background, s.palette.primary, s.palette.accent];
      optionDescriptions[label] = s.tagline;
      return label;
    });
    if (styleLabels.length >= 2) {
      questions.push({
        requirementKey: 'designDirection',
        question: 'Which visual mood fits best before I lay this out?',
        options: styleLabels,
        optionSwatches,
        optionDescriptions,
        interactionType: 'visual_board',
        suggestedDefault: styleLabels[0],
        allowFreeText: true,
      });
      missingRequirements.push({ key: 'designDirection', importance: 'important' });
    }
  }

  // Check if complete brief with subject & context
  const isDetailedPrompt =
    !isVagueSubject &&
    (lower.length > 55 || /\b(jollof|summit|conference|festival|concert|hackathon|workshop)\b/i.test(lower));

  if (isDetailedPrompt && questions.length === 0) {
    brief.memory = buildCreativeBriefMemory(raw, brief, context, assumptions, []);

    // Interactive Creative Plan Approval (Plan -> Build) (#3) for complex multi-deliverable / launch briefs
    if (
      isComplexBriefForPlanApproval(raw) &&
      !context.hasExistingDesign &&
      !answers['planApproved'] &&
      !answers['judgment']
    ) {
      return {
        status: 'needs_plan_approval',
        executionMode: 'require_plan_approval',
        vaguenessLevel: 1,
        responseStrategy: 'confirm',
        nextAction: 'approve_plan',
        confidence: 0.92,
        brief,
        questions: [],
        assumptions,
        missingRequirements: [],
        enrichedIntent: briefToPrompt(raw, brief),
        ...phase1Meta,
      };
    }

    return {
      status: 'ready',
      executionMode: 'direct',
      vaguenessLevel: 1,
      responseStrategy: 'execute',
      nextAction: 'generate',
      confidence: 0.95,
      brief,
      questions: [],
      assumptions,
      missingRequirements: [],
      enrichedIntent: `Design brief (from user request): ${raw}`,
      ...phase1Meta,
    };
  }

  if (questions.length > 0) {
    // Enforce 2-Question Maximum Creative Intake (#2)
    const hasBlockingGap = missingRequirements.some((m) => m.importance === 'blocking');

    // Auto-proceed on rich, well-specified briefs (completeness >= 4/5) when ONLY soft/non-blocking questions remain
    // (e.g. only missing explicit "Audience" on a 35-word launch poster brief) instead of interrupting the user.
    const onlySoftAudienceOrMood = questions.every(
      (q) => q.requirementKey === 'audience' || q.requirementKey === 'designDirection'
    );
    if (
      !hasBlockingGap &&
      !isVagueSubject &&
      !isBareSubjectOnly &&
      completenessScore.total >= 4 &&
      onlySoftAudienceOrMood
    ) {
      assumptions.push({
        id: 'a_auto_high_completeness',
        category: 'Audience',
        statement: 'Target audience inferred from brand & brief context (4/5+ brief completeness)',
        source: 'system_default',
        reversible: true,
        userConfirmed: false,
      });
      brief.memory = buildCreativeBriefMemory(raw, brief, context, assumptions, []);
      return {
        status: 'ready_with_assumptions',
        executionMode: 'direct',
        vaguenessLevel: 1,
        responseStrategy: 'assume',
        nextAction: 'generate',
        confidence: 0.91,
        brief,
        questions: [],
        assumptions,
        missingRequirements: [],
        enrichedIntent: `Design brief (from user request): ${raw}`,
        ...phase1Meta,
      };
    }

    const executionMode = hasBlockingGap ? 'require_clarification' : 'ask_targeted_questions';
    const trimmedQuestions = questions.slice(0, 2);
    brief.memory = buildCreativeBriefMemory(raw, brief, context, assumptions, trimmedQuestions);

    return {
      status: 'needs_questions',
      executionMode,
      vaguenessLevel,
      responseStrategy,
      nextAction: 'clarify',
      confidence: 0.6,
      brief,
      questions: trimmedQuestions,
      assumptions,
      missingRequirements,
      enrichedIntent: raw,
      ...phase1Meta,
    };
  }

  brief.memory = buildCreativeBriefMemory(raw, brief, context, assumptions, []);

  // Interactive Creative Plan Approval (Plan -> Build) (#3) for complex briefs once questions are resolved
  if (
    isComplexBriefForPlanApproval(raw) &&
    !context.hasExistingDesign &&
    !answers['planApproved'] &&
    !answers['judgment']
  ) {
    return {
      status: 'needs_plan_approval',
      executionMode: 'require_plan_approval',
      vaguenessLevel: 1,
      responseStrategy: 'confirm',
      nextAction: 'approve_plan',
      confidence: 0.9,
      brief,
      questions: [],
      assumptions,
      missingRequirements: [],
      enrichedIntent: briefToPrompt(raw, brief),
      ...phase1Meta,
    };
  }

  return {
    status: assumptions.length > 0 ? 'ready_with_assumptions' : 'ready',
    executionMode: 'direct',
    vaguenessLevel,
    responseStrategy: assumptions.length > 0 ? 'assume' : 'execute',
    nextAction: 'generate',
    confidence: 0.9,
    brief,
    questions: [],
    assumptions,
    missingRequirements: [],
    enrichedIntent: `Design brief (from user request): ${raw}`,
    ...phase1Meta,
  };
}

/**
 * Folds a clarification answer into context and returns updated assessment.
 */
export function applyClarificationAnswer(
  prompt: string,
  context: ClarificationContext,
  key: ClarificationKey,
  answer: string
): ClarificationResult {
  const updatedAnswers = {
    ...(context.sessionAnswers || {}),
    [key]: answer,
  };

  const updatedContext: ClarificationContext = {
    ...context,
    sessionAnswers: updatedAnswers,
  };

  const result = assessDesignRequest(prompt, updatedContext);

  if (key === 'contradiction' && answer.includes('blend')) {
    result.status = 'ready_with_assumptions';
    result.executionMode = 'direct';
    result.questions = [];
    result.missingRequirements = [];
  }

  if (key === 'improvementScope') {
    result.status = 'ready';
    result.executionMode = 'direct';
    result.questions = [];
    result.missingRequirements = [];
  }

  if (key === 'subject') {
    result.brief.subject = answer;
    result.executionMode = 'ask_targeted_questions';
  }

  if (key === 'designDirection') {
    result.brief.designDirection = answer;
    if (/use your judgment|surprise me/i.test(answer)) {
      result.status = 'ready_with_assumptions';
      result.executionMode = 'direct';
      result.questions = [];
      result.missingRequirements = [];
      result.enrichedIntent = briefToPrompt(prompt, result.brief);
    } else {
      result.executionMode = 'ask_targeted_questions';
    }
  }

  if (key === 'headline') {
    result.brief.headline = answer;
  }

  if (key === 'exactContent') {
    result.executionMode = 'ask_targeted_questions';
  }

  if (key === 'formatMismatch') {
    const dim = answer.match(/(\d{3,4})\s*[x×]\s*(\d{3,4})/i);
    if (dim) {
      result.brief.format = `${dim[1]}×${dim[2]}`;
    }
  }

  if (key === 'planApproved') {
    if (result.status === 'needs_plan_approval') {
      result.status = 'ready';
      result.executionMode = 'direct';
      result.nextAction = 'generate';
    }
  }

  if (result.status !== 'needs_questions' && result.status !== 'needs_plan_approval') {
    result.enrichedIntent = briefToPrompt(prompt, result.brief);
  }

  return result;
}

/**
 * Backward compatibility class instance
 */
export class ClarificationEngine {
  public evaluateBrief(brief: CreativeBrief): IntentParsingResult {
    const questions: BriefClarificationQuestion[] = [];
    if ((brief.confidence?.offer || 0) < 0.5 && (brief.confidence?.objective || 0) < 0.5) {
      questions.push({
        key: 'offer',
        question: 'What is the business or offer?',
        options: ['Restaurant', 'Fintech / App', 'Fashion / Retail', 'Event / Party', 'B2B Software'],
        suggestedDefault: 'I can create a generic placeholder concept we can update later.',
      });
    }
    return {
      brief,
      needsClarification: questions.length > 0,
      questions,
    };
  }

  public resolveBrief(brief: CreativeBrief, answers: Record<string, string>): CreativeBrief {
    return { ...brief, ...answers };
  }
}

export const clarificationEngine = new ClarificationEngine();
