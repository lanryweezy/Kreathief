import { useStore } from '../../store/useStore';
import { haptics } from '../../utils/haptics';
import { announceCanvasChange } from '../ui/AriaLiveAnnouncer';
import { BrushType, type Layer } from '../../types';
import { buildPasteStylePatch, copyLayerStyle, getCopiedLayerStyle } from '../../utils/styleClipboard';

interface ShortcutDef {
  key: string;
  ctrl?: boolean;
  shift?: boolean;
  alt?: boolean;
  allowRepeat?: boolean;
  action: () => void;
  description: string;
}

const nudgeSelectedLayers = (dx: number, dy: number) => {
  const state = useStore.getState();
  const ids = state.selectedLayerIds;
  if (!ids || ids.length === 0) {
    return;
  }
  const artboard = state.artboards?.find((a: any) => a.id === state.activeArtboardId);
  if (!artboard) {
    return;
  }
  const selectedSet = new Set(ids);
  const updates: Record<string, Partial<Layer>> = {};
  for (const layer of artboard.layers) {
    if (selectedSet.has(layer.id) && !layer.locked) {
      updates[layer.id] = { x: Math.round(layer.x + dx), y: Math.round(layer.y + dy) };
    }
  }
  if (Object.keys(updates).length > 0) {
    state.updateLayers(updates);
    const count = Object.keys(updates).length;
    announceCanvasChange(`Moved ${count} layer${count === 1 ? '' : 's'} by ${dx}px horizontally, ${dy}px vertically.`);
  }
};

export const cycleLayerSelection = (direction: 1 | -1) => {
  const state = useStore.getState();
  const artboard = state.artboards?.find((a: any) => a.id === state.activeArtboardId) || state.artboards?.[0];
  const layers = artboard?.layers || [];
  if (layers.length === 0) {
    return;
  }
  const currentId = state.selectedLayerIds?.[0];
  const currentIdx = currentId ? layers.findIndex((l: Layer) => l.id === currentId) : -1;
  const nextIdx =
    currentIdx === -1
      ? direction === 1
        ? 0
        : layers.length - 1
      : (currentIdx + direction + layers.length) % layers.length;
  const nextLayer = layers[nextIdx];
  if (nextLayer) {
    state.selectLayer(nextLayer.id);
    announceCanvasChange(`Selected layer ${nextLayer.name || nextLayer.type} (${nextIdx + 1} of ${layers.length}).`);
  }
};

/**
 * Builds the deduplicated keyboard shortcut list for the editor.
 * Extracted from Editor.tsx to reduce component size and avoid duplicate bindings.
 */
export function buildEditorShortcuts(
  selectedLayerIds: string[],
  selectedLayer: Layer | undefined,
  selectedLayerId: string | null,
  setShowExport: (v: boolean) => void
): ShortcutDef[] {
  return [
    {
      key: ']',
      ctrl: true,
      shift: true,
      action: () => {
        if (selectedLayerIds.length > 0) {
          useStore.getState().moveLayer(selectedLayerIds[0], 'front');
          haptics.light();
        }
      },
      description: 'Bring to Front',
    },
    {
      key: ']',
      ctrl: true,
      action: () => {
        if (selectedLayerIds.length > 0) {
          useStore.getState().moveLayer(selectedLayerIds[0], 'forward');
          haptics.light();
        }
      },
      description: 'Bring Forward',
    },
    {
      key: '[',
      ctrl: true,
      shift: true,
      action: () => {
        if (selectedLayerIds.length > 0) {
          useStore.getState().moveLayer(selectedLayerIds[0], 'back');
          haptics.light();
        }
      },
      description: 'Send to Back',
    },
    {
      key: '[',
      ctrl: true,
      action: () => {
        if (selectedLayerIds.length > 0) {
          useStore.getState().moveLayer(selectedLayerIds[0], 'backward');
          haptics.light();
        }
      },
      description: 'Send Backward',
    },
    {
      key: 'l',
      ctrl: true,
      shift: true,
      action: () => {
        if (selectedLayerIds.length > 0) {
          useStore.getState().toggleLockSelected();
          haptics.light();
        }
      },
      description: 'Lock/Unlock Layers',
    },
    {
      key: 'h',
      ctrl: true,
      shift: true,
      action: () => {
        if (selectedLayerIds.length > 0) {
          useStore.getState().toggleVisibilitySelected();
          haptics.light();
        }
      },
      description: 'Hide/Show Layers',
    },
    // History
    {
      key: 'z',
      ctrl: true,
      action: () => {
        useStore.getState().undo();
        haptics.light();
      },
      description: 'Undo',
    },
    {
      key: 'y',
      ctrl: true,
      action: () => {
        useStore.getState().redo();
        haptics.light();
      },
      description: 'Redo',
    },
    {
      key: 'z',
      ctrl: true,
      shift: true,
      action: () => {
        useStore.getState().redo();
        haptics.light();
      },
      description: 'Redo (Alt)',
    },

    // Clipboard
    {
      key: 'c',
      ctrl: true,
      alt: true,
      action: () => {
        if (selectedLayer) {
          copyLayerStyle(selectedLayer);
          useStore.getState().addToast?.('Copied layer style', 'info');
          haptics.selection();
        }
      },
      description: 'Copy Layer Style',
    },
    {
      key: 'v',
      ctrl: true,
      alt: true,
      action: () => {
        if (selectedLayer) {
          const patch = buildPasteStylePatch(selectedLayer, getCopiedLayerStyle());
          if (patch) {
            const st = useStore.getState();
            st.saveToHistory?.();
            st.updateLayer(selectedLayer.id, patch);
            st.addToast?.('Pasted layer style', 'success');
            haptics.medium();
          }
        }
      },
      description: 'Paste Layer Style',
    },
    {
      key: 'c',
      ctrl: true,
      action: () => {
        if (selectedLayerId) {
          useStore.getState().copyLayer(selectedLayerId);
          haptics.selection();
        }
      },
      description: 'Copy Layer',
    },
    {
      key: 'v',
      ctrl: true,
      action: () => {
        useStore.getState().pasteLayer();
        haptics.medium();
      },
      description: 'Paste Layer',
    },
    {
      key: 'd',
      ctrl: true,
      action: () => {
        if (selectedLayerIds.length > 0) {
          useStore.getState().duplicateSelected();
          haptics.medium();
        }
      },
      description: 'Duplicate Layer(s)',
    },

    // Delete
    {
      key: 'Delete',
      action: () => {
        if (selectedLayerIds.length > 0) {
          useStore.getState().deleteSelected();
          haptics.heavy();
        }
      },
      description: 'Delete Layer(s)',
    },
    {
      key: 'Backspace',
      action: () => {
        if (selectedLayerIds.length > 0) {
          useStore.getState().deleteSelected();
          haptics.heavy();
        }
      },
      description: 'Delete Layer(s)',
    },

    // Save & Export
    {
      key: 's',
      ctrl: true,
      action: () => {
        useStore.getState().saveProject();
        haptics.light();
      },
      description: 'Save Project',
    },
    {
      key: 'e',
      ctrl: true,
      action: () => {
        setShowExport(true);
        haptics.light();
      },
      description: 'Export Design',
    },

    // Grouping
    {
      key: 'g',
      ctrl: true,
      action: () => {
        if (selectedLayerIds.length > 1) {
          useStore.getState().groupSelected();
          haptics.medium();
        }
      },
      description: 'Group Layers',
    },
    {
      key: 'g',
      ctrl: true,
      shift: true,
      action: () => {
        if (selectedLayerIds.length > 0) {
          useStore.getState().ungroupSelected();
          haptics.light();
        }
      },
      description: 'Ungroup Layers',
    },

    // Tool modes
    {
      key: 'v',
      action: () => {
        const st = useStore.getState();
        st.setSelectedLayerIds([]);
        st.setPenMode(false);
        st.setSpatialPinMode?.(false);
        st.setRefineBrushMode?.('none');
        haptics.light();
      },
      description: 'Select Tool',
    },
    {
      key: 'b',
      action: () => {
        const st = useStore.getState();
        st.setSelectedLayerIds([]);
        st.setRefineBrushMode?.('none');
        st.setSpatialPinMode?.(false);
        if (st.brushType === BrushType.VECTOR_PENCIL || st.brushType === BrushType.ERASER) {
          st.setBrushType?.(BrushType.BASIC);
        }
        st.setPenMode(true);
        haptics.light();
      },
      description: 'Brush Tool',
    },
    {
      key: 'e',
      action: () => {
        const st = useStore.getState();
        if (selectedLayer?.type === 'image') {
          const nextMode = st.refineBrushMode === 'none' ? 'erase' : 'none';
          st.setPenMode(false);
          st.setSpatialPinMode?.(false);
          st.setRefineBrushMode?.(nextMode);
        } else {
          const isEraserOn = st.isPenMode && st.brushType === BrushType.ERASER;
          if (isEraserOn) {
            st.setPenMode(false);
          } else {
            st.setSelectedLayerIds([]);
            st.setRefineBrushMode?.('none');
            st.setSpatialPinMode?.(false);
            st.setBrushType?.(BrushType.ERASER);
            if ((st.brushSize || 0) < 10) {
              st.setBrushSize?.(28);
            }
            st.setPenMode(true);
          }
        }
        haptics.light();
      },
      description: 'Eraser Tool (Canvas Strokes or Image Pixels)',
    },
    {
      key: 't',
      action: () => {
        useStore.getState().addTextLayer();
        haptics.light();
      },
      description: 'Add Text',
    },
    {
      key: 'r',
      action: () => {
        useStore.getState().addShapeLayer('rectangle');
        haptics.light();
      },
      description: 'Add Rectangle',
    },
    {
      key: 'o',
      action: () => {
        useStore.getState().addShapeLayer('circle');
        haptics.light();
      },
      description: 'Add Circle',
    },
    {
      key: 'l',
      action: () => {
        useStore.getState().addShapeLayer('arrow');
        haptics.light();
      },
      description: 'Add Arrow',
    },
    {
      key: 'p',
      action: () => {
        const st = useStore.getState();
        const isVectorPenOn = st.isPenMode && st.brushType === BrushType.VECTOR_PENCIL;
        if (isVectorPenOn) {
          st.setPenMode(false);
        } else {
          st.setSelectedLayerIds([]);
          st.setRefineBrushMode?.('none');
          st.setSpatialPinMode?.(false);
          st.setBrushType?.(BrushType.VECTOR_PENCIL);
          st.setPenMode(true);
        }
        haptics.light();
      },
      description: 'Pen Tool',
    },

    // Selection
    {
      key: 'a',
      ctrl: true,
      action: () => {
        const state = useStore.getState();
        const abs = state.artboards || [];
        const ab = abs.find((a: any) => a.id === state.activeArtboardId);
        if (ab) {
          useStore.getState().setSelectedLayerIds(ab.layers.map((l: any) => l.id));
        }
        haptics.light();
      },
      description: 'Select All',
    },

    // Layer ordering
    {
      key: ']',
      ctrl: true,
      action: () => {
        if (selectedLayerId) {
          useStore.getState().moveLayer(selectedLayerId, 'front');
          haptics.light();
        }
      },
      description: 'Bring to Front',
    },
    {
      key: '[',
      ctrl: true,
      action: () => {
        if (selectedLayerId) {
          useStore.getState().moveLayer(selectedLayerId, 'back');
          haptics.light();
        }
      },
      description: 'Send to Back',
    },

    // Flip
    {
      key: 'h',
      action: () => {
        if (selectedLayer && selectedLayer.type !== 'text') {
          useStore.getState().updateLayer(selectedLayer.id, { flipX: !(selectedLayer as any).flipX });
        }
      },
      description: 'Flip Horizontal',
    },
    {
      key: 'j',
      action: () => {
        if (selectedLayer && selectedLayer.type !== 'text') {
          useStore.getState().updateLayer(selectedLayer.id, { flipY: !(selectedLayer as any).flipY });
        }
      },
      description: 'Flip Vertical',
    },

    // UI
    {
      key: 'c',
      action: () => {
        const current = useStore.getState().isSpatialPinMode;
        useStore.getState().setSpatialPinMode(!current);
        haptics.light();
      },
      description: 'Toggle Spatial AI Pin Tool',
    },
    {
      key: 'k',
      ctrl: true,
      action: () => {
        useStore.getState().setCommandPaletteOpen(true);
        haptics.light();
      },
      description: 'Command Palette',
    },
    {
      key: '?',
      shift: true,
      action: () => useStore.getState().setShowShortcuts(!useStore.getState().showShortcuts),
      description: 'Shortcuts',
    },

    // Alignment (Alt+1-6)
    {
      key: '1',
      alt: true,
      action: () => {
        if (selectedLayerIds.length >= 2) {
          useStore.getState().alignLayers('left');
          haptics.light();
        }
      },
      description: 'Align Left',
    },
    {
      key: '2',
      alt: true,
      action: () => {
        if (selectedLayerIds.length >= 2) {
          useStore.getState().alignLayers('center');
          haptics.light();
        }
      },
      description: 'Align Center H',
    },
    {
      key: '3',
      alt: true,
      action: () => {
        if (selectedLayerIds.length >= 2) {
          useStore.getState().alignLayers('right');
          haptics.light();
        }
      },
      description: 'Align Right',
    },
    {
      key: '4',
      alt: true,
      action: () => {
        if (selectedLayerIds.length >= 2) {
          useStore.getState().alignLayers('top');
          haptics.light();
        }
      },
      description: 'Align Top',
    },
    {
      key: '5',
      alt: true,
      action: () => {
        if (selectedLayerIds.length >= 2) {
          useStore.getState().alignLayers('middle');
          haptics.light();
        }
      },
      description: 'Align Middle V',
    },
    {
      key: '6',
      alt: true,
      action: () => {
        if (selectedLayerIds.length >= 2) {
          useStore.getState().alignLayers('bottom');
          haptics.light();
        }
      },
      description: 'Align Bottom',
    },

    // Arrow key nudging for selected layer(s)
    { key: 'ArrowUp', allowRepeat: true, action: () => nudgeSelectedLayers(0, -1), description: 'Nudge Up 1px' },
    { key: 'ArrowDown', allowRepeat: true, action: () => nudgeSelectedLayers(0, 1), description: 'Nudge Down 1px' },
    { key: 'ArrowLeft', allowRepeat: true, action: () => nudgeSelectedLayers(-1, 0), description: 'Nudge Left 1px' },
    { key: 'ArrowRight', allowRepeat: true, action: () => nudgeSelectedLayers(1, 0), description: 'Nudge Right 1px' },
    {
      key: 'ArrowUp',
      shift: true,
      allowRepeat: true,
      action: () => nudgeSelectedLayers(0, -10),
      description: 'Nudge Up 10px',
    },
    {
      key: 'ArrowDown',
      shift: true,
      allowRepeat: true,
      action: () => nudgeSelectedLayers(0, 10),
      description: 'Nudge Down 10px',
    },
    {
      key: 'ArrowLeft',
      shift: true,
      allowRepeat: true,
      action: () => nudgeSelectedLayers(-10, 0),
      description: 'Nudge Left 10px',
    },
    {
      key: 'ArrowRight',
      shift: true,
      allowRepeat: true,
      action: () => nudgeSelectedLayers(10, 0),
      description: 'Nudge Right 10px',
    },
    {
      key: 'Tab',
      action: () => cycleLayerSelection(1),
      description: 'Select Next Layer',
    },
    {
      key: 'Tab',
      shift: true,
      action: () => cycleLayerSelection(-1),
      description: 'Select Previous Layer',
    },
  ];
}
