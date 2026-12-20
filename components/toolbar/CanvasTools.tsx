import React from 'react';
import { useStore } from '../../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { Icons } from '../../constants';
import { NavTab, BrushType } from '../../types';
import { IconButton, Divider } from './ToolbarShared';
import { CANVAS_EFFECT_PRESETS } from './ToolbarConstants';
import { CanvasSizePicker } from '../CanvasSizePicker';
import { ColorPicker } from '../ColorPicker';
import { GenerativeRecolorControl } from './GenerativeRecolorControl';
import { SeamlessPatternControl } from './SeamlessPatternControl';

interface CanvasToolsProps {
  documentColors?: string[];
}

export const MULTI_FORMAT_CAMPAIGN_PACK: Array<{ name: string; width: number; height: number }> = [
  { name: 'WhatsApp Status / Reel (9:16)', width: 1080, height: 1920 },
  { name: 'YouTube Thumbnail (16:9)', width: 1280, height: 720 },
  { name: 'A4 Print Flyer (300 DPI)', width: 2480, height: 3508 },
];

export const CanvasTools = React.memo(({ documentColors }: CanvasToolsProps) => {
  // ⚡ Bolt Optimization: Consolidate multiple useStore hooks into a single useShallow call
  // to reduce subscription overhead and prevent unnecessary re-renders.
  const {
    artboards,
    activeArtboardId,
    canvasBackgroundColor,
    setCanvasBackgroundColor,
    canvasFilters,
    setCanvasFilters,
    canvasSize,
    setCanvasSize,
    isPenMode,
    setPenMode,
    brushType,
    setBrushType,
    setActiveTab,
    isSpatialPinMode,
    setSpatialPinMode,
  } = useStore(
    useShallow((state) => ({
      artboards: state.artboards,
      activeArtboardId: state.activeArtboardId,
      canvasBackgroundColor: state.canvasBackgroundColor,
      setCanvasBackgroundColor: state.setCanvasBackgroundColor,
      canvasFilters: state.canvasFilters,
      setCanvasFilters: state.setCanvasFilters,
      canvasSize: state.canvasSize,
      setCanvasSize: state.setCanvasSize,
      isPenMode: state.isPenMode,
      setPenMode: state.setPenMode,
      brushType: state.brushType,
      setBrushType: state.setBrushType,
      setActiveTab: state.setActiveTab,
      isSpatialPinMode: state.isSpatialPinMode,
      setSpatialPinMode: state.setSpatialPinMode,
    }))
  );

  const [showResizeMenu, setShowResizeMenu] = React.useState(false);
  const resizeMenuRef = React.useRef<HTMLDivElement>(null);

  const RESIZE_FORMATS = [
    { name: 'Instagram Post', width: 1080, height: 1080 },
    { name: 'WhatsApp Status / Reel', width: 1080, height: 1920 },
    { name: 'YouTube Thumbnail', width: 1280, height: 720 },
    { name: 'A4 Print Flyer', width: 2480, height: 3508 },
    { name: 'Roll-up Banner', width: 1700, height: 4000 },
    { name: 'Facebook Post', width: 1200, height: 630 },
    { name: 'Presentation', width: 1920, height: 1080 },
  ];

  React.useEffect(() => {
    if (!showResizeMenu) {
      return;
    }
    const handleClick = (e: MouseEvent) => {
      if (resizeMenuRef.current && !resizeMenuRef.current.contains(e.target as Node)) {
        setShowResizeMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [showResizeMenu]);

  return (
    <div className="flex items-center gap-3 flex-nowrap overflow-x-auto no-scrollbar py-1">
      <IconButton
        onClick={() => {
          setPenMode(false);
          setActiveTab(NavTab.LAYERS);
        }}
        active={!isPenMode}
        title="Select / Move Tool (V) — Pick, move, and edit objects on canvas"
      >
        <Icons.MousePointer className="w-4 h-4" />
      </IconButton>

      <IconButton
        onClick={() => {
          if (!isPenMode || brushType === BrushType.VECTOR_PENCIL) {
            setPenMode(true);
            setBrushType(BrushType.BASIC);
            setActiveTab(NavTab.DRAW);
          } else {
            setPenMode(false);
          }
        }}
        active={isPenMode && brushType !== BrushType.VECTOR_PENCIL}
        title="Brush Tool (B) — Freehand brush painting"
      >
        <Icons.Brush className="w-4 h-4" />
      </IconButton>

      <IconButton
        onClick={() => {
          if (!isPenMode || brushType !== BrushType.VECTOR_PENCIL) {
            setPenMode(true);
            setBrushType(BrushType.VECTOR_PENCIL);
            setActiveTab(NavTab.DRAW);
          } else {
            setPenMode(false);
          }
        }}
        active={isPenMode && brushType === BrushType.VECTOR_PENCIL}
        title="Vector Pen (P) — Draw custom scalable vector paths"
      >
        <Icons.Pen className="w-4 h-4" />
      </IconButton>
      <IconButton
        onClick={() => {
          const next = !isSpatialPinMode;
          setSpatialPinMode(next);
          if (next) {
            setPenMode(false);
          }
        }}
        active={!!isSpatialPinMode}
        title="Spatial Agentic Pin (C) — Drop a pin anywhere to surgically prompt or refine local elements"
      >
        <Icons.Pin className={`w-4 h-4 ${isSpatialPinMode ? 'text-white animate-pulse' : ''}`} />
      </IconButton>
      <Divider />

      <CanvasSizePicker currentSize={canvasSize} onSizeChange={setCanvasSize} />

      {/* Magic Resize Button */}
      <div className="relative" ref={resizeMenuRef}>
        <button
          onClick={() => setShowResizeMenu(!showResizeMenu)}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-bold transition-all ${
            showResizeMenu
              ? 'bg-[#FAFAFA] text-[#0A0A0C] shadow-lg'
              : 'bg-surface-dark-3 border border-white/10 text-zinc-300 hover:border-white/30 hover:text-white'
          }`}
          title="Magic Resize — Adapt canvas/design to other formats"
        >
          <Icons.Maximize className="w-3.5 h-3.5 text-brand-400" />
          <span>Resize</span>
        </button>

        {showResizeMenu && (
          <div className="absolute top-full left-0 mt-2 w-60 bg-surface-dark-3 border border-white/10 rounded-xl shadow-2xl overflow-hidden p-1.5 z-[200]">
            <div className="px-3 py-1.5 text-[9px] font-black uppercase tracking-widest text-gray-500">
              Magic Resize
            </div>
            {RESIZE_FORMATS.map((f) => (
              <button
                key={f.name}
                onClick={() => {
                  useStore.getState().magicResizeAll([f]);
                  setShowResizeMenu(false);
                }}
                className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-gray-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
              >
                <span>{f.name}</span>
                <span className="text-[10px] text-gray-500 font-medium">
                  {f.width}×{f.height}
                </span>
              </button>
            ))}
            <div className="h-px bg-white/5 my-1" />
            <button
              data-testid="magic-resize-campaign-pack-btn"
              onClick={() => {
                const st = useStore.getState();
                st.magicResizeAll(MULTI_FORMAT_CAMPAIGN_PACK);
                st.addToast?.(
                  'Generated Multi-Format Campaign Pack (9:16 Reel + 16:9 YouTube + A4 Print Flyer)',
                  'success'
                );
                setShowResizeMenu(false);
              }}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold text-emerald-300 hover:bg-emerald-500/15 rounded-lg transition-colors text-left"
              title="Convert current poster into 9:16 WhatsApp Status/Reel, 16:9 YouTube Thumbnail, and A4 Print Flyer simultaneously"
            >
              <Icons.Sparkles className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              <span>Multi-Format Pack (9:16 + 16:9 + A4)</span>
            </button>
            <button
              onClick={() => {
                useStore.getState().recomposeCampaignPack?.();
                setShowResizeMenu(false);
              }}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold text-indigo-300 hover:bg-indigo-600/15 rounded-lg transition-colors text-left"
              title="AI-recompose current artboard into 1:1 Feed, 9:16 Story, and 16:9 Banner"
            >
              <Icons.Sparkles className="w-3.5 h-3.5 text-yellow-400 shrink-0" />
              <span>AI Campaign Recompose</span>
            </button>
            <button
              onClick={() => {
                useStore.getState().magicResizeAll(RESIZE_FORMATS);
                setShowResizeMenu(false);
              }}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold text-brand-400 hover:bg-brand-600/10 rounded-lg transition-colors"
            >
              <Icons.Grid className="w-3.5 h-3.5" />
              Resize for all formats
            </button>
          </div>
        )}
      </div>

      <ColorPicker
        value={artboards.find((a) => a.id === activeArtboardId)?.backgroundColor || canvasBackgroundColor}
        onChange={(color) => {
          setCanvasBackgroundColor(color);
        }}
        documentColors={documentColors}
      />
      <IconButton
        onClick={() => useStore.getState().shufflePalette?.()}
        title="1-Click Palette Shuffler — Randomize document colors harmoniously"
        className="ml-1 !bg-brand-500/20 hover:!bg-brand-500/40 text-brand-400"
      >
        <Icons.Shuffle className="w-4 h-4" />
      </IconButton>
      <GenerativeRecolorControl />
      <SeamlessPatternControl />
      <Divider />

      <div className="flex items-center gap-4 px-1">
        {[
          {
            icon: Icons.Sun,
            val: canvasFilters.brightness,
            key: 'brightness',
            max: 200,
            title: 'Brightness (Double-click to reset)',
          },
          {
            icon: Icons.Contrast,
            val: canvasFilters.contrast,
            key: 'contrast',
            max: 200,
            title: 'Contrast (Double-click to reset)',
          },
          {
            icon: Icons.Droplet,
            val: canvasFilters.saturation,
            key: 'saturation',
            max: 200,
            defaultVal: 100,
            title: 'Saturation (Double-click to reset)',
          },
          {
            icon: Icons.Eye,
            val: canvasFilters.blur,
            key: 'blur',
            max: 40,
            defaultVal: 0,
            title: 'Canvas Blur (Double-click to reset)',
          },
        ].map((item: any) => (
          <div key={item.key} className="flex items-center gap-2 group" title={item.title}>
            <item.icon
              className="w-3.5 h-3.5 text-gray-500 group-hover:text-white transition-colors cursor-pointer"
              onDoubleClick={() => setCanvasFilters({ ...canvasFilters, [item.key]: item.defaultVal ?? 100 })}
            />
            <label className="sr-only" htmlFor={`filter-${item.key}`}>
              {item.title}
            </label>
            <input
              id={`filter-${item.key}`}
              key={item.key}
              type="range"
              min="0"
              max={item.max}
              aria-label={item.title}
              value={(canvasFilters as any)[item.key] ?? item.defaultVal ?? 100}
              onChange={(e) => setCanvasFilters({ ...canvasFilters, [item.key]: parseInt(e.target.value, 10) })}
              className="w-16 h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-brand-600 hover:bg-white/20 transition-colors"
            />
          </div>
        ))}
      </div>
      <Divider />

      <div className="flex items-center gap-2">
        {CANVAS_EFFECT_PRESETS.map((preset) => (
          <button
            key={preset.name}
            title={preset.description}
            onClick={() => {
              setCanvasFilters({ ...canvasFilters, ...preset.filters });
            }}
            className="group relative w-10 h-8 rounded-lg overflow-hidden border border-white/10 hover:border-brand-600 transition-all bg-surface-dark-1"
          >
            <div
              className={`absolute inset-0 opacity-40 group-hover:opacity-60 transition-opacity ${
                preset.name === 'Vintage'
                  ? 'bg-amber-900/50'
                  : preset.name === 'Noir'
                    ? 'bg-gray-900'
                    : preset.name === 'Vivid'
                      ? 'bg-gradient-to-tr from-purple-500 to-blue-500'
                      : 'bg-gray-800'
              }`}
            />
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-[7px] font-black uppercase text-white tracking-widest drop-shadow-md">
                {preset.name}
              </span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
});

CanvasTools.displayName = 'CanvasTools';
