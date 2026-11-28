import React, { useEffect, useRef, useCallback } from 'react';
import { Layer, ImageFillSettings } from '../../types';
import { useStore } from '../../store/useStore';

interface MaskPanCropOverlayProps {
  layer: Layer & { imageFill?: ImageFillSettings; backgroundImage?: string; textTextureUrl?: string };
  zoom: number;
}

const DEFAULT_FILL: ImageFillSettings = {
  src: '',
  fit: 'cover',
  offsetX: 0,
  offsetY: 0,
  scale: 1,
  opacity: 1,
};

export const MaskPanCropOverlay: React.FC<MaskPanCropOverlayProps> = React.memo(({ layer, zoom }) => {
  const dragRef = useRef<{
    startX: number;
    startY: number;
    initOffsetX: number;
    initOffsetY: number;
  } | null>(null);

  const src = layer.imageFill?.src || layer.backgroundImage || layer.textTextureUrl || '';
  const currentFill: ImageFillSettings = {
    ...DEFAULT_FILL,
    ...(layer.imageFill || {}),
    src,
  };

  const closeOverlay = useCallback(() => {
    useStore.getState().setMaskCropLayerId(null);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter') {
        e.preventDefault();
        closeOverlay();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [closeOverlay]);

  if (!src) {
    return null;
  }

  const commitFill = (patch: Partial<ImageFillSettings>) => {
    const nextFill: ImageFillSettings = { ...currentFill, ...patch };
    useStore.getState().updateLayer(layer.id, { imageFill: nextFill } as Partial<Layer>);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      initOffsetX: currentFill.offsetX || 0,
      initOffsetY: currentFill.offsetY || 0,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag) {
      return;
    }
    const dxArtboard = (e.clientX - drag.startX) / Math.max(zoom, 0.1);
    const dyArtboard = (e.clientY - drag.startY) / Math.max(zoom, 0.1);
    const pctDeltaX = (dxArtboard / Math.max(layer.width || 100, 1)) * -100;
    const pctDeltaY = (dyArtboard / Math.max(layer.height || 100, 1)) * -100;
    const nextX = Math.max(-100, Math.min(100, Math.round(drag.initOffsetX + pctDeltaX)));
    const nextY = Math.max(-100, Math.min(100, Math.round(drag.initOffsetY + pctDeltaY)));
    commitFill({ offsetX: nextX, offsetY: nextY });
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.stopPropagation();
    const delta = e.deltaY < 0 ? 0.1 : -0.1;
    const nextScale = Math.max(1, Math.min(3, Number(((currentFill.scale || 1) + delta).toFixed(2))));
    commitFill({ scale: nextScale });
  };

  const uiScale = 1 / Math.max(zoom, 0.1);

  return (
    <div
      data-testid="mask-pan-crop-overlay"
      className="absolute inset-0 z-[155] pointer-events-auto"
      onClick={closeOverlay}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onWheel={handleWheel}
        className="absolute border-2 border-cyan-400 shadow-[0_0_24px_rgba(34,211,238,0.45)] cursor-grab active:cursor-grabbing"
        style={{
          left: layer.x,
          top: layer.y,
          width: layer.width,
          height: layer.height,
        }}
        title="Drag to pan photo inside mask, scroll to zoom"
      >
        <div
          className="absolute left-0 flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#10111a]/95 backdrop-blur-xl border border-cyan-400/40 text-white shadow-2xl whitespace-nowrap"
          style={{
            bottom: 'calc(100% + 10px)',
            transform: `scale(${uiScale})`,
            transformOrigin: 'bottom left',
          }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">Mask Pan & Zoom</span>
          <input
            type="range"
            aria-label="Mask photo zoom"
            min={1}
            max={3}
            step={0.05}
            value={currentFill.scale || 1}
            onChange={(e) => commitFill({ scale: parseFloat(e.target.value) })}
            className="w-20 accent-cyan-400"
          />
          <span className="text-[10px] font-mono text-gray-300">{Math.round((currentFill.scale || 1) * 100)}%</span>
          <button
            type="button"
            onClick={() => commitFill({ fit: currentFill.fit === 'contain' ? 'cover' : 'contain' })}
            className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[10px] font-semibold"
          >
            {currentFill.fit === 'contain' ? 'Contain' : 'Cover'}
          </button>
          <button
            type="button"
            onClick={() => commitFill({ offsetX: 0, offsetY: 0, scale: 1 })}
            className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[10px] font-semibold"
          >
            Reset
          </button>
          <button
            type="button"
            onClick={() => {
              if (layer.type === 'text') {
                useStore.getState().updateLayer(layer.id, { imageFill: undefined, textTextureUrl: undefined } as any);
              } else {
                useStore
                  .getState()
                  .updateLayer(layer.id, { imageFill: undefined, backgroundImage: undefined, color: '#7d2ae8' } as any);
              }
              closeOverlay();
            }}
            className="px-2 py-0.5 rounded bg-rose-500/20 hover:bg-rose-500/40 text-rose-200 text-[10px] font-semibold"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={closeOverlay}
            className="px-2.5 py-0.5 rounded bg-cyan-500 hover:bg-cyan-400 text-gray-950 text-[10px] font-bold"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
});

MaskPanCropOverlay.displayName = 'MaskPanCropOverlay';
