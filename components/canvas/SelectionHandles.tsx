import React from 'react';
import { Layer, ResizeHandle, TextLayer } from '../../types';
import { useStore } from '../../store/useStore';
import { useOptionalCanvasContext } from './CanvasContext';
import { getRotatedResizeCursor, getHandleInverseScale } from '../../utils/transformGeometry';

interface Props {
  layer: Layer;
  zoom?: number;
  multi?: boolean;
  onResize: (e: React.MouseEvent, layer: Layer, handle: ResizeHandle) => void;
  onRotate: (e: React.MouseEvent, layer: Layer) => void;
  onKeyboardResize?: (layer: Layer, handle: ResizeHandle, dx: number, dy: number, shiftKey: boolean) => void;
}

const CORNER_POSITIONS: Record<'nw' | 'ne' | 'sw' | 'se', { pos: React.CSSProperties; translate: string }> = {
  nw: { pos: { top: 0, left: 0 }, translate: 'translate(-50%, -50%)' },
  ne: { pos: { top: 0, right: 0 }, translate: 'translate(50%, -50%)' },
  sw: { pos: { bottom: 0, left: 0 }, translate: 'translate(-50%, 50%)' },
  se: { pos: { bottom: 0, right: 0 }, translate: 'translate(50%, 50%)' },
};

const EDGE_POSITIONS: Record<
  'n' | 's' | 'e' | 'w',
  { pos: React.CSSProperties; translate: string; hitClass: string; pillClass: string }
> = {
  n: {
    pos: { top: 0, left: '50%' },
    translate: 'translate(-50%, -50%)',
    hitClass: 'w-7 h-4',
    pillClass: 'w-[18px] h-[5px]',
  },
  s: {
    pos: { bottom: 0, left: '50%' },
    translate: 'translate(-50%, 50%)',
    hitClass: 'w-7 h-4',
    pillClass: 'w-[18px] h-[5px]',
  },
  w: {
    pos: { top: '50%', left: 0 },
    translate: 'translate(-50%, -50%)',
    hitClass: 'w-4 h-7',
    pillClass: 'w-[5px] h-[18px]',
  },
  e: {
    pos: { top: '50%', right: 0 },
    translate: 'translate(50%, -50%)',
    hitClass: 'w-4 h-7',
    pillClass: 'w-[5px] h-[18px]',
  },
};

export const SelectionHandles = React.memo(
  ({ layer, zoom: zoomProp, multi, onResize, onRotate, onKeyboardResize }: Props) => {
    const ctx = useOptionalCanvasContext();
    const effectiveZoom = zoomProp ?? ctx?.zoom ?? 1;
    const invScale = getHandleInverseScale(effectiveZoom);
    const rotation = layer.rotation || 0;
    const updateLayer = useStore((s) => s.updateLayer);
    const [isDraggingCurve, setIsDraggingCurve] = React.useState(false);

    const isSingleText = layer.type === 'text' && !multi && !layer.locked;
    const textLayer = isSingleText ? (layer as TextLayer) : null;
    const hasWarp = Boolean(textLayer?.warpStyle && textLayer.warpStyle !== 'none');
    const currentCurve = hasWarp ? (textLayer?.curve ?? 45) : 0;

    const handleCurvePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!textLayer) {
        return;
      }
      e.stopPropagation();
      e.preventDefault();
      useStore.getState().saveToHistory?.();

      const startY = e.clientY;
      const startCurve = currentCurve;
      const targetWarpStyle = textLayer.warpStyle && textLayer.warpStyle !== 'none' ? textLayer.warpStyle : 'arc';
      setIsDraggingCurve(true);

      const handleMove = (moveEvent: PointerEvent) => {
        const dy = (moveEvent.clientY - startY) / Math.max(effectiveZoom, 0.1);
        let nextCurve = Math.round(Math.max(-100, Math.min(100, startCurve - dy * 0.65)));
        if (moveEvent.shiftKey) {
          nextCurve = Math.round(nextCurve / 15) * 15;
        }
        if (nextCurve === 0) {
          updateLayer(layer.id, { curve: 0, warpStyle: 'none' } as Partial<TextLayer>);
        } else {
          updateLayer(layer.id, { warpStyle: targetWarpStyle, curve: nextCurve } as Partial<TextLayer>);
        }
      };

      const handleUp = () => {
        window.removeEventListener('pointermove', handleMove);
        window.removeEventListener('pointerup', handleUp);
        window.removeEventListener('pointercancel', handleUp);
        setIsDraggingCurve(false);
      };

      window.addEventListener('pointermove', handleMove);
      window.addEventListener('pointerup', handleUp);
      window.addEventListener('pointercancel', handleUp);
    };

    const handleKeyDown = (e: React.KeyboardEvent, handle: ResizeHandle) => {
      if (!onKeyboardResize) {
        return;
      }
      const d: Record<string, [number, number]> = {
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
      };
      const v = d[e.key];
      if (!v) {
        return;
      }
      e.preventDefault();
      onKeyboardResize(layer, handle, v[0], v[1], e.shiftKey);
    };

    const renderCornerHandle = (handle: 'nw' | 'ne' | 'sw' | 'se') => {
      const cfg = CORNER_POSITIONS[handle];
      const cursor = getRotatedResizeCursor(handle, rotation);
      return (
        <div
          key={handle}
          data-handle={handle}
          tabIndex={0}
          aria-label={`Resize ${handle}`}
          onKeyDown={(e) => handleKeyDown(e, handle)}
          onPointerDown={(e) => {
            e.stopPropagation();
            onResize(e, layer, handle);
          }}
          // Stopping pointerdown does NOT stop the compatibility mousedown — block it
          // explicitly so the parent layer's onMouseDown doesn't start a drag.
          onMouseDown={(e) => e.stopPropagation()}
          className="group/handle absolute w-5 h-5 flex items-center justify-center pointer-events-auto z-30 outline-none"
          style={{
            ...cfg.pos,
            transform: `${cfg.translate} scale(${invScale})`,
            cursor,
          }}
        >
          <div className="w-[9px] h-[9px] bg-white border-[1.5px] border-brand-600 rounded-[2px] shadow-sm transition-transform duration-100 group-hover/handle:scale-125 group-focus-visible/handle:ring-2 group-focus-visible/handle:ring-brand-500" />
        </div>
      );
    };

    const renderEdgeHandle = (handle: 'n' | 's' | 'e' | 'w') => {
      const cfg = EDGE_POSITIONS[handle];
      const cursor = getRotatedResizeCursor(handle, rotation);
      return (
        <div
          key={handle}
          data-handle={handle}
          tabIndex={0}
          aria-label={`Resize ${handle}`}
          onKeyDown={(e) => handleKeyDown(e, handle)}
          onPointerDown={(e) => {
            e.stopPropagation();
            onResize(e, layer, handle);
          }}
          onMouseDown={(e) => e.stopPropagation()}
          className={`group/handle absolute ${cfg.hitClass} flex items-center justify-center pointer-events-auto z-20 outline-none`}
          style={{
            ...cfg.pos,
            transform: `${cfg.translate} scale(${invScale})`,
            cursor,
          }}
        >
          <div
            className={`${cfg.pillClass} bg-white border-[1.5px] border-brand-600 rounded-full shadow-sm transition-transform duration-100 group-hover/handle:scale-110`}
          />
        </div>
      );
    };

    const showHorizontalEdges = (layer.width || 0) * effectiveZoom > 28;
    const showVerticalEdges = (layer.height || 0) * effectiveZoom > 28;
    const borderWidthPx = Math.max(0.75, 1.5 * invScale);

    return (
      <div
        data-export-ignore="true"
        className="selection-box absolute inset-0 pointer-events-none"
        style={{ zIndex: 50 }}
      >
        <div
          className={`absolute inset-0 ${multi ? 'border-dashed border-brand-600' : 'border-brand-600'}`}
          style={{
            borderWidth: `${borderWidthPx}px`,
            borderRadius: `${(layer as any).cornerRadius ?? 0}px`,
            boxShadow: multi ? undefined : `0 0 0 ${1 * invScale}px rgba(255,255,255,0.85)`,
          }}
        />

        {!layer.locked && (
          <>
            {renderCornerHandle('nw')}
            {renderCornerHandle('ne')}
            {renderCornerHandle('sw')}
            {renderCornerHandle('se')}

            {showHorizontalEdges && (
              <>
                {renderEdgeHandle('n')}
                {renderEdgeHandle('s')}
              </>
            )}
            {showVerticalEdges && (
              <>
                {renderEdgeHandle('w')}
                {renderEdgeHandle('e')}
              </>
            )}

            {isSingleText && (
              <div
                className="absolute left-1/2 flex flex-col items-center pointer-events-none z-20"
                style={{
                  bottom: '100%',
                  transform: `translateX(-50%) scale(${invScale})`,
                  transformOrigin: 'bottom center',
                }}
              >
                {(isDraggingCurve || currentCurve !== 0) && (
                  <div
                    data-testid="text-curve-hud"
                    className="mb-1 text-[9px] font-mono font-bold text-amber-300 bg-[#0A0A0C]/95 px-1.5 py-0.5 rounded shadow-sm border border-amber-400/40 whitespace-nowrap"
                    style={{ transform: `rotate(${-rotation}deg)` }}
                  >
                    Arc {currentCurve > 0 ? `+${Math.round(currentCurve)}` : Math.round(currentCurve)}
                  </div>
                )}
                <div
                  data-handle="text-curve"
                  data-testid="text-curve-handle"
                  role="slider"
                  tabIndex={0}
                  aria-label="Curve text arc"
                  aria-valuemin={-100}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(currentCurve)}
                  onPointerDown={handleCurvePointerDown}
                  onMouseDown={(e) => e.stopPropagation()}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    useStore.getState().saveToHistory?.();
                    updateLayer(layer.id, { warpStyle: 'none', curve: 0 } as Partial<TextLayer>);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                      e.preventDefault();
                      e.stopPropagation();
                      const step = e.shiftKey ? 15 : 5;
                      const nextCurve = Math.max(
                        -100,
                        Math.min(100, currentCurve + (e.key === 'ArrowUp' ? step : -step))
                      );
                      useStore.getState().saveToHistory?.();
                      updateLayer(
                        layer.id,
                        nextCurve === 0
                          ? ({ warpStyle: 'none', curve: 0 } as Partial<TextLayer>)
                          : ({
                              warpStyle:
                                textLayer?.warpStyle && textLayer.warpStyle !== 'none' ? textLayer.warpStyle : 'arc',
                              curve: nextCurve,
                            } as Partial<TextLayer>)
                      );
                    }
                  }}
                  className={`w-6 h-6 rounded-full cursor-ns-resize transition-all flex items-center justify-center pointer-events-auto shadow-md border-[1.5px] ${
                    isDraggingCurve || currentCurve !== 0
                      ? 'bg-amber-400 border-amber-200 text-[#0A0A0C] scale-110'
                      : 'bg-white border-brand-600 text-brand-600 hover:scale-110 hover:bg-amber-400 hover:border-amber-300 hover:text-[#0A0A0C]'
                  }`}
                  title="Drag up/down to curve text arc (Shift for 15-step snap, double-click to reset)"
                >
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                    <path
                      d="M1.75 8.25Q6 2.5 10.25 8.25"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                    <circle cx="6" cy="4.2" r="1.15" fill="currentColor" />
                  </svg>
                </div>
                <div className="w-[1.5px] h-4 bg-brand-600/80 pointer-events-none" />
              </div>
            )}

            <div
              className="absolute left-1/2 flex flex-col items-center pointer-events-none z-20"
              style={{
                top: '100%',
                transform: `translateX(-50%) scale(${invScale})`,
                transformOrigin: 'top center',
              }}
            >
              <div className="w-[1.5px] h-5 bg-brand-600 pointer-events-none" />
              <div
                data-handle="rotate"
                aria-label="Rotate layer"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onRotate(e, layer);
                }}
                onMouseDown={(e) => e.stopPropagation()}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  useStore.getState().saveToHistory?.();
                  updateLayer(layer.id, { rotation: 0 });
                }}
                className="w-6 h-6 bg-white border-[1.5px] border-brand-600 rounded-full cursor-grab hover:scale-110 hover:bg-brand-600 group/rot transition-all active:cursor-grabbing flex items-center justify-center pointer-events-auto shadow-md"
                title="Rotate (Shift for 15 deg snap, double-click to reset)"
              >
                <svg
                  width="11"
                  height="11"
                  viewBox="0 0 10 10"
                  fill="none"
                  className="text-brand-600 group-hover/rot:text-white transition-colors"
                >
                  <path d="M8.5 5a3.5 3.5 0 01-6.8 1.2" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
                  <path d="M1.5 5a3.5 3.5 0 016.8-1.2" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
                  <path d="M7 1.5l.5 2.7M3 8.5l-.5-2.7" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
                </svg>
              </div>
              {rotation !== 0 && (
                <div
                  className="mt-1 text-[9px] font-mono font-bold text-brand-600 bg-white/95 px-1.5 py-0.5 rounded shadow-sm border border-brand-600/20"
                  style={{ transform: `rotate(${-rotation}deg)` }}
                >
                  {Math.round(rotation)}°
                </div>
              )}
            </div>
          </>
        )}
      </div>
    );
  }
);
SelectionHandles.displayName = 'SelectionHandles';
