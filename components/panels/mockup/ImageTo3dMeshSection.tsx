import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { ImageLayer } from '../../../types';
import { Icons } from '../../../constants';
import { formatCreditCost } from '../../../config/creditCosts';
import { useStore } from '../../../store/useStore';
import {
  clamp3dStudioTilt,
  render3dTiltedSnapshotDataUrl,
  STUDIO_3D_ANGLE_PRESETS,
} from '../../../utils/mockupArtworkHelper';
import {
  Fal3dMeshError,
  MESH_3D_MODELS,
  create3dMeshJobController,
  generate3dMeshFromImage,
  getMesh3dModelSpec,
  type Generated3dMeshResult,
  type Mesh3dJobProgress,
  type Mesh3dModelId,
  type TrellisTextureSize,
} from '../../../services/fal3dMeshService';
const GlbMeshViewer = React.lazy(() =>
  import('../../mockup/GlbMeshViewer').then((m) => ({ default: m.GlbMeshViewer }))
);

interface ImageTo3dMeshSectionProps {
  currentMockupPreview?: string | null;
  productName?: string;
  onAdd3dSnapshotToCanvas: (pngDataUrl: string, customName?: string) => void;
  onBackTo2d?: () => void;
}

export const ImageTo3dMeshSection: React.FC<ImageTo3dMeshSectionProps> = ({
  currentMockupPreview,
  productName = 'Studio Mockup',
  onAdd3dSnapshotToCanvas,
  onBackTo2d,
}) => {
  const artboards = useStore((s) => s.artboards);
  const activeArtboardId = useStore((s) => s.activeArtboardId);
  const addToast = useStore((s) => s.addToast);

  const [tilt, setTilt] = useState<{ rotateX: number; rotateY: number }>({ rotateX: 6, rotateY: -16 });
  const [isAutoSpinning, setIsAutoSpinning] = useState<boolean>(false);
  const [isExporting3dShot, setIsExporting3dShot] = useState<boolean>(false);
  const [isExporting3AngleZip, setIsExporting3AngleZip] = useState<boolean>(false);
  const [showAiGlbSection, setShowAiGlbSection] = useState<boolean>(false);

  const [model, setModel] = useState<Mesh3dModelId>('fal-ai/trellis');
  const [textureSize, setTextureSize] = useState<TrellisTextureSize>(1024);
  const [sourceImageUrl, setSourceImageUrl] = useState<string>('');
  const [sourceLabel, setSourceLabel] = useState<string>('');

  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [progress, setProgress] = useState<Mesh3dJobProgress | null>(null);
  const [result, setResult] = useState<Generated3dMeshResult | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!isAutoSpinning) {
      return;
    }
    let rafId = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const elapsed = (now - t0) / 1000;
      setTilt({
        rotateX: Math.round(Math.cos(elapsed * 1.1) * 7 * 10) / 10,
        rotateY: Math.round(Math.sin(elapsed * 1.35) * 22 * 10) / 10,
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isAutoSpinning]);

  const activeArtboard = useMemo(
    () => artboards.find((a) => a.id === activeArtboardId) || artboards[0],
    [artboards, activeArtboardId]
  );

  const canvasCutoutLayers = useMemo<ImageLayer[]>(() => {
    const layers = activeArtboard?.layers || [];
    return layers.filter(
      (l): l is ImageLayer =>
        l.type === 'image' &&
        l.visible !== false &&
        Boolean(l.src) &&
        !l.videoSrc &&
        l.aiProvenance?.role !== 'background'
    );
  }, [activeArtboard?.layers]);

  const modelSpec = getMesh3dModelSpec(model);

  const handleUploadProductPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) {
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = typeof ev.target?.result === 'string' ? ev.target.result : '';
      if (dataUrl) {
        setSourceImageUrl(dataUrl);
        setSourceLabel(file.name.replace(/\.[^.]+$/, ''));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCancel = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsRunning(false);
    setProgress(null);
  };

  const handleConvertTo3d = async () => {
    if (isRunning) {
      return;
    }
    const targetSrc = sourceImageUrl.trim() || currentMockupPreview || '';
    if (!targetSrc) {
      addToast?.('Upload a product photo, pick a canvas cutout, or use the active mockup first.', 'info');
      return;
    }

    setIsRunning(true);
    const controller = create3dMeshJobController();
    abortRef.current = controller;

    try {
      const meshRes = await generate3dMeshFromImage({
        model,
        imageUrl: targetSrc,
        textureSize,
        texturedMesh: true,
        signal: controller.signal,
        onProgress: (p) => setProgress(p),
      });
      setResult(meshRes);
      addToast?.(`3D .glb mesh ready via ${modelSpec.shortLabel}! Drag to orbit or download .glb.`, 'success');
    } catch (err: unknown) {
      if (err instanceof Fal3dMeshError) {
        if (err.code === 'CANCELLED') {
          addToast?.('3D mesh conversion cancelled.', 'info');
        } else {
          addToast?.(err.message, 'error');
        }
      } else {
        addToast?.(err instanceof Error ? err.message : '3D mesh conversion failed.', 'error');
      }
    } finally {
      abortRef.current = null;
      setIsRunning(false);
    }
  };

  const effectiveSource = sourceImageUrl.trim() || currentMockupPreview || '';

  const handle3dSnapshot = async (mode: 'canvas' | 'download' | 'copy') => {
    if (!effectiveSource || isExporting3dShot) {
      return;
    }
    setIsExporting3dShot(true);
    try {
      const dataUrl = await render3dTiltedSnapshotDataUrl(effectiveSource, tilt.rotateX, tilt.rotateY, 1400);
      if (mode === 'canvas') {
        onAdd3dSnapshotToCanvas(dataUrl, `${sourceLabel || productName} (3D Angle)`);
        addToast?.('Added 3D studio angle snapshot to canvas (0 credits).', 'success');
      } else if (mode === 'copy') {
        const blob = await fetch(dataUrl).then((r) => r.blob());
        if (navigator.clipboard?.write) {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
          addToast?.('Copied 1400px 3D angle PNG to clipboard!', 'success');
        } else {
          throw new Error('Clipboard unavailable');
        }
      } else {
        const slug = (sourceLabel || productName)
          .split('—')[0]
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '');
        const link = document.createElement('a');
        link.href = dataUrl;
        link.download = `${slug || 'mockup'}-3d-angle.png`;
        link.click();
        addToast?.('Downloaded 1400px 3D angle PNG (0 credits).', 'success');
      }
    } catch {
      addToast?.(
        mode === 'copy' ? 'Could not copy to clipboard — use 3D PNG download.' : 'Could not render 3D snapshot.',
        'error'
      );
    } finally {
      setIsExporting3dShot(false);
    }
  };

  const handleExport3AngleZip = async () => {
    if (!effectiveSource || isExporting3AngleZip) {
      return;
    }
    setIsExporting3AngleZip(true);
    try {
      addToast?.('Rendering 3-Angle 3D Studio Pack ZIP (0 credits)...', 'info');
      const [{ default: JSZip }] = await Promise.all([import('jszip')]);
      const zip = new JSZip();
      const slug =
        (sourceLabel || productName)
          .split('—')[0]
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') || 'mockup';

      const packAngles = STUDIO_3D_ANGLE_PRESETS.slice(0, 3); // Hero Left, Front, Hero Right
      for (let i = 0; i < packAngles.length; i++) {
        const angle = packAngles[i];
        const dataUrl = await render3dTiltedSnapshotDataUrl(effectiveSource, angle.rotateX, angle.rotateY, 1400);
        const blob = await fetch(dataUrl).then((r) => r.blob());
        zip.file(`${String(i + 1).padStart(2, '0')}-${slug}-${angle.id}.png`, blob);
      }

      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const dlUrl = URL.createObjectURL(zipBlob);
      const link = document.createElement('a');
      link.href = dlUrl;
      link.download = `${slug}-3-angle-3d-pack.zip`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(dlUrl), 5000);
      addToast?.('Downloaded 3-Angle 3D Studio ZIP (Hero Left, Front, Hero Right)!', 'success');
    } catch {
      addToast?.('Could not build 3-Angle 3D ZIP.', 'error');
    } finally {
      setIsExporting3AngleZip(false);
    }
  };

  const glarePos = Math.max(0, Math.min(100, Math.round(50 - tilt.rotateY * 1.8)));

  return (
    <div
      data-testid="image-to-3d-mesh-section"
      className="space-y-3 p-4 bg-surface-dark-3/75 rounded-2xl border border-white/[0.08] backdrop-blur-xl"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Icons.Layers className="w-3.5 h-3.5 text-emerald-300" />
          <span className="text-xs font-semibold text-zinc-100">Interactive 3D Studio</span>
          <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/30 text-[9px] font-mono text-emerald-300">
            0 credits
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {effectiveSource && (
            <button
              type="button"
              data-testid="mockup-3d-copy-btn"
              disabled={isExporting3dShot || isExporting3AngleZip}
              onClick={() => handle3dSnapshot('copy')}
              className="px-2 py-0.5 rounded-lg bg-white/[0.06] hover:bg-white/15 border border-white/10 text-[10px] font-medium text-zinc-200 hover:text-white flex items-center gap-1 disabled:opacity-40 transition-colors"
              title="Copy tilted 3D PNG directly to clipboard (0 credits)"
            >
              <Icons.Copy className="w-3 h-3" />
              <span>Copy 3D</span>
            </button>
          )}
          {onBackTo2d && (
            <button
              type="button"
              data-testid="mockup-3d-back-2d-btn"
              onClick={onBackTo2d}
              className="px-2 py-0.5 rounded-lg bg-white/[0.06] hover:bg-white/15 border border-white/10 text-[10px] font-medium text-zinc-200 hover:text-white transition-colors"
            >
              Back to 2D
            </button>
          )}
        </div>
      </div>

      {/* Live $0-Credit Interactive 3D Perspective Tilt & Dynamic Light Stage */}
      {effectiveSource && (
        <div className="space-y-2.5">
          <div
            data-testid="mockup-3d-tilt-stage"
            className="relative w-full h-[300px] sm:h-[340px] rounded-xl bg-gradient-to-b from-black/55 via-[#0e1018] to-black/75 border border-white/[0.08] flex items-center justify-center overflow-hidden select-none cursor-grab active:cursor-grabbing"
            style={{ perspective: '1100px' }}
            onPointerDown={(e) => {
              setIsAutoSpinning(false);
              const startX = e.clientX;
              const startY = e.clientY;
              const startTilt = { ...tilt };
              e.currentTarget.setPointerCapture(e.pointerId);

              const onMove = (mv: PointerEvent) => {
                const next = clamp3dStudioTilt(
                  startTilt.rotateX - (mv.clientY - startY) * 0.22,
                  startTilt.rotateY + (mv.clientX - startX) * 0.24
                );
                setTilt(next);
              };
              const onUp = () => {
                document.removeEventListener('pointermove', onMove);
                document.removeEventListener('pointerup', onUp);
              };
              document.addEventListener('pointermove', onMove);
              document.addEventListener('pointerup', onUp);
            }}
          >
            <div
              className="relative max-w-[74%] max-h-[82%] rounded-xl overflow-hidden transition-transform duration-75 ease-out"
              style={{
                transform: `rotateX(${tilt.rotateX}deg) rotateY(${tilt.rotateY}deg)`,
                transformStyle: 'preserve-3d',
                boxShadow: `${Math.round(-tilt.rotateY * 1.4)}px ${Math.round(22 + Math.max(0, tilt.rotateX) * 1.1)}px 44px rgba(0,0,0,0.65)`,
              }}
            >
              <img
                src={effectiveSource}
                draggable={false}
                alt={sourceLabel || productName}
                className="block max-w-full max-h-[265px] object-contain rounded-xl border border-white/15"
              />
              {/* Real-time dynamic specular light sweep */}
              <div
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none"
                style={{
                  background: `linear-gradient(120deg, transparent ${Math.max(0, glarePos - 28)}%, rgba(255,255,255,0.16) ${glarePos}%, transparent ${Math.min(100, glarePos + 28)}%)`,
                }}
              />
            </div>
            <div className="absolute bottom-2.5 left-3 px-2 py-0.5 rounded-full bg-black/70 border border-white/10 text-[9px] font-mono text-zinc-300 pointer-events-none">
              Drag to orbit · X {Math.round(tilt.rotateX)}&deg; · Y {Math.round(tilt.rotateY)}&deg;
            </div>
          </div>

          {/* 1-Click Studio Angle Presets + Auto-Spin */}
          <div className="flex flex-wrap items-center gap-1" data-testid="mockup-3d-angle-presets">
            {STUDIO_3D_ANGLE_PRESETS.map((preset) => {
              const isActive =
                !isAutoSpinning &&
                Math.abs(tilt.rotateX - preset.rotateX) < 1 &&
                Math.abs(tilt.rotateY - preset.rotateY) < 1;
              return (
                <button
                  key={preset.id}
                  type="button"
                  data-testid={`mockup-3d-angle-${preset.id}`}
                  onClick={() => {
                    setIsAutoSpinning(false);
                    setTilt({ rotateX: preset.rotateX, rotateY: preset.rotateY });
                  }}
                  className={`flex-1 py-1 px-2 rounded-lg border text-[10px] font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-white text-zinc-950 border-white font-semibold'
                      : 'bg-white/[0.04] border-white/10 text-zinc-300 hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
            <button
              type="button"
              data-testid="mockup-3d-autospin-btn"
              aria-pressed={isAutoSpinning}
              onClick={() => setIsAutoSpinning((v) => !v)}
              className={`py-1 px-2.5 rounded-lg border text-[10px] font-semibold transition-colors whitespace-nowrap ${
                isAutoSpinning
                  ? 'bg-emerald-400 text-zinc-950 border-emerald-400'
                  : 'bg-emerald-500/10 border-emerald-400/30 text-emerald-200 hover:bg-emerald-500/20'
              }`}
            >
              {isAutoSpinning ? 'Stop Spin' : 'Auto-Spin'}
            </button>
          </div>

          {/* 1-Click 3D Snapshot Exports */}
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              data-testid="mockup-3d-snapshot-canvas-btn"
              disabled={isExporting3dShot || isExporting3AngleZip}
              onClick={() => handle3dSnapshot('canvas')}
              className="py-1.5 px-2 rounded-xl bg-white/[0.08] hover:bg-white/15 border border-white/15 text-[10px] font-semibold text-white flex items-center justify-center gap-1 disabled:opacity-40 transition-colors whitespace-nowrap"
            >
              <Icons.Plus className="w-3 h-3 shrink-0" />
              <span>Add Angle</span>
            </button>
            <button
              type="button"
              data-testid="mockup-3d-snapshot-download-btn"
              disabled={isExporting3dShot || isExporting3AngleZip}
              onClick={() => handle3dSnapshot('download')}
              className="py-1.5 px-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-[10px] font-semibold flex items-center justify-center gap-1 disabled:opacity-40 transition-colors whitespace-nowrap"
            >
              <Icons.Download className="w-3 h-3 shrink-0" />
              <span>{isExporting3dShot ? 'Saving...' : '3D PNG'}</span>
            </button>
            <button
              type="button"
              data-testid="mockup-3d-pack-zip-btn"
              disabled={isExporting3dShot || isExporting3AngleZip}
              onClick={handleExport3AngleZip}
              className="py-1.5 px-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-emerald-200 text-[10px] font-semibold flex items-center justify-center gap-1 disabled:opacity-40 transition-colors whitespace-nowrap"
              title="Download Hero Left, Front, and Hero Right 1400px PNGs in one ZIP (0 credits)"
            >
              <Icons.Layers className="w-3 h-3 shrink-0" />
              <span>{isExporting3AngleZip ? 'Zipping...' : '3-Angle ZIP'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Collapsible Full 360 AI .GLB Reconstruction Drawer */}
      <div className="pt-2 border-t border-white/[0.08]">
        <button
          type="button"
          data-testid="mockup-3d-ai-glb-toggle"
          aria-expanded={showAiGlbSection}
          onClick={() => setShowAiGlbSection((v) => !v)}
          className="w-full flex items-center justify-between gap-2 py-1 text-left text-[11px] font-semibold text-zinc-200 hover:text-white transition-colors"
        >
          <span className="flex items-center gap-1.5">
            <Icons.Sparkles className="w-3.5 h-3.5 text-zinc-400" />
            <span>Full 360&deg; .GLB AI Mesh (Trellis / Hunyuan3D)</span>
          </span>
          <div className="flex items-center gap-1.5">
            <span
              data-testid="mesh-3d-credit-badge"
              className="px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/[0.08] text-[9px] font-mono text-zinc-400"
            >
              {formatCreditCost(modelSpec.credits)}
            </span>
            <Icons.ChevronDown
              className={`w-3.5 h-3.5 text-zinc-400 transition-transform ${showAiGlbSection ? 'rotate-180' : ''}`}
            />
          </div>
        </button>

        {showAiGlbSection && (
          <div className="space-y-3 pt-2.5">
            <p className="text-[10px] text-zinc-400 leading-relaxed">
              Reconstruct a downloadable 360&deg; textured <code>.glb</code> 3D mesh from this mockup or any uploaded
              photo.
            </p>

            {/* Source Product Picker */}
            <div className="space-y-2 p-2.5 rounded-lg bg-black/30 border border-white/[0.08]">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[10px] font-medium text-zinc-300">Product Photo / Cutout</span>
                <div className="flex items-center gap-1">
                  {currentMockupPreview && (
                    <button
                      type="button"
                      data-testid="use-current-mockup-for-3d-btn"
                      onClick={() => {
                        setSourceImageUrl(currentMockupPreview);
                        setSourceLabel('Current Studio Mockup');
                      }}
                      className="px-2 py-0.5 rounded bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 text-[9px] font-medium cursor-pointer"
                    >
                      Use Mockup
                    </button>
                  )}
                  <label className="px-2 py-0.5 rounded bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-zinc-200 text-[9px] font-medium cursor-pointer transition-colors">
                    <span>{sourceImageUrl ? 'Replace' : 'Upload Photo'}</span>
                    <input
                      type="file"
                      data-testid="mesh-3d-upload-input"
                      accept="image/*"
                      className="hidden"
                      onChange={handleUploadProductPhoto}
                    />
                  </label>
                </div>
              </div>

              {effectiveSource && (
                <div className="flex items-center gap-2 p-1.5 rounded bg-white/[0.04] border border-white/[0.08]">
                  <img
                    src={effectiveSource}
                    alt={sourceLabel || '2D product source'}
                    className="w-10 h-10 rounded object-contain bg-black/50 border border-white/[0.12] shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] font-medium text-zinc-100 truncate">
                      {sourceLabel || 'Current Mockup Preview'}
                    </div>
                    <div className="text-[9px] text-emerald-400 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      Ready for .glb reconstruction
                    </div>
                  </div>
                  {sourceImageUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setSourceImageUrl('');
                        setSourceLabel('');
                      }}
                      className="p-1 rounded hover:bg-white/10 text-zinc-400 hover:text-white cursor-pointer"
                      title="Clear uploaded photo"
                    >
                      <Icons.X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              )}

              {canvasCutoutLayers.length > 0 && (
                <div className="space-y-1">
                  <span className="text-[9px] text-zinc-500 block">Or pick a cutout from canvas:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {canvasCutoutLayers.slice(0, 6).map((layer) => (
                      <button
                        key={layer.id}
                        type="button"
                        data-testid={`mesh-pick-layer-${layer.id}`}
                        onClick={() => {
                          setSourceImageUrl(layer.src);
                          setSourceLabel(layer.name || 'Canvas Cutout');
                        }}
                        className={`flex items-center gap-1 pr-2 pl-1 py-0.5 rounded-lg border text-[9px] font-medium cursor-pointer max-w-[130px] ${
                          sourceImageUrl === layer.src
                            ? 'bg-white/[0.12] border-white/30 text-white'
                            : 'bg-white/[0.03] border-white/[0.08] text-zinc-300 hover:border-white/25'
                        }`}
                      >
                        <img src={layer.src} alt="" className="w-5 h-5 rounded object-contain bg-black/40 shrink-0" />
                        <span className="truncate">{layer.name || 'Cutout'}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Model & Texture Quality Controls */}
            <div className="grid grid-cols-2 gap-1.5">
              <div className="space-y-0.5">
                <label htmlFor="mesh-3d-engine-select" className="text-[9px] text-zinc-400 font-medium block">
                  3D Reconstruction Engine
                </label>
                <select
                  id="mesh-3d-engine-select"
                  data-testid="mesh-3d-engine-select"
                  value={model}
                  onChange={(e) => setModel(e.target.value as Mesh3dModelId)}
                  className="w-full rounded-lg bg-black/40 border border-white/[0.1] focus:border-white/30 focus:outline-none px-2 py-1.5 text-[10px] text-zinc-100 cursor-pointer"
                >
                  {MESH_3D_MODELS.map((m) => (
                    <option key={m.id} value={m.id} className="bg-[#111113] text-white">
                      {m.shortLabel} ({formatCreditCost(m.credits)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-0.5">
                <label htmlFor="mesh-3d-tex-select" className="text-[9px] text-zinc-400 font-medium block">
                  PBR Texture Detail
                </label>
                <select
                  id="mesh-3d-tex-select"
                  disabled={!modelSpec.supportsTextureSize}
                  value={textureSize}
                  onChange={(e) => setTextureSize(Number(e.target.value) as TrellisTextureSize)}
                  className="w-full rounded-lg bg-black/40 border border-white/[0.1] focus:border-white/30 focus:outline-none px-2 py-1.5 text-[10px] text-zinc-100 cursor-pointer disabled:opacity-45"
                >
                  <option value={512} className="bg-[#111113] text-white">
                    512px Fast
                  </option>
                  <option value={1024} className="bg-[#111113] text-white">
                    1024px Studio
                  </option>
                  <option value={2048} className="bg-[#111113] text-white">
                    2048px Ultra
                  </option>
                </select>
              </div>
            </div>

            {/* Progress OR Convert Button */}
            {isRunning ? (
              <div className="space-y-2 p-2.5 rounded-lg bg-black/40 border border-white/[0.12]">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-zinc-200 font-medium truncate">
                    {progress?.message || 'Reconstructing 3D mesh (.glb)...'}
                  </span>
                  <span className="font-mono text-zinc-300 shrink-0">{progress?.percent ?? 12}%</span>
                </div>
                <div className="w-full h-1 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-white transition-all duration-300"
                    style={{ width: `${Math.max(6, progress?.percent ?? 12)}%` }}
                  />
                </div>
                <button
                  type="button"
                  data-testid="cancel-3d-mesh-btn"
                  onClick={handleCancel}
                  className="w-full py-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-300 text-[10px] font-medium cursor-pointer"
                >
                  Cancel 3D Job
                </button>
              </div>
            ) : (
              <button
                type="button"
                data-testid="convert-2d-to-3d-btn"
                disabled={!effectiveSource}
                onClick={handleConvertTo3d}
                className="w-full py-2 px-3 rounded-lg bg-white hover:bg-zinc-200 disabled:bg-white/[0.08] disabled:text-zinc-500 text-zinc-950 text-[11px] font-semibold transition-colors cursor-pointer flex items-center justify-center gap-2"
              >
                <Icons.Sparkles className="w-3.5 h-3.5" />
                <span>Convert to 3D Mesh .GLB ({formatCreditCost(modelSpec.credits)})</span>
              </button>
            )}

            {/* Interactive Rotatable .GLB Viewer */}
            {result?.glbUrl && (
              <React.Suspense
                fallback={
                  <div className="h-44 rounded-lg bg-black/40 border border-white/10 flex items-center justify-center text-[11px] text-zinc-400">
                    Loading 3D mesh viewer...
                  </div>
                }
              >
                <GlbMeshViewer
                  glbUrl={result.glbUrl}
                  posterUrl={result.sourceImageUrl}
                  productName={sourceLabel || 'kreathief-product-3d'}
                  onCaptureToCanvas={(pngDataUrl) => {
                    onAdd3dSnapshotToCanvas(pngDataUrl, `${sourceLabel || 'Product'} (3D Angle)`);
                    addToast?.('Captured rotatable 3D mesh angle onto canvas.', 'success');
                  }}
                />
              </React.Suspense>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
