import React, { useEffect, useRef } from 'react';
import { SmartSuggestion } from '../../hooks/useSmartInteraction';
import { Icons } from '../../constants';
import { useStore } from '../../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { Layer, NavTab, TextLayer } from '../../types';

interface SmartSuggestionsProps {
  suggestions: SmartSuggestion[];
  onDismiss: (id: string) => void;
  onApply: (suggestion: SmartSuggestion) => void;
  selectedIds: string[];
  layers: Layer[];
  zoom: number;
}

export const SmartSuggestions: React.FC<SmartSuggestionsProps> = ({
  suggestions,
  onDismiss,
  onApply,
  selectedIds,
  layers,
  zoom,
}) => {
  const {
    updateLayer,
    saveToHistory,
    alignLayers,
    distributeLayers,
    groupSelected,
    convertToComponent,
    setActiveTab,
    addToast,
  } = useStore(
    useShallow((state) => ({
      updateLayer: state.updateLayer,
      saveToHistory: state.saveToHistory,
      alignLayers: state.alignLayers,
      distributeLayers: state.distributeLayers,
      groupSelected: state.groupSelected,
      convertToComponent: state.convertToComponent,
      setActiveTab: state.setActiveTab,
      addToast: state.addToast,
    }))
  );

  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ref.current || selectedIds.length === 0) {
      return;
    }

    const selectedSet = new Set(selectedIds);
    const selectedLayers = [];
    for (const layer of layers) {
      if (selectedSet.has(layer.id)) {
        selectedLayers.push(layer);
        if (selectedLayers.length === selectedSet.size) {
          break;
        }
      }
    }
    if (selectedLayers.length === 0) {
      return;
    }

    // ⚡ Bolt Optimization: Use a single for-loop for bounds calculation to avoid redundant O(N) array allocations
    // and prevent Maximum call stack size exceeded errors from Math.min/max with spread operators on large arrays
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    let isValid = true;
    for (let i = 0; i < selectedLayers.length; i++) {
      const l = selectedLayers[i];
      const xw = l.x + (l.width || 0);
      const yh = l.y + (l.height || 0);
      if (!Number.isFinite(l.x) || !Number.isFinite(l.y) || !Number.isFinite(xw) || !Number.isFinite(yh)) {
        isValid = false;
        break;
      }
      if (l.x < minX) {
        minX = l.x;
      }
      if (l.y < minY) {
        minY = l.y;
      }
      if (xw > maxX) {
        maxX = xw;
      }
      if (yh > maxY) {
        maxY = yh;
      }
    }

    if (!isValid) {
      return;
    }

    const bounds = {
      x: minX,
      y: minY,
      width: maxX - minX,
      height: maxY - minY,
    };

    ref.current.style.left = `${(bounds.x + bounds.width / 2) * zoom}px`;
    ref.current.style.top = `${bounds.y * zoom - 40}px`;
  }, [selectedIds, layers, zoom]);

  const getIcon = (iconName: string) => {
    const iconMap: Record<string, React.ReactNode> = {
      AlignCenter: <Icons.AlignCenter className="w-3.5 h-3.5" />,
      Spacing: <Icons.Spacing className="w-3.5 h-3.5" />,
      Group: <Icons.Group className="w-3.5 h-3.5" />,
      Layers: <Icons.Layers className="w-3.5 h-3.5" />,
      Text: <Icons.Text className="w-3.5 h-3.5" />,
      Lock: <Icons.Lock className="w-3.5 h-3.5" />,
      Scissors: <Icons.Scissors className="w-3.5 h-3.5" />,
      EyeDropper: <Icons.EyeDropper className="w-3.5 h-3.5" />,
    };
    return iconMap[iconName] || <Icons.Zap className="w-3.5 h-3.5" />;
  };

  const handleLockRatio = (layerId: string) => {
    saveToHistory();
    updateLayer(layerId, { lockProportions: true });
  };

  const handleAction = (suggestion: SmartSuggestion) => {
    switch (suggestion.id) {
      case 'lock-ratio':
        selectedIds.forEach((id) => handleLockRatio(id));
        break;
      case 'align':
        alignLayers('center');
        break;
      case 'spacing':
        distributeLayers('horizontal');
        break;
      case 'group':
        groupSelected();
        break;
      case 'component':
        if (selectedIds.length > 1) {
          groupSelected();
          const groupedId = useStore.getState().selectedLayerIds[0];
          if (groupedId) {
            convertToComponent(groupedId);
          }
        } else if (selectedIds[0]) {
          convertToComponent(selectedIds[0]);
        }
        break;
      case 'font-size': {
        const textLayer = layers.find((l) => selectedIds.includes(l.id) && l.type === 'text') as TextLayer | undefined;
        if (textLayer) {
          saveToHistory();
          updateLayer(textLayer.id, { fontSize: Math.round(textLayer.fontSize / 2) * 2 });
        }
        break;
      }
      case 'remove-bg': {
        const imgLayer = layers.find((l) => selectedIds.includes(l.id) && l.type === 'image');
        if (imgLayer && typeof useStore.getState().onRmBg === 'function') {
          void useStore.getState().onRmBg(imgLayer.id);
          addToast?.('Removing background with AI...', 'info');
        } else {
          useStore.getState().setShowAIOverlay?.(true, 'assistant');
          addToast?.('Opened Kreathief Agent for background removal', 'info');
        }
        break;
      }
      case 'match-colors':
        setActiveTab(NavTab.BRAND);
        addToast?.('Opened Brand Kit to match colors', 'info');
        break;
      default:
        break;
    }
    onApply(suggestion);
  };

  if (suggestions.length === 0) {
    return null;
  }

  return (
    <div
      ref={ref}
      className="fixed z-50 flex items-center gap-1 px-2 py-1 bg-surface-dark-3/80 backdrop-blur-xl border border-white/10 rounded-lg shadow-lg"
      style={{ transform: 'translateX(-50%)' }}
    >
      {suggestions.map((suggestion) => (
        <button
          key={suggestion.id}
          onClick={() => handleAction(suggestion)}
          className="flex items-center gap-1.5 px-2 py-1 text-xs text-gray-300 hover:text-white hover:bg-white/10 rounded transition-colors"
        >
          {getIcon(suggestion.icon)}
          <span>{suggestion.label}</span>
        </button>
      ))}
      <button
        onClick={() => suggestions.forEach((s) => onDismiss(s.id))}
        className="ml-1 p-1 text-gray-500 hover:text-gray-300 rounded"
      >
        <Icons.X className="w-3 h-3" />
      </button>
    </div>
  );
};
