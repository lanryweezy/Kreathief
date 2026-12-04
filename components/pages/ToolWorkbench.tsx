import React, { useEffect, useRef, useState } from 'react';
import { Icons } from '../../constants';
import { FeaturePageData } from '../../data/featuresData';
import { useStore } from '../../store/useStore';
import { Layer, CanvasSize } from '../../types';
import { validateUploadFile } from '../../utils/uploadValidation';
import { parsePsdToLayers } from '../../services/psdService';
import { hexToRGB, rgbToHex, rgbToCMYK, isWithinCMYKGamut, getClosestCMYKSafeColor } from '../../utils/colorUtils';
import { colorManagement, type StandardCmykProfileId } from '../../services/colorManagement';
import { Button } from '../Button';

interface ToolWorkbenchProps {
  feature: FeaturePageData;
  onLaunchEditor: (customTool?: string) => void;
}

const PRINT_FORMATS: { id: string; label: string; size: CanvasSize }[] = [
  {
    id: 'card',
    label: 'Business Card (3.5 x 2 in · 300 DPI)',
    size: { width: 1050, height: 600, name: 'Business Card' },
  },
  { id: 'a4', label: 'A4 Flyer (2480 x 3508 · 300 DPI)', size: { width: 2480, height: 3508, name: 'A4 Print' } },
  { id: 'a3', label: 'A3 Poster (3508 x 4961 · 300 DPI)', size: { width: 3508, height: 4961, name: 'A3 Poster' } },
];

export const ToolWorkbench: React.FC<ToolWorkbenchProps> = ({ feature, onLaunchEditor }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  // PSD workbench state
  const [parsedPsdLayers, setParsedPsdLayers] = useState<Layer[] | null>(null);
  const [psdFileName, setPsdFileName] = useState<string>('');

  // Image upload workbench state
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string>('');
  const [uploadedDims, setUploadedDims] = useState<{ w: number; h: number } | null>(null);

  // CMYK workbench state
  const [selectedPrintId, setSelectedPrintId] = useState<string>('card');
  const [testHex, setTestHex] = useState<string>('#8B5CF6');
  const [cmykProfile, setCmykProfile] = useState<StandardCmykProfileId>(() => {
    const active = colorManagement.getActiveProfileName();
    return active === 'SWOP' || active === 'GRACoL' || active === 'FOGRA39' ? active : 'FOGRA39';
  });
  const [iccStatus, setIccStatus] = useState(() => colorManagement.getStatus());

  // Prompt / Brand workbench state
  const [brandUrl, setBrandUrl] = useState<string>('');
  const [briefPrompt, setBriefPrompt] = useState<string>('');

  const isPsdTool = feature.slug === 'psd-editor-online' || feature.editorToolParam === 'psd';
  const isCmykTool = feature.slug === 'cmyk-print-pdf' || feature.editorToolParam === 'cmyk-pdf';

  useEffect(() => {
    if (!isCmykTool) {
      return;
    }
    const unsubscribe = colorManagement.subscribe(() => {
      setIccStatus(colorManagement.getStatus());
    });
    void colorManagement.loadStandardProfile(cmykProfile);
    return unsubscribe;
  }, [isCmykTool, cmykProfile]);
  const isPromptTool =
    feature.slug === 'ai-brand-poster-maker' ||
    feature.slug === 'ai-image-generator' ||
    feature.editorToolParam === 'poster-maker' ||
    feature.editorToolParam === 'ai_generate';

  const handlePsdFile = async (file: File) => {
    setErrorMsg(null);
    setStatusMsg(null);
    setIsProcessing(true);
    try {
      const check = await validateUploadFile(file, 'psd');
      if (!check.valid) {
        setErrorMsg(check.error || 'Invalid PSD file.');
        return;
      }
      const buffer = await file.arrayBuffer();
      const layers = await parsePsdToLayers(buffer);
      setParsedPsdLayers(layers);
      setPsdFileName(file.name);
      setStatusMsg(`Parsed ${layers.length} editable layer${layers.length === 1 ? '' : 's'} from ${file.name}.`);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not parse PSD file.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleImageFile = async (file: File) => {
    setErrorMsg(null);
    setStatusMsg(null);
    setIsProcessing(true);
    try {
      const check = await validateUploadFile(file, 'image');
      if (!check.valid) {
        setErrorMsg(check.error || 'Unsupported or unsafe image file.');
        return;
      }
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.readAsDataURL(file);
      });
      setUploadedPreviewUrl(dataUrl);
      setUploadedFileName(file.name);
      if (check.width && check.height) {
        setUploadedDims({ w: check.width, h: check.height });
      } else {
        setUploadedDims(null);
      }
      setStatusMsg(`Ready: ${file.name}${check.width && check.height ? ` (${check.width} x ${check.height}px)` : ''}`);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load image.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleOpenPsdInStudio = async () => {
    if (!parsedPsdLayers || parsedPsdLayers.length === 0) {
      onLaunchEditor('psd');
      return;
    }
    const store = useStore.getState();
    await store.createProject(psdFileName.replace(/\.psd$/i, '') || 'PSD Import', {
      width: 1080,
      height: 1080,
      name: 'PSD Import',
    });
    store.addLayers(parsedPsdLayers);
    onLaunchEditor('psd');
  };

  const handleOpenImageInStudio = async () => {
    if (!uploadedPreviewUrl) {
      onLaunchEditor();
      return;
    }
    const store = useStore.getState();
    const w = uploadedDims?.w ? Math.min(2000, Math.max(400, uploadedDims.w)) : 1080;
    const h = uploadedDims?.h ? Math.min(2000, Math.max(400, uploadedDims.h)) : 1080;
    await store.createProject(uploadedFileName.replace(/\.[^.]+$/, '') || feature.title, {
      width: w,
      height: h,
      name: 'Uploaded Artwork',
    });
    store.addImageLayer(uploadedPreviewUrl, uploadedFileName || 'Uploaded Image');
    onLaunchEditor();
  };

  const handleOpenCmykInStudio = async () => {
    const preset = PRINT_FORMATS.find((f) => f.id === selectedPrintId) || PRINT_FORMATS[0];
    const store = useStore.getState();
    await store.createProject(preset.size.name, preset.size);
    store.setCmykSoftProof?.(true);
    onLaunchEditor('cmyk-pdf');
  };

  const handleOpenPromptInStudio = () => {
    const store = useStore.getState();
    const combined = [brandUrl ? `Brand URL: ${brandUrl.trim()}` : '', briefPrompt.trim()].filter(Boolean).join(' — ');
    if (combined) {
      store.setPrompt?.(combined);
    }
    onLaunchEditor();
  };

  // Compute live CMYK metrics when on CMYK tool (using LittleCMS2 WASM ICC when loaded)
  const safeHex = /^#[0-9a-fA-F]{6}$/.test(testHex) ? testHex : '#8B5CF6';
  const rgb = hexToRGB(safeHex);
  const iccCheck = colorManagement.isIccActive() ? colorManagement.checkGamutRgb(rgb.r, rgb.g, rgb.b) : null;
  const cmyk = iccCheck ? iccCheck.cmyk : rgbToCMYK(rgb.r, rgb.g, rgb.b);
  const inGamut = iccCheck ? iccCheck.inGamut : isWithinCMYKGamut(safeHex);
  const closestCmykHex = iccCheck
    ? rgbToHex(iccCheck.proofedRgb.r, iccCheck.proofedRgb.g, iccCheck.proofedRgb.b)
    : getClosestCMYKSafeColor(safeHex);

  return (
    <div
      data-testid="tool-workbench"
      className="mb-6 rounded-xl bg-surface-dark-1 border border-hairline p-4 sm:p-5 flex flex-col gap-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-content-primary">Live Assignment Workbench</p>
          <p className="text-micro text-content-secondary">
            {isPsdTool
              ? 'Drop a .psd file to inspect and edit its layers locally in your browser.'
              : isCmykTool
                ? 'Configure print dimensions and test any hex colour for CMYK gamut accuracy.'
                : isPromptTool
                  ? 'Enter your brand URL or design brief to launch directly into the Studio.'
                  : 'Upload your own image to start immediately inside this tool.'}
          </p>
        </div>
        <span className="px-2.5 py-1 rounded-md bg-surface-dark-3 border border-hairline text-micro font-medium text-brand-400">
          Runs in Browser
        </span>
      </div>

      {isPsdTool && (
        <div className="flex flex-col gap-3">
          <input
            ref={fileInputRef}
            type="file"
            accept=".psd"
            data-testid="workbench-psd-input"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                void handlePsdFile(f);
              }
            }}
          />
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="primary"
              size="sm"
              loading={isProcessing}
              onClick={() => fileInputRef.current?.click()}
            >
              Select .PSD File
            </Button>
            {parsedPsdLayers && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                data-testid="workbench-open-psd-studio"
                onClick={handleOpenPsdInStudio}
              >
                Edit {parsedPsdLayers.length} Layers in Studio
              </Button>
            )}
          </div>
          {parsedPsdLayers && (
            <div
              data-testid="workbench-psd-layers"
              className="rounded-lg bg-surface-dark-2 border border-hairline p-3 max-h-40 overflow-y-auto space-y-1.5"
            >
              {parsedPsdLayers.slice(0, 12).map((l, idx) => (
                <div key={l.id || idx} className="flex items-center justify-between text-micro text-content-secondary">
                  <span className="truncate font-medium text-content-primary">{l.name || `Layer ${idx + 1}`}</span>
                  <span className="uppercase text-content-tertiary ml-2 shrink-0">{l.type}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {isCmykTool && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
          <div className="space-y-2.5">
            <label className="block text-micro font-semibold text-content-secondary">Print Artboard Format</label>
            <div className="grid gap-1.5">
              {PRINT_FORMATS.map((fmt) => (
                <button
                  key={fmt.id}
                  type="button"
                  onClick={() => setSelectedPrintId(fmt.id)}
                  className={`text-left px-3 py-2 rounded-lg border text-xs transition-colors ${
                    selectedPrintId === fmt.id
                      ? 'bg-brand-600/20 border-brand-500 text-content-primary font-semibold'
                      : 'bg-surface-dark-2 border-hairline text-content-secondary hover:border-hairline-strong'
                  }`}
                >
                  {fmt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-lg bg-surface-dark-2 border border-hairline p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <label htmlFor="cmyk-hex-input" className="text-micro font-semibold text-content-secondary">
                  Test Brand Hex for CMYK Gamut
                </label>
                <select
                  aria-label="Test CMYK ICC profile"
                  value={cmykProfile}
                  onChange={(e) => setCmykProfile(e.target.value as StandardCmykProfileId)}
                  className="px-2 py-0.5 rounded bg-surface-dark-3 border border-hairline text-[10px] font-semibold text-content-primary outline-none focus:border-brand-500"
                >
                  <option value="FOGRA39">FOGRA39</option>
                  <option value="SWOP">SWOP</option>
                  <option value="GRACoL">GRACoL</option>
                </select>
                <span className="px-1.5 py-0.5 rounded bg-surface-dark-3 text-[9px] font-mono text-content-secondary">
                  {iccStatus.isLoading
                    ? 'Loading ICC...'
                    : iccStatus.engine === 'lcms2-wasm'
                      ? 'LittleCMS2 ICC'
                      : 'Approx'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={safeHex}
                  onChange={(e) => setTestHex(e.target.value)}
                  aria-label="Pick hex colour"
                  className="w-7 h-7 rounded border border-hairline bg-transparent cursor-pointer"
                />
                <input
                  id="cmyk-hex-input"
                  data-testid="cmyk-hex-input"
                  type="text"
                  value={testHex}
                  onChange={(e) => setTestHex(e.target.value)}
                  className="w-24 px-2 py-1 rounded bg-surface-dark-3 border border-hairline text-xs font-mono text-content-primary"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-micro">
              <span className="font-mono text-content-secondary">
                C:{cmyk.c}% M:{cmyk.m}% Y:{cmyk.y}% K:{cmyk.k}%
                {iccCheck ? ` · TAC:${iccCheck.tac}% · dE:${iccCheck.deltaE.toFixed(1)}` : ''}
              </span>
              <span
                data-testid="cmyk-gamut-status"
                className={`px-2 py-0.5 rounded font-semibold ${
                  inGamut ? 'bg-success/15 text-success-light' : 'bg-warning/15 text-warning-light'
                }`}
              >
                {inGamut ? 'In CMYK Gamut' : `Out of Gamut -> ${closestCmykHex}`}
              </span>
            </div>

            <Button
              type="button"
              variant="primary"
              size="sm"
              data-testid="workbench-open-cmyk-studio"
              onClick={handleOpenCmykInStudio}
              className="w-full"
            >
              Open Print Artboard with CMYK Soft-Proof
            </Button>
          </div>
        </div>
      )}

      {isPromptTool && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div>
            <label htmlFor="workbench-brand-url" className="block text-micro font-medium text-content-secondary mb-1">
              Brand Website URL (Optional)
            </label>
            <input
              id="workbench-brand-url"
              type="url"
              value={brandUrl}
              onChange={(e) => setBrandUrl(e.target.value)}
              placeholder="https://yourbrand.com"
              className="w-full px-3 py-2 rounded-xl bg-surface-dark-2 border border-hairline text-xs text-content-primary placeholder:text-content-tertiary focus:outline-none focus:border-brand-500"
            />
          </div>
          <div>
            <label
              htmlFor="workbench-brief-prompt"
              className="block text-micro font-medium text-content-secondary mb-1"
            >
              Poster / Design Brief
            </label>
            <input
              id="workbench-brief-prompt"
              data-testid="workbench-brief-prompt"
              type="text"
              value={briefPrompt}
              onChange={(e) => setBriefPrompt(e.target.value)}
              placeholder="e.g. Summer sneaker drop poster, bold headline"
              className="w-full px-3 py-2 rounded-xl bg-surface-dark-2 border border-hairline text-xs text-content-primary placeholder:text-content-tertiary focus:outline-none focus:border-brand-500"
            />
          </div>
          <Button
            type="button"
            variant="primary"
            size="md"
            data-testid="workbench-launch-brief"
            onClick={handleOpenPromptInStudio}
          >
            Start in Studio
          </Button>
        </div>
      )}

      {!isPsdTool && !isCmykTool && !isPromptTool && (
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
            data-testid="workbench-image-input"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                void handleImageFile(f);
              }
            }}
          />
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="primary"
              size="sm"
              loading={isProcessing}
              onClick={() => fileInputRef.current?.click()}
            >
              <Icons.Image className="w-3.5 h-3.5 mr-1.5" />
              Upload Your Image
            </Button>
            {uploadedPreviewUrl && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                data-testid="workbench-open-image-studio"
                onClick={handleOpenImageInStudio}
              >
                Open Uploaded Image in Studio
              </Button>
            )}
          </div>
          {uploadedPreviewUrl && (
            <img
              src={uploadedPreviewUrl}
              alt={uploadedFileName || 'Uploaded preview'}
              className="w-12 h-12 rounded-lg object-cover border border-hairline"
            />
          )}
        </div>
      )}

      {statusMsg && <p className="text-micro text-success-light font-medium">{statusMsg}</p>}
      {errorMsg && (
        <p className="text-micro text-error-light font-medium" role="alert">
          {errorMsg}
        </p>
      )}
    </div>
  );
};
