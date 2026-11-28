import { PDFDocument, StandardFonts, cmyk, rgb, type Color } from 'pdf-lib';
import { resolveTextLines } from '../utils/textRendering';
import { log } from '../utils/log';

function hexToRgbTuple(hex: string): [number, number, number] {
  let r = 0;
  let g = 0;
  let b = 0;
  const h = (hex || '#000000').replace('#', '');
  if (h.length === 3) {
    r = parseInt(h[0] + h[0], 16);
    g = parseInt(h[1] + h[1], 16);
    b = parseInt(h[2] + h[2], 16);
  } else if (h.length >= 6) {
    r = parseInt(h.substring(0, 2), 16);
    g = parseInt(h.substring(2, 4), 16);
    b = parseInt(h.substring(4, 6), 16);
  }
  return [r / 255, g / 255, b / 255];
}

function hexToCmykTuple(hex: string): [number, number, number, number] {
  const [rn, gn, bn] = hexToRgbTuple(hex);
  const c = 1 - rn;
  const m = 1 - gn;
  const y = 1 - bn;
  const k = Math.min(c, m, y);
  if (k >= 1) {
    return [0, 0, 0, 1];
  }
  return [(c - k) / (1 - k), (m - k) / (1 - k), (y - k) / (1 - k), k];
}

function toPdfColor(hex: string, isCmyk: boolean): Color {
  if (isCmyk) {
    const [c, m, y, k] = hexToCmykTuple(hex);
    return cmyk(c, m, y, k);
  }
  const [r, g, b] = hexToRgbTuple(hex);
  return rgb(r, g, b);
}

function buildRoundedRectPath(w: number, h: number, rawRadius: number): string {
  const r = Math.min(rawRadius, w / 2, h / 2);
  return `M ${r} 0 L ${w - r} 0 Q ${w} 0 ${w} ${r} L ${w} ${h - r} Q ${w} ${h} ${w - r} ${h} L ${r} ${h} Q 0 ${h} 0 ${h - r} L 0 ${r} Q 0 0 ${r} 0 Z`;
}

async function resolveImageBytes(imgSrc: string): Promise<{ bytes: Uint8Array; isJpeg: boolean }> {
  const isJpeg = imgSrc.includes('image/jpeg') || imgSrc.includes('image/jpg') || /\.jpe?g(\?|$)/i.test(imgSrc);
  const res = await fetch(imgSrc);
  const buffer = await res.arrayBuffer();
  return { bytes: new Uint8Array(buffer), isJpeg };
}

self.onmessage = async (e: MessageEvent) => {
  const { width, height, layers, fileName, options = {} } = e.data;
  const { bleed = 0, cropMarks = false, colorProfile = 'sRGB', quality = 'print' } = options;

  try {
    const effectiveWidth = width + bleed * 2;
    const effectiveHeight = height + bleed * 2;

    const pdfDoc = await PDFDocument.create();
    pdfDoc.setTitle(fileName || 'design');
    pdfDoc.setCreator('Kreathief Pro Engine');
    pdfDoc.setProducer('Kreathief PDF/X Engine (pdf-lib)');
    pdfDoc.setSubject(`ColorProfile:${colorProfile};Quality:${quality}`);

    const page = pdfDoc.addPage([effectiveWidth, effectiveHeight]);
    const helveticaFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const helveticaBoldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

    const isCmyk =
      options.colorProfile === 'CMYK' || options.colorProfile === 'FOGRA39' || options.colorProfile === 'SWOP';

    for (const layer of layers) {
      const x = bleed + (layer.x || 0);
      const topY = bleed + (layer.y || 0);
      const w = layer.width || 0;
      const h = layer.height || 0;
      const fillHex =
        typeof layer.fill === 'string' ? layer.fill : layer.color || layer.fill?.stops?.[0]?.color || '#000000';
      const opacity = layer.opacity !== undefined ? layer.opacity : 1;

      if (layer.type === 'shape' || layer.type === 'rect' || layer.type === 'ellipse' || layer.type === 'path') {
        const fillColor = toPdfColor(fillHex, isCmyk);
        const strokeWidth = layer.strokeWidth || layer.stroke?.width || 0;
        const strokeColorHex =
          layer.strokeColor || (typeof layer.stroke === 'string' ? layer.stroke : layer.stroke?.color) || '#000000';
        const borderColor = strokeWidth > 0 ? toPdfColor(strokeColorHex, isCmyk) : undefined;

        const isCircle = layer.type === 'ellipse' || layer.shapeType === 'circle';
        const isPath = layer.type === 'path' || layer.shapeType === 'path';

        if (isCircle) {
          page.drawEllipse({
            x: x + w / 2,
            y: effectiveHeight - (topY + h / 2),
            xScale: w / 2,
            yScale: h / 2,
            color: fillColor,
            opacity,
            borderColor,
            borderWidth: strokeWidth > 0 ? strokeWidth : undefined,
          });
        } else if (isPath && layer.pathData) {
          page.drawSvgPath(layer.pathData, {
            x,
            y: effectiveHeight - topY,
            color: fillColor,
            opacity,
            borderColor,
            borderWidth: strokeWidth > 0 ? strokeWidth : undefined,
          });
        } else {
          const radius = layer.cornerRadiusPerCorner
            ? Math.max(layer.cornerRadiusPerCorner.tl || 0, layer.cornerRadiusPerCorner.tr || 0)
            : layer.cornerRadius || 0;
          if (radius > 0 && w > 0 && h > 0) {
            page.drawSvgPath(buildRoundedRectPath(w, h, radius), {
              x,
              y: effectiveHeight - topY,
              color: fillColor,
              opacity,
              borderColor,
              borderWidth: strokeWidth > 0 ? strokeWidth : undefined,
            });
          } else {
            page.drawRectangle({
              x,
              y: effectiveHeight - topY - h,
              width: w,
              height: h,
              color: fillColor,
              opacity,
              borderColor,
              borderWidth: strokeWidth > 0 ? strokeWidth : undefined,
            });
          }
        }
      } else if (layer.type === 'text') {
        const textFill = typeof layer.fill === 'string' ? layer.fill : layer.color || '#000000';
        const fontSize = layer.fontSize || 16;
        const textColor = toPdfColor(textFill, isCmyk);
        const weight = parseInt(String(layer.fontWeight || '400'), 10) || 400;
        const font = weight >= 600 ? helveticaBoldFont : helveticaFont;

        const lines = resolveTextLines(layer);
        let currentBaselineY = effectiveHeight - (topY + fontSize);

        for (const line of lines) {
          const textWidth = font.widthOfTextAtSize(line, fontSize);
          let lineX = x;
          if (layer.textAlign === 'center') {
            lineX = x + (w - textWidth) / 2;
          } else if (layer.textAlign === 'right') {
            lineX = x + w - textWidth;
          }

          page.drawText(line, {
            x: lineX,
            y: currentBaselineY,
            size: fontSize,
            font,
            color: textColor,
            opacity,
          });
          currentBaselineY -= fontSize * (layer.lineHeight || 1.2);
        }
      } else if (layer.type === 'image') {
        const imgSrc = layer.imageUrl || layer.src;
        if (imgSrc) {
          try {
            const { bytes, isJpeg } = await resolveImageBytes(imgSrc);
            const embedded = isJpeg ? await pdfDoc.embedJpg(bytes) : await pdfDoc.embedPng(bytes);
            page.drawImage(embedded, {
              x,
              y: effectiveHeight - topY - h,
              width: w,
              height: h,
              opacity,
            });
          } catch (imgErr) {
            log.error('Failed to embed image layer in PDF worker', imgErr);
          }
        }
      }
    }

    if (cropMarks && bleed > 0) {
      const markLength = 18;
      const markColor = rgb(0, 0, 0);
      const bTop = effectiveHeight - bleed;
      const bBottom = bleed;

      // Top-Left
      page.drawLine({
        start: { x: bleed - markLength, y: bTop },
        end: { x: bleed - 2, y: bTop },
        thickness: 0.3,
        color: markColor,
      });
      page.drawLine({
        start: { x: bleed, y: bTop + markLength },
        end: { x: bleed, y: bTop + 2 },
        thickness: 0.3,
        color: markColor,
      });
      // Top-Right
      page.drawLine({
        start: { x: effectiveWidth - bleed + 2, y: bTop },
        end: { x: effectiveWidth - bleed + markLength, y: bTop },
        thickness: 0.3,
        color: markColor,
      });
      page.drawLine({
        start: { x: effectiveWidth - bleed, y: bTop + markLength },
        end: { x: effectiveWidth - bleed, y: bTop + 2 },
        thickness: 0.3,
        color: markColor,
      });
      // Bottom-Left
      page.drawLine({
        start: { x: bleed - markLength, y: bBottom },
        end: { x: bleed - 2, y: bBottom },
        thickness: 0.3,
        color: markColor,
      });
      page.drawLine({
        start: { x: bleed, y: bBottom - 2 },
        end: { x: bleed, y: bBottom - markLength },
        thickness: 0.3,
        color: markColor,
      });
      // Bottom-Right
      page.drawLine({
        start: { x: effectiveWidth - bleed + 2, y: bBottom },
        end: { x: effectiveWidth - bleed + markLength, y: bBottom },
        thickness: 0.3,
        color: markColor,
      });
      page.drawLine({
        start: { x: effectiveWidth - bleed, y: bBottom - 2 },
        end: { x: effectiveWidth - bleed, y: bBottom - markLength },
        thickness: 0.3,
        color: markColor,
      });
    }

    const pdfBytes = await pdfDoc.save();
    const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
    self.postMessage({ type: 'SUCCESS', payload: blob, fileName });
  } catch (error: any) {
    self.postMessage({ type: 'ERROR', error: error.message });
  }
};
