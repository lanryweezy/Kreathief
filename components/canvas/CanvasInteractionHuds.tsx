import React from 'react';
import { getBrushConfig } from '../../services/brushEngine';
import { getRotatedResizeCursor } from '../../utils/transformGeometry';

export interface CanvasTransformHudState {
  type: 'resize' | 'rotate';
  width?: number;
  height?: number;
  x?: number;
  y?: number;
  rotation?: number;
  handle?: string;
  snapped?: boolean;
  clientX: number;
  clientY: number;
}

interface CanvasInteractionHudsProps {
  isAltCloneActive: boolean;
  altCloneMeta: { count?: number; dx?: number; dy?: number } | null;
  selectedCount: number;
  transformHud: CanvasTransformHudState | null;
  isSpacePressed: boolean;
  isPanning: boolean;
  showBrushRingMode: boolean;
  brushCursorPos: { x: number; y: number } | null;
  brushType: string;
  brushSize: number;
  isRefining: boolean;
  refineBrushSize: number;
  zoom: number;
  zoomHudLabel: string | null;
}

/**
 * Isolated memoized HUD overlays for Canvas pointer interactions (Alt-Clone, Transform Readout,
 * Brush Ring, and Zoom Toast) to cut re-render scope inside Canvas.tsx.
 */
export const CanvasInteractionHuds: React.FC<CanvasInteractionHudsProps> = React.memo(
  ({
    isAltCloneActive,
    altCloneMeta,
    selectedCount,
    transformHud,
    isSpacePressed,
    isPanning,
    showBrushRingMode,
    brushCursorPos,
    brushType,
    brushSize,
    isRefining,
    refineBrushSize,
    zoom,
    zoomHudLabel,
  }) => {
    return (
      <>
        {isAltCloneActive && !isSpacePressed && !isPanning && (
          <>
            <div data-testid="alt-clone-overlay" className="absolute inset-0 z-[119]" style={{ cursor: 'copy' }} />
            <div
              data-testid="alt-clone-hud"
              className="pointer-events-none absolute bottom-16 left-1/2 -translate-x-1/2 z-[125] px-3 py-1 rounded-full bg-[#10111a]/90 border border-brand-500/40 text-[11px] font-mono font-bold text-white shadow-xl backdrop-blur-md"
            >
              {(() => {
                const count = altCloneMeta?.count ?? selectedCount;
                const dx = altCloneMeta?.dx ?? 0;
                const dy = altCloneMeta?.dy ?? 0;
                const fmt = (n: number) => (n > 0 ? `+${n}` : `${n}`);
                return `Duplicate${count > 1 ? ` (${count})` : ''} · ${fmt(dx)}, ${fmt(dy)}`;
              })()}
            </div>
          </>
        )}

        {transformHud && !isSpacePressed && !isPanning && (
          <>
            <div
              data-testid="transform-cursor-overlay"
              className="absolute inset-0 z-[119]"
              style={{
                cursor:
                  transformHud.type === 'rotate'
                    ? 'grabbing'
                    : getRotatedResizeCursor((transformHud.handle || 'se') as any, transformHud.rotation || 0),
              }}
            />
            <div
              data-testid="canvas-transform-hud"
              className={`pointer-events-none fixed z-[140] px-2.5 py-1 rounded-lg bg-[#10111a]/95 text-[11px] font-mono font-bold text-white shadow-2xl backdrop-blur-md border whitespace-nowrap flex items-center gap-2 ${
                transformHud.snapped ? 'border-brand-500 shadow-brand-500/20' : 'border-white/15'
              }`}
              style={{
                left: Math.min(
                  (typeof window !== 'undefined' ? window.innerWidth : 1200) - 180,
                  Math.max(12, transformHud.clientX + 16)
                ),
                top: Math.min(
                  (typeof window !== 'undefined' ? window.innerHeight : 800) - 44,
                  Math.max(12, transformHud.clientY + 18)
                ),
              }}
            >
              {transformHud.type === 'rotate' ? (
                <span>{Math.round(transformHud.rotation ?? 0)}°</span>
              ) : (
                <>
                  <span>
                    {transformHud.width} × {transformHud.height}
                  </span>
                  <span className="text-[10px] font-medium text-gray-400">
                    X {transformHud.x} Y {transformHud.y}
                  </span>
                </>
              )}
            </div>
          </>
        )}

        {showBrushRingMode &&
          brushCursorPos &&
          !isSpacePressed &&
          !isPanning &&
          (() => {
            const cfg =
              brushType === 'eraser' ? { strokeWidthMultiplier: 1 } : getBrushConfig((brushType || 'basic') as any);
            const activeBaseSize = isRefining
              ? refineBrushSize || 20
              : Math.max(1, (brushSize || 5) * cfg.strokeWidthMultiplier);
            const diameter = Math.max(6, Math.round(activeBaseSize * zoom));
            const isEraserRing = !isRefining && brushType === 'eraser';
            return (
              <div
                data-testid="brush-size-ring"
                className="pointer-events-none fixed z-[135] rounded-full flex items-center justify-center"
                style={{
                  left: brushCursorPos.x,
                  top: brushCursorPos.y,
                  width: diameter,
                  height: diameter,
                  transform: 'translate(-50%, -50%)',
                  border: isEraserRing ? '1.5px dashed rgba(244, 63, 94, 0.9)' : '1px solid rgba(0, 0, 0, 0.72)',
                  boxShadow: isEraserRing
                    ? '0 0 0 1px rgba(255, 255, 255, 0.85)'
                    : 'inset 0 0 0 1px rgba(255, 255, 255, 0.92)',
                }}
              >
                {diameter >= 14 && (
                  <span
                    className="w-[2px] h-[2px] rounded-full"
                    style={{
                      backgroundColor: isEraserRing ? 'rgba(244, 63, 94, 0.95)' : 'rgba(255, 255, 255, 0.95)',
                      boxShadow: '0 0 0 1px rgba(0, 0, 0, 0.7)',
                    }}
                  />
                )}
              </div>
            );
          })()}

        {zoomHudLabel && !isAltCloneActive && !transformHud && (
          <div
            data-testid="canvas-zoom-hud"
            className="pointer-events-none absolute bottom-16 left-1/2 -translate-x-1/2 z-[125] px-3 py-1 rounded-full bg-[#10111a]/90 border border-white/15 text-[11px] font-mono font-bold text-white shadow-xl backdrop-blur-md"
          >
            {zoomHudLabel}
          </div>
        )}
      </>
    );
  }
);
CanvasInteractionHuds.displayName = 'CanvasInteractionHuds';
