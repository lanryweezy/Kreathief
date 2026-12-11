import React from 'react';
import { Icons } from '../constants';
import { useStore } from '../store/useStore';
import { haptics } from '../utils/haptics';
import { useShallow } from 'zustand/react/shallow';
import { Artboard } from '../types';

const EMPTY_LAYER_IDS: string[] = [];
const EMPTY_ARTBOARDS: Artboard[] = [];

export const MobileTransformController: React.FC = React.memo(() => {
  // Consolidating multiple useStore hooks into a single useShallow call
  // reduces store subscriptions from 6 to 1, minimizing CPU overhead during drag/nudge events
  const { selectedLayerIds, selectLayer, updateLayer, nudgeLayer, artboards, activeArtboardId } = useStore(
    useShallow((state) => ({
      selectedLayerIds: Array.isArray(state.selectedLayerIds) ? state.selectedLayerIds : EMPTY_LAYER_IDS,
      selectLayer: state.selectLayer,
      updateLayer: state.updateLayer,
      nudgeLayer: state.nudgeLayer,
      artboards: Array.isArray(state.artboards) ? state.artboards : EMPTY_ARTBOARDS,
      activeArtboardId: state.activeArtboardId,
    }))
  );

  const [nudgeStep, setNudgeStep] = React.useState<1 | 10>(1);

  const selectedLayer = React.useMemo(() => {
    if (selectedLayerIds.length !== 1) {
      return null;
    }
    const artboard = artboards.find((a) => a.id === activeArtboardId);
    return artboard?.layers.find((l) => l.id === selectedLayerIds[0]);
  }, [selectedLayerIds, artboards, activeArtboardId]);

  if (!selectedLayer) {
    return null;
  }

  const handleNudge = (dx: number, dy: number) => {
    haptics.light();
    nudgeLayer(selectedLayer.id, dx * nudgeStep, dy * nudgeStep);
  };

  return (
    <div className="fixed bottom-[72px] left-3 right-3 z-40 md:hidden animate-in slide-in-from-bottom-4 duration-200">
      <div className="bg-[#0A0A0C]/95 backdrop-blur-xl border border-white/10 rounded-2xl shadow-2xl p-3.5 flex flex-col gap-3">
        <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
          <span className="text-[11px] font-semibold text-zinc-200 truncate pr-2">
            {selectedLayer.name || selectedLayer.type}
          </span>
          <button
            type="button"
            aria-label="Done editing layer"
            onClick={() => {
              haptics.light();
              selectLayer?.(null);
            }}
            className="px-2.5 py-1 rounded-lg bg-white/[0.08] text-[10px] font-semibold text-zinc-200 active:scale-95"
          >
            Done
          </button>
        </div>
        {/* Quick Sliders */}
        <div className="grid grid-cols-2 gap-4 touch-none">
          <div className="space-y-2">
            <div className="flex justify-between items-center text-[10px] font-black uppercase text-gray-500">
              <span>Opacity</span>
              <span className="text-white">{Math.round((selectedLayer.opacity ?? 1) * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              aria-label="Opacity"
              value={selectedLayer.opacity ?? 1}
              onChange={(e) => updateLayer(selectedLayer.id, { opacity: parseFloat(e.target.value) })}
              className="w-full accent-purple-500 h-2 bg-white/5 rounded-full appearance-none touch-none"
            />
          </div>

          {selectedLayer.type === 'text' && (
            <div className="space-y-2">
              <div className="flex justify-between items-center text-[10px] font-black uppercase text-gray-500">
                <span>Font Size</span>
                <span className="text-white">{(selectedLayer as any).fontSize}px</span>
              </div>
              <input
                type="range"
                min="8"
                max="200"
                step="1"
                aria-label="Font Size"
                value={(selectedLayer as any).fontSize}
                onChange={(e) => updateLayer(selectedLayer.id, { fontSize: parseInt(e.target.value) })}
                className="w-full accent-blue-500 h-2 bg-white/5 rounded-full appearance-none touch-none"
              />
            </div>
          )}
        </div>

        <div className="flex items-center justify-between">
          {/* Nudge D-Pad */}
          <div className="flex items-center gap-1 bg-black/40 p-2 rounded-2xl border border-white/5 touch-none select-none">
            <div className="grid grid-cols-3 gap-1">
              <div />
              <button
                aria-label="Nudge up"
                onClick={() => handleNudge(0, -1)}
                className="w-11 h-11 flex items-center justify-center bg-white/5 rounded-lg active:bg-purple-500 transition-colors"
              >
                <Icons.ChevronUp className="w-5 h-5 text-white" />
              </button>
              <div />

              <button
                aria-label="Nudge left"
                onClick={() => handleNudge(-1, 0)}
                className="w-11 h-11 flex items-center justify-center bg-white/5 rounded-lg active:bg-purple-500 transition-colors"
              >
                <Icons.ChevronLeft className="w-5 h-5 text-white" />
              </button>
              <button
                aria-label="Nudge down"
                onClick={() => handleNudge(0, 1)}
                className="w-11 h-11 flex items-center justify-center bg-white/5 rounded-lg active:bg-purple-500 transition-colors"
              >
                <Icons.ChevronDown className="w-5 h-5 text-white" />
              </button>
              <button
                aria-label="Nudge right"
                onClick={() => handleNudge(1, 0)}
                className="w-11 h-11 flex items-center justify-center bg-white/5 rounded-lg active:bg-purple-500 transition-colors"
              >
                <Icons.ChevronRight className="w-5 h-5 text-white" />
              </button>
            </div>
            <div className="flex flex-col gap-1 ml-2">
              <button
                type="button"
                aria-label="Set nudge step to 10 pixels"
                aria-pressed={nudgeStep === 10}
                onClick={() => setNudgeStep(10)}
                className={`min-w-[44px] h-11 px-2 text-[9px] font-black rounded uppercase transition-colors ${
                  nudgeStep === 10 ? 'bg-[#FAFAFA] text-[#0A0A0C]' : 'bg-white/5 text-gray-400'
                }`}
              >
                x10
              </button>
              <button
                type="button"
                aria-label="Set nudge step to 1 pixel"
                aria-pressed={nudgeStep === 1}
                onClick={() => setNudgeStep(1)}
                className={`min-w-[44px] h-11 px-2 text-[9px] font-black rounded uppercase transition-colors ${
                  nudgeStep === 1 ? 'bg-[#FAFAFA] text-[#0A0A0C]' : 'bg-white/5 text-gray-400'
                }`}
              >
                x1
              </button>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="flex flex-col gap-2">
            <div className="flex gap-2">
              <button
                aria-label="Lock layer"
                aria-pressed={selectedLayer.locked}
                onClick={() => updateLayer(selectedLayer.id, { locked: !selectedLayer.locked })}
                className={`w-12 h-12 flex items-center justify-center rounded-2xl border transition-all ${selectedLayer.locked ? 'bg-orange-500/20 border-orange-500/30 text-orange-500' : 'bg-white/5 border-white/5 text-gray-400'}`}
              >
                {selectedLayer.locked ? <Icons.Lock className="w-5 h-5" /> : <Icons.Unlock className="w-5 h-5" />}
              </button>
              <button
                aria-label="Hide layer"
                aria-pressed={!selectedLayer.visible}
                onClick={() => updateLayer(selectedLayer.id, { visible: !selectedLayer.visible })}
                className={`w-12 h-12 flex items-center justify-center rounded-2xl border transition-all ${!selectedLayer.visible ? 'bg-red-500/20 border-red-500/30 text-red-500' : 'bg-white/5 border-white/5 text-gray-400'}`}
              >
                {selectedLayer.visible ? <Icons.Eye className="w-5 h-5" /> : <Icons.EyeOff className="w-5 h-5" />}
              </button>
            </div>
            <button
              aria-label="Delete Layer"
              onClick={() => useStore.getState().deleteSelected()}
              className="w-full min-h-[44px] py-2 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-500 text-[10px] font-black uppercase tracking-widest rounded-xl transition-all"
            >
              Delete Layer
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});

MobileTransformController.displayName = 'MobileTransformController';
