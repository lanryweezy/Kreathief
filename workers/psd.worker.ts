import { readPsd, writePsd, initializeCanvas, Psd, Layer as PsdLayer } from 'ag-psd';
import { v4 as uuidv4 } from '../utils/uuid';
import { getShapeDefinition, parseShapePolygonPoints } from '../utils/layers/shapeRegistry';

// Define simplified layer types for the worker to avoid circular dependencies with main app types
export interface WorkerLayer {
  id: string;
  type: 'text' | 'image' | 'shape' | 'group' | 'path' | 'circle' | string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number;
  visible: boolean;
  locked: boolean;
  blendMode: string;
  src?: string; // For images
  text?: string; // For text
  color?: string;
  fontSize?: number;
  fontFamily?: string;
  textAlign?: string;
  fontWeight?: string;
  fontStyle?: string;
  textDecoration?: string;
  shadow?: any;
  stroke?: any;
  groupId?: string;
  children?: string[];
  shapeType?: string;
  pathData?: string;
  isMasking?: boolean;
  isGroup?: boolean;
}

/**
 * Normalizes ag-psd layer opacity on import.
 * ag-psd already returns opacity in [0, 1]; only divide by 255 if a legacy 0-255 value is supplied.
 */
export function normalizePsdImportOpacity(rawOpacity: unknown): number {
  if (typeof rawOpacity !== 'number' || !Number.isFinite(rawOpacity)) {
    return 1;
  }
  const normalized = rawOpacity > 1 ? rawOpacity / 255 : rawOpacity;
  return Math.max(0, Math.min(1, normalized));
}

/**
 * Normalizes layer opacity for ag-psd writePsd, which expects [0, 1].
 */
export function normalizePsdExportOpacity(rawOpacity: unknown): number {
  if (typeof rawOpacity !== 'number' || !Number.isFinite(rawOpacity)) {
    return 1;
  }
  const normalized = rawOpacity > 1 ? rawOpacity / 255 : rawOpacity;
  return Math.max(0, Math.min(1, normalized));
}

if (typeof self !== 'undefined' && typeof (self as any).postMessage === 'function') {
  self.onmessage = async (e: MessageEvent) => {
    const { type, payload, id } = e.data;

    try {
      if (type === 'PARSE') {
        const layers = await parsePsdToLayers(payload.buffer);
        self.postMessage({ type: 'SUCCESS', id, payload: layers });
      } else if (type === 'EXPORT') {
        const blob = await exportLayersToPsd(payload.width, payload.height, payload.layers);
        self.postMessage({ type: 'SUCCESS', id, payload: blob });
      }
    } catch (error: any) {
      self.postMessage({ type: 'ERROR', id, error: error?.message || 'PSD worker operation failed' });
    }
  };
}

function createWorkerCanvas(width: number, height: number): HTMLCanvasElement | OffscreenCanvas {
  const safeW = Math.max(1, Math.round(width || 1));
  const safeH = Math.max(1, Math.round(height || 1));
  if (typeof OffscreenCanvas !== 'undefined') {
    return new OffscreenCanvas(safeW, safeH);
  }
  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    const canvas = document.createElement('canvas');
    canvas.width = safeW;
    canvas.height = safeH;
    return canvas;
  }
  throw new Error('No 2D canvas implementation available for PSD rasterization');
}

/**
 * Parses a PSD file (as ArrayBuffer) into WorkerLayers.
 */
export async function parsePsdToLayers(buffer: ArrayBuffer): Promise<WorkerLayer[]> {
  // initializeCanvas is needed for ag-psd to handle image data in a worker
  if (typeof OffscreenCanvas !== 'undefined' && initializeCanvas) {
    // @ts-ignore - ag-psd expects HTMLCanvasElement constructor signature
    initializeCanvas((width, height) => new OffscreenCanvas(Math.max(1, width), Math.max(1, height)));
  }

  const psd = readPsd(buffer, {
    skipLayerImageData: false,
    skipCompositeImageData: true,
    skipThumbnail: true,
  });

  if (!psd.children) {
    return [];
  }

  const layers: WorkerLayer[] = [];

  // Process children recursively, returning the top-level layer created for this PSD node
  const processLayer = async (psdLayer: PsdLayer, parentId?: string): Promise<WorkerLayer | null> => {
    const id = uuidv4();

    // Map common blending modes
    const blendModeMap: Record<string, string> = {
      'pass through': 'normal',
      normal: 'normal',
      multiply: 'multiply',
      screen: 'screen',
      overlay: 'overlay',
      darken: 'darken',
      lighten: 'lighten',
      'color dodge': 'color-dodge',
      'color burn': 'color-burn',
      'hard light': 'hard-light',
      'soft light': 'soft-light',
      difference: 'difference',
      exclusion: 'exclusion',
      hue: 'hue',
      saturation: 'saturation',
      color: 'color',
      luminosity: 'luminosity',
    };

    const common = {
      id,
      name: psdLayer.name || 'Layer',
      x: psdLayer.left || 0,
      y: psdLayer.top || 0,
      width: Math.max(0, (psdLayer.right || 0) - (psdLayer.left || 0)),
      height: Math.max(0, (psdLayer.bottom || 0) - (psdLayer.top || 0)),
      rotation: 0,
      opacity: normalizePsdImportOpacity(psdLayer.opacity),
      locked: false,
      visible: psdLayer.hidden !== true,
      groupId: parentId,
      blendMode: blendModeMap[psdLayer.blendMode || 'normal'] || 'normal',
    };

    // Map Layer Effects (Drop Shadow, etc.)
    let shadow: any = undefined;
    let stroke: any = undefined;

    const getVal = (v: any): number => {
      if (typeof v === 'number') {
        return v;
      }
      if (v && typeof v.value === 'number') {
        return v.value;
      }
      return 0;
    };

    if (psdLayer.effects) {
      if (psdLayer.effects.dropShadow && psdLayer.effects.dropShadow[0]) {
        const ds = psdLayer.effects.dropShadow[0];
        if (ds.enabled !== false) {
          const c = ds.color as any;
          const color = c
            ? `rgba(${c.r}, ${c.g}, ${c.b}, ${normalizePsdImportOpacity(ds.opacity)})`
            : 'rgba(0,0,0,0.5)';
          const angle = getVal(ds.angle ?? 120);
          const distance = getVal(ds.distance ?? 5);
          const angleRad = (angle * Math.PI) / 180;

          shadow = {
            color,
            blur: getVal(ds.size ?? 5),
            offsetX: Math.cos(angleRad) * distance,
            offsetY: -Math.sin(angleRad) * distance,
          };
        }
      }

      if (psdLayer.effects.outerGlow) {
        const og = psdLayer.effects.outerGlow;
        if (og.enabled !== false && !shadow) {
          const c = og.color as any;
          shadow = {
            color: c
              ? `rgba(${c.r}, ${c.g}, ${c.b}, ${normalizePsdImportOpacity(og.opacity)})`
              : 'rgba(255,255,255,0.5)',
            blur: getVal(og.size ?? 5),
            offsetX: 0,
            offsetY: 0,
          };
        }
      }

      if (psdLayer.effects.stroke && psdLayer.effects.stroke[0]) {
        const s = psdLayer.effects.stroke[0];
        if (s.enabled !== false) {
          const c = s.color as any;
          const strokeOpacity = normalizePsdImportOpacity(s.opacity);
          stroke = {
            color: c ? `rgba(${c.r}, ${c.g}, ${c.b}, ${strokeOpacity})` : '#000000',
            width: getVal(s.size ?? 1),
            opacity: strokeOpacity,
          };
        }
      }
    }

    // Handle Group / Folder: emit a group container layer so grouped children stay visible and editable
    if (Array.isArray(psdLayer.children)) {
      const groupLayer: WorkerLayer = {
        ...common,
        type: 'group',
        children: [],
        shadow,
        stroke,
      };
      layers.push(groupLayer);

      const directChildren: WorkerLayer[] = [];
      for (const child of psdLayer.children) {
        const created = await processLayer(child, id);
        if (created) {
          directChildren.push(created);
        }
      }

      groupLayer.children = directChildren.map((c) => c.id);
      if (directChildren.length > 0) {
        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        for (const child of directChildren) {
          minX = Math.min(minX, child.x);
          minY = Math.min(minY, child.y);
          maxX = Math.max(maxX, child.x + (child.width || 0));
          maxY = Math.max(maxY, child.y + (child.height || 0));
        }
        if (Number.isFinite(minX) && Number.isFinite(minY)) {
          groupLayer.x = minX;
          groupLayer.y = minY;
          groupLayer.width = Math.max(1, maxX - minX);
          groupLayer.height = Math.max(1, maxY - minY);
        }
      }
      return groupLayer;
    }

    // Handle Text Layer
    if (psdLayer.text) {
      const style = psdLayer.text.style;
      const fillColor = style?.fillColor as any;
      const color = fillColor
        ? `rgba(${fillColor.r ?? 0}, ${fillColor.g ?? 0}, ${fillColor.b ?? 0}, ${fillColor.a ?? 1})`
        : '#000000';

      const textLayer: WorkerLayer = {
        ...common,
        type: 'text',
        text: psdLayer.text.text || '',
        fontSize: style?.fontSize || 24,
        fontFamily: style?.font?.name || 'Inter',
        color,
        textAlign: 'left',
        fontWeight: 'normal',
        fontStyle: 'normal',
        textDecoration: 'none',
        shadow,
        stroke,
      };
      layers.push(textLayer);
      return textLayer;
    }

    // Handle Image/Pixel Data
    if (psdLayer.canvas) {
      let dataUrl = '';
      // @ts-ignore - OffscreenCanvas vs HTMLCanvasElement union
      if (typeof psdLayer.canvas.convertToBlob === 'function') {
        // @ts-ignore - OffscreenCanvas API
        const blob = await psdLayer.canvas.convertToBlob({ type: 'image/png' });
        dataUrl = await blobToDataURL(blob);
      } else if (typeof (psdLayer.canvas as any).toDataURL === 'function') {
        dataUrl = (psdLayer.canvas as any).toDataURL('image/png');
      }

      const imageLayer: WorkerLayer = {
        ...common,
        type: 'image',
        src: dataUrl,
        shadow,
        stroke,
      };
      layers.push(imageLayer);
      return imageLayer;
    }

    return null;
  };

  for (const layer of psd.children) {
    await processLayer(layer);
  }

  return layers;
}

/**
 * Exports Layers to a PSD Blob, preserving group folders, [0, 1] opacities, and polygon/symbol shapes.
 */
export async function exportLayersToPsd(width: number, height: number, layers: WorkerLayer[]): Promise<Blob> {
  if (typeof OffscreenCanvas !== 'undefined' && initializeCanvas) {
    // @ts-ignore - ag-psd expects HTMLCanvasElement constructor signature
    initializeCanvas((w, h) => new OffscreenCanvas(Math.max(1, w), Math.max(1, h)));
  }

  const psd: Psd = {
    width: Math.max(1, Math.round(width)),
    height: Math.max(1, Math.round(height)),
    children: [],
  };

  // Build parent -> child map so groups serialize as native PSD folders without duplicating children
  const layerById = new Map<string, WorkerLayer>();
  const childrenByGroupId = new Map<string, WorkerLayer[]>();
  const groupedChildIds = new Set<string>();

  for (const layer of layers) {
    layerById.set(layer.id, layer);
  }

  for (const layer of layers) {
    if (layer.groupId && layerById.has(layer.groupId)) {
      groupedChildIds.add(layer.id);
      const list = childrenByGroupId.get(layer.groupId);
      if (list) {
        list.push(layer);
      } else {
        childrenByGroupId.set(layer.groupId, [layer]);
      }
    }
  }

  // Also include children referenced via group.children when groupId was not set on the child
  for (const layer of layers) {
    if ((layer.type === 'group' || layer.isGroup) && Array.isArray(layer.children)) {
      const existing = childrenByGroupId.get(layer.id) || [];
      const existingIds = new Set(existing.map((c) => c.id));
      for (const childId of layer.children) {
        const child = layerById.get(childId);
        if (child && !existingIds.has(child.id)) {
          existing.push(child);
          existingIds.add(child.id);
          groupedChildIds.add(child.id);
        }
      }
      childrenByGroupId.set(layer.id, existing);
    }
  }

  const convertLayer = async (layer: WorkerLayer, visited = new Set<string>()): Promise<PsdLayer | null> => {
    if (visited.has(layer.id)) {
      return null;
    }
    visited.add(layer.id);

    // Skip masking helper layers and non-drawable adjustment layers
    if (layer.isMasking || layer.type === 'adjustment') {
      return null;
    }

    const psdOpacity = normalizePsdExportOpacity(layer.opacity);

    // Handle Group / Folder layer
    if (layer.type === 'group' || layer.isGroup) {
      const childLayers = childrenByGroupId.get(layer.id) || [];
      const convertedChildren = (await Promise.all(childLayers.map((c) => convertLayer(c, visited)))).filter(
        (c): c is PsdLayer => c !== null
      );
      return {
        name: layer.name || 'Group',
        opened: true,
        opacity: psdOpacity,
        hidden: layer.visible === false,
        blendMode: (layer.blendMode || 'normal') as any,
        children: convertedChildren,
      };
    }

    const isText = layer.type === 'text';
    const isImage = layer.type === 'image';
    const isShape = !isText && !isImage;

    const layerWidth = Math.max(1, Math.round(layer.width || 1));
    const layerHeight = Math.max(1, Math.round(isText ? (layer.fontSize || 24) * 1.2 : layer.height || 1));

    // Map Shadows and Strokes to PSD Effects
    const effects: any = {};
    if (layer.shadow && typeof layer.shadow.color === 'string') {
      const s = layer.shadow;
      const match = s.color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
      const color = match
        ? { r: parseInt(match[1], 10), g: parseInt(match[2], 10), b: parseInt(match[3], 10) }
        : { r: 0, g: 0, b: 0 };
      const opacity = match && match[4] ? parseFloat(match[4]) : 0.5;

      const distance = Math.sqrt((s.offsetX || 0) * (s.offsetX || 0) + (s.offsetY || 0) * (s.offsetY || 0));
      const angle = Math.atan2(-(s.offsetY || 0), s.offsetX || 0) * (180 / Math.PI);

      effects.dropShadow = [
        {
          enabled: true,
          color,
          opacity,
          distance,
          size: s.blur,
          angle: Math.round(angle),
        },
      ];
    }

    if (layer.stroke && typeof layer.stroke === 'object' && layer.stroke.width > 0) {
      const st = layer.stroke;
      let color = { r: 0, g: 0, b: 0 };
      if (typeof st.color === 'string' && st.color.startsWith('#')) {
        const hex = st.color.replace('#', '');
        color = {
          r: parseInt(hex.substring(0, 2), 16) || 0,
          g: parseInt(hex.substring(2, 4), 16) || 0,
          b: parseInt(hex.substring(4, 6), 16) || 0,
        };
      }

      effects.stroke = [
        {
          enabled: true,
          color,
          size: st.width,
          opacity: normalizePsdExportOpacity(st.opacity),
          position: 'outside',
        },
      ];
    }

    const common: any = {
      name: layer.name || layer.type,
      left: Math.round(layer.x || 0),
      top: Math.round(layer.y || 0),
      right: Math.round((layer.x || 0) + layerWidth),
      bottom: Math.round((layer.y || 0) + layerHeight),
      opacity: psdOpacity,
      hidden: layer.visible === false,
      blendMode: layer.blendMode || 'normal',
      effects: Object.keys(effects).length > 0 ? effects : undefined,
    };

    if (isText) {
      const tl = layer;
      let fillColor = { r: 0, g: 0, b: 0, a: 1 };
      if (tl.color?.startsWith('#')) {
        const hex = tl.color.replace('#', '');
        fillColor = {
          r: parseInt(hex.substring(0, 2), 16) || 0,
          g: parseInt(hex.substring(2, 4), 16) || 0,
          b: parseInt(hex.substring(4, 6), 16) || 0,
          a: 1,
        };
      }

      return {
        ...common,
        text: {
          text: tl.text || '',
          style: {
            fontSize: tl.fontSize,
            font: { name: tl.fontFamily },
            fillColor,
          },
        },
      };
    }

    if (isImage || isShape) {
      const canvasW = layerWidth;
      const canvasH = layerHeight;
      const canvas = createWorkerCanvas(canvasW, canvasH);
      const ctx = canvas.getContext('2d') as OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null;
      if (!ctx) {
        return null;
      }

      if (isImage && layer.src) {
        const response = await fetch(layer.src);
        const blob = await response.blob();
        const bitmap = await createImageBitmap(blob);
        ctx.drawImage(bitmap, 0, 0, canvasW, canvasH);
      } else if (isShape) {
        ctx.save();

        // Handle gradient fills
        if ((layer as any).gradient?.enabled) {
          const grad = (layer as any).gradient;
          let fillGrad: CanvasGradient;
          if (grad.type === 'radial') {
            fillGrad = ctx.createRadialGradient(canvasW / 2, canvasH / 2, 0, canvasW / 2, canvasH / 2, canvasW / 2);
          } else {
            const angle = ((grad.angle || 0) * Math.PI) / 180;
            const cx = canvasW / 2;
            const cy = canvasH / 2;
            const len = canvasW / 2;
            fillGrad = ctx.createLinearGradient(
              cx - Math.cos(angle) * len,
              cy - Math.sin(angle) * len,
              cx + Math.cos(angle) * len,
              cy + Math.sin(angle) * len
            );
          }
          for (const stop of grad.colors || []) {
            fillGrad.addColorStop(stop.position, stop.color);
          }
          ctx.fillStyle = fillGrad;
        } else {
          ctx.fillStyle = layer.color || '#000000';
        }

        const resolvedShapeType = layer.shapeType || layer.type;
        const shapeClipPath = getShapeDefinition(resolvedShapeType);
        const polygonPoints = shapeClipPath ? parseShapePolygonPoints(shapeClipPath, canvasW, canvasH, false) : [];
        const hasPathData = Boolean((layer as any).pathData);
        const isEllipse =
          layer.type === 'circle' ||
          layer.type === 'ellipse' ||
          resolvedShapeType === 'circle' ||
          resolvedShapeType === 'ellipse';

        if (hasPathData && typeof Path2D !== 'undefined') {
          const p = new Path2D((layer as any).pathData);
          if (layer.id?.startsWith('draw_') || (layer as any).brushType) {
            ctx.strokeStyle = layer.stroke?.color || layer.color || '#000000';
            ctx.lineWidth = layer.stroke?.width || 2;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.stroke(p);
          } else {
            ctx.fill(p);
          }
        } else if (polygonPoints.length >= 3) {
          ctx.beginPath();
          polygonPoints.forEach((pt, idx) => {
            if (idx === 0) {
              ctx.moveTo(pt.x, pt.y);
            } else {
              ctx.lineTo(pt.x, pt.y);
            }
          });
          ctx.closePath();
          ctx.fill();
        } else if (isEllipse) {
          ctx.beginPath();
          ctx.ellipse(canvasW / 2, canvasH / 2, canvasW / 2, canvasH / 2, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const r = typeof (layer as any).cornerRadius === 'number' ? (layer as any).cornerRadius : 0;
          if (r > 0) {
            ctx.beginPath();
            ctx.moveTo(r, 0);
            ctx.lineTo(canvasW - r, 0);
            ctx.quadraticCurveTo(canvasW, 0, canvasW, r);
            ctx.lineTo(canvasW, canvasH - r);
            ctx.quadraticCurveTo(canvasW, canvasH, canvasW - r, canvasH);
            ctx.lineTo(r, canvasH);
            ctx.quadraticCurveTo(0, canvasH, 0, canvasH - r);
            ctx.lineTo(0, r);
            ctx.quadraticCurveTo(0, 0, r, 0);
            ctx.closePath();
            ctx.fill();
          } else {
            ctx.fillRect(0, 0, canvasW, canvasH);
          }
        }

        // Draw stroke on top matching the exact geometry
        if (layer.stroke && layer.stroke.width > 0) {
          ctx.strokeStyle = layer.stroke.color || '#000000';
          ctx.lineWidth = layer.stroke.width;
          if (hasPathData && typeof Path2D !== 'undefined') {
            ctx.stroke(new Path2D((layer as any).pathData));
          } else if (polygonPoints.length >= 3) {
            ctx.beginPath();
            polygonPoints.forEach((pt, idx) => {
              if (idx === 0) {
                ctx.moveTo(pt.x, pt.y);
              } else {
                ctx.lineTo(pt.x, pt.y);
              }
            });
            ctx.closePath();
            ctx.stroke();
          } else if (isEllipse) {
            ctx.beginPath();
            ctx.ellipse(canvasW / 2, canvasH / 2, canvasW / 2, canvasH / 2, 0, 0, Math.PI * 2);
            ctx.stroke();
          } else {
            ctx.strokeRect(0, 0, canvasW, canvasH);
          }
        }

        ctx.restore();
      }

      return {
        ...common,
        canvas: canvas as any,
      };
    }

    return null;
  };

  // Convert only top-level layers (grouped children are nested inside their folder)
  const topLevelLayers = layers.filter((l) => !groupedChildIds.has(l.id));
  const convertedLayers = await Promise.all(topLevelLayers.map((l) => convertLayer(l)));
  for (const psdLayer of convertedLayers) {
    if (psdLayer) {
      psd.children?.push(psdLayer);
    }
  }

  const buffer = writePsd(psd);
  return new Blob([buffer], { type: 'image/vnd.adobe.photoshop' });
}

function blobToDataURL(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}
