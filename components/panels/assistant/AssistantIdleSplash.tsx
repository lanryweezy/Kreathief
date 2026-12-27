import React from 'react';

interface AssistantIdleSplashProps {
  hasLayers: boolean;
  isRefining: boolean;
  onSelectPrompt: (prompt: string) => void;
  onRunRestyle: (prompt: string, isMotion?: boolean) => void;
}

const STARTER_PROMPTS = [
  {
    label: 'Fintech app launch ad with 3D phone mockup',
    prompt:
      'Modern fintech square ad on deep forest green, bold lime-green and white split headline, 3/4 angled smartphone mockup hero-cutout with floating 3D coins, neon pill CTA button and app store badges',
  },
  {
    label: 'Editorial summit poster with speaker cards',
    prompt:
      'Editorial African AI Summit poster in Lagos, obsidian monochrome with crisp silver grid lines, bold display headline and 3 structured speaker cards',
  },
  {
    label: 'Citrus beverage ad with bold display type',
    prompt:
      'High-impact commercial citrus soda ad on warm ivory backdrop, giant vivid forest green block lettering behind an angled condensation-beaded green can with flying lemon slices, lime wedges, mint leaves, and a navy circular price badge',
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
  ({ hasLayers, isRefining, onSelectPrompt, onRunRestyle }) => (
    <div className="space-y-4 pt-2" data-testid="agent-idle-splash">
      <div className="px-1">
        <h4 className="text-sm font-semibold text-white tracking-tight">Creative Director</h4>
        <p className="text-[11px] text-zinc-400 mt-1 leading-relaxed">
          Describe a design, target layers with <span className="text-zinc-200 font-mono">@Layer</span>, or type{' '}
          <span className="text-zinc-200 font-mono">/</span> for commands.
        </p>
      </div>

      <div className="space-y-1.5" data-testid="agent-starter-prompts">
        {STARTER_PROMPTS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            data-testid="agent-starter-prompt-btn"
            onClick={() => onSelectPrompt(preset.prompt)}
            className="w-full text-left px-3 py-2.5 bg-[#101013] hover:bg-white/[0.06] border border-white/10 hover:border-white/25 rounded-xl transition-all text-[12px] text-zinc-200 hover:text-white truncate"
            title={preset.prompt}
          >
            {preset.label}
          </button>
        ))}
        <button
          type="button"
          data-testid="agent-open-slash-trends-btn"
          onClick={() => onSelectPrompt('/trend')}
          className="px-1 pt-1 text-[11px] text-zinc-400 hover:text-zinc-200 transition-colors flex items-center gap-1"
        >
          <span className="font-mono text-zinc-300">/</span>
          <span>Browse 2027 trend workflows &amp; commands</span>
        </button>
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
