import React, { useState, useRef } from 'react';
import { BrandKit } from '../../types';
import { Icons, FONT_FAMILIES } from '../../constants';
import * as photoService from '../../services/photoService';
import { getLogoUrl } from '../../services/logoDevService';
import { buildCompanyBrandAssets } from '../../config/defaultBrandKits';
import { extractBrandKitFromPdf, extractBrandKitFromUrl } from '../../services/brandExtractorService';
import { auditArtboardAgainstBrandKit, enforceBrandKitGuardrails } from '../../services/brandGuardrailsEngine';
import { autoSkinProjectWithBrandKit } from '../../services/brandAutoSkinEngine';
import { getActiveBrandBrainRules, resetBrandBrainMemory } from '../../services/aiDirector/evoDesignBrandBrain';

import { useStore } from '../../store/useStore';
import { getErrorDetails } from '../../utils/errorMessages';
import { v4 as uuidv4 } from '../../utils/uuid';
import { log } from '../../utils/log';
import { PanelErrorBoundary } from './PanelErrorBoundary';
import { Input } from '../Input';
import { Button } from '../Button';
import { motion, AnimatePresence } from 'framer-motion';
import { PanelHeader } from './PanelHeader';

import { useShallow } from 'zustand/react/shallow';

export const BrandPanel = () => {
  const {
    brandKits,
    activeBrandKitId,
    setActiveBrandKit,
    addBrandKit: onAddBrandKit,
    deleteBrandKit: onDeleteBrandKit,
    updateBrandKit: onUpdateBrandKit,
    applyBrandColors: onApplyBrandColors,
    applyBrandFonts: onApplyBrandFonts,
    artboards,
    activeArtboardId,
    saveToHistory,
    addLayer,
    updateLayer,
    selectedLayerIds,
    canvasSize,
    addToast,
    lockedProductReference,
    pinProductReference,
    clearLockedProductReference,
  } = useStore(
    useShallow((state) => ({
      brandKits: state.brandKits,
      activeBrandKitId: state.activeBrandKitId,
      setActiveBrandKit: state.setActiveBrandKit,
      addBrandKit: state.addBrandKit,
      deleteBrandKit: state.deleteBrandKit,
      updateBrandKit: state.updateBrandKit,
      applyBrandColors: state.applyBrandColors,
      applyBrandFonts: state.applyBrandFonts,
      artboards: state.artboards,
      activeArtboardId: state.activeArtboardId,
      saveToHistory: state.saveToHistory,
      addLayer: state.addLayer,
      updateLayer: state.updateLayer,
      selectedLayerIds: state.selectedLayerIds,
      canvasSize: state.canvasSize,
      addToast: state.addToast,
      lockedProductReference: (state as any).lockedProductReference ?? null,
      pinProductReference: (state as any).pinProductReference,
      clearLockedProductReference: (state as any).clearLockedProductReference,
    }))
  );

  const activeKit = brandKits.find((k) => k.id === activeBrandKitId) || brandKits[0] || null;

  const [domainInput, setDomainInput] = useState('');
  const [isFetchingDomain, setIsFetchingDomain] = useState(false);
  const [isExtractingPdf, setIsExtractingPdf] = useState(false);
  const [showDomainImport, setShowDomainImport] = useState(false);
  const [formDomainLogo, setFormDomainLogo] = useState('');
  const [brainRefreshTick, setBrainRefreshTick] = useState(0);
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const learnedBrandRules = React.useMemo(
    () => getActiveBrandBrainRules(activeKit?.id || activeKit?.name),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeKit?.id, activeKit?.name, brainRefreshTick]
  );

  const onAddLogoToCanvas = (url: string, meta?: { label?: string }) => {
    const width = 200;
    const height = 200;

    addLayer({
      id: uuidv4(),
      type: 'image',
      name: meta?.label || 'Brand Logo',
      src: url,
      x: canvasSize.width / 2 - width / 2,
      y: canvasSize.height / 2 - height / 2,
      width,
      height,
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
      flipX: false,
      flipY: false,
      blendMode: 'normal',
      filters: {
        brightness: 100,
        contrast: 100,
        saturation: 100,
        grayscale: 0,
        blur: 0,
        sepia: 0,
        hueRotate: 0,
        vignette: 0,
        opacity: 1,
      },
      skewX: 0,
      skewY: 0,
    });
  };
  const [isCreating, setIsCreating] = useState(false);
  const [newKitName, setNewKitName] = useState('');
  const [newColors, setNewColors] = useState<string[]>(['#000000', '#ffffff', '#7c3aed']);
  const [newFonts, setNewFonts] = useState<string[]>(['Space Grotesk', 'Inter']);
  const [newLogos, setNewLogos] = useState<string[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [confirmDeleteKitId, setConfirmDeleteKitId] = useState<string | null>(null);
  const [kitFilter, setKitFilter] = useState<
    'all' | 'custom' | 'African Leaders' | 'Streetwear & Luxury' | 'Fortune 50' | 'Top Startups'
  >('all');
  const [kitSearch, setKitSearch] = useState('');
  const importInputRef = useRef<HTMLInputElement>(null);

  const handleAutoSkinAllArtboards = (kit: BrandKit) => {
    const st = useStore.getState();
    if (!st.artboards || st.artboards.length === 0) {
      return;
    }
    st.saveToHistory?.();
    const result = autoSkinProjectWithBrandKit(st.artboards, kit, { includeLogo: true });
    useStore.setState({
      artboards: result.artboards,
      canvasBackgroundColor: result.primaryBg,
    });
    setActiveBrandKit(kit.id);
    addToast?.(
      `Auto-skinned ${result.skinnedArtboardCount} artboard(s) with "${kit.name}" (logo, fonts & palette).`,
      'success'
    );
  };

  const handleDuplicateKit = (kit: BrandKit) => {
    const copy: BrandKit = {
      ...kit,
      id: `brand_${Date.now()}`,
      name: `${kit.name} (Copy)`,
      category: 'Custom',
      isDefault: false,
      colors: [...kit.colors],
      fonts: [...kit.fonts],
      logos: kit.logos ? [...kit.logos] : [],
    };
    onAddBrandKit(copy);
    setActiveBrandKit(copy.id);
    addToast?.(`Duplicated ${kit.name} as a custom brand kit!`, 'success');
  };

  const handleCreate = () => {
    if (!newKitName.trim()) {
      return;
    }
    const kit: BrandKit = {
      id: `brand_${Date.now()}`,
      name: newKitName,
      colors: newColors,
      fonts: newFonts,
      logos: newLogos,
      primaryLogo: newLogos[0], // Default first logo to primary if available
      secondaryLogo: newLogos[1],
    };
    onAddBrandKit(kit);
    setIsCreating(false);
    resetForm();
  };

  const resetForm = () => {
    setNewKitName('');
    setNewColors(['#000000', '#ffffff', '#7c3aed']);
    setNewFonts(['Space Grotesk', 'Inter']);
    setNewLogos([]);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const url = event.target?.result as string;
      if (newLogos.length < 10) {
        setNewLogos((prev) => [...prev, url]);
      }
    };
    reader.readAsDataURL(file);
  };

  const updateNewColor = (index: number, color: string) => {
    const updated = [...newColors];
    updated[index] = color;
    setNewColors(updated);
  };

  const extractColorsFromLogo = async () => {
    if (newLogos.length === 0) {
      addToast?.('Please upload a logo first.', 'warning');
      return;
    }
    setIsAnalyzing(true);
    try {
      const extracted = await photoService.extractPalette(newLogos[0], 5);
      if (extracted && extracted.length > 0) {
        setNewColors(extracted);
      } else {
        addToast?.('Could not extract colors. Try another image.', 'warning');
      }
    } catch (e) {
      log.error('[BrandPanel] Color extraction failed', e);
      // 🌸 BLOOM: Replaced generic "Extraction failed" with actionable, specific error details
      const details = getErrorDetails(e);
      addToast?.(`Color extraction failed: ${details.message}. ${details.suggestion}`, 'error');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const commitExtractedBrandKit = (data: Awaited<ReturnType<typeof extractBrandKitFromUrl>>) => {
    const assets = buildCompanyBrandAssets({
      name: data.name,
      domain: data.domain,
      colors: data.colors,
      fonts: data.fonts,
      primaryLogo: data.logoUrl,
    });
    const newKit: BrandKit = {
      id: `brand_${Date.now()}`,
      name: data.name,
      domain: data.domain,
      category: 'Custom',
      colors: data.colors,
      fonts: data.fonts,
      logos: assets,
      primaryLogo: assets[0],
      secondaryLogo: assets[1],
      brandVoice: data.brandVoice,
      forbiddenWords: data.forbiddenWords,
      forbiddenColors: data.forbiddenColors,
    };
    onAddBrandKit(newKit);
    setActiveBrandKit(newKit.id);
    addToast?.(
      `Imported "${newKit.name}" (${newKit.colors.length} colors, ${newKit.fonts.length} fonts, ${newKit.forbiddenWords?.length || 0} guardrails).`,
      'success'
    );
  };

  const handleFetchFromDomain = async (domainOverride?: string) => {
    const targetDomain = (domainOverride ?? domainInput).trim();
    if (!targetDomain) {
      addToast?.('Please enter a website URL or domain (e.g. stripe.com)', 'warning');
      return;
    }
    setIsFetchingDomain(true);
    try {
      const extracted = await extractBrandKitFromUrl(targetDomain);
      let palette = extracted.colors;
      if (extracted.logoUrl) {
        try {
          const logoColors = await photoService.extractPalette(extracted.logoUrl, 4);
          if (logoColors && logoColors.length >= 2) {
            palette = Array.from(new Set([...extracted.colors, ...logoColors])).slice(0, 6);
          }
        } catch {
          // CORS may block canvas sampling on remote logos
        }
      }
      commitExtractedBrandKit({ ...extracted, colors: palette });
      setDomainInput('');
      setShowDomainImport(false);
    } catch (err: any) {
      log.error('[BrandPanel] Failed to extract brand from URL', err);
      addToast?.(err?.message || 'Failed to extract brand from URL. Please check spelling.', 'error');
    } finally {
      setIsFetchingDomain(false);
    }
  };

  const handleExtractFromPdf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      return;
    }
    setIsExtractingPdf(true);
    try {
      const extracted = await extractBrandKitFromPdf(file);
      commitExtractedBrandKit(extracted);
      setShowDomainImport(false);
    } catch (err: any) {
      log.error('[BrandPanel] Failed to extract brand kit from PDF', err);
      addToast?.(err?.message || 'Could not parse brand guidelines PDF.', 'error');
    } finally {
      setIsExtractingPdf(false);
    }
  };

  const handleFetchLogoByDomain = () => {
    if (!formDomainLogo.trim()) {
      return;
    }
    const url = getLogoUrl(formDomainLogo.trim(), { size: 512, format: 'png' });
    if (newLogos.length < 10) {
      setNewLogos((prev) => [...prev, url]);
      setFormDomainLogo('');
      addToast?.('Logo fetched via Logo.dev!', 'success');
    }
  };

  const handleExportKit = (kit: BrandKit) => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(kit));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute('href', dataStr);
    downloadAnchorNode.setAttribute('download', `${kit.name.replace(/\s+/g, '_')}_brandkit.json`);
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  // Export brand kit as CSS custom properties so developers can consume the design tokens
  const handleExportKitCss = (kit: BrandKit) => {
    const slug =
      kit.name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'brand';
    const lines: string[] = [`/* Design tokens — ${kit.name} */`, ':root {'];
    kit.colors.forEach((color, i) => {
      lines.push(`  --${slug}-color-${i + 1}: ${color};`);
    });
    if (kit.fonts[0]) {
      lines.push(`  --${slug}-font-heading: '${kit.fonts[0]}';`);
    }
    if (kit.fonts[1]) {
      lines.push(`  --${slug}-font-body: '${kit.fonts[1]}';`);
    }
    lines.push('}');
    const dataStr = 'data:text/css;charset=utf-8,' + encodeURIComponent(lines.join('\n') + '\n');
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute('href', dataStr);
    downloadAnchorNode.setAttribute('download', `${kit.name.replace(/\s+/g, '_')}_tokens.css`);
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  const handleImportKit = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const kit = JSON.parse(event.target?.result as string);
        if (kit.name && kit.colors && kit.fonts) {
          // Ensure unique ID
          kit.id = `brand_imported_${Date.now()}`;
          onAddBrandKit(kit);
        } else {
          // 🌸 BLOOM: Improved technical "Invalid Brand Kit JSON" error to be actionable
          addToast?.(
            'The imported file is missing required brand kit data (name, colors, or fonts). Please check the file.',
            'error'
          );
        }
      } catch (e) {
        log.error('[BrandPanel] Failed to parse imported Brand Kit JSON', e);
        // 🌸 BLOOM: Replaced technical "Error parsing JSON" with a user-friendly message
        const details = getErrorDetails(e);
        addToast?.(
          `Failed to import Brand Kit: ${details.message}. Please ensure you are uploading a valid brand kit file.`,
          'error'
        );
      }
    };
    reader.readAsText(file);
    if (importInputRef.current) {
      importInputRef.current.value = '';
    }
  };

  return (
    <div data-testid="brand-panel" className="flex flex-col h-full bg-surface-dark-2 overflow-hidden">
      <input
        type="file"
        accept=".json"
        ref={importInputRef}
        onChange={(e) => {
          handleImportKit(e);
          // Reset so selecting the same file again re-triggers onChange
          e.target.value = '';
        }}
        className="hidden"
      />
      <PanelHeader
        title="Brand Kits"
        icon={<Icons.Brand className="w-5 h-5" />}
        action={
          !isCreating ? (
            <Button data-testid="add-brand-kit-btn" variant="primary" size="xs" onClick={() => setIsCreating(true)}>
              + New Kit
            </Button>
          ) : undefined
        }
      />
      <div className="px-4 pt-3 pb-1 flex items-center gap-2 shrink-0">
        <button
          type="button"
          data-testid="brand-extract-toggle"
          onClick={() => setShowDomainImport(!showDomainImport)}
          title="Extract Brand Kit from Website URL or Brand Guidelines PDF"
          className={`flex-1 h-8 px-2.5 rounded-lg border text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
            showDomainImport
              ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-200'
              : 'bg-surface-dark-3 hover:bg-surface-dark-4 border-white/10 text-zinc-200 hover:text-white'
          }`}
        >
          <Icons.Globe className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span className="truncate">URL / PDF</span>
        </button>
        <button
          type="button"
          onClick={() => importInputRef.current?.click()}
          title="Import JSON Kit"
          aria-label="Import JSON Kit"
          className="h-8 px-3 rounded-lg bg-surface-dark-3 hover:bg-surface-dark-4 border border-white/10 text-[11px] font-semibold text-zinc-200 hover:text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
        >
          <Icons.Upload className="w-3.5 h-3.5 text-zinc-300 shrink-0" />
          <span>Import</span>
        </button>
      </div>
      <div className="flex-1 overflow-y-auto px-4 pt-2 pb-4 custom-scrollbar flex flex-col">
        {showDomainImport && (
          <div
            data-testid="brand-url-pdf-extractor"
            className="bg-surface-dark-3 p-3.5 rounded-xl border border-indigo-500/30 mb-4 animate-fadeIn flex flex-col gap-2.5"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-white flex items-center gap-1.5">
                <Icons.Globe className="w-3.5 h-3.5 text-indigo-400" />
                URL / PDF Brand Kit Extractor
              </span>
              <button
                type="button"
                aria-label="Close brand extractor"
                onClick={() => setShowDomainImport(false)}
                className="text-gray-400 hover:text-white text-xs cursor-pointer"
              >
                x
              </button>
            </div>
            <p className="text-micro text-gray-400">
              Paste a website URL or upload a brand guidelines PDF to auto-extract logo, palette, fonts, voice, and
              forbidden-word guardrails.
            </p>
            <div className="flex gap-2">
              <Input
                type="text"
                data-testid="brand-extract-url-input"
                placeholder="https://example.com or stripe.com"
                value={domainInput}
                onChange={(e) => setDomainInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    void handleFetchFromDomain();
                  }
                }}
                className="text-xs flex-1"
                autoFocus
              />
              <Button
                variant="primary"
                size="sm"
                data-testid="extract-brand-url-btn"
                onClick={() => void handleFetchFromDomain()}
                disabled={isFetchingDomain || isExtractingPdf}
                className="shrink-0 bg-indigo-600 hover:bg-indigo-500 text-white text-xs cursor-pointer"
              >
                {isFetchingDomain ? 'Extracting...' : 'Extract URL'}
              </Button>
            </div>
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {['stripe.com', 'nike.com', 'apple.com', 'spotify.com', 'figma.com'].map((d) => (
                <button
                  key={d}
                  type="button"
                  disabled={isFetchingDomain || isExtractingPdf}
                  onClick={() => void handleFetchFromDomain(d)}
                  className="px-2 py-0.5 rounded-md bg-white/5 hover:bg-indigo-600/30 border border-white/10 hover:border-indigo-400/50 text-micro font-medium text-gray-300 hover:text-white transition-colors"
                >
                  {d}
                </button>
              ))}
            </div>
            <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2">
              <input
                ref={pdfInputRef}
                type="file"
                accept=".pdf,application/pdf"
                data-testid="extract-brand-pdf-input"
                className="hidden"
                onChange={(e) => {
                  void handleExtractFromPdf(e);
                  e.target.value = '';
                }}
              />
              <span className="text-micro text-gray-400">Or upload a brand book PDF:</span>
              <button
                type="button"
                data-testid="extract-brand-pdf-btn"
                disabled={isFetchingDomain || isExtractingPdf}
                onClick={() => pdfInputRef.current?.click()}
                className="px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 text-micro font-semibold text-cyan-200 hover:text-white transition-colors disabled:opacity-50"
              >
                {isExtractingPdf ? 'Parsing PDF...' : 'Upload PDF'}
              </button>
            </div>
          </div>
        )}
        {isCreating && (
          <div
            data-testid="create-brand-kit-form"
            className="bg-surface-dark-3 p-4 rounded-xl border border-gray-700 mb-6 animate-fadeIn flex-shrink-0 relative"
          >
            <Input
              data-testid="brand-kit-name-input"
              type="text"
              placeholder="Brand Name (e.g. Acme Corp)"
              aria-label="New Kit Name"
              className="text-sm mb-4"
              value={newKitName}
              onChange={(e) => setNewKitName(e.target.value)}
              autoFocus
            />

            <div className="mb-4">
              <div className="flex justify-between items-center mb-2">
                <label className="text-micro text-gray-500 uppercase font-bold">Logos (Max 10)</label>
                {newLogos.length > 0 && (
                  <button
                    onClick={extractColorsFromLogo}
                    disabled={isAnalyzing}
                    className="text-micro text-zinc-200 hover:text-white flex items-center gap-1 disabled:opacity-50"
                  >
                    <Icons.Magic className="w-3 h-3" />
                    {isAnalyzing ? 'Analyzing...' : 'Extract Colors'}
                  </button>
                )}
              </div>
              <div className="flex gap-3 flex-wrap">
                {newLogos.map((logo, i) => (
                  <div
                    key={i}
                    className="w-12 h-12 rounded border border-gray-700 bg-black flex items-center justify-center relative group"
                  >
                    <img src={logo} alt="Brand logo" className="max-w-full max-h-full object-contain" />
                    <button
                      onClick={() => setNewLogos((prev) => prev.filter((_, idx) => idx !== i))}
                      className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                      aria-label="Remove logo"
                    >
                      <Icons.X className="w-2.5 h-2.5" />
                    </button>
                  </div>
                ))}
                {newLogos.length < 10 && (
                  <label className="w-12 h-12 rounded border-2 border-dashed border-gray-700 hover:border-brand-600 transition-colors flex flex-col items-center justify-center cursor-pointer text-gray-500 hover:text-brand-600">
                    <Icons.Plus className="w-4 h-4" />
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        handleLogoUpload(e);
                        // Reset so selecting the same file again re-triggers onChange
                        e.target.value = '';
                      }}
                      className="hidden"
                    />
                  </label>
                )}
                {newLogos.length < 10 && (
                  <div className="flex items-center gap-2 mt-2 w-full">
                    <input
                      type="text"
                      placeholder="Or fetch logo by website (e.g. apple.com)..."
                      value={formDomainLogo}
                      onChange={(e) => setFormDomainLogo(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleFetchLogoByDomain();
                        }
                      }}
                      className="flex-1 bg-surface-dark-4 border border-gray-700 rounded-lg px-2.5 py-1 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-brand-600"
                    />
                    <button
                      type="button"
                      onClick={handleFetchLogoByDomain}
                      className="px-2.5 py-1 bg-indigo-600/30 hover:bg-indigo-600/50 text-indigo-300 border border-indigo-500/30 rounded-lg text-xs font-bold transition-all cursor-pointer"
                    >
                      Fetch
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="mb-4">
              <label className="text-micro text-gray-500 uppercase font-bold mb-2 block">Palette</label>
              <div data-testid="brand-colors-edit" className="flex gap-2 flex-wrap">
                {newColors.map((c, i) => (
                  <div
                    key={i}
                    className="flex items-center gap-1.5 bg-surface-dark-4 border border-gray-700 rounded-xl p-1 animate-fadeIn shrink-0"
                  >
                    <div className="relative w-6 h-6 rounded-md overflow-hidden border border-gray-600 cursor-pointer shrink-0">
                      <input
                        data-testid={`brand-color-input-${i}`}
                        type="color"
                        value={c}
                        aria-label={`Color picker for brand color ${i + 1}`}
                        onChange={(e) => updateNewColor(i, e.target.value)}
                        className="absolute inset-0 opacity-0 w-full h-full cursor-pointer z-10"
                      />
                      <div className="w-full h-full" style={{ backgroundColor: c }} />
                    </div>
                    <input
                      type="text"
                      value={c}
                      aria-label={`Hex value for brand color ${i + 1}`}
                      onChange={(e) => updateNewColor(i, e.target.value)}
                      className="w-16 bg-transparent border-none text-xs text-white outline-none font-mono"
                    />
                    <button
                      onClick={() => setNewColors((prev) => prev.filter((_, idx) => idx !== i))}
                      className="text-gray-500 hover:text-red-400 p-0.5"
                      title="Remove color"
                      aria-label="Remove color"
                    >
                      <Icons.X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
                {newColors.length < 8 && (
                  <button
                    onClick={() => setNewColors([...newColors, '#000000'])}
                    className="w-8 h-8 rounded-full border border-dashed border-gray-600 flex items-center justify-center text-gray-500 hover:text-white hover:border-gray-400 self-center"
                    aria-label="Add new color"
                  >
                    <Icons.Plus className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>

            <div className="mb-4">
              <label className="text-micro text-gray-500 uppercase font-bold mb-2 block">Typography</label>
              <div data-testid="brand-fonts-edit" className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-micro text-gray-400 w-12">Headings</span>
                  <select
                    data-testid="brand-font-heading-select"
                    className="flex-1 bg-surface-dark-4 border border-gray-600 rounded-xl px-2 py-1 text-xs text-white"
                    value={newFonts[0]}
                    onChange={(e) => setNewFonts([e.target.value, newFonts[1]])}
                  >
                    {FONT_FAMILIES.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-micro text-gray-400 w-12">Body</span>
                  <select
                    data-testid="brand-font-body-select"
                    className="flex-1 bg-surface-dark-4 border border-gray-600 rounded-xl px-2 py-1 text-xs text-white"
                    value={newFonts[1]}
                    onChange={(e) => setNewFonts([newFonts[0], e.target.value])}
                  >
                    {FONT_FAMILIES.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="flex gap-2 pt-2 border-t border-gray-700">
              <Button
                data-testid="save-brand-kit-btn"
                variant="primary"
                size="sm"
                onClick={handleCreate}
                disabled={!newKitName.trim()}
                title={!newKitName.trim() ? 'Please enter a brand name to save' : 'Save Brand Kit'}
              >
                Save Kit
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setIsCreating(false);
                  resetForm();
                }}
              >
                Cancel
              </Button>
            </div>
          </div>
        )}

        {/* Filter & Search Bar for Brand Kits */}
        {brandKits.length > 0 && !isCreating && (
          <div className="mb-3 space-y-2 shrink-0">
            <input
              type="text"
              placeholder="Search Streetwear, Luxury, Fortune 50, or my kits..."
              value={kitSearch}
              onChange={(e) => setKitSearch(e.target.value)}
              className="w-full bg-surface-dark-3 border border-gray-700 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-brand-600"
            />
            <div className="flex gap-1 flex-wrap">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'custom', label: 'My Kits' },
                  { id: 'Streetwear & Luxury', label: 'Streetwear & Luxury' },
                  { id: 'African Leaders', label: 'African Leaders' },
                  { id: 'Fortune 50', label: 'Fortune 50' },
                  { id: 'Top Startups', label: 'Top Startups' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setKitFilter(tab.id)}
                  className={`px-2 py-1 rounded-md text-micro font-bold transition-colors ${
                    kitFilter === tab.id
                      ? 'bg-white text-zinc-950 font-bold'
                      : 'bg-surface-dark-3 text-gray-400 hover:text-white border border-white/5'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto space-y-4 custom-scrollbar pb-10">
          {brandKits.length === 0 && !isCreating ? (
            <div className="text-center text-gray-500 mt-10">
              <div className="w-16 h-16 rounded-full bg-surface-dark-3 flex items-center justify-center mx-auto mb-4">
                <Icons.Brand className="w-8 h-8 opacity-30" />
              </div>
              <h4 className="text-sm font-bold text-gray-300 mb-1">No Brand Kits</h4>
              <p className="text-xs max-w-[200px] mx-auto">
                Create a kit to save your brand colors, fonts, and logos for quick access.
              </p>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsCreating(true)}
                className="mt-4 text-emerald-400 font-bold hover:underline"
              >
                Create your first kit
              </Button>
            </div>
          ) : (
            brandKits
              .filter((kit) => {
                if (kitFilter === 'custom') {
                  if (kit.isDefault) {
                    return false;
                  }
                } else if (kitFilter !== 'all') {
                  if (kit.category !== kitFilter) {
                    return false;
                  }
                }
                if (kitSearch.trim()) {
                  const q = kitSearch.toLowerCase();
                  return (
                    kit.name.toLowerCase().includes(q) ||
                    (kit.domain && kit.domain.toLowerCase().includes(q)) ||
                    (kit.category && kit.category.toLowerCase().includes(q))
                  );
                }
                return true;
              })
              .map((kit) => (
                <div
                  key={kit.id}
                  data-testid={`brand-kit-item-${kit.name.toLowerCase().replace(/\s+/g, '-')}`}
                  className="bg-surface-dark-3 border border-gray-700 rounded-xl p-3 group relative hover:border-gray-600 transition-colors"
                >
                  <div className="flex justify-between items-start mb-3 gap-2">
                    <div className="flex flex-col items-start gap-1 min-w-0 flex-1">
                      <h4 className="font-bold text-sm text-white leading-tight break-words w-full">{kit.name}</h4>
                      {kit.category && (
                        <span className="text-micro font-bold px-1.5 py-0.5 rounded bg-white/5 text-gray-400 border border-white/10 shrink-0">
                          {kit.category}
                        </span>
                      )}
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <button
                        onClick={() => handleDuplicateKit(kit)}
                        className="text-gray-500 hover:text-brand-400 p-1"
                        title="Duplicate as Custom Kit"
                        aria-label="Duplicate Brand Kit"
                      >
                        <Icons.Copy className="w-3 h-3" />
                      </button>
                      <button
                        data-testid="export-brand-kit-btn"
                        onClick={() => handleExportKit(kit)}
                        className="text-gray-500 hover:text-white p-1"
                        title="Export Kit"
                        aria-label="Export Brand Kit"
                      >
                        <Icons.Download className="w-3 h-3" />
                      </button>
                      <button
                        data-testid="export-brand-kit-css-btn"
                        onClick={() => handleExportKitCss(kit)}
                        className="text-gray-500 hover:text-white p-1"
                        title="Export CSS Tokens"
                        aria-label="Export Brand Kit as CSS Tokens"
                      >
                        <Icons.Code className="w-3 h-3" />
                      </button>
                      <button
                        data-testid="delete-brand-kit-btn"
                        onClick={() => setConfirmDeleteKitId(kit.id)}
                        className="text-gray-500 hover:text-red-400 p-1"
                        title="Delete Kit"
                        aria-label="Delete Brand Kit"
                      >
                        <Icons.Trash className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  {/* Colors */}
                  <div data-testid="brand-colors-display" className="flex items-center gap-1.5 mb-3 flex-wrap">
                    {kit.colors.map((c, i) => (
                      <button
                        key={i}
                        onClick={() => {
                          if (selectedLayerIds.length > 0) {
                            selectedLayerIds.forEach((id) => updateLayer(id, { color: c } as any));
                            addToast(`Applied color ${c} to selected layer(s)`, 'success');
                          } else {
                            navigator.clipboard.writeText(c);
                            addToast(`Copied ${c} to clipboard`, 'info');
                          }
                        }}
                        className="w-5 h-5 rounded-full border border-white/10 shadow-sm cursor-pointer hover:scale-125 transition-transform"
                        style={{ backgroundColor: c }}
                        title={`Click to apply ${c} (or copy hex)`}
                      />
                    ))}
                    <button
                      data-testid="apply-brand-colors-btn"
                      onClick={() => {
                        onApplyBrandColors(kit.colors, kit.id);
                        setActiveBrandKit(kit.id);
                      }}
                      className={`ml-auto text-micro px-2.5 py-0.5 rounded-md border transition-colors font-bold ${activeBrandKitId === kit.id ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' : 'bg-white/10 hover:bg-white/20 text-zinc-100 border-white/15'}`}
                    >
                      {activeBrandKitId === kit.id ? 'Live' : 'Apply'}
                    </button>
                  </div>

                  {/* 1-Click Full Brand Restyle & Multi-Size Campaign Pack */}
                  <div className="grid grid-cols-2 gap-1.5 mb-3">
                    <button
                      type="button"
                      data-testid="restyle-artboard-brand-btn"
                      onClick={() => {
                        onApplyBrandColors(kit.colors, kit.id);
                        if (kit.fonts?.[0]) {
                          onApplyBrandFonts(kit.fonts[0], kit.fonts[1] || kit.fonts[0], kit.id);
                        }
                        setActiveBrandKit(kit.id);
                        addToast(`Restyled artboard with "${kit.name}" colors & typography.`, 'success');
                      }}
                      className="py-1.5 px-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-[10px] font-bold text-white transition-colors"
                    >
                      Restyle Artboard
                    </button>
                    <button
                      type="button"
                      data-testid="campaign-pack-resize-btn"
                      onClick={async () => {
                        const st = useStore.getState();
                        const current = st.artboards.find((a) => a.id === st.activeArtboardId);
                        if (!current) {
                          return;
                        }
                        const { fitAndMeasureTypographyLayers } =
                          await import('../../services/typographyFittingEngine');
                        const targets = [
                          { label: 'IG Post (1:1)', width: 1080, height: 1080 },
                          { label: 'IG Story (9:16)', width: 1080, height: 1920 },
                          { label: 'YouTube (16:9)', width: 1920, height: 1080 },
                        ];
                        const srcW = current.width || 1080;
                        const srcH = current.height || 1080;
                        let cursorX = (current.x || 0) + srcW + 120;
                        const newBoards = targets.map((t, idx) => {
                          const sx = t.width / srcW;
                          const sy = t.height / srcH;
                          const scale = Math.min(sx, sy);
                          const scaledLayers = structuredClone(current.layers || []).map((l: any) => ({
                            ...l,
                            id: `${l.id}_pack_${idx}_${Date.now()}`,
                            x: Math.round((l.x || 0) * sx),
                            y: Math.round((l.y || 0) * sy),
                            width: Math.round((l.width || 200) * (l.type === 'image' ? scale : sx)),
                            height: Math.round((l.height || 100) * (l.type === 'image' ? scale : sy)),
                            ...(l.type === 'text' && l.fontSize
                              ? { fontSize: Math.max(14, Math.round(l.fontSize * scale)) }
                              : {}),
                          }));
                          const fitted = fitAndMeasureTypographyLayers(scaledLayers, {
                            width: t.width,
                            height: t.height,
                          });
                          const board = {
                            id: `artboard_pack_${idx}_${Date.now()}`,
                            name: `${current.name || 'Design'} - ${t.label}`,
                            x: cursorX,
                            y: current.y || 0,
                            width: t.width,
                            height: t.height,
                            layers: fitted.layers,
                          };
                          cursorX += t.width + 120;
                          return board;
                        });
                        useStore.setState({ artboards: [...st.artboards, ...newBoards] });
                        addToast('Generated 3-size Campaign Pack (IG Post, Story, YouTube).', 'success');
                      }}
                      className="py-1.5 px-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[10px] font-bold text-gray-200 transition-colors"
                    >
                      3-Size Pack
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 mt-1.5">
                    <button
                      type="button"
                      data-testid="auto-skin-all-artboards-btn"
                      onClick={() => handleAutoSkinAllArtboards(kit)}
                      className="py-1.5 px-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/40 text-[10px] font-black text-emerald-200 transition-colors cursor-pointer"
                      title="Apply this Brand Kit's logo, fonts, and brand colors cleanly across every artboard in your project"
                    >
                      Auto-Skin All ({artboards.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const st = useStore.getState();
                        st.saveToHistory?.();
                        const bg = kit.colors[1] || '#0B0D14';
                        const accent = kit.colors[0] || '#7C3AED';
                        const headingFont = kit.fonts[0] || 'Space Grotesk';
                        const bodyFont = kit.fonts[1] || 'Inter';
                        const swatchW = Math.floor(
                          (936 - (kit.colors.length - 1) * 16) / Math.max(1, kit.colors.length)
                        );
                        const sheetLayers: any[] = [
                          {
                            id: uuidv4(),
                            type: 'rectangle',
                            name: 'Accent Bar',
                            x: 72,
                            y: 72,
                            width: 936,
                            height: 6,
                            color: accent,
                            cornerRadius: 3,
                            rotation: 0,
                            opacity: 1,
                            visible: true,
                            locked: false,
                          },
                          {
                            id: uuidv4(),
                            type: 'text',
                            name: 'Sheet Eyebrow',
                            text: `BRAND IDENTITY GUIDELINES  •  ${(kit.category || 'CUSTOM').toUpperCase()}`,
                            x: 72,
                            y: 98,
                            width: 936,
                            height: 32,
                            fontSize: 18,
                            fontFamily: bodyFont,
                            fontWeight: '700',
                            letterSpacing: 5,
                            color: accent,
                            textAlign: 'left',
                            rotation: 0,
                            opacity: 1,
                            visible: true,
                            locked: false,
                          },
                          {
                            id: uuidv4(),
                            type: 'text',
                            name: 'Brand Name',
                            text: kit.name.toUpperCase(),
                            x: 72,
                            y: 138,
                            width: 936,
                            height: 96,
                            fontSize: 78,
                            fontFamily: headingFont,
                            fontWeight: '900',
                            letterSpacing: -2,
                            color: '#FFFFFF',
                            textAlign: 'left',
                            rotation: 0,
                            opacity: 1,
                            visible: true,
                            locked: false,
                          },
                          {
                            id: uuidv4(),
                            type: 'text',
                            name: 'Palette Heading',
                            text: 'COLOR SYSTEM',
                            x: 72,
                            y: 274,
                            width: 936,
                            height: 30,
                            fontSize: 18,
                            fontFamily: bodyFont,
                            fontWeight: '800',
                            letterSpacing: 4,
                            color: '#9CA3AF',
                            textAlign: 'left',
                            rotation: 0,
                            opacity: 1,
                            visible: true,
                            locked: false,
                          },
                          ...kit.colors.flatMap((hex, idx) => [
                            {
                              id: uuidv4(),
                              type: 'rectangle',
                              name: `Swatch ${idx + 1}`,
                              x: 72 + idx * (swatchW + 16),
                              y: 316,
                              width: swatchW,
                              height: 180,
                              color: hex,
                              cornerRadius: 14,
                              stroke: { color: '#FFFFFF', width: 1, style: 'solid' },
                              rotation: 0,
                              opacity: 1,
                              visible: true,
                              locked: false,
                            },
                            {
                              id: uuidv4(),
                              type: 'text',
                              name: `Hex ${idx + 1}`,
                              text: hex.toUpperCase(),
                              x: 72 + idx * (swatchW + 16),
                              y: 508,
                              width: swatchW,
                              height: 28,
                              fontSize: 18,
                              fontFamily: 'Inter',
                              fontWeight: '700',
                              color: '#E5E7EB',
                              textAlign: 'center',
                              rotation: 0,
                              opacity: 1,
                              visible: true,
                              locked: false,
                            },
                          ]),
                          {
                            id: uuidv4(),
                            type: 'text',
                            name: 'Type Heading',
                            text: 'TYPOGRAPHY SPECIMEN',
                            x: 72,
                            y: 590,
                            width: 936,
                            height: 30,
                            fontSize: 18,
                            fontFamily: bodyFont,
                            fontWeight: '800',
                            letterSpacing: 4,
                            color: '#9CA3AF',
                            textAlign: 'left',
                            rotation: 0,
                            opacity: 1,
                            visible: true,
                            locked: false,
                          },
                          {
                            id: uuidv4(),
                            type: 'text',
                            name: 'Heading Specimen',
                            text: `Aa Bb Cc  —  ${headingFont}`,
                            x: 72,
                            y: 636,
                            width: 936,
                            height: 74,
                            fontSize: 56,
                            fontFamily: headingFont,
                            fontWeight: '900',
                            color: '#FFFFFF',
                            textAlign: 'left',
                            rotation: 0,
                            opacity: 1,
                            visible: true,
                            locked: false,
                          },
                          {
                            id: uuidv4(),
                            type: 'text',
                            name: 'Body Specimen',
                            text: `Body Copy (${bodyFont}): Designed for high-contrast clarity across social, web, and print deliverables.`,
                            x: 72,
                            y: 734,
                            width: 936,
                            height: 70,
                            fontSize: 24,
                            fontFamily: bodyFont,
                            fontWeight: '500',
                            color: '#D1D5DB',
                            textAlign: 'left',
                            rotation: 0,
                            opacity: 1,
                            visible: true,
                            locked: false,
                          },
                          {
                            id: uuidv4(),
                            type: 'rectangle',
                            name: 'CTA Sample',
                            x: 72,
                            y: 860,
                            width: 320,
                            height: 70,
                            color: accent,
                            cornerRadius: 35,
                            rotation: 0,
                            opacity: 1,
                            visible: true,
                            locked: false,
                          },
                          {
                            id: uuidv4(),
                            type: 'text',
                            name: 'CTA Sample Text',
                            text: 'PRIMARY ACTION',
                            x: 72,
                            y: 882,
                            width: 320,
                            height: 30,
                            fontSize: 20,
                            fontFamily: headingFont,
                            fontWeight: '900',
                            letterSpacing: 2,
                            color: '#FFFFFF',
                            textAlign: 'center',
                            rotation: 0,
                            opacity: 1,
                            visible: true,
                            locked: false,
                          },
                        ];
                        const maxX = Math.max(0, ...st.artboards.map((a: any) => (a.x || 0) + (a.width || 1080)));
                        const newBoardId = `brand_sheet_${Date.now()}`;
                        useStore.setState({
                          artboards: [
                            ...st.artboards,
                            {
                              id: newBoardId,
                              name: `${kit.name} — Brand Guidelines`,
                              x: maxX + 120,
                              y: 0,
                              width: 1080,
                              height: 1080,
                              backgroundColor: bg,
                              layers: sheetLayers,
                            },
                          ],
                          activeArtboardId: newBoardId,
                          selectedLayerIds: [],
                        });
                        addToast(`Generated 1080x1080 Brand Style Sheet for ${kit.name}`, 'success');
                      }}
                      className="py-1.5 px-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[10px] font-bold text-gray-200 transition-colors cursor-pointer"
                    >
                      Brand Sheet
                    </button>
                  </div>

                  {/* Typography */}
                  <div
                    data-testid="brand-fonts-display"
                    className="bg-surface-dark-4 rounded-xl p-2 mb-3 border border-gray-800"
                  >
                    <div className="flex justify-between items-center border-b border-gray-700 pb-1 mb-1">
                      <div className="flex items-center gap-2">
                        <span className="text-micro font-bold text-gray-500 uppercase">Typography</span>
                        {activeBrandKitId === kit.id && (
                          <div className="w-1 h-1 rounded-full bg-emerald-500 animate-pulse" />
                        )}
                      </div>
                      <button
                        data-testid="apply-brand-fonts-btn"
                        onClick={() => onApplyBrandFonts(kit.fonts[0], kit.fonts[1], kit.id)}
                        className="text-micro px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-zinc-100 font-semibold transition-colors"
                      >
                        Apply
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <span className="text-micro text-gray-500 block">Aa</span>
                        <span
                          className="text-micro font-medium text-white truncate block"
                          style={{ fontFamily: kit.fonts[0] }}
                        >
                          {kit.fonts[0]}
                        </span>
                      </div>
                      <div>
                        <span className="text-micro text-gray-500 block">Aa</span>
                        <span
                          className="text-micro font-medium text-white truncate block"
                          style={{ fontFamily: kit.fonts[1] }}
                        >
                          {kit.fonts[1]}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Brand Logos */}
                  {kit.logos && kit.logos.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-micro font-bold text-gray-500 uppercase">
                          Logos ({kit.logos.length})
                        </label>
                        <span className="text-[10px] text-gray-500">Click to place on canvas</span>
                      </div>
                      <div className="grid grid-cols-4 gap-2">
                        {kit.logos.map((logo, i) => {
                          let assetLabel = i === 0 ? 'Primary' : `Logo ${i + 1}`;
                          if (logo.includes('cdn.simpleicons.org') && logo.endsWith('/FFFFFF')) {
                            assetLabel = 'White';
                          } else if (logo.includes('cdn.simpleicons.org')) {
                            assetLabel = 'Vector';
                          } else if (logo.includes('theme=dark')) {
                            assetLabel = 'Dark';
                          } else if (logo.includes('greyscale=true')) {
                            assetLabel = 'Mono';
                          } else if (logo.includes('google.com/s2/favicons')) {
                            assetLabel = 'Icon';
                          }
                          const isDarkSurface = assetLabel === 'Dark' || assetLabel === 'White';
                          return (
                            <button
                              key={i}
                              type="button"
                              onClick={() => onAddLogoToCanvas(logo, { label: `${kit.name} ${assetLabel} Logo` })}
                              className="group relative aspect-square rounded-lg border border-gray-700/80 bg-neutral-900 flex flex-col overflow-hidden hover:border-brand-500 transition-all"
                              title={`Add ${kit.name} ${assetLabel} Logo to canvas`}
                              aria-label={`Add ${kit.name} ${assetLabel} Logo to canvas`}
                            >
                              <div
                                className={`flex-1 w-full flex items-center justify-center p-2 overflow-hidden ${
                                  isDarkSurface ? 'bg-neutral-900' : 'bg-white/90'
                                }`}
                              >
                                <img
                                  src={logo}
                                  alt={`${kit.name} ${assetLabel} logo`}
                                  className="max-w-full max-h-full object-contain pointer-events-none"
                                />
                              </div>
                              <span className="w-full py-0.5 bg-neutral-900/95 text-[9px] font-medium text-gray-300 group-hover:text-white truncate text-center leading-tight">
                                {assetLabel}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              ))
          )}

          {/* Design-System Guardrails & Product Cutout Vault for active Brand Kit */}
          {activeKit && (
            <div
              data-testid="brand-guardrails-section"
              className="mt-4 p-3 rounded-2xl bg-surface-dark-3 border border-white/10 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-white">
                    Design-System Guardrails
                  </h4>
                  <p className="text-micro text-gray-400">Active kit: {activeKit.name}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const activeBoard = artboards.find((a) => a.id === activeArtboardId) || artboards[0];
                    if (!activeBoard) {
                      addToast?.('No active artboard to audit.', 'warning');
                      return;
                    }
                    const preAudit = auditArtboardAgainstBrandKit(activeBoard, activeKit);
                    if (preAudit.passed) {
                      addToast?.('Artboard passes all Brand Kit guardrails (100/100).', 'success');
                      return;
                    }
                    const { artboard: repaired, violations } = enforceBrandKitGuardrails(activeBoard, activeKit);
                    saveToHistory?.();
                    useStore.setState({
                      artboards: artboards.map((b) => (b.id === activeBoard.id ? repaired : b)),
                    });
                    const autoCount = violations.filter((v) => v.autoRepaired).length;
                    const manualCount = violations.length - autoCount;
                    addToast?.(
                      `Guardrails applied: ${autoCount} auto-repaired${manualCount > 0 ? `, ${manualCount} copy rule warning(s)` : ''}.`,
                      manualCount > 0 ? 'warning' : 'success'
                    );
                  }}
                  className="px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/30 text-micro font-semibold text-cyan-100 transition-colors"
                >
                  Enforce Guardrails
                </button>
              </div>

              <div className="space-y-2">
                <div>
                  <label className="text-micro font-bold text-gray-500 uppercase block mb-1">Brand Voice</label>
                  <input
                    type="text"
                    value={activeKit.brandVoice || ''}
                    onChange={(e) => onUpdateBrandKit(activeKit.id, { brandVoice: e.target.value })}
                    placeholder="e.g. Minimalist editorial luxury, concise headlines"
                    className="w-full bg-surface-dark-4 border border-gray-700 rounded-xl px-2.5 py-1.5 text-xs text-white outline-none focus:border-cyan-400/50"
                  />
                </div>

                <div>
                  <label className="text-micro font-bold text-gray-500 uppercase block mb-1">
                    Forbidden Words (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={(activeKit.forbiddenWords || []).join(', ')}
                    onChange={(e) =>
                      onUpdateBrandKit(activeKit.id, {
                        forbiddenWords: e.target.value
                          .split(',')
                          .map((w) => w.trim())
                          .filter(Boolean),
                      })
                    }
                    placeholder="cheap, discount, clearance"
                    className="w-full bg-surface-dark-4 border border-gray-700 rounded-xl px-2.5 py-1.5 text-xs text-white outline-none focus:border-cyan-400/50"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-micro font-bold text-gray-500 uppercase block mb-1">Forbidden Colors</label>
                    <input
                      type="text"
                      value={(activeKit.forbiddenColors || []).join(', ')}
                      onChange={(e) =>
                        onUpdateBrandKit(activeKit.id, {
                          forbiddenColors: e.target.value
                            .split(',')
                            .map((c) => c.trim())
                            .filter(Boolean),
                        })
                      }
                      placeholder="#00ff00, #ff00ff"
                      className="w-full bg-surface-dark-4 border border-gray-700 rounded-xl px-2.5 py-1.5 text-xs text-white outline-none focus:border-cyan-400/50 font-mono"
                    />
                  </div>

                  <div>
                    <label className="text-micro font-bold text-gray-500 uppercase block mb-1">
                      Locked Logo Safe Zone
                    </label>
                    <select
                      aria-label="Locked logo safe zone corner"
                      value={activeKit.logoSafeZone?.corner || ''}
                      onChange={(e) => {
                        const corner = e.target.value as '' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
                        onUpdateBrandKit(activeKit.id, {
                          logoSafeZone: corner ? { corner, paddingPx: 32, maxWidthRatio: 0.2 } : undefined,
                        });
                      }}
                      className="w-full bg-surface-dark-4 border border-gray-700 rounded-xl px-2 py-1.5 text-xs text-white outline-none focus:border-cyan-400/50"
                    >
                      <option value="">None</option>
                      <option value="top-left">Top Left</option>
                      <option value="top-right">Top Right</option>
                      <option value="bottom-left">Bottom Left</option>
                      <option value="bottom-right">Bottom Right</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Product Cutout Vault */}
              <div className="pt-2 border-t border-white/10 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-micro font-bold text-gray-400 uppercase">
                    Product Cutout Vault ({activeKit.productCutouts?.length || 0})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const activeBoard = artboards.find((a) => a.id === activeArtboardId) || artboards[0];
                      const selectedImg = activeBoard?.layers.find(
                        (l) => selectedLayerIds.includes(l.id) && l.type === 'image' && (l as any).src
                      ) as any;
                      if (!selectedImg) {
                        addToast?.('Select a product/cutout image layer on canvas first.', 'warning');
                        return;
                      }
                      const nextCutouts = [
                        ...(activeKit.productCutouts || []),
                        {
                          id: `cut_${Date.now()}`,
                          name: selectedImg.name || 'Product Cutout',
                          src: selectedImg.src,
                        },
                      ];
                      onUpdateBrandKit(activeKit.id, { productCutouts: nextCutouts });
                      addToast?.(`Saved "${selectedImg.name || 'Product Cutout'}" to Brand Vault.`, 'success');
                    }}
                    className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-micro font-semibold text-gray-200 transition-colors"
                  >
                    Save Selected Image
                  </button>
                </div>

                {activeKit.productCutouts && activeKit.productCutouts.length > 0 ? (
                  <div className="grid grid-cols-3 gap-2">
                    {activeKit.productCutouts.map((cutout) => {
                      const isLocked = lockedProductReference?.src === cutout.src;
                      return (
                        <div
                          key={cutout.id}
                          className={`rounded-lg border bg-black/30 p-1.5 flex flex-col items-center gap-1 transition-colors ${
                            isLocked ? 'border-emerald-400/60 bg-emerald-500/10' : 'border-white/10'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => onAddLogoToCanvas(cutout.src)}
                            className="w-full flex flex-col items-center gap-1 hover:opacity-90"
                            title={`Insert ${cutout.name}`}
                          >
                            <img
                              src={cutout.src}
                              alt={cutout.name}
                              className="w-full h-11 object-contain pointer-events-none"
                            />
                            <span className="text-micro text-gray-300 truncate w-full text-center">{cutout.name}</span>
                          </button>
                          <button
                            type="button"
                            data-testid="lock-product-cutout-btn"
                            aria-pressed={isLocked}
                            onClick={() => {
                              if (isLocked) {
                                clearLockedProductReference?.();
                              } else {
                                pinProductReference?.({
                                  id: `lock_${cutout.id}`,
                                  name: cutout.name,
                                  src: cutout.src,
                                  preservePackagingLabels: true,
                                });
                              }
                            }}
                            className={`w-full py-0.5 rounded text-micro font-bold uppercase tracking-wider transition-colors ${
                              isLocked
                                ? 'bg-emerald-500 text-black'
                                : 'bg-white/5 hover:bg-white/15 text-gray-300 hover:text-white'
                            }`}
                          >
                            {isLocked ? 'Locked Ref' : 'Lock Ref'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-micro text-gray-500">
                    Select any RGBA cutout or product photo on canvas and click Save Selected Image.
                  </p>
                )}
              </div>

              {/* EvoDesign 3-Tier Brand Brain Memory */}
              <div
                data-testid="brand-brain-card"
                className="p-3 rounded-xl bg-surface-dark-3/70 border border-white/10 space-y-2 mt-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-semibold text-zinc-100">EvoDesign Brand Brain</div>
                    <div className="text-[10px] text-zinc-400">
                      {learnedBrandRules.length === 0
                        ? 'Learns your typography, alignment, and palette preferences after 3+ edits.'
                        : `${learnedBrandRules.length} learned rule(s) active for future AI generations.`}
                    </div>
                  </div>
                  {learnedBrandRules.length > 0 && (
                    <button
                      type="button"
                      data-testid="reset-brand-brain-btn"
                      onClick={() => {
                        resetBrandBrainMemory(activeKit?.id || activeKit?.name);
                        setBrainRefreshTick((t) => t + 1);
                        addToast?.('Brand Brain memory reset for a fresh creative start.', 'info');
                      }}
                      className="px-2 py-1 rounded-lg text-[10px] font-medium bg-white/[0.05] text-zinc-200 border border-white/15 hover:bg-white/10 cursor-pointer shrink-0"
                    >
                      Fresh Reset
                    </button>
                  )}
                </div>
                {learnedBrandRules.length > 0 && (
                  <div className="space-y-1">
                    {learnedBrandRules.slice(0, 4).map((rule) => (
                      <div
                        key={rule.id}
                        className="text-[10px] text-zinc-200 px-2 py-1.5 rounded-lg bg-black/30 border border-white/10 flex items-center justify-between gap-2"
                      >
                        <span className="truncate">{rule.summary}</span>
                        <span className="font-mono text-[9.5px] text-emerald-300 shrink-0">{rule.confirmations}x</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Delete Brand Kit Confirmation Dialog */}
      <AnimatePresence>
        {confirmDeleteKitId && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-modal flex items-center justify-center p-6"
            onClick={() => setConfirmDeleteKitId(null)}
          >
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="relative bg-surface-dark-2 border border-white/10 rounded-2xl p-6 w-full max-w-[280px] shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-red-500/10 flex items-center justify-center">
                  <Icons.Trash className="w-5 h-5 text-red-500" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-white">Delete Brand Kit?</h4>
                  <p className="text-[11px] text-gray-400">This action cannot be undone.</p>
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  aria-label="Cancel delete"
                  onClick={() => setConfirmDeleteKitId(null)}
                  className="flex-1 py-2.5 text-xs font-bold text-gray-400 hover:text-white hover:bg-white/5 rounded-xl transition-all"
                >
                  Cancel
                </button>
                <button
                  aria-label="Confirm delete"
                  onClick={() => {
                    onDeleteBrandKit(confirmDeleteKitId);
                    setConfirmDeleteKitId(null);
                  }}
                  className="flex-1 py-2.5 text-xs font-bold text-white bg-red-500 hover:bg-red-400 rounded-xl transition-all"
                >
                  Delete
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
export default function BrandPanelWrapped() {
  return (
    <PanelErrorBoundary panelName="Brand">
      <BrandPanel />
    </PanelErrorBoundary>
  );
}
