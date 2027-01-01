/**
 * Layer Item Components
 * Individual wrappers for different layer types with interaction logic
 */

import React from 'react';
import {
  Layer,
  TextLayer,
  ShapeLayer,
  ImageLayer,
  AdjustmentLayer,
  AnimationSettings,
  ResizeHandle,
  CanvasFilters,
} from '../../types';
import { getLayerClipPath, getAnimationStyle } from '../../utils/layerRendering';
import {
  evaluateKineticTextAtTime,
  evaluateLayerMotionWithParent,
  hasAnyMotion,
  mergeLayerMotionStyle,
  motionStateToCssStyle,
} from '../../utils/motion/motionEngine';
import { computeTrimPathDashStyle, evaluateKeyframeTracks, hasTrimPathMotion } from '../../utils/motion/keyframeGraph';
import { buildVariableStrokeOutline, profileWidthFn } from '../../utils/variableStroke';
import { buildFilterString, getLayerStyle } from '../../utils/layers';
import { computeImageRenderGeometry } from '../../utils/imageEdgeResize';
import { isHollowSmartPhotoFrame } from '../../utils/smartPhotoFrameSlots';
import { buildCurvedTextGeometry, resolveCurvedTextMode } from '../../utils/curvedTextPath';
import { hexToRgba } from '../../lib/utils';
import { SelectionHandles } from './SelectionHandles';
import { SyncedVideoElement } from '../motion/SyncedVideoElement';

import { BrushStrokeRenderer } from '../../services/brushEngine';
import { formatFontVariationSettings, loadFont } from '../../services/FontLoader';
import { useStore } from '../../store/useStore';
import { buildRhinestoneFilterPrimitives, isRhinestonePreset } from '../../utils/rhinestoneFilter';
import { isSvgDataUrl, parseEditableSvg } from '../../utils/editableSvgElement';
import {
  buildSurfaceTintMatrix,
  buildSurfaceHighlightColor,
  buildCustomGradientMapTables,
  parseHexToRgb01,
} from '../../utils/surfaceTint';

function formatFontFamilyCss(family: unknown): string {
  const raw = safeStr(family, 'sans-serif');
  if (!raw || raw === 'sans-serif' || raw === 'serif' || raw === 'monospace') {
    return raw || 'sans-serif';
  }
  if (raw.includes(',') || raw.startsWith('"') || raw.startsWith("'")) {
    return raw;
  }
  return `"${raw}", sans-serif`;
}

const GRADIENT_MAP_TABLES: Record<string, { r: string; g: string; b: string }> = {
  'thermal-heatmap': {
    r: '0.05 0.08 0.12 0.98 1.00 1.00',
    g: '0.02 0.14 0.78 0.90 0.42 0.22',
    b: '0.32 0.78 0.85 0.12 0.06 0.12',
  },
  'infrared-cyber': {
    r: '0.05 0.36 0.88 1.00 1.00',
    g: '0.02 0.06 0.14 0.38 0.42',
    b: '0.14 0.62 0.66 0.82 0.88',
  },
  'acid-duotone': {
    r: '0.04 0.18 0.56 0.77',
    g: '0.05 0.30 0.78 0.95',
    b: '0.04 0.07 0.14 0.21',
  },
  'cobalt-chrome': {
    r: '0.03 0.10 0.18 0.22',
    g: '0.06 0.32 0.62 0.78',
    b: '0.24 0.86 0.96 1.00',
  },
  'sunset-vapor': {
    r: '0.12 0.72 0.98 1.00',
    g: '0.04 0.14 0.48 0.84',
    b: '0.26 0.44 0.20 0.28',
  },
  'xerox-noir': {
    r: '0.04 0.04 0.96 0.98',
    g: '0.04 0.04 0.95 0.97',
    b: '0.04 0.04 0.92 0.95',
  },
};

function useLiveLayerMotionStyle(layer: Layer, fallbackAnim?: AnimationSettings): React.CSSProperties {
  const hasParent = Boolean(layer.animation?.parentLayerId);
  const isAnimated = hasAnyMotion(layer.animation) || hasParent;
  const isTimelineActive = useStore((s) =>
    isAnimated ? Boolean(s.motionIsPlaying || s.showMotionTimeline || (s.motionCurrentTime ?? 0) > 0) : false
  );
  const motionTime = useStore((s) =>
    isAnimated && (s.motionIsPlaying || s.showMotionTimeline || (s.motionCurrentTime ?? 0) > 0)
      ? s.motionCurrentTime
      : 0
  );
  const motionDuration = useStore((s) => (isAnimated ? s.motionDuration || 5 : 5));
  const activeLayers = useStore((s) => {
    if (!hasParent || !isTimelineActive) {
      return undefined;
    }
    const board = s.artboards?.find((a) => a.id === s.activeArtboardId) || s.artboards?.[0];
    return board?.layers;
  });

  if (isTimelineActive && isAnimated) {
    const evalState = evaluateLayerMotionWithParent(layer, activeLayers, motionTime, motionDuration);
    return motionStateToCssStyle(evalState);
  }
  return getAnimationStyle(fallbackAnim);
}

const KineticTextSpanRenderer: React.FC<{ text: string; anim: AnimationSettings }> = React.memo(({ text, anim }) => {
  const hasKinetic = Boolean(anim.textKinetic && anim.textKinetic !== 'none');
  const motionTime = useStore((s) =>
    hasKinetic && (s.motionIsPlaying || s.showMotionTimeline || (s.motionCurrentTime ?? 0) > 0)
      ? s.motionCurrentTime
      : 0
  );
  const isTimelineActive = useStore((s) =>
    hasKinetic ? Boolean(s.motionIsPlaying || s.showMotionTimeline || (s.motionCurrentTime ?? 0) > 0) : false
  );

  if (!isTimelineActive || !hasKinetic) {
    return <>{text}</>;
  }

  const kt = evaluateKineticTextAtTime(text, anim, motionTime);

  if (kt.mode === 'typewriter') {
    return (
      <>
        {kt.plainText}
        {kt.showCaret && (
          <span
            aria-hidden="true"
            style={{
              display: 'inline-block',
              width: '0.09em',
              height: '0.95em',
              marginLeft: '0.06em',
              verticalAlign: '-0.12em',
              backgroundColor: 'currentColor',
            }}
          />
        )}
      </>
    );
  }

  if (kt.mode === 'glitch-decode') {
    return <>{kt.plainText}</>;
  }

  if (kt.mode === 'mask-rise') {
    return (
      <>
        {kt.tokens.map((tok, i) => (
          <span
            key={i}
            style={{
              display: 'block',
              overflow: 'hidden',
            }}
          >
            <span
              style={{
                display: 'inline-block',
                opacity: tok.opacity,
                transform: `translate3d(0, ${tok.dy.toFixed(2)}px, 0)`,
                willChange: 'transform, opacity',
              }}
            >
              {tok.text || '\u00A0'}
            </span>
          </span>
        ))}
      </>
    );
  }

  return (
    <>
      {kt.tokens.map((tok, i) =>
        tok.isLineBreak ? (
          <br key={i} />
        ) : tok.text === ' ' ? (
          <React.Fragment key={i}> </React.Fragment>
        ) : (
          <span
            key={i}
            style={{
              display: 'inline-block',
              whiteSpace: 'pre',
              opacity: tok.opacity,
              transform: `translate3d(0, ${tok.dy.toFixed(2)}px, 0) scale(${tok.scale.toFixed(3)})`,
              willChange: 'transform, opacity',
            }}
          >
            {tok.text}
          </span>
        )
      )}
    </>
  );
});
KineticTextSpanRenderer.displayName = 'KineticTextSpanRenderer';

export const StickerFilter = React.memo(({ layerId, effect }: { layerId: string; effect: any }) => {
  if (!effect || !effect.enabled) {
    return null;
  }
  return (
    <svg
      width="0"
      height="0"
      className="absolute pointer-events-none"
      style={{ position: 'absolute', width: 0, height: 0 }}
    >
      <filter id={`sticker-${layerId}`} x="-20%" y="-20%" width="140%" height="140%">
        <feMorphology
          in="SourceAlpha"
          operator="dilate"
          radius={Number.isFinite(Number(effect.width)) ? Math.max(0, Number(effect.width)) : 6}
          result="dilated"
        />
        <feFlood floodColor={effect.color || '#ffffff'} result="flood" />
        <feComposite in="flood" in2="dilated" operator="in" result="outline" />
        <feDropShadow
          dx="0"
          dy="0"
          stdDeviation={Number.isFinite(Number(effect.shadowBlur)) ? Math.max(0, Number(effect.shadowBlur)) : 4}
          floodColor={effect.shadowColor || 'rgba(0,0,0,0.35)'}
          result="shadow"
        />
        <feMerge>
          <feMergeNode in="shadow" />
          <feMergeNode in="outline" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
    </svg>
  );
});
StickerFilter.displayName = 'StickerFilter';

export const SurfaceEffectFilter = React.memo(
  ({ layerId, effect, scopeId }: { layerId: string; effect?: any; scopeId?: string }) => {
    if (!effect || !effect.enabled || !effect.preset || effect.preset === 'none') {
      return null;
    }

    const intensity = Math.max(0.4, Math.min(1.6, effect.intensity ?? 1));
    const filterId = scopeId ? `surface-${scopeId}-${layerId}` : `surface-${layerId}`;
    const customTint = effect.tintColor && parseHexToRgb01(effect.tintColor) ? effect.tintColor : null;
    const customTintMatrix = customTint ? buildSurfaceTintMatrix(customTint) : null;

    if (isRhinestonePreset(effect.preset)) {
      const basePrimitives = buildRhinestoneFilterPrimitives({
        variant: effect.preset,
        scale: effect.scale,
        intensity,
      });
      const tintedPrimitives = customTintMatrix
        ? `${basePrimitives}<feColorMatrix type="matrix" values="${customTintMatrix}" result="customTint" /><feComposite in="customTint" in2="SourceAlpha" operator="in" />`
        : basePrimitives;
      return (
        <svg
          width="0"
          height="0"
          className="absolute pointer-events-none"
          style={{ position: 'absolute', width: 0, height: 0 }}
        >
          <filter
            id={filterId}
            x="-15%"
            y="-15%"
            width="130%"
            height="130%"
            colorInterpolationFilters="sRGB"
            dangerouslySetInnerHTML={{
              __html: tintedPrimitives,
            }}
          />
        </svg>
      );
    }

    if (GRADIENT_MAP_TABLES[effect.preset]) {
      const map = (customTint && buildCustomGradientMapTables(customTint)) || GRADIENT_MAP_TABLES[effect.preset];
      return (
        <svg
          width="0"
          height="0"
          className="absolute pointer-events-none"
          style={{ position: 'absolute', width: 0, height: 0 }}
        >
          <filter id={filterId} x="-10%" y="-10%" width="120%" height="120%" colorInterpolationFilters="sRGB">
            <feColorMatrix in="SourceGraphic" type="saturate" values="0" result="gmMono" />
            <feComponentTransfer in="gmMono" result="gmMapped">
              <feFuncR type="table" tableValues={map.r} />
              <feFuncG type="table" tableValues={map.g} />
              <feFuncB type="table" tableValues={map.b} />
            </feComponentTransfer>
            <feComposite in="gmMapped" in2="SourceAlpha" operator="in" />
          </filter>
        </svg>
      );
    }

    if (effect.preset === 'bubble-gloss') {
      return (
        <svg
          width="0"
          height="0"
          className="absolute pointer-events-none"
          style={{ position: 'absolute', width: 0, height: 0 }}
        >
          <filter id={filterId} x="-25%" y="-25%" width="150%" height="150%" colorInterpolationFilters="sRGB">
            <feGaussianBlur in="SourceAlpha" stdDeviation={4.5 * intensity} result="blur" />
            <feSpecularLighting
              in="blur"
              surfaceScale={7 * intensity}
              specularConstant={1.35 * intensity}
              specularExponent={22}
              lightingColor={customTint ? buildSurfaceHighlightColor(customTint) : '#ffffff'}
              result="specOut"
            >
              <fePointLight x="-120" y="-160" z="240" />
            </feSpecularLighting>
            <feComposite in="specOut" in2="SourceAlpha" operator="in" result="specClipped" />
            <feComposite
              in="SourceGraphic"
              in2="specClipped"
              operator="arithmetic"
              k1="0"
              k2="1"
              k3="0.92"
              k4="0"
              result="inflated"
            />
            {customTintMatrix ? (
              <>
                <feColorMatrix in="inflated" type="matrix" values={customTintMatrix} result="tintedInflated" />
                <feComposite in="tintedInflated" in2="SourceAlpha" operator="in" result="finalBubble" />
                <feDropShadow
                  in="finalBubble"
                  dx="0"
                  dy="6"
                  stdDeviation="4"
                  floodColor="#09090b"
                  floodOpacity="0.35"
                />
              </>
            ) : (
              <feDropShadow dx="0" dy="6" stdDeviation="4" floodColor="#09090b" floodOpacity="0.35" />
            )}
          </filter>
        </svg>
      );
    }

    const isGold = effect.preset === 'gold-chrome';
    const isRose = effect.preset === 'rose-chrome';
    const lightColor = customTint
      ? buildSurfaceHighlightColor(customTint)
      : isGold
        ? '#fef08a'
        : isRose
          ? '#fbcfe8'
          : '#f8fafc';
    const tintMatrix =
      customTintMatrix ||
      (isGold
        ? '1.15 0 0 0 0.08  0.88 0 0 0 0.02  0.22 0 0 0 0  0 0 0 1 0'
        : isRose
          ? '1.12 0 0 0 0.08  0.66 0 0 0 0.02  0.86 0 0 0 0.06  0 0 0 1 0'
          : '0.96 0 0 0 0.02  1.00 0 0 0 0.03  1.08 0 0 0 0.06  0 0 0 1 0');

    return (
      <svg
        width="0"
        height="0"
        className="absolute pointer-events-none"
        style={{ position: 'absolute', width: 0, height: 0 }}
      >
        <filter id={filterId} x="-25%" y="-25%" width="150%" height="150%" colorInterpolationFilters="sRGB">
          <feColorMatrix in="SourceGraphic" type="saturate" values="0" result="mono" />
          <feGaussianBlur in="SourceAlpha" stdDeviation={3.2 * intensity} result="bevelBlur" />
          <feSpecularLighting
            in="bevelBlur"
            surfaceScale={6.5 * intensity}
            specularConstant={1.65 * intensity}
            specularExponent={26}
            lightingColor={lightColor}
            result="chromeSpec"
          >
            <fePointLight x="-110" y="-150" z="220" />
          </feSpecularLighting>
          <feComposite in="chromeSpec" in2="SourceAlpha" operator="in" result="specMask" />
          <feComponentTransfer in="mono" result="chromeCurve">
            <feFuncR type="table" tableValues="0.92 0.14 0.96 0.24 1.0" />
            <feFuncG type="table" tableValues="0.94 0.16 0.97 0.26 1.0" />
            <feFuncB type="table" tableValues="0.98 0.22 1.00 0.32 1.0" />
          </feComponentTransfer>
          <feComposite
            in="chromeCurve"
            in2="specMask"
            operator="arithmetic"
            k1="0"
            k2="0.82"
            k3="0.95"
            k4="0"
            result="metallic"
          />
          <feColorMatrix in="metallic" type="matrix" values={tintMatrix} result="tintedChrome" />
          <feComposite in="tintedChrome" in2="SourceAlpha" operator="in" result="clippedChrome" />
          <feDropShadow dx="0" dy="5" stdDeviation="4.5" floodColor="#020617" floodOpacity="0.48" />
        </filter>
      </svg>
    );
  }
);
SurfaceEffectFilter.displayName = 'SurfaceEffectFilter';

function buildLayerFxFilter(
  layerId: string,
  stickerEnabled?: boolean,
  surfaceEffect?: any,
  baseFilter?: string,
  scopeId?: string
): string {
  const parts: string[] = [];
  if (baseFilter && baseFilter !== 'none') {
    parts.push(baseFilter);
  }
  if (stickerEnabled) {
    parts.push(`url(#sticker-${layerId})`);
  }
  if (surfaceEffect?.enabled && surfaceEffect.preset && surfaceEffect.preset !== 'none') {
    parts.push(scopeId ? `url(#surface-${scopeId}-${layerId})` : `url(#surface-${layerId})`);
  }
  return parts.length > 0 ? parts.join(' ') : 'none';
}

const safeStr = (v: any, fallback = ''): string => {
  if (v === null || v === undefined) {
    return fallback;
  }
  if (typeof v === 'string') {
    return v;
  }
  if (typeof v === 'number') {
    return String(v);
  }
  return fallback;
};

// Builds the CSS text-shadow for a text layer. Precedence: neon glow > explicit shadow > styleType effects.
const getTextShadowStyle = (textLayer: TextLayer): React.CSSProperties => {
  if (textLayer.neonGlow?.enabled) {
    const alpha = Math.max(0.15, Math.min(1, (textLayer.neonGlow.intensity ?? 50) / 100));
    const spread = Math.max(1, textLayer.neonGlow.spread ?? 30);
    const color = safeStr(textLayer.neonGlow.color, '#3b82f6');
    return {
      textShadow: `0 0 ${spread}px ${hexToRgba(color, alpha)}, 0 0 ${spread * 2}px ${hexToRgba(color, alpha * 0.8)}, 0 0 ${spread * 3}px ${hexToRgba(color, alpha * 0.6)}`,
    };
  }
  if (textLayer.textShadow && typeof textLayer.textShadow === 'object') {
    return {
      textShadow: `${textLayer.textShadow.offsetX}px ${textLayer.textShadow.offsetY}px ${textLayer.textShadow.blur}px ${safeStr(textLayer.textShadow.color, '#000000')}`,
    };
  }
  const depth = textLayer.depth || 4;
  switch (textLayer.styleType) {
    case 'emboss':
      return { textShadow: '-1px -1px 1px rgba(255,255,255,0.8), 1px 1px 2px rgba(0,0,0,0.6)' };
    case 'deboss':
      return { textShadow: '1px 1px 1px rgba(255,255,255,0.8), -1px -1px 2px rgba(0,0,0,0.6)' };
    case 'lift':
      return { textShadow: `0 ${depth}px ${depth * 2}px rgba(0,0,0,0.45)` };
    case 'echo': {
      const echoColor = safeStr(textLayer.depthColor, '') || safeStr(textLayer.color, '#000000');
      return {
        textShadow: `${depth}px ${depth}px 0 ${hexToRgba(echoColor, 0.4)}, ${depth * 2}px ${depth * 2}px 0 ${hexToRgba(echoColor, 0.2)}`,
      };
    }
    default:
      return {};
  }
};

interface LayerItemProps {
  layer: Layer;
  isSelected: boolean;
  isHovered: boolean;
  onPointerDown: (e: React.MouseEvent | React.PointerEvent, layer: Layer) => void;
  onHoverChange?: (id: string | null) => void;
  onResize: (e: React.MouseEvent, layer: Layer, handle: ResizeHandle) => void;
  onRotate: (e: React.MouseEvent, layer: Layer) => void;
  onContextMenu: (e: React.MouseEvent, id: string) => void;
  previewAnimation?: AnimationSettings;
  maskPath?: string;
  onDrop?: (e: React.DragEvent, id: string) => void;
  onDoubleClick?: (e: React.MouseEvent, layer: any) => boolean | void;
  editingPathId?: string | null;
  onUpdatePath?: (id: string, updates: any) => void;
  zoom?: number;
  isInteracting?: boolean;
  isGroupContextActive?: boolean;
  optimizedSrc?: string | null;
  children?: React.ReactNode;
  // Text specific
  isEditing?: boolean;
  textEditRef?: React.RefObject<HTMLDivElement>;
  onFinishEditing?: () => void;
}

/**
 * Custom equality check for Dirty Rectangle Tracking
 */
const layerPropsAreEqual = (prevProps: LayerItemProps, nextProps: LayerItemProps) => {
  if (prevProps.children !== nextProps.children) {
    return false;
  }
  if (prevProps.isGroupContextActive !== nextProps.isGroupContextActive) {
    return false;
  }
  if (prevProps.isSelected !== nextProps.isSelected) {
    return false;
  }
  if (prevProps.isHovered !== nextProps.isHovered) {
    return false;
  }
  if (prevProps.zoom !== nextProps.zoom) {
    return false;
  }
  if (prevProps.maskPath !== nextProps.maskPath) {
    return false;
  }
  if (prevProps.isInteracting !== nextProps.isInteracting) {
    return false;
  }
  if (prevProps.previewAnimation !== nextProps.previewAnimation) {
    return false;
  }
  if (prevProps.editingPathId !== nextProps.editingPathId) {
    return false;
  }
  // Worker-processed image src arrives async with an unchanged layer ref, and
  // text edit mode toggles without touching the layer — both must bust the memo.
  if (prevProps.optimizedSrc !== nextProps.optimizedSrc) {
    return false;
  }
  if (prevProps.isEditing !== nextProps.isEditing) {
    return false;
  }

  const p = prevProps.layer;
  const n = nextProps.layer;

  if (p === n) {
    return true;
  }

  // Comprehensive deep equality check for nested objects (gradient, pathEffects, filters, stroke, animation, etc.)
  const deepEqual = (o1: any, o2: any, depth = 0): boolean => {
    if (o1 === o2) {
      return true;
    }
    if (!o1 || !o2 || typeof o1 !== 'object' || typeof o2 !== 'object' || depth > 5) {
      return o1 === o2;
    }
    if (Array.isArray(o1) && Array.isArray(o2)) {
      if (o1.length !== o2.length) {
        return false;
      }
      for (let i = 0; i < o1.length; i++) {
        if (!deepEqual(o1[i], o2[i], depth + 1)) {
          return false;
        }
      }
      return true;
    }
    const keys1 = Object.keys(o1);
    const keys2 = Object.keys(o2);
    if (keys1.length !== keys2.length) {
      return false;
    }
    for (const key of keys1) {
      if (!deepEqual(o1[key], o2[key], depth + 1)) {
        return false;
      }
    }
    return true;
  };

  return deepEqual(p, n);
};

export const GroupLayerItem = React.memo(
  React.forwardRef<HTMLDivElement, LayerItemProps & { children?: React.ReactNode }>(
    (
      {
        layer,
        isSelected,
        isHovered,
        isGroupContextActive,
        onPointerDown,
        onHoverChange,
        onDoubleClick,
        onResize,
        onRotate,
        onContextMenu,
        previewAnimation,
        maskPath,
        zoom,
        isInteracting,
        children,
      },
      ref
    ) => {
      const animStyle = useLiveLayerMotionStyle(
        layer,
        isSelected && previewAnimation ? previewAnimation : layer.animation
      );

      return (
        <div
          ref={ref}
          className={`absolute ${isHovered && !isSelected && !isInteracting ? 'ring-1 ring-brand-400' : ''}`}
          style={{
            ...mergeLayerMotionStyle(getLayerStyle(layer), animStyle),
            clipPath: maskPath,
            WebkitClipPath: maskPath,
            pointerEvents: 'none', // Groups pass hits to their visible children
          }}
          onPointerDown={(e) => {
            onPointerDown(e, layer);
          }}
          onPointerEnter={(e) => {
            e.stopPropagation();
            onHoverChange?.(layer.id);
          }}
          onPointerLeave={(e) => {
            e.stopPropagation();
            if (useStore.getState().hoveredLayerId === layer.id) {
              onHoverChange?.(layer.groupId ?? null);
            }
          }}
          onDoubleClick={(e) => {
            onDoubleClick?.(e, layer);
          }}
          onContextMenu={(e) => onContextMenu(e, layer.id)}
          data-layer-id={layer.id}
          data-type="group"
          data-group-context={isGroupContextActive ? 'true' : undefined}
        >
          {/* Subtle dashed context frame while editing a child drilled inside this group */}
          {isGroupContextActive && !isSelected && (
            <div
              data-testid={`group-context-outline-${layer.id}`}
              className="absolute inset-0 border border-dashed border-brand-400/70 pointer-events-none z-40"
            />
          )}

          {/* Render nested children */}
          <div className="relative w-full h-full pointer-events-none">{children}</div>

          {isSelected && <SelectionHandles layer={layer} zoom={zoom} onResize={onResize} onRotate={onRotate} />}
        </div>
      );
    }
  ),
  layerPropsAreEqual
);

/**
 * Image Layer Item
 */
export const ImageLayerItem = React.memo(
  React.forwardRef<HTMLDivElement, LayerItemProps>(
    (
      {
        layer,
        isSelected,
        isHovered,
        onPointerDown,
        onHoverChange,
        onResize,
        onRotate,
        onContextMenu,
        onDrop,
        previewAnimation,
        maskPath,
        optimizedSrc,
        onDoubleClick,
        zoom,
        isInteracting,
      },
      ref
    ) => {
      const imgLayer = layer as ImageLayer;
      const fxScope = React.useId().replace(/:/g, '');
      const isSmartFrame = React.useMemo(
        () => isHollowSmartPhotoFrame(imgLayer),
        [imgLayer.type, imgLayer.id, imgLayer.name, imgLayer.src, imgLayer.videoSrc]
      );
      const [isFrameDragOver, setIsFrameDragOver] = React.useState(false);
      const scaleX = imgLayer.flipX ? -1 : 1;
      const scaleY = imgLayer.flipY ? -1 : 1;
      const animStyle = useLiveLayerMotionStyle(
        imgLayer,
        isSelected && previewAnimation ? previewAnimation : imgLayer.animation
      );

      const renderGeom = computeImageRenderGeometry(imgLayer);
      const crop = renderGeom.crop;
      const imgScale = renderGeom.scaleX;

      const maskWrapperStyle = React.useMemo(
        () => ({
          borderRadius: `${imgLayer.cornerRadius || 0}px`,
          ...animStyle,
          ...(imgLayer.maskType === 'lasso' && imgLayer.maskPath
            ? { clipPath: `path('${imgLayer.maskPath}')` }
            : imgLayer.maskType === 'bitmap' && imgLayer.maskDataURL
              ? {
                  WebkitMaskImage: `url(${imgLayer.maskDataURL})`,
                  maskImage: `url(${imgLayer.maskDataURL})`,
                  WebkitMaskSize: '100% 100%',
                  maskSize: '100% 100%',
                  WebkitMaskRepeat: 'no-repeat',
                  maskRepeat: 'no-repeat',
                }
              : maskPath
                ? { clipPath: maskPath }
                : {}),
          backdropFilter: imgLayer.filters?.backdropBlur ? `blur(${imgLayer.filters.backdropBlur}px)` : 'none',
          WebkitBackdropFilter: imgLayer.filters?.backdropBlur ? `blur(${imgLayer.filters.backdropBlur}px)` : 'none',
        }),
        [
          imgLayer.cornerRadius,
          animStyle,
          imgLayer.maskType,
          imgLayer.maskPath,
          imgLayer.maskDataURL,
          maskPath,
          imgLayer.filters?.backdropBlur,
        ]
      );

      const f = imgLayer.filters;
      const filtersKey = f
        ? `${f.brightness ?? ''}|${f.contrast ?? ''}|${f.saturation ?? ''}|${f.grayscale ?? ''}|${f.blur ?? ''}|${f.blurType ?? ''}|${f.blurAngle ?? ''}|${f.blurCenterX ?? ''}|${f.blurCenterY ?? ''}|${f.sepia ?? ''}|${f.hueRotate ?? ''}|${f.vignette ?? ''}|${f.opacity ?? ''}|${f.backdropBlur ?? ''}|${f.artisticFilter ?? ''}`
        : '';
      const imgStyle = React.useMemo(() => {
        const flipTransform =
          scaleX !== 1 || scaleY !== 1
            ? ` translate(${scaleX < 0 ? renderGeom.renderWidth : 0}px, ${scaleY < 0 ? renderGeom.renderHeight : 0}px) scale(${scaleX}, ${scaleY})`
            : '';
        return {
          width: renderGeom.renderWidth,
          height: renderGeom.renderHeight,
          maxWidth: 'none' as const,
          maxHeight: 'none' as const,
          transform: `translate(${renderGeom.offsetX}px, ${renderGeom.offsetY}px)${flipTransform}`,
          transformOrigin: 'top left',
          filter: imgLayer.filters
            ? optimizedSrc
              ? // Pixel filters are baked into optimizedSrc; keep only the SVG artistic filter
                imgLayer.filters.artisticFilter
                ? `url(#${imgLayer.filters.artisticFilter})`
                : 'none'
              : `${imgLayer.filters.artisticFilter ? `url(#${imgLayer.filters.artisticFilter}) ` : ''}${buildFilterString(imgLayer.filters)}`
            : 'none',
        };
      }, [
        renderGeom.renderWidth,
        renderGeom.renderHeight,
        renderGeom.offsetX,
        renderGeom.offsetY,
        scaleX,
        scaleY,
        filtersKey,
        optimizedSrc,
      ]);

      return (
        <div
          ref={ref}
          role="img"
          aria-label={imgLayer.name || 'Image layer'}
          onPointerDown={(e) => onPointerDown(e, imgLayer)}
          onPointerEnter={(e) => {
            e.stopPropagation();
            onHoverChange?.(imgLayer.id);
          }}
          onPointerLeave={(e) => {
            e.stopPropagation();
            if (useStore.getState().hoveredLayerId === imgLayer.id) {
              onHoverChange?.(imgLayer.groupId ?? null);
            }
          }}
          onDoubleClick={(e) => {
            if (onDoubleClick?.(e, imgLayer) === true) {
              return;
            }
            if (!imgLayer.locked) {
              e.stopPropagation();
              if (isSvgDataUrl(imgLayer.src) && parseEditableSvg(imgLayer.src).textSlots.length > 0) {
                window.dispatchEvent(new CustomEvent('open-svg-text-editor', { detail: { layerId: imgLayer.id } }));
                return;
              }
              const st = useStore.getState();
              if (st.isCropMode && st.croppingLayerId === imgLayer.id) {
                st.applyCrop();
              } else {
                st.onCrop(imgLayer.id);
              }
            }
          }}
          onContextMenu={(e) => onContextMenu(e, imgLayer.id)}
          onDragOver={
            isSmartFrame
              ? (e) => {
                  const types = Array.from(e.dataTransfer.types || []);
                  if (types.includes('Files') || types.includes('text/plain') || types.includes('text/uri-list')) {
                    e.preventDefault();
                    e.stopPropagation();
                    e.dataTransfer.dropEffect = 'copy';
                    setIsFrameDragOver(true);
                  }
                }
              : undefined
          }
          onDragLeave={
            isSmartFrame
              ? (e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                    setIsFrameDragOver(false);
                  }
                }
              : undefined
          }
          onDrop={
            isSmartFrame
              ? (e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsFrameDragOver(false);
                  onDrop?.(e, imgLayer.id);
                }
              : undefined
          }
          className="absolute cursor-move group image-layer-item"
          data-layer-type="image"
          data-layer-id={imgLayer.id}
          data-smart-photo-frame={isSmartFrame ? 'true' : undefined}
          style={(() => {
            const base = getLayerStyle(imgLayer);
            const transformParts: string[] = [];
            if (imgLayer.perspective) {
              transformParts.push(`perspective(${imgLayer.perspective}px)`);
            }
            if (imgLayer.rotateX) {
              transformParts.push(`rotateX(${imgLayer.rotateX}deg)`);
            }
            if (imgLayer.rotateY) {
              transformParts.push(`rotateY(${imgLayer.rotateY}deg)`);
            }
            if (imgLayer.rotation) {
              transformParts.push(`rotate(${imgLayer.rotation}deg)`);
            }
            if (imgLayer.skewX || imgLayer.skewY) {
              transformParts.push(`skew(${imgLayer.skewX || 0}deg, ${imgLayer.skewY || 0}deg)`);
            }
            return {
              ...base,
              transform: transformParts.length > 0 ? transformParts.join(' ') : undefined,
              boxShadow:
                imgLayer.shadow && typeof imgLayer.shadow === 'object'
                  ? `${imgLayer.shadow.offsetX}px ${imgLayer.shadow.offsetY}px ${imgLayer.shadow.blur}px ${safeStr(imgLayer.shadow.color, '#000000')}`
                  : 'none',
              border:
                imgLayer.stroke && typeof imgLayer.stroke === 'object'
                  ? `${imgLayer.stroke.width}px solid ${safeStr(imgLayer.stroke.color, '#000000')}`
                  : 'none',
              borderRadius: `${imgLayer.cornerRadius || 0}px`,
              willChange: transformParts.length > 0 ? 'transform' : undefined,
            };
          })()}
        >
          {isFrameDragOver && isSmartFrame && (
            <div
              data-testid={`smart-frame-dropzone-${imgLayer.id}`}
              className="absolute inset-2 rounded-full border-2 border-dashed border-amber-400 bg-amber-400/15 flex items-center justify-center pointer-events-none z-50"
            >
              <span className="px-2.5 py-1 rounded-full bg-black/80 text-amber-300 text-[10px] font-black uppercase tracking-wider shadow-lg">
                Drop Photo Inside Frame
              </span>
            </div>
          )}
          {isHovered && !isSelected && !imgLayer.locked && !isInteracting && (
            <div
              data-testid={`hover-outline-${imgLayer.id}`}
              className="absolute -inset-0.5 border border-cyan-400/70 rounded-sm pointer-events-none z-40"
            />
          )}
          <StickerFilter layerId={imgLayer.id} effect={(imgLayer as any).stickerEffect} />
          <SurfaceEffectFilter layerId={imgLayer.id} effect={imgLayer.surfaceEffect} scopeId={fxScope} />

          <div
            className="w-full h-full overflow-hidden relative"
            style={{
              ...maskWrapperStyle,
              filter: buildLayerFxFilter(
                imgLayer.id,
                (imgLayer as any).stickerEffect?.enabled,
                imgLayer.surfaceEffect,
                undefined,
                fxScope
              ),
            }}
          >
            {imgLayer.videoSrc ? (
              <SyncedVideoElement
                src={imgLayer.videoSrc}
                poster={optimizedSrc || imgLayer.src || undefined}
                loop={imgLayer.videoLoop !== false}
                muted={imgLayer.videoMuted !== false}
                volume={imgLayer.videoVolume ?? 0.85}
                startOffset={imgLayer.videoStartOffset ?? 0}
                playbackRate={imgLayer.videoPlaybackRate ?? 1}
                fit="cover"
                className="w-full h-full"
                style={{
                  transform: `scale(${scaleX}, ${scaleY})`,
                  transformOrigin: 'center center',
                  filter: imgStyle.filter,
                }}
                testId={`video-layer-el-${imgLayer.id}`}
              />
            ) : (
              <img
                src={optimizedSrc || imgLayer.src}
                className="pointer-events-none block"
                alt=""
                style={imgStyle}
                draggable={false}
              />
            )}
            {imgLayer.inpaintNodes
              ?.filter((node) => node.enabled)
              .map((node) => {
                // Patch covers the crop region it was captured with; legacy nodes
                // (no capturedCrop) keep the old fill-the-frame behavior
                const cap = node.capturedCrop || crop;
                return (
                  <img
                    key={node.id}
                    src={node.patchSrc}
                    className="absolute pointer-events-none block"
                    style={{
                      left: (cap.x - crop.x) * imgScale,
                      top: (cap.y - crop.y) * imgScale,
                      width: cap.width * imgScale,
                      height: cap.height * imgScale,
                      maxWidth: 'none',
                      opacity: node.opacity,
                      transform: `scale(${scaleX}, ${scaleY})`,
                      transformOrigin: 'center center',
                    }}
                    alt="Cropped image layer"
                  />
                );
              })}
            {imgLayer.colorTint?.enabled && imgLayer.colorTint.color && (
              <div
                className="absolute inset-0 pointer-events-none z-10"
                style={{
                  backgroundColor: imgLayer.colorTint.color,
                  opacity: imgLayer.colorTint.opacity ?? 0.5,
                  mixBlendMode: imgLayer.colorTint.blendMode || 'color',
                }}
              />
            )}
            {imgLayer.relight?.enabled && (
              <div
                data-testid={`relight-preview-${imgLayer.id}`}
                className="absolute inset-0 pointer-events-none z-10"
                style={{
                  background: `radial-gradient(circle at ${Math.round((imgLayer.relight.x ?? 0.25) * 100)}% ${Math.round((imgLayer.relight.y ?? 0.25) * 100)}%, ${imgLayer.relight.color || '#F59E0B'} 0%, transparent 72%)`,
                  opacity: Math.max(0.08, Math.min(0.85, (imgLayer.relight.intensity ?? 60) / 115)),
                  mixBlendMode: imgLayer.relight.ambientTone === 'dramatic' ? 'hard-light' : 'soft-light',
                }}
              />
            )}
            {imgLayer.isProcessing && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/20 backdrop-blur-[1px] rounded-lg animate-pulse pointer-events-none">
                <div className="w-5 h-5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
              </div>
            )}
          </div>

          {isSelected && <SelectionHandles layer={imgLayer} zoom={zoom} onResize={onResize} onRotate={onRotate} />}
        </div>
      );
    }
  ),
  layerPropsAreEqual
);

ImageLayerItem.displayName = 'ImageLayerItem';

const parseCssGradient = (colorStr: string | undefined) => {
  if (!colorStr || typeof colorStr !== 'string') {
    return null;
  }
  const isLinear = colorStr.startsWith('linear-gradient(');
  const isRadial = colorStr.startsWith('radial-gradient(');
  if (!isLinear && !isRadial) {
    return null;
  }

  try {
    const content = colorStr.slice(colorStr.indexOf('(') + 1, colorStr.lastIndexOf(')'));
    const parts = content.split(/,(?![^(]*\))/).map((s) => s.trim());
    let angle = 90;
    let colorParts = parts;

    if (isLinear && parts[0].includes('deg')) {
      angle = parseFloat(parts[0].replace('deg', '').trim()) || 90;
      colorParts = parts.slice(1);
    } else if (isRadial && (parts[0].includes('circle') || parts[0].includes('ellipse') || parts[0].includes('at '))) {
      colorParts = parts.slice(1);
    }

    const colors = colorParts.map((part, idx) => {
      const tokens = part.trim().split(/\s+/);
      const color = tokens[0] || '#000000';
      let position = idx / Math.max(1, colorParts.length - 1);
      if (tokens[1] && tokens[1].endsWith('%')) {
        position = parseFloat(tokens[1].replace('%', '')) / 100;
      }
      return { color, position: isNaN(position) ? idx / Math.max(1, colorParts.length - 1) : position };
    });

    return {
      enabled: true,
      type: isRadial ? ('radial' as const) : ('linear' as const),
      angle,
      colors,
    };
  } catch {
    return null;
  }
};

/**
 * Shape Layer Item
 */
export const ShapeLayerItem = React.memo(
  React.forwardRef<HTMLDivElement, LayerItemProps>(
    (
      {
        layer,
        isSelected,
        isHovered,
        onPointerDown,
        onHoverChange,
        onResize,
        onRotate,
        onContextMenu,
        onDoubleClick,
        onDrop,
        previewAnimation,
        maskPath,
        isInteracting,
      },
      ref
    ) => {
      const shapeLayer = layer as ShapeLayer;
      const fxScope = React.useId().replace(/:/g, '');
      const [isDragOver, setIsDragOver] = React.useState(false);
      const trimActive = hasTrimPathMotion(shapeLayer.animation);
      const trimMotionTime = useStore((s) =>
        trimActive && (s.motionIsPlaying || s.showMotionTimeline || (s.motionCurrentTime ?? 0) > 0)
          ? s.motionCurrentTime || 0
          : 0
      );
      const trimDash = React.useMemo(() => {
        if (!trimActive) {
          return null;
        }
        const kf = evaluateKeyframeTracks(shapeLayer.animation?.keyframes, trimMotionTime);
        const start = kf.trimStart ?? shapeLayer.animation?.trimPath?.start ?? 0;
        const end = kf.trimEnd ?? shapeLayer.animation?.trimPath?.end ?? 100;
        const offset = shapeLayer.animation?.trimPath?.offset ?? 0;
        return computeTrimPathDashStyle(start, end, offset, 100);
      }, [trimActive, shapeLayer.animation?.keyframes, shapeLayer.animation?.trimPath, trimMotionTime]);
      const rawGrad: any = shapeLayer.gradient;
      const hasShapeGrad =
        rawGrad &&
        rawGrad.enabled !== false &&
        ((Array.isArray(rawGrad.colors) && rawGrad.colors.length > 0) ||
          (Array.isArray(rawGrad.stops) && rawGrad.stops.length > 0));
      const activeGrad = hasShapeGrad ? rawGrad : parseCssGradient(shapeLayer.color);
      const clipPath = getLayerClipPath(shapeLayer);
      const animStyle = useLiveLayerMotionStyle(
        shapeLayer,
        isSelected && previewAnimation ? previewAnimation : shapeLayer.animation
      );

      const containerStyle = React.useMemo(() => {
        const base = getLayerStyle(shapeLayer);
        const flipX = shapeLayer.flipX ? -1 : 1;
        const flipY = shapeLayer.flipY ? -1 : 1;
        return {
          ...base,
          transform: `${shapeLayer.perspective ? `perspective(${shapeLayer.perspective}px)` : ''} rotateX(${shapeLayer.rotateX || 0}deg) rotateY(${shapeLayer.rotateY || 0}deg) ${base.transform} scale(${flipX}, ${flipY}) skew(${shapeLayer.skewX || 0}deg, ${shapeLayer.skewY || 0}deg)`,
          willChange: 'transform',
        };
      }, [shapeLayer]);

      const innerStyle = React.useMemo(() => {
        const getRadius = () => {
          if (shapeLayer.type === 'circle') {
            return '50%';
          }
          if (shapeLayer.type === 'path') {
            return undefined;
          }
          if ((shapeLayer as ShapeLayer).cornerRadiusPerCorner) {
            const r = (shapeLayer as ShapeLayer).cornerRadiusPerCorner!;
            return `${r.tl}px ${r.tr}px ${r.br}px ${r.bl}px`;
          }
          return `${shapeLayer.cornerRadius}px`;
        };

        const buildShadow = () => {
          if (!shapeLayer.shadow || typeof shapeLayer.shadow !== 'object') {
            return 'none';
          }
          const s = shapeLayer.shadow;
          const opacity = Math.max(0, Math.min(1, s.opacity ?? 1));
          const rawColor = safeStr(s.color, '#000000');
          const color = opacity < 1 && rawColor.startsWith('#') ? hexToRgba(rawColor, opacity) : rawColor;
          const inset = s.inset ? 'inset ' : '';
          return `${inset}${s.offsetX}px ${s.offsetY}px ${s.blur}px ${color}`;
        };

        const buildCssGradient = () => {
          const gradStops = activeGrad?.colors?.length ? activeGrad.colors : activeGrad?.stops;
          if (!activeGrad || activeGrad.enabled === false || !gradStops?.length) {
            return 'none';
          }
          const stops = gradStops
            .map((c: any, idx: number) => {
              const rawPos =
                typeof c.position === 'number'
                  ? c.position
                  : typeof c.offset === 'number'
                    ? c.offset
                    : idx / Math.max(1, gradStops.length - 1);
              const pct = rawPos > 1 ? rawPos : rawPos * 100;
              return `${c.color} ${Math.round(pct)}%`;
            })
            .join(', ');
          if (activeGrad.type === 'radial') {
            return `radial-gradient(circle, ${stops})`;
          }
          return `linear-gradient(${activeGrad.angle ?? 180}deg, ${stops})`;
        };

        const buildShapeBorder = () => {
          if (shapeLayer.pathData || shapeLayer.type === 'path') {
            return undefined;
          }
          const rawStroke: any = shapeLayer.stroke;
          if (!rawStroke) {
            return undefined;
          }
          if (typeof rawStroke === 'string') {
            const sw = Number((shapeLayer as any).strokeWidth) || 2;
            return `${sw}px solid ${rawStroke}`;
          }
          if (typeof rawStroke === 'object') {
            if (rawStroke.enabled === false) {
              return undefined;
            }
            const sw = Number(rawStroke.width ?? (shapeLayer as any).strokeWidth ?? 0);
            if (!Number.isFinite(sw) || sw <= 0) {
              return undefined;
            }
            const color = safeStr(rawStroke.color, '#ffffff');
            const style = rawStroke.style === 'dashed' || rawStroke.style === 'dotted' ? rawStroke.style : 'solid';
            return `${sw}px ${style} ${color}`;
          }
          return undefined;
        };

        const cssGradient = shapeLayer.type === 'path' ? 'none' : buildCssGradient();
        const hasImageOrBg = Boolean(shapeLayer.imageFill || shapeLayer.backgroundImage);

        return {
          ...animStyle,
          backgroundColor:
            shapeLayer.type === 'path' || (!hasImageOrBg && cssGradient !== 'none')
              ? 'transparent'
              : safeStr(shapeLayer.color, '#e4e4e7'),
          backgroundImage:
            shapeLayer.type === 'path'
              ? 'none'
              : shapeLayer.imageFill
                ? `url(${shapeLayer.imageFill.src})`
                : shapeLayer.backgroundImage
                  ? `url(${shapeLayer.backgroundImage})`
                  : cssGradient,
          backgroundPosition: shapeLayer.imageFill
            ? `${50 + (shapeLayer.imageFill.offsetX || 0)}% ${50 + (shapeLayer.imageFill.offsetY || 0)}%`
            : 'center',
          backgroundRepeat: 'no-repeat',
          backgroundSize:
            shapeLayer.imageFill?.scale && shapeLayer.imageFill.scale !== 1
              ? `${Math.round(shapeLayer.imageFill.scale * 100)}%`
              : shapeLayer.imageFill?.fit === 'contain'
                ? 'contain'
                : 'cover',
          borderRadius: getRadius(),
          border: buildShapeBorder(),
          boxSizing: 'border-box' as const,
          clipPath: shapeLayer.type === 'path' ? undefined : clipPath,
          WebkitClipPath: shapeLayer.type === 'path' ? undefined : clipPath,
          overflow: shapeLayer.patternFill?.enabled ? 'hidden' : undefined,
          filter: shapeLayer.filters ? buildFilterString(shapeLayer.filters) : 'none',
          backdropFilter: shapeLayer.filters?.backdropBlur ? `blur(${shapeLayer.filters.backdropBlur}px)` : 'none',
          WebkitBackdropFilter: shapeLayer.filters?.backdropBlur
            ? `blur(${shapeLayer.filters.backdropBlur}px)`
            : 'none',
          boxShadow: buildShadow(),
          ...(maskPath ? { clipPath: maskPath, WebkitClipPath: maskPath } : {}),
        };
      }, [animStyle, shapeLayer, activeGrad, clipPath, maskPath]);

      const hasStickerEffect = (shapeLayer as any).stickerEffect?.enabled;
      const hasClippedPhoto = Boolean(shapeLayer.imageFill?.src || shapeLayer.backgroundImage);

      return (
        <div
          ref={ref}
          role="img"
          data-testid={`shape-layer-${shapeLayer.id}`}
          data-layer-id={shapeLayer.id}
          aria-label={shapeLayer.name || 'Shape layer'}
          onPointerDown={(e) => onPointerDown(e, shapeLayer)}
          onPointerEnter={(e) => {
            e.stopPropagation();
            onHoverChange?.(shapeLayer.id);
          }}
          onPointerLeave={(e) => {
            e.stopPropagation();
            if (useStore.getState().hoveredLayerId === shapeLayer.id) {
              onHoverChange?.(shapeLayer.groupId ?? null);
            }
          }}
          onContextMenu={(e) => onContextMenu(e, shapeLayer.id)}
          onDoubleClick={(e) => {
            if (onDoubleClick?.(e, shapeLayer) === true) {
              return;
            }
            if (!shapeLayer.locked && hasClippedPhoto) {
              e.stopPropagation();
              useStore.getState().setMaskCropLayerId(shapeLayer.id);
              return;
            }
            if (!shapeLayer.locked && shapeLayer.type === 'path') {
              e.stopPropagation();
              window.dispatchEvent(new CustomEvent('open-vector-node-editor', { detail: { layerId: shapeLayer.id } }));
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
            e.dataTransfer.dropEffect = 'copy';
            if (!isDragOver) {
              setIsDragOver(true);
            }
          }}
          onDragLeave={() => {
            if (isDragOver) {
              setIsDragOver(false);
            }
          }}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragOver(false);
            onDrop?.(e, shapeLayer.id);
          }}
          className="absolute cursor-move group shape-layer-item shape-layer"
          style={containerStyle}
        >
          <StickerFilter layerId={shapeLayer.id} effect={(shapeLayer as any).stickerEffect} />
          <SurfaceEffectFilter layerId={shapeLayer.id} effect={shapeLayer.surfaceEffect} scopeId={fxScope} />
          {isHovered && !isSelected && !shapeLayer.locked && !isDragOver && !isInteracting && (
            <div
              data-testid={`hover-outline-${shapeLayer.id}`}
              className="absolute -inset-0.5 border border-cyan-400/70 rounded-sm pointer-events-none z-40"
            />
          )}
          {isDragOver && !shapeLayer.locked && (
            <div className="absolute -inset-1 border-2 border-dashed border-cyan-400 bg-cyan-400/10 rounded-md pointer-events-none z-50 flex items-center justify-center">
              <span className="px-2 py-0.5 rounded bg-cyan-500 text-black text-[10px] font-bold tracking-wider uppercase shadow">
                Drop to Clip
              </span>
            </div>
          )}
          <div
            className="w-full h-full relative"
            style={{
              ...innerStyle,
              filter: buildLayerFxFilter(
                shapeLayer.id,
                hasStickerEffect,
                shapeLayer.surfaceEffect,
                innerStyle.filter as string | undefined,
                fxScope
              ),
            }}
          >
            {shapeLayer.pathData &&
              (() => {
                const brushType = shapeLayer.brushType;
                const isDrawingPath = shapeLayer.id?.startsWith('draw_') || !!brushType;

                if (isDrawingPath) {
                  return (
                    <BrushStrokeRenderer
                      id={shapeLayer.id}
                      pathData={shapeLayer.pathData}
                      width={shapeLayer.width}
                      height={shapeLayer.height}
                      viewBox={shapeLayer.viewBox}
                      brushType={brushType}
                      color={shapeLayer.color}
                      strokeWidth={shapeLayer.stroke?.width}
                      opacity={shapeLayer.opacity}
                      mode="canvas"
                    />
                  );
                }

                return (
                  <svg
                    width="100%"
                    height="100%"
                    viewBox={shapeLayer.viewBox || `0 0 ${shapeLayer.width} ${shapeLayer.height}`}
                    style={{ overflow: 'visible' }}
                    preserveAspectRatio="none"
                  >
                    <defs>
                      {activeGrad &&
                        activeGrad.enabled !== false &&
                        (() => {
                          const svgStops = activeGrad.colors?.length ? activeGrad.colors : activeGrad.stops || [];
                          if (svgStops.length === 0) {
                            return null;
                          }
                          const renderStops = () =>
                            svgStops.map((c: any, idx: number) => {
                              const rawPos =
                                typeof c.position === 'number'
                                  ? c.position
                                  : typeof c.offset === 'number'
                                    ? c.offset
                                    : idx / Math.max(1, svgStops.length - 1);
                              const pct = rawPos > 1 ? rawPos : rawPos * 100;
                              return <stop key={idx} offset={`${Math.round(pct)}%`} stopColor={c.color} />;
                            });
                          return activeGrad.type === 'radial' ? (
                            <radialGradient id={`gradient-${shapeLayer.id}`} cx="50%" cy="50%" r="50%">
                              {renderStops()}
                            </radialGradient>
                          ) : (
                            <linearGradient
                              id={`gradient-${shapeLayer.id}`}
                              x1="0%"
                              y1="0%"
                              x2="100%"
                              y2="0%"
                              gradientTransform={activeGrad.angle ? `rotate(${activeGrad.angle}, 0.5, 0.5)` : undefined}
                            >
                              {renderStops()}
                            </linearGradient>
                          );
                        })()}
                      {(shapeLayer.pathEffects?.roughen?.amount ?? 0) > 0 && (
                        <filter id={`roughen-${shapeLayer.id}`}>
                          <feTurbulence type="turbulence" baseFrequency="0.8" numOctaves="1" result="noise" />
                          <feDisplacementMap
                            in="SourceGraphic"
                            in2="noise"
                            scale={shapeLayer.pathEffects?.roughen?.amount || 0}
                            xChannelSelector="R"
                            yChannelSelector="G"
                          />
                        </filter>
                      )}
                      {(shapeLayer.pathEffects?.zigzag?.amplitude ?? 0) > 0 && (
                        <filter id={`zigzag-${shapeLayer.id}`}>
                          <feTurbulence
                            type="turbulence"
                            baseFrequency={(shapeLayer.pathEffects?.zigzag?.frequency || 1) / 100}
                            numOctaves="1"
                            result="noise"
                          />
                          <feDisplacementMap
                            in="SourceGraphic"
                            in2="noise"
                            scale={shapeLayer.pathEffects?.zigzag?.amplitude || 0}
                            xChannelSelector="R"
                            yChannelSelector="G"
                          />
                        </filter>
                      )}
                      {shapeLayer.strokeProfile && shapeLayer.strokeProfile !== 'uniform' && (
                        <>
                          <linearGradient id={`taper-mask-${shapeLayer.id}`} x1="0%" y1="0%" x2="100%" y2="0%">
                            {shapeLayer.strokeProfile === 'taper-start' || shapeLayer.strokeProfile === 'taper-both' ? (
                              <stop offset="0%" stopColor="#000" stopOpacity="0" />
                            ) : (
                              <stop offset="0%" stopColor="#000" stopOpacity="1" />
                            )}
                            <stop offset="50%" stopColor="#000" stopOpacity="1" />
                            {shapeLayer.strokeProfile === 'taper-end' || shapeLayer.strokeProfile === 'taper-both' ? (
                              <stop offset="100%" stopColor="#000" stopOpacity="0" />
                            ) : (
                              <stop offset="100%" stopColor="#000" stopOpacity="1" />
                            )}
                          </linearGradient>
                          <mask id={`taper-${shapeLayer.id}`}>
                            <rect width="100%" height="100%" fill={`url(#taper-mask-${shapeLayer.id})`} />
                          </mask>
                        </>
                      )}
                      {(shapeLayer.imageFill?.src ||
                        shapeLayer.backgroundImage ||
                        shapeLayer.color === 'frame-placeholder') && (
                        <clipPath id={`path-clip-${shapeLayer.id}`}>
                          <path d={shapeLayer.pathData} />
                        </clipPath>
                      )}
                      {shapeLayer.color === 'frame-placeholder' &&
                        !shapeLayer.imageFill?.src &&
                        !shapeLayer.backgroundImage && (
                          <linearGradient id={`frame-sky-${shapeLayer.id}`} x1="0%" y1="0%" x2="0%" y2="100%">
                            <stop offset="0%" stopColor="#bfe6ff" />
                            <stop offset="65%" stopColor="#e8f6ff" />
                            <stop offset="100%" stopColor="#ffffff" />
                          </linearGradient>
                        )}
                    </defs>
                    {(shapeLayer.pathEffects?.offset?.distance ?? 0) > 0 && (
                      <path
                        d={shapeLayer.pathData}
                        fill="none"
                        stroke={shapeLayer.color}
                        strokeWidth={(shapeLayer.pathEffects?.offset?.distance || 0) * 2}
                        opacity={0.35}
                      />
                    )}
                    <path
                      d={shapeLayer.pathData}
                      fill={
                        shapeLayer.imageFill?.src || shapeLayer.backgroundImage
                          ? 'transparent'
                          : shapeLayer.color === 'frame-placeholder'
                            ? `url(#frame-sky-${shapeLayer.id})`
                            : activeGrad && activeGrad.enabled
                              ? `url(#gradient-${shapeLayer.id})`
                              : shapeLayer.color === 'transparent' || shapeLayer.color === 'none'
                                ? 'none'
                                : shapeLayer.color || '#e4e4e7'
                      }
                      filter={
                        (shapeLayer.pathEffects?.zigzag?.amplitude ?? 0) > 0
                          ? `url(#zigzag-${shapeLayer.id})`
                          : (shapeLayer.pathEffects?.roughen?.amount ?? 0) > 0
                            ? `url(#roughen-${shapeLayer.id})`
                            : undefined
                      }
                    />
                    {shapeLayer.color === 'frame-placeholder' &&
                      !shapeLayer.imageFill?.src &&
                      !shapeLayer.backgroundImage && (
                        <g clipPath={`url(#path-clip-${shapeLayer.id})`} pointerEvents="none">
                          <circle cx="52%" cy="28%" r="16%" fill="#ffffff" fillOpacity="0.92" />
                          <circle cx="38%" cy="32%" r="12%" fill="#ffffff" fillOpacity="0.92" />
                          <circle cx="66%" cy="33%" r="11%" fill="#ffffff" fillOpacity="0.92" />
                          <path d="M -10,82 Q 25,62 58,76 T 115,72 L 115,110 L -10,110 Z" fill="#84b819" />
                          <path d="M -10,92 Q 40,74 82,86 T 115,84 L 115,110 L -10,110 Z" fill="#63960d" />
                        </g>
                      )}
                    {(shapeLayer.imageFill?.src || shapeLayer.backgroundImage) && (
                      <g clipPath={`url(#path-clip-${shapeLayer.id})`}>
                        <image
                          href={shapeLayer.imageFill?.src || shapeLayer.backgroundImage}
                          x={0}
                          y={0}
                          width="100%"
                          height="100%"
                          preserveAspectRatio={
                            shapeLayer.imageFill?.fit === 'contain' ? 'xMidYMid meet' : 'xMidYMid slice'
                          }
                          style={{
                            transform: `translate(${shapeLayer.imageFill?.offsetX || 0}%, ${shapeLayer.imageFill?.offsetY || 0}%) scale(${shapeLayer.imageFill?.scale || 1})`,
                            transformOrigin: 'center center',
                          }}
                        />
                      </g>
                    )}
                    {(() => {
                      const stroke = shapeLayer.stroke;
                      let w = stroke?.width || 0;
                      // Fallback: If it's a vector path with transparent/no fill, ensure minimum 2px stroke visibility
                      if (
                        w <= 0 &&
                        (shapeLayer.type === 'path' ||
                          shapeLayer.color === 'transparent' ||
                          shapeLayer.color === 'none')
                      ) {
                        w = 2;
                      }
                      if (w <= 0) {
                        return null;
                      }
                      const profile = shapeLayer.strokeProfile || 'uniform';
                      const alignment = stroke?.alignment || 'center';

                      if (profile === 'uniform') {
                        if (alignment === 'inside') {
                          return (
                            <path
                              d={shapeLayer.pathData}
                              fill={
                                activeGrad && activeGrad.enabled
                                  ? `url(#gradient-${shapeLayer.id})`
                                  : shapeLayer.color || '#e4e4e7'
                              }
                              stroke={stroke?.color || shapeLayer.color}
                              strokeWidth={w}
                              strokeLinecap={stroke?.cap || 'round'}
                              strokeLinejoin={stroke?.join || 'round'}
                              pathLength={trimDash ? 100 : undefined}
                              strokeDasharray={trimDash ? trimDash.strokeDasharray : shapeLayer.strokeDasharray}
                              strokeDashoffset={trimDash ? trimDash.strokeDashoffset : undefined}
                              paintOrder="stroke fill"
                            />
                          );
                        }
                        if (alignment === 'outside') {
                          return (
                            <path
                              d={shapeLayer.pathData}
                              fill="none"
                              stroke={stroke?.color || shapeLayer.color}
                              strokeWidth={w * 2}
                              strokeLinecap={stroke?.cap || 'round'}
                              strokeLinejoin={stroke?.join || 'round'}
                              pathLength={trimDash ? 100 : undefined}
                              strokeDasharray={trimDash ? trimDash.strokeDasharray : shapeLayer.strokeDasharray}
                              strokeDashoffset={trimDash ? trimDash.strokeDashoffset : undefined}
                            />
                          );
                        }
                        return (
                          <path
                            d={shapeLayer.pathData}
                            fill="none"
                            stroke={stroke?.color || shapeLayer.color}
                            strokeWidth={w}
                            strokeLinecap={stroke?.cap || 'round'}
                            strokeLinejoin={stroke?.join || 'round'}
                            pathLength={trimDash ? 100 : undefined}
                            strokeDasharray={trimDash ? trimDash.strokeDasharray : shapeLayer.strokeDasharray}
                            strokeDashoffset={trimDash ? trimDash.strokeDashoffset : undefined}
                          />
                        );
                      } else {
                        const widthFn = profileWidthFn(profile, w);
                        const samples = shapeLayer.strokeQuality === 'fast' ? 48 : 128;
                        const outline = buildVariableStrokeOutline(shapeLayer.pathData!, widthFn, samples);
                        if (!outline) {
                          return null;
                        }
                        return <path d={outline} fill={stroke?.color || shapeLayer.color} />;
                      }
                    })()}
                  </svg>
                );
              })()}
            {shapeLayer.patternFill?.enabled && shapeLayer.patternFill.src && (
              <div
                data-testid={`shape-pattern-fill-${shapeLayer.id}`}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 overflow-hidden"
                style={{
                  borderRadius: innerStyle.borderRadius,
                  clipPath: innerStyle.clipPath,
                  WebkitClipPath: innerStyle.WebkitClipPath,
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    top: '-50%',
                    left: '-50%',
                    width: '200%',
                    height: '200%',
                    backgroundImage: `url(${shapeLayer.patternFill.src})`,
                    backgroundRepeat: 'repeat',
                    backgroundSize: `${Math.max(32, Math.round(((shapeLayer.patternFill.scale || 100) / 100) * 200))}px`,
                    opacity: shapeLayer.patternFill.opacity ?? 1,
                    transform: `rotate(${shapeLayer.patternFill.rotation || 0}deg)`,
                    transformOrigin: 'center center',
                  }}
                />
              </div>
            )}
          </div>
          {isSelected && <SelectionHandles layer={shapeLayer} onResize={onResize} onRotate={onRotate} />}
        </div>
      );
    }
  ),
  layerPropsAreEqual
);

ShapeLayerItem.displayName = 'ShapeLayerItem';

/**
 * Text Layer Item
 */
export const TextLayerItem = React.memo(
  React.forwardRef<HTMLDivElement, LayerItemProps>(
    (
      {
        layer,
        isSelected,
        isHovered,
        onPointerDown,
        onHoverChange,
        onResize,
        onRotate,
        onContextMenu,
        onDoubleClick,
        onDrop,
        previewAnimation,
        maskPath,
        isEditing,
        textEditRef,
        onFinishEditing,
        isInteracting,
      },
      ref
    ) => {
      const textLayer = layer as TextLayer;
      const fxScope = React.useId().replace(/:/g, '');
      const [isDragOver, setIsDragOver] = React.useState(false);
      const maskImageSrc = textLayer.imageFill?.src || (textLayer as any).textTextureUrl;
      const fontVariationSettings = formatFontVariationSettings(textLayer.variableAxes);
      React.useEffect(() => {
        if (textLayer.fontFamily) {
          loadFont(textLayer.fontFamily);
        }
      }, [textLayer.fontFamily]);
      const animStyle = useLiveLayerMotionStyle(
        textLayer,
        isSelected && previewAnimation ? previewAnimation : textLayer.animation
      );
      const grad: any = textLayer.gradient;
      const isGradientColor =
        textLayer.color?.startsWith('linear-gradient') ||
        textLayer.color?.startsWith('radial-gradient') ||
        (grad && grad.enabled);
      const gradientStr =
        textLayer.color?.startsWith('linear-gradient') || textLayer.color?.startsWith('radial-gradient')
          ? textLayer.color
          : grad && grad.colors
            ? `${grad.type === 'radial' ? 'radial-gradient(circle' : `linear-gradient(${grad.angle || 90}deg`}, ${grad.colors.map((c: any) => `${c.color} ${c.position * 100}%`).join(', ')})`
            : grad && grad.startColor && grad.endColor
              ? `linear-gradient(${grad.angle || 90}deg, ${grad.startColor} 0%, ${grad.endColor} 100%)`
              : '';

      return (
        <div
          ref={ref}
          role="textbox"
          data-testid={`text-layer-${textLayer.id}`}
          data-layer-id={textLayer.id}
          aria-label={textLayer.name || 'Text layer'}
          onPointerDown={(e) => {
            if (isEditing) {
              e.stopPropagation();
              return;
            }
            onPointerDown(e, textLayer);
          }}
          onPointerEnter={(e) => {
            e.stopPropagation();
            onHoverChange?.(textLayer.id);
          }}
          onPointerLeave={(e) => {
            e.stopPropagation();
            if (useStore.getState().hoveredLayerId === textLayer.id) {
              onHoverChange?.(textLayer.groupId ?? null);
            }
          }}
          onContextMenu={(e) => onContextMenu(e, textLayer.id)}
          onDoubleClick={(e) => {
            if (e.altKey && maskImageSrc && !textLayer.locked) {
              e.stopPropagation();
              useStore.getState().setMaskCropLayerId(textLayer.id);
              return;
            }
            if (onDoubleClick) {
              onDoubleClick(e, textLayer);
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
            e.dataTransfer.dropEffect = 'copy';
            if (!isDragOver) {
              setIsDragOver(true);
            }
          }}
          onDragLeave={() => {
            if (isDragOver) {
              setIsDragOver(false);
            }
          }}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragOver(false);
            onDrop?.(e, textLayer.id);
          }}
          className={`absolute group text-layer-item text-layer ${isEditing ? 'cursor-text select-text z-50' : 'cursor-move'}`}
          style={{
            ...mergeLayerMotionStyle(getLayerStyle(textLayer), animStyle),
            minHeight: textLayer.height ? `${textLayer.height}px` : undefined,
            height: 'auto', // Override getLayerStyle height for TextLayers which auto-flow
          }}
        >
          {isHovered && !isSelected && !textLayer.locked && !isDragOver && !isInteracting && (
            <div
              data-testid={`hover-outline-${textLayer.id}`}
              className="absolute -inset-0.5 border border-cyan-400/70 rounded-sm pointer-events-none z-40"
            />
          )}
          {isDragOver && !textLayer.locked && (
            <div className="absolute -inset-1 border-2 border-dashed border-cyan-400 bg-cyan-400/10 rounded-md pointer-events-none z-50 flex items-center justify-center">
              <span className="px-2 py-0.5 rounded bg-cyan-500 text-black text-[10px] font-bold tracking-wider uppercase shadow">
                Drop to Clip
              </span>
            </div>
          )}
          <StickerFilter layerId={textLayer.id} effect={(textLayer as any).stickerEffect} />
          <SurfaceEffectFilter layerId={textLayer.id} effect={textLayer.surfaceEffect} scopeId={fxScope} />
          <div
            ref={isEditing ? textEditRef : undefined}
            contentEditable={isEditing}
            suppressContentEditableWarning={true}
            onBlur={onFinishEditing}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && e.shiftKey) {
                e.preventDefault();
                onFinishEditing?.();
              }
            }}
            className={`${isEditing ? 'min-w-[30px] select-text outline-dashed outline-2 outline-brand-500/60 outline-offset-4 bg-brand-500/[0.02] caret-brand-500' : 'outline-none'} ${textLayer.neonGlow?.enabled && textLayer.neonGlow?.flicker ? 'animate-neon-flicker' : ''}`.trim()}
            style={{
              fontFamily: formatFontFamilyCss(textLayer.fontFamily),
              fontSize: `${typeof textLayer.fontSize === 'number' ? textLayer.fontSize : 16}px`,
              fontWeight: textLayer.fontWeight,
              fontStyle: textLayer.fontStyle,
              ...(fontVariationSettings ? { fontVariationSettings } : {}),
              color: isGradientColor || maskImageSrc ? 'transparent' : safeStr(textLayer.color, '#000000'),
              backgroundImage: maskImageSrc ? `url(${maskImageSrc})` : isGradientColor ? gradientStr : undefined,
              backgroundPosition: textLayer.imageFill
                ? `${50 + (textLayer.imageFill.offsetX || 0)}% ${50 + (textLayer.imageFill.offsetY || 0)}%`
                : 'center',
              backgroundSize:
                textLayer.imageFill?.scale && textLayer.imageFill.scale !== 1
                  ? `${Math.round(textLayer.imageFill.scale * 100)}%`
                  : textLayer.imageFill?.fit === 'contain'
                    ? 'contain'
                    : 'cover',
              display: isGradientColor || maskImageSrc ? 'inline-block' : undefined,
              width: '100%',
              paddingBottom: isGradientColor || maskImageSrc ? '0.18em' : undefined,
              marginBottom: isGradientColor || maskImageSrc ? '-0.18em' : undefined,
              WebkitBoxDecorationBreak: isGradientColor || maskImageSrc ? 'clone' : undefined,
              boxDecorationBreak: isGradientColor || maskImageSrc ? 'clone' : undefined,
              WebkitBackgroundClip: isGradientColor || maskImageSrc ? 'text' : undefined,
              backgroundClip: isGradientColor || maskImageSrc ? 'text' : undefined,
              WebkitTextFillColor: isGradientColor || maskImageSrc ? 'transparent' : undefined,
              textAlign: textLayer.textAlign,
              letterSpacing:
                textLayer.letterSpacing !== null && textLayer.letterSpacing !== undefined
                  ? `${textLayer.letterSpacing}px`
                  : undefined,
              lineHeight: textLayer.lineHeight || 1.35,
              fontKerning: textLayer.kerning && textLayer.kerning > 0 ? 'normal' : 'none',
              fontFeatureSettings: textLayer.ligatures !== false ? '"liga" 1, "kern" 1' : '"liga" 0, "kern" 0',
              textDecoration: textLayer.textDecoration,
              textTransform: textLayer.textTransform,
              writingMode: textLayer.writingMode === 'vertical-rl' ? 'vertical-rl' : 'horizontal-tb',
              textOrientation: textLayer.writingMode === 'vertical-rl' ? 'mixed' : undefined,
              whiteSpace: 'pre-wrap',
              wordBreak: 'normal',
              overflowWrap: 'break-word',
              ...getTextShadowStyle(textLayer),
              ...(textLayer.textStroke && typeof textLayer.textStroke === 'object'
                ? {
                    WebkitTextStroke: `${textLayer.textStroke.width}px ${safeStr(textLayer.textStroke.color, '#e4e4e7')}`,
                  }
                : textLayer.styleType === 'hollow'
                  ? {
                      WebkitTextStroke: `1.5px ${
                        textLayer.color && textLayer.color !== 'transparent' && !isGradientColor
                          ? safeStr(textLayer.color, '#e4e4e7')
                          : '#e4e4e7'
                      }`,
                    }
                  : {}),
              ...(textLayer.warpStyle && textLayer.warpStyle !== 'none'
                ? textLayer.warpStyle === 'flag' || (isEditing && textLayer.warpStyle === 'wave')
                  ? {
                      transform: `perspective(600px) rotateY(${(textLayer.curve ?? 45) * 0.45}deg) skewY(${(textLayer.curve ?? 45) * 0.3}deg)`,
                    }
                  : textLayer.warpStyle === 'rise' || textLayer.warpStyle === 'fish'
                    ? {
                        transform: `perspective(600px) rotateX(${(textLayer.curve ?? 45) * 0.55}deg) scaleX(${1 + (textLayer.curve ?? 45) * 0.005})`,
                      }
                    : isEditing && textLayer.warpStyle === 'arc'
                      ? {
                          transform: `perspective(600px) rotateX(${-(textLayer.curve ?? 45) * 0.5}deg) translateY(${-(textLayer.curve ?? 45) * 0.25}px)`,
                        }
                      : textLayer.warpStyle === 'bulge' ||
                          textLayer.warpStyle === 'squeeze' ||
                          textLayer.warpStyle === 'perspective'
                        ? {
                            transform: `perspective(${textLayer.warpParams?.perspective || 800}px) rotateX(${textLayer.warpParams?.rotateX || (textLayer.curve || 0) * 0.4}deg) rotateY(${textLayer.warpParams?.rotateY || (textLayer.curve || 0) * 0.4}deg)`,
                          }
                        : {}
                : {}),
              ...(maskPath ? { clipPath: maskPath } : {}),
              filter: buildLayerFxFilter(
                textLayer.id,
                (textLayer as any).stickerEffect?.enabled,
                textLayer.surfaceEffect,
                undefined,
                fxScope
              ),
            }}
          >
            {!isEditing && resolveCurvedTextMode(textLayer) ? (
              (() => {
                const curvedMode = resolveCurvedTextMode(textLayer)!;
                const fs = typeof textLayer.fontSize === 'number' ? textLayer.fontSize : 40;
                const geom = buildCurvedTextGeometry({
                  width: textLayer.width || 300,
                  fontSize: fs,
                  mode: curvedMode,
                  curve: textLayer.curve ?? 45,
                });
                return (
                  <svg
                    width="100%"
                    height="100%"
                    viewBox={geom.viewBox}
                    data-testid="curved-text-svg"
                    data-curve-mode={geom.mode}
                    className="overflow-visible pointer-events-none"
                  >
                    <defs>
                      <path id={`path-${textLayer.id}`} d={geom.pathD} fill="none" />
                    </defs>
                    <text
                      fill={safeStr(textLayer.color, '#000000')}
                      stroke={textLayer.textStroke ? textLayer.textStroke.color : undefined}
                      strokeWidth={textLayer.textStroke ? textLayer.textStroke.width : undefined}
                      paintOrder="stroke fill"
                      fontSize={fs}
                      fontFamily={formatFontFamilyCss(textLayer.fontFamily)}
                      fontWeight={textLayer.fontWeight}
                      fontStyle={textLayer.fontStyle}
                      textAnchor="middle"
                      letterSpacing={`${textLayer.letterSpacing || 0}px`}
                      style={{
                        ...getTextShadowStyle(textLayer),
                        ...(fontVariationSettings ? { fontVariationSettings } : {}),
                      }}
                    >
                      <textPath href={`#path-${textLayer.id}`} startOffset={geom.startOffset}>
                        {safeStr(textLayer.text, '')}
                      </textPath>
                    </text>
                  </svg>
                );
              })()
            ) : !isEditing && textLayer.animation?.textKinetic && textLayer.animation.textKinetic !== 'none' ? (
              <KineticTextSpanRenderer text={safeStr(textLayer.text, '')} anim={textLayer.animation} />
            ) : (
              safeStr(textLayer.text, '')
            )}
          </div>
          {isSelected && !isEditing && maskImageSrc && !textLayer.locked && (
            <button
              type="button"
              data-testid="adjust-text-mask-btn"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                useStore.getState().setMaskCropLayerId(textLayer.id);
              }}
              className="absolute -top-7 left-0 z-50 px-2 py-0.5 rounded bg-surface-dark-2/95 border border-cyan-400/50 text-[10px] font-semibold text-cyan-200 hover:bg-cyan-500 hover:text-black transition-colors shadow-md whitespace-nowrap"
              title="Pan and zoom clipped photo inside text (or Alt+Double-Click)"
            >
              Pan Mask
            </button>
          )}
          {isSelected && !isEditing && <SelectionHandles layer={textLayer} onResize={onResize} onRotate={onRotate} />}
        </div>
      );
    }
  ),
  layerPropsAreEqual
);

TextLayerItem.displayName = 'TextLayerItem';

/**
 * Adjustment Layer Item
 * Applies non-destructive CSS backdrop-filters to elements below it.
 */
export const AdjustmentLayerItem = React.memo(
  React.forwardRef<HTMLDivElement, LayerItemProps>(
    ({ layer, isSelected, isHovered, onPointerDown, onHoverChange, onResize, onRotate, onContextMenu }, ref) => {
      const adjLayer = layer as AdjustmentLayer;
      const filters = adjLayer.adjustmentFilters || {
        brightness: 100,
        contrast: 100,
        saturation: 100,
        blur: 0,
        hueRotate: 0,
        sepia: 0,
        invert: 0,
      };

      // We apply a backdrop filter to affect everything rendered underneath
      const backdropFilter = buildFilterString(filters as CanvasFilters);

      return (
        <div
          ref={ref}
          onPointerDown={(e) => onPointerDown(e, adjLayer)}
          onPointerEnter={(e) => {
            e.stopPropagation();
            onHoverChange?.(adjLayer.id);
          }}
          onPointerLeave={(e) => {
            e.stopPropagation();
            if (useStore.getState().hoveredLayerId === adjLayer.id) {
              onHoverChange?.(adjLayer.groupId ?? null);
            }
          }}
          onContextMenu={(e) => onContextMenu(e, adjLayer.id)}
          className="absolute cursor-move group adjustment-layer-item z-50 pointer-events-auto"
          style={{
            ...getLayerStyle(adjLayer),
            backdropFilter: backdropFilter,
            WebkitBackdropFilter: backdropFilter, // For Safari support
            // Visual indicator when selected/hovered so it's not completely invisible
            backgroundColor: isSelected || isHovered ? 'rgba(125, 42, 232, 0.05)' : 'transparent',
            border: isSelected
              ? '1px dashed rgba(125, 42, 232, 0.5)'
              : isHovered
                ? '1px dashed rgba(125, 42, 232, 0.3)'
                : 'none',
          }}
        >
          {isSelected && (
            <div className="absolute top-2 left-2 bg-brand-600 text-white text-[9px] font-bold px-1.5 py-0.5 rounded shadow">
              ADJUSTMENT
            </div>
          )}
          {isSelected && <SelectionHandles layer={adjLayer} onResize={onResize} onRotate={onRotate} />}
        </div>
      );
    }
  ),
  layerPropsAreEqual
);

AdjustmentLayerItem.displayName = 'AdjustmentLayerItem';
