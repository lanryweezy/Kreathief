export type ExpandAspectPreset = 'artboard' | '16:9' | '9:16' | '4:5' | '1:1' | '3:2' | '21:9' | 'auto';
export type ExpandAnchor = 'center' | 'left' | 'right' | 'top' | 'bottom';

export interface OutpaintPlan {
  targetW: number;
  targetH: number;
  nextX: number;
  nextY: number;
  genW: number;
  genH: number;
  drawnW: number;
  drawnH: number;
  offsetX: number;
  offsetY: number;
  nb3AspectRatio?: string;
  expansionDirections: string;
  useCleanSourceForNb3: boolean;
}

const RATIO_PRESETS: Record<Exclude<ExpandAspectPreset, 'artboard' | 'auto'>, number> = {
  '16:9': 16 / 9,
  '9:16': 9 / 16,
  '4:5': 4 / 5,
  '1:1': 1,
  '3:2': 3 / 2,
  '21:9': 21 / 9,
};

export function computeOutpaintPlan(params: {
  layerX: number;
  layerY: number;
  layerW: number;
  layerH: number;
  artboardW: number;
  artboardH: number;
  preset: ExpandAspectPreset;
  anchor?: ExpandAnchor;
  maxGenDim?: number;
}): OutpaintPlan {
  const { layerX, layerY, layerW, layerH, artboardW, artboardH, preset, anchor = 'center', maxGenDim = 2048 } = params;

  const w = Math.max(64, Math.round(layerW || 512));
  const h = Math.max(64, Math.round(layerH || 512));

  let targetW = w;
  let targetH = h;
  let nb3AspectRatio: string | undefined;

  if (preset === 'artboard') {
    targetW = Math.max(w, Math.round(artboardW || w));
    targetH = Math.max(h, Math.round(artboardH || h));
  } else if (preset === 'auto') {
    targetW = Math.round(w * 1.35);
    targetH = Math.round(h * 1.35);
  } else {
    const targetRatio = RATIO_PRESETS[preset];
    nb3AspectRatio = preset;
    const currentRatio = w / h;
    if (Math.abs(currentRatio - targetRatio) / targetRatio <= 0.02) {
      targetW = Math.round(w * 1.25);
      targetH = Math.round(h * 1.25);
    } else if (currentRatio < targetRatio) {
      targetW = Math.max(w, Math.round(h * targetRatio));
      targetH = h;
    } else {
      targetW = w;
      targetH = Math.max(h, Math.round(w / targetRatio));
    }
  }

  let innerX = 0;
  let innerY = 0;

  if (preset === 'artboard') {
    innerX = Math.max(0, Math.min(targetW - w, Math.round(layerX || 0)));
    innerY = Math.max(0, Math.min(targetH - h, Math.round(layerY || 0)));
  } else {
    switch (anchor) {
      case 'left':
        innerX = 0;
        innerY = Math.round((targetH - h) / 2);
        break;
      case 'right':
        innerX = targetW - w;
        innerY = Math.round((targetH - h) / 2);
        break;
      case 'top':
        innerX = Math.round((targetW - w) / 2);
        innerY = 0;
        break;
      case 'bottom':
        innerX = Math.round((targetW - w) / 2);
        innerY = targetH - h;
        break;
      case 'center':
      default:
        innerX = Math.round((targetW - w) / 2);
        innerY = Math.round((targetH - h) / 2);
        break;
    }
  }

  const nextX = Math.round((layerX || 0) - innerX);
  const nextY = Math.round((layerY || 0) - innerY);

  const genScale = Math.max(targetW, targetH) > maxGenDim ? maxGenDim / Math.max(targetW, targetH) : 1;
  const genW = Math.max(64, Math.round(targetW * genScale));
  const genH = Math.max(64, Math.round(targetH * genScale));
  const drawnW = Math.max(32, Math.round(w * genScale));
  const drawnH = Math.max(32, Math.round(h * genScale));
  const offsetX = Math.round(innerX * genScale);
  const offsetY = Math.round(innerY * genScale);

  const sides: string[] = [];
  if (innerX > 2) {
    sides.push('left');
  }
  if (targetW - w - innerX > 2) {
    sides.push('right');
  }
  if (innerY > 2) {
    sides.push('top');
  }
  if (targetH - h - innerY > 2) {
    sides.push('bottom');
  }

  const expansionDirections =
    sides.length === 4 || sides.length === 0
      ? 'all surrounding edges (camera zoom-out extension)'
      : `the ${sides.join(' and ')} ${sides.length === 1 ? 'edge' : 'edges'}`;

  const useCleanSourceForNb3 = anchor === 'center' && Boolean(nb3AspectRatio);

  return {
    targetW,
    targetH,
    nextX,
    nextY,
    genW,
    genH,
    drawnW,
    drawnH,
    offsetX,
    offsetY,
    nb3AspectRatio,
    expansionDirections,
    useCleanSourceForNb3,
  };
}

export function buildOutpaintPrompt(params: {
  promptHint?: string;
  expansionDirections: string;
  hasDarkPadBorder: boolean;
}): string {
  const { promptHint, expansionDirections, hasDarkPadBorder } = params;
  const trimmedHint = promptHint?.trim();

  const parts: string[] = [
    `Seamlessly expand and outpaint the photograph outward into ${expansionDirections} while keeping the original subject, pose, product labels, and existing pixels completely unchanged.`,
  ];

  if (hasDarkPadBorder) {
    parts.push(
      'Completely replace and fill all solid dark #090a0f surrounding margin/padding areas with natural continuous environment, matching depth of field, lighting direction, perspective lines, and textures so zero artificial borders remain.'
    );
  } else {
    parts.push(
      'Extend the natural environment with matching depth of field, lighting direction, perspective, and surface texture.'
    );
  }

  if (trimmedHint) {
    parts.push(`Scene continuation guidance: ${trimmedHint}.`);
  }

  parts.push('No text, no split seams, no frames, no letterbox bars, and no watermarks.');
  return parts.join(' ');
}
