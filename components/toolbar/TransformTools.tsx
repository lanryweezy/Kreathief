import React, { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import { useStore } from '../../store/useStore';
import { Icons } from '../../constants';
import { CompactInput } from './ToolbarShared';
import { Dropdown } from '../Dropdown';
import { Layer } from '../../types';
import { pxToUnit, unitToPx } from '../../utils/unitUtils';
import { debounce } from '../../utils/debounce';

interface TransformToolsProps {
  selectedLayer: Layer;
}

export const TransformTools = React.memo(({ selectedLayer }: TransformToolsProps) => {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const onUpdateLayers = useStore((state) => state.updateLayers);
  const unit = useStore((state) => state.unit);

  const pendingChanges = useRef<Record<string, any>>({});

  const debouncedUpdateLayers = useMemo(
    () =>
      debounce(() => {
        if (Object.keys(pendingChanges.current).length > 0 && onUpdateLayers) {
          onUpdateLayers(pendingChanges.current);
          pendingChanges.current = {};
        }
      }, 150),
    [onUpdateLayers]
  );

  const handleUpdateLayer = useCallback(
    (changes: any) => {
      if (selectedLayer) {
        pendingChanges.current = {
          ...pendingChanges.current,
          [selectedLayer.id]: {
            ...pendingChanges.current[selectedLayer.id],
            ...changes,
          },
        };
        debouncedUpdateLayers();
      }
    },
    [selectedLayer, debouncedUpdateLayers]
  );

  useEffect(() => {
    return () => {
      debouncedUpdateLayers.cancel();
      if (Object.keys(pendingChanges.current).length > 0 && onUpdateLayers) {
        onUpdateLayers(pendingChanges.current);
        pendingChanges.current = {};
      }
    };
  }, [debouncedUpdateLayers, onUpdateLayers]);

  const handleUnitChange = useCallback(
    (key: string, value: string) => {
      const floatVal = parseFloat(value);
      if (!isNaN(floatVal)) {
        const pxVal = unitToPx(floatVal, unit);
        handleUpdateLayer({ [key]: pxVal });
      }
    },
    [unit, handleUpdateLayer]
  );

  const wVal = Math.round(pxToUnit(selectedLayer.width, unit));
  const hVal = Math.round(pxToUnit(selectedLayer.height || 0, unit));

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Position, size and rotation"
        title={`Position, Size & Rotation (${wVal} × ${hVal})`}
        className={`flex items-center justify-center gap-1.5 w-8 2xl:w-auto h-8 2xl:px-2 rounded-lg border text-[10px] font-mono transition-all cursor-pointer ${
          open
            ? 'bg-[#FAFAFA] border-white text-[#0A0A0C] font-bold'
            : 'bg-black/25 border-white/10 text-zinc-300 hover:border-white/25 hover:text-white hover:bg-white/[0.06]'
        }`}
      >
        <Icons.Move className="w-3.5 h-3.5 shrink-0" />
        <span className="hidden 2xl:inline tabular-nums">
          {wVal}×{hVal}
        </span>
      </button>

      <Dropdown anchorRef={triggerRef} isOpen={open} onClose={() => setOpen(false)} align="right">
        <div className="w-64 bg-[#101013] border border-white/15 rounded-xl shadow-2xl p-3 space-y-3 backdrop-blur-xl animate-fadeIn">
          <div className="flex items-center justify-between pb-2 border-b border-white/10">
            <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-300">Position &amp; Size</span>
            <button
              type="button"
              onClick={() => handleUpdateLayer({ rotation: ((selectedLayer.rotation || 0) + 90) % 360 })}
              className="flex items-center gap-1 px-2 py-0.5 rounded bg-white/5 hover:bg-white/15 border border-white/10 text-[10px] font-semibold text-zinc-200 transition-colors"
              title="Rotate 90°"
            >
              <Icons.RotateCw className="w-3 h-3" />
              <span>90°</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <CompactInput
              label="X"
              value={pxToUnit(selectedLayer.x, unit)}
              onChange={(e: any) => handleUnitChange('x', e.target.value)}
              width="w-full"
            />
            <CompactInput
              label="Y"
              value={pxToUnit(selectedLayer.y, unit)}
              onChange={(e: any) => handleUnitChange('y', e.target.value)}
              width="w-full"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <div className="flex-1">
              <CompactInput
                label="W"
                value={pxToUnit(selectedLayer.width, unit)}
                onChange={(e: any) => handleUnitChange('width', e.target.value)}
                min={1}
                width="w-full"
              />
            </div>
            <button
              type="button"
              onClick={() => handleUpdateLayer({ lockProportions: !selectedLayer.lockProportions })}
              className={`p-1.5 rounded-lg border transition-colors shrink-0 ${
                selectedLayer.lockProportions
                  ? 'bg-[#FAFAFA] border-white text-[#0A0A0C]'
                  : 'bg-white/5 border-white/10 text-zinc-400 hover:text-white'
              }`}
              title={selectedLayer.lockProportions ? 'Unlock Aspect Ratio' : 'Lock Aspect Ratio'}
              aria-label={selectedLayer.lockProportions ? 'Unlock Aspect Ratio' : 'Lock Aspect Ratio'}
              aria-pressed={selectedLayer.lockProportions}
            >
              {selectedLayer.lockProportions ? (
                <Icons.Lock className="w-3 h-3" />
              ) : (
                <Icons.Unlock className="w-3 h-3" />
              )}
            </button>
            {selectedLayer.type !== 'text' && (
              <div className="flex-1">
                <CompactInput
                  label="H"
                  value={pxToUnit(selectedLayer.height || 0, unit)}
                  onChange={(e: any) => handleUnitChange('height', e.target.value)}
                  min={1}
                  width="w-full"
                />
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-white/10 space-y-2">
            <span className="text-[9px] font-bold uppercase tracking-widest text-zinc-500 block">
              Rotation &amp; 3D Tilt
            </span>
            <div className="grid grid-cols-2 gap-2">
              <CompactInput
                label="R°"
                value={selectedLayer.rotation || 0}
                onChange={(e: any) => handleUpdateLayer({ rotation: parseInt(e.target.value, 10) || 0 })}
                min={0}
                max={360}
                width="w-full"
              />
              <CompactInput
                label="P"
                value={(selectedLayer as any).perspective || 0}
                onChange={(e: any) => handleUpdateLayer({ perspective: parseInt(e.target.value, 10) || 0 })}
                min={0}
                max={2000}
                width="w-full"
              />
              <CompactInput
                label="RX"
                value={(selectedLayer as any).rotateX || 0}
                onChange={(e: any) => handleUpdateLayer({ rotateX: parseInt(e.target.value, 10) || 0 })}
                min={-180}
                max={180}
                width="w-full"
              />
              <CompactInput
                label="RY"
                value={(selectedLayer as any).rotateY || 0}
                onChange={(e: any) => handleUpdateLayer({ rotateY: parseInt(e.target.value, 10) || 0 })}
                min={-180}
                max={180}
                width="w-full"
              />
            </div>
          </div>
        </div>
      </Dropdown>
    </div>
  );
});

TransformTools.displayName = 'TransformTools';
