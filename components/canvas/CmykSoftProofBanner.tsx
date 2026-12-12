import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Artboard } from '../../types';
import { Icons } from '../../constants';
import { useStore } from '../../store/useStore';
import { auditArtboardCmykGamut, buildCmykSafeLayerPatches, type CmykGamutFinding } from '../../utils/cmykSoftProof';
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
    const [showInspector, setShowInspector] = useState(false);
    const iccInputRef = useRef<HTMLInputElement>(null);

    const isCustomProfile = Boolean(
      engineStatus.profileName &&
      engineStatus.profileName !== 'FOGRA39' &&
      engineStatus.profileName !== 'SWOP' &&
      engineStatus.profileName !== 'GRACoL'
    );

    useEffect(() => {
      const unsubscribe = colorManagement.subscribe(() => {
        const nextStatus = colorManagement.getStatus();
        setEngineStatus((prev) =>
          prev.engine === nextStatus.engine && prev.profileName === nextStatus.profileName ? prev : nextStatus
        );
        if (
          nextStatus.profileName === 'FOGRA39' ||
          nextStatus.profileName === 'SWOP' ||
          nextStatus.profileName === 'GRACoL'
        ) {
          setSelectedProfile((prev) =>
            prev === nextStatus.profileName ? prev : (nextStatus.profileName as StandardCmykProfileId)
          );
        }
      });
      return unsubscribe;
    }, []);

    useEffect(() => {
      const isStdActive =
        engineStatus.profileName === 'FOGRA39' ||
        engineStatus.profileName === 'SWOP' ||
        engineStatus.profileName === 'GRACoL';
      if (cmykSoftProof && !isCustomProfile && (!isStdActive || engineStatus.profileName !== selectedProfile)) {
        void colorManagement.loadStandardProfile(selectedProfile);
      }
    }, [cmykSoftProof, selectedProfile, isCustomProfile, engineStatus.profileName]);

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

    const handleSnapFinding = (finding: CmykGamutFinding) => {
      const st = useStore.getState();
      st.saveToHistory?.();
      if (finding.property === 'background' && artboard) {
        st.updateArtboard?.(artboard.id, { backgroundColor: finding.safeHex });
        if (st.activeArtboardId === artboard.id) {
          st.setCanvasBackgroundColor?.(finding.safeHex);
        }
      } else if (artboard) {
        const singlePatches = buildCmykSafeLayerPatches({ ...report, findings: [finding] }, artboard.layers || []);
        if (singlePatches.length > 0) {
          st.applyLayerPatches?.(singlePatches);
        }
      }
      st.addToast?.(`Snapped ${finding.layerName} (${finding.property}) to ${finding.safeHex}.`, 'success');
    };

    const handleCustomIccChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) {
        return;
      }
      const st = useStore.getState();
      if (file.size < 128 || file.size > 25 * 1024 * 1024) {
        st.addToast?.('Invalid ICC profile size (must be between 128 bytes and 25 MB).', 'error');
        return;
      }
      try {
        const buf = await file.arrayBuffer();
        const ok = await colorManagement.setCmykProfileFromBytes(file.name, buf);
        if (ok) {
          st.addToast?.(`Loaded custom ICC profile ${file.name}.`, 'success');
        } else {
          st.addToast?.(`Failed to load ICC profile ${file.name}.`, 'error');
        }
      } catch {
        st.addToast?.(`Could not read ICC profile ${file.name}.`, 'error');
      }
    };

    const handleOpenPrintExport = () => {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('open-export-modal'));
      }
    };

    return (
      <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[95] max-w-[calc(100vw-24px)] flex flex-col items-center">
        <div
          data-testid="cmyk-soft-proof-banner"
          className="flex flex-wrap items-center gap-2 px-3.5 py-2 rounded-2xl bg-[#10111a]/95 backdrop-blur-xl border border-amber-400/35 shadow-2xl text-xs"
        >
          <div className="flex items-center gap-2">
            <span
              className={`w-2 h-2 rounded-full ${totalFindings === 0 ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'}`}
            />
            <select
              aria-label="Soft-proof CMYK profile"
              value={isCustomProfile ? '__custom__' : selectedProfile}
              onChange={(e) => {
                const val = e.target.value;
                if (val === 'FOGRA39' || val === 'SWOP' || val === 'GRACoL') {
                  setSelectedProfile(val);
                  void colorManagement.loadStandardProfile(val);
                }
              }}
              className="bg-white/10 text-white font-bold uppercase tracking-wider text-[10px] rounded-md px-1.5 py-0.5 outline-none border border-white/10 focus:border-amber-400 max-w-[140px]"
            >
              {isCustomProfile && (
                <option value="__custom__" disabled className="bg-surface-dark-3 text-amber-300">
                  {engineStatus.profileName}
                </option>
              )}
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
            <input
              ref={iccInputRef}
              type="file"
              accept=".icc,.icm"
              aria-label="Upload custom ICC CMYK profile"
              className="hidden"
              onChange={(e) => {
                void handleCustomIccChange(e);
              }}
            />
            <button
              type="button"
              onClick={() => iccInputRef.current?.click()}
              className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[10px] font-semibold text-gray-200 transition-colors"
              title="Load custom .icc or .icm press profile locally"
            >
              Load .icc
            </button>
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

          {totalFindings > 0 && (
            <button
              type="button"
              onClick={() => setShowInspector((prev) => !prev)}
              data-testid="toggle-cmyk-inspector"
              aria-expanded={showInspector}
              className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-amber-200 font-semibold text-[10px] transition-colors"
            >
              {showInspector ? 'Hide Inspector' : `Inspect (${totalFindings})`}
            </button>
          )}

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

        {showInspector && totalFindings > 0 && (
          <div
            data-testid="cmyk-gamut-inspector"
            className="mt-2 w-full max-w-2xl max-h-64 overflow-y-auto rounded-xl bg-[#10111a]/95 backdrop-blur-xl border border-amber-400/30 shadow-2xl p-2.5 space-y-1.5 text-xs"
          >
            {report.findings.map((finding, idx) => (
              <div
                key={`${finding.layerId}-${finding.property}-${finding.gradientStopIndex ?? idx}`}
                className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10"
              >
                <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                  <div className="flex items-center gap-2">
                    {finding.property === 'background' ? (
                      <span className="font-semibold text-white truncate">{finding.layerName}</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => useStore.getState().selectLayer?.(finding.layerId)}
                        className="font-semibold text-white hover:text-amber-300 underline-offset-2 hover:underline truncate text-left"
                        title="Select layer on canvas"
                      >
                        {finding.layerName}
                      </button>
                    )}
                    <span className="text-[10px] uppercase font-mono text-gray-400">
                      {finding.property}
                      {finding.gradientStopIndex !== undefined ? ` #${finding.gradientStopIndex + 1}` : ''}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                        finding.severity === 'critical'
                          ? 'bg-red-500/20 text-red-300'
                          : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      TAC {finding.tac}%
                    </span>
                  </div>
                  <p className="text-[10px] text-gray-400 truncate">{finding.reason}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="flex items-center gap-1" title={`Screen ${finding.hex} -> Print ${finding.safeHex}`}>
                    <span
                      className="w-3.5 h-3.5 rounded border border-white/25 inline-block"
                      style={{ backgroundColor: finding.hex }}
                      title={`Screen: ${finding.hex}`}
                    />
                    <span className="text-[10px] text-gray-400">-&gt;</span>
                    <span
                      className="w-3.5 h-3.5 rounded border border-white/25 inline-block"
                      style={{ backgroundColor: finding.safeHex }}
                      title={`Print: ${finding.safeHex}`}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSnapFinding(finding)}
                    className="px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500 text-amber-200 hover:text-gray-950 font-bold text-[10px] transition-colors"
                  >
                    Snap
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }
);

CmykSoftProofBanner.displayName = 'CmykSoftProofBanner';
