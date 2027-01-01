import { v4 as uuidv4 } from '../utils/uuid';
import type {
  AnimationEasing,
  Artboard,
  ArtboardCameraPreset,
  BrandKit,
  CubicBezierTuple,
  ImageLayer,
  KineticTextAnimation,
  Layer,
  ShapeLayer,
  TextLayer,
} from '../types';
import { ARTBOARD_TRANSITION_OPTIONS, type ArtboardTransitionId } from '../utils/motion/artboardTransitions';
import { getContrastRatio, getLuminance, hexToRGB } from '../utils/colorUtils';
import { buildProceduralSfxTrack, type ProceduralSfxKitId } from '../utils/motion/proceduralSfxSynth';
import type { ReferenceMotionStyleSheet, ReferencePacingProfile } from './referenceReelExtractor';

/**
 * Kreathief Motion.md Blueprint Engine
 *
 * Portable shot-by-shot launch film format inspired by OpenMotion's Motion.md:
 *   1. Curated launch-film blueprints (Keynote, Linear, Stripe, Streetwear, Agency, Event, Church, Creator)
 *   2. Bidirectional Motion.md serializer & tolerant Markdown parser (import/export compatible with external agents)
 *   3. Multi-scene Brand Kit rebuilder generating zero-overlap, WCAG-checked editable Kreathief Artboards
 */

export type MotionShotLayout =
  | 'hero-title'
  | 'split-showcase'
  | 'app-frame'
  | 'stat-callout'
  | 'feature-grid'
  | 'cta-endcard';

export type MotionBlueprintAspect = '16:9' | '9:16' | '4:5' | '1:1';

export type MotionBlueprintCategory =
  | 'SaaS Launch'
  | 'Streetwear & Merch'
  | 'Agency Showcase'
  | 'Event & Music'
  | 'Extracted Reference';

export interface MotionShot {
  index: number;
  title: string;
  durationSec: number;
  layout: MotionShotLayout;
  eyebrow: string;
  headline: string;
  subcopy?: string;
  statValue?: string;
  bullets?: string[];
  ctaLabel?: string;
  camera: ArtboardCameraPreset;
  transition: ArtboardTransitionId;
  easing: AnimationEasing;
  cubicBezier: CubicBezierTuple;
  kineticText: KineticTextAnimation;
  useAltBackground?: boolean;
}

export interface MotionBlueprintPalette {
  background: string;
  surface: string;
  primaryText: string;
  accent: string;
}

export interface MotionBlueprint {
  id: string;
  name: string;
  category: MotionBlueprintCategory;
  tagline: string;
  aspectRatio: MotionBlueprintAspect;
  bpm: number;
  pacingProfile: ReferencePacingProfile;
  palette: MotionBlueprintPalette;
  shots: MotionShot[];
  sourceName?: string;
}

export interface MotionBrandContext {
  brandName: string;
  tagline: string;
  productUrl?: string;
  ctaText?: string;
  featurePoints?: string[];
  heroImageUrl?: string;
  /** Optional multi-screenshot sequence cycled across app-frame and split-showcase shots. */
  screenshotUrls?: string[];
  /** When true, automatically synthesizes and attaches frame-synced 0-credit Procedural SFX to every scene. */
  autoAttachSfx?: boolean;
  /** Optional Procedural SFX kit override. Defaults to a kit matched to the blueprint category. */
  sfxKitId?: ProceduralSfxKitId;
  brandKit?: BrandKit | null;
  useBrandKitColors?: boolean;
  useBrandKitFonts?: boolean;
  includeLogo?: boolean;
  aspectOverride?: MotionBlueprintAspect;
}

export interface MotionRebuildResult {
  artboards: Artboard[];
  blueprint: MotionBlueprint;
  totalDurationSec: number;
  sceneCount: number;
  minContrastRatio: number;
  brandKitApplied: boolean;
  sfxKitAttached?: ProceduralSfxKitId;
}

export const MOTION_BLUEPRINT_DIMENSIONS: Record<
  MotionBlueprintAspect,
  { width: number; height: number; label: string }
> = {
  '16:9': { width: 1920, height: 1080, label: '16:9 Wide' },
  '9:16': { width: 1080, height: 1920, label: '9:16 Reel' },
  '4:5': { width: 1080, height: 1350, label: '4:5 Feed' },
  '1:1': { width: 1080, height: 1080, label: '1:1 Square' },
};

const VALID_LAYOUTS: MotionShotLayout[] = [
  'hero-title',
  'split-showcase',
  'app-frame',
  'stat-callout',
  'feature-grid',
  'cta-endcard',
];

const VALID_CAMERAS: ArtboardCameraPreset[] = ['static', 'ken-burns', 'dolly-push', 'beat-punch', 'handheld'];

const VALID_TRANSITIONS: ArtboardTransitionId[] = ARTBOARD_TRANSITION_OPTIONS.map((t) => t.id);

const VALID_EASINGS: AnimationEasing[] = [
  'spring',
  'expo-out',
  'back-out',
  'elastic',
  'bounce',
  'glitch',
  'ease-out',
  'ease-in-out',
  'ease-in',
  'linear',
];

const VALID_KINETIC: KineticTextAnimation[] = [
  'none',
  'mask-rise',
  'word-pop',
  'char-wave',
  'typewriter',
  'glitch-decode',
];

const DEFAULT_BEZIER: CubicBezierTuple = [0.16, 1, 0.3, 1];

export const CURATED_MOTION_BLUEPRINTS: ReadonlyArray<MotionBlueprint> = [
  {
    id: 'keynote-reveal',
    name: 'Keynote Product Reveal',
    category: 'SaaS Launch',
    tagline: 'Measured Apple/Linear pacing with bold hero reveal, UI showcase, metric proof, and clean signature CTA.',
    aspectRatio: '16:9',
    bpm: 112,
    pacingProfile: 'editorial',
    palette: { background: '#09090B', surface: '#141418', primaryText: '#F5F5F2', accent: '#E4E4E7' },
    shots: [
      {
        index: 1,
        title: 'Opening Hook',
        durationSec: 2.4,
        layout: 'hero-title',
        eyebrow: 'INTRODUCING {{BRAND}}',
        headline: '{{TAGLINE}}',
        subcopy: 'Built for teams that refuse slow, bloated workflows.',
        camera: 'dolly-push',
        transition: 'crossfade',
        easing: 'expo-out',
        cubicBezier: [0.16, 1, 0.3, 1],
        kineticText: 'mask-rise',
      },
      {
        index: 2,
        title: 'Product Showcase',
        durationSec: 2.8,
        layout: 'split-showcase',
        eyebrow: '01 / WORKSPACE',
        headline: 'Every detail stays editable.',
        subcopy: 'Typography, color tokens, and layouts remain native layers from first draft to final export.',
        camera: 'ken-burns',
        transition: 'slide-left',
        easing: 'spring',
        cubicBezier: [0.22, 1.15, 0.36, 1],
        kineticText: 'mask-rise',
      },
      {
        index: 3,
        title: 'Proof Metric',
        durationSec: 2.2,
        layout: 'stat-callout',
        eyebrow: '02 / VELOCITY',
        statValue: '10x',
        headline: 'Faster from brief to final launch assets.',
        subcopy: 'Zero round-trips across disconnected tools.',
        camera: 'beat-punch',
        transition: 'zoom-in',
        easing: 'expo-out',
        cubicBezier: [0.16, 1, 0.3, 1],
        kineticText: 'word-pop',
        useAltBackground: true,
      },
      {
        index: 4,
        title: 'Capability Stack',
        durationSec: 2.8,
        layout: 'feature-grid',
        eyebrow: '03 / COMPLETE SYSTEM',
        headline: 'One studio. Full control.',
        bullets: [
          'Editable multi-layer layouts locked to your Brand Kit',
          'Instant multi-format resize for web, social, and print',
          'High-resolution export with zero watermarks',
        ],
        camera: 'dolly-push',
        transition: 'slide-left',
        easing: 'expo-out',
        cubicBezier: [0.16, 1, 0.3, 1],
        kineticText: 'mask-rise',
      },
      {
        index: 5,
        title: 'Brand Signature',
        durationSec: 2.6,
        layout: 'cta-endcard',
        eyebrow: 'AVAILABLE NOW',
        headline: 'Start creating with {{BRAND}}.',
        subcopy: '{{URL}}',
        ctaLabel: '{{CTA}}',
        camera: 'static',
        transition: 'blur-dissolve',
        easing: 'ease-out',
        cubicBezier: [0.25, 0.1, 0.25, 1],
        kineticText: 'mask-rise',
        useAltBackground: true,
      },
    ],
  },
  {
    id: 'linear-fast-cut',
    name: 'Linear Fast-Cut SaaS',
    category: 'SaaS Launch',
    tagline: 'Snappy 136 BPM flash-cut rhythm designed for X and Product Hunt launch threads.',
    aspectRatio: '16:9',
    bpm: 136,
    pacingProfile: 'rapid-viral',
    palette: { background: '#08080A', surface: '#13131A', primaryText: '#FAFAFA', accent: '#10B981' },
    shots: [
      {
        index: 1,
        title: 'Friction Callout',
        durationSec: 1.5,
        layout: 'hero-title',
        eyebrow: 'STOP SWITCHING TABS',
        headline: 'Design tools got too noisy.',
        subcopy: 'Five subscriptions just to ship one campaign.',
        camera: 'beat-punch',
        transition: 'flash-cut',
        easing: 'expo-out',
        cubicBezier: [0.16, 1, 0.3, 1],
        kineticText: 'word-pop',
      },
      {
        index: 2,
        title: 'Brand Reveal',
        durationSec: 1.6,
        layout: 'stat-callout',
        eyebrow: 'MEET {{BRAND}}',
        statValue: '1 TAB',
        headline: '{{TAGLINE}}',
        subcopy: 'Built for speed, precision, and real creative ownership.',
        camera: 'beat-punch',
        transition: 'zoom-in',
        easing: 'expo-out',
        cubicBezier: [0.16, 1, 0.3, 1],
        kineticText: 'word-pop',
        useAltBackground: true,
      },
      {
        index: 3,
        title: 'Visual Demo',
        durationSec: 2.0,
        layout: 'split-showcase',
        eyebrow: 'LIVE CANVAS',
        headline: 'Brief to editable draft in seconds.',
        subcopy: 'Swap headlines, adjust margins, and export 4K files immediately.',
        camera: 'dolly-push',
        transition: 'slide-left',
        easing: 'expo-out',
        cubicBezier: [0.16, 1, 0.3, 1],
        kineticText: 'mask-rise',
      },
      {
        index: 4,
        title: 'Stack Proof',
        durationSec: 1.9,
        layout: 'feature-grid',
        eyebrow: 'SHIPPED TODAY',
        headline: 'Everything in one workflow.',
        bullets: [
          'Instant Brand Kit colors, logos, and typography',
          'True layered exports across PNG, SVG, PDF, and MP4',
          'Free Starter tier ready right in your browser',
        ],
        camera: 'beat-punch',
        transition: 'flash-cut',
        easing: 'expo-out',
        cubicBezier: [0.16, 1, 0.3, 1],
        kineticText: 'word-pop',
      },
      {
        index: 5,
        title: 'Launch CTA',
        durationSec: 2.2,
        layout: 'cta-endcard',
        eyebrow: 'TRY IT NOW',
        headline: '{{BRAND}}',
        subcopy: '{{URL}}',
        ctaLabel: '{{CTA}}',
        camera: 'static',
        transition: 'zoom-in',
        easing: 'expo-out',
        cubicBezier: [0.16, 1, 0.3, 1],
        kineticText: 'mask-rise',
        useAltBackground: true,
      },
    ],
  },
  {
    id: 'stripe-editorial-feed',
    name: 'Stripe Editorial Feed',
    category: 'SaaS Launch',
    tagline: 'Clean 4:5 editorial paper and ink typography rhythm for LinkedIn and Instagram feeds.',
    aspectRatio: '4:5',
    bpm: 116,
    pacingProfile: 'editorial',
    palette: { background: '#F6F4EF', surface: '#FFFFFF', primaryText: '#111113', accent: '#2563EB' },
    shots: [
      {
        index: 1,
        title: 'Editorial Hook',
        durationSec: 2.5,
        layout: 'hero-title',
        eyebrow: '{{BRAND}} BRIEFING',
        headline: '{{TAGLINE}}',
        subcopy: 'Modern creative infrastructure built for high-output teams.',
        camera: 'ken-burns',
        transition: 'crossfade',
        easing: 'spring',
        cubicBezier: [0.22, 1.15, 0.36, 1],
        kineticText: 'mask-rise',
      },
      {
        index: 2,
        title: 'Showcase Frame',
        durationSec: 2.7,
        layout: 'split-showcase',
        eyebrow: 'PRECISION CRAFT',
        headline: 'Consistent across every channel.',
        subcopy: 'Lock fonts, spacing, and visual identity once and deploy everywhere.',
        camera: 'dolly-push',
        transition: 'slide-left',
        easing: 'expo-out',
        cubicBezier: [0.16, 1, 0.3, 1],
        kineticText: 'mask-rise',
      },
      {
        index: 3,
        title: 'Three Pillars',
        durationSec: 2.8,
        layout: 'feature-grid',
        eyebrow: 'WHY TEAMS SWITCH',
        headline: 'Designed for real production.',
        bullets: [
          'Editable layout layers instead of locked static renders',
          'Automated multi-aspect campaign kits in one click',
          'Commercial-ready exports with zero friction',
        ],
        camera: 'dolly-push',
        transition: 'crossfade',
        easing: 'expo-out',
        cubicBezier: [0.16, 1, 0.3, 1],
        kineticText: 'mask-rise',
      },
      {
        index: 4,
        title: 'Signature Close',
        durationSec: 2.5,
        layout: 'cta-endcard',
        eyebrow: 'EXPLORE {{BRAND}}',
        headline: 'Build your next campaign today.',
        subcopy: '{{URL}}',
        ctaLabel: '{{CTA}}',
        camera: 'static',
        transition: 'blur-dissolve',
        easing: 'ease-out',
        cubicBezier: [0.25, 0.1, 0.25, 1],
        kineticText: 'mask-rise',
        useAltBackground: true,
      },
    ],
  },
  {
    id: 'four-look-outfit-transition',
    name: '4-Look Outfit & Drop Transition',
    category: 'Streetwear & Merch',
    tagline:
      'Viral 9:16 4-photo outfit/colorway whip-transition reel with short 2-4 word kinetic hooks ($0 video API cost).',
    aspectRatio: '9:16',
    bpm: 128,
    pacingProfile: 'rapid-viral',
    palette: { background: '#09090B', surface: '#151519', primaryText: '#FAFAFA', accent: '#FACC15' },
    shots: [
      {
        index: 1,
        title: 'Look 01 Reveal',
        durationSec: 1.5,
        layout: 'split-showcase',
        eyebrow: 'LOOK 01 // {{BRAND}}',
        headline: 'Heavyweight fit.',
        subcopy: '{{TAGLINE}}',
        camera: 'beat-punch',
        transition: 'slide-left',
        easing: 'expo-out',
        cubicBezier: [0.22, 1, 0.36, 1],
        kineticText: 'mask-rise',
      },
      {
        index: 2,
        title: 'Look 02 Switch',
        durationSec: 1.4,
        layout: 'split-showcase',
        eyebrow: 'LOOK 02 // WASHED',
        headline: 'Zero shrinkage.',
        subcopy: '450GSM combed French terry.',
        camera: 'dolly-push',
        transition: 'zoom-in',
        easing: 'expo-out',
        cubicBezier: [0.22, 1, 0.36, 1],
        kineticText: 'word-pop',
        useAltBackground: true,
      },
      {
        index: 3,
        title: 'Look 03 Switch',
        durationSec: 1.4,
        layout: 'split-showcase',
        eyebrow: 'LOOK 03 // DETAIL',
        headline: 'Built for nights.',
        subcopy: 'Reinforced collar and boxy drape.',
        camera: 'beat-punch',
        transition: 'slide-left',
        easing: 'spring',
        cubicBezier: [0.22, 1, 0.36, 1],
        kineticText: 'mask-rise',
      },
      {
        index: 4,
        title: 'Look 04 Vote Hook',
        durationSec: 1.5,
        layout: 'stat-callout',
        eyebrow: 'LOOK 04 // FINAL PICK',
        statValue: '04',
        headline: 'Which look wins tonight?',
        subcopy: 'Drop 1-4 in the comments.',
        camera: 'dolly-push',
        transition: 'zoom-in',
        easing: 'expo-out',
        cubicBezier: [0.22, 1, 0.36, 1],
        kineticText: 'word-pop',
        useAltBackground: true,
      },
      {
        index: 5,
        title: 'Capsule CTA',
        durationSec: 2.0,
        layout: 'cta-endcard',
        eyebrow: '{{BRAND}} LIVE NOW',
        headline: 'Claim your size.',
        subcopy: '{{URL}}',
        ctaLabel: '{{CTA}}',
        camera: 'static',
        transition: 'crossfade',
        easing: 'expo-out',
        cubicBezier: [0.22, 1, 0.36, 1],
        kineticText: 'mask-rise',
      },
    ],
  },
  {
    id: 'streetwear-450gsm-drop',
    name: '450GSM Streetwear Drop',
    category: 'Streetwear & Merch',
    tagline: 'High-energy 9:16 Reels and TikTok capsule drop teaser built for indie clothing brands.',
    aspectRatio: '9:16',
    bpm: 140,
    pacingProfile: 'rapid-viral',
    palette: { background: '#0B0B0D', surface: '#18181C', primaryText: '#F4F4F0', accent: '#F59E0B' },
    shots: [
      {
        index: 1,
        title: 'Drop Announcement',
        durationSec: 1.4,
        layout: 'hero-title',
        eyebrow: 'LIMITED CAPSULE // 01',
        headline: '{{BRAND}}',
        subcopy: '{{TAGLINE}}',
        camera: 'beat-punch',
        transition: 'flash-cut',
        easing: 'expo-out',
        cubicBezier: [0.16, 1, 0.3, 1],
        kineticText: 'word-pop',
      },
      {
        index: 2,
        title: 'Garment Spec Proof',
        durationSec: 1.5,
        layout: 'stat-callout',
        eyebrow: 'FABRIC SPECIFICATION',
        statValue: '450GSM',
        headline: 'Heavyweight boxy silhouette.',
        subcopy: 'Enzyme acid wash, drop shoulders, built to outlast trends.',
        camera: 'beat-punch',
        transition: 'zoom-in',
        easing: 'expo-out',
        cubicBezier: [0.16, 1, 0.3, 1],
        kineticText: 'word-pop',
        useAltBackground: true,
      },
      {
        index: 3,
        title: 'Garment Showcase',
        durationSec: 2.0,
        layout: 'split-showcase',
        eyebrow: 'LOOKBOOK DETAIL',
        headline: 'Front chest + oversized back print.',
        subcopy: 'Pre-shrunk combed cotton with tactile puff print finish.',
        camera: 'handheld',
        transition: 'slide-up',
        easing: 'expo-out',
        cubicBezier: [0.16, 1, 0.3, 1],
        kineticText: 'mask-rise',
      },
      {
        index: 4,
        title: 'Drop Specs',
        durationSec: 1.8,
        layout: 'feature-grid',
        eyebrow: 'RELEASE DETAILS',
        headline: 'No restocks after sellout.',
        bullets: [
          '4 signature washed colorways ready to ship',
          'Numbered neck label and heavy ribbed cuffs',
          'Worldwide express dispatch from launch day',
        ],
        camera: 'beat-punch',
        transition: 'flash-cut',
        easing: 'expo-out',
        cubicBezier: [0.16, 1, 0.3, 1],
        kineticText: 'word-pop',
      },
      {
        index: 5,
        title: 'Shop Drop CTA',
        durationSec: 2.1,
        layout: 'cta-endcard',
        eyebrow: 'LIVE ONLINE NOW',
        headline: 'Claim your piece before gone.',
        subcopy: '{{URL}}',
        ctaLabel: '{{CTA}}',
        camera: 'static',
        transition: 'zoom-in',
        easing: 'expo-out',
        cubicBezier: [0.16, 1, 0.3, 1],
        kineticText: 'word-pop',
        useAltBackground: true,
      },
    ],
  },
  {
    id: 'agency-case-study',
    name: 'Agency Case Study Reel',
    category: 'Agency Showcase',
    tagline: 'Sharp 4:5 client proof reel showcasing strategy, creative reveal, ROI metric, and inquiry CTA.',
    aspectRatio: '4:5',
    bpm: 120,
    pacingProfile: 'editorial',
    palette: { background: '#0B0D12', surface: '#151B28', primaryText: '#FFFFFF', accent: '#38BDF8' },
    shots: [
      {
        index: 1,
        title: 'Client Spotlight',
        durationSec: 2.2,
        layout: 'hero-title',
        eyebrow: 'CASE STUDY // {{BRAND}}',
        headline: '{{TAGLINE}}',
        subcopy: 'How strategic design turned attention into measurable pipeline.',
        camera: 'dolly-push',
        transition: 'crossfade',
        easing: 'expo-out',
        cubicBezier: [0.16, 1, 0.3, 1],
        kineticText: 'mask-rise',
      },
      {
        index: 2,
        title: 'Creative Reveal',
        durationSec: 2.6,
        layout: 'split-showcase',
        eyebrow: 'THE REDESIGN',
        headline: 'Built for thumb-stopping clarity.',
        subcopy: 'Unified art direction across paid social, landing pages, and print.',
        camera: 'ken-burns',
        transition: 'slide-left',
        easing: 'spring',
        cubicBezier: [0.22, 1.15, 0.36, 1],
        kineticText: 'mask-rise',
      },
      {
        index: 3,
        title: 'Measured Result',
        durationSec: 2.2,
        layout: 'stat-callout',
        eyebrow: '30-DAY IMPACT',
        statValue: '+3.4x',
        headline: 'Higher click-through across campaigns.',
        subcopy: 'Delivered in half the usual agency turnaround time.',
        camera: 'beat-punch',
        transition: 'zoom-in',
        easing: 'expo-out',
        cubicBezier: [0.16, 1, 0.3, 1],
        kineticText: 'word-pop',
        useAltBackground: true,
      },
      {
        index: 4,
        title: 'Inquiry CTA',
        durationSec: 2.4,
        layout: 'cta-endcard',
        eyebrow: 'WORK WITH {{BRAND}}',
        headline: 'Ready to upgrade your brand?',
        subcopy: '{{URL}}',
        ctaLabel: '{{CTA}}',
        camera: 'static',
        transition: 'blur-dissolve',
        easing: 'ease-out',
        cubicBezier: [0.25, 0.1, 0.25, 1],
        kineticText: 'mask-rise',
        useAltBackground: true,
      },
    ],
  },
  {
    id: 'afrobeats-concert-teaser',
    name: 'Concert & Nightlife Teaser',
    category: 'Event & Music',
    tagline: 'Punchy 9:16 vertical event hype reel built for concerts, festivals, and album drops.',
    aspectRatio: '9:16',
    bpm: 132,
    pacingProfile: 'rapid-viral',
    palette: { background: '#0A090F', surface: '#1A1626', primaryText: '#FAF9F5', accent: '#F43F5E' },
    shots: [
      {
        index: 1,
        title: 'Headline Drop',
        durationSec: 1.5,
        layout: 'hero-title',
        eyebrow: 'LIVE EXPERIENCE',
        headline: '{{BRAND}}',
        subcopy: '{{TAGLINE}}',
        camera: 'beat-punch',
        transition: 'flash-cut',
        easing: 'expo-out',
        cubicBezier: [0.16, 1, 0.3, 1],
        kineticText: 'word-pop',
      },
      {
        index: 2,
        title: 'Artist / Poster Frame',
        durationSec: 2.0,
        layout: 'split-showcase',
        eyebrow: 'ONE NIGHT ONLY',
        headline: 'Sound, lights, and full energy.',
        subcopy: 'Doors open 7:00 PM. Early-bird access closing fast.',
        camera: 'handheld',
        transition: 'zoom-in',
        easing: 'expo-out',
        cubicBezier: [0.16, 1, 0.3, 1],
        kineticText: 'word-pop',
      },
      {
        index: 3,
        title: 'Lineup & Venue',
        durationSec: 2.0,
        layout: 'feature-grid',
        eyebrow: 'EVENT DETAILS',
        headline: 'Lock in your crew.',
        bullets: [
          'Live performances plus surprise guest DJ sets',
          'VIP table packages and backstage merch drops',
          'Instant digital ticket delivery to your phone',
        ],
        camera: 'beat-punch',
        transition: 'slide-up',
        easing: 'expo-out',
        cubicBezier: [0.16, 1, 0.3, 1],
        kineticText: 'word-pop',
      },
      {
        index: 4,
        title: 'Ticket CTA',
        durationSec: 2.2,
        layout: 'cta-endcard',
        eyebrow: 'LIMITED TICKETS',
        headline: 'Reserve your spot tonight.',
        subcopy: '{{URL}}',
        ctaLabel: '{{CTA}}',
        camera: 'static',
        transition: 'flash-cut',
        easing: 'expo-out',
        cubicBezier: [0.16, 1, 0.3, 1],
        kineticText: 'word-pop',
        useAltBackground: true,
      },
    ],
  },
  {
    id: 'church-conference-invite',
    name: 'Conference & Church Invite',
    category: 'Event & Music',
    tagline: 'Warm, high-clarity 9:16 vertical reel for summits, conventions, and weekly media teams.',
    aspectRatio: '9:16',
    bpm: 106,
    pacingProfile: 'cinematic',
    palette: { background: '#111116', surface: '#1C1C24', primaryText: '#FAF8F5', accent: '#D97706' },
    shots: [
      {
        index: 1,
        title: 'Theme Reveal',
        durationSec: 2.8,
        layout: 'hero-title',
        eyebrow: '{{BRAND}} PRESENTS',
        headline: '{{TAGLINE}}',
        subcopy: 'Join leaders, families, and builders for an unforgettable gathering.',
        camera: 'ken-burns',
        transition: 'blur-dissolve',
        easing: 'ease-out',
        cubicBezier: [0.25, 0.1, 0.25, 1],
        kineticText: 'mask-rise',
      },
      {
        index: 2,
        title: 'Featured Visual',
        durationSec: 2.8,
        layout: 'split-showcase',
        eyebrow: 'THIS WEEKEND',
        headline: 'Expect renewal, clarity, and community.',
        subcopy: 'In-person auditorium seating plus live global stream.',
        camera: 'dolly-push',
        transition: 'crossfade',
        easing: 'ease-out',
        cubicBezier: [0.25, 0.1, 0.25, 1],
        kineticText: 'mask-rise',
      },
      {
        index: 3,
        title: 'Schedule Highlights',
        durationSec: 2.8,
        layout: 'feature-grid',
        eyebrow: 'WHAT TO EXPECT',
        headline: 'Plan your visit.',
        bullets: [
          'Inspiring keynote sessions and live worship',
          'Dedicated youth and children programming',
          'Free registration with reserved seating',
        ],
        camera: 'ken-burns',
        transition: 'crossfade',
        easing: 'ease-out',
        cubicBezier: [0.25, 0.1, 0.25, 1],
        kineticText: 'mask-rise',
      },
      {
        index: 4,
        title: 'RSVP Endcard',
        durationSec: 2.6,
        layout: 'cta-endcard',
        eyebrow: 'YOU ARE INVITED',
        headline: 'Save your seat with {{BRAND}}.',
        subcopy: '{{URL}}',
        ctaLabel: '{{CTA}}',
        camera: 'static',
        transition: 'blur-dissolve',
        easing: 'ease-out',
        cubicBezier: [0.25, 0.1, 0.25, 1],
        kineticText: 'mask-rise',
        useAltBackground: true,
      },
    ],
  },
  {
    id: 'indie-creator-square',
    name: 'Indie App Square Launch',
    category: 'SaaS Launch',
    tagline: 'Punchy 1:1 square demo loop built for X feeds, WhatsApp status, and Product Hunt galleries.',
    aspectRatio: '1:1',
    bpm: 124,
    pacingProfile: 'editorial',
    palette: { background: '#0E0E11', surface: '#19191F', primaryText: '#F5F5F2', accent: '#A855F7' },
    shots: [
      {
        index: 1,
        title: 'Problem Hook',
        durationSec: 2.0,
        layout: 'hero-title',
        eyebrow: 'BUILT BY INDIE MAKERS',
        headline: '{{TAGLINE}}',
        subcopy: 'Zero fluff. Open your browser and ship.',
        camera: 'dolly-push',
        transition: 'crossfade',
        easing: 'expo-out',
        cubicBezier: [0.16, 1, 0.3, 1],
        kineticText: 'mask-rise',
      },
      {
        index: 2,
        title: 'Product Preview',
        durationSec: 2.4,
        layout: 'split-showcase',
        eyebrow: 'INSIDE {{BRAND}}',
        headline: 'Everything editable in real time.',
        subcopy: 'Customize text, colors, and motion timing without leaving the canvas.',
        camera: 'ken-burns',
        transition: 'slide-left',
        easing: 'spring',
        cubicBezier: [0.22, 1.15, 0.36, 1],
        kineticText: 'mask-rise',
      },
      {
        index: 3,
        title: 'Three Wins',
        durationSec: 2.3,
        layout: 'feature-grid',
        eyebrow: 'WHY CREATORS LOVE IT',
        headline: 'Made for daily shipping.',
        bullets: [
          'Instant Brand Kit colors, fonts, and logos',
          'Export crisp 4K stills and H.264 MP4 clips',
          'Start free with zero credit card required',
        ],
        camera: 'dolly-push',
        transition: 'zoom-in',
        easing: 'expo-out',
        cubicBezier: [0.16, 1, 0.3, 1],
        kineticText: 'mask-rise',
      },
      {
        index: 4,
        title: 'Try Free Close',
        durationSec: 2.3,
        layout: 'cta-endcard',
        eyebrow: 'LIVE TODAY',
        headline: 'Try {{BRAND}} free.',
        subcopy: '{{URL}}',
        ctaLabel: '{{CTA}}',
        camera: 'static',
        transition: 'blur-dissolve',
        easing: 'ease-out',
        cubicBezier: [0.25, 0.1, 0.25, 1],
        kineticText: 'mask-rise',
        useAltBackground: true,
      },
    ],
  },
  {
    id: 'app-screenshot-launch',
    name: 'App Screenshot Product Tour',
    category: 'SaaS Launch',
    tagline:
      'Browser-framed UI launch film built around real app screenshots, kinetic callouts, and frame-synced procedural SFX.',
    aspectRatio: '16:9',
    bpm: 118,
    pacingProfile: 'editorial',
    palette: { background: '#09090B', surface: '#141419', primaryText: '#FAFAFA', accent: '#10B981' },
    shots: [
      {
        index: 1,
        title: 'Opening Hook',
        durationSec: 2.2,
        layout: 'hero-title',
        eyebrow: 'INTRODUCING {{BRAND}}',
        headline: '{{TAGLINE}}',
        subcopy: 'Real interface. Real editable layers. Zero fluff.',
        camera: 'dolly-push',
        transition: 'crossfade',
        easing: 'expo-out',
        cubicBezier: [0.16, 1, 0.3, 1],
        kineticText: 'mask-rise',
      },
      {
        index: 2,
        title: 'Workspace UI Frame',
        durationSec: 2.8,
        layout: 'app-frame',
        eyebrow: '01 / LIVE STUDIO',
        headline: 'Every layout stays 100% editable.',
        subcopy: 'Direct typography, vector paths, 3D cutouts, and motion curves in one tab.',
        camera: 'ken-burns',
        transition: 'slide-left',
        easing: 'spring',
        cubicBezier: [0.22, 1.15, 0.36, 1],
        kineticText: 'mask-rise',
      },
      {
        index: 3,
        title: 'Campaign UI Frame',
        durationSec: 2.8,
        layout: 'app-frame',
        eyebrow: '02 / 1-CLICK CAMPAIGNS',
        headline: 'One brief. Complete launch kit.',
        subcopy: 'Generate 6-piece Launch Drops and 12-angle ad batches in seconds.',
        camera: 'dolly-push',
        transition: 'slide-left',
        easing: 'expo-out',
        cubicBezier: [0.16, 1, 0.3, 1],
        kineticText: 'mask-rise',
        useAltBackground: true,
      },
      {
        index: 4,
        title: 'Automatic Studio Frame',
        durationSec: 2.8,
        layout: 'app-frame',
        eyebrow: '03 / AUTOMATIC WORKFLOWS',
        headline: 'Direct edits with zero tab switching.',
        subcopy: '300 pre-matted 3D mascots, Draft/Studio modes, and automatic WCAG contrast checks.',
        camera: 'ken-burns',
        transition: 'zoom-in',
        easing: 'spring',
        cubicBezier: [0.22, 1.15, 0.36, 1],
        kineticText: 'word-pop',
      },
      {
        index: 5,
        title: 'Output Scope',
        durationSec: 2.0,
        layout: 'stat-callout',
        eyebrow: '04 / DELIVERABLES',
        statValue: '6',
        headline: 'Editable scenes built from one launch blueprint.',
        subcopy: '4K PNG, SVG, CMYK Print PDF, PSD, Lottie JSON, and H.264 MP4.',
        camera: 'beat-punch',
        transition: 'flash-cut',
        easing: 'expo-out',
        cubicBezier: [0.16, 1, 0.3, 1],
        kineticText: 'word-pop',
        useAltBackground: true,
      },
      {
        index: 6,
        title: 'Launch CTA',
        durationSec: 2.4,
        layout: 'cta-endcard',
        eyebrow: 'START SHIPPING TODAY',
        headline: 'Build your next launch in {{BRAND}}.',
        subcopy: '{{URL}}',
        ctaLabel: '{{CTA}}',
        camera: 'static',
        transition: 'blur-dissolve',
        easing: 'ease-out',
        cubicBezier: [0.25, 0.1, 0.25, 1],
        kineticText: 'mask-rise',
      },
    ],
  },
  {
    id: 'launch-drop-hype',
    name: 'Launch Drop 9:16 Hype Reel',
    category: 'SaaS Launch',
    tagline: 'Punchy 128 BPM vertical 9:16 reel with browser UI reveal, proof stat, and CTA for X, TikTok, and Reels.',
    aspectRatio: '9:16',
    bpm: 128,
    pacingProfile: 'rapid-viral',
    palette: { background: '#08080C', surface: '#15151E', primaryText: '#FAFAFA', accent: '#22C55E' },
    shots: [
      {
        index: 1,
        title: 'Scroll-Stop Hook',
        durationSec: 1.8,
        layout: 'hero-title',
        eyebrow: 'LAUNCH DROP',
        headline: '{{TAGLINE}}',
        subcopy: 'Built live inside {{BRAND}}.',
        camera: 'beat-punch',
        transition: 'flash-cut',
        easing: 'expo-out',
        cubicBezier: [0.16, 1, 0.3, 1],
        kineticText: 'word-pop',
      },
      {
        index: 2,
        title: 'App UI Reveal',
        durationSec: 2.4,
        layout: 'app-frame',
        eyebrow: 'REAL INTERFACE',
        headline: 'Zero static AI slop.',
        subcopy: 'Every layer, font, and cutout stays editable.',
        camera: 'dolly-push',
        transition: 'slide-up',
        easing: 'spring',
        cubicBezier: [0.22, 1.15, 0.36, 1],
        kineticText: 'mask-rise',
      },
      {
        index: 3,
        title: 'Batch Output',
        durationSec: 1.8,
        layout: 'stat-callout',
        eyebrow: 'AD BATCH OUTPUT',
        statValue: '12',
        headline: 'Editable ad angles ready in one click.',
        subcopy: 'No tab switching across separate tools.',
        camera: 'beat-punch',
        transition: 'zoom-in',
        easing: 'expo-out',
        cubicBezier: [0.16, 1, 0.3, 1],
        kineticText: 'word-pop',
        useAltBackground: true,
      },
      {
        index: 4,
        title: 'Core Stack',
        durationSec: 2.2,
        layout: 'feature-grid',
        eyebrow: 'INCLUDED FREE',
        headline: 'One studio for everything.',
        bullets: [
          '1-Click Launch Drop & 12-Angle Ad Batch Studio',
          '300 Studio 3D Mascots + 450GSM Mockups',
          'MP4, Lottie JSON, PSD & 300 DPI CMYK PDF',
        ],
        camera: 'dolly-push',
        transition: 'slide-left',
        easing: 'expo-out',
        cubicBezier: [0.16, 1, 0.3, 1],
        kineticText: 'mask-rise',
      },
      {
        index: 5,
        title: 'Vertical CTA',
        durationSec: 2.2,
        layout: 'cta-endcard',
        eyebrow: 'TRY FREE NOW',
        headline: 'Launch with {{BRAND}}.',
        subcopy: '{{URL}}',
        ctaLabel: '{{CTA}}',
        camera: 'static',
        transition: 'blur-dissolve',
        easing: 'ease-out',
        cubicBezier: [0.25, 0.1, 0.25, 1],
        kineticText: 'mask-rise',
        useAltBackground: true,
      },
    ],
  },
];

export interface PromptBlueprintSelection {
  blueprint: MotionBlueprint;
  aspectOverride?: MotionBlueprintAspect;
  sfxKitId: ProceduralSfxKitId;
  brandName?: string;
  tagline?: string;
}

/**
 * Deterministically selects the best curated MotionBlueprint, aspect ratio, and Procedural SFX kit
 * for any natural-language launch video prompt (used by AI Creative Director and 1-click quick launch).
 */
export function selectMotionBlueprintForPrompt(prompt: string): PromptBlueprintSelection {
  const lower = String(prompt || '').toLowerCase();

  let aspectOverride: MotionBlueprintAspect | undefined;
  if (/\b(9:16|vertical|tiktok|reel|reels|shorts|story|stories)\b/i.test(lower)) {
    aspectOverride = '9:16';
  } else if (/\b(4:5|portrait|feed|linkedin|carousel)\b/i.test(lower)) {
    aspectOverride = '4:5';
  } else if (/\b(1:1|square)\b/i.test(lower)) {
    aspectOverride = '1:1';
  } else if (/\b(16:9|widescreen|landscape|youtube|keynote|demo)\b/i.test(lower)) {
    aspectOverride = '16:9';
  }

  let blueprintId = 'keynote-reveal';
  let sfxKitId: ProceduralSfxKitId = 'saas-crisp';

  if (
    /\b(screenshots?|screen\s*record(?:ing)?s?|app\s*tour|product\s*tour|ui\s*demo|walkthrough|showcas(?:e|ing)|our\s*apps?)\b/i.test(
      lower
    )
  ) {
    blueprintId = aspectOverride === '9:16' ? 'launch-drop-hype' : 'app-screenshot-launch';
    sfxKitId = 'saas-crisp';
  } else if (/\b(4-look|four\s*look|outfit|lookbook|fit\s*check)\b/i.test(lower)) {
    blueprintId = 'four-look-outfit-transition';
    sfxKitId = 'streetwear-bass';
  } else if (/\b(streetwear|hoodie|merch|drop|apparel|fashion|450gsm|capsule)\b/i.test(lower)) {
    blueprintId = 'streetwear-450gsm-drop';
    sfxKitId = 'streetwear-bass';
  } else if (/\b(church|gospel|sunday\s*service|revival|conference|worship)\b/i.test(lower)) {
    blueprintId = 'church-conference-invite';
    sfxKitId = 'cinematic-riser';
  } else if (/\b(concert|music|festival|dj|party|afrobeats|event|club)\b/i.test(lower)) {
    blueprintId = 'afrobeats-concert-teaser';
    sfxKitId = 'streetwear-bass';
  } else if (/\b(agency|studio|portfolio|client|case\s*study)\b/i.test(lower)) {
    blueprintId = 'agency-case-study';
    sfxKitId = 'swiss-minimal';
  } else if (/\b(fast\s*cut|linear|product\s*hunt|x\s*launch|twitter|hype)\b/i.test(lower)) {
    blueprintId = aspectOverride === '9:16' ? 'launch-drop-hype' : 'linear-fast-cut';
    sfxKitId = 'saas-crisp';
  } else if (/\b(cinematic|epic|trailer|dramatic|reveal)\b/i.test(lower)) {
    blueprintId = 'keynote-reveal';
    sfxKitId = 'cinematic-riser';
  } else if (aspectOverride === '9:16') {
    blueprintId = 'launch-drop-hype';
    sfxKitId = 'saas-crisp';
  }

  const blueprint = CURATED_MOTION_BLUEPRINTS.find((bp) => bp.id === blueprintId) || CURATED_MOTION_BLUEPRINTS[0];

  // Extract optional brand name ("for <Brand>") when present
  const forMatch = prompt.match(/\bfor\s+([A-Z][A-Za-z0-9&-]+(?:\s+[A-Z][A-Za-z0-9&-]+){0,2})/);
  const brandName = forMatch ? forMatch[1].trim() : undefined;

  return {
    blueprint,
    aspectOverride,
    sfxKitId,
    brandName,
  };
}

function isValidHex(val: string | undefined): val is string {
  return typeof val === 'string' && /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(val.trim());
}

function normalizeHex(val: string | undefined, fallback: string): string {
  if (!isValidHex(val)) {
    return fallback;
  }
  const clean = val.trim();
  if (clean.length === 4) {
    return `#${clean[1]}${clean[1]}${clean[2]}${clean[2]}${clean[3]}${clean[3]}`.toUpperCase();
  }
  return clean.toUpperCase();
}

function clampDuration(val: number): number {
  if (!Number.isFinite(val)) {
    return 2.4;
  }
  return Number(Math.max(0.8, Math.min(8.0, val)).toFixed(2));
}

function normalizeAspect(val: string | undefined): MotionBlueprintAspect {
  const clean = String(val || '').trim();
  if (clean === '16:9' || clean === '9:16' || clean === '4:5' || clean === '1:1') {
    return clean;
  }
  return '16:9';
}

function pickHighContrastColor(bgHex: string, preferred?: string): string {
  if (preferred && isValidHex(preferred) && getContrastRatio(bgHex, preferred) >= 4.5) {
    return normalizeHex(preferred, '#FAFAFA');
  }
  const light = '#FAFAFA';
  const dark = '#111113';
  const lightRatio = getContrastRatio(bgHex, light);
  const darkRatio = getContrastRatio(bgHex, dark);
  if (Math.max(lightRatio, darkRatio) >= 4.5) {
    return lightRatio >= darkRatio ? light : dark;
  }
  return getContrastRatio(bgHex, '#FFFFFF') >= getContrastRatio(bgHex, '#000000') ? '#FFFFFF' : '#000000';
}

function deriveSurfaceHex(bgHex: string): string {
  const { r, g, b } = hexToRGB(bgHex);
  const lum = getLuminance(r, g, b);
  const delta = lum < 0.35 ? 18 : -14;
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n + delta)));
  const toHex = (n: number) => n.toString(16).padStart(2, '0');
  return `#${toHex(clamp(r))}${toHex(clamp(g))}${toHex(clamp(b))}`.toUpperCase();
}

function deriveBorderHex(bgHex: string): string {
  const { r, g, b } = hexToRGB(bgHex);
  const lum = getLuminance(r, g, b);
  const delta = lum < 0.35 ? 42 : -36;
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n + delta)));
  const toHex = (n: number) => n.toString(16).padStart(2, '0');
  return `#${toHex(clamp(r))}${toHex(clamp(g))}${toHex(clamp(b))}`.toUpperCase();
}

function deriveAltBackgroundHex(bgHex: string, accentHex: string): string {
  const bgLum = getLuminance(hexToRGB(bgHex).r, hexToRGB(bgHex).g, hexToRGB(bgHex).b);
  if (bgLum > 0.55) {
    return '#111113';
  }
  const a = hexToRGB(accentHex);
  const b = hexToRGB(bgHex);
  const mix = (c1: number, c2: number) => Math.max(0, Math.min(255, Math.round(c1 * 0.86 + c2 * 0.14)));
  const toHex = (n: number) => n.toString(16).padStart(2, '0');
  return `#${toHex(mix(b.r, a.r))}${toHex(mix(b.g, a.g))}${toHex(mix(b.b, a.b))}`.toUpperCase();
}

function interpolateBrandTokens(text: string | undefined, ctx: MotionBrandContext): string {
  if (!text) {
    return '';
  }
  const brand = ctx.brandName.trim() || ctx.brandKit?.name?.trim() || 'Your Brand';
  const tagline = ctx.tagline.trim() || 'Design and launch faster in one workspace.';
  const url = ctx.productUrl?.trim() || ctx.brandKit?.domain?.trim() || 'kreathief.com';
  const cta = ctx.ctaText?.trim() || 'START FREE';
  return text
    .replace(/\{\{\s*BRAND\s*\}\}/gi, brand)
    .replace(/\{\{\s*TAGLINE\s*\}\}/gi, tagline)
    .replace(/\{\{\s*URL\s*\}\}/gi, url)
    .replace(/\{\{\s*CTA\s*\}\}/gi, cta)
    .trim();
}

/**
 * Serializes any `MotionBlueprint` into a portable, human-readable `Motion.md` document
 * compatible with OpenMotion-style shot-by-shot launch video workflows.
 */
export function serializeMotionBlueprintToMd(blueprint: MotionBlueprint): string {
  const totalSec = Number(blueprint.shots.reduce((acc, s) => acc + s.durationSec, 0).toFixed(2));
  const lines: string[] = [
    '---',
    `name: "${blueprint.name.replace(/"/g, "'")}"`,
    `category: "${blueprint.category}"`,
    `aspect: "${blueprint.aspectRatio}"`,
    `bpm: ${Math.round(blueprint.bpm)}`,
    `pacing: "${blueprint.pacingProfile}"`,
    `duration: ${totalSec}s`,
    `background: "${blueprint.palette.background}"`,
    `surface: "${blueprint.palette.surface}"`,
    `text: "${blueprint.palette.primaryText}"`,
    `accent: "${blueprint.palette.accent}"`,
    '---',
    '',
    `# ${blueprint.name}`,
    '',
    blueprint.tagline,
    '',
  ];

  blueprint.shots.forEach((shot, i) => {
    const idx = String(i + 1).padStart(2, '0');
    lines.push(`## Shot ${idx}: ${shot.title} (${shot.durationSec}s)`);
    lines.push(`- layout: ${shot.layout}`);
    lines.push(`- camera: ${shot.camera}`);
    lines.push(`- transition: ${shot.transition}`);
    lines.push(`- easing: ${shot.easing}`);
    lines.push(`- kinetic: ${shot.kineticText}`);
    if (shot.useAltBackground) {
      lines.push('- alt_background: true');
    }
    if (shot.eyebrow) {
      lines.push(`- eyebrow: ${shot.eyebrow}`);
    }
    if (shot.statValue) {
      lines.push(`- stat: ${shot.statValue}`);
    }
    if (shot.headline) {
      lines.push(`- headline: ${shot.headline}`);
    }
    if (shot.subcopy) {
      lines.push(`- subcopy: ${shot.subcopy}`);
    }
    if (shot.bullets && shot.bullets.length > 0) {
      lines.push(`- bullets: ${shot.bullets.join(' | ')}`);
    }
    if (shot.ctaLabel) {
      lines.push(`- cta: ${shot.ctaLabel}`);
    }
    lines.push('');
  });

  return lines.join('\n').trim() + '\n';
}

/**
 * Tolerant parser for Kreathief & OpenMotion-style `Motion.md` shot-by-shot files.
 * Parses YAML frontmatter + `## Shot` / `### Scene` sections and validates all enums cleanly.
 */
export function parseMotionMd(markdown: string): MotionBlueprint {
  const raw = String(markdown || '')
    .replace(/\r\n/g, '\n')
    .trim();
  const meta: Record<string, string> = {};
  let body = raw;

  const fmMatch = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (fmMatch) {
    body = fmMatch[2].trim();
    for (const line of fmMatch[1].split('\n')) {
      const m = line.match(/^\s*([a-zA-Z0-9_-]+)\s*:\s*(.+?)\s*$/);
      if (m) {
        meta[m[1].toLowerCase()] = m[2].replace(/^["']|["']$/g, '').trim();
      }
    }
  }

  const h1Match = body.match(/^#\s+(.+)$/m);
  const name = meta.name || (h1Match ? h1Match[1].trim() : 'Imported Motion.md Film');
  const aspectRatio = normalizeAspect(meta.aspect || meta.aspectratio || meta.ratio);
  const bpmRaw = Number.parseInt(meta.bpm || '120', 10);
  const bpm = Number.isFinite(bpmRaw) && bpmRaw >= 60 && bpmRaw <= 200 ? bpmRaw : 120;
  const pacingRaw = (meta.pacing || '').toLowerCase();
  const pacingProfile: ReferencePacingProfile =
    pacingRaw === 'rapid-viral' || pacingRaw === 'editorial' || pacingRaw === 'cinematic'
      ? pacingRaw
      : bpm >= 130
        ? 'rapid-viral'
        : bpm <= 110
          ? 'cinematic'
          : 'editorial';

  const bg = normalizeHex(meta.background || meta.bg, '#09090B');
  const surface = normalizeHex(meta.surface, deriveSurfaceHex(bg));
  const primaryText = pickHighContrastColor(bg, meta.text || meta.primarytext);
  const accent = normalizeHex(meta.accent, '#10B981');

  const sectionRegex = /^#{2,3}\s+(?:Shot|Scene)\s*\d*\s*[:\-–—]?\s*(.+)$/gim;
  const matches = Array.from(body.matchAll(sectionRegex));

  const defaultLayouts: MotionShotLayout[] = [
    'hero-title',
    'split-showcase',
    'stat-callout',
    'feature-grid',
    'cta-endcard',
  ];
  const shots: MotionShot[] = [];

  for (let i = 0; i < matches.length; i++) {
    const startIdx = (matches[i].index ?? 0) + matches[i][0].length;
    const endIdx = i + 1 < matches.length ? (matches[i + 1].index ?? body.length) : body.length;
    const headingText = matches[i][1].trim();
    const block = body.slice(startIdx, endIdx).trim();

    const durMatch = headingText.match(/\((\d+(?:\.\d+)?)\s*s\)/i);
    const title = headingText.replace(/\((\d+(?:\.\d+)?)\s*s\)/i, '').trim() || `Shot ${i + 1}`;
    let durationSec = durMatch ? clampDuration(Number.parseFloat(durMatch[1])) : 2.2;

    const fields: Record<string, string> = {};
    const extraLines: string[] = [];
    for (const line of block.split('\n')) {
      const kv = line.match(/^\s*[-*]?\s*\*{0,2}([a-zA-Z0-9_ ]+?)\*{0,2}\s*:\s*\*{0,2}\s*(.+?)\s*$/);
      if (kv) {
        fields[kv[1].toLowerCase().replace(/\s+/g, '_')] = kv[2].replace(/^\*+\s*|\s*\*+$/g, '').trim();
      } else if (line.trim() && !line.trim().startsWith('#')) {
        extraLines.push(line.replace(/^[-*]\s*/, '').trim());
      }
    }

    if (fields.duration) {
      const parsedDur = Number.parseFloat(fields.duration.replace(/s$/i, ''));
      if (Number.isFinite(parsedDur)) {
        durationSec = clampDuration(parsedDur);
      }
    }

    const fallbackLayout =
      i === 0
        ? 'hero-title'
        : i === matches.length - 1 && matches.length >= 2
          ? 'cta-endcard'
          : defaultLayouts[i % (defaultLayouts.length - 1)];
    const layoutCandidate = (fields.layout || '').toLowerCase() as MotionShotLayout;
    const layout: MotionShotLayout = VALID_LAYOUTS.includes(layoutCandidate) ? layoutCandidate : fallbackLayout;

    const cameraCandidate = (fields.camera || '').toLowerCase() as ArtboardCameraPreset;
    const camera: ArtboardCameraPreset = VALID_CAMERAS.includes(cameraCandidate)
      ? cameraCandidate
      : layout === 'cta-endcard'
        ? 'static'
        : pacingProfile === 'rapid-viral'
          ? 'beat-punch'
          : 'dolly-push';

    const transCandidate = (fields.transition || '').toLowerCase() as ArtboardTransitionId;
    const transition: ArtboardTransitionId = VALID_TRANSITIONS.includes(transCandidate)
      ? transCandidate
      : pacingProfile === 'rapid-viral'
        ? 'flash-cut'
        : 'slide-left';

    const easingCandidate = (fields.easing || '').toLowerCase() as AnimationEasing;
    const easing: AnimationEasing = VALID_EASINGS.includes(easingCandidate) ? easingCandidate : 'expo-out';

    const kineticCandidate = (fields.kinetic || fields.kinetic_text || '').toLowerCase() as KineticTextAnimation;
    const kineticText: KineticTextAnimation = VALID_KINETIC.includes(kineticCandidate)
      ? kineticCandidate
      : pacingProfile === 'rapid-viral'
        ? 'word-pop'
        : 'mask-rise';

    const bullets = fields.bullets
      ? fields.bullets
          .split('|')
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 3)
      : extraLines.length >= 2 && layout === 'feature-grid'
        ? extraLines.slice(0, 3)
        : undefined;

    shots.push({
      index: i + 1,
      title,
      durationSec,
      layout,
      eyebrow: fields.eyebrow || `SHOT ${String(i + 1).padStart(2, '0')}`,
      headline: fields.headline || fields.text || fields.copy || extraLines[0] || title,
      subcopy:
        fields.subcopy ||
        fields.subtitle ||
        fields.description ||
        (extraLines[1] && !bullets ? extraLines[1] : undefined),
      statValue: fields.stat || fields.metric || (layout === 'stat-callout' ? '10x' : undefined),
      bullets,
      ctaLabel: fields.cta || fields.cta_label || (layout === 'cta-endcard' ? '{{CTA}}' : undefined),
      camera,
      transition,
      easing,
      cubicBezier: easing === 'spring' ? [0.22, 1.15, 0.36, 1] : DEFAULT_BEZIER,
      kineticText,
      useAltBackground: fields.alt_background === 'true' || layout === 'stat-callout' || layout === 'cta-endcard',
    });
  }

  // Fallback if user pasted rough notes without Shot headings
  if (shots.length === 0) {
    const cleanLines = body
      .split('\n')
      .map((l) =>
        l
          .replace(/^#+\s*/, '')
          .replace(/^[-*]\s*/, '')
          .trim()
      )
      .filter(Boolean);
    shots.push(
      {
        index: 1,
        title: 'Opening Hook',
        durationSec: 2.2,
        layout: 'hero-title',
        eyebrow: '{{BRAND}}',
        headline: cleanLines[0] || '{{TAGLINE}}',
        subcopy: cleanLines[1] || 'Built for clarity and speed.',
        camera: 'dolly-push',
        transition: 'crossfade',
        easing: 'expo-out',
        cubicBezier: DEFAULT_BEZIER,
        kineticText: 'mask-rise',
      },
      {
        index: 2,
        title: 'Product Showcase',
        durationSec: 2.4,
        layout: 'split-showcase',
        eyebrow: 'HIGHLIGHT',
        headline: cleanLines[2] || 'Every scene stays editable.',
        subcopy: cleanLines[3] || 'Swap text, colors, and visuals directly on the canvas.',
        camera: 'ken-burns',
        transition: 'slide-left',
        easing: 'spring',
        cubicBezier: [0.22, 1.15, 0.36, 1],
        kineticText: 'mask-rise',
      },
      {
        index: 3,
        title: 'Signature CTA',
        durationSec: 2.2,
        layout: 'cta-endcard',
        eyebrow: 'LIVE NOW',
        headline: 'Explore {{BRAND}}.',
        subcopy: '{{URL}}',
        ctaLabel: '{{CTA}}',
        camera: 'static',
        transition: 'blur-dissolve',
        easing: 'ease-out',
        cubicBezier: [0.25, 0.1, 0.25, 1],
        kineticText: 'mask-rise',
        useAltBackground: true,
      }
    );
  }

  return {
    id: `md_${uuidv4().slice(0, 6)}`,
    name,
    category: (meta.category as MotionBlueprintCategory) || 'Extracted Reference',
    tagline: `Parsed from Motion.md (${shots.length} shots, ${bpm} BPM).`,
    aspectRatio,
    bpm,
    pacingProfile,
    palette: { background: bg, surface, primaryText, accent },
    shots,
  };
}

/**
 * Deterministically converts an extracted `ReferenceMotionStyleSheet` (0 AI credits)
 * into a full shot-by-shot `MotionBlueprint` matching the reference video's exact cut timing,
 * BPM, palette, camera energy, and transitions.
 */
export function buildMotionBlueprintFromStyleSheet(
  styleSheet: ReferenceMotionStyleSheet,
  brandContext?: Partial<MotionBrandContext>
): MotionBlueprint {
  const rawDurations = styleSheet.sceneDurations.length > 0 ? styleSheet.sceneDurations : [2.2, 2.4, 2.2, 2.4];
  // Cap at 6 well-paced scenes so the timeline stays focused and crisp
  const durations = rawDurations.slice(0, 6);
  if (durations.length === 1) {
    const half = clampDuration(durations[0] / 2);
    durations.splice(0, 1, half, half);
  }

  const brandName = brandContext?.brandName?.trim() || brandContext?.brandKit?.name?.trim() || 'Your Brand';
  const tagline = brandContext?.tagline?.trim() || 'Launch faster with editable studio layers.';
  const features =
    brandContext?.featurePoints && brandContext.featurePoints.length > 0
      ? brandContext.featurePoints.slice(0, 3)
      : [
          'Editable multi-layer typography locked to your Brand Kit',
          'Instant multi-aspect resize across social and print',
          'High-resolution export ready to publish in seconds',
        ];

  const shotCount = durations.length;
  const shots: MotionShot[] = durations.map((dur, idx) => {
    const isFirst = idx === 0;
    const isLast = idx === shotCount - 1;
    let layout: MotionShotLayout;
    let title: string;
    let eyebrow: string;
    let headline: string;
    let subcopy: string | undefined;
    let statValue: string | undefined;
    let bullets: string[] | undefined;
    let ctaLabel: string | undefined;

    if (isFirst) {
      layout = 'hero-title';
      title = 'Opening Hook';
      eyebrow = `INTRODUCING ${brandName.toUpperCase()}`;
      headline = tagline;
      subcopy = `Remixed from ${styleSheet.sourceName} rhythm (${styleSheet.bpm} BPM).`;
    } else if (isLast) {
      layout = 'cta-endcard';
      title = 'Signature Close';
      eyebrow = 'AVAILABLE NOW';
      headline = `Start with ${brandName}.`;
      subcopy = '{{URL}}';
      ctaLabel = '{{CTA}}';
    } else if (idx === 1) {
      layout = 'split-showcase';
      title = 'Visual Showcase';
      eyebrow = '01 / PRODUCT';
      headline = 'Built for instant creative control.';
      subcopy = 'Every layer, font, and color stays live and editable on the timeline.';
    } else if (idx === 2 && shotCount >= 4) {
      layout = 'stat-callout';
      title = 'Proof Highlight';
      eyebrow = '02 / IMPACT';
      statValue = '10x';
      headline = 'Faster turnaround from brief to final launch.';
      subcopy = 'Keep the pacing you love with your own brand story.';
    } else {
      layout = 'feature-grid';
      title = `Feature Beat ${idx}`;
      eyebrow = `0${idx} / HIGHLIGHTS`;
      headline = 'Everything in one workflow.';
      bullets = features;
    }

    return {
      index: idx + 1,
      title,
      durationSec: clampDuration(dur),
      layout,
      eyebrow,
      headline,
      subcopy,
      statValue,
      bullets,
      ctaLabel,
      camera: isLast ? 'static' : styleSheet.recommendedCamera,
      transition: styleSheet.recommendedTransition,
      easing: styleSheet.recommendedEasing,
      cubicBezier: styleSheet.recommendedCubicBezier,
      kineticText: styleSheet.captionCadence.style,
      useAltBackground: layout === 'stat-callout' || layout === 'cta-endcard',
    };
  });

  const aspectRatio = normalizeAspect(styleSheet.aspectRatio);

  return {
    id: `ref_${uuidv4().slice(0, 6)}`,
    name: `${brandName} Remix (${styleSheet.sourceName.replace(/\.[^.]+$/, '')})`,
    category: 'Extracted Reference',
    tagline: `Shot-by-shot remix matched to ${styleSheet.sourceName} (${shotCount} shots, ${styleSheet.bpm} BPM).`,
    aspectRatio,
    bpm: styleSheet.bpm,
    pacingProfile: styleSheet.pacingProfile,
    palette: {
      background: styleSheet.palette.background,
      surface: styleSheet.palette.surface,
      primaryText: styleSheet.palette.primaryText,
      accent: styleSheet.palette.accent,
    },
    shots,
    sourceName: styleSheet.sourceName,
  };
}

function resolvePaletteFromBrand(
  blueprint: MotionBlueprint,
  ctx: MotionBrandContext
): {
  bg: string;
  bgAlt: string;
  surface: string;
  border: string;
  fg: string;
  muted: string;
  accent: string;
  accentFg: string;
  brandKitApplied: boolean;
} {
  const kit = ctx.brandKit;
  const applyColors = Boolean(ctx.useBrandKitColors && kit && Array.isArray(kit.colors) && kit.colors.length > 0);

  let bg = normalizeHex(blueprint.palette.background, '#09090B');
  let accent = normalizeHex(blueprint.palette.accent, '#10B981');
  let surface = normalizeHex(blueprint.palette.surface, deriveSurfaceHex(bg));

  if (applyColors && kit) {
    const validColors = kit.colors.filter(isValidHex).map((c) => normalizeHex(c, '#09090B'));
    if (validColors.length >= 1) {
      // Choose darkest or lightest clean base as background, and highest-contrast vibrant color as accent
      const sortedByLum = [...validColors].sort((a, b) => {
        const la = getLuminance(hexToRGB(a).r, hexToRGB(a).g, hexToRGB(a).b);
        const lb = getLuminance(hexToRGB(b).r, hexToRGB(b).g, hexToRGB(b).b);
        return la - lb;
      });
      bg = sortedByLum[0];
      surface = deriveSurfaceHex(bg);
      const bestAccent =
        validColors.find((c) => c !== bg && getContrastRatio(bg, c) >= 3.0) ||
        sortedByLum[sortedByLum.length - 1] ||
        accent;
      accent = bestAccent === bg ? '#FAFAFA' : bestAccent;
    }
  }

  const fg = pickHighContrastColor(bg, applyColors ? undefined : blueprint.palette.primaryText);
  const bgLum = getLuminance(hexToRGB(bg).r, hexToRGB(bg).g, hexToRGB(bg).b);
  const muted = bgLum < 0.4 ? '#A1A1AA' : '#52525B';
  const border = deriveBorderHex(bg);
  const bgAlt = deriveAltBackgroundHex(bg, accent);
  const accentFg = pickHighContrastColor(accent);

  return { bg, bgAlt, surface, border, fg, muted, accent, accentFg, brandKitApplied: applyColors };
}

/**
 * Rebuilds an entire `MotionBlueprint` into multi-artboard, 100% editable Kreathief scenes
 * with zero text overlaps, Brand Kit DNA lock, WCAG contrast checks, and beat-aligned motion curves.
 */
export function rebuildArtboardsFromMotionBlueprint(
  blueprint: MotionBlueprint,
  ctx: MotionBrandContext
): MotionRebuildResult {
  const aspect = ctx.aspectOverride || blueprint.aspectRatio || '16:9';
  const dims = MOTION_BLUEPRINT_DIMENSIONS[aspect];
  const W = dims.width;
  const H = dims.height;
  const isLandscape = W > H;
  const scale = Math.min(W / 1080, H / 1080);
  const padX = Math.round(W * (isLandscape ? 0.08 : 0.085));
  const contentW = W - padX * 2;

  const palette = resolvePaletteFromBrand(blueprint, ctx);
  const kit = ctx.brandKit;
  const useKitFonts = Boolean(ctx.useBrandKitFonts && kit && Array.isArray(kit.fonts) && kit.fonts.length > 0);
  const displayFont = useKitFonts && kit?.fonts?.[0] ? kit.fonts[0] : 'Space Grotesk';
  const bodyFont =
    useKitFonts && kit?.fonts?.[1] ? kit.fonts[1] : useKitFonts && kit?.fonts?.[0] ? kit.fonts[0] : 'Inter';
  const monoFont = 'JetBrains Mono';
  const logoSrc = ctx.includeLogo !== false ? kit?.primaryLogo || kit?.logos?.[0] || '' : '';
  const brandLabel = (ctx.brandName.trim() || kit?.name?.trim() || 'KREATHIEF').toUpperCase();

  const uid = (prefix: string) => `${prefix}_${uuidv4().slice(0, 6)}`;
  const beatStagger = Math.max(0.06, Math.min(0.22, Number(((60 / Math.max(60, blueprint.bpm)) * 0.22).toFixed(2))));

  const makeRect = (
    x: number,
    y: number,
    width: number,
    height: number,
    color: string,
    opts?: Partial<ShapeLayer>
  ): ShapeLayer => ({
    id: uid('mb_shape'),
    type: 'rectangle',
    name: opts?.name || 'Frame',
    x: Math.round(x),
    y: Math.round(y),
    width: Math.max(2, Math.round(width)),
    height: Math.max(2, Math.round(height)),
    rotation: 0,
    opacity: 1,
    color,
    cornerRadius: 0,
    visible: true,
    locked: false,
    ...opts,
  });

  const makeText = (
    text: string,
    x: number,
    y: number,
    width: number,
    height: number,
    fontSize: number,
    fontFamily: string,
    color: string,
    opts?: Partial<TextLayer>
  ): TextLayer => ({
    id: uid('mb_text'),
    type: 'text',
    name: opts?.name || 'Copy',
    text,
    x: Math.round(x),
    y: Math.round(y),
    width: Math.max(40, Math.round(width)),
    height: Math.max(20, Math.round(height)),
    rotation: 0,
    opacity: 1,
    fontFamily,
    fontSize: Math.max(12, Math.round(fontSize)),
    fontWeight: '700',
    fontStyle: 'normal',
    textDecoration: 'none',
    textTransform: 'none',
    color,
    letterSpacing: 0,
    lineHeight: 1.12,
    textAlign: 'left',
    visible: true,
    locked: false,
    ...opts,
  });

  const makeImage = (
    src: string,
    x: number,
    y: number,
    width: number,
    height: number,
    name: string,
    opts?: Partial<ImageLayer>
  ): ImageLayer => ({
    id: uid('mb_img'),
    type: 'image',
    name,
    src,
    x: Math.round(x),
    y: Math.round(y),
    width: Math.max(24, Math.round(width)),
    height: Math.max(24, Math.round(height)),
    rotation: 0,
    opacity: 1,
    flipX: false,
    flipY: false,
    cornerRadius: Math.round(16 * scale),
    visible: true,
    locked: false,
    ...opts,
  });

  let minContrast = 21;
  const trackContrast = (bgHex: string, fgHex: string) => {
    const ratio = getContrastRatio(bgHex, fgHex);
    if (ratio < minContrast) {
      minContrast = ratio;
    }
  };

  const screenshotPool: string[] = [
    ...(Array.isArray(ctx.screenshotUrls) ? ctx.screenshotUrls.filter((u) => Boolean(u && u.trim())) : []),
    ...(ctx.heroImageUrl && ctx.heroImageUrl.trim() ? [ctx.heroImageUrl.trim()] : []),
  ];
  let visualShotCursor = 0;
  const nextVisualSrc = (): string | undefined => {
    if (screenshotPool.length === 0) {
      return undefined;
    }
    const chosen = screenshotPool[visualShotCursor % screenshotPool.length];
    visualShotCursor += 1;
    return chosen;
  };

  const resolvedSfxKit: ProceduralSfxKitId | undefined = ctx.autoAttachSfx
    ? ctx.sfxKitId ||
      (blueprint.category === 'Streetwear & Merch' || blueprint.category === 'Event & Music'
        ? 'streetwear-bass'
        : blueprint.pacingProfile === 'cinematic'
          ? 'cinematic-riser'
          : 'saas-crisp')
    : ctx.sfxKitId;

  const totalShots = Math.max(1, blueprint.shots.length);
  const artboards: Artboard[] = blueprint.shots.map((shot, idx) => {
    const sceneBg = shot.useAltBackground ? palette.bgAlt : palette.bg;
    const sceneFg = pickHighContrastColor(sceneBg, palette.fg);
    const sceneSurface = deriveSurfaceHex(sceneBg);
    const sceneSurfaceFg = pickHighContrastColor(sceneSurface, sceneFg);
    const sceneMuted =
      getLuminance(hexToRGB(sceneBg).r, hexToRGB(sceneBg).g, hexToRGB(sceneBg).b) < 0.4 ? '#A1A1AA' : '#52525B';
    const accentOnBg = getContrastRatio(sceneBg, palette.accent) >= 3.2 ? palette.accent : sceneFg;
    trackContrast(sceneBg, sceneFg);

    const eyebrow = interpolateBrandTokens(shot.eyebrow, ctx);
    const headline = interpolateBrandTokens(shot.headline, ctx);
    const subcopy = interpolateBrandTokens(shot.subcopy, ctx);
    const ctaLabel = interpolateBrandTokens(shot.ctaLabel || '{{CTA}}', ctx);
    const statValue = interpolateBrandTokens(shot.statValue || '10x', ctx);
    const bullets = (shot.bullets || ctx.featurePoints || [])
      .map((b) => interpolateBrandTokens(b, ctx))
      .filter(Boolean)
      .slice(0, 3);

    const layers: Layer[] = [];
    const headerY = Math.round(H * 0.065);
    const animDur = Math.max(0.28, Math.min(0.75, Number((shot.durationSec * 0.28).toFixed(2))));

    // Top subtle editorial chrome: brand mark + scene counter + progress line
    layers.push(
      makeText(
        brandLabel,
        padX,
        headerY,
        Math.round(contentW * 0.55),
        Math.round(28 * scale),
        15 * scale,
        monoFont,
        sceneMuted,
        {
          name: 'Brand Header',
          fontWeight: '600',
          letterSpacing: 2.2,
          textTransform: 'uppercase',
        }
      ),
      makeText(
        `${String(idx + 1).padStart(2, '0')} / ${String(totalShots).padStart(2, '0')}`,
        W - padX - Math.round(140 * scale),
        headerY,
        Math.round(140 * scale),
        Math.round(28 * scale),
        15 * scale,
        monoFont,
        sceneMuted,
        {
          name: 'Scene Counter',
          fontWeight: '600',
          letterSpacing: 1.5,
          textAlign: 'right',
        }
      ),
      makeRect(padX, H - Math.round(H * 0.055), contentW, Math.max(3, Math.round(4 * scale)), palette.border, {
        name: 'Progress Track',
        cornerRadius: 99,
      }),
      makeRect(
        padX,
        H - Math.round(H * 0.055),
        Math.round(contentW * ((idx + 1) / totalShots)),
        Math.max(3, Math.round(4 * scale)),
        accentOnBg,
        {
          name: 'Progress Fill',
          cornerRadius: 99,
          animation: {
            type: 'slide',
            direction: 'right',
            duration: animDur,
            delay: 0.05,
            easing: shot.easing,
            cubicBezier: shot.cubicBezier,
            iterationCount: 1,
          },
        }
      )
    );

    if (shot.layout === 'hero-title') {
      const topY = Math.round(H * (isLandscape ? 0.25 : 0.27));
      const hlSize = isLandscape ? 86 * scale : aspect === '9:16' ? 74 * scale : 72 * scale;
      const hlHeight = Math.round(H * 0.34);

      layers.push(
        makeRect(
          padX,
          topY - Math.round(28 * scale),
          Math.round(72 * scale),
          Math.max(4, Math.round(5 * scale)),
          accentOnBg,
          {
            name: 'Accent Bar',
            cornerRadius: 99,
            animation: {
              type: 'slide',
              direction: 'right',
              duration: animDur,
              delay: 0.04,
              easing: shot.easing,
              cubicBezier: shot.cubicBezier,
              iterationCount: 1,
            },
          }
        ),
        makeText(eyebrow, padX, topY, contentW, Math.round(32 * scale), 17 * scale, monoFont, accentOnBg, {
          name: 'Hero Eyebrow',
          fontWeight: '700',
          letterSpacing: 2.6,
          textTransform: 'uppercase',
          animation: {
            type: 'fade',
            duration: animDur,
            delay: beatStagger,
            easing: shot.easing,
            cubicBezier: shot.cubicBezier,
            iterationCount: 1,
          },
        }),
        makeText(headline, padX, topY + Math.round(48 * scale), contentW, hlHeight, hlSize, displayFont, sceneFg, {
          name: 'Hero Headline',
          fontWeight: '800',
          letterSpacing: -2.2,
          lineHeight: 1.02,
          animation: {
            type: 'slide',
            direction: 'up',
            duration: animDur + 0.1,
            delay: Number((beatStagger * 2).toFixed(2)),
            easing: shot.easing,
            cubicBezier: shot.cubicBezier,
            textKinetic: shot.kineticText,
            iterationCount: 1,
          },
        })
      );
      if (subcopy) {
        layers.push(
          makeText(
            subcopy,
            padX,
            topY + Math.round(56 * scale) + hlHeight,
            Math.round(contentW * (isLandscape ? 0.72 : 0.94)),
            Math.round(H * 0.14),
            26 * scale,
            bodyFont,
            sceneMuted,
            {
              name: 'Hero Subcopy',
              fontWeight: '500',
              lineHeight: 1.35,
              animation: {
                type: 'fade',
                duration: animDur,
                delay: Number((beatStagger * 3).toFixed(2)),
                easing: shot.easing,
                cubicBezier: shot.cubicBezier,
                iterationCount: 1,
              },
            }
          )
        );
      }
    } else if (shot.layout === 'split-showcase') {
      const gap = Math.round(42 * scale);
      if (isLandscape) {
        const leftW = Math.round(contentW * 0.46);
        const rightW = contentW - leftW - gap;
        const blockTop = Math.round(H * 0.22);
        const cardH = Math.round(H * 0.56);

        layers.push(
          makeText(eyebrow, padX, blockTop, leftW, Math.round(30 * scale), 16 * scale, monoFont, accentOnBg, {
            name: 'Showcase Eyebrow',
            letterSpacing: 2.2,
            textTransform: 'uppercase',
            animation: { type: 'fade', duration: animDur, delay: 0.05, easing: shot.easing, iterationCount: 1 },
          }),
          makeText(
            headline,
            padX,
            blockTop + Math.round(46 * scale),
            leftW,
            Math.round(H * 0.26),
            58 * scale,
            displayFont,
            sceneFg,
            {
              name: 'Showcase Headline',
              fontWeight: '800',
              letterSpacing: -1.6,
              lineHeight: 1.05,
              animation: {
                type: 'slide',
                direction: 'up',
                duration: animDur,
                delay: beatStagger,
                easing: shot.easing,
                cubicBezier: shot.cubicBezier,
                textKinetic: shot.kineticText,
                iterationCount: 1,
              },
            }
          ),
          makeText(
            subcopy || 'Editable canvas layers ready to customize in seconds.',
            padX,
            blockTop + Math.round(H * 0.33),
            leftW,
            Math.round(H * 0.16),
            23 * scale,
            bodyFont,
            sceneMuted,
            {
              name: 'Showcase Body',
              fontWeight: '500',
              lineHeight: 1.35,
              animation: {
                type: 'fade',
                duration: animDur,
                delay: Number((beatStagger * 2).toFixed(2)),
                easing: shot.easing,
                iterationCount: 1,
              },
            }
          ),
          makeRect(padX + leftW + gap, blockTop - Math.round(12 * scale), rightW, cardH, sceneSurface, {
            name: 'Showcase Frame',
            cornerRadius: Math.round(24 * scale),
            stroke: { color: palette.border, width: 2 },
            animation: {
              type: 'zoom',
              duration: animDur + 0.12,
              delay: Number((beatStagger * 1.5).toFixed(2)),
              easing: shot.easing,
              cubicBezier: shot.cubicBezier,
              iterationCount: 1,
            },
          })
        );

        const mediaX = padX + leftW + gap + Math.round(24 * scale);
        const mediaY = blockTop + Math.round(12 * scale);
        const mediaW = rightW - Math.round(48 * scale);
        const mediaH = cardH - Math.round(48 * scale);
        const splitMediaSrc = nextVisualSrc();

        if (splitMediaSrc) {
          layers.push(
            makeImage(splitMediaSrc, mediaX, mediaY, mediaW, mediaH, 'Product Visual', {
              animation: {
                type: 'zoom',
                duration: animDur + 0.15,
                delay: Number((beatStagger * 2).toFixed(2)),
                easing: shot.easing,
                cubicBezier: shot.cubicBezier,
                iterationCount: 1,
              },
            })
          );
        } else {
          layers.push(
            makeRect(mediaX, mediaY, mediaW, Math.round(44 * scale), sceneBg, {
              name: 'Preview Topbar',
              cornerRadius: Math.round(12 * scale),
            }),
            makeText(
              'REPLACE WITH PRODUCT SCREENSHOT',
              mediaX,
              mediaY + Math.round(mediaH * 0.42),
              mediaW,
              Math.round(44 * scale),
              16 * scale,
              monoFont,
              sceneMuted,
              {
                name: 'Media Slot Label',
                textAlign: 'center',
                letterSpacing: 1.8,
                fontWeight: '600',
              }
            )
          );
        }
      } else {
        // Portrait / Feed / Square vertical stack
        const topY = Math.round(H * 0.14);
        const cardY = Math.round(H * 0.45);
        const cardH = Math.round(H * 0.41);

        layers.push(
          makeText(eyebrow, padX, topY, contentW, Math.round(28 * scale), 16 * scale, monoFont, accentOnBg, {
            name: 'Showcase Eyebrow',
            letterSpacing: 2.2,
            textTransform: 'uppercase',
            animation: { type: 'fade', duration: animDur, delay: 0.05, easing: shot.easing, iterationCount: 1 },
          }),
          makeText(
            headline,
            padX,
            topY + Math.round(40 * scale),
            contentW,
            Math.round(H * 0.16),
            56 * scale,
            displayFont,
            sceneFg,
            {
              name: 'Showcase Headline',
              fontWeight: '800',
              letterSpacing: -1.6,
              lineHeight: 1.04,
              animation: {
                type: 'slide',
                direction: 'up',
                duration: animDur,
                delay: beatStagger,
                easing: shot.easing,
                cubicBezier: shot.cubicBezier,
                textKinetic: shot.kineticText,
                iterationCount: 1,
              },
            }
          ),
          makeText(
            subcopy || 'Editable canvas layers ready to customize in seconds.',
            padX,
            topY + Math.round(H * 0.21),
            contentW,
            Math.round(H * 0.08),
            24 * scale,
            bodyFont,
            sceneMuted,
            {
              name: 'Showcase Body',
              fontWeight: '500',
              lineHeight: 1.32,
              animation: {
                type: 'fade',
                duration: animDur,
                delay: Number((beatStagger * 2).toFixed(2)),
                easing: shot.easing,
                iterationCount: 1,
              },
            }
          ),
          makeRect(padX, cardY, contentW, cardH, sceneSurface, {
            name: 'Showcase Frame',
            cornerRadius: Math.round(24 * scale),
            stroke: { color: palette.border, width: 2 },
            animation: {
              type: 'zoom',
              duration: animDur + 0.1,
              delay: Number((beatStagger * 2).toFixed(2)),
              easing: shot.easing,
              cubicBezier: shot.cubicBezier,
              iterationCount: 1,
            },
          })
        );

        const mediaX = padX + Math.round(24 * scale);
        const mediaY = cardY + Math.round(24 * scale);
        const mediaW = contentW - Math.round(48 * scale);
        const mediaH = cardH - Math.round(48 * scale);
        const splitPortraitSrc = nextVisualSrc();

        if (splitPortraitSrc) {
          layers.push(
            makeImage(splitPortraitSrc, mediaX, mediaY, mediaW, mediaH, 'Product Visual', {
              animation: {
                type: 'zoom',
                duration: animDur + 0.12,
                delay: Number((beatStagger * 2.5).toFixed(2)),
                easing: shot.easing,
                cubicBezier: shot.cubicBezier,
                iterationCount: 1,
              },
            })
          );
        } else {
          layers.push(
            makeText(
              'DROP PRODUCT SHOT HERE',
              mediaX,
              mediaY + Math.round(mediaH * 0.44),
              mediaW,
              Math.round(40 * scale),
              17 * scale,
              monoFont,
              sceneMuted,
              {
                name: 'Media Slot Label',
                textAlign: 'center',
                letterSpacing: 2.0,
                fontWeight: '600',
              }
            )
          );
        }
      }
    } else if (shot.layout === 'app-frame') {
      // Studio Browser-Bezel App Screenshot Showcase (100% editable native Kreathief layers)
      const frameVisualSrc = nextVisualSrc();
      const topY = Math.round(H * 0.115);
      const urlDisplay = (ctx.productUrl || kit?.domain || 'kreathief.com').replace(/^https?:\/\//i, '');

      const titleW = isLandscape ? Math.round(contentW * 0.82) : contentW;
      layers.push(
        makeText(eyebrow, padX, topY, titleW, Math.round(28 * scale), 16 * scale, monoFont, accentOnBg, {
          name: 'App Frame Eyebrow',
          letterSpacing: 2.4,
          textTransform: 'uppercase',
          animation: { type: 'fade', duration: animDur, delay: 0.04, easing: shot.easing, iterationCount: 1 },
        }),
        makeText(
          headline,
          padX,
          topY + Math.round(34 * scale),
          titleW,
          Math.round(H * (isLandscape ? 0.11 : 0.12)),
          (isLandscape ? 52 : 50) * scale,
          displayFont,
          sceneFg,
          {
            name: 'App Frame Headline',
            fontWeight: '800',
            letterSpacing: -1.5,
            lineHeight: 1.04,
            animation: {
              type: 'slide',
              direction: 'up',
              duration: animDur,
              delay: beatStagger,
              easing: shot.easing,
              cubicBezier: shot.cubicBezier,
              textKinetic: shot.kineticText,
              iterationCount: 1,
            },
          }
        )
      );

      if (subcopy) {
        layers.push(
          makeText(
            subcopy,
            padX,
            topY + Math.round(H * (isLandscape ? 0.135 : 0.155)),
            Math.round(contentW * (isLandscape ? 0.76 : 0.96)),
            Math.round(H * 0.065),
            21 * scale,
            bodyFont,
            sceneMuted,
            {
              name: 'App Frame Caption',
              fontWeight: '500',
              lineHeight: 1.32,
              animation: {
                type: 'fade',
                duration: animDur,
                delay: Number((beatStagger * 1.6).toFixed(2)),
                easing: shot.easing,
                iterationCount: 1,
              },
            }
          )
        );
      }

      const bezelTop = Math.round(H * (isLandscape ? 0.315 : 0.36));
      const bezelH = Math.round(H * (isLandscape ? 0.59 : 0.52));
      const bezelW = contentW;
      const chromeH = Math.round(40 * scale);
      const dotSize = Math.max(8, Math.round(11 * scale));
      const dotY = bezelTop + Math.round((chromeH - dotSize) / 2);

      layers.push(
        makeRect(padX, bezelTop, bezelW, bezelH, sceneSurface, {
          name: 'Browser Window Frame',
          cornerRadius: Math.round(18 * scale),
          stroke: { color: palette.border, width: 2 },
          animation: {
            type: 'slide',
            direction: 'up',
            duration: animDur + 0.12,
            delay: Number((beatStagger * 1.4).toFixed(2)),
            easing: shot.easing,
            cubicBezier: shot.cubicBezier,
            iterationCount: 1,
          },
        }),
        makeRect(padX + Math.round(18 * scale), dotY, dotSize, dotSize, '#EF4444', {
          name: 'Window Dot Red',
          cornerRadius: 99,
        }),
        makeRect(padX + Math.round(36 * scale), dotY, dotSize, dotSize, '#F59E0B', {
          name: 'Window Dot Amber',
          cornerRadius: 99,
        }),
        makeRect(padX + Math.round(54 * scale), dotY, dotSize, dotSize, '#10B981', {
          name: 'Window Dot Green',
          cornerRadius: 99,
        }),
        makeRect(
          padX + Math.round(bezelW * 0.3),
          bezelTop + Math.round(8 * scale),
          Math.round(bezelW * 0.4),
          chromeH - Math.round(16 * scale),
          sceneBg,
          {
            name: 'Address Bar Pill',
            cornerRadius: 99,
          }
        ),
        makeText(
          urlDisplay,
          padX + Math.round(bezelW * 0.3),
          bezelTop + Math.round(11 * scale),
          Math.round(bezelW * 0.4),
          chromeH - Math.round(18 * scale),
          13 * scale,
          monoFont,
          sceneMuted,
          {
            name: 'Address Bar Label',
            textAlign: 'center',
            fontWeight: '600',
            letterSpacing: 0.8,
          }
        )
      );

      const screenPad = Math.round(10 * scale);
      const screenX = padX + screenPad;
      const screenY = bezelTop + chromeH;
      const screenW = bezelW - screenPad * 2;
      const screenH = bezelH - chromeH - screenPad;

      if (frameVisualSrc) {
        layers.push(
          makeImage(frameVisualSrc, screenX, screenY, screenW, screenH, `App Screenshot ${idx + 1}`, {
            cornerRadius: Math.round(10 * scale),
            animation: {
              type: 'zoom',
              duration: animDur + 0.16,
              delay: Number((beatStagger * 2).toFixed(2)),
              easing: shot.easing,
              cubicBezier: shot.cubicBezier,
              iterationCount: 1,
            },
          })
        );
      } else {
        layers.push(
          makeRect(screenX, screenY, screenW, screenH, sceneBg, {
            name: 'App Viewport Placeholder',
            cornerRadius: Math.round(10 * scale),
          }),
          makeText(
            'DROP APP SCREENSHOT HERE',
            screenX,
            screenY + Math.round(screenH * 0.44),
            screenW,
            Math.round(42 * scale),
            18 * scale,
            monoFont,
            sceneMuted,
            {
              name: 'App Viewport Label',
              textAlign: 'center',
              letterSpacing: 2.2,
              fontWeight: '600',
            }
          )
        );
      }
    } else if (shot.layout === 'stat-callout') {
      const centerTop = Math.round(H * (isLandscape ? 0.2 : 0.25));
      const statSize = isLandscape ? 164 * scale : 138 * scale;
      const statH = Math.round(statSize * 1.15);

      layers.push(
        makeText(eyebrow, padX, centerTop, contentW, Math.round(32 * scale), 17 * scale, monoFont, accentOnBg, {
          name: 'Stat Eyebrow',
          textAlign: 'center',
          letterSpacing: 2.8,
          textTransform: 'uppercase',
          animation: { type: 'fade', duration: animDur, delay: 0.05, easing: shot.easing, iterationCount: 1 },
        }),
        makeText(
          statValue,
          padX,
          centerTop + Math.round(44 * scale),
          contentW,
          statH,
          statSize,
          displayFont,
          accentOnBg,
          {
            name: 'Hero Metric',
            textAlign: 'center',
            fontWeight: '900',
            letterSpacing: -4,
            lineHeight: 0.98,
            animation: {
              type: 'zoom',
              duration: animDur + 0.1,
              delay: beatStagger,
              easing: shot.easing,
              cubicBezier: shot.cubicBezier,
              textKinetic: shot.kineticText,
              iterationCount: 1,
            },
          }
        ),
        makeText(
          headline,
          padX + Math.round(contentW * 0.08),
          centerTop + Math.round(64 * scale) + statH,
          Math.round(contentW * 0.84),
          Math.round(H * 0.18),
          46 * scale,
          displayFont,
          sceneFg,
          {
            name: 'Stat Headline',
            textAlign: 'center',
            fontWeight: '700',
            letterSpacing: -1.1,
            lineHeight: 1.12,
            animation: {
              type: 'slide',
              direction: 'up',
              duration: animDur,
              delay: Number((beatStagger * 2).toFixed(2)),
              easing: shot.easing,
              cubicBezier: shot.cubicBezier,
              iterationCount: 1,
            },
          }
        )
      );
      if (subcopy) {
        layers.push(
          makeText(
            subcopy,
            padX + Math.round(contentW * 0.12),
            centerTop + Math.round(H * 0.21) + statH,
            Math.round(contentW * 0.76),
            Math.round(H * 0.1),
            24 * scale,
            bodyFont,
            sceneMuted,
            {
              name: 'Stat Subcopy',
              textAlign: 'center',
              fontWeight: '500',
              lineHeight: 1.35,
              animation: {
                type: 'fade',
                duration: animDur,
                delay: Number((beatStagger * 3).toFixed(2)),
                easing: shot.easing,
                iterationCount: 1,
              },
            }
          )
        );
      }
    } else if (shot.layout === 'feature-grid') {
      const topY = Math.round(H * 0.15);
      const listStartY = Math.round(H * (isLandscape ? 0.42 : 0.39));
      const items =
        bullets.length > 0
          ? bullets
          : [
              'Editable multi-layer layouts locked to your Brand Kit',
              'Instant multi-aspect resize across social and print',
              'Export crisp 4K stills and H.264 MP4 clips in seconds',
            ];

      layers.push(
        makeText(eyebrow, padX, topY, contentW, Math.round(28 * scale), 16 * scale, monoFont, accentOnBg, {
          name: 'Grid Eyebrow',
          letterSpacing: 2.5,
          textTransform: 'uppercase',
          animation: { type: 'fade', duration: animDur, delay: 0.04, easing: shot.easing, iterationCount: 1 },
        }),
        makeText(
          headline,
          padX,
          topY + Math.round(42 * scale),
          contentW,
          Math.round(H * 0.18),
          60 * scale,
          displayFont,
          sceneFg,
          {
            name: 'Grid Headline',
            fontWeight: '800',
            letterSpacing: -1.8,
            lineHeight: 1.04,
            animation: {
              type: 'slide',
              direction: 'up',
              duration: animDur,
              delay: beatStagger,
              easing: shot.easing,
              cubicBezier: shot.cubicBezier,
              textKinetic: shot.kineticText,
              iterationCount: 1,
            },
          }
        )
      );

      trackContrast(sceneSurface, sceneSurfaceFg);
      const availH = Math.round(H * 0.44);
      const stepY = Math.round(availH / Math.max(1, items.length));
      const cardH = Math.max(Math.round(70 * scale), stepY - Math.round(18 * scale));

      items.forEach((pt, bIdx) => {
        const y = listStartY + bIdx * stepY;
        const delay = Number((beatStagger * (bIdx + 2)).toFixed(2));
        layers.push(
          makeRect(padX, y, contentW, cardH, sceneSurface, {
            name: `Feature Card ${bIdx + 1}`,
            cornerRadius: Math.round(16 * scale),
            stroke: { color: palette.border, width: 1.5 },
            animation: {
              type: 'slide',
              direction: bIdx % 2 === 0 ? 'left' : 'right',
              duration: animDur,
              delay,
              easing: shot.easing,
              cubicBezier: shot.cubicBezier,
              iterationCount: 1,
            },
          }),
          makeRect(
            padX + Math.round(24 * scale),
            y + Math.round((cardH - Math.round(14 * scale)) / 2),
            Math.round(14 * scale),
            Math.round(14 * scale),
            accentOnBg,
            {
              name: `Feature Dot ${bIdx + 1}`,
              cornerRadius: 99,
              animation: { type: 'zoom', duration: animDur * 0.7, delay, easing: shot.easing, iterationCount: 1 },
            }
          ),
          makeText(
            pt,
            padX + Math.round(58 * scale),
            y + Math.round((cardH - Math.round(34 * scale)) / 2),
            contentW - Math.round(86 * scale),
            Math.round(44 * scale),
            (pt.length > 54 ? 21 : 25) * scale,
            bodyFont,
            sceneSurfaceFg,
            {
              name: `Feature Text ${bIdx + 1}`,
              fontWeight: '600',
              lineHeight: 1.25,
              animation: { type: 'fade', duration: animDur, delay, easing: shot.easing, iterationCount: 1 },
            }
          )
        );
      });
    } else {
      // cta-endcard
      let cursorY = Math.round(H * (logoSrc ? 0.21 : 0.27));
      if (logoSrc) {
        const logoSize = Math.round(112 * scale);
        layers.push(
          makeImage(logoSrc, Math.round((W - logoSize) / 2), cursorY, logoSize, logoSize, 'Brand Logo', {
            cornerRadius: Math.round(20 * scale),
            animation: {
              type: 'zoom',
              duration: animDur,
              delay: 0.05,
              easing: shot.easing,
              cubicBezier: shot.cubicBezier,
              iterationCount: 1,
            },
          })
        );
        cursorY += logoSize + Math.round(34 * scale);
      }

      const btnW = Math.min(contentW, Math.round(440 * scale));
      const btnH = Math.round(78 * scale);
      const btnX = Math.round((W - btnW) / 2);
      const btnY = Math.round(H * 0.64);
      trackContrast(palette.accent, palette.accentFg);

      layers.push(
        makeText(eyebrow, padX, cursorY, contentW, Math.round(30 * scale), 17 * scale, monoFont, accentOnBg, {
          name: 'CTA Eyebrow',
          textAlign: 'center',
          letterSpacing: 2.8,
          textTransform: 'uppercase',
          animation: { type: 'fade', duration: animDur, delay: beatStagger, easing: shot.easing, iterationCount: 1 },
        }),
        makeText(
          headline,
          padX + Math.round(contentW * 0.06),
          cursorY + Math.round(44 * scale),
          Math.round(contentW * 0.88),
          Math.round(H * 0.2),
          68 * scale,
          displayFont,
          sceneFg,
          {
            name: 'CTA Headline',
            textAlign: 'center',
            fontWeight: '800',
            letterSpacing: -2.0,
            lineHeight: 1.05,
            animation: {
              type: 'slide',
              direction: 'up',
              duration: animDur + 0.08,
              delay: Number((beatStagger * 2).toFixed(2)),
              easing: shot.easing,
              cubicBezier: shot.cubicBezier,
              textKinetic: shot.kineticText,
              iterationCount: 1,
            },
          }
        ),
        makeRect(btnX, btnY, btnW, btnH, palette.accent, {
          name: 'CTA Button',
          cornerRadius: 999,
          animation: {
            type: 'zoom',
            duration: animDur,
            delay: Number((beatStagger * 3).toFixed(2)),
            easing: 'spring',
            cubicBezier: [0.22, 1.15, 0.36, 1],
            iterationCount: 1,
          },
        }),
        makeText(
          ctaLabel,
          btnX,
          btnY + Math.round((btnH - Math.round(30 * scale)) / 2),
          btnW,
          Math.round(34 * scale),
          22 * scale,
          monoFont,
          palette.accentFg,
          {
            name: 'CTA Button Label',
            textAlign: 'center',
            fontWeight: '800',
            letterSpacing: 1.8,
            textTransform: 'uppercase',
            animation: {
              type: 'fade',
              duration: animDur,
              delay: Number((beatStagger * 3.2).toFixed(2)),
              easing: shot.easing,
              iterationCount: 1,
            },
          }
        )
      );

      if (subcopy) {
        layers.push(
          makeText(
            subcopy,
            padX,
            btnY + btnH + Math.round(28 * scale),
            contentW,
            Math.round(34 * scale),
            21 * scale,
            monoFont,
            sceneMuted,
            {
              name: 'Brand URL',
              textAlign: 'center',
              fontWeight: '600',
              letterSpacing: 1.0,
              animation: {
                type: 'fade',
                duration: animDur,
                delay: Number((beatStagger * 3.6).toFixed(2)),
                easing: shot.easing,
                iterationCount: 1,
              },
            }
          )
        );
      }
    }

    const sceneDur = clampDuration(shot.durationSec);
    const sfxTrack = resolvedSfxKit ? buildProceduralSfxTrack(layers, sceneDur, resolvedSfxKit).track : undefined;

    return {
      id: `mb_scene_${idx + 1}_${uuidv4().slice(0, 6)}`,
      name: `${String(idx + 1).padStart(2, '0')} - ${shot.title}`,
      x: idx * (W + 120),
      y: 0,
      width: W,
      height: H,
      backgroundColor: sceneBg,
      motionSettings: {
        duration: sceneDur,
        bpm: blueprint.bpm,
        camera: shot.camera,
        cameraIntensity: shot.camera === 'static' ? 0 : 0.35,
        transition: shot.transition,
        ...(sfxTrack ? { sfxTrack } : {}),
      },
      layers,
    };
  });

  const totalDurationSec = Number(
    artboards.reduce((acc, ab) => acc + (ab.motionSettings?.duration || 2.4), 0).toFixed(2)
  );

  return {
    artboards,
    blueprint: { ...blueprint, aspectRatio: aspect },
    totalDurationSec,
    sceneCount: artboards.length,
    minContrastRatio: Number(minContrast.toFixed(2)),
    brandKitApplied: palette.brandKitApplied || useKitFonts || Boolean(logoSrc),
    sfxKitAttached: resolvedSfxKit,
  };
}
