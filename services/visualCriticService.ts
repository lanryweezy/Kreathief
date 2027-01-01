/**
 * Visual Critic Service — the agent's feedback loop with eyes.
 *
 * Evidence base: VFLM ("Seeing is Improving", CVPR 2026) and VLM-as-judge
 * refinement research show visual feedback on *rendered* output — not
 * coordinate text — is the decisive factor in layout quality. This service
 * renders the design (utils/designSnapshot), has Gemini art-direct it like a
 * hostile senior designer, and applies a whitelisted property patch per pass,
 * iterating until quality plateaus or the pass budget is spent.
 */
import { Layer } from '../types';
import { log } from '../utils/log';
import { safeParseJSON } from '../utils/errorHandling';
import { SchemaType } from '@google/generative-ai';
import { callBackendGeminiAPI } from './geminiService';
import { renderLayersToDataUrl, analyzeRenderedCanvasPixels } from '../utils/designSnapshot';
import { lintArtboardDesign } from './canvasDesignLinter';
import {
  applyRubricTargetedRefinement,
  scoreDesignAestheticRubric,
  type FiveDimensionRubric,
} from './visionUxCoachingEngine';
import { selectIndependentJudgeModel } from './aiDirector/specialistSubagents';
import { recordCriticExecution } from './aiDirector/onlineEvalTelemetry';
import { getPromptVersion } from '../config/promptVersions';

export interface CritiqueIssue {
  /** Stable issue code, e.g. weak_hierarchy, cramped_spacing, low_contrast. */
  issue: string;
  /** Canvas-pixel region where the problem is — makes findings actionable. */
  region: { x: number; y: number; width: number; height: number };
  /** 0..1 — how badly this hurts shippability. */
  severity: number;
  reason: string;
  suggestedAction: string;
  /** Layer id from the tree, when the issue maps to one element. */
  targetId?: string;
}

export interface CritiquePassRecord {
  pass: number;
  score: number;
  /** ΔQ vs the previous pass — the temporal improvement signal (VFLM/KDAB). */
  delta: number | null;
  patchesApplied: number;
}

export interface CritiquePassResult {
  layers: Layer[];
  score: number;
  defects: string[];
  passes: number;
  issues: CritiqueIssue[];
  history: CritiquePassRecord[];
  /** Phase 5 5-dimension aesthetic rubric (0..10 each). */
  rubric?: FiveDimensionRubric;
  /** True when any dimension scored < 7/10 and triggered a targeted refinement pass. */
  triggeredRubricRefinement?: boolean;
  /** Independent cross-family model used to judge this render (never same family as generator). */
  judgeModel?: string;
  /** Whether the real VLM visual critic ran or fell back to deterministic rules (#17). */
  criticSource: 'vlm' | 'rule_fallback';
  /** Prompt version recorded for reproducibility (#25). */
  promptVersion: string;
}

export interface CritiqueOptions {
  brief: string;
  canvasWidth: number;
  canvasHeight: number;
  background?: string;
  passes?: number;
  /** Stop early once the judge's score is at or above this. */
  targetScore?: number;
  /** Design Intent Graph digest — lets the critic judge causality, not just pixels. */
  intentContext?: string;
  /** Model that generated the draft; used to enforce cross-family independent judging. */
  generatorModel?: string;
  signal?: AbortSignal;
  onPass?: (pass: number, score: number, defects: string[]) => void;
}

const CRITIC_SYSTEM_INSTRUCTION = `You are a ruthless Principal Art Director (Pentagram / Vogue / Nike Brand Design) auditing a rendered graphic design before it ships to a paying client. You are shown a RENDERED snapshot plus its layer tree and original brief.

Be strict. Average AI-generated layouts score 55-72. Only genuine agency-grade work scores >= 88.

SCORE 5 RUBRIC DIMENSIONS (0-10 each):
1. hierarchy: Is the eye led cleanly 1 -> 2 -> 3? Is the headline decisively dominant (>= 3x body)?
2. contrast: Is EVERY text layer effortlessly readable (WCAG >= 4.5:1 body, >= 3:1 display) without relying on chunky dark boxes?
3. alignment: Are text edges, columns, and margins locked to a deliberate grid with zero clipping or safe-zone intrusion?
4. balance: Is 25%-45% of the canvas calm negative space, free of crowded corners or overlapping elements?
5. visualImpact: Does this look designed by a skilled human art director -- or like generic AI template slop?

MANDATORY DEDUCTIONS (AUTOMATICALLY CAP SCORE <= 72 IF PRESENT):
- Text overlapping another text layer, clipped off-canvas, or covering a person's face/eyes or product label.
- Ugly generic dark rounded-rect box slapped behind a headline when repositioning or tightening contrast looks cleaner.
- Gratuitous AI slop elements: unneeded glow orbs, floating tilted "NEW" badges, redundant divider bars, or extra frames crowding the focal subject (list purely decorative clutter layer ids in "deleteLayerIds").
- Weak typographic contrast (headline and subtitle too close in size, or > 2 clashing font families).
- Generic AI buzzword copy ("Elevate your...", "Unleash...", "Experience the future...", "Discover more") or unrendered broken/empty image placeholders (delete broken empty image layers via "deleteLayerIds").

REPAIR RULES (SMALLEST SURGICAL PATCH SET):
- Prefer SUBTRACTION before addition: put redundant decorative boxes, unneeded glow orbs, ugly auto-scrim boxes, or broken empty layers in "deleteLayerIds" (NEVER delete the main headline, CTA, hero subject, or protected nodes).
- Only patch or delete layers that exist in the layer tree. Never invent ids.
- Allowed patch fields: x, y, width, height, opacity, fontSize, fontWeight, fontFamily, textAlign, letterSpacing, lineHeight, rotation, zIndex, color, text, shadow.
- "color" is the layer fill (for text layers: ink color). Use hex values.
- "fontFamily" must be a real editorial/display/sans/serif font (e.g., "Cormorant Garamond", "Playfair Display", "Fraunces", "Space Grotesk", "Syne", "Plus Jakarta Sans", "DM Sans", "Outfit", "Bebas Neue", "JetBrains Mono", "Inter", "Montserrat").
- "shadow" is an optional { color, blur, offsetX, offsetY } for subtle legibility depth on text over photos or grounded contact shadows under cutouts.
- Emit "scrims" ONLY as a last resort when text sits over a busy photo and cannot move to a clean quadrant or achieve >= 4.5:1 via color/shadow alone.
- Keep copy edits minimal and faithful to the brief; preserve every user-supplied brand name, date, venue, and price verbatim.
- Every issue MUST be LOCALIZED with a canvas-pixel region, severity 0-1, concrete reason, and computationally actionable suggested_action.
- Score the CURRENT render 0-100 BEFORE your fixes. If the design is genuinely ship-ready (score >= 88 and every rubric dimension >= 8), return empty issues, patches, and scrims arrays.
Return ONLY valid JSON.`;

const CRITIC_RESPONSE_SCHEMA = {
  type: SchemaType.OBJECT,
  properties: {
    score: { type: SchemaType.NUMBER },
    summary: { type: SchemaType.STRING },
    rubric: {
      type: SchemaType.OBJECT,
      properties: {
        hierarchy: { type: SchemaType.NUMBER },
        contrast: { type: SchemaType.NUMBER },
        alignment: { type: SchemaType.NUMBER },
        balance: { type: SchemaType.NUMBER },
        visualImpact: { type: SchemaType.NUMBER },
      },
    },
    defects: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
    issues: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          issue: { type: SchemaType.STRING },
          region: {
            type: SchemaType.OBJECT,
            properties: {
              x: { type: SchemaType.NUMBER },
              y: { type: SchemaType.NUMBER },
              width: { type: SchemaType.NUMBER },
              height: { type: SchemaType.NUMBER },
            },
            required: ['x', 'y', 'width', 'height'],
          },
          severity: { type: SchemaType.NUMBER },
          reason: { type: SchemaType.STRING },
          suggested_action: { type: SchemaType.STRING },
          target_id: { type: SchemaType.STRING },
        },
        required: ['issue', 'region', 'severity', 'reason', 'suggested_action'],
      },
    },
    patches: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          id: { type: SchemaType.STRING },
          changes: {
            type: SchemaType.OBJECT,
            properties: {
              x: { type: SchemaType.NUMBER },
              y: { type: SchemaType.NUMBER },
              width: { type: SchemaType.NUMBER },
              height: { type: SchemaType.NUMBER },
              opacity: { type: SchemaType.NUMBER },
              fontSize: { type: SchemaType.NUMBER },
              fontWeight: { type: SchemaType.STRING },
              fontFamily: { type: SchemaType.STRING },
              textAlign: { type: SchemaType.STRING },
              letterSpacing: { type: SchemaType.NUMBER },
              lineHeight: { type: SchemaType.NUMBER },
              rotation: { type: SchemaType.NUMBER },
              zIndex: { type: SchemaType.NUMBER },
              color: { type: SchemaType.STRING },
              text: { type: SchemaType.STRING },
              shadow: {
                type: SchemaType.OBJECT,
                properties: {
                  color: { type: SchemaType.STRING },
                  blur: { type: SchemaType.NUMBER },
                  offsetX: { type: SchemaType.NUMBER },
                  offsetY: { type: SchemaType.NUMBER },
                },
              },
            },
          },
        },
        required: ['id', 'changes'],
      },
    },
    scrims: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          targetId: { type: SchemaType.STRING },
          color: { type: SchemaType.STRING },
          opacity: { type: SchemaType.NUMBER },
          padding: { type: SchemaType.NUMBER },
          borderRadius: { type: SchemaType.NUMBER },
        },
        required: ['targetId'],
      },
    },
    deleteLayerIds: {
      type: SchemaType.ARRAY,
      items: { type: SchemaType.STRING },
    },
  },
  required: ['score', 'defects', 'patches'],
};

/**
 * Safely deletes purely decorative clutter, redundant scrim boxes, or broken empty image layers
 * requested by the visual critic while strictly protecting primary headlines, hero visuals,
 * CTAs, locked layers, and full-bleed backgrounds.
 */
export function pruneClutterLayers(
  layers: Layer[],
  deleteLayerIds: unknown,
  canvasWidth: number,
  canvasHeight: number
): { layers: Layer[]; deletedIds: string[] } {
  if (!Array.isArray(deleteLayerIds) || deleteLayerIds.length === 0 || layers.length <= 2) {
    return { layers, deletedIds: [] };
  }
  const requested = new Set(
    deleteLayerIds
      .slice(0, 4)
      .map((id) => String(id || '').trim())
      .filter(Boolean)
  );
  if (requested.size === 0) {
    return { layers, deletedIds: [] };
  }

  const textLayers = layers.filter((l) => l.type === 'text' && l.visible !== false);
  const largestTextId = [...textLayers].sort(
    (a: any, b: any) => (Number(b.fontSize) || 0) - (Number(a.fontSize) || 0)
  )[0]?.id;

  const deletedIds: string[] = [];
  const nextLayers = layers.filter((layer: any) => {
    if (!requested.has(layer.id)) {
      return true;
    }
    if (layer.locked) {
      return true;
    }
    const role = String(layer.aiProvenance?.role || '').toLowerCase();
    const name = String(layer.name || '').toLowerCase();
    const isFullCanvas =
      (Number(layer.width) || 0) >= canvasWidth * 0.9 && (Number(layer.height) || 0) >= canvasHeight * 0.9;

    // Never delete primary headline, CTA layers, background stage, or populated hero images
    if (layer.id === largestTextId || role === 'cta' || /\bcta\b|button|headline|masthead/.test(name)) {
      return true;
    }
    if (role === 'background' || (isFullCanvas && !/scrim|glow|overlay/.test(name))) {
      return true;
    }
    if (layer.type === 'image') {
      const hasValidSrc = typeof layer.src === 'string' && layer.src.trim().length > 0;
      if (hasValidSrc && (role === 'hero-cutout' || !/placeholder|empty|broken/.test(name))) {
        return true;
      }
    }
    // Never delete non-empty user body text unless explicitly decorative placeholder
    if (layer.type === 'text') {
      const txt = String(layer.text || '').trim();
      if (txt.length > 0 && !/lorem\s+ipsum|placeholder/i.test(txt)) {
        return true;
      }
    }

    deletedIds.push(layer.id);
    return false;
  });

  return { layers: nextLayers, deletedIds };
}

export interface ContrastScrimDirective {
  targetId: string;
  color?: string;
  opacity?: number;
  padding?: number;
  borderRadius?: number;
}

const SAFE_FONT_FAMILY_PATTERN = /^[A-Za-z0-9\s,'"-]{2,64}$/;
const SAFE_COLOR_PATTERN =
  /^(#[0-9a-fA-F]{3,8}|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\))$/;

/** Whitelisted merge of one critic patch onto an existing layer (never mutates locked layers). */
export function applyCriticPatch(layer: Layer, changes: any): Layer {
  if (layer.locked || !changes || typeof changes !== 'object') {
    return layer;
  }
  const patched: any = { ...layer };
  const l = layer as any;

  const takeNumber = (key: string, min: number, max: number) => {
    const v = changes[key];
    if (typeof v === 'number' && isFinite(v)) {
      patched[key] = Math.max(min, Math.min(max, v));
    }
  };
  takeNumber('x', 0, Math.max(l.width || 0, 8192));
  takeNumber('y', 0, Math.max(l.height || 0, 8192));
  takeNumber('width', 4, 8192);
  takeNumber('height', 4, 8192);
  takeNumber('opacity', 0, 1);
  takeNumber('fontSize', 6, 1000);
  takeNumber('letterSpacing', -10, 40);
  takeNumber('lineHeight', 0.7, 3.0);
  takeNumber('rotation', -360, 360);
  takeNumber('zIndex', 0, 100);

  if (
    typeof changes.fontWeight === 'string' &&
    /^(100|200|300|400|500|600|700|800|900|normal|bold)$/.test(changes.fontWeight.trim())
  ) {
    patched.fontWeight = changes.fontWeight.trim();
  }
  if (
    layer.type === 'text' &&
    typeof changes.fontFamily === 'string' &&
    SAFE_FONT_FAMILY_PATTERN.test(changes.fontFamily.trim())
  ) {
    patched.fontFamily = changes.fontFamily.trim();
  }
  if (typeof changes.textAlign === 'string' && /^(left|center|right|justify)$/.test(changes.textAlign.trim())) {
    patched.textAlign = changes.textAlign.trim();
  }
  if (typeof changes.color === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(changes.color.trim())) {
    patched.color = changes.color.trim();
  }
  if (changes.shadow && typeof changes.shadow === 'object') {
    const rawColor = typeof changes.shadow.color === 'string' ? changes.shadow.color.trim() : 'rgba(0,0,0,0.45)';
    const color = SAFE_COLOR_PATTERN.test(rawColor) ? rawColor : 'rgba(0,0,0,0.45)';
    const blur =
      typeof changes.shadow.blur === 'number' && isFinite(changes.shadow.blur)
        ? Math.max(0, Math.min(80, changes.shadow.blur))
        : 16;
    const offsetX =
      typeof changes.shadow.offsetX === 'number' && isFinite(changes.shadow.offsetX)
        ? Math.max(-40, Math.min(40, changes.shadow.offsetX))
        : 0;
    const offsetY =
      typeof changes.shadow.offsetY === 'number' && isFinite(changes.shadow.offsetY)
        ? Math.max(-40, Math.min(40, changes.shadow.offsetY))
        : 4;
    const nextShadow = { color, blur, offsetX, offsetY };
    patched.shadow = nextShadow;
    if (layer.type === 'text') {
      patched.textShadow = nextShadow;
    }
  }
  // Text edits only on text layers, never emptying the string.
  if (layer.type === 'text' && typeof changes.text === 'string' && changes.text.trim()) {
    patched.text = changes.text.slice(0, 500);
  }
  return patched as Layer;
}

/**
 * Inserts non-destructive contrast scrim layers directly behind hard-to-read text layers,
 * deduplicating any existing scrim for the same target layer and clamping within canvas bounds.
 */
export function insertContrastScrims(
  layers: Layer[],
  scrims: ContrastScrimDirective[],
  canvasWidth: number,
  canvasHeight: number
): { layers: Layer[]; insertedCount: number } {
  if (!Array.isArray(scrims) || scrims.length === 0) {
    return { layers, insertedCount: 0 };
  }

  const nextLayers = [...layers];
  let insertedCount = 0;

  for (const directive of scrims.slice(0, 4)) {
    const targetId = String(directive?.targetId || '').trim();
    if (!targetId) {
      continue;
    }
    const scrimId = `critic-scrim-${targetId}`;
    if (nextLayers.some((l) => l.id === scrimId)) {
      continue;
    }
    const targetIdx = nextLayers.findIndex((l) => l.id === targetId);
    if (targetIdx < 0) {
      continue;
    }
    const target = nextLayers[targetIdx] as any;
    const pad =
      typeof directive.padding === 'number' && isFinite(directive.padding)
        ? Math.max(8, Math.min(64, Math.round(directive.padding)))
        : 20;
    const rawColor = typeof directive.color === 'string' ? directive.color.trim() : '#09090b';
    const color = /^#[0-9a-fA-F]{3,8}$/.test(rawColor) ? rawColor : '#09090b';
    const opacity =
      typeof directive.opacity === 'number' && isFinite(directive.opacity)
        ? Math.max(0.25, Math.min(0.88, directive.opacity))
        : 0.58;
    const cornerRadius =
      typeof directive.borderRadius === 'number' && isFinite(directive.borderRadius)
        ? Math.max(0, Math.min(64, Math.round(directive.borderRadius)))
        : 16;

    const tx = Number(target.x) || 0;
    const ty = Number(target.y) || 0;
    const tw = Math.max(40, Number(target.width) || 240);
    const th = Math.max(24, Number(target.height) || Math.round((Number(target.fontSize) || 36) * 1.4));

    const sx = Math.max(0, Math.round(tx - pad));
    const sy = Math.max(0, Math.round(ty - pad * 0.7));
    const sw = Math.min(canvasWidth - sx, Math.round(tw + pad * 2));
    const sh = Math.min(canvasHeight - sy, Math.round(th + pad * 1.4));

    const scrimLayer: any = {
      id: scrimId,
      type: 'rectangle',
      name: `Contrast Scrim (${target.name || 'Text'})`,
      x: sx,
      y: sy,
      width: Math.max(48, sw),
      height: Math.max(32, sh),
      rotation: 0,
      opacity,
      color,
      cornerRadius,
      locked: false,
      visible: true,
      zIndex: typeof target.zIndex === 'number' ? Math.max(0, target.zIndex - 0.5) : targetIdx,
    };

    nextLayers.splice(targetIdx, 0, scrimLayer as Layer);
    insertedCount += 1;
  }

  return { layers: nextLayers, insertedCount };
}

function describeLayerTree(layers: Layer[]): string {
  return [...layers]
    .sort((a, b) => ((a as any).zIndex ?? 0) - ((b as any).zIndex ?? 0))
    .map((l: any) => {
      const geom = `${Math.round(l.x)},${Math.round(l.y)} ${Math.round(l.width)}x${Math.round(l.height)}`;
      if (l.type === 'text') {
        const hasShadow = Boolean(l.shadow || l.textShadow);
        return `- [${l.id}] "${l.name || 'text'}" text @ ${geom} font="${l.fontFamily || 'Inter'}" weight=${l.fontWeight || '400'} fontSize=${l.fontSize} color=${l.color} shadow=${hasShadow} content="${String(l.text || '').replace(/"/g, "'")}"`;
      }
      if (l.type === 'image') {
        return `- [${l.id}] "${l.name || 'image'}" image @ ${geom} opacity=${l.opacity ?? 1} shadow=${Boolean(l.shadow)}`;
      }
      return `- [${l.id}] "${l.name || l.type}" ${l.type} @ ${geom} fill=${l.color || l.fill || 'gradient'} opacity=${l.opacity ?? 1}`;
    })
    .join('\n');
}

/**
 * Render → critique → patch, up to `passes` times. Temporal evaluation: every
 * pass records ΔQ vs the previous score, and the loop stops the moment the
 * repair curve plateaus (marginal improvement → 0), per VFLM. Fails soft: any
 * VLM or render error simply ends the loop with the layers as they are.
 */
export async function runVisualCritiqueLoop(
  inputLayers: Layer[],
  options: CritiqueOptions
): Promise<CritiquePassResult> {
  const maxPasses = Math.max(1, Math.min(3, options.passes ?? 1));
  let dynamicPassCap = maxPasses;
  const targetScore = options.targetScore ?? 85;
  let layers = inputLayers;
  let lastScore = 0;
  let lastRubric: FiveDimensionRubric | undefined;
  let triggeredRubricRefinement = false;
  const allDefects: string[] = [];
  const allIssues: CritiqueIssue[] = [];
  const history: CritiquePassRecord[] = [];
  let vlmSucceededOnce = false;

  const runDeterministicOfflineFallback = (pass: number) => {
    if (history.length > 0) {
      return;
    }
    recordCriticExecution('rule_fallback', selectIndependentJudgeModel(options.generatorModel));
    const lintReport = lintArtboardDesign({
      id: 'critic_fallback',
      name: 'Critic',
      x: 0,
      y: 0,
      width: options.canvasWidth,
      height: options.canvasHeight,
      backgroundColor: options.background || '#09090b',
      layers,
    });
    const fixMap = new Map<string, Record<string, any>>();
    lintReport.issues.forEach((issue) => {
      if (issue.autoFix?.patch) {
        fixMap.set(issue.layerId, { ...(fixMap.get(issue.layerId) || {}), ...issue.autoFix.patch });
      }
    });
    if (fixMap.size > 0) {
      layers = layers.map((l) => (fixMap.has(l.id) ? applyCriticPatch(l, fixMap.get(l.id)!) : l));
    }
    const postReport =
      fixMap.size > 0
        ? lintArtboardDesign({
            id: 'critic_fallback',
            name: 'Critic',
            x: 0,
            y: 0,
            width: options.canvasWidth,
            height: options.canvasHeight,
            backgroundColor: options.background || '#09090b',
            layers,
          })
        : lintReport;
    lastScore = Math.max(1, postReport.score);
    allDefects.push(...lintReport.issues.slice(0, 5).map((i) => i.message));
    history.push({ pass, score: lastScore, delta: null, patchesApplied: fixMap.size });
  };

  for (let pass = 1; pass <= dynamicPassCap; pass++) {
    if (options.signal?.aborted) {
      break;
    }
    let dataUrl: string;
    try {
      dataUrl = await renderLayersToDataUrl(layers, options.canvasWidth, options.canvasHeight, {
        background: options.background,
      });
    } catch (err) {
      log.warn(`[VisualCritic] Snapshot render failed (pass ${pass})`, String(err));
      runDeterministicOfflineFallback(pass);
      break;
    }
    const base64 = dataUrl.split(',')[1];
    if (!base64) {
      runDeterministicOfflineFallback(pass);
      break;
    }

    const passController = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const onAbort = () => passController?.abort();
    options.signal?.addEventListener('abort', onAbort, { once: true });
    const passTimeout = setTimeout(() => passController?.abort(), 18000);

    try {
      const intentBlock = options.intentContext
        ? `\n\nDESIGN INTENT GRAPH (judge against this — protected nodes must stay untouched):\n${options.intentContext.slice(0, 3500)}`
        : '';

      const independentJudgeModel = selectIndependentJudgeModel(options.generatorModel);
      const response = await callBackendGeminiAPI({
        modelName: independentJudgeModel,
        systemInstruction: CRITIC_SYSTEM_INSTRUCTION,
        signal: passController?.signal,
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema: CRITIC_RESPONSE_SCHEMA,
          temperature: 0.2,
        },
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `BRIEF: ${options.brief.slice(0, 800)}\nCANVAS: ${options.canvasWidth}x${options.canvasHeight}\nBACKGROUND: ${options.background || '#09090b'}${intentBlock}\n\nLAYER TREE (patch only these ids):\n${describeLayerTree(layers).slice(0, 6000)}\n\nThe image attached is the rendered design. Critique it and return your JSON.`,
              },
              { inlineData: { mimeType: 'image/jpeg', data: base64 } },
            ],
          },
        ],
      });
      clearTimeout(passTimeout);
      options.signal?.removeEventListener('abort', onAbort);

      const raw =
        (await (response as any)?.text) || (response as any)?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const parsed = safeParseJSON<any | null>(raw || 'null', null);
      if (!parsed || typeof parsed.score !== 'number') {
        runDeterministicOfflineFallback(pass);
        break;
      }

      lastScore = Math.round(parsed.score);
      vlmSucceededOnce = true;
      recordCriticExecution('vlm', independentJudgeModel);
      if (parsed.rubric && typeof parsed.rubric === 'object') {
        const r = parsed.rubric;
        lastRubric = {
          hierarchy: Number(r.hierarchy ?? lastScore / 10),
          contrast: Number(r.contrast ?? lastScore / 10),
          alignment: Number(r.alignment ?? lastScore / 10),
          balance: Number(r.balance ?? lastScore / 10),
          visualImpact: Number(r.visualImpact ?? lastScore / 10),
        };
      }
      const defects = Array.isArray(parsed.defects) ? parsed.defects.slice(0, 6).map(String) : [];
      const issues = normalizeIssues(parsed.issues, options.canvasWidth, options.canvasHeight);
      allDefects.push(...(defects.length ? defects : issues.map((i) => `${i.issue}: ${i.reason}`)));
      allIssues.push(...issues);

      const delta = history.length ? lastScore - history[history.length - 1].score : null;
      history.push({ pass, score: lastScore, delta, patchesApplied: 0 });
      options.onPass?.(pass, lastScore, defects);

      const anyDimBelowSeven = lastRubric && Object.values(lastRubric).some((v) => typeof v === 'number' && v < 7);
      if (anyDimBelowSeven && !triggeredRubricRefinement && dynamicPassCap < 3) {
        triggeredRubricRefinement = true;
        dynamicPassCap = Math.min(3, dynamicPassCap + 1);
      }

      // Temporal plateau: a previous repair that moved the needle by <= 2
      // points means another critique pass buys nothing — stop spending.
      if ((!anyDimBelowSeven && lastScore >= targetScore) || (delta !== null && delta <= 2 && pass > 1)) {
        break;
      }
      const hasDeletes = Array.isArray(parsed.deleteLayerIds) && parsed.deleteLayerIds.length > 0;
      const hasPatches = Array.isArray(parsed.patches) && parsed.patches.length > 0;
      const hasScrims = Array.isArray(parsed.scrims) && parsed.scrims.length > 0;
      if (!hasDeletes && !hasPatches && !hasScrims) {
        break;
      }

      let appliedCount = 0;
      if (hasDeletes) {
        const pruned = pruneClutterLayers(layers, parsed.deleteLayerIds, options.canvasWidth, options.canvasHeight);
        layers = pruned.layers;
        appliedCount += pruned.deletedIds.length;
      }
      if (hasPatches) {
        const byId = new Map(parsed.patches.map((p: any) => [String(p?.id ?? ''), p?.changes]));
        layers = layers.map((l) => {
          if (!byId.has(l.id) || l.locked) {
            return l;
          }
          const next = applyCriticPatch(l, byId.get(l.id));
          if (next !== l) {
            appliedCount += 1;
          }
          return next;
        });
      }
      if (hasScrims) {
        const scrimResult = insertContrastScrims(
          layers,
          parsed.scrims as ContrastScrimDirective[],
          options.canvasWidth,
          options.canvasHeight
        );
        layers = scrimResult.layers;
        appliedCount += scrimResult.insertedCount;
      }
      history[history.length - 1].patchesApplied = appliedCount;
    } catch (err) {
      clearTimeout(passTimeout);
      options.signal?.removeEventListener('abort', onAbort);
      if (options.signal?.aborted || (err as any)?.name === 'UserAbortError') {
        break;
      }
      log.warn(`[VisualCritic] Critique pass ${pass} failed`, String(err));
      runDeterministicOfflineFallback(pass);
      break;
    }
  }

  // Phase 5 #2: Always verify the 5-dimension aesthetic rubric before reveal;
  // if any dimension scores < 7/10, trigger one targeted surgical refinement pass automatically.
  const rubricEval = scoreDesignAestheticRubric(
    layers,
    { width: options.canvasWidth, height: options.canvasHeight },
    options.background || '#09090b'
  );
  if (rubricEval.needsTargetedRefinement) {
    const refined = applyRubricTargetedRefinement(layers, rubricEval);
    if (refined.appliedCount > 0) {
      layers = refined.layers;
      triggeredRubricRefinement = true;
      allDefects.push(rubricEval.summary);
    }
  }
  const postRubric = triggeredRubricRefinement
    ? scoreDesignAestheticRubric(
        layers,
        { width: options.canvasWidth, height: options.canvasHeight },
        options.background || '#09090b'
      )
    : rubricEval;

  return {
    layers,
    score: lastScore || postRubric.overallScore,
    defects: allDefects,
    passes: history.length,
    issues: allIssues,
    history,
    rubric: lastRubric || postRubric.dimensions,
    triggeredRubricRefinement,
    judgeModel: selectIndependentJudgeModel(options.generatorModel),
    criticSource: vlmSucceededOnce ? 'vlm' : 'rule_fallback',
    promptVersion: getPromptVersion('visual_critic'),
  };
}

export interface RenderedPixelAuditResult {
  score: number;
  negativeSpaceRatio: number;
  quadrantBalanceScore: number;
  renderedSnapshotReady: boolean;
  issues: string[];
}

/**
 * Offscreen 512px Rendered-Pixel & Spatial Balance Critique:
 * Renders the variant to a 512px snapshot (when DOM Canvas is available), measures
 * quadrant luminance balance + negative-space coverage, and combines with WCAG lint.
 */
export async function auditRenderedPixelBalance(
  layers: Layer[],
  canvasWidth: number,
  canvasHeight: number,
  backgroundColor = '#0B0B0D'
): Promise<RenderedPixelAuditResult> {
  const W = canvasWidth || 1080;
  const H = canvasHeight || 1350;
  const lint = lintArtboardDesign({
    id: 'pixel_audit',
    name: 'Pixel Audit',
    x: 0,
    y: 0,
    width: W,
    height: H,
    backgroundColor,
    layers,
  });

  // Compute occupied bounding-box coverage for negative space estimation
  const canvasArea = Math.max(1, W * H);
  const occupiedArea = layers
    .filter((l) => l.visible !== false && (l.opacity ?? 1) > 0.05)
    .reduce((sum, l: any) => {
      const lw = Math.min(W, Math.max(0, l.width || 120));
      const lh = Math.min(H, Math.max(0, l.height || 48));
      // Ignore full-bleed background rectangles when measuring foreground negative space
      if (lw >= W * 0.95 && lh >= H * 0.95) {
        return sum;
      }
      return sum + lw * lh;
    }, 0);
  const coverage = Math.min(1, occupiedArea / canvasArea);
  let renderedSnapshotReady = false;
  let negativeSpaceRatio = Number(Math.max(0, 1 - coverage).toFixed(2));
  let quadrantBalanceScore = 88;
  const issues: string[] = lint.issues.slice(0, 4).map((i) => i.message);

  try {
    const pixelMetrics = await Promise.race([
      analyzeRenderedCanvasPixels(layers, W, H, backgroundColor),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 1200)),
    ]);
    if (pixelMetrics && pixelMetrics.snapshotReady) {
      renderedSnapshotReady = true;
      negativeSpaceRatio = pixelMetrics.negativeSpaceRatio;
      quadrantBalanceScore = pixelMetrics.quadrantBalanceScore;
    }
  } catch {
    /* headless / JSDOM fallback uses geometric + WCAG lint metrics */
  }

  if (negativeSpaceRatio < 0.12) {
    issues.push('Canvas is visually overcrowded (<12% breathing room).');
    quadrantBalanceScore = Math.max(40, quadrantBalanceScore - 15);
  } else if (negativeSpaceRatio > 0.92 && layers.length > 0) {
    issues.push('Elements appear underscaled (>92% empty canvas).');
    quadrantBalanceScore = Math.max(40, quadrantBalanceScore - 10);
  }

  const combinedScore = Math.max(0, Math.min(100, Math.round(lint.score * 0.65 + quadrantBalanceScore * 0.35)));
  return {
    score: combinedScore,
    negativeSpaceRatio,
    quadrantBalanceScore: Math.max(0, quadrantBalanceScore),
    renderedSnapshotReady,
    issues,
  };
}

/** Validate/clamp the VLM's localized findings into our strict issue shape. */
function normalizeIssues(raw: unknown, canvasW: number, canvasH: number): CritiqueIssue[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const issues: CritiqueIssue[] = [];
  for (const item of raw.slice(0, 8)) {
    if (!item || typeof item !== 'object') {
      continue;
    }
    const r = item.region;
    if (!r || typeof r.x !== 'number' || typeof r.y !== 'number') {
      continue;
    }
    issues.push({
      issue: String(item.issue || 'unspecified').slice(0, 60),
      region: {
        x: Math.max(0, Math.min(canvasW, Math.round(r.x))),
        y: Math.max(0, Math.min(canvasH, Math.round(r.y))),
        width: Math.max(1, Math.min(canvasW, Math.round(typeof r.width === 'number' ? r.width : 50))),
        height: Math.max(1, Math.min(canvasH, Math.round(typeof r.height === 'number' ? r.height : 50))),
      },
      severity: Math.max(0, Math.min(1, typeof item.severity === 'number' ? item.severity : 0.5)),
      reason: String(item.reason || '').slice(0, 300),
      suggestedAction: String(item.suggested_action || item.suggestedAction || '').slice(0, 300),
      targetId: typeof item.target_id === 'string' && item.target_id ? item.target_id : undefined,
    });
    if (issues.length >= 6) {
      break;
    }
  }
  return issues;
}
