import React, { useRef, useCallback, useEffect, useMemo, useState } from 'react';
import { ImageLayer } from '../../types';
import { useStore } from '../../store/useStore';
import { getRotatedResizeCursor } from '../../utils/transformGeometry';
import { isPenShortcutBlockedTarget } from '../../utils/penGeometry';
import {
  CROP_ASPECT_PRESETS,
  CropAspectPreset,
  CropHandle,
  CropRect,
  MIN_CROP_PX,
  computeCropRectFromDrag,
  computeRotatedCropToolbarAnchor,
  fitCropToAspectRatio,
  screenDeltaToLayerLocalCropDelta,
} from '../../utils/cropGeometry';

interface CropOverlayProps {
  layer: ImageLayer;
  zoom: number;
}

const CORNER_HANDLES = ['nw', 'ne', 'sw', 'se'] as const;
const EDGE_HANDLES = ['n', 's', 'e', 'w'] as const;

/**
 * Pro store-driven crop overlay. Rendered inside the artboard container while
 * `isCropMode` is active. Operates in rotated layer-local coordinates with 8 handles
 * (4 corners + 4 edges), Shift & preset aspect-ratio locking, drag-reactive
 * Rule-of-Thirds grid lines, upright floating controls, and double-click to commit.
 */
export const CropOverlay = React.memo(({ layer, zoom }: CropOverlayProps) => {
  const cropArea = useStore((s) => s.cropArea);
  const cropAspectRatio = useStore((s) => s.cropAspectRatio);
  const setCropArea = useStore((s) => s.setCropArea);
  const setCropAspectRatio = useStore((s) => s.setCropAspectRatio);
  const applyCrop = useStore((s) => s.applyCrop);
  const cancelCrop = useStore((s) => s.cancelCrop);

  const [isDragging, setIsDragging] = useState(false);
  const [isShiftLocking, setIsShiftLocking] = useState(false);

  const dragState = useRef<{
    handle: CropHandle;
    startX: number;
    startY: number;
    startCrop: CropRect;
  } | null>(null);

  const naturalWidth = layer.naturalWidth || layer.width;
  const naturalHeight = layer.naturalHeight || layer.height;
  const oldCropX = layer.crop?.x || 0;
  const oldCropY = layer.crop?.y || 0;
  const oldCropW = layer.crop?.width || naturalWidth;
  // Scale between natural pixels and artboard (display) pixels for this layer
  const imgScale = layer.width / Math.max(1e-6, oldCropW);
  const rotation = layer.rotation || 0;

  const boxW = naturalWidth * imgScale;
  const boxH = naturalHeight * imgScale;
  const scaleX = layer.flipX ? -1 : 1;
  const scaleY = layer.flipY ? -1 : 1;

  // Input-safe Escape (cancel) and Enter (apply)
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || isPenShortcutBlockedTarget(e.target)) {
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        cancelCrop();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        applyCrop();
      }
    };
    window.addEventListener('keydown', handleKey, true);
    return () => window.removeEventListener('keydown', handleKey, true);
  }, [cancelCrop, applyCrop]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent, handle: CropHandle) => {
      e.stopPropagation();
      e.preventDefault();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      const current = useStore.getState().cropArea;
      const startCrop: CropRect =
        current && current.width > 0 && current.height > 0
          ? { ...current }
          : { x: 0, y: 0, width: naturalWidth, height: naturalHeight };
      dragState.current = {
        handle,
        startX: e.clientX,
        startY: e.clientY,
        startCrop,
      };
      setIsDragging(true);
      setIsShiftLocking(Boolean(e.shiftKey && handle !== 'move'));
    },
    [naturalWidth, naturalHeight]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      const state = dragState.current;
      if (!state) {
        return;
      }
      e.stopPropagation();

      // Inverse-rotate screen delta into layer-local natural-pixel coordinates
      const localDelta = screenDeltaToLayerLocalCropDelta(
        e.clientX - state.startX,
        e.clientY - state.startY,
        zoom,
        imgScale,
        rotation
      );

      const activePresetRatio = useStore.getState().cropAspectRatio;
      const shiftActive = Boolean(e.shiftKey && state.handle !== 'move');
      setIsShiftLocking(shiftActive);

      const lockedAspectRatio =
        state.handle === 'move'
          ? null
          : activePresetRatio && activePresetRatio > 0
            ? activePresetRatio
            : shiftActive
              ? state.startCrop.width / Math.max(1, state.startCrop.height)
              : null;

      const next = computeCropRectFromDrag({
        handle: state.handle,
        startCrop: state.startCrop,
        dx: localDelta.x,
        dy: localDelta.y,
        naturalWidth,
        naturalHeight,
        minSize: MIN_CROP_PX,
        lockedAspectRatio,
      });

      setCropArea(next);
    },
    [zoom, imgScale, rotation, naturalWidth, naturalHeight, setCropArea]
  );

  const handlePointerUp = useCallback(() => {
    if (!dragState.current) {
      return;
    }
    dragState.current = null;
    setIsDragging(false);
    setIsShiftLocking(false);
  }, []);

  const crop: CropRect = useMemo(
    () =>
      cropArea && cropArea.width > 0 && cropArea.height > 0
        ? cropArea
        : { x: 0, y: 0, width: naturalWidth, height: naturalHeight },
    [cropArea, naturalWidth, naturalHeight]
  );

  const handleSelectPreset = useCallback(
    (preset: CropAspectPreset) => {
      setCropAspectRatio(preset.ratio);
      if (preset.ratio && preset.ratio > 0) {
        const fitted = fitCropToAspectRatio(crop, naturalWidth, naturalHeight, preset.ratio);
        setCropArea(fitted);
      }
    },
    [crop, naturalWidth, naturalHeight, setCropAspectRatio, setCropArea]
  );

  const resetCrop = useCallback(() => {
    setCropAspectRatio(null);
    setCropArea({ x: 0, y: 0, width: naturalWidth, height: naturalHeight });
  }, [setCropAspectRatio, setCropArea, naturalWidth, naturalHeight]);

  // Counter-scale UI chrome so handles & action bar stay crisp and usable at any zoom level
  const uiScale = 1 / Math.max(zoom, 0.05);
  const toolbarAnchor = computeRotatedCropToolbarAnchor(layer, crop, imgScale);

  const activePreset = CROP_ASPECT_PRESETS.find((p) =>
    p.ratio === null ? cropAspectRatio === null : cropAspectRatio !== null && Math.abs(cropAspectRatio - p.ratio) < 1e-4
  );

  const localCropLeft = (crop.x - oldCropX) * imgScale;
  const localCropTop = (crop.y - oldCropY) * imgScale;
  const localCropWidth = crop.width * imgScale;
  const localCropHeight = crop.height * imgScale;
  const flipTransform = scaleX !== 1 || scaleY !== 1 ? `scale(${scaleX}, ${scaleY})` : undefined;

  return (
    <div data-testid="crop-overlay" className="absolute inset-0 z-[150]">
      {/* Dim everything outside the crop overlay; click to cancel */}
      <div
        data-testid="crop-backdrop"
        className="absolute inset-0 bg-black/55 pointer-events-auto"
        onClick={(e) => {
          e.stopPropagation();
          cancelCrop();
        }}
      />

      {/* Rotated layer-local coordinate frame aligned 1:1 with ImageLayerItem */}
      <div
        data-testid="crop-rotated-frame"
        className="absolute pointer-events-none"
        style={{
          left: layer.x,
          top: layer.y,
          width: layer.width,
          height: layer.height,
          transform: rotation ? `rotate(${rotation}deg)` : undefined,
          transformOrigin: '50% 50%',
        }}
      >
        {/* Full-image dimmed ghost backdrop in layer-local coordinates */}
        <div
          className="absolute pointer-events-none"
          style={{
            left: -oldCropX * imgScale,
            top: -oldCropY * imgScale,
            width: boxW,
            height: boxH,
          }}
        >
          <img
            src={layer.src}
            alt=""
            draggable={false}
            className="w-full h-full opacity-35 select-none"
            style={{ transform: flipTransform }}
          />
          {/* Bright active crop preview window */}
          <div
            className="absolute overflow-hidden"
            style={{
              left: crop.x * imgScale,
              top: crop.y * imgScale,
              width: localCropWidth,
              height: localCropHeight,
            }}
          >
            <img
              src={layer.src}
              alt=""
              draggable={false}
              className="absolute select-none"
              style={{
                width: boxW,
                height: boxH,
                left: -crop.x * imgScale,
                top: -crop.y * imgScale,
                maxWidth: 'none',
                transform: flipTransform,
              }}
            />
          </div>
        </div>

        {/* Interactive crop frame with 8 handles + drag-reactive Rule-of-Thirds grid */}
        <div
          data-testid="crop-frame"
          className="absolute cursor-move pointer-events-auto"
          style={{
            left: localCropLeft,
            top: localCropTop,
            width: localCropWidth,
            height: localCropHeight,
            boxShadow: `0 0 0 ${Math.max(1, 1.5 * uiScale)}px #ffffff, 0 0 0 ${Math.max(2, 2.5 * uiScale)}px rgba(0, 0, 0, 0.45)`,
          }}
          onPointerDown={(e) => handlePointerDown(e, 'move')}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onDoubleClick={(e) => {
            e.stopPropagation();
            applyCrop();
          }}
        >
          {/* Subtle Rule-of-Thirds composition grid (revealed smoothly while dragging) */}
          <div
            data-testid="crop-thirds-grid"
            data-active={isDragging ? 'true' : 'false'}
            className={`absolute inset-0 pointer-events-none transition-opacity duration-150 ${
              isDragging ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <div
              className="absolute left-1/3 top-0 bottom-0"
              style={{
                width: Math.max(1, uiScale),
                background: 'rgba(255,255,255,0.55)',
                boxShadow: '0 0 1px rgba(0,0,0,0.45)',
              }}
            />
            <div
              className="absolute left-2/3 top-0 bottom-0"
              style={{
                width: Math.max(1, uiScale),
                background: 'rgba(255,255,255,0.55)',
                boxShadow: '0 0 1px rgba(0,0,0,0.45)',
              }}
            />
            <div
              className="absolute top-1/3 left-0 right-0"
              style={{
                height: Math.max(1, uiScale),
                background: 'rgba(255,255,255,0.55)',
                boxShadow: '0 0 1px rgba(0,0,0,0.45)',
              }}
            />
            <div
              className="absolute top-2/3 left-0 right-0"
              style={{
                height: Math.max(1, uiScale),
                background: 'rgba(255,255,255,0.55)',
                boxShadow: '0 0 1px rgba(0,0,0,0.45)',
              }}
            />
          </div>

          {/* 4 Edge crop bars (n, s, e, w) with zoom-invariant hit targets & rotation-aware cursors */}
          {EDGE_HANDLES.map((edge) => {
            const isHorizontal = edge === 'n' || edge === 's';
            const edgeStyle: React.CSSProperties = {
              cursor: getRotatedResizeCursor(edge, rotation),
              ...(edge === 'n' && {
                top: 0,
                left: '50%',
                transform: `translate(-50%, -50%) scale(${uiScale})`,
              }),
              ...(edge === 's' && {
                bottom: 0,
                left: '50%',
                transform: `translate(-50%, 50%) scale(${uiScale})`,
              }),
              ...(edge === 'w' && {
                left: 0,
                top: '50%',
                transform: `translate(-50%, -50%) scale(${uiScale})`,
              }),
              ...(edge === 'e' && {
                right: 0,
                top: '50%',
                transform: `translate(50%, -50%) scale(${uiScale})`,
              }),
            };

            return (
              <div
                key={edge}
                data-crop-handle={edge}
                className="absolute z-10 flex items-center justify-center"
                style={{
                  width: isHorizontal ? 36 : 18,
                  height: isHorizontal ? 18 : 36,
                  ...edgeStyle,
                }}
                onPointerDown={(e) => handlePointerDown(e, edge)}
              >
                <div
                  className="bg-white rounded-full shadow-md border border-black/50"
                  style={{
                    width: isHorizontal ? 26 : 5,
                    height: isHorizontal ? 5 : 26,
                  }}
                />
              </div>
            );
          })}

          {/* 4 Corner crop handles (nw, ne, sw, se) with zoom-invariant hit targets & rotation-aware cursors */}
          {CORNER_HANDLES.map((corner) => {
            const cornerPos: React.CSSProperties = {
              cursor: getRotatedResizeCursor(corner, rotation),
              ...(corner === 'nw' && {
                top: 0,
                left: 0,
                transform: `translate(-50%, -50%) scale(${uiScale})`,
              }),
              ...(corner === 'ne' && {
                top: 0,
                right: 0,
                transform: `translate(50%, -50%) scale(${uiScale})`,
              }),
              ...(corner === 'sw' && {
                bottom: 0,
                left: 0,
                transform: `translate(-50%, 50%) scale(${uiScale})`,
              }),
              ...(corner === 'se' && {
                bottom: 0,
                right: 0,
                transform: `translate(50%, 50%) scale(${uiScale})`,
              }),
            };

            return (
              <div
                key={corner}
                data-crop-handle={corner}
                className="absolute z-20 flex items-center justify-center"
                style={{
                  width: 24,
                  height: 24,
                  ...cornerPos,
                }}
                onPointerDown={(e) => handlePointerDown(e, corner)}
              >
                <div className="w-3.5 h-3.5 bg-white border-2 border-gray-900 rounded-[2px] shadow-md" />
              </div>
            );
          })}
        </div>
      </div>

      {/* Upright Floating Crop Controls & Aspect Ratio Presets (stays readable at any layer rotation) */}
      <div
        data-testid="crop-controls-bar"
        className="absolute z-30 flex flex-col items-center gap-1.5 pointer-events-auto"
        style={{
          left: toolbarAnchor.x,
          top: toolbarAnchor.y + 10 * uiScale,
          transform: `translate(-50%, 0) scale(${uiScale})`,
          transformOrigin: 'top center',
        }}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Live dimensions & lock badge */}
        <div
          data-testid="crop-dimensions-pill"
          className="flex items-center gap-1.5 bg-black/85 px-2.5 py-0.5 rounded-full text-[10px] text-white font-mono whitespace-nowrap border border-white/15 shadow-lg"
        >
          <span>
            {Math.round(crop.width)} x {Math.round(crop.height)}
          </span>
          {(activePreset?.ratio !== null || isShiftLocking) && (
            <span className="text-cyan-300 font-semibold">
              {activePreset?.ratio !== null ? activePreset?.label : 'LOCK'}
            </span>
          )}
        </div>

        {/* Preset ratio selector + actions */}
        <div className="flex items-center gap-2 bg-surface-dark-3/95 backdrop-blur-md border border-gray-700 rounded-xl px-3 py-1.5 shadow-2xl">
          <div className="flex items-center gap-1" role="group" aria-label="Crop aspect ratios">
            {CROP_ASPECT_PRESETS.map((preset) => {
              const isActive =
                preset.ratio === null
                  ? cropAspectRatio === null
                  : cropAspectRatio !== null && Math.abs(cropAspectRatio - preset.ratio) < 1e-4;
              return (
                <button
                  key={preset.id}
                  type="button"
                  data-testid={`crop-preset-${preset.id}`}
                  aria-pressed={isActive}
                  onClick={() => handleSelectPreset(preset)}
                  className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    isActive ? 'bg-brand-600 text-white shadow-sm' : 'text-gray-300 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          <div className="w-px h-5 bg-gray-700" />

          <button
            type="button"
            data-testid="crop-reset-btn"
            onClick={resetCrop}
            className="text-xs text-gray-400 hover:text-white transition-colors px-1.5 py-1 whitespace-nowrap"
          >
            Reset
          </button>
          <button
            type="button"
            data-testid="crop-cancel-btn"
            onClick={cancelCrop}
            className="text-xs text-gray-400 hover:text-white transition-colors px-1.5 py-1 whitespace-nowrap"
          >
            Cancel
          </button>
          <button
            type="button"
            data-testid="crop-apply-btn"
            onClick={() => applyCrop()}
            className="px-3.5 py-1 bg-brand-600 text-white text-xs font-bold rounded-lg hover:bg-brand-700 transition-colors whitespace-nowrap"
          >
            Apply Crop
          </button>
        </div>
      </div>
    </div>
  );
});

CropOverlay.displayName = 'CropOverlay';
