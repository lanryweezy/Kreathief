import React from 'react';
import { TREND_WORKFLOWS_2027, type TrendWorkflow2027Id } from '../../../services/trendWorkflows2027';

interface AssistantIdleSplashProps {
  hasLayers: boolean;
  isRefining: boolean;
  onSelectPrompt: (prompt: string) => void;
  onApply2027Trend: (id: TrendWorkflow2027Id, slashCommand: string) => void;
  onRunRestyle: (prompt: string, isMotion?: boolean) => void;
}

const STARTER_BRIEFS = [
  {
    label: 'Avant-Garde Chrome Poster',
    prompt:
      'Avant-garde liquid chrome 3D sculptural lettering poster on obsidian black, metallic reflections, brutalist corner micro-typography with hairline rules',
  },
  {
    label: 'Commercial Beverage Launch',
    prompt:
      'High-impact commercial citrus soda ad on warm ivory backdrop, giant vivid forest green block lettering behind an angled condensation-beaded green can with flying lemon slices, lime wedges, mint leaves, and a navy circular price badge',
  },
  {
    label: 'Fintech Product Launch Ad',
    prompt:
      'Modern fintech square ad on deep forest green, bold lime-green and white split headline, 3/4 angled smartphone mockup hero-cutout with floating 3D coins, neon pill CTA button and app store badges',
  },
  {
    label: 'Tech Summit Keynote Poster',
    prompt:
      'Editorial African AI Summit poster in Lagos, obsidian monochrome with crisp silver grid lines, bold display headline and 3 structured speaker cards',
  },
  {
    label: 'Afrobeats Concert Story',
    prompt:
      'High-energy Afrobeats live concert 9:16 Instagram story, bold kinetic display typography, warm amber spotlights, ticket CTA footer',
  },
] as const;

const ART_DIRECTION_RESTYLES = [
  {
    label: 'Swiss Minimalist',
    prompt:
      'Redesign with a Swiss Minimalist aesthetic: strict grid, ample negative space, clean sans-serif typography, restrained palette.',
  },
  {
    label: 'Editorial Luxury',
    prompt:
      'Redesign with an Editorial Luxury aesthetic: refined serif typography, muted warm tones, magazine hierarchy.',
  },
  {
    label: 'Brutalist Bold',
    prompt: 'Redesign with a Brutalist aesthetic: raw edges, high contrast typography, neo-grotesque scale.',
  },
  {
    label: 'Kinetic Motion',
    prompt: 'Cinematic staggered entrance choreography for every element.',
    isMotion: true,
  },
] as const;

export const AssistantIdleSplash: React.FC<AssistantIdleSplashProps> = React.memo(
  ({ hasLayers, isRefining, onSelectPrompt, onApply2027Trend, onRunRestyle }) => (
    <div className="space-y-5 pt-1">
      <div className="p-4 rounded-2xl bg-[#101013] border border-white/10">
        <h4 className="text-sm font-semibold text-white tracking-tight">Creative Director</h4>
        <p className="text-[11px] text-zinc-400 mt-1 leading-relaxed">
          Generate multi-direction concepts side by side on the canvas, paste a visual reference, type{' '}
          <span className="text-zinc-200 font-mono">@Layer</span> to target layers, or type{' '}
          <span className="text-zinc-200 font-mono">/</span> for instant studio commands.
        </p>
      </div>

      {/* 1-Click 2027 Trend Workflows */}
      <div className="space-y-2" data-testid="trend-workflows-2027-strip">
        <div className="flex items-center justify-between px-1">
          <span className="text-micro font-semibold text-zinc-400 uppercase tracking-widest">2027 Trend Workflows</span>
          <span className="text-[9px] font-mono text-zinc-500">{hasLayers ? '1-click apply' : '1-click prompt'}</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {TREND_WORKFLOWS_2027.map((wf) => (
            <button
              key={wf.id}
              type="button"
              data-testid={`trend-wf-btn-${wf.id}`}
              onClick={() => onApply2027Trend(wf.id, wf.slashCommand)}
              className="text-left px-2.5 py-2 bg-[#101013] hover:bg-white/[0.07] border border-white/10 hover:border-white/25 rounded-xl transition-all group"
              title={wf.tagline}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <span
                    className="w-2 h-2 rounded-full shrink-0 border border-white/25"
                    style={{ backgroundColor: wf.palette.accent }}
                  />
                  <span className="text-[11px] font-semibold text-zinc-200 group-hover:text-white truncate">
                    {wf.name.split(' & ')[0]}
                  </span>
                </span>
                <span className="text-[9px] font-mono text-zinc-500 shrink-0">{wf.slashCommand}</span>
              </div>
              <span className="text-[9.5px] text-zinc-500 line-clamp-1 mt-0.5 block">{wf.tagline}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <span className="text-micro font-semibold text-zinc-500 uppercase tracking-widest block px-1">
          Starter Briefs
        </span>
        <div className="grid grid-cols-1 gap-1.5">
          {STARTER_BRIEFS.map((preset, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => onSelectPrompt(preset.prompt)}
              className="text-left px-3 py-2.5 bg-[#101013] hover:bg-white/[0.06] border border-white/10 hover:border-white/25 rounded-xl transition-all group"
            >
              <span className="text-micro font-semibold text-zinc-200 group-hover:text-white block">
                {preset.label}
              </span>
              <span className="text-micro text-zinc-500 line-clamp-1 mt-0.5">{preset.prompt}</span>
            </button>
          ))}
        </div>
      </div>

      {hasLayers && !isRefining && (
        <div className="pt-4 text-left space-y-2 border-t border-white/10">
          <span className="text-micro font-semibold text-zinc-400 uppercase tracking-widest block px-1">
            Art Direction Restyle
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            {ART_DIRECTION_RESTYLES.map((style, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onRunRestyle(style.prompt, 'isMotion' in style ? style.isMotion : false)}
                className="px-2.5 py-2 bg-[#101013] hover:bg-white/10 border border-white/10 hover:border-white/25 rounded-xl transition-all text-center"
              >
                <span className="text-micro font-semibold text-zinc-200 hover:text-white">{style.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
);
AssistantIdleSplash.displayName = 'AssistantIdleSplash';
