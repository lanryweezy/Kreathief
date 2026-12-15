import React, { useMemo, useRef, useState } from 'react';
import { Icons } from '../../constants';
import { Button } from '../Button';
import { validateUploadFile } from '../../utils/uploadValidation';
import { buildHeadTagsSnippet, generateAppIconLaunchPackZip } from '../../utils/appIconPackGenerator';
import { downloadBlob } from '../../services/exportService';

interface AppIconWorkbenchProps {
  onLaunchEditor: (customTool?: string) => void;
}

const STUDIO_BG_SWATCHES = [
  { label: 'Obsidian', start: '#0f172a', end: '#1e1b4b', gradient: true },
  { label: 'Violet', start: '#4f46e5', end: '#9333ea', gradient: true },
  { label: 'Emerald', start: '#065f46', end: '#10b981', gradient: true },
  { label: 'Coral', start: '#e11d48', end: '#f97316', gradient: true },
  { label: 'Carbon', start: '#111114', end: '#111114', gradient: false },
  { label: 'Paper', start: '#f8fafc', end: '#f8fafc', gradient: false },
];

export const AppIconWorkbench: React.FC<AppIconWorkbenchProps> = ({ onLaunchEditor }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [sourceUrl, setSourceUrl] = useState<string>('/logo.svg');
  const [sourceFileName, setSourceFileName] = useState<string>('kreathief-sample.svg');
  const [appName, setAppName] = useState<string>('Kreathief');
  const [tagline, setTagline] = useState<string>('AI-native graphic design studio');
  const [bgStart, setBgStart] = useState<string>('#0f172a');
  const [bgEnd, setBgEnd] = useState<string>('#1e1b4b');
  const [useGradient, setUseGradient] = useState<boolean>(true);
  const [paddingPercent, setPaddingPercent] = useState<number>(14);
  const [previewTheme, setPreviewTheme] = useState<'dark' | 'light'>('dark');

  const [includeIos, setIncludeIos] = useState<boolean>(true);
  const [includeAndroid, setIncludeAndroid] = useState<boolean>(true);
  const [includeWeb, setIncludeWeb] = useState<boolean>(true);
  const [includeOgCard, setIncludeOgCard] = useState<boolean>(true);

  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);
  const [stage, setStage] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedTags, setCopiedTags] = useState<boolean>(false);

  const headTags = useMemo(() => buildHeadTagsSnippet(appName, bgStart), [appName, bgStart]);

  const estimatedFileCount = useMemo(() => {
    let count = 1; // README.txt
    if (includeIos) {
      count += 11; // 10 PNGs + Contents.json
    }
    if (includeAndroid) {
      count += 7; // Play Store + 5 mipmaps + adaptive foreground
    }
    if (includeWeb) {
      count += 10; // 7 PNGs + favicon.ico + site.webmanifest + head-tags.html
    }
    if (includeOgCard) {
      count += 1;
    }
    return count;
  }, [includeIos, includeAndroid, includeWeb, includeOgCard]);

  const iconBackgroundCss = useGradient ? `linear-gradient(135deg, ${bgStart}, ${bgEnd})` : bgStart;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      return;
    }
    setErrorMsg(null);
    setStatusMsg(null);
    const check = await validateUploadFile(file, 'image');
    if (!check.valid) {
      setErrorMsg(check.error || 'Please upload a PNG, JPG, WebP, or SVG icon image.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSourceUrl(reader.result);
        setSourceFileName(file.name);
        setStatusMsg(`Loaded ${file.name}. Adjust padding or background and export your Launch Pack.`);
      }
    };
    reader.onerror = () => setErrorMsg('Could not read the selected image file.');
    reader.readAsDataURL(file);
  };

  const handleDownloadPack = async () => {
    if (!includeIos && !includeAndroid && !includeWeb && !includeOgCard) {
      setErrorMsg('Select at least one platform bundle to export.');
      return;
    }
    setErrorMsg(null);
    setStatusMsg(null);
    setIsExporting(true);
    setProgress(0);
    try {
      const result = await generateAppIconLaunchPackZip(
        sourceUrl,
        {
          appName,
          tagline,
          backgroundColor: bgStart,
          backgroundColorEnd: bgEnd,
          useGradient,
          paddingPercent,
          includeIos,
          includeAndroid,
          includeWeb,
          includeOgCard,
        },
        (pct, st) => {
          setProgress(pct);
          setStage(st);
        }
      );
      downloadBlob(result.blob, result.filename);
      setStatusMsg(`Exported ${result.filename} (${result.fileCount} files) — 100% generated in your browser.`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to generate App Icon Launch Pack.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopyTags = async () => {
    try {
      await navigator.clipboard.writeText(headTags);
      setCopiedTags(true);
      setTimeout(() => setCopiedTags(false), 2000);
    } catch {
      setErrorMsg('Clipboard access unavailable — copy the snippet directly below.');
    }
  };

  return (
    <div className="space-y-6" data-testid="app-icon-workbench">
      <input
        ref={fileInputRef}
        type="file"
        accept=".png,.jpg,.jpeg,.webp,.svg,image/png,image/jpeg,image/webp,image/svg+xml"
        onChange={handleFileChange}
        className="hidden"
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Controls & Upload */}
        <div className="lg:col-span-5 space-y-4">
          <div className="p-4 rounded-2xl bg-black/30 border border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-widest text-gray-300">1. Source Artwork</span>
              <span className="text-[10px] font-mono text-gray-500 truncate max-w-[160px]">{sourceFileName}</span>
            </div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-3 px-4 rounded-xl border border-dashed border-white/20 hover:border-brand-400/70 bg-white/[0.03] hover:bg-white/[0.06] text-xs font-semibold text-gray-200 transition-all flex items-center justify-center gap-2"
            >
              <Icons.Upload className="w-4 h-4 text-brand-400" />
              <span>Upload Logo or Square Icon (PNG, SVG, WebP)</span>
            </button>
          </div>

          <div className="p-4 rounded-2xl bg-black/30 border border-white/10 space-y-3">
            <span className="text-[11px] font-bold uppercase tracking-widest text-gray-300 block">
              2. App Identity & Backing
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block mb-1">
                  App Name
                </label>
                <input
                  type="text"
                  value={appName}
                  onChange={(e) => setAppName(e.target.value)}
                  maxLength={32}
                  className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/10 text-xs text-white focus:outline-none focus:border-brand-500"
                  placeholder="My App"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block mb-1">
                  OG Card Tagline
                </label>
                <input
                  type="text"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  maxLength={60}
                  className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/10 text-xs text-white focus:outline-none focus:border-brand-500"
                  placeholder="iOS, Android & Web"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 pt-1">
              {STUDIO_BG_SWATCHES.map((sw) => (
                <button
                  key={sw.label}
                  type="button"
                  onClick={() => {
                    setBgStart(sw.start);
                    setBgEnd(sw.end);
                    setUseGradient(sw.gradient);
                  }}
                  className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-white/[0.04] hover:bg-white/10 border border-white/10 text-[10px] font-semibold text-gray-200 transition-all"
                >
                  <span
                    className="w-3 h-3 rounded-full border border-white/30"
                    style={{
                      background: sw.gradient ? `linear-gradient(135deg, ${sw.start}, ${sw.end})` : sw.start,
                    }}
                  />
                  <span>{sw.label}</span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3 pt-1">
              <label className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-gray-400">
                <span>Color 1</span>
                <input
                  type="color"
                  value={bgStart}
                  onChange={(e) => setBgStart(e.target.value)}
                  className="w-6 h-6 rounded border border-white/15 bg-transparent cursor-pointer"
                />
              </label>
              {useGradient && (
                <label className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-gray-400">
                  <span>Color 2</span>
                  <input
                    type="color"
                    value={bgEnd}
                    onChange={(e) => setBgEnd(e.target.value)}
                    className="w-6 h-6 rounded border border-white/15 bg-transparent cursor-pointer"
                  />
                </label>
              )}
              <button
                type="button"
                onClick={() => setUseGradient((g) => !g)}
                className={`ml-auto px-2.5 py-1 rounded-md border text-[10px] font-bold transition-all ${
                  useGradient ? 'border-brand-400/60 bg-brand-500/15 text-brand-200' : 'border-white/10 text-gray-400'
                }`}
              >
                {useGradient ? 'Gradient On' : 'Solid Fill'}
              </button>
            </div>

            <div>
              <div className="flex justify-between text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1">
                <span>Artwork Padding</span>
                <span className="text-gray-200 font-mono">{paddingPercent}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={25}
                step={1}
                value={paddingPercent}
                onChange={(e) => setPaddingPercent(Number(e.target.value))}
                className="w-full accent-brand-500"
              />
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-black/30 border border-white/10 space-y-2.5">
            <span className="text-[11px] font-bold uppercase tracking-widest text-gray-300 block">
              3. Included Launch Bundles
            </span>
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: 'iOS Xcode (.appiconset)', checked: includeIos, toggle: () => setIncludeIos((v) => !v) },
                { label: 'Android + Adaptive', checked: includeAndroid, toggle: () => setIncludeAndroid((v) => !v) },
                { label: 'Web + favicon.ico', checked: includeWeb, toggle: () => setIncludeWeb((v) => !v) },
                { label: '1200x630 OG Card', checked: includeOgCard, toggle: () => setIncludeOgCard((v) => !v) },
              ].map((b) => (
                <button
                  key={b.label}
                  type="button"
                  onClick={b.toggle}
                  className={`px-2.5 py-2 rounded-lg border text-left text-[11px] font-semibold transition-all ${
                    b.checked
                      ? 'border-brand-400/50 bg-brand-500/15 text-white'
                      : 'border-white/10 bg-black/30 text-gray-400'
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Live Multi-Device Icon Previews & Download */}
        <div className="lg:col-span-7 space-y-4">
          <div
            className={`p-5 rounded-2xl border transition-colors ${
              previewTheme === 'dark'
                ? 'bg-[#0b0d14] border-white/10 text-white'
                : 'bg-[#f1f5f9] border-slate-300 text-slate-900'
            }`}
          >
            <div className="flex items-center justify-between mb-4">
              <span
                className={`text-[10px] font-bold uppercase tracking-widest ${
                  previewTheme === 'dark' ? 'text-zinc-400' : 'text-slate-600'
                }`}
              >
                Live OS & Browser Preview
              </span>
              <div className="flex items-center gap-1 rounded-lg p-0.5 bg-black/20 border border-white/10">
                <button
                  type="button"
                  onClick={() => setPreviewTheme('dark')}
                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    previewTheme === 'dark' ? 'bg-white text-black' : 'text-slate-600'
                  }`}
                >
                  Dark
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewTheme('light')}
                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    previewTheme === 'light' ? 'bg-slate-900 text-white' : 'text-zinc-400'
                  }`}
                >
                  Light
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 items-end">
              {/* iOS Squircle */}
              <div className="flex flex-col items-center gap-2">
                <div
                  className="w-20 h-20 shadow-xl overflow-hidden flex items-center justify-center border border-white/15"
                  style={{ background: iconBackgroundCss, borderRadius: '22.5%', padding: `${paddingPercent}%` }}
                >
                  <img src={sourceUrl} alt="iOS Icon Preview" className="w-full h-full object-contain" />
                </div>
                <span className="text-[10px] font-semibold opacity-75">iOS App Store</span>
              </div>

              {/* Android Adaptive Circle */}
              <div className="flex flex-col items-center gap-2">
                <div
                  className="w-20 h-20 rounded-full shadow-xl overflow-hidden flex items-center justify-center border border-white/15"
                  style={{ background: iconBackgroundCss, padding: `${Math.min(34, paddingPercent + 10)}%` }}
                >
                  <img src={sourceUrl} alt="Android Adaptive Circle" className="w-full h-full object-contain" />
                </div>
                <span className="text-[10px] font-semibold opacity-75">Android Circle</span>
              </div>

              {/* macOS Dock Icon */}
              <div className="flex flex-col items-center gap-2">
                <div className="w-20 h-20 flex items-center justify-center">
                  <div
                    className="w-16 h-16 shadow-2xl overflow-hidden flex items-center justify-center border border-white/20"
                    style={{ background: iconBackgroundCss, borderRadius: '22%', padding: `${paddingPercent}%` }}
                  >
                    <img src={sourceUrl} alt="macOS Dock Icon" className="w-full h-full object-contain" />
                  </div>
                </div>
                <span className="text-[10px] font-semibold opacity-75">macOS / PWA</span>
              </div>

              {/* Browser Tab Favicon */}
              <div className="flex flex-col items-center gap-2">
                <div
                  className={`w-full px-2.5 py-2 rounded-t-lg border flex items-center gap-2 ${
                    previewTheme === 'dark'
                      ? 'bg-zinc-900 border-white/10 text-zinc-200'
                      : 'bg-white border-slate-300 text-slate-800'
                  }`}
                >
                  <div
                    className="w-4 h-4 rounded-sm overflow-hidden shrink-0 flex items-center justify-center"
                    style={{ background: iconBackgroundCss, padding: '1px' }}
                  >
                    <img src={sourceUrl} alt="Favicon" className="w-full h-full object-contain" />
                  </div>
                  <span className="text-[10px] font-semibold truncate">{appName || 'My App'}</span>
                </div>
                <span className="text-[10px] font-semibold opacity-75">Browser Tab 16px</span>
              </div>
            </div>
          </div>

          {/* Primary Export + Studio Funnel */}
          <div className="p-4 rounded-2xl bg-black/30 border border-white/10 space-y-3">
            <div className="flex flex-col gap-2.5">
              <Button
                variant="primary"
                size="lg"
                onClick={() => void handleDownloadPack()}
                disabled={isExporting}
                className="w-full font-bold whitespace-nowrap"
              >
                <Icons.Download className="w-4 h-4 mr-2 shrink-0" />
                <span>
                  {isExporting
                    ? `Packing (${progress}%)...`
                    : `Download Launch Pack (.ZIP · ${estimatedFileCount} files)`}
                </span>
              </Button>
              <Button
                variant="secondary"
                size="md"
                onClick={() => onLaunchEditor('app-icon')}
                className="w-full font-semibold"
              >
                Design Custom 3D Icon in Studio
              </Button>
            </div>

            {isExporting && (
              <div className="space-y-1">
                <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                  <div className="h-full bg-brand-500 transition-all duration-200" style={{ width: `${progress}%` }} />
                </div>
                <p className="text-[11px] text-gray-400 font-mono truncate">{stage}</p>
              </div>
            )}

            {statusMsg && (
              <div className="px-3 py-2 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-200">
                {statusMsg}
              </div>
            )}
            {errorMsg && (
              <div className="px-3 py-2 rounded-lg bg-red-500/15 border border-red-500/30 text-xs text-red-200">
                {errorMsg}
              </div>
            )}
          </div>

          {/* Copy-Paste HTML Head Tags */}
          <div className="p-4 rounded-2xl bg-black/30 border border-white/10 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-widest text-gray-400">
                Drop-In HTML &lt;head&gt; Tags
              </span>
              <button
                type="button"
                onClick={() => void handleCopyTags()}
                className="px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/15 text-[10px] font-bold text-white transition-colors"
              >
                {copiedTags ? 'Copied' : 'Copy HTML'}
              </button>
            </div>
            <pre className="p-3 rounded-xl bg-black/60 border border-white/5 text-[10.5px] font-mono text-zinc-300 overflow-x-auto leading-relaxed">
              {headTags}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};
