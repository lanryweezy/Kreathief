import React from 'react';
import { Icons } from '../../constants';
import { MockupPlacement, getMockupById } from '../../services/enhancedMockupsLibrary';
import { CornerPoints, getDefaultCornerPoints } from '../../services/perspectiveTransform';
import type { PrintFinish } from '../../workers/mockup.worker';

const PRINT_FINISH_OPTIONS: Array<{ id: PrintFinish; label: string; desc: string }> = [
  { id: 'auto', label: 'Auto', desc: 'Match surface' },
  { id: 'dtg', label: 'DTG Cotton', desc: 'Matte weave' },
  { id: 'screen_print', label: 'Screen Print', desc: 'Vibrant ink' },
  { id: 'puff_print', label: '3D Puff Ink', desc: 'Raised streetwear' },
  { id: 'vintage_cracked', label: 'Vintage Wash', desc: 'Cracked ink' },
  { id: 'embroidery', label: 'Embroidery', desc: '3D stitch' },
  { id: 'gold_foil', label: 'Gold Foil', desc: 'Metallic' },
  { id: 'silver_foil', label: 'Silver Foil', desc: 'Chrome' },
  { id: 'deboss', label: 'Deboss', desc: 'Pressed' },
  { id: 'glossy', label: 'Glossy', desc: 'Ceramic/Glass' },
];

const POD_COLOR_SWATCHES: Array<{ name: string; hex: string }> = [
  { name: 'Original', hex: '' },
  { name: 'Off-White', hex: '#f4f1ea' },
  { name: 'Sand', hex: '#d8cbb8' },
  { name: 'Heather', hex: '#9ca3af' },
  { name: 'Charcoal', hex: '#2b2d30' },
  { name: 'Jet Black', hex: '#141416' },
  { name: 'Navy', hex: '#1e293b' },
  { name: 'Forest', hex: '#1f4037' },
  { name: 'Terracotta', hex: '#a44a3f' },
  { name: 'Cobalt', hex: '#2563eb' },
];

const PLACEMENT_ZONES: Array<{ label: string; top: number; left: number; width: number }> = [
  { label: 'Center Hero', top: 26, left: 28, width: 44 },
  { label: 'Left Chest', top: 24, left: 54, width: 16 },
  { label: 'Oversized', top: 20, left: 20, width: 60 },
  { label: 'Pocket', top: 34, left: 53, width: 14 },
  { label: 'Full Bleed', top: 8, left: 8, width: 84 },
];

export interface MockupControlsProps {
  variant: 'default' | 'full';
  activeTab: 'placement' | 'effects' | 'presets';
  setActiveTab: (tab: 'placement' | 'effects' | 'presets') => void;
  placement: MockupPlacement;
  updatePlacement: (key: keyof MockupPlacement, val: any) => void;
  setPlacement: React.Dispatch<React.SetStateAction<MockupPlacement>>;
  shadowIntensity: number;
  setShadowIntensity: (v: number) => void;
  reflectionIntensity: number;
  setReflectionIntensity: (v: number) => void;
  lightingBrightness: number;
  setLightingBrightness: (v: number) => void;
  lightingContrast: number;
  setLightingContrast: (v: number) => void;
  substrateColor?: string;
  setSubstrateColor?: (v: string) => void;
  printFinish?: PrintFinish;
  setPrintFinish?: (v: PrintFinish) => void;
  displacementIntensity?: number;
  setDisplacementIntensity?: (v: number) => void;
  useCylindricalWrap?: boolean;
  setUseCylindricalWrap?: (v: boolean) => void;
  useCornerPinning: boolean;
  setUseCornerPinning: (v: boolean) => void;
  setCornerPoints: (cp: CornerPoints | null) => void;
  curve: number;
  setCurve: (v: number) => void;
  perspectivePreset: 'flat' | 'angled' | 'curved';
  setPerspectivePreset: (p: 'flat' | 'angled' | 'curved') => void;
  previewContainerSize: { width: number; height: number };
  activeMockupId: string;
  handleDownload: () => void;
  handleProRender: () => void;
  isProGenerating: boolean;
  handleAddToCanvas: () => void;
  handleSocialPack?: () => void;
  isGeneratingPack?: boolean;
  aiScenePrompt?: string;
  setAiScenePrompt?: (v: string) => void;
  isGeneratingAIScene?: boolean;
  onGenerateAIScene?: (promptOverride?: string) => void;
  hasAISceneOverride?: boolean;
  onResetAIScene?: () => void;
}

export const MockupControls: React.FC<MockupControlsProps> = ({
  variant,
  activeTab,
  setActiveTab,
  placement,
  updatePlacement,
  setPlacement,
  shadowIntensity,
  setShadowIntensity,
  reflectionIntensity,
  setReflectionIntensity,
  lightingBrightness,
  setLightingBrightness,
  lightingContrast,
  setLightingContrast,
  useCornerPinning,
  setUseCornerPinning,
  setCornerPoints,
  curve,
  setCurve,
  perspectivePreset,
  setPerspectivePreset,
  previewContainerSize,
  activeMockupId,
  handleDownload,
  handleProRender,
  isProGenerating,
  handleAddToCanvas,
  substrateColor = '',
  setSubstrateColor,
  printFinish = 'auto',
  setPrintFinish,
  displacementIntensity = 10,
  setDisplacementIntensity,
  useCylindricalWrap = false,
  setUseCylindricalWrap,
  handleSocialPack,
  isGeneratingPack,
  aiScenePrompt = '',
  setAiScenePrompt,
  isGeneratingAIScene = false,
  onGenerateAIScene,
  hasAISceneOverride = false,
  onResetAIScene,
}) => {
  if (variant === 'full') {
    return (
      <div className="w-[320px] flex flex-col border-l border-gray-800 bg-surface-dark-2 shrink-0 overflow-y-auto custom-scrollbar">
        <div className="p-4 border-b border-gray-800 flex justify-between items-center">
          <h3 className="text-[10px] font-black uppercase tracking-widest text-brand-600">Settings</h3>
          <div className="flex gap-2">
            <button
              onClick={handleDownload}
              className="p-1.5 hover:bg-white/5 rounded-md text-gray-400 hover:text-white transition-all"
              title="Download Mockup"
            >
              <Icons.Download className="w-4 h-4" />
            </button>
            <button
              onClick={handleAddToCanvas}
              className="p-1.5 bg-brand-600/20 hover:bg-brand-600/30 rounded-md text-brand-600 transition-all"
              title="Add to Canvas"
            >
              <Icons.Plus className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 space-y-8">
          {/* 1-Click Smart Placement Zones */}
          <div className="space-y-2.5">
            <span className="text-[10px] font-black uppercase tracking-widest text-gray-400 block">
              Smart Placement Zones
            </span>
            <div className="flex flex-wrap gap-1.5">
              {PLACEMENT_ZONES.map((z) => (
                <button
                  key={z.label}
                  onClick={() =>
                    setPlacement((prev) => ({ ...prev, top: z.top, left: z.left, width: z.width, rotate: 0 }))
                  }
                  className="px-2.5 py-1 bg-surface-dark-3 hover:bg-brand-600/20 border border-white/10 hover:border-brand-500 rounded-md text-[10px] font-bold text-gray-300 hover:text-white transition-colors"
                >
                  {z.label}
                </button>
              ))}
            </div>
          </div>

          {/* Physical Print Finish Selector */}
          {setPrintFinish && (
            <div className="space-y-2.5 pt-4 border-t border-gray-800">
              <span className="text-[10px] font-black uppercase tracking-widest text-gray-400 block">
                Print & Material Finish
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {PRINT_FINISH_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => setPrintFinish(opt.id)}
                    className={`px-2.5 py-2 rounded-lg border text-left transition-colors ${
                      printFinish === opt.id
                        ? 'bg-brand-600/20 border-brand-500 text-white'
                        : 'bg-surface-dark-3 border-white/10 text-gray-300 hover:border-white/25'
                    }`}
                  >
                    <div className="text-[10px] font-bold leading-tight">{opt.label}</div>
                    <div className="text-[9px] text-gray-400 leading-tight mt-0.5">{opt.desc}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Surface Physics: Displacement + Cylindrical 3D Wrap */}
          {(setDisplacementIntensity || setUseCylindricalWrap) && (
            <div className="space-y-3 pt-4 border-t border-gray-800">
              <span className="text-[10px] font-black uppercase tracking-widest text-gray-400 block">
                Surface Physics
              </span>
              {setDisplacementIntensity && (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-[10px] font-bold text-gray-400 uppercase">
                    <span>Fabric Fold Warp</span>
                    <span className="text-white font-mono">{displacementIntensity}</span>
                  </div>
                  <input
                    aria-label="Fabric Fold Warp"
                    type="range"
                    min="0"
                    max="24"
                    step="1"
                    value={displacementIntensity}
                    onChange={(e) => setDisplacementIntensity(Number(e.target.value))}
                    className="w-full h-1 bg-surface-dark-3 rounded-full appearance-none cursor-pointer accent-brand-500"
                  />
                </div>
              )}
              {setUseCylindricalWrap && (
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[10px] font-bold text-gray-300 uppercase tracking-wider">
                    Cylindrical 3D Wrap
                  </span>
                  <button
                    onClick={() => setUseCylindricalWrap(!useCylindricalWrap)}
                    className={`px-3 py-1 rounded-md text-[10px] font-black transition-colors ${
                      useCylindricalWrap ? 'bg-brand-600 text-white' : 'bg-white/5 text-gray-400 hover:text-white'
                    }`}
                  >
                    {useCylindricalWrap ? 'ON' : 'OFF'}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* POD Garment / Product Color Recoloring */}
          {setSubstrateColor && (
            <div className="space-y-2.5 pt-4 border-t border-gray-800">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-widest text-gray-400">Product Color</span>
                {substrateColor && (
                  <button
                    onClick={() => setSubstrateColor('')}
                    className="text-[10px] text-brand-400 hover:underline font-bold"
                  >
                    Reset
                  </button>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {POD_COLOR_SWATCHES.map((swatch) => (
                  <button
                    key={swatch.name}
                    onClick={() => setSubstrateColor(swatch.hex)}
                    title={swatch.name}
                    aria-label={`Product color: ${swatch.name}`}
                    className={`w-6 h-6 rounded-full border-2 transition-transform hover:scale-110 ${
                      substrateColor === swatch.hex ? 'border-brand-400 scale-110' : 'border-white/20'
                    }`}
                    style={{
                      background:
                        swatch.hex || 'conic-gradient(from 0deg, #ef4444, #eab308, #22c55e, #3b82f6, #a855f7, #ef4444)',
                    }}
                  />
                ))}
                <label
                  className="w-6 h-6 rounded-full border border-dashed border-white/40 flex items-center justify-center cursor-pointer hover:border-white text-[10px] text-gray-300"
                  title="Custom color"
                >
                  +
                  <input
                    type="color"
                    aria-label="Custom product color"
                    value={substrateColor || '#1f4037'}
                    onChange={(e) => setSubstrateColor(e.target.value)}
                    className="sr-only"
                  />
                </label>
              </div>
            </div>
          )}

          <div className="p-4 bg-gradient-to-br from-brand-600/10 to-transparent border border-brand-600/20 rounded-xl space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-widest text-white">
                Corner Pinning (4-Point Perspective)
              </span>
              <button
                onClick={() => {
                  setUseCornerPinning(!useCornerPinning);
                  if (!useCornerPinning) {
                    const defaultCorners = getDefaultCornerPoints(
                      previewContainerSize.width,
                      previewContainerSize.height,
                      placement
                    );
                    setCornerPoints(defaultCorners);
                  }
                }}
                className={`px-3 py-1 rounded-md text-[9px] font-black transition-all ${
                  useCornerPinning ? 'bg-brand-600 text-white shadow-lg' : 'bg-white/5 text-gray-500'
                }`}
              >
                {useCornerPinning ? 'ON' : 'OFF'}
              </button>
            </div>

            {useCornerPinning && (
              <div className="space-y-4">
                <div className="flex gap-1.5">
                  {(['flat', 'angled', 'curved'] as const).map((preset) => (
                    <button
                      key={preset}
                      onClick={() => {
                        setPerspectivePreset(preset);
                        if (preset === 'flat') {
                          setCurve(0);
                          updatePlacement('skewX', 0);
                          updatePlacement('skewY', 0);
                        } else if (preset === 'angled') {
                          updatePlacement('skewX', 10);
                          updatePlacement('skewY', 5);
                        } else if (preset === 'curved') {
                          setCurve(15);
                        }
                      }}
                      className={`flex-1 py-1.5 rounded-md text-[8px] font-black uppercase transition-all ${
                        perspectivePreset === preset
                          ? 'bg-white/10 text-white border border-white/20'
                          : 'text-gray-500 hover:text-gray-300'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between text-[9px] font-bold text-gray-500 uppercase">
                    <span>Curve Intensity</span>
                    <span className="text-brand-600">{curve}&deg;</span>
                  </div>
                  <input
                    aria-label="Curve Intensity"
                    type="range"
                    min="-30"
                    max="30"
                    value={curve}
                    onChange={(e) => setCurve(Number(e.target.value))}
                    className="w-full h-1.5 bg-surface-dark-3 rounded-full appearance-none cursor-pointer accent-brand-600"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="space-y-6">
            <div className="space-y-3">
              <div className="flex justify-between items-center mb-1">
                <span className="text-[10px] font-black uppercase tracking-widest text-gray-500">Position (X / Y)</span>
                <span className="text-[10px] font-mono text-brand-600">
                  {Math.round(placement.left)}%, {Math.round(placement.top)}%
                </span>
              </div>
              <div className="space-y-3">
                <input
                  aria-label="Position X"
                  type="range"
                  min="0"
                  max="100"
                  value={placement.left}
                  onChange={(e) => updatePlacement('left', Number(e.target.value))}
                  className="w-full h-1 bg-surface-dark-3 rounded-full appearance-none cursor-pointer accent-white"
                />
                <input
                  aria-label="Position Y"
                  type="range"
                  min="0"
                  max="100"
                  value={placement.top}
                  onChange={(e) => updatePlacement('top', Number(e.target.value))}
                  className="w-full h-1 bg-surface-dark-3 rounded-full appearance-none cursor-pointer accent-white"
                />
              </div>
            </div>

            <div className="space-y-3">
              <span className="text-[10px] font-black uppercase tracking-widest text-gray-500 block">
                Scale / Rotate
              </span>
              <div className="space-y-4">
                <input
                  aria-label="Scale"
                  type="range"
                  min="10"
                  max="150"
                  value={placement.width}
                  onChange={(e) => updatePlacement('width', Number(e.target.value))}
                  className="w-full h-1 bg-surface-dark-3 rounded-full appearance-none cursor-pointer accent-white"
                />
                <input
                  aria-label="Rotate"
                  type="range"
                  min="-180"
                  max="180"
                  value={placement.rotate}
                  onChange={(e) => updatePlacement('rotate', Number(e.target.value))}
                  className="w-full h-1 bg-surface-dark-3 rounded-full appearance-none cursor-pointer accent-white"
                />
              </div>
            </div>

            {!useCornerPinning && (
              <div className="space-y-3">
                <span className="text-[10px] font-black uppercase tracking-widest text-gray-500 block">
                  Perspective (Skew X / Y)
                </span>
                <div className="space-y-4">
                  <input
                    aria-label="Perspective Skew X"
                    type="range"
                    min="-45"
                    max="45"
                    value={placement.skewX || 0}
                    onChange={(e) => updatePlacement('skewX', Number(e.target.value))}
                    className="w-full h-1 bg-surface-dark-3 rounded-full appearance-none cursor-pointer accent-accent"
                  />
                  <input
                    aria-label="Perspective Skew Y"
                    type="range"
                    min="-45"
                    max="45"
                    value={placement.skewY || 0}
                    onChange={(e) => updatePlacement('skewY', Number(e.target.value))}
                    className="w-full h-1 bg-surface-dark-3 rounded-full appearance-none cursor-pointer accent-accent"
                  />
                </div>
              </div>
            )}

            <div className="pt-4 border-t border-gray-800 space-y-4 mb-4">
              <span className="text-[10px] font-black uppercase tracking-widest text-gray-500 block">
                3D Lighting & Shadows
              </span>

              <div className="space-y-2">
                <div className="flex justify-between text-[9px] font-bold text-gray-500 uppercase">
                  <span>Shadow Intensity</span>
                  <span className="text-white">{shadowIntensity}x</span>
                </div>
                <input
                  aria-label="Shadow Intensity"
                  type="range"
                  min="0"
                  max="2"
                  step="0.1"
                  value={shadowIntensity}
                  onChange={(e) => setShadowIntensity(Number(e.target.value))}
                  className="w-full h-1 bg-surface-dark-3 rounded-full appearance-none cursor-pointer accent-brand-600"
                />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-[9px] font-bold text-gray-500 uppercase">
                  <span
                    className="cursor-pointer hover:text-white transition-colors"
                    title="Double-click to reset to 0.5"
                    onDoubleClick={() => setReflectionIntensity(0.5)}
                  >
                    Reflection Gloss
                  </span>
                  <span className="text-white">{Math.round(reflectionIntensity * 100)}%</span>
                </div>
                <input
                  aria-label="Reflection Gloss"
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={reflectionIntensity}
                  onChange={(e) => setReflectionIntensity(Number(e.target.value))}
                  className="w-full h-1 bg-surface-dark-3 rounded-full appearance-none cursor-pointer accent-brand-600"
                />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-[9px] font-bold text-gray-500 uppercase">
                  <span
                    className="cursor-pointer hover:text-white transition-colors"
                    title="Double-click to reset to 100%"
                    onDoubleClick={() => setLightingBrightness(100)}
                  >
                    Brightness
                  </span>
                  <span className="text-white">{lightingBrightness}%</span>
                </div>
                <input
                  aria-label="Brightness"
                  type="range"
                  min="50"
                  max="150"
                  step="1"
                  value={lightingBrightness}
                  onChange={(e) => setLightingBrightness(Number(e.target.value))}
                  className="w-full h-1 bg-surface-dark-3 rounded-full appearance-none cursor-pointer accent-brand-600"
                />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-[9px] font-bold text-gray-500 uppercase">
                  <span
                    className="cursor-pointer hover:text-white transition-colors"
                    title="Double-click to reset to 100%"
                    onDoubleClick={() => setLightingContrast(100)}
                  >
                    Contrast
                  </span>
                  <span className="text-white">{lightingContrast}%</span>
                </div>
                <input
                  aria-label="Contrast"
                  type="range"
                  min="50"
                  max="150"
                  step="1"
                  value={lightingContrast}
                  onChange={(e) => setLightingContrast(Number(e.target.value))}
                  className="w-full h-1 bg-surface-dark-3 rounded-full appearance-none cursor-pointer accent-brand-600"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-gray-800 space-y-3 mb-4">
              <span className="text-[10px] font-black uppercase tracking-widest text-gray-500 block">Blend Mode</span>
              <select
                value={placement.blendMode}
                onChange={(e) => updatePlacement('blendMode', e.target.value)}
                className="w-full bg-surface-dark-3 border border-gray-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-brand-600 appearance-none"
              >
                <option value="source-over">Normal</option>
                <option value="multiply">Multiply (Realistic)</option>
                <option value="screen">Screen (Light)</option>
                <option value="overlay">Overlay</option>
                <option value="soft-light">Soft Light</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <button
              onClick={handleProRender}
              disabled={isProGenerating}
              className={`w-full py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 ${
                isProGenerating
                  ? 'bg-white/5 text-gray-600'
                  : 'bg-gradient-to-r from-brand-600 to-accent text-white shadow-lg shadow-purple-500/10'
              }`}
            >
              {isProGenerating ? (
                'Rendering 2400px Master...'
              ) : (
                <>
                  <Icons.Zap className="w-3.5 h-3.5 text-yellow-300" /> Render 2400px Studio Master
                </>
              )}
            </button>

            {handleSocialPack && (
              <button
                type="button"
                onClick={handleSocialPack}
                disabled={isGeneratingPack}
                className="w-full py-2.5 bg-surface-dark-3 hover:bg-brand-600/15 border border-white/10 hover:border-brand-500/50 rounded-xl text-[10px] font-black uppercase tracking-widest text-gray-200 hover:text-white transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Icons.Layers className="w-3.5 h-3.5 text-brand-400" />
                {isGeneratingPack ? 'Building 3-Slide Lookbook...' : '3-Slide Lookbook Pack (Hero + Macro + Campaign)'}
              </button>
            )}
          </div>

          {/* Tier 3: Hybrid AI Scene Director (Logo-Safe Outpainting & Relighting) */}
          {onGenerateAIScene && setAiScenePrompt && (
            <div className="pt-4 border-t border-gray-800 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-widest text-cyan-300 flex items-center gap-1.5">
                  <Icons.Magic className="w-3.5 h-3.5" /> AI Scene Director
                </span>
                {hasAISceneOverride && onResetAIScene && (
                  <button
                    onClick={onResetAIScene}
                    className="text-[10px] text-gray-400 hover:text-white font-bold underline"
                  >
                    Reset
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1">
                {[
                  {
                    label: 'Lagos Golden Hour',
                    p: 'minimalist architectural concrete studio in Lagos at golden hour, warm directional sunlight',
                  },
                  { label: 'Marble Counter', p: 'luxury travertine marble counter with soft morning sunbeams' },
                  {
                    label: 'Tokyo Rain',
                    p: 'moody streetwear editorial in Tokyo rain at night, wet asphalt reflections',
                  },
                  {
                    label: 'Warm Studio',
                    p: 'clean Scandinavian cyclorama studio with warm diffused softbox lighting',
                  },
                ].map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => {
                      setAiScenePrompt(chip.p);
                      onGenerateAIScene(chip.p);
                    }}
                    disabled={isGeneratingAIScene}
                    className="px-2 py-1 bg-surface-dark-3 hover:bg-cyan-500/15 border border-white/10 hover:border-cyan-400/50 rounded text-[9px] font-bold text-gray-300 hover:text-white transition-colors disabled:opacity-50"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={aiScenePrompt}
                  onChange={(e) => setAiScenePrompt(e.target.value)}
                  placeholder="Describe custom scene (logo-safe)..."
                  aria-label="AI Scene Prompt"
                  className="flex-1 bg-surface-dark-3 border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] text-white placeholder:text-gray-500 focus:border-cyan-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => onGenerateAIScene()}
                  disabled={isGeneratingAIScene || !aiScenePrompt.trim()}
                  className="px-3 py-1.5 bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-200 rounded-lg text-[10px] font-black uppercase tracking-wider disabled:opacity-40"
                >
                  {isGeneratingAIScene ? '...' : 'Go'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-surface-dark-2">
      <div className="flex border-b border-gray-800 bg-surface-dark-2" role="tablist">
        {(['placement', 'effects', 'presets'] as const).map((tab) => (
          <button
            key={tab}
            role="tab"
            aria-selected={activeTab === tab}
            onClick={() => setActiveTab(tab)}
            className={`flex-1 py-2.5 text-[10px] font-black uppercase tracking-widest transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-[-2px] ${
              activeTab === tab
                ? 'text-brand-600 border-b-2 border-brand-600 bg-brand-600/5'
                : 'text-gray-500 hover:text-gray-300'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      <div className="p-4 space-y-4">
        {activeTab === 'placement' && (
          <div className="space-y-6 animate-in fade-in duration-300">
            {/* 1-Click Smart Placement Zones */}
            <div className="space-y-2">
              <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider block">
                Smart Placement Zones
              </span>
              <div className="flex flex-wrap gap-1.5">
                {PLACEMENT_ZONES.map((z) => (
                  <button
                    key={z.label}
                    onClick={() =>
                      setPlacement((prev) => ({ ...prev, top: z.top, left: z.left, width: z.width, rotate: 0 }))
                    }
                    className="px-2 py-1 bg-surface-dark-3 hover:bg-brand-600/20 border border-white/10 hover:border-brand-500 rounded text-[10px] font-bold text-gray-300 hover:text-white transition-colors"
                  >
                    {z.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex justify-between items-center text-[10px]">
                <span className="text-gray-400 font-bold uppercase tracking-wider">Position (X / Y)</span>
                <span className="text-gray-500 font-mono">
                  {Math.round(placement.left)}%, {Math.round(placement.top)}%
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  aria-label="Position X"
                  type="range"
                  min="0"
                  max="100"
                  value={placement.left}
                  onChange={(e) => updatePlacement('left', Number(e.target.value))}
                  className="h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-brand-600"
                />
                <input
                  aria-label="Position Y"
                  type="range"
                  min="0"
                  max="100"
                  value={placement.top}
                  onChange={(e) => updatePlacement('top', Number(e.target.value))}
                  className="h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-brand-600"
                />
              </div>
            </div>

            <div className="space-y-3">
              <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider block">Scale / Rotate</span>
              <div className="grid grid-cols-2 gap-2">
                <input
                  aria-label="Scale"
                  type="range"
                  min="10"
                  max="150"
                  value={placement.width}
                  onChange={(e) => updatePlacement('width', Number(e.target.value))}
                  className="h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-brand-600"
                />
                <input
                  aria-label="Rotate"
                  type="range"
                  min="-180"
                  max="180"
                  value={placement.rotate}
                  onChange={(e) => updatePlacement('rotate', Number(e.target.value))}
                  className="h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-brand-600"
                />
              </div>
            </div>

            <div className="p-3 bg-gradient-to-r from-purple-900/20 to-blue-900/20 border border-purple-500/30 rounded-lg">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[9px] font-bold text-purple-300 uppercase tracking-wider">
                  4-Point Perspective
                </span>
                <button
                  onClick={() => {
                    setUseCornerPinning(!useCornerPinning);
                    if (!useCornerPinning) {
                      const defaultCorners = getDefaultCornerPoints(
                        previewContainerSize.width - 32,
                        previewContainerSize.height - 32,
                        placement
                      );
                      setCornerPoints(defaultCorners);
                    }
                  }}
                  className={`px-3 py-1 rounded text-[9px] font-bold border transition-all ${
                    useCornerPinning
                      ? 'bg-purple-600 border-purple-500 text-white'
                      : 'bg-gray-700 border-gray-600 text-gray-300'
                  }`}
                >
                  {useCornerPinning ? 'ON' : 'OFF'}
                </button>
              </div>
              {useCornerPinning && (
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-[8px] text-gray-500 uppercase">Cylindrical Curve</span>
                    <span className="text-[8px] text-white">{curve}&deg;</span>
                  </div>
                  <input
                    aria-label="Curve Intensity"
                    type="range"
                    min="-30"
                    max="30"
                    value={curve}
                    onChange={(e) => setCurve(Number(e.target.value))}
                    className="w-full h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-purple-500"
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'effects' && (
          <div className="space-y-6 animate-in fade-in duration-300">
            {/* Print & Material Finish */}
            {setPrintFinish && (
              <div className="space-y-2">
                <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider block">
                  Print & Material Finish
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {PRINT_FINISH_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => setPrintFinish(opt.id)}
                      className={`px-2 py-1.5 rounded-lg border text-left transition-colors ${
                        printFinish === opt.id
                          ? 'bg-brand-600/20 border-brand-500 text-white'
                          : 'bg-black/40 border-white/10 text-gray-300 hover:border-white/25'
                      }`}
                    >
                      <div className="text-[10px] font-bold leading-tight">{opt.label}</div>
                      <div className="text-[9px] text-gray-400 leading-tight mt-0.5">{opt.desc}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Surface Physics */}
            {(setDisplacementIntensity || setUseCylindricalWrap) && (
              <div className="space-y-3 pt-3 border-t border-gray-800">
                <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider block">
                  Surface Physics
                </span>
                {setDisplacementIntensity && (
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-[10px] text-gray-400 font-bold">
                      <span>Fabric Fold Warp</span>
                      <span className="text-white font-mono">{displacementIntensity}</span>
                    </div>
                    <input
                      aria-label="Fabric Fold Warp"
                      type="range"
                      min="0"
                      max="24"
                      step="1"
                      value={displacementIntensity}
                      onChange={(e) => setDisplacementIntensity(Number(e.target.value))}
                      className="w-full h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-brand-500"
                    />
                  </div>
                )}
                {setUseCylindricalWrap && (
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-gray-300 uppercase tracking-wider">
                      Cylindrical 3D Wrap
                    </span>
                    <button
                      onClick={() => setUseCylindricalWrap(!useCylindricalWrap)}
                      className={`px-3 py-1 rounded text-[10px] font-black transition-colors ${
                        useCylindricalWrap ? 'bg-brand-600 text-white' : 'bg-white/5 text-gray-400 hover:text-white'
                      }`}
                    >
                      {useCylindricalWrap ? 'ON' : 'OFF'}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Product Color Swatches */}
            {setSubstrateColor && (
              <div className="space-y-2 pt-3 border-t border-gray-800">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Product Color</span>
                  {substrateColor && (
                    <button
                      onClick={() => setSubstrateColor('')}
                      className="text-[10px] text-brand-400 hover:underline font-bold"
                    >
                      Reset
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {POD_COLOR_SWATCHES.map((swatch) => (
                    <button
                      key={swatch.name}
                      onClick={() => setSubstrateColor(swatch.hex)}
                      title={swatch.name}
                      aria-label={`Product color: ${swatch.name}`}
                      className={`w-5 h-5 rounded-full border-2 transition-transform hover:scale-110 ${
                        substrateColor === swatch.hex ? 'border-brand-400 scale-110' : 'border-white/20'
                      }`}
                      style={{
                        background:
                          swatch.hex ||
                          'conic-gradient(from 0deg, #ef4444, #eab308, #22c55e, #3b82f6, #a855f7, #ef4444)',
                      }}
                    />
                  ))}
                  <label
                    className="w-5 h-5 rounded-full border border-dashed border-white/40 flex items-center justify-center cursor-pointer hover:border-white text-[10px] text-gray-300"
                    title="Custom color"
                  >
                    +
                    <input
                      type="color"
                      aria-label="Custom product color"
                      value={substrateColor || '#1f4037'}
                      onChange={(e) => setSubstrateColor(e.target.value)}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>
            )}

            <div className="space-y-3 pt-3 border-t border-gray-800">
              <label className="text-[10px] text-gray-400 font-bold uppercase tracking-wider block">Blend Mode</label>
              <div className="grid grid-cols-1 gap-2">
                {['source-over', 'multiply', 'screen', 'overlay', 'soft-light'].map((mode) => (
                  <button
                    key={mode}
                    onClick={() => updatePlacement('blendMode', mode)}
                    className={`px-3 py-2 text-[10px] font-bold rounded-lg border transition-all text-left flex justify-between items-center ${
                      placement.blendMode === mode
                        ? 'bg-brand-600/20 border-brand-600 text-white'
                        : 'bg-black border-gray-800 text-gray-500 hover:border-gray-600'
                    }`}
                  >
                    <span className="capitalize">{mode.replace('-', ' ')}</span>
                    {placement.blendMode === mode && <Icons.Check className="w-3 h-3 text-brand-600" />}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex justify-between items-center text-[10px]">
                <span className="text-gray-400 font-bold uppercase tracking-wider">Design Opacity</span>
                <span className="text-white font-mono">{Math.round((placement.opacity || 0.9) * 100)}%</span>
              </div>
              <input
                aria-label="Design Opacity"
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={placement.opacity || 0.9}
                onChange={(e) => updatePlacement('opacity', Number(e.target.value))}
                className="w-full h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-white"
              />
            </div>
          </div>
        )}

        {activeTab === 'presets' && (
          <div className="space-y-4 animate-in fade-in duration-300">
            <div className="p-3 bg-blue-900/10 border border-blue-500/20 rounded-lg space-y-3">
              <h4 className="text-[10px] font-black text-blue-300 uppercase tracking-widest">Smart Alignment</h4>
              <div className="grid grid-cols-1 gap-2">
                <button
                  onClick={() => {
                    const current = getMockupById(activeMockupId);
                    if (current) {
                      setPlacement(current.defaultPlacement);
                    }
                  }}
                  className="w-full py-2 bg-blue-500/20 hover:bg-blue-500/30 text-blue-300 border border-blue-500/30 rounded-lg text-[10px] font-black uppercase flex items-center justify-center gap-2 transition-all"
                >
                  <Icons.Magic className="w-3 h-3" />
                  Reset to Mockup Default
                </button>
                <button
                  onClick={() => {
                    const current = getMockupById(activeMockupId);
                    if (current) {
                      const isApparel = current.category === 'Apparel';
                      updatePlacement('blendMode', isApparel ? 'multiply' : 'source-over');
                      updatePlacement('opacity', isApparel ? 0.85 : 1);
                    }
                  }}
                  className="w-full py-2 bg-blue-500/20 hover:bg-blue-500/30 text-blue-300 border border-blue-500/30 rounded-lg text-[10px] font-black uppercase flex items-center justify-center gap-2 transition-all"
                >
                  <Icons.Zap className="w-3 h-3" />
                  Apply Smart Realistic Blend
                </button>
              </div>
            </div>

            <div className="p-3 bg-gray-800/20 border border-gray-700 rounded-lg space-y-3">
              <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Transform Reset</h4>
              <button
                onClick={() => setPlacement({ ...placement, skewX: 0, skewY: 0, rotate: 0 })}
                className="w-full py-2 bg-gray-700/50 hover:bg-gray-700 text-gray-300 border border-gray-600 rounded-lg text-[10px] font-black uppercase flex items-center justify-center gap-2 transition-all"
              >
                <Icons.RefreshCw className="w-3 h-3" />
                Clear Rotation & Skew
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="p-3 bg-surface-dark-2 border-t border-gray-800 flex flex-col gap-2">
        {onGenerateAIScene && setAiScenePrompt && (
          <div className="pb-2 mb-1 border-b border-gray-800 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-wider text-cyan-300">
                AI Scene (Logo-Safe)
              </span>
              {hasAISceneOverride && onResetAIScene && (
                <button onClick={onResetAIScene} className="text-[10px] text-gray-400 hover:text-white underline">
                  Reset
                </button>
              )}
            </div>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={aiScenePrompt}
                onChange={(e) => setAiScenePrompt(e.target.value)}
                placeholder="e.g. Lagos golden hour studio..."
                aria-label="AI Scene Prompt"
                className="flex-1 bg-surface-dark-3 border border-white/10 rounded px-2 py-1 text-[11px] text-white placeholder:text-gray-500 focus:border-cyan-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => onGenerateAIScene()}
                disabled={isGeneratingAIScene || !aiScenePrompt.trim()}
                className="px-2.5 py-1 bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-200 rounded text-[10px] font-black uppercase disabled:opacity-40"
              >
                {isGeneratingAIScene ? '...' : 'Go'}
              </button>
            </div>
          </div>
        )}
        <button
          onClick={handleDownload}
          className="w-full bg-gray-700 hover:bg-gray-600 text-white py-2 rounded text-xs font-bold transition-colors flex items-center justify-center gap-2"
        >
          <Icons.Download className="w-4 h-4" />
          Download HD (2400px)
        </button>
        <button
          onClick={handleProRender}
          disabled={isProGenerating}
          className={`w-full py-2 rounded text-xs font-bold transition-all flex items-center justify-center gap-2 ${
            isProGenerating
              ? 'bg-gray-800 text-gray-500 cursor-not-allowed'
              : 'bg-gradient-to-r from-brand-600 to-accent hover:from-brand-700 hover:to-accent-dark text-white shadow-lg'
          }`}
        >
          {isProGenerating ? (
            <>
              <div className="animate-spin w-3 h-3 border-2 border-white border-t-transparent rounded-full"></div>
              Rendering...
            </>
          ) : (
            <>
              <Icons.Zap className="w-4 h-4 text-yellow-300" />
              Pro Render (Dynamic)
            </>
          )}
        </button>
      </div>
    </div>
  );
};
