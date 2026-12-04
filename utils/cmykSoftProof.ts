import { Artboard, Layer, ShapeLayer, TextLayer } from '../types';
import {
  isWithinCMYKGamut,
  getCMYKGamutWarning,
  getClosestCMYKSafeColor,
  parseColor,
  rgbToCMYK,
  rgbToHex,
  estimateInkCoverage,
  getInkCoverageWarning,
} from './colorUtils';
import { colorManagement, GAMUT_DELTA_E_WARNING } from '../services/colorManagement';

export type CmykFindingProperty =
  | 'color'
  | 'stroke'
  | 'background'
  | 'gradient-start'
  | 'gradient-end'
  | 'gradient-stop';

export interface CmykGamutFinding {
  layerId: string;
  layerName: string;
  property: CmykFindingProperty;
  hex: string;
  safeHex: string;
  severity: 'warning' | 'critical';
  tac: number;
  reason: string;
  gradientStopIndex?: number;
}

export interface CmykSoftProofReport {
  artboardId: string;
  findings: CmykGamutFinding[];
  outOfGamutLayerIds: string[];
  criticalCount: number;
  warningCount: number;
}

function isInspectableHexColor(color: unknown): color is string {
  if (typeof color !== 'string') {
    return false;
  }
  const c = color.trim().toLowerCase();
  return (
    c !== '' &&
    c !== 'transparent' &&
    c !== 'none' &&
    c !== 'frame-placeholder' &&
    !c.startsWith('linear-gradient') &&
    !c.startsWith('radial-gradient')
  );
}

function resolveSafeCmykHex(colorStr: string): string {
  let { r, g, b } = parseColor(getClosestCMYKSafeColor(colorStr));

  for (let i = 0; i < 24; i++) {
    const candidate = rgbToHex(r, g, b);
    const tacWarn = getInkCoverageWarning(estimateInkCoverage(rgbToCMYK(r, g, b)));
    if (isWithinCMYKGamut(candidate) && !tacWarn) {
      return candidate;
    }

    if (!isWithinCMYKGamut(candidate)) {
      const avg = (r + g + b) / 3;
      r = Math.max(0, Math.min(214, Math.round(r + (avg - r) * 0.18)));
      g = Math.max(0, Math.min(214, Math.round(g + (avg - g) * 0.18)));
      b = Math.max(0, Math.min(205, Math.round(b + (avg - b) * 0.18)));
    } else {
      r = Math.min(245, Math.round(r + (245 - r) * 0.15));
      g = Math.min(245, Math.round(g + (245 - g) * 0.15));
      b = Math.min(245, Math.round(b + (245 - b) * 0.15));
    }
  }

  return rgbToHex(r, g, b);
}

function inspectColorValue(
  layerId: string,
  layerName: string,
  property: CmykFindingProperty,
  colorStr: string,
  gradientStopIndex?: number
): CmykGamutFinding | null {
  const rgbVal = parseColor(colorStr);

  if (colorManagement.isIccActive()) {
    const check = colorManagement.checkGamutRgb(rgbVal.r, rgbVal.g, rgbVal.b);
    if (check.inGamut) {
      return null;
    }

    const safeHex = rgbToHex(check.proofedRgb.r, check.proofedRgb.g, check.proofedRgb.b);
    const reasons: string[] = [];
    if (check.deltaE >= GAMUT_DELTA_E_WARNING) {
      reasons.push(`Out of ${check.profileName} ICC gamut (dE00 ${check.deltaE.toFixed(1)})`);
    }
    if (check.tac > check.tacLimit) {
      reasons.push(`High ink coverage (${check.tac}% TAC > ${check.tacLimit}%)`);
    }

    return {
      layerId,
      layerName,
      property,
      hex: colorStr,
      safeHex,
      severity: check.severity || 'warning',
      tac: check.tac,
      reason: reasons.join('; '),
      ...(gradientStopIndex !== undefined ? { gradientStopIndex } : {}),
    };
  }

  const cmyk = rgbToCMYK(rgbVal.r, rgbVal.g, rgbVal.b);
  const tac = estimateInkCoverage(cmyk);
  const tacWarn = getInkCoverageWarning(tac);
  const withinGamut = isWithinCMYKGamut(colorStr);
  const gamutWarn = getCMYKGamutWarning(colorStr);

  if (withinGamut && !tacWarn) {
    return null;
  }

  const severity: 'warning' | 'critical' = gamutWarn === 'critical' || tacWarn === 'critical' ? 'critical' : 'warning';
  const safeHex = resolveSafeCmykHex(colorStr);
  const reasons: string[] = [];
  if (!withinGamut) {
    reasons.push('Out of FOGRA39 gamut (neon/saturated RGB shifts in print)');
  }
  if (tacWarn) {
    reasons.push(`High ink coverage (${tac}% TAC)`);
  }

  return {
    layerId,
    layerName,
    property,
    hex: colorStr,
    safeHex,
    severity,
    tac,
    reason: reasons.join('; '),
    ...(gradientStopIndex !== undefined ? { gradientStopIndex } : {}),
  };
}

export function auditArtboardCmykGamut(
  artboard: Artboard | undefined,
  canvasBackgroundColor: string
): CmykSoftProofReport {
  if (!artboard) {
    return {
      artboardId: 'none',
      findings: [],
      outOfGamutLayerIds: [],
      criticalCount: 0,
      warningCount: 0,
    };
  }

  const findings: CmykGamutFinding[] = [];
  const bgColor = artboard.backgroundColor || canvasBackgroundColor;
  if (isInspectableHexColor(bgColor)) {
    const bgFinding = inspectColorValue(artboard.id, artboard.name || 'Artboard Background', 'background', bgColor);
    if (bgFinding) {
      findings.push(bgFinding);
    }
  }

  for (const layer of artboard.layers || []) {
    if (layer.visible === false || layer.type === 'image' || layer.type === 'adjustment' || layer.type === 'group') {
      continue;
    }

    const layerName =
      layer.name || (layer.type === 'text' ? (layer as TextLayer).text?.slice(0, 24) || 'Text' : 'Shape');

    if (layer.type === 'text') {
      const tl = layer as TextLayer;
      if (isInspectableHexColor(tl.color)) {
        const finding = inspectColorValue(tl.id, layerName, 'color', tl.color);
        if (finding) {
          findings.push(finding);
        }
      }
      if (tl.gradient?.enabled) {
        if (isInspectableHexColor(tl.gradient.startColor)) {
          const startFinding = inspectColorValue(tl.id, layerName, 'gradient-start', tl.gradient.startColor);
          if (startFinding) {
            findings.push(startFinding);
          }
        }
        if (isInspectableHexColor(tl.gradient.endColor)) {
          const endFinding = inspectColorValue(tl.id, layerName, 'gradient-end', tl.gradient.endColor);
          if (endFinding) {
            findings.push(endFinding);
          }
        }
      }
      if (tl.stroke && tl.stroke.width > 0 && isInspectableHexColor(tl.stroke.color)) {
        const strokeFinding = inspectColorValue(tl.id, layerName, 'stroke', tl.stroke.color);
        if (strokeFinding) {
          findings.push(strokeFinding);
        }
      }
    } else {
      const sl = layer as ShapeLayer;
      if (!sl.imageFill?.src && !sl.backgroundImage && isInspectableHexColor(sl.color)) {
        const finding = inspectColorValue(sl.id, layerName, 'color', sl.color);
        if (finding) {
          findings.push(finding);
        }
      }
      if (sl.gradient?.enabled && Array.isArray(sl.gradient.colors)) {
        sl.gradient.colors.forEach((stop, stopIdx) => {
          if (isInspectableHexColor(stop?.color)) {
            const stopFinding = inspectColorValue(sl.id, layerName, 'gradient-stop', stop.color, stopIdx);
            if (stopFinding) {
              findings.push(stopFinding);
            }
          }
        });
      }
      if (sl.stroke && sl.stroke.width > 0 && isInspectableHexColor(sl.stroke.color)) {
        const strokeFinding = inspectColorValue(sl.id, layerName, 'stroke', sl.stroke.color);
        if (strokeFinding) {
          findings.push(strokeFinding);
        }
      }
    }
  }

  const outOfGamutLayerIds = Array.from(
    new Set(findings.filter((f) => f.property !== 'background').map((f) => f.layerId))
  );

  return {
    artboardId: artboard.id,
    findings,
    outOfGamutLayerIds,
    criticalCount: findings.filter((f) => f.severity === 'critical').length,
    warningCount: findings.filter((f) => f.severity === 'warning').length,
  };
}

export function buildCmykSafeLayerPatches(
  report: CmykSoftProofReport,
  layers: Layer[]
): Array<{ id: string; changes: Partial<Layer> }> {
  const layerMap = new Map(layers.map((l) => [l.id, l]));
  const patchesById = new Map<string, Partial<Layer>>();

  for (const finding of report.findings) {
    if (finding.property === 'background') {
      continue;
    }
    const existing = patchesById.get(finding.layerId) || {};
    const origLayer = layerMap.get(finding.layerId);
    if (finding.property === 'color') {
      patchesById.set(finding.layerId, { ...existing, color: finding.safeHex } as Partial<Layer>);
    } else if (finding.property === 'stroke') {
      if (origLayer?.stroke) {
        patchesById.set(finding.layerId, {
          ...existing,
          stroke: { ...origLayer.stroke, color: finding.safeHex },
        });
      }
    } else if (finding.property === 'gradient-start' || finding.property === 'gradient-end') {
      const baseTextGrad =
        ((existing as Partial<TextLayer>).gradient as TextLayer['gradient']) ||
        (origLayer as TextLayer | undefined)?.gradient;
      if (baseTextGrad) {
        patchesById.set(finding.layerId, {
          ...existing,
          gradient: {
            ...baseTextGrad,
            ...(finding.property === 'gradient-start'
              ? { startColor: finding.safeHex }
              : { endColor: finding.safeHex }),
          },
        } as Partial<Layer>);
      }
    } else if (finding.property === 'gradient-stop' && finding.gradientStopIndex !== undefined) {
      const baseShapeGrad =
        ((existing as Partial<ShapeLayer>).gradient as ShapeLayer['gradient']) ||
        (origLayer as ShapeLayer | undefined)?.gradient;
      if (baseShapeGrad && Array.isArray(baseShapeGrad.colors)) {
        const nextColors = baseShapeGrad.colors.map((stop, idx) =>
          idx === finding.gradientStopIndex ? { ...stop, color: finding.safeHex } : stop
        );
        patchesById.set(finding.layerId, {
          ...existing,
          gradient: {
            ...baseShapeGrad,
            colors: nextColors,
          },
        } as Partial<Layer>);
      }
    }
  }

  return Array.from(patchesById.entries()).map(([id, changes]) => ({ id, changes }));
}
