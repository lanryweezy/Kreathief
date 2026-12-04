/**
 * MultiSelectionHandles Component
 * Renders zoom-invariant 8-handle selection controls + rotate knob for multi-layer selections.
 */

import React, { useMemo } from 'react';
import { Layer, ResizeHandle } from '../../types';
import { Icons } from '../../constants';
import { GeometryOracle } from '../../utils/geometryOracle';
import { useStore } from '../../store/useStore';
import { getHandleInverseScale, getRotatedResizeCursor } from '../../utils/transformGeometry';

interface MultiSelectionHandlesProps {
  layers: Layer[];
  zoom: number;
  artboardOffset?: { x: number; y: number };
  onResize: (e: React.MouseEvent, layer: Layer, handle: ResizeHandle) => void;
  onRotate: (e: React.MouseEvent, layer: Layer) => void;
}

const CORNER_CFG: Record<'nw' | 'ne' | 'sw' | 'se', { pos: React.CSSProperties; translate: string }> = {
  nw: { pos: { top: 0, left: 0 }, translate: 'translate(-50%, -50%)' },
  ne: { pos: { top: 0, right: 0 }, translate: 'translate(50%, -50%)' },
  sw: { pos: { bottom: 0, left: 0 }, translate: 'translate(-50%, 50%)' },
  se: { pos: { bottom: 0, right: 0 }, translate: 'translate(50%, 50%)' },
};

const EDGE_CFG: Record<
  'n' | 's' | 'e' | 'w',
  { pos: React.CSSProperties; translate: string; hitClass: string; pillClass: string }
> = {
  n: {
    pos: { top: 0, left: '50%' },
    translate: 'translate(-50%, -50%)',
    hitClass: 'w-7 h-4',
    pillClass: 'w-5 h-[5px]',
  },
  s: {
    pos: { bottom: 0, left: '50%' },
    translate: 'translate(-50%, 50%)',
    hitClass: 'w-7 h-4',
    pillClass: 'w-5 h-[5px]',
  },
  w: {
    pos: { top: '50%', left: 0 },
    translate: 'translate(-50%, -50%)',
    hitClass: 'w-4 h-7',
    pillClass: 'w-[5px] h-5',
  },
  e: {
    pos: { top: '50%', right: 0 },
    translate: 'translate(50%, -50%)',
    hitClass: 'w-4 h-7',
    pillClass: 'w-[5px] h-5',
  },
};

export const MultiSelectionHandles = React.memo(
  ({ layers, zoom, artboardOffset = { x: 0, y: 0 }, onResize, onRotate }: MultiSelectionHandlesProps) => {
    const bounds = useMemo(
      () => (layers.length > 0 ? GeometryOracle.getGroupBounds(layers) : { x: 0, y: 0, width: 0, height: 0 }),
      [layers]
    );

    // Keep proxy coordinates in artboard-local space to match layer coords in useLayerTransformation
    const groupLayer: Layer = useMemo(
      () =>
        ({
          id: 'group_proxy',
          type: 'rectangle',
          x: bounds.x,
          y: bounds.y,
          width: bounds.width,
          height: bounds.height,
          rotation: 0,
          opacity: 1,
          locked: false,
          visible: true,
          cornerRadius: 0,
          color: 'transparent',
          isGroup: true,
        }) as any,
      [bounds.x, bounds.y, bounds.width, bounds.height]
    );

    if (layers.length === 0) {
      return null;
    }

    const invScale = getHandleInverseScale(zoom);
    const borderWidthPx = Math.max(0.75, 1.5 * invScale);
    const worldLeft = bounds.x + artboardOffset.x;
    const worldTop = bounds.y + artboardOffset.y;
    const showHorizontalEdges = bounds.width * zoom > 32;
    const showVerticalEdges = bounds.height * zoom > 32;

    const renderCorner = (handle: 'nw' | 'ne' | 'sw' | 'se') => {
      const cfg = CORNER_CFG[handle];
      return (
        <div
          key={handle}
          data-handle={handle}
          aria-label={`Resize selection ${handle}`}
          onPointerDown={(e) => {
            e.stopPropagation();
            onResize(e, groupLayer, handle);
          }}
          onMouseDown={(e) => e.stopPropagation()}
          className="group/handle absolute w-5 h-5 flex items-center justify-center pointer-events-auto z-50"
          style={{
            ...cfg.pos,
            transform: `${cfg.translate} scale(${invScale})`,
            cursor: getRotatedResizeCursor(handle, 0),
          }}
        >
          <div className="w-[10px] h-[10px] bg-white border-[1.5px] border-brand-600 rounded-[2px] shadow-md transition-transform duration-100 group-hover/handle:scale-125" />
        </div>
      );
    };

    const renderEdge = (handle: 'n' | 's' | 'e' | 'w') => {
      const cfg = EDGE_CFG[handle];
      return (
        <div
          key={handle}
          data-handle={handle}
          aria-label={`Resize selection ${handle}`}
          onPointerDown={(e) => {
            e.stopPropagation();
            onResize(e, groupLayer, handle);
          }}
          onMouseDown={(e) => e.stopPropagation()}
          className={`group/handle absolute ${cfg.hitClass} flex items-center justify-center pointer-events-auto z-40`}
          style={{
            ...cfg.pos,
            transform: `${cfg.translate} scale(${invScale})`,
            cursor: getRotatedResizeCursor(handle, 0),
          }}
        >
          <div
            className={`${cfg.pillClass} bg-white border-[1.5px] border-brand-600 rounded-full shadow-sm transition-transform duration-100 group-hover/handle:scale-110`}
          />
        </div>
      );
    };

    return (
      <div
        id="multi-selection-box"
        data-export-ignore="true"
        className="selection-box absolute inset-0 pointer-events-none"
        style={{ zIndex: 50 }}
      >
        {/* Visual Bounding Box */}
        <div
          className="absolute border-brand-600 border-dashed"
          style={{
            left: worldLeft,
            top: worldTop,
            width: bounds.width,
            height: bounds.height,
            borderWidth: `${borderWidthPx}px`,
            pointerEvents: 'none',
          }}
        >
          {/* Zoom-invariant Dimension Badge */}
          <div
            className="absolute left-1/2 bg-brand-600 text-white text-[10px] font-mono font-bold px-2 py-0.5 rounded shadow-lg whitespace-nowrap z-50 pointer-events-none border border-white/20"
            style={{
              bottom: '100%',
              marginBottom: `${6 * invScale}px`,
              transform: `translateX(-50%) scale(${invScale})`,
              transformOrigin: 'bottom center',
            }}
          >
            {Math.round(bounds.width)} × {Math.round(bounds.height)}
          </div>
        </div>

        {/* 8-Handle Frame & Rotate Control */}
        <div
          className="absolute"
          style={{ left: worldLeft, top: worldTop, width: bounds.width, height: bounds.height }}
        >
          {renderCorner('nw')}
          {renderCorner('ne')}
          {renderCorner('sw')}
          {renderCorner('se')}

          {showHorizontalEdges && (
            <>
              {renderEdge('n')}
              {renderEdge('s')}
            </>
          )}
          {showVerticalEdges && (
            <>
              {renderEdge('w')}
              {renderEdge('e')}
            </>
          )}

          {/* Constant-size Rotate Handle */}
          <div
            className="absolute left-1/2 flex flex-col items-center pointer-events-none group/rotate z-50"
            style={{
              top: '100%',
              transform: `translateX(-50%) scale(${invScale})`,
              transformOrigin: 'top center',
            }}
          >
            <div className="w-[1.5px] h-5 bg-brand-600" />
            <div
              data-handle="rotate"
              aria-label="Rotate selection"
              onPointerDown={(e) => {
                e.stopPropagation();
                onRotate(e, groupLayer);
              }}
              onMouseDown={(e) => e.stopPropagation()}
              onDoubleClick={(e) => {
                e.stopPropagation();
                const st = useStore.getState();
                st.saveToHistory?.();
                const resets: Record<string, Partial<Layer>> = {};
                for (const l of layers) {
                  resets[l.id] = { rotation: 0 };
                }
                st.updateLayers(resets);
              }}
              className="w-6 h-6 bg-white border-[1.5px] border-brand-600 rounded-full cursor-grab flex items-center justify-center hover:bg-brand-600 hover:text-white shadow-lg transition-all active:cursor-grabbing hover:scale-110 pointer-events-auto"
              title="Rotate selection (Shift for 15 deg snap, double-click to reset)"
            >
              <Icons.RotateCw className="w-3.5 h-3.5 text-brand-600 group-hover/rotate:text-white" />
            </div>
          </div>
        </div>
      </div>
    );
  }
);

MultiSelectionHandles.displayName = 'MultiSelectionHandles';
