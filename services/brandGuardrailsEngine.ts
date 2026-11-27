/**
 * True Design-System Brand Guardrails Engine
 * Enforces Brand Voice, Forbidden Words, Forbidden Colors, Product Cutout Vault references,
 * and Locked Logo Safe Zones across AI generations and Omnichannel Campaign multiplication.
 */

import { Artboard, BrandKit, BrandLogoSafeZone, Layer } from '../types';

export interface BrandGuardrailViolation {
  code: 'forbidden_word' | 'forbidden_color' | 'logo_safe_zone_collision';
  layerId?: string;
  layerName?: string;
  detail: string;
  autoRepaired: boolean;
}

export interface BrandGuardrailAuditResult {
  passed: boolean;
  violations: BrandGuardrailViolation[];
  score: number; // 0..100
}

export interface SafeZoneRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function computeLogoSafeZoneRect(
  canvasWidth: number,
  canvasHeight: number,
  safeZone: BrandLogoSafeZone
): SafeZoneRect {
  const pad = Math.max(12, safeZone.paddingPx || 32);
  const w = Math.max(60, Math.round(canvasWidth * Math.min(0.4, Math.max(0.08, safeZone.maxWidthRatio || 0.2))));
  const h = Math.max(40, Math.round(w * 0.45));

  switch (safeZone.corner) {
    case 'top-right':
      return { x: canvasWidth - pad - w, y: pad, width: w, height: h };
    case 'bottom-left':
      return { x: pad, y: canvasHeight - pad - h, width: w, height: h };
    case 'bottom-right':
      return { x: canvasWidth - pad - w, y: canvasHeight - pad - h, width: w, height: h };
    case 'top-left':
    default:
      return { x: pad, y: pad, width: w, height: h };
  }
}

function rectsOverlap(a: SafeZoneRect, b: SafeZoneRect): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

function normalizeColorToken(color?: string): string {
  return (color || '').trim().toLowerCase();
}

function isColorForbidden(hexOrName: string | undefined, forbiddenColors: string[]): boolean {
  if (!hexOrName || forbiddenColors.length === 0) {
    return false;
  }
  const normalized = normalizeColorToken(hexOrName);
  return forbiddenColors.some((fc) => {
    const token = normalizeColorToken(fc);
    if (!token) {
      return false;
    }
    return normalized === token || normalized.includes(token);
  });
}

function isLogoLayer(layer: Layer): boolean {
  return /logo|wordmark|monogram|brand\s*mark/i.test(layer.name || '');
}

/**
 * Audits an artboard against a BrandKit's guardrails without mutating it.
 */
export function auditArtboardAgainstBrandKit(
  artboard: Artboard,
  brandKit?: BrandKit | null
): BrandGuardrailAuditResult {
  if (!brandKit) {
    return { passed: true, violations: [], score: 100 };
  }

  const violations: BrandGuardrailViolation[] = [];
  const forbiddenWords = (brandKit.forbiddenWords || []).map((w) => w.trim().toLowerCase()).filter(Boolean);
  const forbiddenColors = (brandKit.forbiddenColors || []).filter(Boolean);
  const safeRect = brandKit.logoSafeZone
    ? computeLogoSafeZoneRect(artboard.width || 1080, artboard.height || 1080, brandKit.logoSafeZone)
    : null;

  if (isColorForbidden(artboard.backgroundColor, forbiddenColors)) {
    violations.push({
      code: 'forbidden_color',
      detail: `Artboard background "${artboard.backgroundColor}" matches a forbidden brand color.`,
      autoRepaired: false,
    });
  }

  for (const layer of artboard.layers || []) {
    const anyLayer = layer as any;
    if (layer.type === 'text' && typeof anyLayer.text === 'string' && forbiddenWords.length > 0) {
      const lowerText = anyLayer.text.toLowerCase();
      for (const word of forbiddenWords) {
        if (lowerText.includes(word)) {
          violations.push({
            code: 'forbidden_word',
            layerId: layer.id,
            layerName: layer.name,
            detail: `Text layer "${layer.name}" contains forbidden word "${word}".`,
            autoRepaired: false,
          });
        }
      }
    }

    const layerColor = anyLayer.color || anyLayer.fill;
    if (isColorForbidden(layerColor, forbiddenColors)) {
      violations.push({
        code: 'forbidden_color',
        layerId: layer.id,
        layerName: layer.name,
        detail: `Layer "${layer.name}" uses forbidden color "${layerColor}".`,
        autoRepaired: false,
      });
    }

    // Check locked Logo Safe Zone collision (skip full-bleed background images & actual logo layers)
    const isFullBleedBg =
      layer.type === 'image' &&
      (layer.width || 0) >= (artboard.width || 1080) * 0.85 &&
      (layer.height || 0) >= (artboard.height || 1080) * 0.85;

    if (safeRect && !isLogoLayer(layer) && !isFullBleedBg) {
      const layerRect: SafeZoneRect = {
        x: layer.x || 0,
        y: layer.y || 0,
        width: layer.width || 0,
        height: layer.height || 0,
      };
      if (rectsOverlap(layerRect, safeRect)) {
        violations.push({
          code: 'logo_safe_zone_collision',
          layerId: layer.id,
          layerName: layer.name,
          detail: `Layer "${layer.name}" overlaps the locked ${brandKit.logoSafeZone!.corner} logo safe zone.`,
          autoRepaired: false,
        });
      }
    }
  }

  const score = Math.max(0, 100 - violations.length * 18);
  return {
    passed: violations.length === 0,
    violations,
    score,
  };
}

/**
 * Enforces BrandKit guardrails on an artboard, returning a repaired clone:
 * - Replaces forbidden background/layer colors with safe BrandKit palette tokens.
 * - Shifts non-logo layers clear of the locked Logo Safe Zone.
 * - Reports any remaining forbidden-word copy violations for human/AI rewrite.
 */
export function enforceBrandKitGuardrails(
  artboard: Artboard,
  brandKit?: BrandKit | null
): { artboard: Artboard; violations: BrandGuardrailViolation[] } {
  if (!brandKit) {
    return { artboard, violations: [] };
  }

  const cloned: Artboard = structuredClone(artboard);
  const violations: BrandGuardrailViolation[] = [];
  const forbiddenWords = (brandKit.forbiddenWords || []).map((w) => w.trim().toLowerCase()).filter(Boolean);
  const forbiddenColors = (brandKit.forbiddenColors || []).filter(Boolean);
  const safePrimary = brandKit.colors?.[0] || '#0B0B0D';
  const safeAccent = brandKit.colors?.[2] || brandKit.colors?.[1] || '#D4AF37';
  const W = cloned.width || 1080;
  const H = cloned.height || 1080;

  if (isColorForbidden(cloned.backgroundColor, forbiddenColors)) {
    violations.push({
      code: 'forbidden_color',
      detail: `Replaced forbidden background "${cloned.backgroundColor}" with Brand Kit primary "${safePrimary}".`,
      autoRepaired: true,
    });
    cloned.backgroundColor = safePrimary;
  }

  const safeRect = brandKit.logoSafeZone ? computeLogoSafeZoneRect(W, H, brandKit.logoSafeZone) : null;

  cloned.layers = (cloned.layers || []).map((layer) => {
    const next: any = { ...layer };

    if (next.type === 'text' && typeof next.text === 'string' && forbiddenWords.length > 0) {
      const lower = next.text.toLowerCase();
      for (const word of forbiddenWords) {
        if (lower.includes(word)) {
          violations.push({
            code: 'forbidden_word',
            layerId: next.id,
            layerName: next.name,
            detail: `Text layer "${next.name}" contains forbidden word "${word}".`,
            autoRepaired: false,
          });
        }
      }
    }

    if (isColorForbidden(next.color, forbiddenColors)) {
      violations.push({
        code: 'forbidden_color',
        layerId: next.id,
        layerName: next.name,
        detail: `Replaced forbidden color "${next.color}" on "${next.name}" with "${safeAccent}".`,
        autoRepaired: true,
      });
      next.color = safeAccent;
    }

    const isFullBleedBg = next.type === 'image' && (next.width || 0) >= W * 0.85 && (next.height || 0) >= H * 0.85;

    if (safeRect && !isLogoLayer(next) && !isFullBleedBg) {
      const layerRect: SafeZoneRect = {
        x: next.x || 0,
        y: next.y || 0,
        width: next.width || 0,
        height: next.height || 0,
      };
      if (rectsOverlap(layerRect, safeRect)) {
        const isTop = brandKit.logoSafeZone!.corner.startsWith('top');
        const clearance = 16;
        if (isTop) {
          next.y = Math.min(H - Math.max(40, next.height || 40), safeRect.y + safeRect.height + clearance);
        } else {
          next.y = Math.max(24, safeRect.y - (next.height || 40) - clearance);
        }
        violations.push({
          code: 'logo_safe_zone_collision',
          layerId: next.id,
          layerName: next.name,
          detail: `Moved "${next.name}" clear of the locked ${brandKit.logoSafeZone!.corner} logo safe zone.`,
          autoRepaired: true,
        });
      }
    }

    return next as Layer;
  });

  return { artboard: cloned, violations };
}

/**
 * Formats a concise prompt constraint block from a Design-System Brand Kit for AI Copilot / Orchestrator.
 */
export function formatBrandKitPromptDigest(brandKit?: BrandKit | null): string {
  if (!brandKit) {
    return '';
  }

  const lines: string[] = [`Active Design-System Brand Kit: ${brandKit.name}`];
  if (brandKit.colors?.length) {
    lines.push(`Palette: ${brandKit.colors.join(', ')}`);
  }
  if (brandKit.fonts?.length) {
    lines.push(`Fonts: ${brandKit.fonts.join(', ')}`);
  }
  if (brandKit.brandVoice) {
    lines.push(`Brand Voice: ${brandKit.brandVoice}`);
  }
  if (brandKit.forbiddenWords?.length) {
    lines.push(`FORBIDDEN WORDS (never use): ${brandKit.forbiddenWords.join(', ')}`);
  }
  if (brandKit.forbiddenColors?.length) {
    lines.push(`FORBIDDEN COLORS (never use): ${brandKit.forbiddenColors.join(', ')}`);
  }
  if (brandKit.logoSafeZone) {
    lines.push(
      `LOCKED LOGO SAFE ZONE: ${brandKit.logoSafeZone.corner} (${brandKit.logoSafeZone.paddingPx}px padding) — never place text or props over this corner.`
    );
  }
  if (brandKit.productCutouts?.length) {
    lines.push(
      `Product Cutout Vault (${brandKit.productCutouts.length} RGBA assets): ${brandKit.productCutouts.map((c) => c.name).join(', ')}`
    );
  }
  return lines.join('\n');
}
