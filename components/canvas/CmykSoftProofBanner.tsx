import React, { useEffect, useMemo, useState } from 'react';
import { Artboard } from '../../types';
import { Icons } from '../../constants';
import { useStore } from '../../store/useStore';
import { auditArtboardCmykGamut, buildCmykSafeLayerPatches } from '../../utils/cmykSoftProof';
import { colorManagement, type StandardCmykProfileId } from '../../services/colorManagement';

interface CmykSoftProofBannerProps {
  artboard: Artboard | undefined;
  canvasBackgroundColor: string;
}

function asStandardProfile(name: string | null): StandardCmykProfileId {
  if (name === 'SWOP' || name === 'GRACoL' || name === 'FOGRA39') {
    return name;
  }
  return 'FOGRA39';
}

export const CmykSoftProofBanner: React.FC<CmykSoftProofBannerProps> = React.memo(
  ({ artboard, canvasBackgroundColor }) => {
    const cmykSoftProof = useStore((s) => s.cmykSoftProof);
    const [selectedProfile, setSelectedProfile] = useState<StandardCmykProfileId>(() =>
      asStandardProfile(colorManagement.getActiveProfileName())
    );
    const [engineStatus, setEngineStatus] = useState(() => colorManagement.getStatus());

    useEffect(() => {
      const unsubscribe = colorManagement.subscribe(() => {
        const nextStatus = colorManagement.getStatus();
        setEngineStatus(nextStatus);
        if (
          nextStatus.profileName === 'FOGRA39' ||
          nextStatus.profileName === 'SWOP' ||
          nextStatus.profileName === 'GRACoL'
        ) {
          setSelectedProfile(nextStatus.profileName);
        }
      });
      if (cmykSoftProof) {
        void colorManagement.loadStandardProfile(selectedProfile);
      }
      return unsubscribe;
    }, [cmykSoftProof, selectedProfile]);

    const report = useMemo(
      () => (cmykSoftProof ? auditArtboardCmykGamut(artboard, canvasBackgroundColor) : null),
      [cmykSoftProof, artboard, canvasBackgroundColor, engineStatus.engine, engineStatus.profileName]
    );

    if (!cmykSoftProof || !report) {
      return null;
    }

    const totalFindings = report.findings.length;
    const bgFinding = report.findings.find((f) => f.property === 'background');
    const layerPatches = artboard ? buildCmykSafeLayerPatches(report, artboard.layers || []) : [];
    const fixableCount = layerPatches.length + (bgFinding ? 1 : 0);

    const handleSnapAll = () => {
      if (fixableCount === 0) {
        return;
      }
      const st = useStore.getState();
      st.saveToHistory?.();
      if (layerPatches.length > 0) {
        st.applyLayerPatches?.(layerPatches);
      }
      if (bgFinding && artboard) {
        st.updateArtboard?.(artboard.id, { backgroundColor: bgFinding.safeHex });
        if (st.activeArtboardId === artboard.id) {
          st.setCanvasBackgroundColor?.(bgFinding.safeHex);
        }
      }
      st.addToast?.(`Snapped ${fixableCount} element(s) into printable CMYK gamut.`, 'success');
    };

    const handleOpenPrintExport = () => {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('open-export-modal'));
      }
    };

    return (
      <div
        data-testid="cmyk-soft-proof-banner"
        className="absolute top-3 left-1/2 -translate-x-1/2 z-[95] max-w-[calc(100vw-24px)] flex flex-wrap items-center gap-2 px-3.5 py-2 rounded-2xl bg-[#10111a]/95 backdrop-blur-xl border border-amber-400/35 shadow-2xl text-xs"
      >
        <div className="flex items-center gap-2">
          <span
            className={`w-2 h-2 rounded-full ${totalFindings === 0 ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'}`}
          />
          <select
            aria-label="Soft-proof CMYK profile"
            value={selectedProfile}
            onChange={(e) => setSelectedProfile(e.target.value as StandardCmykProfileId)}
            className="bg-white/10 text-white font-bold uppercase tracking-wider text-[10px] rounded-md px-1.5 py-0.5 outline-none border border-white/10 focus:border-amber-400"
          >
            <option value="FOGRA39" className="bg-surface-dark-3 text-white">
              FOGRA39
            </option>
            <option value="SWOP" className="bg-surface-dark-3 text-white">
              SWOP
            </option>
            <option value="GRACoL" className="bg-surface-dark-3 text-white">
              GRACoL
            </option>
          </select>
          <span className="font-bold text-white uppercase tracking-wider text-[10px]">CMYK Soft-Proof</span>
          <span className="px-1.5 py-0.5 rounded bg-white/10 text-[9px] font-mono text-gray-300">
            {engineStatus.isLoading
              ? 'Loading ICC...'
              : engineStatus.engine === 'lcms2-wasm'
                ? 'LittleCMS2 ICC'
                : 'Approx'}
          </span>
        </div>

        <span className={`text-[11px] font-medium ${totalFindings === 0 ? 'text-emerald-300' : 'text-amber-200'}`}>
          {totalFindings === 0
            ? 'All layer colors are within print gamut'
            : `${totalFindings} out-of-gamut / high-TAC color${totalFindings === 1 ? '' : 's'} detected`}
        </span>

        {fixableCount > 0 && (
          <button
            type="button"
            onClick={handleSnapAll}
            data-testid="snap-all-cmyk-safe"
            className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-gray-950 font-bold text-[10px] transition-colors"
          >
            Snap All to CMYK Safe ({fixableCount})
          </button>
        )}

        <button
          type="button"
          onClick={handleOpenPrintExport}
          className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-gray-100 font-semibold text-[10px] transition-colors"
        >
          Export 300 DPI CMYK
        </button>

        <button
          type="button"
          onClick={() => useStore.getState().setCmykSoftProof(false)}
          aria-label="Close CMYK soft-proofing"
          className="p-1 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
        >
          <Icons.X className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }
);

CmykSoftProofBanner.displayName = 'CmykSoftProofBanner';
