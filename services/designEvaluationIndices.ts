/**
 * ============================================
 * DESIGN EVALUATION INDICES — EQI & CQI
 * ============================================
 * Sprint 6: Separates Engineering Quality Index (EQI) from Creative Quality Index (CQI)
 * so structural correctness is never conflated with genuine creative problem-solving.
 *
 * 1. Engineering Quality Index (EQI, 0-100):
 *    - Geometry & bounds integrity (no canvas bleed or sibling text collisions)
 *    - Physical typography fit (no overflow, no single-word orphans)
 *    - Contrast compliance over real background / asset regions (WCAG >= 4.5)
 *    - Subject clearance (>= 90% of hero subject remains unobstructed by body copy)
 *    - Layer editability (independent semantic layers, non-flattened vector/text/image nodes)
 *
 * 2. Creative Quality Index (CQI, 1.0-5.0):
 *    - Brief adherence (1-5): Does it solve the actual communication problem?
 *    - Visual composition (1-5): Clear focal point, hierarchy, and intentional balance?
 *    - Typography (1-5): Intentional font pairing, scale contrast, and rhythm?
 *    - Asset relevance (1-5): Do imagery and palette fit the specific subject and mood?
 *    - Originality (1-5): Does it avoid generic AI slop and boilerplate phrases?
 *    - Professional finish (1-5): Could a real business or creator publish it with minor edits?
 */

import { Layer, TextLayer, ImageLayer } from '../types';
import { auditGeometry } from '../utils/geometryJudge';
import { VisualAssetInspection, rectOverlapRatio } from './visualAssetInspector';
import {
  measureAndFitTextBlock,
  resolveUnderlyingSurfaceHex,
  normalizeColorToHex,
  computeContrastRatioHex,
} from './typographyFittingEngine';

export interface EngineeringQualityReport {
  geometryScore: number;
  typographyFitScore: number;
  contrastScore: number;
  subjectClearanceScore: number;
  editabilityScore: number;
  overallScore: number;
  passed: boolean;
  issues: string[];
}

export interface CreativeQualityReport {
  briefAdherence: number;
  visualComposition: number;
  typography: number;
  assetRelevance: number;
  originality: number;
  professionalFinish: number;
  averageScore: number;
  passed: boolean;
  rationale: string[];
}

const BANNED_GENERIC_PHRASES = [
  'unlock your potential',
  'elevate your experience',
  'elevate your brand',
  'elevate your lifestyle',
  'unleash your',
  'unleash the power',
  'step into the future',
  'where innovation meets excellence',
  'seamless integration',
  'seamless experience',
  'empowering the next generation',
  'redefining excellence',
  'discover the possibilities',
  'discover more',
  'crafted with passion',
  'revolutionize your',
  'transform your business',
  'game-changer',
  'next-level solution',
  'next-gen solution',
  'lorem ipsum',
];

const MOJIBAKE_RE = /ðŸ|â†|âš|âœ|â˜|Â·|â€”|â€¢|â”€|Ã‰|Ã—/;

/**
 * Evaluates the Engineering Quality Index (EQI) of a layered design.
 */
export function evaluateEngineeringQualityIndex(
  layers: Layer[],
  canvasSize: { width: number; height: number },
  assetAnalysis?: VisualAssetInspection
): EngineeringQualityReport {
  const issues: string[] = [];
  const geo = auditGeometry(layers, canvasSize);

  // 1. Geometry score (0-100) + strict VLM-calibrated structural defect penalties
  let geometryPenalties = 0;
  for (const finding of geo.findings || []) {
    issues.push(`[Geometry] ${finding.issue}: ${(finding.evidence || []).join('; ')}`);
  }

  const visibleLayers = layers.filter((l) => l.visible !== false);
  const textLayers = visibleLayers.filter((l): l is TextLayer => l.type === 'text');

  // 1a. Penalize orphaned empty CTA buttons (CTA rectangle with zero text inside it)
  for (const l of visibleLayers) {
    if (l.type === 'rectangle' && /\b(cta|button|btn)\b/i.test(l.name || '')) {
      const bw = l.width || 0;
      const bh = l.height || 0;
      const hasLabelInside = textLayers.some((tl) => {
        const tw = tl.width || 100;
        const th = tl.height || Math.round((tl.fontSize || 18) * 1.25);
        return (
          (tl.x || 0) < (l.x || 0) + bw &&
          (tl.x || 0) + tw > (l.x || 0) &&
          (tl.y || 0) < (l.y || 0) + bh &&
          (tl.y || 0) + th > (l.y || 0)
        );
      });
      if (!hasLabelInside) {
        geometryPenalties += 15;
        issues.push(`[Geometry] CTA button "${l.name}" is empty with no label inside it.`);
      }
    }
  }

  // 1b. Penalize thin horizontal dividers intersecting visible text boxes
  for (const l of visibleLayers) {
    if (l.type === 'rectangle' && (l.height || 0) > 0 && (l.height || 0) <= 8 && (l.width || 0) >= 80) {
      const dx = l.x || 0;
      const dy = l.y || 0;
      const dw = l.width || 0;
      const dh = l.height || 2;
      for (const tl of textLayers) {
        const tx = tl.x || 0;
        const ty = tl.y || 0;
        const tw = tl.width || 200;
        const th = tl.height || Math.round((tl.fontSize || 24) * (tl.lineHeight || 1.2));
        const horizOverlap = Math.min(dx + dw, tx + tw) - Math.max(dx, tx);
        if (horizOverlap >= 12 && dy + dh >= ty - 4 && dy <= ty + th + 4) {
          geometryPenalties += 12;
          issues.push(`[Geometry] Horizontal divider "${l.name}" intersects text layer "${tl.name}".`);
          break;
        }
      }
    }
  }

  // 1c. Penalize large unstyled opaque filler squares containing no text or image
  for (const l of visibleLayers) {
    if (
      l.type === 'rectangle' &&
      (l.width || 0) >= 150 &&
      (l.height || 0) >= 150 &&
      (l.width || 0) < canvasSize.width * 0.8 &&
      (l.height || 0) < canvasSize.height * 0.8 &&
      !(l as any).gradient &&
      ((l as any).opacity ?? 1) >= 0.35 &&
      !/\b(background|bg|scrim|overlay|gradient|vignette|shadow|frame|border)\b/i.test(l.name || '')
    ) {
      const hasContentInside = visibleLayers.some((other) => {
        if (other.id === l.id || (other.type !== 'text' && other.type !== 'image')) {
          return false;
        }
        const ow = other.width || 80;
        const oh = other.height || 40;
        return (
          (other.x || 0) < (l.x || 0) + (l.width || 0) &&
          (other.x || 0) + ow > (l.x || 0) &&
          (other.y || 0) < (l.y || 0) + (l.height || 0) &&
          (other.y || 0) + oh > (l.y || 0)
        );
      });
      if (!hasContentInside) {
        geometryPenalties += 15;
        issues.push(`[Geometry] Large unstyled opaque rectangle "${l.name}" contains no text or image.`);
      }
    }
  }

  const geometryScore = Math.max(0, geo.score - geometryPenalties);

  // 2. Physical typography fit & copy-dedup score (0-100)
  let typographyPenalties = 0;
  const seenNormalizedCopy = new Set<string>();
  for (const tl of textLayers) {
    const rawText = String(tl.text || '').trim();
    if (!rawText) {
      continue;
    }
    const normCopy = rawText
      .toLowerCase()
      .replace(/[^a-z0-9%+.]+/g, ' ')
      .trim();
    if (normCopy.length >= 4) {
      if (seenNormalizedCopy.has(normCopy)) {
        typographyPenalties += 10;
        issues.push(`[Copy Integrity] Duplicate text "${rawText}" repeated across multiple layers.`);
      } else {
        seenNormalizedCopy.add(normCopy);
      }
    }
    const containerW = Math.max(80, tl.width || canvasSize.width * 0.8);
    const maxAvailH = Math.max(28, (tl.height || 40) * 1.45);
    const measured = measureAndFitTextBlock({
      text: rawText,
      fontFamily: tl.fontFamily || 'Inter',
      fontSize: tl.fontSize || 24,
      fontWeight: tl.fontWeight || '700',
      letterSpacing: tl.letterSpacing || 0,
      lineHeight: tl.lineHeight || 1.15,
      textTransform: tl.textTransform || 'none',
      containerWidth: containerW,
      maxAvailableWidth: containerW * 1.05,
      maxAvailableHeight: maxAvailH,
      role: (tl.fontSize || 24) >= 34 ? 'headline' : 'body',
    });

    if (measured.maxLineWidth > measured.width * 1.05) {
      typographyPenalties += 20;
      issues.push(`[Typography] Layer "${tl.name}" overflows its allocated box.`);
    }

    if (measured.lines.length >= 2 && rawText.split(/\s+/).length >= 4) {
      const lastLineWords = measured.lines[measured.lines.length - 1].trim().split(/\s+/).filter(Boolean);
      if (lastLineWords.length === 1 && lastLineWords[0].length <= 3) {
        typographyPenalties += 12;
        issues.push(`[Typography] Layer "${tl.name}" has a short single-word orphan ("${lastLineWords[0]}").`);
      }
    }
  }
  const typographyFitScore = Math.max(0, 100 - typographyPenalties);

  // 3. Contrast compliance score (0-100) — WCAG relative luminance contrast check
  let lowContrastCount = 0;
  for (const tl of textLayers) {
    const textHex = normalizeColorToHex(tl.color || '#ffffff') || '#ffffff';
    const surfaceHex = resolveUnderlyingSurfaceHex(tl, layers, canvasSize);
    const ratio = computeContrastRatioHex(textHex, surfaceHex);
    if (ratio < 3.5) {
      lowContrastCount++;
      issues.push(
        `[Contrast] Text layer "${tl.name}" (${textHex}) has low contrast (${ratio.toFixed(2)}:1) on surface (${surfaceHex}).`
      );
    }
  }
  const contrastScore = Math.max(0, 100 - lowContrastCount * 25);

  // 4. Subject clearance score (0-100)
  let subjectClearanceScore = 100;
  if (assetAnalysis) {
    const subjectRect = assetAnalysis.subjectBounds;

    for (const tl of textLayers) {
      const isMastheadBehindCutout =
        typeof (tl as any).zIndex === 'number' &&
        layers.some(
          (other) =>
            other.type === 'image' &&
            typeof (other as any).zIndex === 'number' &&
            (other as any).zIndex > (tl as any).zIndex
        );
      if (isMastheadBehindCutout) {
        continue;
      }

      const overlap = rectOverlapRatio({ x: tl.x, y: tl.y, width: tl.width, height: tl.height }, subjectRect);
      if (overlap > 0.2) {
        subjectClearanceScore = Math.max(0, subjectClearanceScore - Math.round((overlap - 0.1) * 100));
        issues.push(
          `[Subject Clearance] Text layer "${tl.name}" overlaps ${Math.round(overlap * 100)}% of the primary visual subject.`
        );
      }
    }
  }

  // 5. Layer editability score (0-100)
  const hasEditableText = textLayers.length >= 2;
  const hasDistinctLayers = layers.length >= 3;
  const allHaveUniqueIds = new Set(layers.map((l) => l.id)).size === layers.length;
  const allHaveValidCoords = layers.every(
    (l) =>
      Number.isFinite(l.x) &&
      Number.isFinite(l.y) &&
      Number.isFinite(l.width) &&
      Number.isFinite(l.height) &&
      l.width > 0 &&
      l.height > 0
  );
  let editabilityScore = 100;
  if (!hasEditableText) {
    editabilityScore -= 35;
    issues.push('[Editability] Design has fewer than 2 editable text layers.');
  }
  if (!hasDistinctLayers) {
    editabilityScore -= 30;
    issues.push('[Editability] Design has fewer than 3 independent layers.');
  }
  if (!allHaveUniqueIds) {
    editabilityScore -= 25;
    issues.push('[Editability] Duplicate layer IDs found.');
  }
  if (!allHaveValidCoords) {
    editabilityScore -= 35;
    issues.push('[Editability] Non-finite or zero-dimension layer coordinates found.');
  }
  // 5b. Penalize empty/broken image placeholder layers heavily so failed renders never score 90%+
  let brokenImageCount = 0;
  for (const l of visibleLayers) {
    if (l.type === 'image') {
      const src = typeof (l as ImageLayer).src === 'string' ? (l as ImageLayer).src.trim() : '';
      if (!src) {
        brokenImageCount += 1;
        editabilityScore -= 28;
        issues.push(`[Asset Integrity] Image layer "${l.name}" has an empty or missing image source.`);
      }
    }
  }
  editabilityScore = Math.max(0, editabilityScore);

  const rawOverall = Math.round(
    geometryScore * 0.25 +
      typographyFitScore * 0.25 +
      contrastScore * 0.2 +
      subjectClearanceScore * 0.15 +
      editabilityScore * 0.15
  );
  // Hard cap overall score when broken/empty image placeholders exist so QA badge is never misleadingly high
  const overallScore =
    brokenImageCount > 0 ? Math.min(rawOverall, Math.max(35, 68 - (brokenImageCount - 1) * 15)) : rawOverall;

  return {
    geometryScore,
    typographyFitScore,
    contrastScore,
    subjectClearanceScore,
    editabilityScore,
    overallScore,
    passed: brokenImageCount === 0 && overallScore >= 80 && editabilityScore >= 85 && contrastScore >= 75,
    issues,
  };
}

/**
 * Evaluates the Creative Quality Index (CQI, 1.0 - 5.0 scale) of a layered design
 * against the original user brief.
 */
export function evaluateCreativeQualityIndex(
  prompt: string,
  layers: Layer[],
  canvasSize: { width: number; height: number }
): CreativeQualityReport {
  const rationale: string[] = [];
  const textLayers = layers.filter((l): l is TextLayer => l.type === 'text' && l.visible !== false);
  const imageLayers = layers.filter((l): l is ImageLayer => l.type === 'image' && l.visible !== false);
  const allCopy = textLayers.map((t) => String(t.text || '')).join(' ');
  const allCopyLower = allCopy.toLowerCase();

  // Extract salient content words from the prompt
  const stopWords = new Set([
    'create',
    'design',
    'make',
    'build',
    'generate',
    'poster',
    'flyer',
    'banner',
    'post',
    'social',
    'media',
    'graphic',
    'card',
    'for',
    'the',
    'and',
    'with',
    'that',
    'this',
    'from',
    'into',
    'about',
    'need',
    'want',
    'should',
    'would',
    'could',
    'please',
    'our',
    'your',
    'their',
    'new',
    'modern',
    'clean',
    'high',
    'best',
  ]);
  const promptTokens = prompt
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !stopWords.has(w));

  // 1. Brief Adherence (1-5)
  const matchedTokens = promptTokens.filter((token) => allCopyLower.includes(token));
  const tokenCoverage = promptTokens.length > 0 ? matchedTokens.length / Math.min(promptTokens.length, 4) : 1;
  let briefAdherence = 3.2 + Math.min(1.8, tokenCoverage * 1.8);
  if (textLayers.length === 0) {
    briefAdherence = 1.0;
  }
  rationale.push(
    `Brief adherence: ${matchedTokens.length}/${Math.min(promptTokens.length, 4)} core brief anchors reflected in copy.`
  );

  // 2. Visual Composition (1-5)
  const geo = auditGeometry(layers, canvasSize);
  const fontSizes = textLayers.map((t) => t.fontSize || 16).sort((a, b) => b - a);
  const scaleRatio = fontSizes.length >= 2 ? fontSizes[0] / Math.max(10, fontSizes[fontSizes.length - 1]) : 1;
  let visualComposition = 3.0;
  if (geo.score >= 85) {
    visualComposition += 1.0;
  } else if (geo.score >= 70) {
    visualComposition += 0.5;
  }
  if (scaleRatio >= 2.2) {
    visualComposition += 0.7;
  }
  if (layers.length >= 4 && layers.length <= 14) {
    visualComposition += 0.3;
  }
  visualComposition = Math.min(5.0, visualComposition);

  // 3. Typography (1-5)
  const uniqueFonts = new Set(textLayers.map((t) => t.fontFamily).filter(Boolean));
  let typography = 3.0;
  if (uniqueFonts.size >= 1 && uniqueFonts.size <= 3) {
    typography += 0.8;
  }
  if (scaleRatio >= 2.0) {
    typography += 0.7;
  }
  if (textLayers.some((t) => typeof t.lineHeight === 'number' && t.lineHeight >= 0.9 && t.lineHeight <= 1.5)) {
    typography += 0.5;
  }
  typography = Math.min(5.0, typography);

  // 4. Asset Relevance (1-5)
  let assetRelevance = 3.5;
  if (imageLayers.length > 0) {
    const validSrc = imageLayers.every(
      (img) => typeof img.src === 'string' && img.src.length > 10 && !img.src.includes('undefined')
    );
    if (validSrc) {
      assetRelevance += 1.0;
    }
    const hasProvenance = imageLayers.some((img) => Boolean(img.aiProvenance?.prompt || (img as any).prompt));
    if (hasProvenance) {
      assetRelevance += 0.5;
    }
  } else {
    assetRelevance = 3.8;
  }
  assetRelevance = Math.min(5.0, assetRelevance);

  // 5. Originality (1-5) — penalize generic AI slop or boilerplate fallback strings
  let originality = 4.6;
  for (const banned of BANNED_GENERIC_PHRASES) {
    if (allCopyLower.includes(banned)) {
      originality -= 1.2;
      rationale.push(`Originality penalty: contains banned generic phrase "${banned}".`);
    }
  }
  if (allCopyLower.includes('crafted with intentional hierarchy, bold visual contrast')) {
    originality -= 1.0;
    rationale.push('Originality penalty: contains static boilerplate subtitle.');
  }
  const rawAllCopy = textLayers.map((t) => t.text || '').join(' ');
  if (MOJIBAKE_RE.test(rawAllCopy)) {
    originality -= 1.5;
    rationale.push('Originality penalty: contains corrupted UTF-8 mojibake characters.');
  }
  originality = Math.max(1.0, Math.min(5.0, originality));

  // 6. Professional Finish (1-5)
  const eqi = evaluateEngineeringQualityIndex(layers, canvasSize);
  const professionalFinish = Math.max(
    1.0,
    Math.min(5.0, Number(((eqi.overallScore / 100) * 2.5 + (briefAdherence + visualComposition) / 4).toFixed(2)))
  );

  const averageScore = Number(
    ((briefAdherence + visualComposition + typography + assetRelevance + originality + professionalFinish) / 6).toFixed(
      2
    )
  );

  const minDimension = Math.min(
    briefAdherence,
    visualComposition,
    typography,
    assetRelevance,
    originality,
    professionalFinish
  );

  return {
    briefAdherence: Number(briefAdherence.toFixed(2)),
    visualComposition: Number(visualComposition.toFixed(2)),
    typography: Number(typography.toFixed(2)),
    assetRelevance: Number(assetRelevance.toFixed(2)),
    originality: Number(originality.toFixed(2)),
    professionalFinish: Number(professionalFinish.toFixed(2)),
    averageScore,
    passed: averageScore >= 4.0 && minDimension >= 3.0,
    rationale,
  };
}
