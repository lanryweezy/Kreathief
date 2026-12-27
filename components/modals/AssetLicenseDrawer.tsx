import React, { useMemo, useState } from 'react';
import { Icons } from '../../constants';
import { useStore } from '../../store/useStore';
import { detectSimReadyLayersOnArtboard, SIMREADY_LICENSE_INFO } from '../../services/simready3dCatalogService';

interface AssetLicenseDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Commercial Asset License & CC-BY-4.0 Attribution Drawer (Pillar 3, Item 24)
 * Gives agency and enterprise buyers transparent license terms, 1-click CC-BY-4.0 attribution copy,
 * and a live compliance audit of SimReady assets currently placed on the active artboard.
 */
export const AssetLicenseDrawer: React.FC<AssetLicenseDrawerProps> = ({ isOpen, onClose }) => {
  const artboards = useStore((state) => state.artboards);
  const activeArtboardId = useStore((state) => state.activeArtboardId);
  const addToast = useStore((state) => state.addToast);
  const [copied, setCopied] = useState(false);

  const activeBoard = useMemo(
    () => artboards.find((a) => a.id === activeArtboardId) || artboards[0] || null,
    [artboards, activeArtboardId]
  );

  const detectedSimReadyLayers = useMemo(() => {
    if (!activeBoard?.layers) {
      return [];
    }
    return detectSimReadyLayersOnArtboard(
      activeBoard.layers as Array<{ id: string; name?: string; src?: string; altText?: string }>
    );
  }, [activeBoard]);

  if (!isOpen) {
    return null;
  }

  const handleCopyAttribution = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(SIMREADY_LICENSE_INFO.attributionText);
      }
      setCopied(true);
      addToast?.('Copied CC-BY-4.0 attribution text to clipboard.', 'success');
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      addToast?.('Could not access clipboard — please copy the attribution text manually.', 'error');
    }
  };

  return (
    <div
      data-testid="asset-license-drawer"
      role="dialog"
      aria-modal="true"
      aria-label="Asset Licenses and Commercial Attribution"
      className="fixed inset-0 z-[120] flex items-center justify-end bg-black/65 backdrop-blur-sm animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md h-full bg-[#0D0D10] border-l border-white/15 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between bg-[#111115]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center text-white">
              <Icons.Shield className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white tracking-tight">Asset Licenses &amp; Attribution</h2>
              <p className="text-[11px] text-zinc-400">Commercial rights &amp; CC-BY-4.0 compliance</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Asset License Drawer"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <Icons.X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 custom-scrollbar">
          {/* Live Artboard Audit */}
          <div className="p-3.5 rounded-xl bg-[#141419] border border-white/10 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">
                Active Artboard Audit
              </span>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                  detectedSimReadyLayers.length > 0
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                    : 'bg-white/5 text-zinc-300 border border-white/10'
                }`}
              >
                {detectedSimReadyLayers.length > 0
                  ? `${detectedSimReadyLayers.length} CC-BY-4.0 Asset${detectedSimReadyLayers.length === 1 ? '' : 's'}`
                  : 'No Attribution Needed'}
              </span>
            </div>

            {detectedSimReadyLayers.length > 0 ? (
              <div className="space-y-1.5">
                <p className="text-[11px] text-zinc-300 leading-relaxed">
                  This artboard uses NVIDIA SimReady 3D assets. Include the CC-BY-4.0 credit line below in your credits,
                  packaging notes, or project metadata for commercial compliance:
                </p>
                <ul className="space-y-1 max-h-28 overflow-y-auto pr-1 custom-scrollbar">
                  {detectedSimReadyLayers.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/10 text-[11px]"
                    >
                      <span className="text-zinc-200 font-medium truncate pr-2">{item.name}</span>
                      <span className="text-[9px] font-mono text-emerald-300 shrink-0">{item.license}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="text-[11px] text-zinc-400 leading-relaxed">
                No CC-BY-4.0 3D props detected on{' '}
                <span className="text-zinc-200 font-medium">{activeBoard?.name || 'Current Artboard'}</span>. All
                Kreathief original templates, shapes, and studio cutouts are royalty-free for commercial use.
              </p>
            )}
          </div>

          {/* NVIDIA SimReady CC-BY-4.0 Card */}
          <div className="p-4 rounded-xl bg-[#141419] border border-white/15 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold text-white">NVIDIA SimReady 3D Props (500 Objects)</h3>
                <p className="text-[11px] text-zinc-400 mt-0.5">{SIMREADY_LICENSE_INFO.name}</p>
              </div>
              <span className="px-2 py-0.5 rounded bg-white/10 border border-white/20 text-[10px] font-mono font-bold text-white shrink-0">
                {SIMREADY_LICENSE_INFO.id}
              </span>
            </div>

            <ul className="space-y-1 text-[11px] text-zinc-300">
              <li className="flex items-center gap-2">
                <Icons.Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Commercial client campaigns, ads, posters, and mockups permitted</span>
              </li>
              <li className="flex items-center gap-2">
                <Icons.Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>360-degree custom angle renders and derivative composites permitted</span>
              </li>
              <li className="flex items-center gap-2">
                <Icons.Info className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>Requires clear source credit to NVIDIA SimReady Assets (CC-BY-4.0)</span>
              </li>
            </ul>

            <div className="p-2.5 rounded-lg bg-black/50 border border-white/10 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[9px] font-bold uppercase tracking-widest text-zinc-500">
                  Required Attribution Credit
                </span>
                <button
                  type="button"
                  data-testid="copy-cc-by-attribution-btn"
                  onClick={() => void handleCopyAttribution()}
                  className="px-2 py-1 rounded-md bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] text-[10px] font-bold transition-colors cursor-pointer"
                >
                  {copied ? 'Copied' : 'Copy Credit'}
                </button>
              </div>
              <p data-testid="cc-by-attribution-text" className="text-[11px] font-mono text-zinc-200 select-all">
                {SIMREADY_LICENSE_INFO.attributionText}
              </p>
            </div>

            <div className="flex items-center gap-3 text-[11px]">
              <a
                href={SIMREADY_LICENSE_INFO.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-zinc-300 hover:text-white underline underline-offset-2"
              >
                Read CC-BY-4.0 Deed
              </a>
              <span className="text-zinc-600">|</span>
              <a
                href={SIMREADY_LICENSE_INFO.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-zinc-300 hover:text-white underline underline-offset-2"
              >
                Hugging Face Dataset
              </a>
            </div>
          </div>

          {/* Kreathief Original Cutouts & Human Library */}
          <div className="p-4 rounded-xl bg-[#141419] border border-white/10 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-white">Kreathief Studio 3D &amp; Human Cutouts</h3>
              <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-[10px] font-mono text-zinc-300">
                Royalty-Free
              </span>
            </div>
            <p className="text-[11px] text-zinc-400 leading-relaxed">
              Kreathief Studio 3D packs, Anti-Slop Human Cutouts (3,000 multiracial editorial &amp; matte 3D cutouts),
              vector frames, and shapes are licensed for unlimited commercial design projects without attribution.
              Redistributing raw stock assets as a competing asset marketplace is prohibited.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-white/10 bg-[#111115] flex items-center justify-between">
          <span className="text-[10px] text-zinc-500">Enterprise &amp; Agency Commercial Compliance</span>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] text-xs font-bold transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
