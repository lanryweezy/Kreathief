import React, { useRef, useState } from 'react';
import { Icons } from '../../../constants';
import {
  BRAND_KIT_10_PIECE_SLOTS,
  evaluatePrintPreflight,
  parseMockupPresetsJson,
  sanitizeSkuSlug,
  serializeMockupPresetsJson,
  type BatchSkuItem,
  type CustomMockupPreset,
  type RenderedBrandKitPiece,
} from '../../../utils/mockupProSuite';

export type MockupProWorkflowModalKind = null | 'brand-kit-10' | 'batch-sku' | 'client-proof' | 'custom-presets';

interface MockupProWorkflowsModalProps {
  activeModal: MockupProWorkflowModalKind;
  onClose: () => void;
  // Item 9: 10-Piece Brand Kit
  brandName: string;
  brandColors: string[];
  hasArtwork: boolean;
  isGenerating10Kit: boolean;
  brandKit10Progress: { current: number; total: number; label: string };
  brandKit10Pieces: RenderedBrandKitPiece[];
  onUploadLogoFor10Kit: (file: File) => void;
  onRun10PieceBrandKit: () => void;
  onDownload10PieceBrandKitZip: () => void;
  onAdd10PieceBoardToCanvas: () => void;
  // Item 11: Batch Multi-SKU Exporter
  activeProductName: string;
  placementWidthPct: number;
  substrateType?: 'fabric' | 'cylindrical' | 'flat' | 'glass' | 'paper' | 'device';
  printFinish?: string;
  batchSkus: BatchSkuItem[];
  setBatchSkus: React.Dispatch<React.SetStateAction<BatchSkuItem[]>>;
  isExportingBatchSku: boolean;
  batchSkuProgress: { current: number; total: number; label: string };
  onExportBatchMultiSkuZip: () => void;
  // Item 16: Client Proof Link
  isCreatingClientProof: boolean;
  generatedProofUrl: string;
  onCreateClientProof: (title: string) => void;
  // Item 17: Custom Mockup Presets
  customPresets: CustomMockupPreset[];
  onSaveCustomPreset: (name: string) => void;
  onApplyCustomPreset: (preset: CustomMockupPreset) => void;
  onDeleteCustomPreset: (id: string) => void;
  onImportCustomPresets: (presets: CustomMockupPreset[]) => void;
}

/**
 * Unified Studio Pro Workflows Modal (Pillar 2: Items 9, 11, 16, 17)
 * Keeps MockupControls calm and uncluttered while exposing agency-grade power workflows.
 */
export const MockupProWorkflowsModal: React.FC<MockupProWorkflowsModalProps> = ({
  activeModal,
  onClose,
  brandName,
  brandColors,
  hasArtwork,
  isGenerating10Kit,
  brandKit10Progress,
  brandKit10Pieces,
  onUploadLogoFor10Kit,
  onRun10PieceBrandKit,
  onDownload10PieceBrandKitZip,
  onAdd10PieceBoardToCanvas,
  activeProductName,
  placementWidthPct,
  substrateType,
  printFinish,
  batchSkus,
  setBatchSkus,
  isExportingBatchSku,
  batchSkuProgress,
  onExportBatchMultiSkuZip,
  isCreatingClientProof,
  generatedProofUrl,
  onCreateClientProof,
  customPresets,
  onSaveCustomPreset,
  onApplyCustomPreset,
  onDeleteCustomPreset,
  onImportCustomPresets,
}) => {
  const logo10InputRef = useRef<HTMLInputElement>(null);
  const skuFilesInputRef = useRef<HTMLInputElement>(null);
  const presetImportRef = useRef<HTMLInputElement>(null);

  const [proofTitle, setProofTitle] = useState(`${brandName || 'Brand'} — ${activeProductName}`);
  const [copiedProof, setCopiedProof] = useState(false);
  const [presetNameInput, setPresetNameInput] = useState('');
  const [importError, setImportError] = useState('');

  if (!activeModal) {
    return null;
  }

  const handleAddSkuFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) {
      return;
    }
    const files = Array.from(fileList)
      .filter((f) => f.type.startsWith('image/'))
      .slice(0, 20);
    const loaded: BatchSkuItem[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
        reader.onerror = () => resolve('');
        reader.readAsDataURL(file);
      });
      if (!dataUrl) {
        continue;
      }
      const dims = await new Promise<{ w: number; h: number }>((resolve) => {
        const img = new Image();
        img.onload = () => resolve({ w: img.naturalWidth || 1000, h: img.naturalHeight || 1000 });
        img.onerror = () => resolve({ w: 1000, h: 1000 });
        img.src = dataUrl;
      });
      loaded.push({
        id: `sku_${Date.now()}_${i}`,
        name: file.name,
        slug: sanitizeSkuSlug(file.name, batchSkus.length + i),
        dataUrl,
        naturalWidth: dims.w,
        naturalHeight: dims.h,
      });
    }
    if (loaded.length > 0) {
      setBatchSkus((prev) => [...prev, ...loaded].slice(0, 20));
    }
  };

  return (
    <div
      data-testid={`mockup-pro-modal-${activeModal}`}
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[130] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[86vh] bg-[#0D0E12] border border-white/15 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 bg-[#12131A] flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-white tracking-tight">
              {activeModal === 'brand-kit-10' && '1-Click 10-Piece Brand Kit Generator'}
              {activeModal === 'batch-sku' && 'Batch Multi-SKU Shopify ZIP Exporter'}
              {activeModal === 'client-proof' && 'Interactive Client Proof Link (No Login Required)'}
              {activeModal === 'custom-presets' && 'Custom Reusable Mockup Studio Presets'}
            </h3>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              {activeModal === 'brand-kit-10' &&
                'Upload 1 transparent logo -> generate 10 cohesive mockups (Hoodie, Tee, Cap, Tote, Box, Mug, iPhone, Billboard, Card, Sticker).'}
              {activeModal === 'batch-sku' &&
                'Upload up to 20 artwork SKUs at once -> export separate Shopify-ready ZIP packs per SKU in 1 click.'}
              {activeModal === 'client-proof' &&
                'Share a view-only link where clients inspect Front / Back / Sleeve views and drop pinned approval comments.'}
              {activeModal === 'custom-presets' &&
                'Save & reuse your exact camera angle, lighting rig, fabric wash, colorway, and chest/sleeve placement.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <Icons.X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 custom-scrollbar">
          {/* ITEM 9: 10-PIECE BRAND KIT */}
          {activeModal === 'brand-kit-10' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-xl bg-white/[0.04] border border-white/10">
                <div className="flex items-center gap-2">
                  <input
                    ref={logo10InputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        onUploadLogoFor10Kit(f);
                      }
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    data-testid="brand-kit-10-upload-logo-btn"
                    onClick={() => logo10InputRef.current?.click()}
                    className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/20 text-xs font-semibold text-white cursor-pointer flex items-center gap-1.5"
                  >
                    <Icons.Upload className="w-3.5 h-3.5" />
                    <span>Upload Transparent Logo</span>
                  </button>
                  <button
                    type="button"
                    data-testid="brand-kit-10-generate-btn"
                    disabled={isGenerating10Kit}
                    onClick={onRun10PieceBrandKit}
                    className="px-4 py-1.5 rounded-lg bg-white hover:bg-zinc-200 disabled:opacity-40 text-zinc-950 text-xs font-bold cursor-pointer flex items-center gap-1.5"
                  >
                    <Icons.Sparkles className="w-3.5 h-3.5" />
                    <span>
                      {isGenerating10Kit
                        ? `Rendering ${brandKit10Progress.current}/${brandKit10Progress.total}...`
                        : hasArtwork
                          ? 'Generate All 10 Pieces ($0)'
                          : 'Generate 10 Pieces with Sample Logo'}
                    </span>
                  </button>
                </div>

                {brandColors.length > 0 && (
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] text-zinc-400 mr-1">Synced Palette:</span>
                    {brandColors.slice(0, 6).map((hex) => (
                      <span
                        key={hex}
                        className="w-4 h-4 rounded-full border border-white/30"
                        style={{ backgroundColor: hex }}
                        title={hex}
                      />
                    ))}
                  </div>
                )}
              </div>

              {isGenerating10Kit && (
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between text-xs text-emerald-200">
                  <span>
                    Rendering piece {brandKit10Progress.current}/10: {brandKit10Progress.label}
                  </span>
                  <span className="font-mono font-bold">
                    {Math.round((brandKit10Progress.current / Math.max(1, brandKit10Progress.total)) * 100)}%
                  </span>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {BRAND_KIT_10_PIECE_SLOTS.map((slot) => {
                  const rendered = brandKit10Pieces.find((p) => p.slot.slotIndex === slot.slotIndex);
                  return (
                    <div
                      key={slot.mockupId}
                      data-testid={`brand-kit-slot-${slot.slotIndex}`}
                      className="rounded-xl bg-[#14151D] border border-white/10 p-2 flex flex-col gap-1.5"
                    >
                      <div className="aspect-square rounded-lg bg-black/50 overflow-hidden flex items-center justify-center">
                        {rendered ? (
                          <img src={rendered.src} alt={slot.label} className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-[10px] font-mono text-zinc-500">
                            #{String(slot.slotIndex).padStart(2, '0')}
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] font-semibold text-white truncate">{slot.label}</div>
                      <div className="text-[9px] font-mono text-zinc-500 uppercase truncate">{slot.categoryTag}</div>
                    </div>
                  );
                })}
              </div>

              {brandKit10Pieces.length > 0 && (
                <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-white/10">
                  <button
                    type="button"
                    data-testid="brand-kit-10-add-board-btn"
                    onClick={onAdd10PieceBoardToCanvas}
                    className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-xs font-semibold text-white cursor-pointer"
                  >
                    Add 10-Piece Showcase Board to Canvas
                  </button>
                  <button
                    type="button"
                    data-testid="brand-kit-10-download-zip-btn"
                    onClick={onDownload10PieceBrandKitZip}
                    className="px-4 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-bold cursor-pointer flex items-center gap-1.5"
                  >
                    <Icons.Download className="w-3.5 h-3.5" />
                    <span>Download All 10 Mockups + Board ZIP</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ITEM 11: BATCH MULTI-SKU EXPORTER */}
          {activeModal === 'batch-sku' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-dashed border-white/20 bg-white/[0.03] flex flex-col items-center justify-center gap-2 text-center">
                <input
                  ref={skuFilesInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    void handleAddSkuFiles(e.target.files);
                    e.target.value = '';
                  }}
                />
                <Icons.Upload className="w-5 h-5 text-zinc-300" />
                <p className="text-xs font-semibold text-white">
                  Drop or select up to 20 graphic designs for{' '}
                  <span className="text-emerald-300">{activeProductName}</span>
                </p>
                <p className="text-[10px] text-zinc-400">
                  Every SKU gets its own Shopify-ready ZIP pack (1:1 Main + 4:5 Feed + 9:16 Story + Transparent PNG).
                </p>
                <button
                  type="button"
                  data-testid="batch-sku-upload-btn"
                  onClick={() => skuFilesInputRef.current?.click()}
                  className="mt-1 px-4 py-1.5 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-bold cursor-pointer"
                >
                  Select Multiple Designs (PNG / SVG)
                </button>
              </div>

              {batchSkus.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-white">Queued SKUs ({batchSkus.length})</span>
                    <button
                      type="button"
                      onClick={() => setBatchSkus([])}
                      className="text-[11px] text-zinc-400 hover:text-white underline cursor-pointer"
                    >
                      Clear Queue
                    </button>
                  </div>
                  <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1 custom-scrollbar">
                    {batchSkus.map((sku, idx) => {
                      const preflight = evaluatePrintPreflight({
                        naturalWidth: sku.naturalWidth,
                        naturalHeight: sku.naturalHeight,
                        placementWidthPct,
                        substrateType,
                        printFinish,
                      });
                      return (
                        <div
                          key={sku.id}
                          className="flex items-center justify-between gap-3 p-2 rounded-xl bg-[#14151D] border border-white/10"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="text-[10px] font-mono text-zinc-500 w-5">
                              {String(idx + 1).padStart(2, '0')}
                            </span>
                            <img
                              src={sku.dataUrl}
                              alt={sku.name}
                              className="w-9 h-9 rounded-lg bg-black/50 object-contain p-1 shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-white truncate">{sku.name}</div>
                              <div className="text-[10px] font-mono text-zinc-400">
                                {sku.naturalWidth}x{sku.naturalHeight}px ·{' '}
                                <span
                                  className={
                                    preflight.status === 'pass'
                                      ? 'text-emerald-300'
                                      : preflight.status === 'caution'
                                        ? 'text-amber-300'
                                        : 'text-rose-400'
                                  }
                                >
                                  {preflight.effectiveDpi} DPI
                                </span>
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setBatchSkus((prev) => prev.filter((item) => item.id !== sku.id))}
                            aria-label={`Remove ${sku.name}`}
                            className="p-1 text-zinc-500 hover:text-white cursor-pointer"
                          >
                            <Icons.X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {isExportingBatchSku && (
                    <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 flex items-center justify-between">
                      <span>
                        Exporting SKU {batchSkuProgress.current}/{batchSkuProgress.total}: {batchSkuProgress.label}
                      </span>
                      <span className="font-mono font-bold">
                        {Math.round((batchSkuProgress.current / Math.max(1, batchSkuProgress.total)) * 100)}%
                      </span>
                    </div>
                  )}

                  <div className="flex justify-end pt-2 border-t border-white/10">
                    <button
                      type="button"
                      data-testid="batch-sku-export-zip-btn"
                      disabled={isExportingBatchSku || batchSkus.length === 0}
                      onClick={onExportBatchMultiSkuZip}
                      className="px-4 py-2 rounded-xl bg-white hover:bg-zinc-200 disabled:opacity-40 text-zinc-950 text-xs font-bold cursor-pointer flex items-center gap-1.5"
                    >
                      <Icons.Download className="w-3.5 h-3.5" />
                      <span>
                        {isExportingBatchSku
                          ? 'Building Multi-SKU ZIP Packs...'
                          : `Export ${batchSkus.length} Shopify SKU ZIP Pack${batchSkus.length === 1 ? '' : 's'}`}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ITEM 16: INTERACTIVE CLIENT PROOF LINK */}
          {activeModal === 'client-proof' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-400 block">
                  Proof Presentation Title
                </label>
                <input
                  type="text"
                  data-testid="client-proof-title-input"
                  value={proofTitle}
                  onChange={(e) => setProofTitle(e.target.value)}
                  placeholder="e.g. FW27 Heavyweight Hoodie — Client Approval"
                  className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/15 focus:border-white/40 text-xs text-white outline-none"
                />
              </div>

              <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 text-[11px] text-zinc-300 space-y-1">
                <div className="font-semibold text-white">What your client gets (zero signup required):</div>
                <p className="text-zinc-400">
                  - View-only Front / Back / Sleeve inspection tabs with exact garment colorway, wash &amp; DPI specs.
                </p>
                <p className="text-zinc-400">
                  - Click anywhere on the mockup to leave numbered pinned comments &amp; click Approve for Production.
                </p>
              </div>

              <button
                type="button"
                data-testid="generate-client-proof-link-btn"
                disabled={isCreatingClientProof}
                onClick={() => onCreateClientProof(proofTitle)}
                className="w-full py-2.5 rounded-xl bg-white hover:bg-zinc-200 disabled:opacity-40 text-zinc-950 text-xs font-bold cursor-pointer"
              >
                {isCreatingClientProof ? 'Capturing Front & Back Views...' : 'Generate Shareable Client Proof Link'}
              </button>

              {generatedProofUrl && (
                <div
                  data-testid="generated-client-proof-box"
                  className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-2.5"
                >
                  <div className="text-[10px] font-bold uppercase tracking-widest text-emerald-300">
                    Shareable Client Proof Link Ready
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={generatedProofUrl}
                      className="flex-1 px-2.5 py-1.5 rounded-lg bg-black/60 border border-white/15 text-[11px] font-mono text-zinc-200 outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(generatedProofUrl);
                        setCopiedProof(true);
                        window.setTimeout(() => setCopiedProof(false), 2000);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-white text-zinc-950 text-[11px] font-bold cursor-pointer shrink-0"
                    >
                      {copiedProof ? 'Copied' : 'Copy Link'}
                    </button>
                  </div>
                  <div className="flex justify-end">
                    <a
                      href={generatedProofUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] font-semibold text-emerald-200 hover:text-white underline"
                    >
                      Open Client Proof Preview in New Tab
                    </a>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ITEM 17: CUSTOM REUSABLE MOCKUP PRESETS */}
          {activeModal === 'custom-presets' && (
            <div className="space-y-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const clean = presetNameInput.trim();
                  if (!clean) {
                    return;
                  }
                  onSaveCustomPreset(clean);
                  setPresetNameInput('');
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  data-testid="custom-preset-name-input"
                  value={presetNameInput}
                  onChange={(e) => setPresetNameInput(e.target.value)}
                  placeholder='Name preset (e.g. "450GSM Acid Wash + Sleeve Puff")...'
                  className="flex-1 px-3 py-2 rounded-xl bg-black/50 border border-white/15 focus:border-white/40 text-xs text-white placeholder:text-zinc-500 outline-none"
                />
                <button
                  type="submit"
                  data-testid="save-custom-preset-btn"
                  disabled={!presetNameInput.trim()}
                  className="px-4 py-2 rounded-xl bg-white hover:bg-zinc-200 disabled:opacity-40 text-zinc-950 text-xs font-bold cursor-pointer shrink-0"
                >
                  Save Current Rig
                </button>
              </form>

              <div className="flex items-center justify-between text-[11px] text-zinc-400">
                <span>Saved Agency Templates ({customPresets.length})</span>
                <div className="flex items-center gap-2">
                  <input
                    ref={presetImportRef}
                    type="file"
                    accept="application/json,.json"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) {
                        return;
                      }
                      const reader = new FileReader();
                      reader.onload = () => {
                        try {
                          const parsed = parseMockupPresetsJson(String(reader.result || ''));
                          if (parsed.length === 0) {
                            setImportError('No valid mockup presets found in JSON file.');
                          } else {
                            setImportError('');
                            onImportCustomPresets(parsed);
                          }
                        } catch {
                          setImportError('Could not parse presets JSON.');
                        }
                      };
                      reader.readAsText(f);
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => presetImportRef.current?.click()}
                    className="text-zinc-300 hover:text-white underline cursor-pointer"
                  >
                    Import JSON
                  </button>
                  {customPresets.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const blob = new Blob([serializeMockupPresetsJson(customPresets)], {
                          type: 'application/json',
                        });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = 'kreathief-mockup-presets.json';
                        a.click();
                        window.setTimeout(() => URL.revokeObjectURL(url), 4000);
                      }}
                      className="text-zinc-300 hover:text-white underline cursor-pointer"
                    >
                      Export JSON
                    </button>
                  )}
                </div>
              </div>

              {importError && <p className="text-[11px] text-rose-400">{importError}</p>}

              {customPresets.length === 0 ? (
                <div className="p-6 rounded-xl bg-white/[0.02] border border-white/10 text-center text-xs text-zinc-500">
                  No custom presets saved yet. Configure your exact 3D tilt, lighting rig, fabric wash, and chest/sleeve
                  zones, then save above to reuse across every drop.
                </div>
              ) : (
                <div className="space-y-2">
                  {customPresets.map((preset) => (
                    <div
                      key={preset.id}
                      data-testid={`custom-preset-item-${preset.id}`}
                      className="p-3 rounded-xl bg-[#14151D] border border-white/10 hover:border-white/25 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">{preset.name}</div>
                        <div className="text-[10px] font-mono text-zinc-400 truncate mt-0.5">
                          Wash: {preset.fabricWash} · Finish: {preset.printFinish} · Tilt: {preset.cameraTilt.rotateX}°/
                          {preset.cameraTilt.rotateY}° ·{' '}
                          {preset.secondaryPrintZone.enabled
                            ? `2-Zone (${preset.secondaryPrintZone.zoneId})`
                            : '1-Zone'}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            onApplyCustomPreset(preset);
                            onClose();
                          }}
                          className="px-3 py-1 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-[10.5px] font-bold cursor-pointer"
                        >
                          Apply
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteCustomPreset(preset.id)}
                          aria-label={`Delete ${preset.name}`}
                          className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-white/5 cursor-pointer"
                        >
                          <Icons.Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
