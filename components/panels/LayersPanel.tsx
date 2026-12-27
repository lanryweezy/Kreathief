import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { TextLayer, ShapeLayer, ImageLayer, Layer, Artboard } from '../../types';
import { Icons } from '../../constants';
import { useStore } from '../../store/useStore';
import { fuzzyMatch } from '../../utils/search';
import { useShallow } from 'zustand/react/shallow';
import { ArrangePanel } from './ArrangePanel';
import { PanelErrorBoundary } from './PanelErrorBoundary';
import { PanelHeader } from './PanelHeader';
import { isLayerSoftLockedByOther } from '../../store/slices/collaborationSlice';

const EMPTY_LAYERS_LIST: Layer[] = [];

// LayerItem Component Props
interface LayerItemProps {
  layer: Layer;
  index: number;
  isSelected: boolean;
  onSelect: () => void;
  onSelectMultiple: (e: React.MouseEvent) => void;
  onUpdate: (changes: Partial<Layer>) => void;
  onDelete: () => void;
  isGrouped?: boolean;
  nestingDepth?: number;
  childCount?: number;
  onDrop: (draggedId: string, targetId: string, position: 'above' | 'below') => void;
  style?: React.CSSProperties;
  tabIndex?: number;
  onKeyDown?: (e: React.KeyboardEvent<HTMLDivElement>) => void;
  isExpandedSettings?: boolean;
  onToggleSettings?: () => void;
}

const LAYER_ROW_HEIGHT = 57;
const VIRTUALIZE_THRESHOLD = 30;
const OVERSCAN_ROWS = 6;

const areLayerPropsEqual = (prev: LayerItemProps, next: LayerItemProps) => {
  return (
    prev.isSelected === next.isSelected &&
    prev.isGrouped === next.isGrouped &&
    prev.nestingDepth === next.nestingDepth &&
    prev.childCount === next.childCount &&
    prev.layer === next.layer &&
    prev.index === next.index &&
    prev.isExpandedSettings === next.isExpandedSettings &&
    prev.tabIndex === next.tabIndex &&
    prev.onDrop === next.onDrop &&
    prev.onKeyDown === next.onKeyDown &&
    prev.onSelect === next.onSelect &&
    prev.onSelectMultiple === next.onSelectMultiple &&
    prev.onUpdate === next.onUpdate &&
    prev.onDelete === next.onDelete &&
    prev.onToggleSettings === next.onToggleSettings &&
    prev.style === next.style
  );
};

function getLayerNameFallback(l: Layer) {
  if (l.type === 'text') {
    return (l as TextLayer).text.substring(0, 20) || 'Text Layer';
  }
  if (l.type === 'image') {
    return 'Image Layer';
  }
  return (l as ShapeLayer).type.charAt(0).toUpperCase() + (l as ShapeLayer).type.slice(1);
}

const LayerItem = React.memo(
  ({
    layer,
    isSelected,
    index,
    onSelect,
    onSelectMultiple,
    onUpdate,
    onDelete,
    isGrouped = false,
    nestingDepth = 0,
    childCount = 0,
    onDrop,
    style,
    tabIndex = -1,
    onKeyDown,
    isExpandedSettings = false,
    onToggleSettings,
  }: LayerItemProps) => {
    const itemRef = useRef<HTMLDivElement>(null);
    const setHoveredLayerId = useStore((s) => s.setHoveredLayerId);
    const isHovered = useStore((s) => s.hoveredLayerId === layer.id);
    const currentUserId = useStore((s) => s.user?.id);
    const layerLocks = useStore((s) => s.layerLocks);
    const remoteLock = isLayerSoftLockedByOther(layerLocks, layer.id, currentUserId);
    const [dragOver, setDragOver] = useState<'top' | 'bottom' | null>(null);
    const [isDraggingRow, setIsDraggingRow] = useState(false);
    const [isRenaming, setIsRenaming] = useState(false);
    const [renameText, setRenameText] = useState(layer.name || getLayerNameFallback(layer));

    useEffect(() => {
      setRenameText(layer.name || '');
    }, [layer.name]);

    const isGroup = layer.isGroup === true;
    const isExpanded = layer.isExpanded !== false;
    const [localExpanded, setLocalExpanded] = useState(isExpanded);

    useEffect(() => {
      setLocalExpanded(layer.isExpanded !== false);
    }, [layer.isExpanded]);

    useEffect(() => {
      if (isSelected && itemRef.current && typeof itemRef.current.scrollIntoView === 'function') {
        itemRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }, [isSelected]);

    const getThumbnail = () => {
      if (layer.type === 'image') {
        return <img src={(layer as ImageLayer).src} className="w-full h-full object-cover" alt="" />;
      }
      if (layer.type === 'text') {
        return (
          <div className="w-full h-full flex items-center justify-center bg-surface-dark-2 p-0.5 overflow-hidden">
            <span className="text-micro font-bold" style={{ color: (layer as TextLayer).color }}>
              T
            </span>
          </div>
        );
      }
      if (layer.type === 'path') {
        const pathLayer = layer as ShapeLayer;
        const strokeColor = pathLayer.stroke?.color || pathLayer.color || '#ffffff';
        const d = pathLayer.pathData;
        if (d) {
          const w = Math.max(1, pathLayer.width || 100);
          const h = Math.max(1, pathLayer.height || 100);
          const pad = Math.max(w, h) * 0.14;
          return (
            <div className="w-full h-full flex items-center justify-center bg-surface-dark-2 p-1 overflow-hidden">
              <svg
                viewBox={`${-pad} ${-pad} ${w + pad * 2} ${h + pad * 2}`}
                className="w-full h-full"
                preserveAspectRatio="xMidYMid meet"
              >
                <path
                  d={d}
                  fill={pathLayer.brushType === 'splatter' ? strokeColor : 'none'}
                  stroke={pathLayer.brushType === 'splatter' ? 'none' : strokeColor}
                  strokeWidth={Math.max(4, Math.max(w, h) * 0.08)}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          );
        }
      }
      return <div className="w-full h-full" style={{ backgroundColor: (layer as ShapeLayer).color }} />;
    };

    return (
      <div className="flex flex-col" ref={itemRef} style={style}>
        <div
          role="treeitem"
          data-testid="layer-item"
          data-layer-index={index}
          data-selected={isSelected ? 'true' : 'false'}
          aria-selected={isSelected}
          aria-label={`Layer: ${String(layer.name || getLayerNameFallback(layer))}${isSelected ? ', selected' : ''}${layer.locked ? ', locked' : ''}`}
          tabIndex={tabIndex}
          onKeyDown={onKeyDown}
          draggable={!layer.locked && !isRenaming}
          onDragStart={(e) => {
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('layerId', layer.id);
            setIsDraggingRow(true);
          }}
          onDragEnd={() => {
            setIsDraggingRow(false);
            setDragOver(null);
          }}
          onDragOver={(e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            const rect = e.currentTarget.getBoundingClientRect();
            setDragOver(e.clientY < rect.top + rect.height / 2 ? 'top' : 'bottom');
          }}
          onDragLeave={() => setDragOver(null)}
          onDrop={(e) => {
            e.preventDefault();
            const draggedId = e.dataTransfer.getData('layerId');
            if (draggedId && draggedId !== layer.id) {
              onDrop(draggedId, layer.id, dragOver === 'top' ? 'above' : 'below');
            }
            setDragOver(null);
          }}
          onClick={(e) => {
            if (isGroup) {
              if (e.shiftKey) {
                onSelectMultiple(e);
              } else {
                onSelect();
              }
            } else {
              if (e.shiftKey) {
                onSelectMultiple(e);
              } else {
                onSelect();
              }
            }
          }}
          onMouseEnter={() => setHoveredLayerId?.(layer.id)}
          onMouseLeave={() => setHoveredLayerId?.(null)}
          className={`group relative flex items-center gap-2.5 px-3 py-2.5 border-b border-white/[0.03] cursor-pointer transition-all duration-150 ${
            isDraggingRow ? 'opacity-40' : ''
          } ${
            isSelected
              ? 'bg-white/[0.08] border-l-2 border-l-white shadow-inner'
              : isHovered
                ? 'bg-white/[0.05] border-l-2 border-l-zinc-400'
                : 'hover:bg-white/[0.03]'
          }`}
          style={{ paddingLeft: `${12 + Math.min(3, nestingDepth || (isGrouped && !isGroup ? 1 : 0)) * 18}px` }}
        >
          {/* Crisp Drag-and-Drop Insertion Indicator Line */}
          {dragOver && (
            <div
              data-testid="layer-drop-indicator"
              className={`pointer-events-none absolute left-2 right-2 h-0.5 bg-white z-20 flex items-center ${
                dragOver === 'top' ? 'top-0' : 'bottom-0'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-white -ml-1 shadow-sm" />
            </div>
          )}

          {/* Group Nesting Tree Guide Line */}
          {(nestingDepth > 0 || (isGrouped && !isGroup)) && (
            <span
              aria-hidden="true"
              data-testid="layer-nesting-guide"
              className="pointer-events-none absolute top-0 bottom-0 w-px bg-white/15"
              style={{ left: `${10 + Math.max(0, (nestingDepth || 1) - 1) * 18}px` }}
            />
          )}

          {/* Expand / Collapse Chevron for Group Rows */}
          {isGroup && (
            <button
              type="button"
              data-testid="layer-group-toggle"
              aria-label={localExpanded ? 'Collapse group' : 'Expand group'}
              onClick={(e) => {
                e.stopPropagation();
                const next = !localExpanded;
                setLocalExpanded(next);
                onUpdate({ isExpanded: next });
              }}
              className="p-0.5 -ml-1 text-zinc-400 hover:text-white transition-transform shrink-0"
            >
              <Icons.ChevronDown className={`w-3 h-3 transition-transform ${localExpanded ? '' : '-rotate-90'}`} />
            </button>
          )}

          {/* Mask Indicator Logic */}
          <div className="w-8 h-8 rounded bg-surface-dark-2 border border-gray-700 flex items-center justify-center overflow-hidden shrink-0 relative shadow-sm">
            {getThumbnail()}
            {(layer.maskLayerId || layer.isMasking) && (
              <div className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-[#FAFAFA] rounded-tl flex items-center justify-center shadow-sm">
                <Icons.Layers className="w-2.5 h-2.5 text-[#0A0A0C]" />
              </div>
            )}
          </div>

          <div
            className="flex-1 min-w-0"
            onDoubleClick={(e) => {
              e.stopPropagation();
              setRenameText(layer.name || getLayerNameFallback(layer));
              setIsRenaming(true);
            }}
          >
            <div className="flex items-center gap-1.5">
              {layer.maskLayerId && <Icons.ArrowRight className="w-2.5 h-2.5 text-zinc-300 rotate-90" />}
              {isRenaming ? (
                <input
                  type="text"
                  data-testid="layer-inline-rename-input"
                  value={renameText}
                  onChange={(e) => setRenameText(e.target.value)}
                  onFocus={(e) => e.currentTarget.select()}
                  onBlur={() => {
                    setIsRenaming(false);
                    if (renameText.trim()) {
                      onUpdate({ name: renameText.trim() });
                    }
                  }}
                  onKeyDown={(e) => {
                    e.stopPropagation();
                    if (e.key === 'Enter') {
                      setIsRenaming(false);
                      if (renameText.trim()) {
                        onUpdate({ name: renameText.trim() });
                      }
                    }
                    if (e.key === 'Escape') {
                      setIsRenaming(false);
                      setRenameText(layer.name || getLayerNameFallback(layer));
                    }
                  }}
                  autoFocus
                  className="w-full bg-black/60 border border-white/40 rounded px-1.5 py-0.5 text-xs text-white focus:outline-none"
                  onClick={(e) => e.stopPropagation()}
                />
              ) : (
                <>
                  <span
                    data-testid="layer-name"
                    className={`text-xs truncate ${isSelected ? 'text-white font-bold' : 'text-gray-400'}`}
                  >
                    {(() => {
                      const genericNames = new Set(['Heading', 'Subheading', 'Body text', 'Body Text', 'Text']);
                      if (
                        layer.type === 'text' &&
                        typeof (layer as any).text === 'string' &&
                        (layer as any).text.trim().length > 0 &&
                        (!layer.name || genericNames.has(String(layer.name).trim()))
                      ) {
                        return (layer as any).text.trim();
                      }
                      return String(layer.name || getLayerNameFallback(layer));
                    })()}
                  </span>
                  {isGroup && childCount > 0 && (
                    <span className="px-1.5 py-0.2 rounded bg-white/10 text-[9px] font-mono text-zinc-300 shrink-0">
                      {childCount}
                    </span>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1 opacity-40 group-hover:opacity-100 transition-opacity">
            {remoteLock && (
              <span
                data-testid="layer-remote-lock-badge"
                className="px-1.5 py-0.5 rounded text-micro font-bold text-white flex items-center gap-1 shrink-0"
                style={{ backgroundColor: remoteLock.color }}
                title={`Locked by ${remoteLock.userName} (${remoteLock.action})`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                {remoteLock.userName}
              </span>
            )}
            <button
              data-testid="layer-lock"
              disabled={Boolean(remoteLock)}
              title={remoteLock ? `Locked by ${remoteLock.userName}` : layer.locked ? 'Unlock' : 'Lock'}
              aria-label={layer.locked ? 'Unlock layer' : 'Lock layer'}
              onClick={(e) => {
                e.stopPropagation();
                if (!remoteLock) {
                  onUpdate({ locked: !layer.locked });
                }
              }}
              className="p-1 text-gray-500 hover:text-white disabled:opacity-40"
            >
              {layer.locked ? <Icons.Lock className="w-3.5 h-3.5" /> : <Icons.Unlock className="w-3.5 h-3.5" />}
            </button>
            <button
              data-testid="layer-visibility"
              title={layer.visible ? 'Hide' : 'Show'}
              aria-label={layer.visible ? 'Hide layer' : 'Show layer'}
              onClick={(e) => {
                e.stopPropagation();
                onUpdate({ visible: !layer.visible });
              }}
              className="p-1 text-gray-500 hover:text-white"
            >
              {layer.visible ? <Icons.Eye className="w-3.5 h-3.5" /> : <Icons.EyeOff className="w-3.5 h-3.5" />}
            </button>
            <button
              aria-label="Layer settings"
              onClick={(e) => {
                e.stopPropagation();
                onToggleSettings?.();
              }}
              className={`p-1 rounded ${isExpandedSettings ? 'bg-[#FAFAFA] text-[#0A0A0C]' : 'text-gray-500'}`}
            >
              <Icons.Settings className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {isExpandedSettings && (
          <div className="bg-white/5 backdrop-blur-xl p-4 border-b border-white/10 space-y-4 text-[11px] animate-in slide-in-from-top-1 duration-200">
            <div className="space-y-1.5">
              <label
                htmlFor={`rename-${layer.id}`}
                className="text-gray-500 uppercase font-black tracking-widest text-micro"
              >
                Layer Name
              </label>
              <input
                id={`rename-${layer.id}`}
                type="text"
                value={layer.name || ''}
                placeholder={getLayerNameFallback(layer)}
                onChange={(e) => onUpdate({ name: e.target.value })}
                className="w-full bg-black/40 border border-white/10 rounded px-2.5 py-1 text-xs text-white focus:border-white/40 focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label
                  htmlFor={`opacity-${layer.id}`}
                  className="text-gray-500 uppercase font-black tracking-widest text-micro"
                >
                  Opacity {Math.round(layer.opacity * 100)}%
                </label>
                <input
                  id={`opacity-${layer.id}`}
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={layer.opacity}
                  onChange={(e) => onUpdate({ opacity: parseFloat(e.target.value) })}
                  className="w-full accent-white h-1 bg-white/10 rounded-full appearance-none cursor-pointer"
                />
              </div>
              <div className="space-y-2">
                <label className="text-gray-500 uppercase font-black tracking-widest text-micro">Masking</label>
                <button
                  onClick={() => onUpdate({ isMasking: !layer.isMasking, clippingMaskType: 'clipping' })}
                  className={`w-full py-1.5 rounded-lg border text-micro font-bold uppercase transition-all ${layer.isMasking ? 'bg-[#FAFAFA] border-white text-[#0A0A0C] shadow-sm' : 'border-white/10 text-gray-400 hover:border-white/20'}`}
                >
                  {layer.isMasking ? 'Masking Active' : 'Use as Mask'}
                </button>
              </div>
            </div>
            <div className="flex justify-between items-center pt-3 border-t border-white/5">
              <span className="text-gray-600 text-micro uppercase font-bold">
                Layer ID: {layer.id.substring(0, 8)}...
              </span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete();
                }}
                className="text-red-400 hover:text-red-300 font-black uppercase tracking-tighter transition-colors"
              >
                Delete
              </button>
            </div>
          </div>
        )}
      </div>
    );
  },
  areLayerPropsEqual
);
LayerItem.displayName = 'LayerItem';

interface RowData {
  layers: Layer[];
  selectedLayerIds: string[];
  selectLayer: (id: string) => void;
  multiSelectLayer: (id: string, append: boolean) => void;
  updateLayer: (id: string, changes: Partial<Layer>) => void;
  deleteLayer: (id: string) => void;
  reorderLayer: (id: string, index: number) => void;
}

export const LayersPanel = () => {
  const {
    artboards,
    activeArtboardId,
    selectedLayerIds,
    selectLayer,
    multiSelectLayer,
    updateLayer,
    deleteLayer,
    clearLayers,
    reorderLayer,
  } = useStore(
    useShallow((state) => ({
      artboards: state.artboards,
      activeArtboardId: state.activeArtboardId,
      selectedLayerIds: state.selectedLayerIds,
      selectLayer: state.selectLayer,
      multiSelectLayer: state.multiSelectLayer,
      updateLayer: state.updateLayer,
      deleteLayer: state.deleteLayer,
      clearLayers: state.clearLayers,
      reorderLayer: state.reorderLayer,
    }))
  );
  const layers = useMemo(() => {
    if (!Array.isArray(artboards)) {
      return EMPTY_LAYERS_LIST;
    }
    const found = artboards.find((a: Artboard) => a.id === activeArtboardId);
    return Array.isArray(found?.layers) ? found.layers : EMPTY_LAYERS_LIST;
  }, [artboards, activeArtboardId]);

  const [activeTab, setActiveTab] = useState<'layers' | 'arrange'>('layers');
  const containerRef = useRef<HTMLDivElement>(null);
  const [listHeight, setListHeight] = useState(0);
  const [scrollTop, setScrollTop] = useState(0);
  const [focusedLayerIndex, setFocusedLayerIndex] = useState<number>(-1);

  // Reversed list mirrors what the UI renders (top = last in array)
  const reversedLayers = useMemo(() => [...layers].reverse(), [layers]);

  const [layerSearch, setLayerSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'text' | 'image' | 'vector' | 'overlap'>('all');
  const [confirmClear, setConfirmClear] = useState(false);
  const [expandedLayerId, setExpandedLayerId] = useState<string | null>(null);

  const { nestingDepthById, childCountById, hiddenByCollapsedGroupIds } = useMemo(() => {
    const byId = new Map<string, Layer>();
    const counts = new Map<string, number>();
    for (const l of layers) {
      byId.set(l.id, l);
      if (l.groupId) {
        counts.set(l.groupId, (counts.get(l.groupId) || 0) + 1);
      }
    }
    const depths = new Map<string, number>();
    const hidden = new Set<string>();
    for (const l of layers) {
      let depth = 0;
      let cur = l.groupId;
      const seen = new Set<string>();
      while (cur && !seen.has(cur)) {
        seen.add(cur);
        depth++;
        const parent = byId.get(cur);
        if (parent && parent.isExpanded === false) {
          hidden.add(l.id);
        }
        cur = parent?.groupId;
      }
      depths.set(l.id, depth);
    }
    return { nestingDepthById: depths, childCountById: counts, hiddenByCollapsedGroupIds: hidden };
  }, [layers]);

  // Compute filtered layers across search, type filter (Text / Image / Vector / Overlap), and collapsed groups
  const filteredLayers = useMemo(() => {
    const q = layerSearch.trim();
    let result = reversedLayers.filter((l) => !hiddenByCollapsedGroupIds.has(l.id));
    if (q) {
      result = result.filter(
        (l) =>
          fuzzyMatch(q, l.name || l.type) ||
          (l.type === 'text' && typeof (l as TextLayer).text === 'string' && fuzzyMatch(q, (l as TextLayer).text))
      );
    }
    if (typeFilter === 'text') {
      return result.filter((l) => l.type === 'text');
    }
    if (typeFilter === 'image') {
      return result.filter((l) => l.type === 'image');
    }
    if (typeFilter === 'vector') {
      return result.filter((l) => l.type !== 'text' && l.type !== 'image' && l.type !== 'adjustment');
    }
    if (typeFilter !== 'overlap' || selectedLayerIds.length === 0) {
      return result;
    }

    // Find the selected layer's bounding box
    const selectedLayer = layers.find((l) => l.id === selectedLayerIds[0]);
    if (!selectedLayer) {
      return result;
    }

    const selLeft = selectedLayer.x;
    const selTop = selectedLayer.y;
    const selRight = selectedLayer.x + (selectedLayer.width || 0);
    const selBottom = selectedLayer.y + (selectedLayer.height || 0);

    return result.filter((l) => {
      if (l.id === selectedLayer.id) {
        return true;
      }
      const lLeft = l.x;
      const lTop = l.y;
      const lRight = l.x + (l.width || 0);
      const lBottom = l.y + (l.height || 0);
      return lLeft < selRight && lRight > selLeft && lTop < selBottom && lBottom > selTop;
    });
  }, [reversedLayers, layerSearch, typeFilter, selectedLayerIds, layers, hiddenByCollapsedGroupIds]);

  const filteredLayersRef = useRef(filteredLayers);
  filteredLayersRef.current = filteredLayers;

  // Read fresh layer order from store at drop time so drag-reorder lands in the exact visual slot
  const handleLayerDrop = useCallback(
    (draggedId: string, targetId: string, position: 'above' | 'below') => {
      const state = useStore.getState();
      const board = state.artboards.find((a: Artboard) => a.id === state.activeArtboardId);
      const liveLayers = board?.layers || [];
      const fromIndex = liveLayers.findIndex((l) => l.id === draggedId);
      const targetIndex = liveLayers.findIndex((l) => l.id === targetId);
      if (fromIndex === -1 || targetIndex === -1 || fromIndex === targetIndex) {
        return;
      }
      // In artboard.layers, higher index = visually higher (top of LayersPanel).
      // Removing fromIndex shifts indices > fromIndex down by 1 before re-insertion.
      let destIndex = position === 'above' ? targetIndex + 1 : targetIndex;
      if (fromIndex < destIndex) {
        destIndex -= 1;
      }
      destIndex = Math.max(0, Math.min(liveLayers.length - 1, destIndex));
      reorderLayer(draggedId, destIndex);
    },
    [reorderLayer]
  );

  const handleLayerKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>, displayIndex: number) => {
      const currentFiltered = filteredLayersRef.current;
      switch (e.key) {
        case 'ArrowDown': {
          e.preventDefault();
          const next = Math.min(displayIndex + 1, currentFiltered.length - 1);
          setFocusedLayerIndex(next);
          if (
            containerRef.current &&
            next * LAYER_ROW_HEIGHT > containerRef.current.scrollTop + (listHeight || 480) - LAYER_ROW_HEIGHT
          ) {
            containerRef.current.scrollTop = Math.max(
              0,
              next * LAYER_ROW_HEIGHT - (listHeight || 480) + LAYER_ROW_HEIGHT
            );
          }
          requestAnimationFrame(() => {
            const el = containerRef.current?.querySelector<HTMLDivElement>(`[data-layer-index="${next}"]`);
            el?.focus();
          });
          break;
        }
        case 'ArrowUp': {
          e.preventDefault();
          const prev = Math.max(displayIndex - 1, 0);
          setFocusedLayerIndex(prev);
          if (containerRef.current && prev * LAYER_ROW_HEIGHT < containerRef.current.scrollTop) {
            containerRef.current.scrollTop = prev * LAYER_ROW_HEIGHT;
          }
          requestAnimationFrame(() => {
            const el = containerRef.current?.querySelector<HTMLDivElement>(`[data-layer-index="${prev}"]`);
            el?.focus();
          });
          break;
        }
        case 'Enter':
        case ' ': {
          e.preventDefault();
          const layer = currentFiltered[displayIndex];
          if (layer) {
            selectLayer(layer.id);
          }
          break;
        }
        case 'Delete':
        case 'Backspace': {
          e.preventDefault();
          const layer = currentFiltered[displayIndex];
          if (layer && !layer.locked) {
            deleteLayer(layer.id);
          }
          break;
        }
        case 'Escape': {
          e.preventDefault();
          setFocusedLayerIndex(-1);
          (e.currentTarget as HTMLDivElement).blur();
          break;
        }
      }
    },
    [selectLayer, deleteLayer, listHeight]
  );

  const shouldVirtualize = filteredLayers.length > VIRTUALIZE_THRESHOLD && expandedLayerId === null;
  const { startIndex, endIndex, topSpacerHeight, bottomSpacerHeight } = useMemo(() => {
    if (!shouldVirtualize) {
      return {
        startIndex: 0,
        endIndex: filteredLayers.length,
        topSpacerHeight: 0,
        bottomSpacerHeight: 0,
      };
    }
    const viewportHeight = listHeight > 0 ? listHeight : 480;
    const start = Math.max(0, Math.floor(scrollTop / LAYER_ROW_HEIGHT) - OVERSCAN_ROWS);
    const visibleCount = Math.ceil(viewportHeight / LAYER_ROW_HEIGHT) + OVERSCAN_ROWS * 2;
    const end = Math.min(filteredLayers.length, start + visibleCount);
    return {
      startIndex: start,
      endIndex: end,
      topSpacerHeight: start * LAYER_ROW_HEIGHT,
      bottomSpacerHeight: Math.max(0, (filteredLayers.length - end) * LAYER_ROW_HEIGHT),
    };
  }, [shouldVirtualize, filteredLayers.length, listHeight, scrollTop]);

  const visibleSlice = useMemo(
    () => filteredLayers.slice(startIndex, endIndex),
    [filteredLayers, startIndex, endIndex]
  );

  useEffect(() => {
    const updateHeight = () => {
      if (containerRef.current) {
        setListHeight(containerRef.current.clientHeight);
      }
    };

    updateHeight();

    const observer = new ResizeObserver(updateHeight);
    if (containerRef.current) {
      observer.observe(containerRef.current);
    }

    return () => observer.disconnect();
  }, []);

  return (
    <div data-testid="layers-panel" className="flex flex-col h-full bg-transparent">
      {/* Tabs */}
      <PanelHeader
        tabs={[
          { id: 'layers', label: 'Layers', count: layers.length },
          { id: 'arrange', label: 'Arrange' },
        ]}
        activeTabId={activeTab}
        onTabChange={(id) => setActiveTab(id)}
        action={
          layers.length > 0 ? (
            confirmClear ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    clearLayers();
                    setConfirmClear(false);
                  }}
                  className="px-2 py-1 text-micro font-semibold bg-red-500/20 text-red-400 hover:bg-red-500/30 rounded-md transition-colors"
                >
                  Clear all
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-1.5 py-1 text-micro text-gray-400 hover:text-white rounded-md transition-colors"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                title="Clear Canvas"
                aria-label="Clear Canvas"
                className="p-1.5 text-gray-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all"
              >
                <Icons.Trash className="w-3.5 h-3.5" />
              </button>
            )
          ) : null
        }
      >
        {layers.length > 0 && activeTab === 'layers' && (
          <button
            onClick={() => useStore.getState().autoRenameLayers?.()}
            title="AI Rename Layers"
            aria-label="AI Rename Layers"
            className="p-1 text-gray-500 hover:text-white hover:bg-white/10 rounded transition-all group relative ml-2"
          >
            <Icons.Wand className="w-4 h-4" />
          </button>
        )}
      </PanelHeader>

      {activeTab === 'layers' && layers.length > 0 && (
        <div className="px-3 pt-2">
          <div className="relative">
            <Icons.Search className="w-3.5 h-3.5 text-gray-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={layerSearch}
              onChange={(e) => setLayerSearch(e.target.value)}
              placeholder="Search layers…"
              aria-label="Search layers"
              data-testid="layer-search-input"
              className="w-full bg-surface-dark-3 border border-gray-700 rounded-lg pl-8 pr-7 py-1.5 text-[11px] text-gray-200 placeholder-gray-500 focus:outline-none focus:border-white/40 focus:ring-2 focus:ring-white/15 transition-all"
            />
            {layerSearch && (
              <button
                onClick={() => setLayerSearch('')}
                aria-label="Clear layer search"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300 text-xs leading-none"
              >
                &times;
              </button>
            )}
          </div>
          {/* Layer Type Filter Pills: All / Text / Image / Vector / Overlap */}
          <div className="flex gap-1 mt-2" data-testid="layer-type-filters">
            {(
              [
                { id: 'all', label: `All (${layers.length})` },
                { id: 'text', label: 'Text' },
                { id: 'image', label: 'Image' },
                { id: 'vector', label: 'Vector' },
                { id: 'overlap', label: 'Overlap' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                data-testid={`layer-filter-${f.id}`}
                onClick={() => setTypeFilter(f.id)}
                className={`flex-1 py-1 px-1 rounded-md text-[10px] font-bold transition-all cursor-pointer truncate ${
                  typeFilter === f.id
                    ? 'bg-[#FAFAFA] text-[#0A0A0C]'
                    : 'bg-surface-dark-3 text-gray-500 hover:text-gray-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div
        ref={containerRef}
        onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
        className="flex-1 py-2 overflow-y-auto no-scrollbar"
        style={{ maxHeight: listHeight || '100%' }}
      >
        {activeTab === 'layers' ? (
          <div className="flex flex-col" role="tree" aria-label="Layers">
            {reversedLayers.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
                <div className="w-14 h-14 rounded-full bg-surface-dark-3 flex items-center justify-center mb-3">
                  <Icons.Layers className="w-7 h-7 text-gray-600" />
                </div>
                <h4 className="text-xs font-bold text-gray-400 mb-1">No Layers Yet</h4>
                <p className="text-micro text-gray-500 max-w-[180px]">Add text, shapes, or images to start creating.</p>
              </div>
            ) : filteredLayers.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 px-4 text-center">
                <Icons.Search className="w-6 h-6 text-gray-600 mb-2" />
                <p className="text-micro text-gray-500">No layers match “{layerSearch}”</p>
              </div>
            ) : (
              <>
                {topSpacerHeight > 0 && (
                  <div style={{ height: topSpacerHeight }} aria-hidden="true" data-testid="layers-virtual-top-spacer" />
                )}
                {visibleSlice.map((layer, localIdx) => {
                  const index = startIndex + localIdx;
                  const nestingDepth = nestingDepthById.get(layer.id) || 0;
                  const childCount = childCountById.get(layer.id) || 0;
                  return (
                    <LayerItem
                      key={layer.id}
                      layer={layer}
                      index={index}
                      isSelected={selectedLayerIds.includes(layer.id)}
                      isGrouped={nestingDepth > 0}
                      nestingDepth={nestingDepth}
                      childCount={childCount}
                      onSelect={() => selectLayer(layer.id)}
                      onSelectMultiple={() => multiSelectLayer(layer.id, true)}
                      onUpdate={(c) => updateLayer(layer.id, c)}
                      onDelete={() => deleteLayer(layer.id)}
                      onDrop={handleLayerDrop}
                      tabIndex={focusedLayerIndex === index || (focusedLayerIndex === -1 && index === 0) ? 0 : -1}
                      onKeyDown={(e) => handleLayerKeyDown(e, index)}
                      isExpandedSettings={expandedLayerId === layer.id}
                      onToggleSettings={() => setExpandedLayerId(expandedLayerId === layer.id ? null : layer.id)}
                    />
                  );
                })}
                {bottomSpacerHeight > 0 && (
                  <div
                    style={{ height: bottomSpacerHeight }}
                    aria-hidden="true"
                    data-testid="layers-virtual-bottom-spacer"
                  />
                )}
              </>
            )}
            {selectedLayerIds.length === 1 && layers.length > 1 && (
              <div className="flex items-center justify-center gap-2 px-4 py-2 mt-auto border-t border-white/[0.03]">
                <button
                  onClick={() => {
                    const idx = layers.findIndex((l) => l.id === selectedLayerIds[0]);
                    if (idx < layers.length - 1) {
                      reorderLayer(selectedLayerIds[0], idx + 1);
                    }
                  }}
                  className="flex items-center gap-1 px-3 py-1.5 text-micro font-bold text-gray-400 hover:text-white bg-surface-dark-3 hover:bg-surface-dark-4 border border-gray-700 rounded-lg transition-all"
                  title="Move layer up"
                >
                  <Icons.ArrowUp className="w-3 h-3" />
                  Up
                </button>
                <button
                  onClick={() => {
                    const idx = layers.findIndex((l) => l.id === selectedLayerIds[0]);
                    if (idx > 0) {
                      reorderLayer(selectedLayerIds[0], idx - 1);
                    }
                  }}
                  className="flex items-center gap-1 px-3 py-1.5 text-micro font-bold text-gray-400 hover:text-white bg-surface-dark-3 hover:bg-surface-dark-4 border border-gray-700 rounded-lg transition-all"
                  title="Move layer down"
                >
                  <Icons.ArrowDown className="w-3 h-3" />
                  Down
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="h-full">
            <ArrangePanel />
          </div>
        )}
      </div>
    </div>
  );
};

export default function LayersPanelWrapped() {
  return (
    <PanelErrorBoundary panelName="Layers">
      <LayersPanel />
    </PanelErrorBoundary>
  );
}
