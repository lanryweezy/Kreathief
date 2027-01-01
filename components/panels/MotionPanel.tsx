import React from 'react';
import {
  AnimationSettings,
  ArtboardCameraPreset,
  ArtboardMotionOverlayPreset,
  KineticTextAnimation,
  SocialSafeZonePreset,
} from '../../types';
import { Icons } from '../../constants';
import { PanelHeader } from './PanelHeader';
import { log } from '../../utils/log';
import { motionAudioEngine } from '../../utils/motion/motionAudioEngine';
import { MotionCampaignBuilderSection } from './motion/MotionCampaignBuilderSection';
import { MOTION_RECIPES, buildMotionRecipeLayers, type MotionRecipeId } from '../../services/motionRecipes';
import { ARTBOARD_TRANSITION_OPTIONS } from '../../utils/motion/artboardTransitions';

// Code-split secondary/tab-gated Motion Studio sections so opening MotionPanel does not eagerly parse 12 heavy studios
const VoiceoverStudioSection = React.lazy(() =>
  import('./motion/VoiceoverStudioSection').then((m) => ({ default: m.VoiceoverStudioSection }))
);
const AutoCaptionsAndReelSection = React.lazy(() =>
  import('./motion/AutoCaptionsAndReelSection').then((m) => ({ default: m.AutoCaptionsAndReelSection }))
);
const ArtboardBridgeSection = React.lazy(() =>
  import('./motion/ArtboardBridgeSection').then((m) => ({ default: m.ArtboardBridgeSection }))
);
const OpenRouterVideoStudioSection = React.lazy(() =>
  import('./motion/OpenRouterVideoStudioSection').then((m) => ({ default: m.OpenRouterVideoStudioSection }))
);
const TalkingPresenterSection = React.lazy(() =>
  import('./motion/TalkingPresenterSection').then((m) => ({ default: m.TalkingPresenterSection }))
);
const VideoDubSection = React.lazy(() =>
  import('./motion/VideoDubSection').then((m) => ({ default: m.VideoDubSection }))
);
const SoundtrackAndSfxSection = React.lazy(() =>
  import('./motion/SoundtrackAndSfxSection').then((m) => ({ default: m.SoundtrackAndSfxSection }))
);
const ElementAndSeriesLockerSection = React.lazy(() =>
  import('./motion/ElementAndSeriesLockerSection').then((m) => ({ default: m.ElementAndSeriesLockerSection }))
);
const KeyframeGraphAndRigSection = React.lazy(() =>
  import('./motion/KeyframeGraphAndRigSection').then((m) => ({ default: m.KeyframeGraphAndRigSection }))
);
const DataMotionSection = React.lazy(() =>
  import('./motion/DataMotionSection').then((m) => ({ default: m.DataMotionSection }))
);
const ReferenceReelExtractorSection = React.lazy(() =>
  import('./motion/ReferenceReelExtractorSection').then((m) => ({ default: m.ReferenceReelExtractorSection }))
);
const RetentionQaSection = React.lazy(() =>
  import('./motion/RetentionQaSection').then((m) => ({ default: m.RetentionQaSection }))
);

const MotionSectionFallback = (
  <div className="h-24 rounded-xl bg-white/[0.04] border border-white/[0.06] animate-pulse" />
);

const ANIMATION_TYPES = [
  { type: 'none', label: 'None', icon: Icons.Slash || Icons.X },
  { type: 'fade', label: 'Fade', icon: Icons.Eye },
  { type: 'slide', label: 'Slide', icon: Icons.ArrowRight },
  { type: 'zoom', label: 'Zoom', icon: Icons.Maximize },
  { type: 'rotate', label: 'Rotate', icon: Icons.RotateCw },
  { type: 'bounce', label: 'Bounce', icon: Icons.Activity },
  { type: 'pulse', label: 'Pulse', icon: Icons.Zap },
  { type: 'shake', label: 'Shake', icon: Icons.AlertTriangle },
  { type: 'flip', label: 'Flip', icon: Icons.RefreshCw },
  { type: 'float', label: 'Float', icon: Icons.Cloud },
  { type: 'path', label: 'Motion Path', icon: Icons.Compass || Icons.Play },
];

const EASING_OPTIONS = [
  { value: 'spring', label: 'Spring (Physics)' },
  { value: 'expo-out', label: 'Expo Out (Snappy)' },
  { value: 'back-out', label: 'Back Out (Overshoot)' },
  { value: 'elastic', label: 'Elastic Pop' },
  { value: 'bounce', label: 'Bounce' },
  { value: 'glitch', label: 'Glitch Step' },
  { value: 'ease-out', label: 'Ease Out' },
  { value: 'ease-in-out', label: 'Ease In Out' },
  { value: 'ease-in', label: 'Ease In' },
  { value: 'linear', label: 'Linear' },
];

const LOOP_TYPES = [
  { type: 'none', label: 'None' },
  { type: 'float', label: 'Float' },
  { type: 'pulse', label: 'Pulse' },
  { type: 'bounce', label: 'Bounce' },
  { type: 'shake', label: 'Shake' },
  { type: 'rotate', label: 'Spin' },
] as const;

const EXIT_TYPES = [
  { type: 'none', label: 'None' },
  { type: 'fade', label: 'Fade Out' },
  { type: 'slide', label: 'Slide Out' },
  { type: 'zoom', label: 'Zoom Out' },
  { type: 'flip', label: 'Flip Out' },
] as const;

const KINETIC_TEXT_PRESETS: Array<{ id: KineticTextAnimation; label: string }> = [
  { id: 'none', label: 'Off' },
  { id: 'mask-rise', label: 'Mask Rise' },
  { id: 'word-pop', label: 'Word Pop' },
  { id: 'char-wave', label: 'Char Wave' },
  { id: 'typewriter', label: 'Typewriter' },
  { id: 'glitch-decode', label: 'Glitch Decode' },
];

const SAFE_ZONE_PRESETS: Array<{ id: SocialSafeZonePreset; label: string }> = [
  { id: 'none', label: 'Off' },
  { id: 'tiktok', label: 'TikTok' },
  { id: 'reels', label: 'IG Reels' },
  { id: 'shorts', label: 'YT Shorts' },
];

const CAMERA_PRESETS: Array<{ id: ArtboardCameraPreset; label: string }> = [
  { id: 'static', label: 'Static' },
  { id: 'ken-burns', label: 'Ken Burns' },
  { id: 'dolly-push', label: 'Dolly Push' },
  { id: 'beat-punch', label: 'Beat Punch' },
  { id: 'handheld', label: 'Handheld' },
];

const OVERLAY_PRESETS: Array<{ id: ArtboardMotionOverlayPreset; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'gold-dust', label: 'Gold Dust' },
  { id: 'confetti', label: 'Confetti' },
  { id: 'laser-sweep', label: 'Laser Sweep' },
  { id: 'light-leak', label: 'Light Leak' },
];

import { useStore } from '../../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { generateBeatSyncedDelays, analyzeAudioBeatSync } from '../../utils/motion/beatSync';
import { extractPathFromLayer } from '../../utils/motion/motionPath';
import { getArtboardMotionDuration } from '../../utils/motion/motionEngine';
import { AI_CREDIT_COSTS, formatCreditCost } from '../../config/creditCosts';
import {
  buildRoleChoreography,
  classifyLayerRole,
  getPresetArtboardMotion,
  type MotionChoreographyPreset,
} from '../../services/aiMotionDirector';

const PAGE_ANIMATIONS: Array<{ id: MotionChoreographyPreset; label: string; icon: any; desc: string; badge?: string }> =
  [
    {
      id: 'ad_hook',
      label: 'Viral Ad Hook (0-3s)',
      icon: Icons.Zap,
      desc: 'Instant hero snap, kinetic headline slam, pulsing CTA',
      badge: 'PRO',
    },
    {
      id: 'luxury',
      label: 'Luxury Editorial',
      icon: Icons.Sparkles,
      desc: 'Cinematic backdrop fade, floating hero, smooth serif glide',
      badge: 'PRO',
    },
    {
      id: 'concert_hype',
      label: 'Concert & Nightlife Hype',
      icon: Icons.Activity,
      desc: 'High-energy kinetic zoom, badge pop, rapid beat stagger',
    },
    {
      id: 'fintech_clean',
      label: 'Apple / Fintech Launch',
      icon: Icons.ArrowRight,
      desc: 'Precision vertical glide with clean executive pacing',
    },
    {
      id: 'qsr_promo',
      label: 'Food & Promo Burst',
      icon: Icons.Zap,
      desc: 'Bouncy hero pop, pulsing price badge, bold CTA entrance',
    },
    {
      id: 'streetwear',
      label: 'Streetwear Drop',
      icon: Icons.Maximize,
      desc: 'Punchy kinetic zoom + sharp staggered impact',
    },
    { id: 'sleek', label: 'Sleek', icon: Icons.ArrowRight, desc: 'Smooth directional slides with staggered delays' },
    { id: 'party', label: 'Party', icon: Icons.Activity, desc: 'Bouncy, energetic pop-ins' },
    { id: 'corporate', label: 'Corporate', icon: Icons.Eye, desc: 'Professional, subtle fade-ins' },
    { id: 'playful', label: 'Playful', icon: Icons.RefreshCw, desc: 'Rotating and scaling in' },
  ];

const VIRAL_MOTION_PRESETS: Array<{ id: string; label: string; prompt: string }> = [
  {
    id: 'orbit',
    label: '360 Orbit',
    prompt: 'Smooth 360-degree commercial studio camera orbit around the hero subject with crisp rim lighting',
  },
  {
    id: 'dolly',
    label: 'Dolly Zoom',
    prompt: 'Dramatic cinematic dolly zoom push-in on the hero subject with shallow depth of field and soft glow',
  },
  {
    id: 'melt',
    label: 'Liquid Melt',
    prompt:
      'Surreal glossy liquid melt transformation cascading smoothly across the subject in high-frame-rate studio light',
  },
  {
    id: 'inflate',
    label: 'Inflate Pop',
    prompt: 'Playful 3D vinyl balloon inflate and floating levitation motion with glossy specular reflections',
  },
  {
    id: 'earth_zoom',
    label: 'Earth Zoom',
    prompt: 'Hyper-fast cinematic zoom-out reveal pulling smoothly back from tight macro detail to an epic wide view',
  },
  {
    id: 'light_sweep',
    label: 'Light Sweep',
    prompt: 'Editorial luxury studio lighting sweep with subtle floating particles and refined slow camera drift',
  },
];

import { PanelErrorBoundary } from './PanelErrorBoundary';

interface MotionPanelProps {
  onPreviewMotion?: (settings: AnimationSettings) => void;
}

export const MotionPanel = React.memo(({ onPreviewMotion }: MotionPanelProps) => {
  const { artboards, activeArtboardId, selectedLayerIds, updateLayer } = useStore(
    useShallow((state) => ({
      artboards: state.artboards,
      activeArtboardId: state.activeArtboardId,
      selectedLayerIds: state.selectedLayerIds,
      updateLayer: state.updateLayer,
    }))
  );

  const [bpm, setBpm] = React.useState<number>(128);
  const [subdivision, setSubdivision] = React.useState<'whole' | 'half' | 'quarter' | 'eighth'>('quarter');
  const [isAnalyzingAudio, setIsAnalyzingAudio] = React.useState(false);
  const [isGeneratingReel, setIsGeneratingReel] = React.useState(false);
  const [reelStatus, setReelStatus] = React.useState<string>('');
  const [selectedMotionPreset, setSelectedMotionPreset] = React.useState<string>('orbit');
  const [motionStageTab, setMotionStageTab] = React.useState<'enter' | 'loop' | 'exit'>('enter');
  type MotionStudioTab = 'video' | 'script' | 'animate' | 'voice' | 'qa';
  const [studioFocusTab, setStudioFocusTabState] = React.useState<MotionStudioTab>(() => {
    try {
      const saved = localStorage.getItem('kreathief_motion_focus_tab');
      if (saved === 'video' || saved === 'script' || saved === 'animate' || saved === 'voice' || saved === 'qa') {
        return saved;
      }
      if (saved === 'ai-video') {
        return 'video';
      }
      if (saved === 'audio') {
        return 'voice';
      }
      if (saved === 'data') {
        return 'animate';
      }
    } catch {
      // Ignore storage errors
    }
    return 'script';
  });
  const setStudioFocusTab = React.useCallback((tab: MotionStudioTab) => {
    setStudioFocusTabState(tab);
    try {
      localStorage.setItem('kreathief_motion_focus_tab', tab);
    } catch {
      // Ignore storage errors
    }
  }, []);
  const audioInputRef = React.useRef<HTMLInputElement>(null);
  const selectedLayerId = selectedLayerIds[selectedLayerIds.length - 1] || null;
  // Imperative loop avoids flatMap intermediate allocations and terminates early on match
  let selectedLayer = null;
  if (selectedLayerId) {
    for (let i = 0; i < artboards.length; i++) {
      const layers = artboards[i].layers;
      for (let j = 0; j < layers.length; j++) {
        if (layers[j].id === selectedLayerId) {
          selectedLayer = layers[j];
          break;
        }
      }
      if (selectedLayer) {
        break;
      }
    }
  }
  const onUpdateLayer = updateLayer;

  const activeArtboard = artboards.find((a) => a.id === activeArtboardId);
  const handleInsertRecipe = React.useCallback(
    (recipeId: MotionRecipeId) => {
      if (!activeArtboard) {
        return;
      }
      const st = useStore.getState();
      st.saveToHistory?.();
      const newLayers = buildMotionRecipeLayers(recipeId, activeArtboard.width || 1080, activeArtboard.height || 1350);
      st.updateArtboard?.(activeArtboard.id, { layers: [...(activeArtboard.layers || []), ...newLayers] });
      st.playMotionFromStart?.(getArtboardMotionDuration([...(activeArtboard.layers || []), ...newLayers], 5));
      st.addToast?.(`Added ${MOTION_RECIPES.find((r) => r.id === recipeId)?.name || 'recipe'} layers.`, 'success');
    },
    [activeArtboard]
  );
  const handleExportHtml = React.useCallback(async () => {
    const st = useStore.getState();
    const boards = st.artboards?.length ? st.artboards : activeArtboard ? [activeArtboard] : [];
    if (boards.length === 0) {
      return;
    }
    try {
      const [{ exportArtboardsToHtmlMotion }, { downloadBlob }] = await Promise.all([
        import('../../services/htmlMotionExportService'),
        import('../../services/exportService'),
      ]);
      const baseName = (activeArtboard?.name || 'kreathief-motion').replace(/[^a-z0-9-_]/gi, '_');
      const { html, sceneCount, totalDurationSec } = exportArtboardsToHtmlMotion(boards, {
        title: activeArtboard?.name || 'Kreathief Motion',
        fps: 30,
      });
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      downloadBlob(blob, `${baseName}.html`);
      st.addToast?.(
        `Exported interactive HTML motion bundle (${sceneCount} scene${sceneCount === 1 ? '' : 's'}, ${totalDurationSec.toFixed(1)}s).`,
        'success'
      );
    } catch (err: unknown) {
      log.warn('[MotionPanel] HTML motion export failed', err);
      const message = err instanceof Error ? err.message : 'HTML motion export failed.';
      st.addToast?.(message, 'error');
    }
  }, [activeArtboard]);
  const handleExportLottie = React.useCallback(async () => {
    if (!activeArtboard) {
      return;
    }
    const st = useStore.getState();
    try {
      const [{ exportArtboardToLottieJson }, { downloadBlob }] = await Promise.all([
        import('../../services/lottieExportService'),
        import('../../services/exportService'),
      ]);
      const json = exportArtboardToLottieJson(activeArtboard, {
        fps: 30,
        name: activeArtboard.name || 'kreathief-motion',
      });
      const blob = new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' });
      downloadBlob(blob, `${(activeArtboard.name || 'kreathief-motion').replace(/[^a-z0-9-_]/gi, '_')}.json`);
      st.addToast?.('Exported editable Lottie .json animation.', 'success');
    } catch (err: any) {
      log.warn('[MotionPanel] Lottie export failed', err);
      st.addToast?.(err?.message || 'Lottie export failed.', 'error');
    }
  }, [activeArtboard]);
  const availablePathLayers = (activeArtboard?.layers || []).filter(
    (l) => l.type === 'path' || (l as any).shapeType === 'path' || !!(l as any).pathData
  );

  const applyBeatSyncToArtboard = () => {
    if (!activeArtboard || activeArtboard.layers.length === 0) {
      return;
    }
    const st = useStore.getState();
    st.saveToHistory?.();

    const layers = activeArtboard.layers;
    const delays = generateBeatSyncedDelays(layers.length, bpm, subdivision);

    layers.forEach((layer, idx) => {
      const existing = layer.animation || {
        type: 'zoom',
        duration: 0.5,
        delay: 0,
        easing: 'ease-out',
        iterationCount: 1,
      };
      const newType = existing.type === 'none' ? 'zoom' : existing.type;
      onUpdateLayer(layer.id, {
        animation: {
          ...existing,
          type: newType,
          delay: delays[idx] || 0,
        },
      });
    });
    st.addToast?.(`Synced ${layers.length} layer${layers.length === 1 ? '' : 's'} to ${bpm} BPM`, 'success');
  };

  const handleAudioUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      return;
    }

    try {
      setIsAnalyzingAudio(true);
      const { track } = await motionAudioEngine.decodeAndAnalyzeFile(file, 96);
      let resolvedBpm = track.detectedBpm || 124;
      try {
        const buffer = await file.arrayBuffer();
        const result = await analyzeAudioBeatSync(buffer);
        if (result?.bpm && result.bpm >= 60 && result.bpm <= 190) {
          resolvedBpm = result.bpm;
        }
      } catch {
        // Keep detectedBpm from waveform onset analyzer
      }
      setBpm(resolvedBpm);
      const st = useStore.getState();
      if (activeArtboard) {
        st.updateArtboard?.(activeArtboard.id, {
          motionSettings: {
            ...(activeArtboard.motionSettings || {}),
            bpm: resolvedBpm,
            audioTrack: { ...track, detectedBpm: resolvedBpm },
          },
        });
        st.setShowMotionTimeline?.(true);
      }
      st.addToast?.(`Retained "${file.name}" (${resolvedBpm} BPM) for synced preview & MP4 audio export`, 'success');
    } catch (err) {
      log.warn('[MotionPanel] Audio beat analysis failed', err);
      useStore.getState().addToast?.('Could not analyze audio file. Please upload a valid MP3 or WAV track.', 'error');
    } finally {
      setIsAnalyzingAudio(false);
      e.target.value = '';
    }
  };

  if (!selectedLayer) {
    const applyPageAnimation = (type: MotionChoreographyPreset) => {
      if (!activeArtboard) {
        return;
      }

      const st = useStore.getState();
      st.saveToHistory?.();
      const W = activeArtboard.width || 1080;
      const H = activeArtboard.height || 1080;
      const choreography = buildRoleChoreography(activeArtboard.layers, W, H, type);

      activeArtboard.layers.forEach((layer) => {
        const animSettings = choreography.get(layer.id) || {
          type: 'none',
          duration: 0,
          delay: 0,
          easing: 'linear',
          iterationCount: 1,
        };
        onUpdateLayer(layer.id, { animation: animSettings });
      });

      // Wire AI Motion Director VirtualCamera + Animated FX overlay onto artboard.motionSettings
      const presetMotion = getPresetArtboardMotion(type, bpm);
      st.updateArtboard?.(activeArtboard.id, {
        motionSettings: {
          ...(activeArtboard.motionSettings || {}),
          ...presetMotion,
        },
      });

      if (type !== 'none') {
        const updatedLayers = activeArtboard.layers.map((l) => ({
          ...l,
          animation: choreography.get(l.id) || l.animation,
        }));
        const naturalDur = getArtboardMotionDuration(updatedLayers, 5);
        st.playMotionFromStart?.(naturalDur);
        const firstAnimated = Array.from(choreography.values()).find((a) => a.type !== 'none');
        if (firstAnimated) {
          onPreviewMotion?.(firstAnimated);
        }
        st.addToast?.(
          `Applied "${PAGE_ANIMATIONS.find((p) => p.id === type)?.label || type}" 3-plane choreography`,
          'success',
          {
            label: 'Undo (Ctrl+Z)',
            onClick: () => useStore.getState().undo(),
          }
        );
      } else {
        st.addToast?.('Removed all layer animations on this scene', 'info', {
          label: 'Undo (Ctrl+Z)',
          onClick: () => useStore.getState().undo(),
        });
      }
    };

    const timelineLayers = activeArtboard?.layers || [];
    const maxTimelineSec = Math.max(
      2.5,
      ...timelineLayers.map((l) => (l.animation?.delay || 0) + (l.animation?.duration || 0))
    );

    return (
      <div className="flex flex-col h-full bg-surface-dark-2 overflow-hidden">
        <PanelHeader title="Motion" icon={<Icons.Play className="w-5 h-5" />} />

        {/* 4 Calm Studio Tabs: Style & Script | Animate | Voice & Cinema | Retention QA */}
        <div
          data-testid="motion-quick-jump-bar"
          role="tablist"
          aria-label="Motion studio sections"
          className="px-2.5 py-2 border-b border-white/[0.07] bg-surface-dark-2 shrink-0 grid grid-cols-5 gap-1"
        >
          {(
            [
              { id: 'video', label: 'Video' },
              { id: 'script', label: 'Script' },
              { id: 'animate', label: 'Animate' },
              { id: 'voice', label: 'Audio' },
              { id: 'qa', label: 'QA' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={studioFocusTab === item.id}
              data-testid={`motion-studio-tab-${item.id}`}
              onClick={() => setStudioFocusTab(item.id)}
              className={`py-1.5 px-1 rounded-md border text-[10px] font-medium leading-tight whitespace-nowrap transition-colors cursor-pointer ${
                studioFocusTab === item.id
                  ? 'bg-zinc-100 text-zinc-950 border-white'
                  : 'bg-white/[0.03] hover:bg-white/[0.09] border-white/[0.06] text-zinc-300 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="p-4 flex-1 overflow-y-auto custom-scrollbar space-y-6">
          {studioFocusTab === 'video' && (
            <React.Suspense fallback={MotionSectionFallback}>
              <div className="space-y-5">
                <OpenRouterVideoStudioSection activeArtboard={activeArtboard} />

                <div className="h-px bg-white/10 w-full" />

                <ArtboardBridgeSection artboards={artboards} activeArtboard={activeArtboard} />
              </div>
            </React.Suspense>
          )}

          {/* Keep Campaign Builder mounted so generated QC strip & export buttons persist across tab switches */}
          <div className={studioFocusTab === 'script' ? 'space-y-6' : 'hidden'}>
            <button
              type="button"
              data-testid="motion-open-launch-drop-btn"
              onClick={() => window.dispatchEvent(new CustomEvent('open-launch-drop'))}
              className="w-full text-left p-3 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 transition-colors cursor-pointer flex items-center justify-between gap-2"
            >
              <div>
                <div className="text-xs font-bold">1-Click Launch Drop</div>
                <div className="text-[10px] text-zinc-700">
                  1 URL or brief -&gt; 6-piece Launch Film, Reel, Post, X Header, PH Card &amp; 450GSM Mockup
                </div>
              </div>
              <span className="px-1.5 py-0.5 rounded bg-zinc-950 text-zinc-100 text-[9px] font-mono shrink-0">
                OPEN
              </span>
            </button>

            <MotionCampaignBuilderSection />

            <div className="h-px bg-white/10 w-full my-4" />

            <React.Suspense fallback={MotionSectionFallback}>
              <ReferenceReelExtractorSection />
            </React.Suspense>

            <div className="h-px bg-white/10 w-full my-4" />

            {/* Named Motion Recipes (0 credits, 100% live editable vector/text layers) */}
            <div data-testid="motion-recipes-section" className="space-y-2.5">
              <div className="space-y-0.5">
                <h3 className="text-xs font-semibold text-zinc-100">Named Motion Recipes</h3>
                <p className="text-[10.5px] text-zinc-400">
                  Insert 0-credit editable SaaS &amp; editorial rigs directly onto the active scene.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-2">
                {MOTION_RECIPES.map((recipe) => (
                  <button
                    key={recipe.id}
                    type="button"
                    data-testid={`motion-recipe-${recipe.id}`}
                    onClick={() => handleInsertRecipe(recipe.id)}
                    className="w-full text-left p-2.5 rounded-xl bg-surface-dark-3 hover:bg-surface-dark-4 border border-white/[0.08] hover:border-white/25 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-zinc-100">{recipe.name}</span>
                      <span className="px-1.5 py-0.5 rounded bg-white/[0.07] border border-white/10 text-[8px] font-mono text-zinc-300">
                        {recipe.tag}
                      </span>
                    </div>
                    <p className="text-[10px] text-zinc-400 mt-0.5 leading-snug">{recipe.description}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {studioFocusTab === 'animate' && (
            <>
              <div data-testid="motion-presets-section" className="space-y-1 mb-3">
                <h3 className="text-xs font-semibold text-zinc-100">Page Animations</h3>
                <p className="text-[10.5px] text-zinc-400">
                  1-click choreography for all layers on the current artboard.
                </p>
              </div>

              <div className="space-y-2">
                {PAGE_ANIMATIONS.map((pa) => (
                  <button
                    key={pa.id}
                    onClick={() => applyPageAnimation(pa.id)}
                    className="w-full flex items-center gap-3 p-2.5 bg-surface-dark-3 hover:bg-surface-dark-4 border border-white/5 hover:border-white/25 rounded-xl transition-all group cursor-pointer"
                  >
                    <div className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center group-hover:bg-white/15 group-hover:text-white shrink-0">
                      <pa.icon className="w-4 h-4" />
                    </div>
                    <div className="flex-1 text-left min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-white truncate">{pa.label}</span>
                        {pa.badge && (
                          <span className="px-1.5 py-0.5 text-[8px] font-black uppercase rounded bg-white/10 text-zinc-200 border border-white/15">
                            {pa.badge}
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-gray-400 truncate">{pa.desc}</div>
                    </div>
                  </button>
                ))}

                {/* Interactive Multi-Track Choreography Timeline */}
                {timelineLayers.length > 0 && (
                  <div className="mt-3 p-3 rounded-xl bg-black/30 border border-white/10 space-y-2">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[10px] font-black uppercase tracking-wider text-gray-300">
                        Layer Timeline (0s - {maxTimelineSec.toFixed(1)}s)
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            const st = useStore.getState();
                            st.setShowMotionTimeline?.(!st.showMotionTimeline);
                          }}
                          className="px-2 py-0.5 rounded bg-white/5 hover:bg-white/15 text-[9px] font-bold text-gray-300 hover:text-white border border-white/10 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          Timeline
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const st = useStore.getState();
                            const naturalDur = getArtboardMotionDuration(timelineLayers, 5);
                            st.playMotionFromStart?.(naturalDur);
                            const first = timelineLayers.find(
                              (l) => l.animation && l.animation.type !== 'none'
                            )?.animation;
                            if (first) {
                              onPreviewMotion?.(first);
                            }
                          }}
                          className="px-2 py-0.5 rounded bg-white/15 hover:bg-white/25 text-[9px] font-bold text-white border border-white/20 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          Play All
                        </button>
                      </div>
                    </div>
                    <div className="space-y-1.5 max-h-36 overflow-y-auto custom-scrollbar pr-1">
                      {timelineLayers.slice(0, 10).map((layer) => {
                        const role = classifyLayerRole(
                          layer,
                          activeArtboard?.width || 1080,
                          activeArtboard?.height || 1080
                        );
                        const delay = layer.animation?.delay || 0;
                        const dur = layer.animation?.duration || 0;
                        const leftPct = Math.min(92, (delay / maxTimelineSec) * 100);
                        const widthPct = Math.max(
                          dur > 0 ? 8 : 0,
                          Math.min(100 - leftPct, (dur / maxTimelineSec) * 100)
                        );
                        const barColor =
                          role === 'hero-image'
                            ? 'bg-white'
                            : role === 'cta'
                              ? 'bg-zinc-200'
                              : role === 'headline' || role === 'macro-text'
                                ? 'bg-zinc-300'
                                : 'bg-zinc-500';
                        return (
                          <button
                            key={layer.id}
                            type="button"
                            onClick={() => useStore.getState().setSelectedLayerIds?.([layer.id])}
                            className="w-full text-left group cursor-pointer"
                          >
                            <div className="flex items-center justify-between text-[9px] text-gray-400 group-hover:text-white mb-0.5">
                              <span className="truncate max-w-[140px] font-medium">{layer.name || layer.type}</span>
                              <span className="font-mono text-[8px] text-gray-500">
                                {layer.animation?.type && layer.animation.type !== 'none'
                                  ? `${layer.animation.type} ${delay}s+${dur}s`
                                  : 'static'}
                              </span>
                            </div>
                            <div className="h-2 rounded-full bg-white/5 relative overflow-hidden">
                              {widthPct > 0 && (
                                <div
                                  className={`h-full rounded-full ${barColor} transition-all`}
                                  style={{ marginLeft: `${leftPct}%`, width: `${widthPct}%` }}
                                />
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <button
                  onClick={() => applyPageAnimation('none')}
                  className="w-full p-2.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 rounded-xl transition-all text-xs font-bold mt-2"
                >
                  Remove All Animations
                </button>

                <button
                  type="button"
                  data-testid="motion-export-mp4-btn"
                  aria-label="Export Animated MP4 Video"
                  onClick={() => {
                    try {
                      localStorage.setItem('kreathief_export_format', 'mp4');
                    } catch {}
                    window.dispatchEvent(new CustomEvent('open-export-modal'));
                  }}
                  className="w-full flex items-center justify-center gap-2 p-2.5 bg-white hover:bg-zinc-200 text-zinc-950 rounded-xl transition-colors text-xs font-semibold mt-2 cursor-pointer"
                >
                  <Icons.Play className="w-3.5 h-3.5" />
                  <span>Export Animated MP4 Video</span>
                  <span
                    data-testid="credit-cost-badge"
                    aria-hidden="true"
                    className="ml-1 px-1.5 py-0.5 rounded bg-black/10 border border-black/15 text-[9px] font-mono text-[#0A0A0C] normal-case tracking-normal"
                  >
                    {formatCreditCost(AI_CREDIT_COSTS.videoReelLocal)}
                  </span>
                </button>

                <div className="grid grid-cols-2 gap-1.5 mt-1.5">
                  <button
                    type="button"
                    data-testid="motion-export-lottie-btn"
                    onClick={handleExportLottie}
                    title="Export active scene as Lottie .json (0 credits)"
                    className="flex items-center justify-center gap-1.5 px-2 py-2 bg-white/[0.05] hover:bg-white/[0.11] border border-white/[0.12] text-zinc-100 rounded-xl transition-colors text-[11px] font-medium cursor-pointer"
                  >
                    <Icons.Download className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">Lottie .json</span>
                  </button>
                  <button
                    type="button"
                    data-testid="motion-export-html-btn"
                    onClick={handleExportHtml}
                    title="Export all scenes as a self-contained interactive HTML / HyperFrames bundle (0 credits)"
                    className="flex items-center justify-center gap-1.5 px-2 py-2 bg-white/[0.05] hover:bg-white/[0.11] border border-white/[0.12] text-zinc-100 rounded-xl transition-colors text-[11px] font-medium cursor-pointer"
                  >
                    <Icons.Code className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">HTML Embed</span>
                  </button>
                </div>

                <div className="mt-2 pt-2 border-t border-white/10">
                  <span className="block text-[9px] font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                    1-Click Camera &amp; Viral FX Presets
                  </span>
                  <div className="grid grid-cols-3 gap-1.5 mb-2">
                    {VIRAL_MOTION_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setSelectedMotionPreset(preset.id)}
                        className={`px-2 py-1.5 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
                          selectedMotionPreset === preset.id
                            ? 'bg-[#FAFAFA] border-white text-[#0A0A0C]'
                            : 'bg-surface-dark-3 border-white/10 text-gray-300 hover:border-white/30'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  data-testid="motion-ai-video-reel-btn"
                  aria-label="AI Video Reel"
                  disabled={isGeneratingReel}
                  onClick={async () => {
                    if (!activeArtboard || isGeneratingReel) {
                      return;
                    }
                    const st = useStore.getState();
                    const heroImg = (activeArtboard.layers.find(
                      (l) => l.type === 'image' && l.aiProvenance?.role === 'hero-cutout' && (l as any).src
                    ) ||
                      activeArtboard.layers.find(
                        (l) => l.type === 'image' && l.aiProvenance?.role !== 'background' && (l as any).src
                      ) ||
                      activeArtboard.layers.find((l) => l.type === 'image' && (l as any).src)) as any;
                    if (!heroImg) {
                      st.addToast?.('Add an image layer on the canvas first to generate an AI Video Reel.', 'warning');
                      return;
                    }
                    const w = activeArtboard.width || 1080;
                    const h = activeArtboard.height || 1080;
                    const aspectRatio = h > w * 1.3 ? '9:16' : w > h * 1.3 ? '16:9' : '1:1';
                    const activePreset =
                      VIRAL_MOTION_PRESETS.find((p) => p.id === selectedMotionPreset) || VIRAL_MOTION_PRESETS[0];
                    setIsGeneratingReel(true);
                    setReelStatus(`Submitting ${activePreset.label} via OpenRouter...`);
                    try {
                      const [{ generateOrEditOpenRouterVideo }, { createArtboardVideoBackdrop }] = await Promise.all([
                        import('../../services/openrouterVideoService'),
                        import('../../utils/motion/videoBackdropSync'),
                      ]);
                      const result = await generateOrEditOpenRouterVideo({
                        model: 'alibaba/happywan',
                        task: 'generate',
                        prompt: `${activePreset.prompt} on "${heroImg.name || activeArtboard.name || 'hero product'}"`,
                        imageUrl: heroImg.src,
                        aspectRatio,
                        resolution: '480p',
                        duration: 5,
                        generateAudio: true,
                        onProgress: (p) => setReelStatus(p.message),
                      });
                      const backdrop = createArtboardVideoBackdrop({
                        videoUrl: result.videoUrl,
                        posterUrl: heroImg.src,
                        name: `${activePreset.label} AI Reel`,
                        model: result.model,
                        duration: result.durationSec,
                        muted: !result.hasNativeAudio,
                        vignetteOverlay: 0.1,
                      });
                      st.saveToHistory?.();
                      st.updateArtboard?.(activeArtboard.id, {
                        motionSettings: {
                          ...(activeArtboard.motionSettings || {}),
                          videoBackdrop: backdrop,
                        },
                      });
                      st.setShowMotionTimeline?.(true);
                      st.playMotionFromStart?.(result.durationSec);
                      if (result.videoUrl && typeof window !== 'undefined') {
                        const a = document.createElement('a');
                        a.href = result.videoUrl;
                        a.target = '_blank';
                        a.rel = 'noopener noreferrer';
                        a.download = `${(activeArtboard.name || 'kreathief-reel').replace(/[^a-z0-9-_]/gi, '_')}.mp4`;
                        document.body.appendChild(a);
                        a.click();
                        document.body.removeChild(a);
                      }
                      st.addToast?.('AI Video Reel generated via OpenRouter and attached to canvas.', 'success');
                    } catch (err: unknown) {
                      const msg = err instanceof Error ? err.message : 'AI Video Reel generation failed.';
                      st.addToast?.(msg, 'error');
                    } finally {
                      setIsGeneratingReel(false);
                      setReelStatus('');
                    }
                  }}
                  className="w-full flex items-center justify-center gap-2 p-2.5 bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-zinc-100 rounded-xl transition-colors text-xs font-medium mt-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Icons.Sparkles className="w-3.5 h-3.5 text-zinc-200" />
                  <span>{isGeneratingReel ? reelStatus || 'Generating AI Reel...' : 'AI Video Reel'}</span>
                  <span
                    data-testid="credit-cost-badge"
                    aria-hidden="true"
                    className="ml-1 px-1.5 py-0.5 rounded bg-black/40 border border-white/15 text-[9px] font-mono text-zinc-200 normal-case tracking-normal"
                  >
                    {formatCreditCost(AI_CREDIT_COSTS.videoReelAi)}
                  </span>
                </button>
              </div>

              <div className="h-px bg-white/10 w-full my-4" />

              {/* Virtual Camera & Animated FX Overlays */}
              <div className="space-y-3 p-4 bg-surface-dark-3/60 rounded-xl border border-white/5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-zinc-100 flex items-center gap-1.5">
                    <Icons.Sparkles className="w-3.5 h-3.5 text-zinc-400" /> Camera &amp; FX Overlays
                  </span>
                </div>
                <p className="text-[10px] text-gray-400">
                  Apply live virtual camera motion and deterministic animated particle overlays (preview + MP4 export).
                </p>

                <div className="space-y-1.5">
                  <label className="text-[10px] text-gray-400 block">Virtual Camera</label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {CAMERA_PRESETS.map((cam) => {
                      const activeCam = activeArtboard?.motionSettings?.camera || 'static';
                      return (
                        <button
                          key={cam.id}
                          type="button"
                          onClick={() => {
                            if (!activeArtboard) {
                              return;
                            }
                            const st = useStore.getState();
                            st.saveToHistory?.();
                            st.updateArtboard?.(activeArtboard.id, {
                              motionSettings: {
                                ...(activeArtboard.motionSettings || {}),
                                camera: cam.id,
                                bpm,
                                cameraIntensity: activeArtboard.motionSettings?.cameraIntensity ?? 1,
                              },
                            });
                            if (cam.id !== 'static') {
                              st.playMotionFromStart?.(getArtboardMotionDuration(timelineLayers, 5));
                            }
                          }}
                          className={`py-1.5 px-2 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
                            activeCam === cam.id
                              ? 'bg-[#FAFAFA] border-white text-[#0A0A0C]'
                              : 'bg-surface-dark-4 border-white/10 text-gray-300 hover:border-white/30'
                          }`}
                        >
                          {cam.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {activeArtboard?.motionSettings?.camera && activeArtboard.motionSettings.camera !== 'static' && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px]">
                      <span className="text-gray-400">Camera Intensity</span>
                      <span className="text-white font-mono">
                        {(activeArtboard.motionSettings.cameraIntensity ?? 1).toFixed(1)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      aria-label="Camera Intensity"
                      min="0.3"
                      max="2"
                      step="0.1"
                      value={activeArtboard.motionSettings.cameraIntensity ?? 1}
                      onChange={(e) => {
                        useStore.getState().updateArtboard?.(activeArtboard.id, {
                          motionSettings: {
                            ...(activeArtboard.motionSettings || {}),
                            cameraIntensity: parseFloat(e.target.value),
                          },
                        });
                      }}
                      className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-white"
                    />
                  </div>
                )}

                <div className="space-y-1.5 pt-1">
                  <label className="text-[10px] text-gray-400 block">Animated FX Overlay</label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {OVERLAY_PRESETS.map((ov) => {
                      const activeOv = activeArtboard?.motionSettings?.overlay || 'none';
                      return (
                        <button
                          key={ov.id}
                          type="button"
                          onClick={() => {
                            if (!activeArtboard) {
                              return;
                            }
                            const st = useStore.getState();
                            st.saveToHistory?.();
                            st.updateArtboard?.(activeArtboard.id, {
                              motionSettings: {
                                ...(activeArtboard.motionSettings || {}),
                                overlay: ov.id,
                                bpm,
                                overlayIntensity: activeArtboard.motionSettings?.overlayIntensity ?? 1,
                              },
                            });
                            if (ov.id !== 'none') {
                              st.playMotionFromStart?.(getArtboardMotionDuration(timelineLayers, 5));
                            }
                          }}
                          className={`py-1.5 px-2 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
                            activeOv === ov.id
                              ? 'bg-[#FAFAFA] border-white text-[#0A0A0C]'
                              : 'bg-surface-dark-4 border-white/10 text-gray-300 hover:border-white/30'
                          }`}
                        >
                          {ov.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {activeArtboard?.motionSettings?.overlay && activeArtboard.motionSettings.overlay !== 'none' && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px]">
                      <span className="text-gray-400">Overlay Intensity</span>
                      <span className="text-white font-mono">
                        {(activeArtboard.motionSettings.overlayIntensity ?? 1).toFixed(1)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      aria-label="Overlay Intensity"
                      min="0.3"
                      max="2"
                      step="0.1"
                      value={activeArtboard.motionSettings.overlayIntensity ?? 1}
                      onChange={(e) => {
                        useStore.getState().updateArtboard?.(activeArtboard.id, {
                          motionSettings: {
                            ...(activeArtboard.motionSettings || {}),
                            overlayIntensity: parseFloat(e.target.value),
                          },
                        });
                      }}
                      className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-white"
                    />
                  </div>
                )}
              </div>

              <div className="h-px bg-white/10 w-full my-4" />

              {/* 19 Multi-Artboard Scene Transitions */}
              <div className="space-y-2 p-3.5 bg-surface-dark-3/60 rounded-xl border border-white/5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-zinc-100">Scene Transition (19 Presets)</span>
                  <span className="text-[9px] font-mono text-zinc-400">MP4 / Preview</span>
                </div>
                <select
                  data-testid="motion-transition-select"
                  aria-label="Scene transition preset"
                  value={activeArtboard?.motionSettings?.transition || 'crossfade'}
                  onChange={(e) => {
                    if (!activeArtboard) {
                      return;
                    }
                    const st = useStore.getState();
                    st.saveToHistory?.();
                    st.updateArtboard?.(activeArtboard.id, {
                      motionSettings: {
                        ...(activeArtboard.motionSettings || {}),
                        transition: e.target.value,
                      },
                    });
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-surface-dark-4 border border-white/15 text-[11px] text-zinc-100 focus:outline-none focus:border-white/40"
                >
                  {ARTBOARD_TRANSITION_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="h-px bg-white/10 w-full my-4" />

              {/* CSV / JSON Data-Driven Animated Charts */}
              <React.Suspense fallback={MotionSectionFallback}>
                <DataMotionSection activeArtboard={activeArtboard} />
              </React.Suspense>

              <div className="h-px bg-white/10 w-full my-4" />
            </>
          )}

          {studioFocusTab === 'voice' && (
            <React.Suspense fallback={MotionSectionFallback}>
              {/* AI Voiceover Studio (Task 3: MiniMax Turbo / ElevenLabs / Kokoro) */}
              <VoiceoverStudioSection activeArtboard={activeArtboard} timelineLayers={timelineLayers} />

              <div className="h-px bg-white/10 w-full my-4" />

              {/* Soundtrack & Auto-SFX Studio (Task 17: Stable Audio 2.5 + MMAudio v2) */}
              <SoundtrackAndSfxSection
                activeArtboard={activeArtboard}
                timelineLayers={timelineLayers}
                bpm={bpm}
                onBpmChange={setBpm}
              />

              <div className="h-px bg-white/10 w-full my-4" />

              {/* 1-Click Flyer-to-9:16 Reel & Whisper Word-Level Karaoke Auto-Captions (Task 4) */}
              <AutoCaptionsAndReelSection activeArtboard={activeArtboard} timelineLayers={timelineLayers} bpm={bpm} />

              <div className="h-px bg-white/10 w-full my-4" />

              {/* @Element Consistency Locker, Auto-Packed Mega-Sheet & Series Style-Lock */}
              <ElementAndSeriesLockerSection activeArtboard={activeArtboard} />

              <div className="h-px bg-white/10 w-full my-4" />

              {/* HeyGen-Killer Talking Presenter PiP & Smart 3D Photo Frame Auto-Clip (Task 14) */}
              <TalkingPresenterSection activeArtboard={activeArtboard} timelineLayers={timelineLayers} />

              <div className="h-px bg-white/10 w-full my-4" />

              {/* 1-Click Video Dubbing & Language Localization (Task 15) */}
              <VideoDubSection activeArtboard={activeArtboard} />

              <div className="h-px bg-white/10 w-full my-4" />
            </React.Suspense>
          )}

          {studioFocusTab === 'qa' && (
            <React.Suspense fallback={MotionSectionFallback}>
              <RetentionQaSection artboards={artboards} />
            </React.Suspense>
          )}

          {/* Social Reel Safe Zones */}
          <div className="space-y-3 p-4 bg-surface-dark-3/60 rounded-xl border border-white/5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-100 flex items-center gap-1.5">
                <Icons.Maximize className="w-3.5 h-3.5 text-zinc-400" /> Social Safe Zones
              </span>
            </div>

            <div className="space-y-1.5 pt-1">
              <label className="text-[10px] text-gray-400 block">Social Reel Safe-Zone Guide (Preview Only)</label>
              <div className="grid grid-cols-4 gap-1.5">
                {SAFE_ZONE_PRESETS.map((sz) => {
                  const activeZone = activeArtboard?.motionSettings?.socialSafeZone || 'none';
                  return (
                    <button
                      key={sz.id}
                      type="button"
                      onClick={() => {
                        if (!activeArtboard) {
                          return;
                        }
                        useStore.getState().updateArtboard?.(activeArtboard.id, {
                          motionSettings: {
                            ...(activeArtboard.motionSettings || {}),
                            socialSafeZone: sz.id,
                          },
                        });
                      }}
                      className={`py-1.5 px-1.5 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
                        activeZone === sz.id
                          ? 'bg-[#FAFAFA] border-white text-[#0A0A0C]'
                          : 'bg-surface-dark-4 border-white/10 text-gray-300 hover:border-white/30'
                      }`}
                    >
                      {sz.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="h-px bg-white/10 w-full my-4" />

          {/* Beat Sync Section */}
          <div className="space-y-3 p-4 bg-surface-dark-3/60 rounded-xl border border-white/5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                <Icons.Activity className="w-3.5 h-3.5 text-zinc-200" /> Beat Sync
              </span>
              <span className="text-[10px] font-mono text-zinc-200 bg-white/10 px-2 py-0.5 rounded-full">
                {bpm} BPM
              </span>
            </div>
            <p className="text-[10px] text-gray-400">
              Quantize all layer animation entry delays to musical rhythm and beats.
            </p>

            <div className="space-y-2">
              <div className="flex justify-between text-[10px]">
                <span className="text-gray-400">Tempo</span>
                <span className="text-white font-mono">{bpm} BPM</span>
              </div>
              <input
                type="range"
                aria-label="Beats Per Minute"
                min="60"
                max="180"
                step="1"
                value={bpm}
                onChange={(e) => setBpm(parseInt(e.target.value, 10))}
                className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-white"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] text-gray-400 block">Subdivision</label>
              <div className="grid grid-cols-4 gap-1">
                {(['whole', 'half', 'quarter', 'eighth'] as const).map((sub) => (
                  <button
                    key={sub}
                    onClick={() => setSubdivision(sub)}
                    className={`text-[9px] py-1 rounded font-bold capitalize transition-all ${
                      subdivision === sub
                        ? 'bg-[#FAFAFA] text-[#0A0A0C]'
                        : 'bg-surface-dark-4 text-gray-400 hover:text-white'
                    }`}
                  >
                    {sub}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 flex gap-2">
              <input ref={audioInputRef} type="file" accept="audio/*" onChange={handleAudioUpload} className="hidden" />
              <button
                onClick={() => audioInputRef.current?.click()}
                disabled={isAnalyzingAudio}
                className="flex-1 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-[10px] font-bold text-gray-300 transition-all flex items-center justify-center gap-1.5"
              >
                <Icons.Upload className="w-3 h-3" />
                {isAnalyzingAudio ? 'Detecting BPM...' : 'Auto-Detect Track'}
              </button>
              <button
                onClick={applyBeatSyncToArtboard}
                className="flex-1 py-2 bg-[#FAFAFA] hover:bg-white rounded-lg text-[10px] font-bold text-[#0A0A0C] transition-all flex items-center justify-center gap-1.5"
              >
                <Icons.Zap className="w-3 h-3" />
                Apply Sync
              </button>
            </div>
          </div>

          <div className="h-px bg-white/5 w-full my-4" />

          <div className="flex flex-col items-center justify-center p-5 text-center opacity-60 bg-black/20 rounded-2xl border border-white/5">
            <Icons.Layers className="w-6 h-6 mb-2 text-gray-500" />
            <p className="text-[11px] font-bold text-white mb-0.5 uppercase tracking-widest">Custom Layer Animation</p>
            <p className="text-[10px] text-gray-400">
              Select any individual layer to apply specific motion effects or trajectories.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const anim =
    selectedLayer.animation ||
    ({
      type: 'none',
      duration: 1,
      delay: 0,
      easing: 'ease-out',
      iterationCount: 1,
      direction: 'in',
      autoRotate: true,
    } as AnimationSettings);

  const updateAnim = (changes: Partial<AnimationSettings>) => {
    useStore.getState().saveToHistory?.();
    const newAnim = { ...anim, ...changes };
    onUpdateLayer(selectedLayer.id, { animation: newAnim });
    onPreviewMotion?.(newAnim);
  };

  const beginAnimSliderBatch = () => {
    useStore.getState().beginBatch?.();
  };

  const endAnimSliderBatch = () => {
    if ((useStore.getState().__batchDepth || 0) > 0) {
      useStore.getState().endBatch?.();
    }
  };

  return (
    <div className="flex flex-col h-full bg-surface-dark-2 overflow-hidden">
      <PanelHeader title="Motion" icon={<Icons.Play className="w-5 h-5" />} />
      <div
        data-testid="motion-quick-jump-bar"
        role="tablist"
        aria-label="Motion studio sections"
        className="px-3 py-2 border-b border-white/[0.07] bg-surface-dark-2 shrink-0 grid grid-cols-4 gap-1"
      >
        {(
          [
            { id: 'script', label: 'Script' },
            { id: 'animate', label: 'Animate' },
            { id: 'voice', label: 'Audio' },
            { id: 'qa', label: 'QA' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={false}
            data-testid={`motion-studio-tab-${item.id}`}
            onClick={() => {
              useStore.getState().setSelectedLayerIds?.([]);
              setStudioFocusTab(item.id);
            }}
            className="py-1.5 px-1 rounded-md border text-[10.5px] font-medium leading-tight whitespace-nowrap transition-colors cursor-pointer bg-white/[0.03] hover:bg-white/[0.09] border-white/[0.06] text-zinc-300 hover:text-white"
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-5">
        <button
          type="button"
          data-testid="motion-back-to-page-btn"
          onClick={() => {
            useStore.getState().setSelectedLayerIds?.([]);
            setStudioFocusTab('script');
          }}
          className="w-full px-3 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 hover:border-white/25 text-[11px] font-semibold text-zinc-200 hover:text-white flex items-center justify-between transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-1.5">
            <Icons.ChevronLeft className="w-3.5 h-3.5 text-zinc-400" />
            <span>Film Builder &amp; 4-Scene Export</span>
          </span>
          <span className="text-[9px] font-mono text-zinc-400">Scene</span>
        </button>
        {selectedLayer.type === 'text' && (
          <div className="space-y-2 p-3 rounded-xl bg-black/30 border border-white/10">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-300">
                Kinetic Typography
              </span>
              <span className="text-[9px] font-mono text-gray-400">
                {anim.textKinetic && anim.textKinetic !== 'none' ? anim.textKinetic : 'off'}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {KINETIC_TEXT_PRESETS.map((kt) => {
                const isActive = (anim.textKinetic || 'none') === kt.id;
                return (
                  <button
                    key={kt.id}
                    type="button"
                    onClick={() => {
                      updateAnim({
                        textKinetic: kt.id,
                        duration: anim.duration || 1.1,
                      });
                      if (kt.id !== 'none') {
                        const st = useStore.getState();
                        st.playMotionFromStart?.(getArtboardMotionDuration(activeArtboard?.layers || [], 5));
                      }
                    }}
                    className={`py-1.5 px-1.5 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
                      isActive
                        ? 'bg-[#FAFAFA] border-white text-[#0A0A0C]'
                        : 'bg-surface-dark-3 border-white/10 text-gray-300 hover:border-white/30'
                    }`}
                  >
                    {kt.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 3-Stage Motion Tabs: Enter / Idle Loop / Exit */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-black/40 border border-white/10">
          {(
            [
              { id: 'enter', label: '1. Enter', active: anim.type !== 'none' },
              { id: 'loop', label: '2. Loop', active: Boolean(anim.loop && anim.loop.type !== 'none') },
              { id: 'exit', label: '3. Exit', active: Boolean(anim.exit && anim.exit.type !== 'none') },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMotionStageTab(tab.id)}
              className={`py-1.5 px-2 rounded-lg text-[10px] font-bold transition-all flex items-center justify-center gap-1 cursor-pointer ${
                motionStageTab === tab.id
                  ? 'bg-[#FAFAFA] text-[#0A0A0C]'
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <span>{tab.label}</span>
              {tab.active && (
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    motionStageTab === tab.id ? 'bg-emerald-600' : 'bg-emerald-400'
                  }`}
                />
              )}
            </button>
          ))}
        </div>

        {motionStageTab === 'loop' ? (
          <div className="space-y-4">
            <p className="text-[10px] text-gray-400">
              Continuous idle motion that blends smoothly after the entrance completes.
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {LOOP_TYPES.map((lt) => {
                const currentLoopType = anim.loop?.type || 'none';
                return (
                  <button
                    key={lt.type}
                    type="button"
                    onClick={() =>
                      updateAnim({
                        loop:
                          lt.type === 'none'
                            ? { type: 'none', duration: 2.4, intensity: 1 }
                            : {
                                type: lt.type,
                                duration: anim.loop?.duration || 2.4,
                                intensity: anim.loop?.intensity ?? 1,
                              },
                      })
                    }
                    className={`py-2 px-2 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
                      currentLoopType === lt.type
                        ? 'bg-[#FAFAFA] border-white text-[#0A0A0C]'
                        : 'bg-surface-dark-3 border-white/10 text-gray-300 hover:border-white/30'
                    }`}
                  >
                    {lt.label}
                  </button>
                );
              })}
            </div>
            {anim.loop && anim.loop.type !== 'none' && (
              <div className="space-y-3 pt-2 border-t border-white/10">
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px]">
                    <span className="text-gray-400">Cycle Duration</span>
                    <span className="text-white font-mono">{anim.loop.duration}s</span>
                  </div>
                  <input
                    type="range"
                    min="0.4"
                    max="6"
                    step="0.2"
                    value={anim.loop.duration}
                    onPointerDown={beginAnimSliderBatch}
                    onPointerUp={endAnimSliderBatch}
                    onChange={(e) => updateAnim({ loop: { ...anim.loop!, duration: parseFloat(e.target.value) } })}
                    className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-white"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px]">
                    <span className="text-gray-400">Intensity</span>
                    <span className="text-white font-mono">{(anim.loop.intensity ?? 1).toFixed(1)}x</span>
                  </div>
                  <input
                    type="range"
                    min="0.3"
                    max="2.5"
                    step="0.1"
                    value={anim.loop.intensity ?? 1}
                    onPointerDown={beginAnimSliderBatch}
                    onPointerUp={endAnimSliderBatch}
                    onChange={(e) => updateAnim({ loop: { ...anim.loop!, intensity: parseFloat(e.target.value) } })}
                    className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-white"
                  />
                </div>
              </div>
            )}
          </div>
        ) : motionStageTab === 'exit' ? (
          <div className="space-y-4">
            <p className="text-[10px] text-gray-400">
              Clean exit animation at the end of the timeline for seamless looping Reels.
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {EXIT_TYPES.map((et) => {
                const currentExitType = anim.exit?.type || 'none';
                return (
                  <button
                    key={et.type}
                    type="button"
                    onClick={() =>
                      updateAnim({
                        exit:
                          et.type === 'none'
                            ? { type: 'none', duration: 0.5 }
                            : {
                                type: et.type,
                                direction: anim.exit?.direction || 'down',
                                duration: anim.exit?.duration || 0.5,
                                easing: anim.exit?.easing || 'ease-in',
                                intensity: anim.exit?.intensity ?? 1,
                              },
                      })
                    }
                    className={`py-2 px-2 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
                      currentExitType === et.type
                        ? 'bg-[#FAFAFA] border-white text-[#0A0A0C]'
                        : 'bg-surface-dark-3 border-white/10 text-gray-300 hover:border-white/30'
                    }`}
                  >
                    {et.label}
                  </button>
                );
              })}
            </div>
            {anim.exit && anim.exit.type !== 'none' && (
              <div className="space-y-3 pt-2 border-t border-white/10">
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px]">
                    <span className="text-gray-400">Exit Duration</span>
                    <span className="text-white font-mono">{anim.exit.duration}s</span>
                  </div>
                  <input
                    type="range"
                    min="0.1"
                    max="3"
                    step="0.1"
                    value={anim.exit.duration}
                    onPointerDown={beginAnimSliderBatch}
                    onPointerUp={endAnimSliderBatch}
                    onChange={(e) => updateAnim({ exit: { ...anim.exit!, duration: parseFloat(e.target.value) } })}
                    className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-white"
                  />
                </div>
                {anim.exit.type === 'slide' && (
                  <div className="space-y-1">
                    <label className="text-[10px] text-gray-400 block">Exit Direction</label>
                    <div className="grid grid-cols-4 gap-1">
                      {(['up', 'down', 'left', 'right'] as const).map((dir) => (
                        <button
                          key={dir}
                          type="button"
                          onClick={() => updateAnim({ exit: { ...anim.exit!, direction: dir } })}
                          className={`text-[10px] py-1 rounded capitalize cursor-pointer ${
                            (anim.exit?.direction || 'down') === dir
                              ? 'bg-[#FAFAFA] text-[#0A0A0C] font-bold'
                              : 'bg-surface-dark-3 text-gray-400 hover:text-white'
                          }`}
                        >
                          {dir}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <>
            {/* Animation Types Grid */}
            <div className="grid grid-cols-3 gap-2">
              {ANIMATION_TYPES.map((t) => (
                <button
                  key={t.type}
                  onClick={() => updateAnim({ type: t.type as any })}
                  className={`flex flex-col items-center justify-center p-3 rounded-lg border transition-all aspect-square ${
                    anim.type === t.type
                      ? 'bg-[#FAFAFA] border-white text-[#0A0A0C]'
                      : 'bg-surface-dark-3 border-transparent text-gray-400 hover:bg-surface-dark-5 hover:text-white'
                  }`}
                >
                  <t.icon className="w-5 h-5 mb-1.5" />
                  <span className="text-[10px] font-bold">{t.label}</span>
                </button>
              ))}
            </div>

            {anim.type === 'path' && (
              <div className="space-y-4 animate-fadeIn p-3.5 bg-surface-dark-3 rounded-xl border border-white/10">
                <span className="text-xs font-bold text-white uppercase tracking-wider block">
                  Motion Path Trajectory
                </span>
                <p className="text-[10px] text-gray-400">
                  Attach this layer to glide along any vector pen stroke or drawn path.
                </p>

                <div className="space-y-2">
                  <label className="text-[10px] text-gray-400 block">Select Vector Path</label>
                  {availablePathLayers.length > 0 ? (
                    <select
                      value={anim.motionPathId || ''}
                      onChange={(e) => {
                        const chosenId = e.target.value;
                        const chosenLayer = availablePathLayers.find((pl) => pl.id === chosenId);
                        if (chosenLayer) {
                          const extracted = extractPathFromLayer(chosenLayer);
                          updateAnim({
                            motionPathId: chosenId,
                            pathData: extracted || undefined,
                          });
                        }
                      }}
                      className="w-full bg-surface-dark-4 border border-white/10 text-white text-xs rounded p-2 outline-none focus:border-white/40"
                    >
                      <option value="">-- Choose a path layer --</option>
                      {availablePathLayers.map((pl) => (
                        <option key={pl.id} value={pl.id}>
                          {pl.name || `Path (${pl.type})`}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="text-[10px] text-amber-400/90 bg-amber-500/10 p-2.5 rounded-lg border border-amber-500/20">
                      Draw a path on the canvas using the Draw/Pen tool first to bind as a motion trajectory.
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-gray-300">Orient Along Tangent (Auto-Rotate)</span>
                  <input
                    type="checkbox"
                    checked={anim.autoRotate !== false}
                    onChange={(e) => updateAnim({ autoRotate: e.target.checked })}
                    className="rounded accent-white focus:ring-0 w-4 h-4 cursor-pointer"
                  />
                </div>
              </div>
            )}

            {anim.type !== 'none' && (
              <div className="space-y-4 animate-fadeIn">
                <div className="h-px bg-white/10 w-full" />

                {/* Settings */}
                <div className="space-y-3">
                  <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block">Timing</span>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px]">
                      <span className="text-gray-400">Duration</span>
                      <span className="text-white font-mono">{anim.duration}s</span>
                    </div>
                    <input
                      type="range"
                      aria-label="Animation Duration"
                      min="0.1"
                      max="10"
                      step="0.1"
                      value={anim.duration}
                      onPointerDown={beginAnimSliderBatch}
                      onPointerUp={endAnimSliderBatch}
                      onBlur={endAnimSliderBatch}
                      onChange={(e) => updateAnim({ duration: parseFloat(e.target.value) })}
                      className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-white"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px]">
                      <span className="text-gray-400">Delay</span>
                      <span className="text-white font-mono">{anim.delay}s</span>
                    </div>
                    <input
                      type="range"
                      aria-label="Animation Delay"
                      min="0"
                      max="5"
                      step="0.1"
                      value={anim.delay}
                      onPointerDown={beginAnimSliderBatch}
                      onPointerUp={endAnimSliderBatch}
                      onBlur={endAnimSliderBatch}
                      onChange={(e) => updateAnim({ delay: parseFloat(e.target.value) })}
                      className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-white"
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block">Style</span>

                  <div className="space-y-1">
                    <label className="text-[10px] text-gray-400 block mb-1">Easing</label>
                    <select
                      value={anim.easing}
                      onChange={(e) => updateAnim({ easing: e.target.value as any })}
                      className="w-full bg-surface-dark-3 border border-white/10 text-white text-xs rounded p-2 outline-none focus:border-white/40"
                    >
                      {EASING_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {anim.type !== 'path' && (
                    <div className="space-y-1">
                      <label className="text-[10px] text-gray-400 block mb-1">Direction</label>
                      <div className="grid grid-cols-3 gap-1.5">
                        {['in', 'out', 'left', 'right', 'up', 'down'].map((dir) => (
                          <button
                            key={dir}
                            onClick={() => updateAnim({ direction: dir as any })}
                            className={`text-[10px] py-1.5 rounded capitalize transition-all ${
                              anim.direction === dir
                                ? 'bg-[#FAFAFA] text-[#0A0A0C]'
                                : 'bg-surface-dark-3 text-gray-400 hover:bg-surface-dark-5'
                            }`}
                          >
                            {dir}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const st = useStore.getState();
                      const naturalDur = getArtboardMotionDuration(activeArtboard?.layers || [], 5);
                      st.playMotionFromStart?.(naturalDur);
                      onPreviewMotion?.(anim);
                    }}
                    className="flex-1 py-2.5 bg-[#FAFAFA] hover:bg-white rounded-lg text-xs font-bold text-[#0A0A0C] transition-all flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                  >
                    <Icons.Play className="w-3.5 h-3.5 fill-current" /> Play Full Timeline
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const st = useStore.getState();
                      st.setShowMotionTimeline?.(!st.showMotionTimeline);
                    }}
                    className="px-3 py-2.5 bg-white/10 hover:bg-white/20 border border-white/15 rounded-lg text-xs font-bold text-white transition-all cursor-pointer"
                    title="Toggle bottom timeline scrubber"
                  >
                    Timeline
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        <React.Suspense fallback={MotionSectionFallback}>
          <KeyframeGraphAndRigSection
            selectedLayer={selectedLayer}
            allLayers={activeArtboard?.layers || []}
            anim={anim}
            onUpdateAnim={updateAnim}
          />
        </React.Suspense>

        {motionStageTab !== 'enter' && (
          <div className="pt-2 flex gap-2 mt-auto">
            <button
              type="button"
              onClick={() => {
                const st = useStore.getState();
                const naturalDur = getArtboardMotionDuration(activeArtboard?.layers || [], 5);
                st.playMotionFromStart?.(naturalDur);
              }}
              className="flex-1 py-2.5 bg-[#FAFAFA] hover:bg-white rounded-lg text-xs font-bold text-[#0A0A0C] transition-all flex items-center justify-center gap-2 shadow-sm cursor-pointer"
            >
              <Icons.Play className="w-3.5 h-3.5 fill-current" /> Play Full Timeline
            </button>
          </div>
        )}
      </div>
    </div>
  );
});
MotionPanel.displayName = 'MotionPanel';
export default function MotionPanelWrapped(props: React.ComponentProps<typeof MotionPanel>) {
  return (
    <PanelErrorBoundary panelName="Motion">
      <MotionPanel {...props} />
    </PanelErrorBoundary>
  );
}
