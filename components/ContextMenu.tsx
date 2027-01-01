import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useShallow } from 'zustand/react/shallow';
import { Icons } from '../constants';
import { useStore } from '../store/useStore';
import { cleanSvgMarkup } from '../utils/svgSanitize';
import { lintCanvasDesign } from '../services/canvasDesignLinter';
import { VectorUtils } from '../utils/vectorUtils';
import { buildPasteStylePatch, copyLayerStyle, getCopiedLayerStyle } from '../utils/styleClipboard';
import { NavTab } from '../types';

/**
 * Extensibility Point: AI Action Strategy Registry
 * Allows registering layer-contextual AI actions executed from the context menu.
 */
export interface AiActionStrategy {
  id: string;
  label: string;
  hint: string;
  icon: string;
  type: string;
  hiddenInMenu?: boolean;
  execute(layerId: string, layer: any, store: any): void;
}

export const aiActionRegistry = new Map<string, AiActionStrategy>();

aiActionRegistry.set('remove-bg', {
  id: 'remove-bg',
  label: 'Remove Background',
  hint: 'Clean transparent cutout',
  icon: 'Wand',
  type: 'image',
  execute(layerId, layer, store) {
    if (layer?.type !== 'image') {
      store.addToast?.('Background removal requires an image layer', 'error');
    } else if (typeof store.onRmBg === 'function') {
      void store.onRmBg(layerId);
      store.addToast?.('Removing background...', 'info');
    } else {
      store.addToast?.('Select an image layer to remove its background', 'error');
    }
  },
});

aiActionRegistry.set('upscale', {
  id: 'upscale',
  label: 'AI Upscale (4x)',
  hint: 'Enhance print resolution',
  icon: 'Zap',
  type: 'image',
  execute(layerId, layer, store) {
    if (layer?.type === 'image') {
      store.onUpscale(layerId);
      store.addToast?.('AI Upscaling started...', 'info');
    }
  },
});

aiActionRegistry.set('magic-expand', {
  id: 'magic-expand',
  label: 'AI Expand (Outpaint)',
  hint: 'Extend image borders',
  icon: 'Maximize',
  type: 'image',
  execute(layerId, layer, store) {
    if (layer?.type === 'image') {
      store.onMagicExpand(layerId);
      store.addToast?.('AI Outpainting started...', 'info');
    }
  },
});

aiActionRegistry.set('vectorize', {
  id: 'vectorize',
  label: 'Convert to Vector',
  hint: 'Trace to editable paths',
  icon: 'Pen',
  type: 'image',
  execute(layerId, layer, store) {
    if (layer?.type === 'image') {
      store.vectorizeLayer(layerId, {});
      store.addToast?.('Converting photo to vector paths...', 'info');
    }
  },
});

aiActionRegistry.set('extract-colors', {
  id: 'extract-colors',
  label: 'Extract Photo Colors',
  hint: 'Sample palette from image',
  icon: 'Palette',
  type: 'image',
  execute(layerId, layer, store) {
    if (layer?.type === 'image') {
      store.extractPhotoColors?.(layerId);
      store.addToast?.('Extracting photo colors to palette...', 'info');
    }
  },
});

aiActionRegistry.set('fix-contrast', {
  id: 'fix-contrast',
  label: 'Check Contrast',
  hint: 'Open Accessibility auditor',
  icon: 'Sun',
  type: 'text',
  hiddenInMenu: true,
  execute(_layerId, layer, store) {
    if (layer?.type === 'text') {
      if (typeof store.setActiveTab === 'function') {
        store.setActiveTab(NavTab.ACCESSIBILITY);
      }
      store.addToast?.('Contrast checker opened — reviewing this layer', 'info');
    } else {
      store.addToast?.('Contrast fix works on text layers', 'error');
    }
  },
});

aiActionRegistry.set('text-texture', {
  id: 'text-texture',
  label: 'AI Text Texture',
  hint: 'Generate 3D surface fill',
  icon: 'Sparkles',
  type: 'text',
  execute(layerId, layer, store) {
    if (layer?.type === 'text') {
      store.generateTextTexture?.(layerId);
      store.addToast?.('Generating AI texture for text...', 'info');
    }
  },
});

aiActionRegistry.set('auto-layout', {
  id: 'auto-layout',
  label: 'Snap to 8pt Grid',
  hint: 'Align position to 8px step',
  icon: 'LayoutTemplate',
  type: 'all',
  hiddenInMenu: true,
  execute(layerId, layer, store) {
    store.updateLayer(layerId, { x: Math.round((layer?.x ?? 0) / 8) * 8, y: Math.round((layer?.y ?? 0) / 8) * 8 });
    store.addToast?.('Layer snapped to 8pt grid', 'success');
  },
});

aiActionRegistry.set('lint-fix', {
  id: 'lint-fix',
  label: 'Auto-Fix Contrast & Layout',
  hint: 'Repair WCAG & alignment issues',
  icon: 'Sparkles',
  type: 'all',
  execute(layerId, _layer, store) {
    const activeArtboard = store.artboards?.find((a: any) => a.id === store.activeArtboardId) || store.artboards?.[0];
    if (!activeArtboard) {
      store.addToast?.('No active artboard found', 'error');
      return;
    }
    const report = lintCanvasDesign(activeArtboard);
    const layerIssues = report.issues.filter((issue) => issue.layerId === layerId && issue.autoFix);
    if (layerIssues.length === 0) {
      store.addToast?.('Layer passes all design & accessibility checks (100/100)!', 'success');
      return;
    }
    layerIssues.forEach((issue) => {
      if (issue.autoFix) {
        store.updateLayer(layerId, issue.autoFix.patch);
      }
    });
    store.addToast?.(`Applied ${layerIssues.length} design & contrast auto-fix(es)!`, 'success');
  },
});

interface ContextMenuProps {
  x: number;
  y: number;
  layerId: string;
  onClose: () => void;
}

const EMPTY_ARTBOARDS: any[] = [];
const EMPTY_IDS: string[] = [];

export const ContextMenu: React.FC<ContextMenuProps> = ({ x, y, layerId, onClose }) => {
  const menuRef = useRef<HTMLDivElement>(null);
  const menuItemsRef = useRef<HTMLButtonElement[]>([]);
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState('');
  const renameInputRef = useRef<HTMLInputElement>(null);
  const [coords, setCoords] = useState({ left: x, top: y });
  const [activeIndex, setActiveIndex] = useState(0);

  const {
    duplicateLayer,
    deleteLayer,
    copyLayer,
    pasteLayer,
    clipboardLayer,
    moveLayer,
    updateLayer,
    saveToHistory,
    artboards,
    activeArtboardId,
    selectedLayerIds,
    addToast,
    undo,
    groupSelected,
    ungroupSelected,
  } = useStore(
    useShallow((state) => ({
      duplicateLayer: state.duplicateLayer,
      deleteLayer: state.deleteLayer,
      copyLayer: state.copyLayer,
      pasteLayer: state.pasteLayer,
      clipboardLayer: state.clipboardLayer,
      moveLayer: state.moveLayer,
      updateLayer: state.updateLayer,
      saveToHistory: state.saveToHistory,
      artboards: Array.isArray(state.artboards) ? state.artboards : EMPTY_ARTBOARDS,
      activeArtboardId: state.activeArtboardId,
      selectedLayerIds: Array.isArray(state.selectedLayerIds) ? state.selectedLayerIds : EMPTY_IDS,
      addToast: state.addToast,
      undo: state.undo,
      groupSelected: state.groupSelected,
      ungroupSelected: state.ungroupSelected,
    }))
  );

  // Locate layer on active artboard first, then fall back across all artboards
  const { owningArtboard, layer } = React.useMemo(() => {
    const active = artboards.find((a: any) => a.id === activeArtboardId);
    const activeFound = active?.layers?.find((l: any) => l?.id === layerId);
    if (activeFound) {
      return { owningArtboard: active, layer: activeFound };
    }
    for (const board of artboards) {
      const found = board?.layers?.find((l: any) => l?.id === layerId);
      if (found) {
        return { owningArtboard: board, layer: found };
      }
    }
    return { owningArtboard: active || artboards[0] || null, layer: null };
  }, [artboards, activeArtboardId, layerId]);

  const layers = React.useMemo(() => owningArtboard?.layers || [], [owningArtboard]);
  const isLocked = Boolean(layer?.locked);
  const isHidden = layer?.visible === false;

  useEffect(() => {
    if (layer) {
      setRenameValue(layer.name || '');
    }
  }, [layer]);

  useEffect(() => {
    if (isRenaming) {
      setTimeout(() => renameInputRef.current?.select(), 30);
    }
  }, [isRenaming]);

  // Dynamically measure rendered menu dimensions and clamp inside the viewport
  useLayoutEffect(() => {
    const el = menuRef.current;
    if (!el || typeof window === 'undefined') {
      setCoords({ left: x, top: y });
      return;
    }
    const rect = el.getBoundingClientRect();
    const width = rect.width || 256;
    const height = rect.height || 360;
    const clampedLeft = Math.max(8, Math.min(x, window.innerWidth - width - 8));
    const clampedTop = Math.max(8, Math.min(y, window.innerHeight - height - 8));
    setCoords({ left: clampedLeft, top: clampedTop });
  }, [x, y, layerId, isRenaming]);

  useEffect(() => {
    if (!isRenaming && menuRef.current) {
      menuRef.current.focus();
    }
  }, [isRenaming]);

  useEffect(() => {
    const handleOut = (e: MouseEvent) => {
      if (e.button === 2) {
        return;
      }
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('mousedown', handleOut);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOut);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [onClose]);

  if (!layer) {
    return null;
  }

  const handleRename = () => {
    if (renameValue.trim()) {
      updateLayer(layerId, { name: renameValue.trim() });
    }
    setIsRenaming(false);
    onClose();
  };

  const handleCenterOnCanvas = () => {
    const boardW = owningArtboard?.width || 1080;
    const boardH = owningArtboard?.height || 1080;
    const lw = (layer as any).width || 0;
    const lh = (layer as any).height || 0;
    saveToHistory?.();
    updateLayer(layerId, {
      x: Math.round((boardW - lw) / 2),
      y: Math.round((boardH - lh) / 2),
    });
    addToast?.('Centered on canvas', 'success');
    onClose();
  };

  const handleAIAction = (actionId: string) => {
    const action = aiActionRegistry.get(actionId);
    if (action) {
      action.execute(layerId, layer, useStore.getState());
    }
    onClose();
  };

  const handleCopyAsSVG = async () => {
    try {
      const shape = layer as any;
      let svgContent = '';
      const w = shape.width || 100;
      const h = shape.height || 100;
      const viewBox = `0 0 ${w} ${h}`;

      if (shape.type === 'path' || (shape.type === 'shape' && shape.pathData)) {
        const pathData = shape.pathData || (shape.vectorPath ? VectorUtils.serializePath(shape.vectorPath) : '');
        svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${w}" height="${h}"><path d="${pathData}" fill="${shape.color || '#FAFAFA'}"/></svg>`;
      } else if (shape.type === 'text') {
        const fontSize = shape.fontSize || 24;
        const fontFamily = shape.fontFamily || 'Inter, sans-serif';
        const fill = shape.color || '#ffffff';
        const fontWeight = shape.fontWeight || 'normal';
        const textAnchor = shape.textAlign === 'center' ? 'middle' : shape.textAlign === 'right' ? 'end' : 'start';
        const textX = shape.textAlign === 'center' ? w / 2 : shape.textAlign === 'right' ? w : 0;
        svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${w}" height="${h}"><text x="${textX}" y="${fontSize}" font-family="${fontFamily}" font-size="${fontSize}" font-weight="${fontWeight}" fill="${fill}" text-anchor="${textAnchor}">${shape.text || ''}</text></svg>`;
      } else if (shape.type === 'group' || shape.isGroup) {
        const childLayers = layers.filter((l: any) => l.groupId === shape.id);
        const childSvgElements = childLayers
          .map((c: any) => {
            const relX = (c.x || 0) - (shape.x || 0);
            const relY = (c.y || 0) - (shape.y || 0);
            if (c.type === 'text') {
              return `<text x="${relX}" y="${relY + (c.fontSize || 16)}" font-family="${c.fontFamily || 'Inter'}" font-size="${c.fontSize || 16}" fill="${c.color || '#fff'}">${c.text || ''}</text>`;
            }
            if (c.pathData) {
              return `<path transform="translate(${relX}, ${relY})" d="${c.pathData}" fill="${c.color || '#FAFAFA'}"/>`;
            }
            return `<rect x="${relX}" y="${relY}" width="${c.width || 50}" height="${c.height || 50}" fill="${c.color || '#FAFAFA'}" rx="${c.cornerRadius || 0}"/>`;
          })
          .join('\n  ');
        svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${w}" height="${h}">\n  <g id="${shape.name || 'group'}">\n  ${childSvgElements}\n  </g>\n</svg>`;
      } else {
        svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${w}" height="${h}"><rect x="0" y="0" width="${w}" height="${h}" fill="${shape.color || '#FAFAFA'}" rx="${shape.cornerRadius || 0}"/></svg>`;
      }
      await navigator.clipboard.writeText(cleanSvgMarkup(svgContent));
      addToast?.('SVG markup copied to clipboard', 'success');
      onClose();
    } catch (e: any) {
      addToast?.('Failed to copy SVG: ' + e.message, 'error');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (isRenaming) {
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => {
        const next = Math.min(prev + 1, menuItemsRef.current.length - 1);
        menuItemsRef.current[next]?.focus();
        return next;
      });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => {
        const next = Math.max(prev - 1, 0);
        menuItemsRef.current[next]?.focus();
        return next;
      });
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      menuItemsRef.current[activeIndex]?.click();
    }
  };

  menuItemsRef.current = [];
  let miIndex = 0;

  const MI = ({
    onClick,
    icon: Icon,
    children,
    danger = false,
    accent = false,
    disabled = false,
    testId,
  }: {
    onClick: () => void;
    icon: any;
    children: React.ReactNode;
    danger?: boolean;
    accent?: boolean;
    disabled?: boolean;
    testId?: string;
  }) => {
    const currentIndex = miIndex++;
    return (
      <button
        ref={(el) => {
          if (el) {
            menuItemsRef.current[currentIndex] = el;
          }
        }}
        type="button"
        role="menuitem"
        data-testid={testId}
        tabIndex={currentIndex === activeIndex ? 0 : -1}
        onClick={disabled ? undefined : onClick}
        disabled={disabled}
        className={`w-full flex items-center gap-2.5 px-3 py-1.5 text-xs font-medium transition-colors text-left rounded-lg mx-1 group/mi ${
          disabled
            ? 'text-zinc-600 cursor-not-allowed'
            : danger
              ? 'text-red-400 hover:bg-red-500/15 hover:text-red-300'
              : accent
                ? 'text-zinc-100 hover:bg-white/10 hover:text-white'
                : 'text-zinc-200 hover:bg-white/10 hover:text-white'
        }`}
        style={{ width: 'calc(100% - 8px)' }}
      >
        <Icon className="w-3.5 h-3.5 shrink-0 opacity-75 group-hover/mi:opacity-100" />
        <span className="flex-1 flex items-center min-w-0 truncate">{children}</span>
      </button>
    );
  };

  const Div = () => <div className="h-px bg-white/10 my-1 mx-2" />;

  const canGroup = selectedLayerIds.length > 1;
  const canUngroup = layer.type === 'group' || Boolean((layer as any).groupId);
  const canCopySvg =
    (layer.type as any) === 'shape' ||
    layer.type === 'rectangle' ||
    layer.type === 'circle' ||
    layer.type === 'path' ||
    layer.type === 'text' ||
    layer.type === 'group';
  const canTransform =
    layer.type === 'image' ||
    layer.type === 'text' ||
    layer.type === 'rectangle' ||
    layer.type === 'circle' ||
    layer.type === 'path';
  const canBeMask = layers.findIndex((l: any) => l?.id === layerId) < layers.length - 1;

  const contextualAiActions = Array.from(aiActionRegistry.values()).filter(
    (a) => !a.hiddenInMenu && (a.type === layer.type || (a.type === 'all' && layer.type !== 'image'))
  );

  return createPortal(
    <div
      ref={menuRef}
      tabIndex={-1}
      data-context-menu
      role="menu"
      onKeyDown={handleKeyDown}
      className="fixed z-[9999] w-64 smoked-glass rounded-xl shadow-[0_24px_60px_rgba(0,0,0,0.85)] py-1.5 flex flex-col max-h-[calc(100vh-16px)] overflow-y-auto custom-scrollbar select-none pointer-events-auto outline-none"
      style={{ top: coords.top, left: coords.left }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Layer Header */}
      <div className="px-3.5 py-1.5 mb-1 border-b border-white/10 flex items-center justify-between gap-2">
        <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider shrink-0">
          {String(layer.type || 'layer').toUpperCase()}
        </span>
        <span className="text-[11px] font-medium text-zinc-200 truncate">
          {String(layer.name || layerId.slice(0, 8))}
        </span>
      </div>

      {/* Rename */}
      {isRenaming ? (
        <div className="px-2.5 py-1.5">
          <input
            ref={renameInputRef}
            value={renameValue}
            aria-label="Rename layer"
            onChange={(e) => setRenameValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.stopPropagation();
                handleRename();
              }
              if (e.key === 'Escape') {
                e.stopPropagation();
                setRenameValue(layer.name || '');
                setIsRenaming(false);
              }
            }}
            onBlur={handleRename}
            className="w-full bg-[#0A0A0C] border border-white/30 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none font-medium"
            autoFocus
          />
        </div>
      ) : (
        <MI onClick={() => setIsRenaming(true)} icon={Icons.Edit}>
          Rename
          <span className="ml-auto text-[10px] text-zinc-500 font-mono">F2</span>
        </MI>
      )}

      {/* Clipboard & Duplicate */}
      <MI
        onClick={() => {
          copyLayer(layerId);
          addToast?.('Copied to clipboard', 'info');
          onClose();
        }}
        icon={Icons.Copy}
      >
        Copy
        <span className="ml-auto text-[10px] text-zinc-500 font-mono">Ctrl+C</span>
      </MI>
      <MI
        onClick={() => {
          copyLayer(layerId);
          deleteLayer(layerId);
          addToast?.('Cut to clipboard', 'info');
          onClose();
        }}
        icon={Icons.Scissors}
      >
        Cut
        <span className="ml-auto text-[10px] text-zinc-500 font-mono">Ctrl+X</span>
      </MI>
      <MI
        onClick={() => {
          pasteLayer();
          onClose();
        }}
        icon={Icons.Copy}
        disabled={!clipboardLayer}
      >
        Paste
        <span className="ml-auto text-[10px] text-zinc-500 font-mono">Ctrl+V</span>
      </MI>
      <MI
        onClick={() => {
          duplicateLayer(layerId);
          onClose();
        }}
        icon={Icons.Layers}
      >
        Duplicate
        <span className="ml-auto text-[10px] text-zinc-500 font-mono">Ctrl+D</span>
      </MI>
      <MI
        testId="ctx-copy-style"
        onClick={() => {
          copyLayerStyle(layer);
          addToast?.('Copied layer style', 'info');
          onClose();
        }}
        icon={Icons.Palette}
      >
        Copy Style
        <span className="ml-auto text-[10px] text-zinc-500 font-mono">Ctrl+Alt+C</span>
      </MI>
      <MI
        testId="ctx-paste-style"
        onClick={() => {
          const patch = buildPasteStylePatch(layer, getCopiedLayerStyle());
          if (patch) {
            saveToHistory?.();
            updateLayer(layerId, patch);
            addToast?.('Pasted layer style', 'success');
          }
          onClose();
        }}
        icon={Icons.Brush}
        disabled={!getCopiedLayerStyle()}
      >
        Paste Style
        <span className="ml-auto text-[10px] text-zinc-500 font-mono">Ctrl+Alt+V</span>
      </MI>

      <Div />

      {/* Layer Order & Placement */}
      <MI
        onClick={() => {
          moveLayer(layerId, 'front');
          onClose();
        }}
        icon={Icons.BringToFront}
      >
        Bring to Front
        <span className="ml-auto text-[10px] text-zinc-500 font-mono">Ctrl+]</span>
      </MI>
      <MI
        onClick={() => {
          moveLayer(layerId, 'forward');
          onClose();
        }}
        icon={Icons.ArrowUp}
      >
        Bring Forward
        <span className="ml-auto text-[10px] text-zinc-500 font-mono">]</span>
      </MI>
      <MI
        onClick={() => {
          moveLayer(layerId, 'backward');
          onClose();
        }}
        icon={Icons.ArrowDown}
      >
        Send Backward
        <span className="ml-auto text-[10px] text-zinc-500 font-mono">[</span>
      </MI>
      <MI
        onClick={() => {
          moveLayer(layerId, 'back');
          onClose();
        }}
        icon={Icons.SendToBack}
      >
        Send to Back
        <span className="ml-auto text-[10px] text-zinc-500 font-mono">Ctrl+[</span>
      </MI>

      <Div />

      {/* Alignment & Transform */}
      <MI onClick={handleCenterOnCanvas} icon={Icons.AlignCenter}>
        Center on Canvas
      </MI>
      {canTransform && (
        <>
          <MI
            onClick={() => {
              updateLayer(layerId, { flipX: !(layer as any).flipX });
              onClose();
            }}
            icon={Icons.FlipHorizontal}
          >
            Flip Horizontal
          </MI>
          <MI
            onClick={() => {
              updateLayer(layerId, { flipY: !(layer as any).flipY });
              onClose();
            }}
            icon={Icons.FlipVertical}
          >
            Flip Vertical
          </MI>
        </>
      )}

      {/* Group / Mask / State */}
      {(canGroup || canUngroup || canBeMask || layer.isMasking) && <Div />}

      {canGroup && (
        <MI
          onClick={() => {
            groupSelected();
            onClose();
          }}
          icon={Icons.Group}
        >
          Group Selection
          <span className="ml-auto text-[10px] text-zinc-500 font-mono">Ctrl+G</span>
        </MI>
      )}
      {canUngroup && (
        <MI
          onClick={() => {
            ungroupSelected();
            onClose();
          }}
          icon={Icons.Ungroup}
        >
          Ungroup
          <span className="ml-auto text-[10px] text-zinc-500 font-mono">Shift+Ctrl+G</span>
        </MI>
      )}
      {layer.type === 'image' && (
        <MI
          testId="ctx-mask-with-shape"
          onClick={() => {
            const cycle: Array<'circle' | 'rounded' | 'arch' | 'none'> = ['circle', 'rounded', 'arch', 'none'];
            const current = ((layer as any).maskShape || 'none') as 'circle' | 'rounded' | 'arch' | 'none';
            const next = cycle[(cycle.indexOf(current) + 1) % cycle.length];
            saveToHistory?.();
            updateLayer(layerId, {
              maskShape: next,
              cornerRadius: next === 'circle' ? 9999 : next === 'rounded' ? 24 : 0,
            } as any);
            addToast?.(next === 'none' ? 'Cleared shape mask' : `Masked image with ${next} shape`, 'success');
            onClose();
          }}
          icon={Icons.Shapes}
        >
          {(layer as any).maskShape && (layer as any).maskShape !== 'none'
            ? `Cycle Shape Mask (${(layer as any).maskShape})`
            : 'Mask with Shape'}
        </MI>
      )}
      {layer.isMasking ? (
        <MI
          onClick={() => {
            updateLayer(layerId, { isMasking: false });
            onClose();
          }}
          icon={Icons.Layers}
          accent
        >
          Release Mask
        </MI>
      ) : (
        canBeMask && (
          <MI
            onClick={() => {
              updateLayer(layerId, { isMasking: true, clippingMaskType: 'clipping' });
              onClose();
            }}
            icon={Icons.Layers}
          >
            Use as Mask
          </MI>
        )
      )}

      <Div />

      <MI
        onClick={() => {
          updateLayer(layerId, { visible: isHidden });
          onClose();
        }}
        icon={isHidden ? Icons.Eye : Icons.EyeOff}
      >
        {isHidden ? 'Show Layer' : 'Hide Layer'}
      </MI>
      <MI
        onClick={() => {
          updateLayer(layerId, { locked: !isLocked });
          onClose();
        }}
        icon={isLocked ? Icons.Unlock : Icons.Lock}
      >
        {isLocked ? 'Unlock Layer' : 'Lock Layer'}
      </MI>
      {canCopySvg && (
        <MI onClick={handleCopyAsSVG} icon={Icons.Image}>
          Copy as SVG
        </MI>
      )}

      {/* Contextual AI Actions */}
      <Div />
      <div className="px-3.5 py-1">
        <p className="text-[9px] font-bold text-zinc-400 uppercase tracking-wider">AI Tools</p>
      </div>
      <MI
        testId="ctx-ask-ai-layer"
        onClick={() => {
          useStore.getState().selectLayer?.(layerId);
          window.dispatchEvent(new CustomEvent('open-quick-ai-bar', { detail: { layerId } }));
          onClose();
        }}
        icon={Icons.Sparkles}
        accent
      >
        Ask AI to Edit This Layer
        <span className="ml-auto text-[10px] text-zinc-500 font-mono">Ctrl+J</span>
      </MI>
      {contextualAiActions.map((action) => {
        const AiIcon = (Icons as any)[action.icon] || Icons.Sparkles;
        return (
          <MI key={action.id} onClick={() => handleAIAction(action.id)} icon={AiIcon}>
            <span className="truncate">{action.label}</span>
          </MI>
        );
      })}

      <Div />

      <MI
        onClick={() => {
          deleteLayer(layerId);
          addToast?.('Layer deleted', 'info', { label: 'Undo', onClick: undo });
          onClose();
        }}
        icon={Icons.Trash}
        danger
      >
        Delete
        <span className="ml-auto text-[10px] text-zinc-500 font-mono">Del</span>
      </MI>
    </div>,
    document.body
  );
};
