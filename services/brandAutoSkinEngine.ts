/**
 * 1-Click Multi-Artboard Brand Kit Auto-Skin Engine (Item 25)
 * Applies a Brand Kit's logo, headline/body fonts, and color palette cleanly across
 * EVERY artboard in a project while enforcing WCAG AA contrast and Brand Guardrails.
 */

import type { Artboard, BrandKit, ImageLayer, Layer, ShapeLayer, TextLayer } from '../types';
import { computeLogoSafeZoneRect, enforceBrandKitGuardrails } from './brandGuardrailsEngine';
import { pickAccessibleInkColor, relativeLuminance, wcagContrastRatio } from './aiDirector/postGenerationCritic';

export interface BrandAutoSkinOptions {
  includeLogo?: boolean;
}

export interface BrandAutoSkinResult {
  artboards: Artboard[];
  skinnedArtboardCount: number;
  recoloredLayers: number;
  retypedLayers: number;
  logosUpdatedOrPlaced: number;
  primaryBg: string;
}

const LOGO_LAYER_RE = /logo|wordmark|monogram|brand\s*mark/i;
const HEADING_NAME_RE = /head|title|hero|display|banner|masthead/i;
const ACCENT_TEXT_RE = /kicker|eyebrow|tag|badge|price|cta|date|promo/i;

function resolveBrandSkinTokens(brandKit: BrandKit): {
  background: string;
  surface: string;
  primary: string;
  accent: string;
  headlineFont: string;
  bodyFont: string;
  logoUrl: string;
} {
  const rawColors = (brandKit.colors || []).filter((c) => typeof c === 'string' && c.trim().startsWith('#'));
  const sortedByLum = [...rawColors].sort((a, b) => relativeLuminance(a) - relativeLuminance(b));

  const primary = rawColors[0] || '#7C3AED';
  // Prefer a clean dark/neutral base for background if present, otherwise second brand color
  const darkest = sortedByLum[0];
  const lightest = sortedByLum[sortedByLum.length - 1];
  const background =
    rawColors.length >= 2
      ? relativeLuminance(rawColors[1]) < 0.25 || relativeLuminance(rawColors[1]) > 0.85
        ? rawColors[1]
        : darkest || '#0B0D14'
      : relativeLuminance(primary) < 0.18
        ? primary
        : '#0B0D14';

  const isDarkBg = relativeLuminance(background) < 0.35;
  const surface =
    rawColors.find(
      (c) => c !== background && c !== primary && Math.abs(relativeLuminance(c) - relativeLuminance(background)) < 0.3
    ) || (isDarkBg ? '#161B28' : '#F1F5F9');

  const accent =
    rawColors.find((c) => c !== background && c !== surface && c !== primary) ||
    (primary !== background ? primary : lightest || '#FACC15');

  const headlineFont = brandKit.fonts?.[0] || 'Space Grotesk';
  const bodyFont = brandKit.fonts?.[1] || headlineFont;
  const logoUrl = brandKit.primaryLogo || brandKit.logos?.[0] || '';

  return {
    background,
    surface,
    primary: primary !== background ? primary : accent,
    accent,
    headlineFont,
    bodyFont,
    logoUrl,
  };
}

function isLogoLayer(layer: Layer): boolean {
  return layer.id.startsWith('brand_autoskin_logo_') || LOGO_LAYER_RE.test(layer.name || '');
}

/**
 * Auto-skins every artboard in a project with the given Brand Kit (logo, fonts, colors,
 * WCAG AA text contrast, and Brand Guardrails). Returns new artboard objects without mutating inputs.
 */
export function autoSkinProjectWithBrandKit(
  artboards: Artboard[],
  brandKit: BrandKit,
  options: BrandAutoSkinOptions = {}
): BrandAutoSkinResult {
  const includeLogo = options.includeLogo !== false;
  const tokens = resolveBrandSkinTokens(brandKit);

  let skinnedArtboardCount = 0;
  let recoloredLayers = 0;
  let retypedLayers = 0;
  let logosUpdatedOrPlaced = 0;

  const nextArtboards: Artboard[] = (artboards || []).map((board) => {
    const artW = board.width || 1080;
    const artH = board.height || 1080;
    const artArea = artW * artH;
    let hasExistingLogo = false;

    const updatedLayers: Layer[] = (board.layers || []).map((layer) => {
      if (layer.locked) {
        if (isLogoLayer(layer)) {
          hasExistingLogo = true;
        }
        return { ...layer };
      }

      // 1. Existing Brand Logo image layer -> swap to kit primary logo
      if (layer.type === 'image' && isLogoLayer(layer)) {
        hasExistingLogo = true;
        if (includeLogo && tokens.logoUrl) {
          logosUpdatedOrPlaced += 1;
          return {
            ...layer,
            src: tokens.logoUrl,
            name: `${brandKit.name} Logo`,
          } as ImageLayer;
        }
        return { ...layer };
      }

      // 2. Shape layers -> map fills & borders to Brand Kit palette
      if (layer.type !== 'text' && layer.type !== 'image' && layer.type !== 'adjustment' && !layer.isGroup) {
        const shape = { ...(layer as ShapeLayer) };
        const areaRatio = ((shape.width || 100) * (shape.height || 40)) / Math.max(1, artArea);
        const hasImageFill = Boolean(shape.imageFill?.src || shape.backgroundImage);

        if (!hasImageFill && shape.color && shape.color !== 'transparent') {
          if (areaRatio >= 0.45) {
            shape.color = tokens.background;
          } else if (areaRatio >= 0.14) {
            shape.color = tokens.surface;
          } else {
            shape.color = tokens.primary;
          }
          recoloredLayers += 1;
        }
        if (shape.stroke && shape.stroke.width > 0) {
          shape.stroke = { ...shape.stroke, color: tokens.primary };
        }
        return shape;
      }

      // 3. Text layers -> apply Brand Kit headline/body font + accessible brand ink
      if (layer.type === 'text') {
        const tl = { ...(layer as TextLayer) };
        const isHeading = (tl.fontSize || 24) >= 34 || HEADING_NAME_RE.test(tl.name || '');
        const isAccentSlot = !isHeading && ACCENT_TEXT_RE.test(tl.name || '');

        tl.fontFamily = isHeading ? tokens.headlineFont : tokens.bodyFont;
        retypedLayers += 1;

        const minContrast = isHeading ? 3.0 : 4.5;
        if (isAccentSlot && wcagContrastRatio(tokens.accent, tokens.background) >= minContrast) {
          tl.color = tokens.accent;
        } else {
          tl.color = pickAccessibleInkColor(tokens.background, undefined, minContrast);
        }
        recoloredLayers += 1;
        return tl;
      }

      return { ...layer };
    });

    // 4. Stamp Brand Logo into corner safe-zone if none exists on this artboard
    if (includeLogo && tokens.logoUrl && !hasExistingLogo) {
      const safeRect = computeLogoSafeZoneRect(
        artW,
        artH,
        brandKit.logoSafeZone || {
          corner: 'top-left',
          paddingPx: Math.round(Math.min(artW, artH) * 0.035),
          maxWidthRatio: 0.16,
        }
      );
      const logoSize = Math.min(safeRect.width, Math.max(64, Math.round(safeRect.height * 1.45)));
      const logoLayer: ImageLayer = {
        id: `brand_autoskin_logo_${board.id}`,
        type: 'image',
        name: `${brandKit.name} Logo`,
        src: tokens.logoUrl,
        x: safeRect.x,
        y: safeRect.y,
        width: logoSize,
        height: logoSize,
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        flipX: false,
        flipY: false,
      };
      updatedLayers.push(logoLayer);
      logosUpdatedOrPlaced += 1;
    }

    const skinnedBoard: Artboard = {
      ...board,
      backgroundColor: tokens.background,
      layers: updatedLayers,
    };

    const guarded = enforceBrandKitGuardrails(skinnedBoard, brandKit);
    skinnedArtboardCount += 1;
    return guarded.artboard;
  });

  return {
    artboards: nextArtboards,
    skinnedArtboardCount,
    recoloredLayers,
    retypedLayers,
    logosUpdatedOrPlaced,
    primaryBg: tokens.background,
  };
}
