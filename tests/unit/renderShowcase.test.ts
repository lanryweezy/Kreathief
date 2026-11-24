import { describe, it, expect } from 'vitest';
import sharp from 'sharp';
import path from 'path';
import fs from 'fs';
import {
  buildHeroSplitComposition,
  buildFullBleedAtmosphericComposition,
  buildGlassCardComposition,
} from '../../services/designCompositionEngine';
import { classifyDesignIntent } from '../../services/aiDesignDirector';
import { fitAndMeasureTypographyLayers, measureAndFitTextBlock } from '../../services/typographyFittingEngine';
import { evaluateEngineeringQualityIndex, evaluateCreativeQualityIndex } from '../../services/designEvaluationIndices';
import { Layer, TextLayer } from '../../types';

const ARTIFACT_DIR = 'C:/Users/lanry/.gemini/antigravity/brain/5ebcce41-e7d4-4f4f-8ad1-2521f9f0c108';

function escapeXml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Generates a rich procedural studio artwork SVG data buffer when an external
 * photo URL cannot be fetched in offline test mode, matching the design's palette.
 */
function buildStudioHeroArtworkSvg(
  w: number,
  h: number,
  primaryHex: string,
  accentHex: string,
  subjectLabel: string
): string {
  return `
    <g>
      <defs>
        <radialGradient id="heroGlow" cx="55%" cy="42%" r="62%">
          <stop offset="0%" stop-color="${accentHex}" stop-opacity="0.55" />
          <stop offset="45%" stop-color="${primaryHex}" stop-opacity="0.32" />
          <stop offset="100%" stop-color="#07090e" stop-opacity="0.95" />
        </radialGradient>
        <linearGradient id="rimLight" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.28" />
          <stop offset="50%" stop-color="${accentHex}" stop-opacity="0.18" />
          <stop offset="100%" stop-color="${primaryHex}" stop-opacity="0.04" />
        </linearGradient>
      </defs>
      <rect width="${w}" height="${h}" fill="#090c14" />
      <rect width="${w}" height="${h}" fill="url(#heroGlow)" />
      <!-- Studio sculptural focal geometry -->
      <circle cx="${Math.round(w * 0.56)}" cy="${Math.round(h * 0.44)}" r="${Math.round(Math.min(w, h) * 0.34)}" fill="none" stroke="url(#rimLight)" stroke-width="2.5" />
      <circle cx="${Math.round(w * 0.56)}" cy="${Math.round(h * 0.44)}" r="${Math.round(Math.min(w, h) * 0.25)}" fill="${primaryHex}" fill-opacity="0.18" stroke="${accentHex}" stroke-opacity="0.45" stroke-width="1.5" />
      <circle cx="${Math.round(w * 0.56)}" cy="${Math.round(h * 0.44)}" r="${Math.round(Math.min(w, h) * 0.14)}" fill="${accentHex}" fill-opacity="0.24" stroke="#ffffff" stroke-opacity="0.35" stroke-width="1.5" />
      <line x1="${Math.round(w * 0.22)}" y1="${Math.round(h * 0.44)}" x2="${Math.round(w * 0.88)}" y2="${Math.round(h * 0.44)}" stroke="#ffffff" stroke-opacity="0.12" stroke-width="1" stroke-dasharray="6 6" />
      <line x1="${Math.round(w * 0.56)}" y1="${Math.round(h * 0.12)}" x2="${Math.round(w * 0.56)}" y2="${Math.round(h * 0.76)}" stroke="#ffffff" stroke-opacity="0.12" stroke-width="1" stroke-dasharray="6 6" />
      <text x="${Math.round(w * 0.56)}" y="${Math.round(h * 0.45)}" text-anchor="middle" fill="#ffffff" fill-opacity="0.22" font-family="Arial, sans-serif" font-size="14" font-weight="700" letter-spacing="4">${escapeXml(subjectLabel.toUpperCase())}</text>
    </g>
  `;
}

/**
 * Converts a Kreathief Layer[] stack into a complete, standalone SVG string
 * for rasterization via sharp.
 */
function layersToStandaloneSvg(
  layers: Layer[],
  canvasWidth: number,
  canvasHeight: number,
  primaryHex: string,
  accentHex: string,
  subjectLabel: string
): string {
  const defs: string[] = [];
  const elements: string[] = [];

  layers.forEach((layer, idx) => {
    if (layer.visible === false) {
      return;
    }
    const anyLayer = layer as any;
    const x = Math.round(anyLayer.x || 0);
    const y = Math.round(anyLayer.y || 0);
    const w = Math.max(1, Math.round(anyLayer.width || 0));
    const h = Math.max(1, Math.round(anyLayer.height || 0));
    const opacity = Math.max(0, Math.min(1, anyLayer.opacity ?? 1));

    if (layer.type === 'image') {
      const clipId = `img_clip_${idx}`;
      const rx = Number(anyLayer.cornerRadius) || 0;
      defs.push(
        `<clipPath id="${clipId}"><rect x="0" y="0" width="${w}" height="${h}" rx="${rx}" ry="${rx}" /></clipPath>`
      );
      elements.push(
        `<g opacity="${opacity}" transform="translate(${x}, ${y})" clip-path="url(#${clipId})">` +
          buildStudioHeroArtworkSvg(w, h, primaryHex, accentHex, subjectLabel) +
          `</g>`
      );
      return;
    }

    if (
      layer.type === 'rectangle' ||
      layer.type === 'circle' ||
      layer.type === 'ellipse' ||
      (layer as any).type === 'group'
    ) {
      let fillAttr = anyLayer.color || anyLayer.fill || 'transparent';
      let extraFillOpacity = '';
      const rgbaMatch = String(fillAttr).match(/^rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([0-9.]+)\s*\)$/i);
      if (rgbaMatch) {
        fillAttr = `rgb(${rgbaMatch[1]}, ${rgbaMatch[2]}, ${rgbaMatch[3]})`;
        extraFillOpacity = `fill-opacity="${rgbaMatch[4]}"`;
      }
      if (anyLayer.gradient && Array.isArray(anyLayer.gradient.colors) && anyLayer.gradient.colors.length > 0) {
        const gradId = `grad_${idx}`;
        const stops = anyLayer.gradient.colors
          .map((s: any) => {
            const pct = s.position <= 1 ? Math.round(s.position * 100) : Math.round(s.position);
            const stopRgba = String(s.color || '').match(
              /^rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([0-9.]+)\s*\)$/i
            );
            if (stopRgba) {
              return `<stop offset="${pct}%" stop-color="rgb(${stopRgba[1]}, ${stopRgba[2]}, ${stopRgba[3]})" stop-opacity="${stopRgba[4]}" />`;
            }
            return `<stop offset="${pct}%" stop-color="${s.color}" />`;
          })
          .join('');
        if (anyLayer.gradient.type === 'radial') {
          defs.push(`<radialGradient id="${gradId}" cx="50%" cy="50%" r="65%">${stops}</radialGradient>`);
        } else {
          defs.push(`<linearGradient id="${gradId}" x1="0%" y1="0%" x2="0%" y2="100%">${stops}</linearGradient>`);
        }
        fillAttr = `url(#${gradId})`;
      }

      if (fillAttr === 'transparent' && !anyLayer.stroke) {
        return;
      }

      let strokeColor = anyLayer.stroke?.color || '#ffffff';
      let strokeOpacity = anyLayer.stroke?.opacity ?? 1;
      const strokeRgba = String(strokeColor).match(/^rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([0-9.]+)\s*\)$/i);
      if (strokeRgba) {
        strokeColor = `rgb(${strokeRgba[1]}, ${strokeRgba[2]}, ${strokeRgba[3]})`;
        strokeOpacity = Number(strokeRgba[4]);
      }

      const strokeAttr = anyLayer.stroke
        ? `stroke="${strokeColor}" stroke-width="${anyLayer.stroke.width || 1}" stroke-opacity="${strokeOpacity}"`
        : '';

      if (layer.type === 'circle' || layer.type === 'ellipse') {
        elements.push(
          `<ellipse cx="${x + Math.round(w / 2)}" cy="${y + Math.round(h / 2)}" rx="${Math.round(w / 2)}" ry="${Math.round(h / 2)}" fill="${fillAttr}" ${extraFillOpacity} opacity="${opacity}" ${strokeAttr} />`
        );
      } else {
        const rawRx = Number(anyLayer.cornerRadius) || 0;
        const rx = Math.min(rawRx, Math.round(w / 2), Math.round(h / 2));
        elements.push(
          `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" ry="${rx}" fill="${fillAttr}" ${extraFillOpacity} opacity="${opacity}" ${strokeAttr} />`
        );
      }
      return;
    }

    if (layer.type === 'text') {
      const tl = layer as TextLayer;
      const rawText = String(tl.text || '');
      if (!rawText.trim()) {
        return;
      }

      const measured = measureAndFitTextBlock({
        text: rawText,
        fontFamily: tl.fontFamily || 'Inter',
        fontSize: tl.fontSize || 24,
        fontWeight: tl.fontWeight || '700',
        letterSpacing: tl.letterSpacing || 0,
        lineHeight: tl.lineHeight || 1.15,
        textTransform: tl.textTransform || 'none',
        containerWidth: Math.max(80, w),
        maxAvailableWidth: Math.max(80, w),
        maxAvailableHeight: Math.max(28, h * 1.5),
        role: (tl.fontSize || 24) >= 34 ? 'headline' : 'body',
      });

      const fontSize = measured.fontSize;
      const lineHeightPx = Math.round(fontSize * (tl.lineHeight || 1.15));
      const color = tl.color || '#ffffff';
      const weight = tl.fontWeight || '700';
      const align = tl.textAlign || 'left';
      const letterSpacing = tl.letterSpacing ? `${tl.letterSpacing}px` : '0px';

      const anchor = align === 'center' ? 'middle' : align === 'right' ? 'end' : 'start';
      const textX = align === 'center' ? x + Math.round(w / 2) : align === 'right' ? x + w : x;

      measured.lines.forEach((line, lineIdx) => {
        const baselineY = y + Math.round(fontSize * 0.88) + lineIdx * lineHeightPx;
        elements.push(
          `<text x="${textX}" y="${baselineY}" text-anchor="${anchor}" fill="${color}" opacity="${opacity}" font-family="Arial, Helvetica, sans-serif" font-size="${fontSize}" font-weight="${weight}" letter-spacing="${letterSpacing}">${escapeXml(line)}</text>`
        );
      });
    }
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${canvasWidth}" height="${canvasHeight}" viewBox="0 0 ${canvasWidth} ${canvasHeight}">
    <defs>${defs.join('\n')}</defs>
    ${elements.join('\n')}
  </svg>`;
}

describe('Render Kreathief 1.0 Visual Design Showcase', () => {
  it('renders 4 distinct multi-layer designs across diverse briefs and verifies EQI + CQI', async () => {
    const showcaseCases = [
      {
        file: 'showcase_1_vespera_watch_hero_split.png',
        brief: 'Launch poster for "Vespera Chronometer" titanium diver watch limited to 500 numbered pieces in Geneva',
        builder: buildHeroSplitComposition,
        primaryHex: '#38bdf8',
        accentHex: '#f59e0b',
        subjectLabel: 'VESPERA TITANIUM CHRONOMETER',
      },
      {
        file: 'showcase_2_subzero_techno_full_bleed.png',
        brief:
          'Sold-out warehouse techno night "SUBZERO 04" in Berlin featuring Helena Hauff at Kraftwerk, doors 23:00',
        builder: buildFullBleedAtmosphericComposition,
        primaryHex: '#a855f7',
        accentHex: '#22d3ee',
        subjectLabel: 'KRAFTWERK BERLIN // SUBZERO 04',
      },
      {
        file: 'showcase_3_aether_compute_glass_card.png',
        brief:
          'Founding Systems Engineer recruitment poster for "Aether Compute" building bare-metal Rust kernels in San Francisco',
        builder: buildGlassCardComposition,
        primaryHex: '#10b981',
        accentHex: '#6366f1',
        subjectLabel: 'AETHER COMPUTE // KERNEL ARCHITECTURE',
      },
      {
        file: 'showcase_4_mala_lab_drop_hero_split.png',
        brief: 'Small-batch fermented chili crisp "MALA LAB" drop — 300 jars available this Friday at 10 AM',
        builder: buildHeroSplitComposition,
        primaryHex: '#ef4444',
        accentHex: '#f97316',
        subjectLabel: 'MALA LAB // SMALL BATCH 300 JARS',
      },
    ];

    const canvasSize = { width: 1080, height: 1350 };

    for (let i = 0; i < showcaseCases.length; i++) {
      const item = showcaseCases[i];
      const archetype = classifyDesignIntent(item.brief);
      const draft = item.builder({
        prompt: item.brief,
        archetype,
        width: canvasSize.width,
        height: canvasSize.height,
        variationSeed: i + 1,
      });

      const fitted = fitAndMeasureTypographyLayers(draft.layers, canvasSize);
      const eqi = evaluateEngineeringQualityIndex(fitted.layers, canvasSize);
      const cqi = evaluateCreativeQualityIndex(item.brief, fitted.layers, canvasSize);

      const svg = layersToStandaloneSvg(
        fitted.layers,
        canvasSize.width,
        canvasSize.height,
        item.primaryHex,
        item.accentHex,
        item.subjectLabel
      );

      const outPath = path.join(ARTIFACT_DIR, item.file);
      await sharp(Buffer.from(svg)).png().toFile(outPath);

      expect(fs.existsSync(outPath)).toBe(true);
      expect(eqi.passed).toBe(true);
      expect(cqi.passed).toBe(true);
    }
  });
});
