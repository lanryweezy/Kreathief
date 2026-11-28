import React, { useState } from 'react';
import { Icons } from '../../constants';
import { useStore } from '../../store/useStore';
import { Layer } from '../../types';
import { GeometryOracle } from '../../utils/geometryOracle';

interface FloatingLayerToolbarProps {
  selectedLayerIds: string[];
  selectedLayers: Layer[];
  zoom: number;
}

/**
 * Non-intrusive floating contextual toolbar anchored directly above the active
 * selection so designers can Duplicate, Lock, adjust Opacity, Bring Forward,
 * launch an AI Action, or Delete without scanning top/side bars.
 */
export const FloatingLayerToolbar: React.FC<FloatingLayerToolbarProps> = React.memo(
  ({ selectedLayerIds, selectedLayers, zoom }) => {
    const duplicateSelected = useStore((s) => s.duplicateSelected);
    const toggleLockSelected = useStore((s) => s.toggleLockSelected);
    const deleteSelected = useStore((s) => s.deleteSelected);
    const moveLayer = useStore((s) => s.moveLayer);
    const updateLayer = useStore((s) => s.updateLayer);
    const setShowAIOverlay = useStore((s) => s.setShowAIOverlay);

    const [showOpacity, setShowOpacity] = useState(false);

    if (!selectedLayerIds || selectedLayerIds.length === 0 || selectedLayers.length === 0) {
      return null;
    }

    const bounds = GeometryOracle.getGroupBounds(selectedLayers);
    const primary = selectedLayers[0];
    const isLocked = selectedLayers.every((l) => Boolean(l.locked));
    const currentOpacity = Math.round(((primary?.opacity ?? 1) as number) * 100);
    const safeZoom = Math.max(0.2, zoom || 1);
    const offsetAbove = selectedLayerIds.length > 1 ? 86 : 48;
    const top = bounds.y - offsetAbove / safeZoom;
    const left = bounds.x + bounds.width / 2;

    const stop = (e: React.SyntheticEvent) => {
      e.stopPropagation();
    };

    return (
      <div
        data-testid="floating-layer-toolbar"
        onPointerDown={stop}
        onMouseDown={stop}
        onClick={stop}
        className="absolute z-floating pointer-events-auto flex items-center gap-0.5 bg-surface-dark-2/95 backdrop-blur-md border border-hairline rounded-xl px-1.5 py-1 shadow-elevated"
        style={{
          left,
          top,
          transform: `translateX(-50%) scale(${1 / safeZoom})`,
          transformOrigin: 'top center',
        }}
      >
        <ToolbarBtn
          testId="flt-duplicate"
          label="Duplicate layer"
          onClick={() => duplicateSelected()}
          icon={<Icons.Copy className="w-3.5 h-3.5" />}
        />
        <ToolbarBtn
          testId="flt-lock"
          label={isLocked ? 'Unlock layer' : 'Lock layer'}
          active={isLocked}
          onClick={() => toggleLockSelected()}
          icon={isLocked ? <Icons.Lock className="w-3.5 h-3.5" /> : <Icons.Unlock className="w-3.5 h-3.5" />}
        />
        <div className="relative">
          <ToolbarBtn
            testId="flt-opacity"
            label="Layer opacity"
            active={showOpacity}
            onClick={() => setShowOpacity((v) => !v)}
            icon={<Icons.Sliders className="w-3.5 h-3.5" />}
          />
          {showOpacity && (
            <div
              data-testid="flt-opacity-popover"
              className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2 w-40 p-2.5 rounded-xl bg-surface-dark-2 border border-hairline shadow-elevated flex items-center gap-2"
            >
              <input
                type="range"
                min={0}
                max={100}
                value={currentOpacity}
                aria-label="Selection opacity"
                onChange={(e) => {
                  const val = Math.max(0, Math.min(1, Number(e.target.value) / 100));
                  for (const id of selectedLayerIds) {
                    updateLayer(id, { opacity: val });
                  }
                }}
                className="flex-1 accent-brand-500"
              />
              <span className="text-micro font-mono text-content-secondary w-8 text-right">{currentOpacity}%</span>
            </div>
          )}
        </div>
        <ToolbarBtn
          testId="flt-bring-forward"
          label="Bring forward"
          onClick={() => {
            if (selectedLayerIds[0]) {
              moveLayer(selectedLayerIds[0], 'forward');
            }
          }}
          icon={<Icons.BringToFront className="w-3.5 h-3.5" />}
        />
        <div className="w-px h-4 bg-white/10 mx-0.5" />
        <button
          type="button"
          data-testid="flt-ai-action"
          onClick={() => setShowAIOverlay(true, 'assistant')}
          aria-label="Open AI Action for selection"
          title="AI Action"
          className="px-2 py-1 rounded-lg bg-brand-600/25 hover:bg-brand-600/40 border border-brand-500/35 text-[10px] font-bold text-brand-200 flex items-center gap-1 transition-colors"
        >
          <Icons.Sparkles className="w-3 h-3" />
          <span>AI</span>
        </button>
        <ToolbarBtn
          testId="flt-delete"
          label="Delete layer"
          danger
          onClick={() => deleteSelected()}
          icon={<Icons.Trash2 className="w-3.5 h-3.5" />}
        />
      </div>
    );
  }
);

FloatingLayerToolbar.displayName = 'FloatingLayerToolbar';

const ToolbarBtn: React.FC<{
  testId: string;
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
  active?: boolean;
  danger?: boolean;
}> = ({ testId, label, icon, onClick, active, danger }) => (
  <button
    type="button"
    data-testid={testId}
    aria-label={label}
    title={label}
    onClick={onClick}
    className={`p-1.5 rounded-lg transition-colors ${
      danger
        ? 'text-gray-300 hover:text-red-300 hover:bg-red-500/15'
        : active
          ? 'bg-brand-600/30 text-white'
          : 'text-gray-300 hover:text-white hover:bg-white/10'
    }`}
  >
    {icon}
  </button>
);
