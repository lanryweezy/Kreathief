import React, { useState, useEffect } from 'react';
import { v4 as uuidv4 } from '../../utils/uuid';
import { Icons } from '../../constants';
import { BrushType, BrandKit } from '../../types';
import { useStore } from '../../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { PanelErrorBoundary } from './PanelErrorBoundary';
import { PanelHeader } from './PanelHeader';

const EMPTY_DRAW_SELECTED_IDS: string[] = [];
const EMPTY_DRAW_BRAND_KITS: BrandKit[] = [];

interface StudioBrushPreset {
  id: string;
  label: string;
  tag: string;
  brushType: BrushType;
  size: number;
  opacity: number;
  smoothing: number;
  jitter: number;
  color?: string;
  symmetry?: 'none' | 'horizontal' | 'vertical' | 'radial';
  symmetryCount?: number;
}

const STUDIO_BRUSH_PRESETS: StudioBrushPreset[] = [
  {
    id: 'ink',
    label: 'Pro Ink Fineliner',
    tag: 'CLEAN',
    brushType: BrushType.BASIC,
    size: 4,
    opacity: 1,
    smoothing: 85,
    jitter: 0,
  },
  {
    id: 'gold_callig',
    label: 'Gold Calligraphy',
    tag: 'LUXURY',
    brushType: BrushType.CALLIGRAPHY,
    size: 16,
    opacity: 1,
    smoothing: 75,
    jitter: 0,
    color: '#D4AF37',
  },
  {
    id: 'neon_cyber',
    label: 'Cyber Neon Glow',
    tag: 'GLOW',
    brushType: BrushType.NEON,
    size: 12,
    opacity: 1,
    smoothing: 65,
    jitter: 0,
    color: '#00FF88',
  },
  {
    id: 'mandala',
    label: 'Mandala 12-Way',
    tag: 'SYMMETRY',
    brushType: BrushType.BASIC,
    size: 5,
    opacity: 1,
    smoothing: 80,
    jitter: 0,
    symmetry: 'radial',
    symmetryCount: 12,
    color: '#7C3AED',
  },
  {
    id: 'street_spray',
    label: 'Street Splatter',
    tag: 'GRAFFITI',
    brushType: BrushType.SPLATTER,
    size: 28,
    opacity: 0.9,
    smoothing: 30,
    jitter: 35,
    color: '#ED017F',
  },
  {
    id: 'sketch',
    label: 'Studio Pencil',
    tag: 'SKETCH',
    brushType: BrushType.PENCIL,
    size: 3,
    opacity: 0.8,
    smoothing: 90,
    jitter: 5,
  },
];

interface DrawPanelProps {
  brushColor: string;
  setBrushColor: (color: string) => void;
  brushSize: number;
  setBrushSize: (size: number) => void;
  isDrawing: boolean;
  setIsDrawing: (is: boolean) => void;
  brushOpacity: number;
  setBrushOpacity: (opacity: number) => void;
  brushType: BrushType;
  setBrushType: (type: BrushType) => void;
  brushSmoothing?: number;
  setBrushSmoothing?: (smoothing: number) => void;
  brushJitter?: number;
  setBrushJitter?: (jitter: number) => void;
  onFinishDrawing: () => void;
}

interface DynamicBrushPreviewProps {
  type: string;
  brushColor: string;
  brushSize: number;
  brushOpacity: number;
}

// Hoisted and memoized outside DrawPanel so preview SVGs do not unmount/remount on every parent render
const DynamicBrushPreview = React.memo<DynamicBrushPreviewProps>(({ type, brushColor, brushSize, brushOpacity }) => {
  const w = 100;
  const h = 50;
  const sw = Math.max(1, brushSize * 0.4);
  const opacity = brushOpacity;

  const previewStroke: Record<string, React.ReactNode> = {
    [BrushType.BASIC]: (
      <path
        d="M5 25 Q 50 5 95 25"
        stroke={brushColor}
        strokeWidth={sw}
        fill="none"
        strokeLinecap="round"
        opacity={opacity}
      />
    ),
    [BrushType.CALLIGRAPHY]: (
      <path
        d="M5 25 Q 50 5 95 25"
        stroke={brushColor}
        strokeWidth={sw}
        fill="none"
        transform="skewX(-20)"
        strokeLinecap="round"
        opacity={opacity}
      />
    ),
    [BrushType.OIL]: (
      <path
        d="M5 25 Q 50 5 95 25"
        stroke={brushColor}
        strokeWidth={sw * 1.8}
        strokeDasharray="1 1"
        fill="none"
        filter="url(#oilFilter)"
        opacity={opacity}
      />
    ),
    [BrushType.CRAYON]: (
      <path
        d="M5 25 Q 50 5 95 25"
        stroke={brushColor}
        strokeWidth={sw}
        strokeDasharray="0.5 2"
        fill="none"
        opacity={opacity}
      />
    ),
    [BrushType.PENCIL]: (
      <path d="M5 25 Q 50 5 95 25" stroke={brushColor} strokeWidth={1} fill="none" opacity={opacity * 0.7} />
    ),
    [BrushType.WATERCOLOR]: (
      <path
        d="M5 25 Q 50 5 95 25"
        stroke={brushColor}
        strokeWidth={sw * 2.5}
        strokeOpacity={opacity * 0.4}
        fill="none"
        filter="url(#watercolorFilter)"
      />
    ),
    [BrushType.VECTOR_PENCIL]: (
      <path d="M5 25 L 30 15 L 60 30 L 95 25" stroke={brushColor} strokeWidth={2} fill="none" opacity={opacity} />
    ),
    [BrushType.SPLATTER]: (
      <g opacity={opacity}>
        <circle cx="20" cy="20" r={sw * 0.5} fill={brushColor} />
        <circle cx="50" cy="30" r={sw * 0.3} fill={brushColor} />
        <circle cx="80" cy="15" r={sw * 0.4} fill={brushColor} />
        <circle cx="40" cy="10" r={sw * 0.2} fill={brushColor} />
        <circle cx="70" cy="40" r={sw * 0.35} fill={brushColor} />
      </g>
    ),
    [BrushType.TEXTURE]: (
      <path
        d="M5 25 Q 50 5 95 25"
        stroke={brushColor}
        strokeWidth={sw * 1.4}
        strokeLinecap="round"
        strokeOpacity={opacity * 0.75}
        fill="none"
        filter="url(#oilFilter)"
      />
    ),
    [BrushType.NEON]: (
      <path
        d="M5 25 Q 50 5 95 25"
        stroke={brushColor}
        strokeWidth={sw}
        fill="none"
        opacity={opacity}
        filter="url(#previewNeonFilter)"
      />
    ),
    [BrushType.ERASER]: (
      <path
        d="M5 25 Q 50 5 95 25"
        stroke="#f43f5e"
        strokeWidth={Math.max(2, sw)}
        strokeDasharray="4 4"
        strokeLinecap="round"
        fill="none"
        opacity={0.85}
      />
    ),
  };

  return (
    <svg
      data-testid={`brush-preview-${type}`}
      className="absolute top-0 right-0 w-full h-full opacity-60 pointer-events-none"
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
    >
      {previewStroke[type] || previewStroke[BrushType.BASIC]}
    </svg>
  );
});
DynamicBrushPreview.displayName = 'DynamicBrushPreview';

export const DrawPanel: React.FC<DrawPanelProps> = ({
  brushColor,
  setBrushColor,
  brushSize,
  setBrushSize,
  isDrawing,
  setIsDrawing,
  brushOpacity,
  setBrushOpacity,
  brushType,
  setBrushType,
  onFinishDrawing,
}) => {
  const [recentColors, setRecentColors] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('kreathief_draw_recent_colors');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('kreathief_draw_recent_colors', JSON.stringify(recentColors));
    } catch {
      // Ignore storage quota or private-mode errors
    }
  }, [recentColors]);

  const {
    selectedCustomBrushId,
    setSelectedCustomBrushId,
    brushSmoothing,
    setBrushSmoothing,
    brushJitter,
    setBrushJitter,
    autoSelectAfterDraw,
    setAutoSelectAfterDraw,
    symmetryMode,
    setSymmetryMode,
    symmetryCount,
    setSymmetryCount,
    selectedLayerIds,
    isShapeBuilderActive,
    setIsShapeBuilderActive,
    eraserMode,
    setEraserMode,
    brandKits,
    activeBrandKitId,
  } = useStore(
    useShallow((state) => ({
      selectedCustomBrushId: state.selectedCustomBrushId,
      setSelectedCustomBrushId: state.setSelectedCustomBrushId,
      brushSmoothing: state.brushSmoothing,
      setBrushSmoothing: state.setBrushSmoothing,
      brushJitter: state.brushJitter,
      setBrushJitter: state.setBrushJitter,
      autoSelectAfterDraw: state.autoSelectAfterDraw,
      setAutoSelectAfterDraw: state.setAutoSelectAfterDraw,
      symmetryMode: state.symmetryMode,
      setSymmetryMode: state.setSymmetryMode,
      symmetryCount: state.symmetryCount,
      setSymmetryCount: state.setSymmetryCount,
      selectedLayerIds: Array.isArray(state.selectedLayerIds) ? state.selectedLayerIds : EMPTY_DRAW_SELECTED_IDS,
      isShapeBuilderActive: state.isShapeBuilderActive,
      setIsShapeBuilderActive: state.setIsShapeBuilderActive,
      eraserMode: state.eraserMode || 'partial',
      setEraserMode: state.setEraserMode,
      brandKits: Array.isArray(state.brandKits) ? state.brandKits : EMPTY_DRAW_BRAND_KITS,
      activeBrandKitId: state.activeBrandKitId,
    }))
  );

  const activeBrandKit = brandKits.find((k) => k.id === activeBrandKitId);

  const colors = [
    '#09090B',
    '#FFFFFF',
    '#D4AF37',
    '#DC2626',
    '#ED017F',
    '#00FF88',
    '#38BDF8',
    '#7C3AED',
    '#F59E0B',
    '#10B981',
    '#64748B',
    '#1E293B',
  ];

  // Brushes activate directly in one click (dead confirmDialog modal state removed).
  const activateBrushTool = (type: BrushType) => {
    setBrushType(type);
    setSelectedCustomBrushId(null);
    if (!isDrawing) {
      setIsDrawing(true);
    }
  };

  const applyStudioPreset = (preset: StudioBrushPreset) => {
    setBrushType(preset.brushType);
    setBrushSize(preset.size);
    setBrushOpacity(preset.opacity);
    setBrushSmoothing?.(preset.smoothing);
    setBrushJitter?.(preset.jitter);
    if (preset.color) {
      handleColorChange(preset.color);
    }
    setSymmetryMode?.(preset.symmetry || 'none');
    if (preset.symmetryCount) {
      setSymmetryCount?.(preset.symmetryCount);
    }
    setSelectedCustomBrushId(null);
    if (!isDrawing) {
      setIsDrawing(true);
    }
    useStore.getState().addToast?.(`Activated "${preset.label}" studio brush`, 'success');
  };

  const insertVectorShape = (shapeKind: 'rect' | 'circle' | 'star' | 'pill' | 'line' | 'diamond') => {
    const st = useStore.getState();
    const board = st.artboards.find((a) => a.id === st.activeArtboardId) || st.artboards[0];
    const cx = Math.round((board?.width || 1080) / 2);
    const cy = Math.round((board?.height || 1080) / 2);
    const fill = brushColor === '#000000' ? '#7C3AED' : brushColor;
    const base = {
      id: uuidv4(),
      rotation: shapeKind === 'diamond' ? 45 : 0,
      opacity: 1,
      locked: false,
      visible: true,
      color: fill,
      blendMode: 'normal' as const,
    };

    if (shapeKind === 'circle') {
      st.addLayer({
        ...base,
        type: 'circle',
        name: 'Vector Circle',
        x: cx - 120,
        y: cy - 120,
        width: 240,
        height: 240,
        cornerRadius: 120,
      } as any);
    } else if (shapeKind === 'star') {
      st.addLayer({
        ...base,
        type: 'star',
        name: 'Vector Star Badge',
        x: cx - 120,
        y: cy - 120,
        width: 240,
        height: 240,
        cornerRadius: 0,
      } as any);
    } else if (shapeKind === 'pill') {
      st.addLayer({
        ...base,
        type: 'rectangle',
        name: 'CTA Pill Shape',
        x: cx - 170,
        y: cy - 36,
        width: 340,
        height: 72,
        cornerRadius: 36,
      } as any);
    } else if (shapeKind === 'line') {
      st.addLayer({
        ...base,
        type: 'rectangle',
        name: 'Hairline Rule',
        x: cx - 240,
        y: cy - 2,
        width: 480,
        height: 4,
        cornerRadius: 2,
      } as any);
    } else {
      st.addLayer({
        ...base,
        type: 'rectangle',
        name: shapeKind === 'diamond' ? 'Vector Diamond' : 'Vector Card',
        x: cx - 140,
        y: cy - 100,
        width: shapeKind === 'diamond' ? 200 : 280,
        height: 200,
        cornerRadius: shapeKind === 'diamond' ? 8 : 20,
      } as any);
    }
  };

  const handleColorChange = (color: string) => {
    setBrushColor(color);
    if (!recentColors.includes(color)) {
      setRecentColors((prev) => [color, ...prev].slice(0, 8));
    }
  };

  return (
    <div className="flex flex-col h-full bg-surface-dark-2 overflow-hidden">
      <PanelHeader title="Creative Drawing" icon={<Icons.Brush className="w-5 h-5" />} />
      <div className="flex-1 overflow-y-auto p-4 custom-scrollbar pb-10">
        <svg width="0" height="0" className="absolute pointer-events-none">
          <defs>
            <filter id="oilFilter" filterUnits="userSpaceOnUse" x="-20" y="-20" width="140" height="90">
              <feTurbulence type="fractalNoise" baseFrequency="0.1" numOctaves="3" result="noise" />
              <feDisplacementMap in="SourceGraphic" in2="noise" scale="5" />
            </filter>
            <filter id="watercolorFilter" filterUnits="userSpaceOnUse" x="-20" y="-20" width="140" height="90">
              <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="3" result="noise" />
              <feDisplacementMap in="SourceGraphic" in2="noise" scale="4" result="dispersed" />
              <feGaussianBlur in="dispersed" stdDeviation="1" />
            </filter>
            <filter id="previewNeonFilter" filterUnits="userSpaceOnUse" x="-20" y="-20" width="140" height="90">
              <feGaussianBlur stdDeviation="2.5" result="neonBlur" />
              <feMerge>
                <feMergeNode in="neonBlur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
        </svg>

        {/* Drawing Status Card */}
        <div className="mb-6 p-4 bg-surface-dark-4 rounded-lg border border-gray-700 relative shrink-0">
          <div className="flex items-start justify-between gap-2 mb-3">
            <p className="text-[11px] text-gray-400 leading-snug">
              Activating drawing mode locks other layers. Click &quot;Done&quot; to finalize.
            </p>
            <span
              className={`shrink-0 px-2 py-0.5 rounded text-[9px] font-bold tracking-wider ${isDrawing ? 'bg-green-500/20 text-green-400' : 'bg-gray-700 text-gray-300'}`}
            >
              {isDrawing ? 'ACTIVE' : 'INACTIVE'}
            </span>
          </div>
          <div className="flex gap-2">
            {!isDrawing ? (
              <button
                onClick={() => setIsDrawing(true)}
                className="flex-1 bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold py-2.5 rounded-lg transition-colors"
              >
                Start Drawing
              </button>
            ) : (
              <button
                onClick={() => {
                  setIsDrawing(false);
                  onFinishDrawing();
                }}
                className="flex-1 bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold py-2.5 rounded-lg transition-colors"
              >
                Done & Add Layer
              </button>
            )}
          </div>
        </div>

        {/* 1-Click Pro Studio Brush Presets */}
        <div className="mb-5">
          <div className="flex items-center justify-between mb-2">
            <label className="text-[10px] font-black text-gray-300 uppercase tracking-widest">
              Pro Studio Brush Presets
            </label>
            <span className="text-[9px] font-bold text-brand-300 px-1.5 py-0.5 rounded bg-brand-500/15 border border-brand-400/25">
              1-CLICK
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {STUDIO_BRUSH_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyStudioPreset(preset)}
                className="p-2 rounded-xl bg-surface-dark-3 hover:bg-surface-dark-4 border border-white/10 hover:border-brand-500/60 text-left transition-all cursor-pointer group"
              >
                <div className="flex items-center justify-between mb-0.5">
                  <span className="text-[8px] font-black uppercase tracking-wider text-brand-400">{preset.tag}</span>
                  <span className="text-[8px] font-mono text-gray-500">{preset.size}px</span>
                </div>
                <div className="text-[11px] font-bold text-white truncate group-hover:text-brand-200">
                  {preset.label}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Brush Types with Previews */}
        <div className="mb-6">
          <label className="text-xs font-bold text-gray-400 mb-3 block uppercase tracking-wider">
            Creative Brushes
          </label>
          <div className="grid grid-cols-2 gap-2 mb-6">
            {[
              { id: BrushType.BASIC, name: 'Basic' },
              { id: BrushType.CALLIGRAPHY, name: 'Calligraphy' },
              { id: BrushType.OIL, name: 'Oil Brush' },
              { id: BrushType.CRAYON, name: 'Crayon' },
              { id: BrushType.PENCIL, name: 'Pencil' },
              { id: BrushType.WATERCOLOR, name: 'Watercolor' },
              { id: BrushType.SPLATTER, name: 'Splatter' },
              { id: BrushType.TEXTURE, name: 'Texture' },
              { id: BrushType.NEON, name: 'Neon Glow' },
              { id: BrushType.ERASER, name: 'Eraser (E)' },
            ].map((type) => (
              <button
                key={type.id}
                onClick={() => {
                  if (type.id === BrushType.ERASER && brushSize < 10) {
                    setBrushSize(28);
                  }
                  activateBrushTool(type.id);
                }}
                className={`relative min-h-[44px] p-2 rounded-lg border transition-colors overflow-hidden flex flex-col justify-end items-start cursor-pointer ${brushType === type.id && !selectedCustomBrushId ? 'bg-white/[0.12] border-white/35 text-white' : 'bg-surface-dark-4 border-white/[0.08] text-zinc-400 hover:border-white/25 hover:text-zinc-200'}`}
              >
                <DynamicBrushPreview
                  type={type.id}
                  brushColor={brushColor}
                  brushSize={brushSize}
                  brushOpacity={brushOpacity}
                />
                <span className="text-[10px] font-bold relative z-10 flex items-center gap-1">
                  {type.id === BrushType.ERASER && <Icons.Eraser className="w-3 h-3 text-rose-400" />}
                  {type.name}
                </span>
              </button>
            ))}
          </div>

          {brushType === BrushType.ERASER && (
            <div className="mb-5 p-2.5 rounded-xl bg-black/25 border border-white/10 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[9px] font-black uppercase tracking-wider text-zinc-400">Eraser Mode</span>
                <span className="text-[9px] font-mono text-zinc-500">Hotkey: E</span>
              </div>
              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => setEraserMode?.('partial')}
                  className={`py-1.5 rounded-md text-[10px] font-bold transition-colors cursor-pointer ${
                    eraserMode === 'partial'
                      ? 'bg-[#FAFAFA] text-[#0A0A0C]'
                      : 'bg-surface-dark-3 text-zinc-400 hover:text-white'
                  }`}
                >
                  Precision Carve
                </button>
                <button
                  type="button"
                  onClick={() => setEraserMode?.('stroke')}
                  className={`py-1.5 rounded-md text-[10px] font-bold transition-colors cursor-pointer ${
                    eraserMode === 'stroke'
                      ? 'bg-[#FAFAFA] text-[#0A0A0C]'
                      : 'bg-surface-dark-3 text-zinc-400 hover:text-white'
                  }`}
                >
                  Whole Stroke
                </button>
              </div>
            </div>
          )}

          <label className="text-xs font-bold text-gray-400 mb-2.5 block uppercase tracking-wider">
            Vector Pen &amp; Path Studio
          </label>
          <div className="grid grid-cols-2 gap-2 mb-3">
            <button
              type="button"
              onClick={() => {
                // Start a fresh vector path instead of silently re-opening node-edit on the last drawn path
                if (useStore.getState().selectedLayerIds.length > 0) {
                  useStore.getState().setSelectedLayerIds([]);
                }
                activateBrushTool(BrushType.VECTOR_PENCIL);
              }}
              className={`relative min-h-[44px] p-2 rounded-lg border transition-all overflow-hidden flex flex-col justify-end items-start cursor-pointer ${brushType === BrushType.VECTOR_PENCIL && !selectedCustomBrushId ? 'bg-brand-600/20 border-brand-600 text-white ring-1 ring-brand-600' : 'bg-surface-dark-4 border-gray-700 text-gray-400 hover:border-gray-500 hover:bg-[#2a2b2c]'}`}
            >
              <DynamicBrushPreview
                type={BrushType.VECTOR_PENCIL}
                brushColor={brushColor}
                brushSize={brushSize}
                brushOpacity={brushOpacity}
              />
              <div className="flex items-center gap-1.5 relative z-10">
                <Icons.Pen className="w-3 h-3 text-brand-400" />
                <span className="text-[10px] font-bold">Bezier Pen</span>
              </div>
            </button>
            <button
              type="button"
              onClick={() => {
                setIsShapeBuilderActive?.(!isShapeBuilderActive);
                useStore
                  .getState()
                  .addToast?.(
                    !isShapeBuilderActive
                      ? 'Shape Builder active — drag across overlapping shapes'
                      : 'Shape Builder off',
                    'info'
                  );
              }}
              className={`min-h-[44px] p-2 rounded-lg border transition-all flex flex-col justify-end items-start cursor-pointer ${isShapeBuilderActive ? 'bg-brand-600/25 border-brand-500 text-white ring-1 ring-brand-500' : 'bg-surface-dark-4 border-gray-700 text-gray-400 hover:border-gray-500'}`}
            >
              <div className="flex items-center gap-1.5">
                <Icons.Shapes className="w-3 h-3 text-zinc-400" />
                <span className="text-[10px] font-bold">Shape Builder</span>
              </div>
            </button>
          </div>

          {/* 1-Click Parametric Vector Shapes */}
          <div className="grid grid-cols-3 gap-1.5 mb-3">
            {[
              { id: 'rect', label: 'Card' },
              { id: 'circle', label: 'Circle' },
              { id: 'pill', label: 'CTA Pill' },
              { id: 'star', label: 'Star Seal' },
              { id: 'diamond', label: 'Diamond' },
              { id: 'line', label: '1px Rule' },
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => insertVectorShape(s.id as any)}
                className="py-1.5 px-2 rounded-lg bg-surface-dark-3 hover:bg-surface-dark-4 border border-white/10 hover:border-brand-500/50 text-[10px] font-bold text-gray-200 transition-colors cursor-pointer"
              >
                + {s.label}
              </button>
            ))}
          </div>

          {/* Illustrator-Style Boolean Path Operations */}
          <div className="p-2.5 rounded-xl bg-black/25 border border-white/10">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[9px] font-black uppercase tracking-wider text-gray-400">Boolean Path Ops</span>
              <span className="text-[9px] font-mono text-gray-500">
                {selectedLayerIds.length >= 2 ? `${selectedLayerIds.length} selected` : 'Select 2+ shapes'}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1">
              {(['union', 'subtract', 'intersect', 'exclude'] as const).map((op) => (
                <button
                  key={op}
                  type="button"
                  disabled={selectedLayerIds.length < 2}
                  onClick={() => (useStore.getState() as any).handleBooleanOperation?.(op)}
                  className="py-1.5 px-1 rounded-md bg-surface-dark-3 hover:bg-brand-600/30 disabled:opacity-40 border border-white/10 hover:border-brand-400/50 text-[9px] font-bold capitalize text-gray-200 transition-all cursor-pointer disabled:cursor-not-allowed"
                >
                  {op}
                </button>
              ))}
            </div>
          </div>

          {activeBrandKit && activeBrandKit.colors.length > 0 && (
            <div className="mt-3 p-2.5 rounded-xl bg-black/20 border border-white/10">
              <span className="block text-[9px] font-black uppercase tracking-wider text-gray-400 mb-1.5">
                {activeBrandKit.name} Ink Swatches
              </span>
              <div className="flex gap-1.5 flex-wrap">
                {activeBrandKit.colors.map((c, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleColorChange(c)}
                    className={`w-6 h-6 rounded-md border transition-transform hover:scale-110 cursor-pointer ${brushColor.toLowerCase() === c.toLowerCase() ? 'border-white ring-2 ring-brand-500' : 'border-white/20'}`}
                    style={{ backgroundColor: c }}
                    title={c}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-6">
          {/* Symmetry Tool */}
          <div>
            <label className="text-xs font-bold text-gray-400 mb-2 block uppercase tracking-wider flex items-center gap-1.5">
              <Icons.Layout className="w-3 h-3 text-brand-400" /> Symmetry Tool
            </label>
            <div className="flex bg-surface-dark-4 rounded-lg p-1 border border-gray-700 mb-3">
              {[
                { id: 'none', label: 'Off' },
                { id: 'horizontal', label: 'Horiz' },
                { id: 'vertical', label: 'Vert' },
                { id: 'radial', label: 'Radial' },
              ].map((mode) => {
                const isActive = symmetryMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    onClick={() => setSymmetryMode?.(mode.id as any)}
                    className={`flex-1 text-[11px] font-bold py-1.5 rounded-md transition-all ${
                      isActive ? 'bg-brand-600 text-white shadow-sm' : 'text-gray-400 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {mode.label}
                  </button>
                );
              })}
            </div>
            {symmetryMode === 'radial' && (
              <div className="flex items-center gap-3">
                <span className="text-[10px] text-gray-400 w-12">Segments</span>
                <input
                  type="range"
                  min="2"
                  max="32"
                  value={symmetryCount || 8}
                  onChange={(e) => setSymmetryCount?.(parseInt(e.target.value))}
                  className="flex-1 h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-brand-600 hover:bg-white/20 transition-colors"
                />
                <span className="text-[10px] text-gray-400 font-mono w-6 text-right">{symmetryCount || 8}</span>
              </div>
            )}
          </div>

          {/* Colors */}
          <div>
            <label className="text-xs font-bold text-gray-400 mb-2 block uppercase tracking-wider">Color</label>
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-lg border-2 border-gray-600 overflow-hidden relative group cursor-pointer hover:border-white transition-colors">
                <input
                  type="color"
                  value={brushColor}
                  onChange={(e) => handleColorChange(e.target.value)}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
                <div className="w-full h-full" style={{ backgroundColor: brushColor }} />
                <Icons.Plus className="absolute inset-0 m-auto w-4 h-4 text-white opacity-0 group-hover:opacity-100 pointer-events-none drop-shadow-md" />
              </div>
              <div className="flex-1 overflow-x-auto custom-scrollbar pb-1">
                <div className="flex gap-2">
                  {recentColors.map((c, i) => (
                    <button
                      key={`recent-${i}`}
                      onClick={() => setBrushColor(c)}
                      className="w-8 h-8 rounded-full border border-gray-700 shrink-0 hover:scale-110 transition-transform"
                      style={{ backgroundColor: c }}
                      title={c}
                    />
                  ))}
                  {colors.map((c) => (
                    <button
                      key={c}
                      onClick={() => handleColorChange(c)}
                      className={`w-8 h-8 rounded-full border transition-transform hover:scale-110 shrink-0 ${brushColor === c ? 'border-white ring-2 ring-white/20' : 'border-transparent'}`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Sliders */}
          <div className="bg-surface-dark-3 p-3 rounded-lg border border-gray-800 space-y-4">
            <div>
              <div className="flex justify-between mb-1.5">
                <label className="text-[10px] font-bold text-gray-400 uppercase">Brush Size</label>
                <span className="text-[10px] text-gray-500 bg-gray-800 px-1.5 rounded">{brushSize}px</span>
              </div>
              <input
                aria-label="Brush Size"
                type="range"
                min="1"
                max="500"
                value={brushSize}
                onChange={(e) => setBrushSize(parseInt(e.target.value))}
                className="w-full h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-brand-600"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1.5">
                <label className="text-[10px] font-bold text-gray-400 uppercase">Opacity</label>
                <span className="text-[10px] text-gray-500 bg-gray-800 px-1.5 rounded">
                  {Math.round(brushOpacity * 100)}%
                </span>
              </div>
              <input
                aria-label="Opacity"
                type="range"
                min="0.1"
                max="1"
                step="0.01"
                value={brushOpacity}
                onChange={(e) => setBrushOpacity(parseFloat(e.target.value))}
                className="w-full h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-brand-600"
              />
            </div>
          </div>

          {/* Details & Stabilization */}
          <div className="bg-surface-dark-3 p-3 rounded-lg border border-gray-800 space-y-4">
            <label className="text-[10px] font-bold text-gray-400 uppercase block border-b border-gray-700 pb-2">
              Stroke Settings
            </label>

            <div>
              <div className="flex justify-between mb-1.5">
                <div className="flex items-center gap-1">
                  <Icons.Activity className="w-3 h-3 text-zinc-400" />
                  <label className="text-[10px] font-bold text-gray-400">Stabilizer</label>
                </div>
                <span className="text-[10px] text-gray-500">{brushSmoothing}%</span>
              </div>
              <input
                aria-label="Stabilizer"
                type="range"
                min="0"
                max="100"
                value={brushSmoothing}
                onChange={(e) => setBrushSmoothing(parseInt(e.target.value))}
                className="w-full h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-blue-500"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1.5">
                <div className="flex items-center gap-1">
                  <Icons.Zap className="w-3 h-3 text-zinc-400" />
                  <label className="text-[10px] font-bold text-gray-400">Jitter</label>
                </div>
                <span className="text-[10px] text-gray-500">{brushJitter}%</span>
              </div>
              <input
                aria-label="Jitter"
                type="range"
                min="0"
                max="100"
                value={brushJitter}
                onChange={(e) => setBrushJitter(parseInt(e.target.value))}
                className="w-full h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-orange-500"
              />
            </div>

            <div className="pt-2 border-t border-gray-800">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-bold text-gray-400">Auto Select Tool on Finish</label>
                <input
                  type="checkbox"
                  checked={autoSelectAfterDraw}
                  onChange={(e) => setAutoSelectAfterDraw(e.target.checked)}
                  className="w-3 h-3 accent-brand-600 bg-gray-800 rounded border-gray-700 focus:ring-brand-600"
                />
              </div>
              <span className="text-[9px] text-gray-500 leading-none block mt-1">
                Switches back to Move/Select tool after clicking Done
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
export default function DrawPanelWrapped(props: React.ComponentProps<typeof DrawPanel>) {
  return (
    <PanelErrorBoundary panelName="Draw">
      <DrawPanel {...props} />
    </PanelErrorBoundary>
  );
}
