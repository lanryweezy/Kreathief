import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Icons } from '../../constants';
import type { Artboard, Layer, Project } from '../../types';
import { parseShareLink, resolveShortShareLink, type ResolvedShortShare } from '../../utils/shareUtils';
import {
  buildRemixShareUrl,
  cloneProjectForRemix,
  extractDesignSummary,
  stagePendingRemixProject,
} from '../../utils/remixLinkEngine';
import { useStore } from '../../store/useStore';
import { SEO } from '../SEO';
import { BrandLoader } from '../BrandLoader';
import {
  MarketingShell,
  MARKETING_CARD_CLASS,
  MARKETING_PRIMARY_CTA_CLASS,
  MARKETING_SECONDARY_CTA_CLASS,
} from '../layout/MarketingShell';

const ArtboardPreviewCanvas: React.FC<{ project: Project }> = ({ project }) => {
  const state: any = project.state || {};
  const artboard: Artboard | undefined = Array.isArray(state.artboards) ? state.artboards[0] : undefined;
  const width = Math.max(100, artboard?.width || state.canvasSize?.width || 1080);
  const height = Math.max(100, artboard?.height || state.canvasSize?.height || 1080);
  const bg = state.canvasBackgroundColor || '#0e0e14';
  const layers: Layer[] = Array.isArray(artboard?.layers) ? artboard.layers : [];

  return (
    <div
      data-testid="remix-preview-stage"
      className="relative w-full rounded-[24px] overflow-hidden border border-white/15 bg-[#0a0a10] p-4 sm:p-8 flex items-center justify-center shadow-[0_30px_90px_rgba(0,0,0,0.75)]"
    >
      <div
        className="relative w-full max-w-[460px] rounded-xl overflow-hidden border border-white/15 shadow-2xl"
        style={{ aspectRatio: `${width} / ${height}`, backgroundColor: bg }}
      >
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full block" role="img" aria-label={project.name}>
          <rect x={0} y={0} width={width} height={height} fill={bg} />
          {layers.map((layer) => {
            if (layer.visible === false) {
              return null;
            }
            const opacity = typeof layer.opacity === 'number' ? layer.opacity : 1;
            const rot = typeof layer.rotation === 'number' ? layer.rotation : 0;
            const lw = Math.max(1, (layer as any).width || 120);
            const lh = Math.max(1, (layer as any).height || 60);
            const cx = layer.x + lw / 2;
            const cy = layer.y + lh / 2;
            const transform = rot ? `rotate(${rot} ${cx} ${cy})` : undefined;

            if (layer.type === 'image' && layer.src) {
              return (
                <image
                  key={layer.id}
                  href={layer.src}
                  x={layer.x}
                  y={layer.y}
                  width={lw}
                  height={lh}
                  opacity={opacity}
                  transform={transform}
                  preserveAspectRatio="xMidYMid slice"
                />
              );
            }

            if (layer.type === 'text') {
              const fontSize = Math.max(12, layer.fontSize || 36);
              const lines = String(layer.text || '').split('\n');
              return (
                <text
                  key={layer.id}
                  x={layer.x}
                  y={layer.y + fontSize}
                  fill={layer.color || '#ffffff'}
                  fontFamily={layer.fontFamily || 'Inter, sans-serif'}
                  fontSize={fontSize}
                  fontWeight={layer.fontWeight || 700}
                  opacity={opacity}
                  transform={transform}
                >
                  {lines.map((line, idx) => (
                    <tspan key={idx} x={layer.x} dy={idx === 0 ? 0 : fontSize * 1.18}>
                      {line}
                    </tspan>
                  ))}
                </text>
              );
            }

            const fill = (layer as any).color || (layer as any).fill || '#ffffff';
            if (layer.type === 'circle') {
              return (
                <ellipse
                  key={layer.id}
                  cx={cx}
                  cy={cy}
                  rx={lw / 2}
                  ry={lh / 2}
                  fill={fill}
                  opacity={opacity}
                  transform={transform}
                />
              );
            }

            return (
              <rect
                key={layer.id}
                x={layer.x}
                y={layer.y}
                width={lw}
                height={lh}
                rx={(layer as any).cornerRadius || 0}
                fill={fill}
                opacity={opacity}
                transform={transform}
              />
            );
          })}
        </svg>
      </div>
    </div>
  );
};

export const RemixDesignPage: React.FC = () => {
  const { slug } = useParams<{ slug?: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const user = useStore((s) => s.user);
  const setUser = useStore((s) => s.setUser);

  const [project, setProject] = useState<Project | null>(null);
  const [resolution, setResolution] = useState<ResolvedShortShare | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [isUnlocking, setIsUnlocking] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const shareParam = searchParams.get('share');
  const refParam = searchParams.get('ref');

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setPasswordError('');

    const load = async () => {
      if (slug) {
        const res = await resolveShortShareLink(slug);
        if (!active) {
          return;
        }
        setResolution(res);
        if (res.status === 'ok') {
          setProject(res.project);
        } else {
          setProject(null);
        }
      } else if (shareParam) {
        const parsed = await parseShareLink(window.location.href);
        if (!active) {
          return;
        }
        setProject(parsed);
        setResolution(null);
      } else {
        setProject(null);
        setResolution(null);
      }
      if (active) {
        setIsLoading(false);
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [slug, shareParam]);

  const summary = useMemo(() => (project ? extractDesignSummary(project) : null), [project]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!slug || !password || isUnlocking) {
      return;
    }
    setIsUnlocking(true);
    setPasswordError('');
    try {
      const unlocked = await resolveShortShareLink(slug, password);
      setResolution(unlocked);
      if (unlocked.status === 'ok') {
        setProject(unlocked.project);
      } else if (unlocked.status === 'invalid_password') {
        setPasswordError(unlocked.error || 'Incorrect password.');
      }
    } finally {
      setIsUnlocking(false);
    }
  };

  const handleRemixNow = () => {
    if (!project) {
      return;
    }
    const cloned = cloneProjectForRemix(project, slug);
    stagePendingRemixProject(cloned);

    if (!user) {
      setUser({
        id: `remix_guest_${Date.now().toString(36)}`,
        name: 'Remix Creator',
        email: 'remix@kreathief.app',
        plan: 'free',
        isGuest: true,
      });
    }

    const nextQuery = new URLSearchParams({ remix: '1' });
    if (refParam) {
      nextQuery.set('ref', refParam);
    }
    navigate(`/editor?${nextQuery.toString()}`);
  };

  const handleCopyRemixUrl = async () => {
    try {
      const url = slug
        ? buildRemixShareUrl(
            window.location.origin,
            { slug, isServerBacked: true, url: window.location.href },
            refParam || undefined
          )
        : window.location.href;
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  if (isLoading) {
    return <BrandLoader fullScreen size="lg" label="Loading remixable design..." />;
  }

  if (resolution?.status === 'password_required' || resolution?.status === 'invalid_password') {
    const projectLabel = resolution.status === 'password_required' ? resolution.projectName : 'Protected Design';
    return (
      <MarketingShell activeSection="tools" showFinalCta={false}>
        <div className="max-w-md mx-auto px-6 py-24">
          <form onSubmit={handleUnlock} className={`${MARKETING_CARD_CLASS} p-7 space-y-4`}>
            <p className="text-[11px] font-mono uppercase tracking-widest text-zinc-400">Protected Remix Link</p>
            <h1 className="text-xl font-black text-white">{projectLabel}</h1>
            <p className="text-xs text-zinc-400">Enter the password shared by the designer to preview and remix.</p>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/15 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-white/40"
            />
            {passwordError && <p className="text-xs text-red-400">{passwordError}</p>}
            <button
              type="submit"
              disabled={!password || isUnlocking}
              className={`w-full ${MARKETING_PRIMARY_CTA_CLASS}`}
            >
              {isUnlocking ? 'Unlocking...' : 'Unlock & Preview Remix'}
            </button>
          </form>
        </div>
      </MarketingShell>
    );
  }

  if (!project || !summary) {
    return (
      <MarketingShell activeSection="tools" showFinalCta={false}>
        <div className="max-w-xl mx-auto px-6 py-28 text-center space-y-5">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.06] border border-white/15 font-mono text-[10px] uppercase tracking-widest text-zinc-300">
            Kreathief Remix Studio
          </span>
          <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight">Design Link Unavailable</h1>
          <p className="text-sm text-zinc-400 leading-relaxed">
            This remixable design link may have expired or been removed. Open Kreathief Studio to create or share a
            fresh remixable layout.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link to="/editor" className={MARKETING_PRIMARY_CTA_CLASS}>
              Open Kreathief Studio
            </Link>
            <Link to="/tools" className={MARKETING_SECONDARY_CTA_CLASS}>
              Browse Free Tools
            </Link>
          </div>
        </div>
      </MarketingShell>
    );
  }

  return (
    <MarketingShell activeSection="tools" ctaLabel="Remix Free" onCtaClick={handleRemixNow} showFinalCta={false}>
      <SEO
        title={`Remix "${project.name}" in Kreathief — Editable Design Clone`}
        description={`Clone and customize "${project.name}" (${summary.width}x${summary.height}, ${summary.layerCount} editable layers) in 1 click inside Kreathief Studio.`}
        url={typeof window !== 'undefined' ? window.location.href : 'https://www.kreathief.com/remix'}
      />

      <main className="max-w-6xl mx-auto px-6 pt-10 pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          {/* Left: Live Proportional Canvas Preview */}
          <div className="lg:col-span-7">
            <ArtboardPreviewCanvas project={project} />
          </div>

          {/* Right: 1-Click Remix Metadata & Viral Distribution Card */}
          <div className="lg:col-span-5 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 font-mono text-[10px] font-bold uppercase tracking-widest text-emerald-300">
              <span>Editable Kreathief Remix</span>
            </div>

            <div className="space-y-3">
              <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-white leading-tight">
                {project.name}
              </h1>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Open a 100% editable clone of this design in your browser with every text layer, shape, palette, and
                cutout unlocked—no watermark, no desktop software required.
              </p>
            </div>

            {/* Specs Grid */}
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3">
                <div className="text-[10px] font-mono uppercase text-zinc-500">Canvas</div>
                <div className="text-sm font-bold text-white mt-0.5">
                  {summary.width}x{summary.height}
                </div>
              </div>
              <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3">
                <div className="text-[10px] font-mono uppercase text-zinc-500">Layers</div>
                <div className="text-sm font-bold text-white mt-0.5">{summary.layerCount} editable</div>
              </div>
              <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3">
                <div className="text-[10px] font-mono uppercase text-zinc-500">Artboards</div>
                <div className="text-sm font-bold text-white mt-0.5">{summary.artboardCount}</div>
              </div>
            </div>

            {/* Palette Swatches & Fonts */}
            {(summary.swatches.length > 0 || summary.fonts.length > 0) && (
              <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 space-y-3">
                {summary.swatches.length > 0 && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono uppercase text-zinc-400">Palette</span>
                    <div className="flex items-center gap-1.5">
                      {summary.swatches.map((hex) => (
                        <span
                          key={hex}
                          title={hex}
                          className="w-5 h-5 rounded-full border border-white/25"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </div>
                )}
                {summary.fonts.length > 0 && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono uppercase text-zinc-400">Fonts</span>
                    <span className="text-xs text-zinc-200 truncate">{summary.fonts.join(', ')}</span>
                  </div>
                )}
              </div>
            )}

            {/* Primary Viral Actions */}
            <div className="space-y-3 pt-1">
              <button
                type="button"
                data-testid="remix-in-kreathief-btn"
                onClick={handleRemixNow}
                className={`w-full ${MARKETING_PRIMARY_CTA_CLASS}`}
              >
                <span>Remix in Kreathief</span>
                <Icons.ArrowRight className="w-4 h-4" />
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  data-testid="remix-copy-link-btn"
                  onClick={handleCopyRemixUrl}
                  className="py-2.5 px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-xs font-bold text-zinc-200 transition-colors"
                >
                  {copiedLink ? 'Remix Link Copied' : 'Copy Remix Link'}
                </button>
                <Link
                  to="/auth?mode=signup&redirect=/editor"
                  className="py-2.5 px-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.1] border border-white/10 text-xs font-bold text-zinc-300 text-center transition-colors"
                >
                  Create Free Account
                </Link>
              </div>
            </div>

            <p className="text-[11px] text-zinc-500 font-mono">
              Powered by Kreathief Studio · Zero watermarks · Export 4K PNG, SVG, PSD &amp; CMYK PDF free.
            </p>
          </div>
        </div>
      </main>
    </MarketingShell>
  );
};

export default RemixDesignPage;
