import React, { useEffect, useMemo, useState } from 'react';
import { Icons } from '../../../constants';
const GlbMeshViewer = React.lazy(() =>
  import('../../mockup/GlbMeshViewer').then((m) => ({ default: m.GlbMeshViewer }))
);
import {
  getCachedSimReady3DCatalog,
  loadSimReady3DCatalog,
  resolveSimReadyGlbUrl,
  resolveSimReadyPreviewUrl,
  searchSimReadyObjects,
  SIMREADY_LICENSE_INFO,
  type SimReady3DCatalog,
  type SimReady3DObject,
} from '../../../services/simready3dCatalogService';
import type { PremiumGraphicPack } from '../../../constants/coreVectorGraphicPacks';

interface Interactive3DPropsSectionProps {
  searchQuery: string;
  cloudPacks: PremiumGraphicPack[];
  onStampPropToCanvas: (payload: {
    src: string;
    name: string;
    altText: string;
    withContactShadow: boolean;
    width?: number;
    height?: number;
  }) => void;
  onOpenLicenseDrawer: () => void;
}

/**
 * Interactive 360-Degree 3D Props Library (Pillar 3, Item 19)
 * Powered by 500 curated NVIDIA SimReady CC-BY-4.0 objects (1,500 multi-angle WebP cutouts
 * + 300 interactive WebGL .glb props via Kreathief's zero-dependency GlbMeshViewer).
 */
export const Interactive3DPropsSection: React.FC<Interactive3DPropsSectionProps> = ({
  searchQuery,
  cloudPacks,
  onStampPropToCanvas,
  onOpenLicenseDrawer,
}) => {
  const [catalog, setCatalog] = useState<SimReady3DCatalog | null>(() => getCachedSimReady3DCatalog());
  const [isLoading, setIsLoading] = useState<boolean>(() => !getCachedSimReady3DCatalog());
  const [selectedDomain, setSelectedDomain] = useState<string>('all');
  const [glbOnly, setGlbOnly] = useState<boolean>(false);
  const [visibleCount, setVisibleCount] = useState<number>(24);
  const [activeProp, setActiveProp] = useState<SimReady3DObject | null>(null);
  const [selectedAngleId, setSelectedAngleId] = useState<string>('hero_3q');
  const [viewMode, setViewMode] = useState<'360' | 'angles'>('360');
  const [autoContactShadow, setAutoContactShadow] = useState<boolean>(true);
  const [failedThumbIds, setFailedThumbIds] = useState<Record<string, boolean>>({});
  const [loadedThumbIds, setLoadedThumbIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let mounted = true;
    if (catalog) {
      setIsLoading(false);
      return;
    }
    loadSimReady3DCatalog()
      .then((data) => {
        if (mounted) {
          setCatalog(data);
          setIsLoading(false);
        }
      })
      .catch(() => {
        if (mounted) {
          setIsLoading(false);
        }
      });
    return () => {
      mounted = false;
    };
  }, [catalog]);

  // Index any live uploaded Supabase/R2 SimReady cutouts by assetId
  const liveCloudUrlsById = useMemo(() => {
    const map = new Map<string, { full: string; thumb: string }>();
    for (const pack of cloudPacks) {
      if (!pack.id.startsWith('simready-')) {
        continue;
      }
      for (const item of pack.items) {
        if (item.src) {
          map.set(item.id, { full: item.src, thumb: item.thumbSrc || item.src });
        }
      }
    }
    return map;
  }, [cloudPacks]);

  const filteredObjects = useMemo(() => {
    if (!catalog?.objects) {
      return [];
    }
    return searchSimReadyObjects(catalog.objects, {
      query: searchQuery,
      domainId: selectedDomain,
      glbOnly,
    });
  }, [catalog, searchQuery, selectedDomain, glbOnly]);

  const activePropGlbUrl = useMemo(() => (activeProp ? resolveSimReadyGlbUrl(activeProp) : ''), [activeProp]);
  const activePropPreview = useMemo(
    () => (activeProp ? resolveSimReadyPreviewUrl(activeProp, selectedAngleId, liveCloudUrlsById) : null),
    [activeProp, selectedAngleId, liveCloudUrlsById]
  );

  const handleOpenProp = (obj: SimReady3DObject) => {
    setActiveProp(obj);
    setSelectedAngleId('hero_3q');
    setViewMode(obj.hasGlb && resolveSimReadyGlbUrl(obj) ? '360' : 'angles');
  };

  const handleStampDirect = (obj: SimReady3DObject, angleId = 'hero_3q', customDataUrl?: string) => {
    const resolved = resolveSimReadyPreviewUrl(obj, angleId, liveCloudUrlsById);
    const angleLabel = obj.angles.find((a) => a.angleId === angleId)?.label || 'Studio';
    const src = customDataUrl || resolved.fullUrl;
    onStampPropToCanvas({
      src,
      name: customDataUrl ? `${obj.name} (360 Angle)` : `${obj.name} (${angleLabel})`,
      altText: `${SIMREADY_LICENSE_INFO.attributionText} | id:${obj.id} | repo:${SIMREADY_LICENSE_INFO.sourceRepo}`,
      withContactShadow: autoContactShadow,
      width: 340,
      height: 340,
    });
  };

  if (isLoading) {
    return (
      <div className="py-8 flex flex-col items-center justify-center gap-2 text-zinc-400">
        <div className="w-5 h-5 rounded-full border-2 border-white/20 border-t-white animate-spin" />
        <span className="text-[11px]">Loading 500 NVIDIA SimReady 3D Props...</span>
      </div>
    );
  }

  if (!catalog || catalog.objects.length === 0) {
    return (
      <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 text-center space-y-1.5">
        <p className="text-xs font-semibold text-zinc-200">SimReady 3D Catalog Unavailable</p>
        <p className="text-[11px] text-zinc-500">
          Run the SimReady catalog builder to populate public/data/nvidia-simready-3d-catalog.json.
        </p>
      </div>
    );
  }

  return (
    <div data-testid="interactive-3d-props-section" className="flex flex-col gap-3">
      {/* Header Banner */}
      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/10">
        <div>
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold text-white">Interactive 360° 3D Props</span>
            <span className="px-1.5 py-0.5 rounded bg-white/10 text-[9px] font-mono font-bold text-zinc-200">
              {catalog.totalInteractiveGlbs} GLB
            </span>
          </div>
          <p className="text-[10px] text-zinc-400 mt-0.5">
            {catalog.curatedObjects} objects · {catalog.totalWebpCutouts} angles · Spin &amp; stamp to canvas
          </p>
        </div>
        <button
          type="button"
          data-testid="simready-license-badge-btn"
          onClick={onOpenLicenseDrawer}
          className="px-2 py-1 rounded-lg bg-white/[0.06] hover:bg-white/12 border border-white/15 text-[9px] font-mono font-bold text-zinc-200 hover:text-white transition-colors cursor-pointer shrink-0"
          title="View CC-BY-4.0 Commercial Attribution & License Details"
        >
          CC-BY-4.0
        </button>
      </div>

      {/* Active Interactive 360-Degree Inspector Stage */}
      {activeProp && (
        <div
          data-testid="simready-360-inspector"
          className="rounded-xl bg-[#0B0B0E] border border-white/20 p-3 space-y-2.5 shadow-xl"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h4 className="text-xs font-bold text-white truncate">{activeProp.name}</h4>
              <p className="text-[10px] text-zinc-400 truncate">
                {activeProp.domainLabel} · {activeProp.hasGlb ? 'Interactive 360° Mesh' : 'Multi-Angle Studio Prop'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveProp(null)}
              aria-label="Close 3D Prop Inspector"
              className="p-1 rounded-md text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <Icons.X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Mode Toggle: 360 Spin vs Multi-Angle Cutouts */}
          <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-black/50 border border-white/10">
            <button
              type="button"
              disabled={!activeProp.hasGlb}
              onClick={() => setViewMode('360')}
              className={`py-1 rounded-md text-[10px] font-bold transition-colors cursor-pointer disabled:opacity-35 ${
                viewMode === '360' ? 'bg-[#FAFAFA] text-[#0A0A0C]' : 'text-zinc-400 hover:text-white'
              }`}
            >
              360° Interactive Orbit
            </button>
            <button
              type="button"
              onClick={() => setViewMode('angles')}
              className={`py-1 rounded-md text-[10px] font-bold transition-colors cursor-pointer ${
                viewMode === 'angles' ? 'bg-[#FAFAFA] text-[#0A0A0C]' : 'text-zinc-400 hover:text-white'
              }`}
            >
              3 Studio Angles
            </button>
          </div>

          {viewMode === '360' && activeProp.hasGlb && activePropGlbUrl ? (
            <React.Suspense
              fallback={
                <div className="h-44 rounded-lg bg-[#141418] border border-white/10 flex items-center justify-center text-[11px] text-zinc-400">
                  Loading 3D viewer...
                </div>
              }
            >
              <GlbMeshViewer
                glbUrl={activePropGlbUrl}
                posterUrl={activePropPreview?.fullUrl || activeProp.hfThumbUrl}
                productName={activeProp.id}
                onCaptureToCanvas={(pngDataUrl) => handleStampDirect(activeProp, selectedAngleId, pngDataUrl)}
              />
            </React.Suspense>
          ) : (
            <div className="space-y-2">
              <div className="relative h-44 rounded-lg bg-[#141418] border border-white/10 flex items-center justify-center p-3 overflow-hidden">
                <img
                  src={activePropPreview?.fullUrl || activeProp.hfThumbUrl}
                  alt={activeProp.name}
                  className="max-h-full max-w-full object-contain"
                />
                <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-black/70 border border-white/15 text-[9px] font-bold text-zinc-200">
                  {activePropPreview?.isLiveCutout ? 'CDN WebP Cutout' : 'NVIDIA SimReady Preview'}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1">
                {activeProp.angles.map((ang) => (
                  <button
                    key={ang.angleId}
                    type="button"
                    onClick={() => setSelectedAngleId(ang.angleId)}
                    className={`py-1.5 px-1 rounded-lg border text-[10px] font-semibold transition-colors cursor-pointer ${
                      selectedAngleId === ang.angleId
                        ? 'bg-[#FAFAFA] text-[#0A0A0C] border-white'
                        : 'bg-white/5 text-zinc-300 border-white/10 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    {ang.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Grounding toggle + Primary Stamp CTA */}
          <div className="flex items-center justify-between gap-2 pt-1">
            <label className="flex items-center gap-1.5 text-[10px] text-zinc-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoContactShadow}
                onChange={(e) => setAutoContactShadow(e.target.checked)}
                className="w-3.5 h-3.5 accent-white rounded"
              />
              <span>Auto Contact Shadow</span>
            </label>
            <button
              type="button"
              data-testid="simready-stamp-to-canvas-btn"
              onClick={() => handleStampDirect(activeProp, selectedAngleId)}
              className="px-3 py-1.5 rounded-lg bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] text-[10px] font-bold transition-colors cursor-pointer"
            >
              Stamp to Canvas
            </button>
          </div>
        </div>
      )}

      {/* Filter Bar: 360 Only Toggle + 8 Commercial Domains */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          data-testid="simready-glb-only-toggle"
          onClick={() => {
            setGlbOnly((v) => !v);
            setVisibleCount(24);
          }}
          className={`px-2.5 py-1 rounded-lg border text-[10px] font-bold transition-colors cursor-pointer ${
            glbOnly
              ? 'bg-[#FAFAFA] text-[#0A0A0C] border-white'
              : 'bg-white/5 text-zinc-300 border-white/10 hover:text-white hover:bg-white/10'
          }`}
        >
          360° Spin Only ({catalog.totalInteractiveGlbs})
        </button>
        <span className="text-[10px] font-mono text-zinc-500">{filteredObjects.length} props</span>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 custom-scrollbar">
        <button
          type="button"
          onClick={() => {
            setSelectedDomain('all');
            setVisibleCount(24);
          }}
          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold shrink-0 transition-colors cursor-pointer ${
            selectedDomain === 'all'
              ? 'bg-white/20 text-white border border-white/30'
              : 'bg-white/5 text-zinc-400 hover:text-white'
          }`}
        >
          All ({catalog.curatedObjects})
        </button>
        {catalog.domains.map((dom) => (
          <button
            key={dom.id}
            type="button"
            onClick={() => {
              setSelectedDomain(dom.id);
              setVisibleCount(24);
            }}
            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold shrink-0 transition-colors cursor-pointer ${
              selectedDomain === dom.id
                ? 'bg-white/20 text-white border border-white/30'
                : 'bg-white/5 text-zinc-400 hover:text-white'
            }`}
          >
            {dom.shortLabel}
          </button>
        ))}
      </div>

      {/* Props Grid */}
      {filteredObjects.length === 0 ? (
        <div className="py-8 text-center text-xs text-zinc-500">
          No SimReady 3D props match &ldquo;{searchQuery}&rdquo;.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2">
            {filteredObjects.slice(0, visibleCount).map((obj) => {
              const preview = resolveSimReadyPreviewUrl(obj, 'hero_3q', liveCloudUrlsById);
              const isSelected = activeProp?.id === obj.id;
              return (
                <button
                  key={obj.id}
                  type="button"
                  data-testid={`simready-prop-card-${obj.id}`}
                  onClick={() => handleOpenProp(obj)}
                  className={`group relative rounded-xl border p-2 flex flex-col items-center gap-1.5 transition-all cursor-pointer text-left ${
                    isSelected
                      ? 'bg-white/12 border-white'
                      : 'bg-surface-dark-3 border-white/10 hover:border-white/35 hover:bg-white/[0.06]'
                  }`}
                  title={`${obj.name} — Click to inspect 360° & stamp to canvas`}
                >
                  {obj.hasGlb && (
                    <span className="absolute top-1.5 right-1.5 px-1 py-0.5 rounded bg-black/75 border border-white/20 text-[8px] font-mono font-bold text-white z-10">
                      360°
                    </span>
                  )}
                  <div className="relative w-full aspect-square rounded-lg bg-[#16161C] border border-white/[0.06] flex items-center justify-center p-1.5 overflow-hidden">
                    {(!preview.thumbUrl || failedThumbIds[obj.id] || !loadedThumbIds[obj.id]) && (
                      <div
                        data-testid={`simready-fallback-${obj.id}`}
                        className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-zinc-400 pointer-events-none"
                      >
                        <Icons.Box className="w-6 h-6 text-zinc-400 group-hover:text-zinc-200 transition-colors" />
                        <span className="text-[8px] font-mono uppercase tracking-wider text-zinc-400">
                          {obj.hasGlb ? '360 GLB' : '3D PROP'}
                        </span>
                      </div>
                    )}
                    {preview.thumbUrl && !failedThumbIds[obj.id] && (
                      <img
                        src={preview.thumbUrl}
                        alt={obj.name}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        onLoad={() => setLoadedThumbIds((prev) => (prev[obj.id] ? prev : { ...prev, [obj.id]: true }))}
                        onError={() => setFailedThumbIds((prev) => (prev[obj.id] ? prev : { ...prev, [obj.id]: true }))}
                        className={`relative z-10 w-full h-full object-contain group-hover:scale-105 transition-all ${
                          loadedThumbIds[obj.id] ? 'opacity-100' : 'opacity-0'
                        }`}
                      />
                    )}
                  </div>
                  <span className="w-full text-[10px] font-semibold text-zinc-200 truncate text-center">
                    {obj.name}
                  </span>
                </button>
              );
            })}
          </div>

          {filteredObjects.length > visibleCount && (
            <button
              type="button"
              onClick={() => setVisibleCount((n) => n + 24)}
              className="w-full py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-bold text-zinc-200 hover:text-white transition-colors cursor-pointer"
            >
              Load More 3D Props ({filteredObjects.length - visibleCount} remaining)
            </button>
          )}
        </>
      )}
    </div>
  );
};
