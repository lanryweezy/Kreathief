export enum AppMode {
  GENERATE = 'GENERATE',
  EDIT = 'EDIT',
  THEME = 'THEME',
  MULTI_LAYER = 'MULTI_LAYER',
}

export enum NavTab {
  CAMPAIGN = 'CAMPAIGN',
  ORCHESTRATOR = 'ORCHESTRATOR',
  PROTOTYPE = 'PROTOTYPE',
  MAGIC = 'MAGIC',
  TEMPLATES = 'TEMPLATES',
  MEDIA = 'MEDIA',
  TEXT = 'TEXT',
  DRAW = 'DRAW',
  BRAND = 'BRAND',
  TEXTURES = 'TEXTURES',
  PROJECTS = 'PROJECTS',
  LAYERS = 'LAYERS',
  COMPONENTS = 'COMPONENTS',
  MOCKUP = 'MOCKUP',
  ASSISTANT = 'ASSISTANT',
  VIDEO_AGENT = 'VIDEO_AGENT',
  STICKERS = 'STICKERS',
  AI_SUGGESTIONS = 'AI_SUGGESTIONS',
  SMART_CONTENT = 'SMART_CONTENT',
  QUALITY_SCORE = 'QUALITY_SCORE',
  ACCESSIBILITY = 'ACCESSIBILITY',
  VECTORIZER = 'VECTORIZER',
  MOTION = 'MOTION',
  SNAPSHOTS = 'SNAPSHOTS',
  COMMENTS = 'COMMENTS',
  COMMUNITY = 'COMMUNITY',
  ELEMENTS = 'ELEMENTS',
  MAGIC_IMAGE = 'MAGIC_IMAGE',
  TEXT_AGENT = 'TEXT_AGENT',
  UPLOADS = 'UPLOADS',
  PHOTOS = 'PHOTOS',
  TEXT_EFFECTS = 'TEXT_EFFECTS',
  SLIDES = 'SLIDES',
  WEBSITE = 'WEBSITE',
  CAROUSEL = 'CAROUSEL',
  DOCUMENT = 'DOCUMENT',
}

export const BrushType = {
  BASIC: 'basic',
  CALLIGRAPHY: 'calligraphy',
  OIL: 'oil',
  CRAYON: 'crayon',
  PENCIL: 'pencil',
  WATERCOLOR: 'watercolor',
  VECTOR_PENCIL: 'vector_pencil',
  SPLATTER: 'splatter',
  TEXTURE: 'texture',
  ERASER: 'eraser',
  CUSTOM: 'custom',
  NEON: 'neon',
} as const;

export type BrushType = string;

export interface CustomBrush {
  id: string;
  name: string;
  tipData: string; // Base64 sampled bitmap
  size: number;
  spacing: number;
}

export enum AspectRatio {
  SQUARE = '1:1',
  LANDSCAPE = '16:9',
  PORTRAIT = '9:16',
  WIDE = '4:3',
  TALL = '3:4',
}

export type GenerationQuality = 'standard' | 'hd';

export type CanvasUnit = 'px' | 'in' | 'cm' | 'mm';

export type ResizeHandle = 'nw' | 'ne' | 'sw' | 'se' | 'w' | 'e' | 'n' | 's';

export interface CanvasSize {
  width: number;
  height: number;
  name: string;
  unit?: CanvasUnit;
}

export interface GeneratedImage {
  id: string;
  url: string; // Base64 data URI
  prompt: string;
  timestamp: number;
  mode: AppMode;
  aspectRatio: AspectRatio;
}

export interface Shadow {
  color: string;
  blur: number;
  offsetX: number;
  offsetY: number;
  opacity?: number;
  inset?: boolean;
}

export interface CornerRadius {
  tl: number;
  tr: number;
  br: number;
  bl: number;
}

export interface AdvancedShadow extends Shadow {
  type: 'drop' | 'line' | 'block' | '3d';
  opacity: number;
  angle?: number;
  distance?: number;
}

export interface Stroke {
  color: string;
  width: number;
  opacity?: number;
  jitter?: number; // 0-100
  smoothing?: number; // 0-100
  pressureSensitive?: boolean;
  dashArray?: number[];
  cap?: 'butt' | 'round' | 'square';
  join?: 'round' | 'bevel' | 'miter';
  alignment?: 'inside' | 'center' | 'outside';
}

export type AnimationEasing =
  | 'linear'
  | 'ease-in'
  | 'ease-out'
  | 'ease-in-out'
  | 'bounce'
  | 'spring'
  | 'elastic'
  | 'back-out'
  | 'expo-out'
  | 'glitch';

export interface LayerLoopAnimation {
  type: 'none' | 'float' | 'pulse' | 'bounce' | 'shake' | 'rotate';
  duration: number; // seconds per cycle
  intensity?: number;
}

export interface LayerExitAnimation {
  type: 'none' | 'fade' | 'slide' | 'zoom' | 'flip';
  direction?: 'up' | 'down' | 'left' | 'right';
  duration: number; // seconds
  startTime?: number; // optional explicit start time in seconds (defaults to totalDuration - duration)
  easing?: AnimationEasing;
  intensity?: number;
}

export type KineticTextAnimation = 'none' | 'mask-rise' | 'word-pop' | 'char-wave' | 'typewriter' | 'glitch-decode';

export type ArtboardCameraPreset = 'static' | 'ken-burns' | 'dolly-push' | 'beat-punch' | 'handheld';

export type ArtboardMotionOverlayPreset = 'none' | 'gold-dust' | 'confetti' | 'laser-sweep' | 'light-leak';

export type SocialSafeZonePreset = 'none' | 'tiktok' | 'reels' | 'shorts';

export interface ArtboardAudioTrack {
  id: string;
  name: string;
  url: string;
  duration: number; // decoded audio duration in seconds
  startOffset?: number; // trim start offset into the source audio in seconds
  volume?: number; // 0 to 1
  muted?: boolean;
  fadeIn?: number; // seconds
  fadeOut?: number; // seconds
  peaks?: number[]; // normalized 0..1 waveform bars
  transients?: number[]; // detected beat onset timestamps in seconds
  detectedBpm?: number; // auto-detected tempo in BPM
  kind?: 'music' | 'voiceover' | 'sfx';
  scriptText?: string;
  voiceLabel?: string;
  providerModel?: string;
}

export interface CaptionWordChunk {
  text: string;
  start: number; // seconds
  end: number; // seconds
}

export type KaraokeCaptionStyle = 'capcut-pop' | 'hormozi-gold' | 'neon-pill' | 'clean-subtitle';

export interface ArtboardCaptionTrack {
  id: string;
  language?: string;
  fullText: string;
  words: CaptionWordChunk[];
  style: KaraokeCaptionStyle;
  enabled: boolean;
  positionY?: number; // 0.1..0.92 vertical ratio (default 0.74)
  fontSize?: number; // base px on 1080w canvas (default 58)
  wordsPerLine?: number; // default 4
  highlightColor?: string;
  textColor?: string;
  uppercase?: boolean;
  sourceAudioUrl?: string;
}

export interface ArtboardVideoBackdrop {
  id: string;
  src: string;
  posterSrc?: string;
  name?: string;
  model?: string;
  duration?: number;
  startOffset?: number; // trim start in seconds
  loop?: boolean; // default true
  muted?: boolean; // default true
  volume?: number; // 0 to 1
  opacity?: number; // 0 to 1
  fit?: 'cover' | 'contain' | 'fill';
  playbackRate?: number; // default 1
  vignetteOverlay?: number; // 0 to 0.75 darkening scrim for crisp typography contrast
}

export type AudioMasteringPresetId = 'flat' | 'broadcast-voice' | 'warm-podcast' | 'club-bass' | 'crisp-social';

export interface ArtboardMotionSettings {
  camera?: ArtboardCameraPreset;
  cameraIntensity?: number; // 0.3 to 2.0
  bpm?: number; // used for beat-punch & laser-sweep
  overlay?: ArtboardMotionOverlayPreset;
  overlayIntensity?: number; // 0.3 to 2.0
  socialSafeZone?: SocialSafeZonePreset;
  audioTrack?: ArtboardAudioTrack | null;
  sfxTrack?: ArtboardAudioTrack | null;
  voiceoverTrack?: ArtboardAudioTrack | null;
  captionTrack?: ArtboardCaptionTrack | null;
  videoBackdrop?: ArtboardVideoBackdrop | null;
  duration?: number; // seconds per scene
  transition?: string; // outgoing scene transition preset id
  masteringPreset?: AudioMasteringPresetId;
  limiterEnabled?: boolean;
  eqGainsDb?: [number, number, number, number, number]; // 80Hz, 250Hz, 1kHz, 4kHz, 12kHz
}

export type KeyframeProperty = 'x' | 'y' | 'scaleX' | 'scaleY' | 'rotation' | 'opacity' | 'trimStart' | 'trimEnd';

export type CubicBezierTuple = [number, number, number, number];

export interface PropertyKeyframe {
  time: number; // seconds
  value: number;
  cubicBezier?: CubicBezierTuple; // outgoing curve to next keyframe
}

export interface PropertyKeyframeTrack {
  property: KeyframeProperty;
  keyframes: PropertyKeyframe[];
}

export interface TrimPathAnimation {
  enabled: boolean;
  start: number; // 0..100
  end: number; // 0..100
  offset?: number; // degrees or percent shift 0..100
}

export interface AnimationSettings {
  type: 'none' | 'fade' | 'slide' | 'zoom' | 'rotate' | 'bounce' | 'pulse' | 'shake' | 'flip' | 'float' | 'path';
  direction?: 'up' | 'down' | 'left' | 'right' | 'in' | 'out';
  duration: number; // seconds
  delay: number; // seconds
  easing: AnimationEasing;
  iterationCount: number | 'infinite';
  intensity?: number;
  angle?: number;
  pathData?: string;
  motionPathId?: string;
  autoRotate?: boolean;
  textKinetic?: KineticTextAnimation;
  loop?: LayerLoopAnimation;
  exit?: LayerExitAnimation;
  smartAnimate?: boolean;
  smartAnimateDuration?: number;
  smartAnimateEasing?: 'ease' | 'ease-in-out' | 'ease-out' | 'spring' | 'bounce' | 'linear';
  cubicBezier?: CubicBezierTuple;
  keyframes?: PropertyKeyframeTrack[];
  parentLayerId?: string | null;
  trimPath?: TrimPathAnimation;
}

export type BlurMode = 'gaussian' | 'motion' | 'spin' | 'zoom' | 'tilt-shift';

export interface LayerFilters {
  brightness: number; // 100 default
  contrast: number; // 100 default
  saturation: number; // 100 default
  grayscale: number; // 0 default
  blur: number; // 0 default
  blurType?: BlurMode; // 'gaussian' default
  blurAngle?: number; // 0-360 deg for motion / tilt-shift
  blurCenterX?: number; // 0-100 % for spin / zoom / tilt-shift
  blurCenterY?: number; // 0-100 % for spin / zoom / tilt-shift
  sepia: number; // 0 default
  hueRotate: number; // 0 default
  vignette: number; // 0 default
  opacity: number; // 1 default
  backdropBlur?: number; // 0 default
  artisticFilter?: string; // Optional SVG filter ID (e.g. 'watercolor')
}

export interface TextGradient {
  enabled: boolean;
  startColor: string;
  endColor: string;
  angle: number;
}

export interface ImageFillSettings {
  src: string;
  fit: 'fill' | 'contain' | 'cover';
  offsetX: number;
  offsetY: number;
  scale: number;
  opacity: number;
  rotation?: number;
  gradientOverlay?: Gradient;
}

export interface AutoLayoutSettings {
  direction: 'row' | 'col';
  padding: number | { top: number; right: number; bottom: number; left: number };
  spacing: number;
  alignment: 'start' | 'center' | 'end' | 'space-between' | 'space-around' | 'space-evenly';
  sizing?: {
    width: 'fixed' | 'hug' | 'fill';
    height: 'fixed' | 'hug' | 'fill';
  };
  wrap?: boolean;
}

export interface DesignTokenRef {
  kitId: string;
  type: 'color' | 'font';
  path: string; // e.g., 'colors.0' or 'fonts.heading'
}

export interface LayerBase {
  id: string;
  name?: string;
  x: number; // Local to Artboard
  y: number; // Local to Artboard
  width: number;
  height: number;
  rotation: number;
  opacity: number;
  locked: boolean;
  lockPosition?: boolean;
  lockStyle?: boolean;
  lockText?: boolean;
  restrictToDam?: boolean;
  visible: boolean;
  zIndex?: number;
  maskLayerId?: string;
  isMasking?: boolean; // True if this layer masks the one(s) above it
  clippingMaskType?: 'clipping' | 'alpha' | 'luminance';
  groupId?: string;
  colorToken?: DesignTokenRef;
  fontToken?: DesignTokenRef;
  animation?: AnimationSettings;
  filters?: LayerFilters;
  blendMode?: string;
  shadow?: Shadow;
  stroke?: Stroke;
  skewX?: number;
  skewY?: number;
  perspective?: number;
  rotateX?: number;
  rotateY?: number;
  isProcessing?: boolean;
  lockProportions?: boolean;
  dirty?: boolean; // For rendering optimization: true if layer needs redraw
  needsSimplification?: boolean;
  needsOffset?: boolean;
  needsCornerRounding?: boolean;
  convertToPath?: boolean;
  simplifyTolerance?: number;
  offsetDistance?: number;
  // AI provenance: how this layer was authored — enables re-rolling a single layer later
  aiProvenance?: {
    source: 'generated' | 'stock' | 'blueprint' | 'procedural' | 'user';
    prompt?: string;
    modelId?: string;
    role?: string;
  };
  // Group/Folder support
  isGroup?: boolean; // True if this is a group marker (folder)
  isExpanded?: boolean; // For groups: whether children are visible in layers panel
  // Design Systems: Component Support
  masterId?: string; // Reference to the Master Component
  componentId?: string; // If this layer IS a Master Component itself
  overrides?: string[]; // Properties that are overridden from the Master
  // Auto-Layout
  autoLayout?: AutoLayoutSettings;
  // Layout Constraints for Semantic Resizing
  constraints?: {
    horizontal: 'start' | 'end' | 'center' | 'scale' | 'both';
    vertical: 'start' | 'end' | 'center' | 'scale' | 'both';
  };
  // Special FX
  stickerEffect?: {
    enabled: boolean;
    width: number;
    color: string;
    shadowBlur: number;
    shadowColor: string;
  };
  surfaceEffect?: SurfaceEffectConfig;
  // Interactive Micro-Interactions (Figma-style)
  interactions?: LayerInteraction[];
}

export type SurfaceEffectPreset =
  | 'none'
  | 'liquid-chrome'
  | 'gold-chrome'
  | 'rose-chrome'
  | 'bubble-gloss'
  | 'thermal-heatmap'
  | 'infrared-cyber'
  | 'acid-duotone'
  | 'cobalt-chrome'
  | 'sunset-vapor'
  | 'xerox-noir'
  | 'rhinestone'
  | 'crystal-pave';

export interface SurfaceEffectConfig {
  enabled: boolean;
  preset: SurfaceEffectPreset;
  intensity?: number;
  /** Pattern cell size in layer pixels (rhinestone gem pitch). */
  scale?: number;
  /** Optional custom hex color tint to recolor chrome, bubble, rhinestone, or gradient-map FX. */
  tintColor?: string;
}

export interface LayerInteraction {
  trigger: 'hover' | 'click' | 'whilePressed';
  action: 'navigate' | 'animate' | 'swapVariant' | 'openUrl';
  targetArtboardId?: string;
  animationType?: AnimationSettings['type'];
  url?: string;
  scale?: number;
  opacity?: number;
}

export interface VariableFontAxisValues {
  wght?: number;
  wdth?: number;
  opsz?: number;
  slnt?: number;
}

export interface TextLayer extends LayerBase {
  type: 'text';
  text: string;
  fontSize: number;
  fontWeight: string;
  fontStyle: 'normal' | 'italic';
  textDecoration: string;
  color: string;
  fontFamily: string;
  textAlign: 'left' | 'center' | 'right' | 'justify';
  letterSpacing: number;
  lineHeight: number;
  textTransform: 'none' | 'uppercase' | 'lowercase';
  variableAxes?: VariableFontAxisValues;
  imageFill?: ImageFillSettings;
  gradient?: TextGradient;
  // effects...
  curve?: number;
  warpStyle?: 'none' | 'arc' | 'circle' | 'flag' | 'rise' | 'wave' | 'fish' | 'bulge' | 'squeeze' | 'perspective';
  styleType?: 'normal' | 'hollow' | 'lift' | 'echo' | 'emboss' | 'deboss';
  textPath?: string;
  depth?: number;
  depthColor?: string;
  // Text transform effects
  transformType?: string;
  transformIntensity?: number;
  transformDirection?: number;
  // Advanced shadows
  advancedShadows?: AdvancedShadow[];
  decorations?: {
    textures?: string[];
    cuts?: Array<{ type: string; value: number }>;
    lines?: Array<{ type: string; value: number }>;
  };
  // Neon glow effect
  neonGlow?: {
    enabled: boolean;
    color: string;
    intensity: number; // 0-100
    spread: number; // 0-50
    flicker: boolean;
  };
  // Text shadow
  textShadow?: {
    offsetX: number;
    offsetY: number;
    blur: number;
    color: string;
  };
  textTextureUrl?: string;
  // Text stroke
  textStroke?: {
    width: number;
    color: string;
  };
  // Text features
  kerning?: number;
  ligatures?: boolean;
  spaceBefore?: number;
  spaceAfter?: number;
  // Warp parameters for bulge/squeeze/perspective
  warpParams?: {
    rotateX: number;
    rotateY: number;
    perspective: number;
    depth3d?: number;
    is3dExtrusion?: boolean;
  };
  // Transient flag: the layer is currently being warped/edited on the canvas
  isWarpEditing?: boolean;
  /** When enabled, resizing the text box or editing copy auto-scales fontSize to fill the boundary cleanly. */
  autoFit?: boolean;
  /** Horizontal (standard) or vertical editorial column typography. */
  writingMode?: 'horizontal-tb' | 'vertical-rl';
}

// ── Omnichannel Campaign Generator types ──────────────────────────────
export type CampaignArchetype =
  | 'cyberpunk'
  | 'luxury'
  | 'neo_brutalist'
  | 'synthwave'
  | 'modern_editorial'
  | 'corporate_tech';

export type CampaignFormatId = 'feed_1_1' | 'story_9_16' | 'banner_16_9' | 'poster_4_5';

export interface CampaignFormatConfig {
  id: CampaignFormatId;
  name: string;
  category: string;
  width: number;
  height: number;
  aspectRatio: string;
}

export interface CampaignGenerationOptions {
  prompt: string;
  archetype?: CampaignArchetype;
  formats?: CampaignFormatId[];
  primaryColor?: string;
  fontFamily?: string;
  brandName?: string;
  ctaText?: string;
  promoCode?: string;
}

// ── Smart Resize / Auto-Layout Engine types ───────────────────────────
export type SemanticLayerRole =
  | 'background'
  | 'cta_button'
  | 'cta_label'
  | 'hero_badge'
  | 'footer_meta'
  | 'headline'
  | 'subheadline'
  | 'media_focal'
  | 'offer_card'
  | 'decorative';

export interface SmartResizeOptions {
  safeZonePadding?: number;
  preserveHierarchy?: boolean;
  reflowMultiColumn?: boolean;
}

export interface AutoBalanceOptions {
  alignment?: 'center' | 'left' | 'right';
  verticalRhythm?: 'even' | 'compact' | 'golden_ratio';
  contentPadding?: number;
}

export interface SmartResizePreset {
  id: string;
  name: string;
  category: string;
  width: number;
  height: number;
  aspectRatio: string;
}

export type PointType = 'sharp' | 'smooth' | 'symmetric' | 'corner';

export interface VectorPoint {
  id: string;
  x: number;
  y: number;
  handleIn?: { x: number; y: number };
  handleOut?: { x: number; y: number };
  type: PointType;
  cornerRadius?: number;
  isMove?: boolean;
}

export interface VectorPath {
  points: VectorPoint[];
  isClosed: boolean;
}

export interface Gradient {
  enabled?: boolean;
  type: 'linear' | 'radial';
  angle?: number; // 0-360 degrees for linear
  colors: Array<{ color: string; position: number }>;
  startX?: number; // for radial
  startY?: number;
  endX?: number;
  endY?: number;
}

export type ShapeType =
  | 'rectangle'
  | 'circle'
  | 'triangle'
  | 'star'
  | 'hexagon'
  | 'diamond'
  | 'arrow'
  | 'heart'
  | 'speech_bubble'
  | 'ribbon'
  | 'shield'
  | 'banner'
  | 'pentagon'
  | 'octagon'
  | 'plus'
  | 'star_4'
  | 'star_8'
  | 'path';

export interface PatternFillConfig {
  enabled: boolean;
  src: string;
  /** Tile width/height scale percentage (25..300, default 100 -> 200px tile). */
  scale: number;
  /** Pattern tile rotation in degrees (-180..180). */
  rotation: number;
  /** Pattern overlay opacity (0..1). */
  opacity: number;
  prompt?: string;
}

export interface ShapeLayer extends LayerBase {
  brushType?: string;
  strokeQuality?: 'fast' | 'best';
  type: ShapeType;
  color: string;
  cornerRadius: number;
  cornerRadiusPerCorner?: CornerRadius;
  gradient?: Gradient;
  patternFill?: PatternFillConfig;
  backgroundImage?: string;
  backgroundScale?: number;
  backgroundPositionX?: number;
  backgroundPositionY?: number;
  pathData?: string;
  viewBox?: string;
  vectorPath?: VectorPath;
  imageFill?: ImageFillSettings;
  backgroundGradient?: Gradient;
  flipX?: boolean;
  flipY?: boolean;
  strokeProfile?: 'uniform' | 'taper-start' | 'taper-end' | 'taper-both';
  strokeDasharray?: string;
  pathEffects?: {
    roughen?: { amount: number };
    zigzag?: { amplitude: number; frequency: number };
    offset?: { distance: number };
  };
}

export interface InpaintNode {
  id: string;
  patchSrc: string; // The AI-generated patch (transparent background)
  maskPath: string; // The path that was patched
  opacity: number; // Defaults to 1.0
  enabled: boolean; // Defaults to true
  capturedCrop?: { x: number; y: number; width: number; height: number }; // Layer crop at capture time, so patches track content across later crop changes
}

export interface ColorTint {
  enabled: boolean;
  color: string;
  opacity: number; // 0 to 1
  blendMode: 'color' | 'multiply' | 'screen' | 'overlay' | 'soft-light' | 'hard-light' | 'darken' | 'lighten';
}

/** Lo-fi print simulation baked into the image bitmap (exports with the pixels). */
export type PrintEffectMode = 'dither' | 'halftone' | 'xerox' | 'ink';

export type DitherAlgorithm = 'bayer' | 'atkinson' | 'floyd-steinberg';

export interface PrintEffectConfig {
  enabled: boolean;
  mode: PrintEffectMode;
  /** Dither algorithm when mode === 'dither' (default: 'bayer'). */
  ditherAlgorithm?: DitherAlgorithm;
  /** Dither pixel size / halftone cell pitch, in layer (screen) pixels. */
  cellSize?: number;
  /** Halftone screen angle in degrees. */
  angle?: number;
  /** Tonal contrast multiplier (1 = neutral). */
  contrast?: number;
  /** Dither tone count between paper and ink (2 = 1-bit). */
  levels?: number;
  inkColor?: string;
  /** Paper tone, or 'transparent' to keep only the ink. */
  paperColor?: string;
  /** Xerox toner speckle / streak amount, 0..1. */
  noise?: number;
  seed?: number;
}

/** Torn / ripped paper edge cut, baked into the image bitmap. */
export interface TornEdgeConfig {
  enabled: boolean;
  /** 0..1 jaggedness of the rip. */
  roughness?: number;
  edges?: { top?: boolean; right?: boolean; bottom?: boolean; left?: boolean };
  /** Visible paper rim between the rip and the photo, in layer pixels. */
  paperBorder?: number;
  paperColor?: string;
  shadow?: boolean;
  seed?: number;
}

export interface RelightConfig {
  enabled: boolean;
  /** Normalized light position X (0 = left edge, 1 = right edge). */
  x: number;
  /** Normalized light position Y (0 = top edge, 1 = bottom edge). */
  y: number;
  /** Light tint hex color (e.g. #F59E0B golden hour, #22D3EE cyan rim). */
  color: string;
  /** Light strength 0-100. */
  intensity: number;
  ambientTone?: 'neutral' | 'warm' | 'cool' | 'dramatic';
}

export interface ImageLayer extends LayerBase {
  type: 'image';
  src: string;
  originalSrc?: string;
  flipX: boolean;
  flipY: boolean;
  cornerRadius?: number;
  crop?: { x: number; y: number; width: number; height: number };
  relight?: RelightConfig;
  naturalWidth?: number;
  naturalHeight?: number;
  maskPath?: string; // SVG path data for lasso cutouts
  maskDataURL?: string; // Base64 data for refined bitmap masks
  maskType?: 'none' | 'lasso' | 'ai' | 'bitmap';
  altText?: string;
  inpaintNodes?: InpaintNode[];
  colorTint?: ColorTint;
  printEffect?: PrintEffectConfig;
  tornEdge?: TornEdgeConfig;
  // Native AI video layer / backdrop support (frame-synced to Timeline & MP4 export)
  videoSrc?: string;
  videoLoop?: boolean;
  videoMuted?: boolean;
  videoVolume?: number;
  videoStartOffset?: number;
  videoDuration?: number;
  videoPlaybackRate?: number;
  isVideoBackdrop?: boolean;
}

export interface AdjustmentLayer extends LayerBase {
  type: 'adjustment';
  adjustmentFilters: {
    brightness: number;
    contrast: number;
    saturation: number;
    blur: number;
    hueRotate: number;
    sepia: number;
    invert: number;
  };
}

export interface GroupLayer extends LayerBase {
  type: 'group';
  children: string[]; // IDs of child layers
}

export type Layer = TextLayer | ImageLayer | ShapeLayer | AdjustmentLayer | GroupLayer;

export interface TextureOverlayConfig {
  id: string;
  name: string;
  category:
    | 'paper'
    | 'backgrounds'
    | 'gradient'
    | 'abstract'
    | 'grain'
    | 'light-leak'
    | 'halftone'
    | 'smudge'
    | 'liquid'
    | 'grunge'
    | 'film'
    | 'holographic'
    | 'fabric'
    | 'microgrid'
    | 'foil';
  svgDataUri: string;
  opacity: number; // 0-1
  blendMode: 'overlay' | 'multiply' | 'screen' | 'soft-light' | 'hard-light' | 'normal';
  scale?: number;
  invert?: boolean;
}

export interface Artboard {
  id: string;
  name: string;
  x: number; // World Position
  y: number; // World Position
  width: number;
  height: number;
  layers: Layer[];
  backgroundColor?: string;
  textureOverlay?: TextureOverlayConfig;
  motionSettings?: ArtboardMotionSettings;

  storyNode?: {
    id: string;
    connections: string[]; // IDs of other artboards
    notes?: string;
    duration?: number;
    transition?: 'fade' | 'slide' | 'zoom' | 'none';
  };
}

export interface CanvasFilters {
  invert?: number; // %
  brightness: number; // %
  contrast: number; // %
  saturation: number; // %
  sepia: number; // %
  grayscale: number; // %
  blur: number; // px
  blurType?: BlurMode;
  blurAngle?: number;
  blurCenterX?: number;
  blurCenterY?: number;
  opacity: number; // 0-1
  vignette: number; // 0-100
  hueRotate: number; // deg
  noise?: number; // 0-100
  grainScale?: number; // 0-100
  textureBlendMode?: 'multiply' | 'screen' | 'overlay' | 'soft-light';
  artisticFilter?: string;
  overlayTexture?: string; // CSS url or data URI for vintage texture overlay
}

export interface GuideLine {
  id: string;
  type: 'horizontal' | 'vertical';
  position: number; // in artboard coordinate space (px)
}

export interface HistoryState {
  artboards: Artboard[];
  activeArtboardId?: string;
  canvasBackgroundColor: string;
  canvasFilters: CanvasFilters;
  canvasSize?: { width: number; height: number; name: string };
  showGrid?: boolean;
  showRulers?: boolean;
  guides?: GuideLine[];
  gridSize?: number;
  gridColor?: string;
  brandKits?: BrandKit[];
  selectedLayerIds?: string[];
  creativeBriefMemory?: any;
  unifiedTimeline?: any[];
  agentBrief?: any;
}

export interface DesignComment {
  id: string;
  projectId: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  text: string;
  timestamp: number;
}

export interface CanvasComment {
  id: string;
  x: number;
  y: number;
  content: string;
  author: {
    name: string;
    avatar?: string;
  };
  createdAt: number;
  resolved: boolean;
  userId?: string;
  artboardId?: string;
  layerId?: string;
  pinNumber?: number;
  resolvedByAi?: boolean;
}

export type ReviewApprovalStatus = 'pending' | 'approved' | 'changes_requested';

export interface ReviewApprovalRecord {
  status: ReviewApprovalStatus;
  clientName: string;
  timestamp: number;
  versionHash: string;
  note?: string;
  shareSlug?: string;
  projectId: string;
}

export interface ActiveShareSession {
  slug: string;
  versionHash: string;
  mode: 'view' | 'comment';
  expiresAt?: string | null;
  hasPassword?: boolean;
  notifyConfigured?: boolean;
}

export interface LayerSoftLock {
  layerId: string;
  userId: string;
  userName: string;
  color: string;
  action: 'dragging' | 'editing' | 'resizing';
  acquiredAt: number;
  expiresAt: number;
}

export interface DesignSnapshot {
  id: string;
  projectId: string;
  name: string;
  timestamp: number;
  state: HistoryState;
  thumbnail?: string;
}

export interface Project {
  id: string;
  name: string;
  updatedAt: number;
  thumbnail?: string;
  state: HistoryState;
  tags?: string[];
  isPublic?: boolean;
  isPublished?: boolean; // For community marketplace
  authorId?: string;
  authorName?: string;
  comments?: CanvasComment[];
}

export interface DesignTheme {
  name: string;
  backgroundColor: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  headingFont: string;
  bodyFont: string;
}

export interface BrandProductCutout {
  id: string;
  name: string;
  src: string;
  category?: string;
}

export interface LockedProductReference {
  id: string;
  name: string;
  src: string;
  aspectRatio?: number;
  preservePackagingLabels: boolean;
  sourceLayerId?: string;
  lockedAt: number;
}

export interface BrandLogoSafeZone {
  corner: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
  paddingPx: number;
  maxWidthRatio: number;
}

export interface BrandKit {
  id: string;
  name: string;
  colors: string[];
  fonts: string[];
  logos?: string[];
  primaryLogo?: string;
  secondaryLogo?: string;
  category?: 'Fortune 50' | 'Top Startups' | 'Streetwear & Luxury' | 'Custom' | string;
  domain?: string;
  isDefault?: boolean;
  /** Design-System Brand Kit Lock-In Fields */
  brandVoice?: string;
  forbiddenWords?: string[];
  forbiddenColors?: string[];
  productCutouts?: BrandProductCutout[];
  logoSafeZone?: BrandLogoSafeZone;
}

/**
 * Which facets of a reference image should influence generation. A reference is rarely
 * wanted wholesale — "this product, but that typography and that lighting" is the point.
 */
export type ReferenceAspect =
  | 'style'
  | 'composition'
  | 'typography'
  | 'layout'
  | 'character'
  | 'product'
  | 'logo'
  | 'palette'
  | 'mood'
  | 'lighting'
  | 'illustrationStyle'
  | 'cameraAngle'
  | 'textures';

export const REFERENCE_ASPECT_LABELS: Record<ReferenceAspect, string> = {
  style: 'Style',
  composition: 'Composition',
  typography: 'Typography',
  layout: 'Layout',
  character: 'Character',
  product: 'Product',
  logo: 'Logo',
  palette: 'Color Palette',
  mood: 'Mood',
  lighting: 'Lighting',
  illustrationStyle: 'Illustration Style',
  cameraAngle: 'Camera Angle',
  textures: 'Textures',
};

/** Vision-extracted description of a reference image, cached so it is analyzed once. */
export interface ReferenceTextBlock {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSizeRatio?: number;
  color?: string;
  fontWeight?: string;
  align?: 'left' | 'center' | 'right';
}

export interface ReferenceSubjectBox {
  x: number;
  y: number;
  width: number;
  height: number;
  description: string;
}

export interface ExtractedReferenceStyle {
  summary: string;
  aestheticSummary?: string;
  palette: string[];
  composition: string;
  typography: string;
  textures: string;
  mood: string;
  lighting: string;
  illustrationStyle: string;
  cameraAngle: string;
  textBlocks?: ReferenceTextBlock[];
  subjectBox?: ReferenceSubjectBox;
}

/**
 * State of the vision extraction for a reference. `failed` does NOT mean the reference is
 * unusable — a model with native conditioning still receives the raw image; only the
 * text descriptor is missing.
 */
export type ReferenceAnalysisStatus = 'analyzing' | 'ready' | 'failed';

/**
 * How a generation actually consumed the reference, reported back after the call so the UI
 * can be honest rather than assuming the upload took effect.
 * - `native`     — the image itself was sent to the model
 * - `descriptor` — only the extracted text description reached the model
 * - `none`       — the reference contributed nothing (no descriptor and no native support)
 */
export type ReferenceAppliedMode = 'native' | 'descriptor' | 'none';
export type ReferenceStrength = 'subtle' | 'balanced' | 'strong';
export type PromptArchetype = string; // Extensible archetype string

export interface StyleReference {
  id: string;
  /** Full data URI of the reference image. */
  image: string;
  name?: string;
  /** Only these facets are folded into the prompt. */
  aspects: ReferenceAspect[];
  extracted?: ExtractedReferenceStyle;
  analysisStatus: ReferenceAnalysisStatus;
  /** Set when vision analysis failed, so the UI can explain the degraded behavior. */
  analysisError?: string;
  /** Result of the most recent generation; undefined until one has run. */
  appliedMode?: ReferenceAppliedMode;
  /** Influence weighting of the reference style */
  strength?: ReferenceStrength;
}

/**
 * Everything a generation call is conditioned on. Pipelines take this instead of a bare
 * prompt string so new inputs never require touching each call site.
 */
export interface GenerationContext {
  prompt: string;
  brandKit?: BrandKit | null;
  styleReference?: StyleReference | null;
  campaignGoal?: string;
  canvasSize?: { width: number; height: number };
  outputType?: 'image' | 'svg';
  negativePrompt?: string;
  referenceStrength?: ReferenceStrength;
  archetype?: PromptArchetype;
  /**
   * Asset mode: the raster is ONE LAYER of an editable composition (the agent's
   * path). Typography is added later as native text layers, so the image model
   * must never bake letters/words/logos into the artwork. Default false keeps
   * finished-image generation (Image Gen panel, Dashboard) unchanged.
   */
  assetMode?: boolean;
}

export interface AgentMatchedAsset {
  id: string;
  name: string;
  src: string;
  packTitle?: string;
}

export interface AgentToolStep {
  id: string;
  toolName: string;
  label: string;
  status: 'running' | 'success' | 'error';
  summary?: string;
  durationMs?: number;
  touchedLayerIds?: string[];
  matchedAssets?: AgentMatchedAsset[];
  timestamp: number;
}

export interface TurnCheckpoint {
  artboards: Artboard[];
  activeArtboardId: string;
  canvasBackgroundColor: string;
  canvasFilters?: CanvasFilters;
  canvasSize?: CanvasSize;
  selectedLayerIds: string[];
}

export interface ChatQuickReply {
  label: string;
  prompt: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  didMutate?: boolean;
  needsClarification?: boolean;
  selectionMode?: 'single' | 'multi';
  allowCustomInput?: boolean;
  quickReplies?: ChatQuickReply[];
  toolSteps?: AgentToolStep[];
  touchedLayerIds?: string[];
  turnCheckpoint?: TurnCheckpoint;
  a2uiSurface?: import('./services/a2uiProtocol').A2UISurface;
  /** Plan Mode: proposed plan awaiting user approval (Run all / Run step / Cancel). */
  agentPlan?: import('./services/aiDirector/agentPlanMode').AgentPlan;
  awaitingPlanApproval?: boolean;
  planResolved?: 'approved' | 'cancelled';
  /** Per-change Accept / Reject diff for this AI turn. */
  changeSet?: import('./utils/agentChangeSet').AgentChangeItem[];
  rejectedChangeIds?: string[];
  changesAccepted?: boolean;
  /** Best-of-N swipeable candidate alternatives judged by cross-model Critic Panel. */
  bestOfNCandidates?: import('./services/aiDirector/bestOfNDirector').BestOfNCandidate[];
  activeCandidateId?: string;
}

// SaaS Types
export type UserPlan = 'free' | 'pro' | 'team' | 'enterprise';

export interface User {
  id: string;
  name: string;
  email: string;
  plan: UserPlan;
  avatar?: string;
  isGuest?: boolean;
  bio?: string;
  role?: string;
  website?: string;
  location?: string;
  socials?: {
    twitter?: string;
    github?: string;
    dribbble?: string;
    linkedin?: string;
  };
  stats?: {
    projectsCount?: number;
    templatesCount?: number;
    likesCount?: number;
    viewsCount?: number;
    hoursDesigned?: number;
  };
  preferences?: {
    theme?: 'dark' | 'light' | 'cyberpunk' | 'monochrome';
    autoSaveInterval?: number;
    defaultFormat?: string;
  };
  apiKeys?: {
    soundcloud?: string;
    openai?: string;
    gemini?: string;
  };
}

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface Toast {
  id: string;
  message: string;
  type: ToastType;
  action?: {
    label: string;
    onClick: () => void;
  };
  details?: string;
}

export interface DesignCritique {
  suggestions: DesignSuggestion[];
  score?: number;
  overallScore: number;
  summary?: string;
  strengths: string[];
  areas_for_improvement: string[];
  timestamp?: number;
}

export interface DesignSuggestion {
  id: string;
  type: string;
  severity: 'low' | 'medium' | 'high';
  message: string;
  title?: string;
  category?: string;
  autoFix?: any;
}

export interface DesignContext {
  layerCount: number;
  hasText: boolean;
  hasImages: boolean;
  colorPalette: string[];
  fontFamilies: string[];
  canvasSize: { width: number; height: number; name?: string };
  purpose?: string;
  brandKit?: any;
}

export interface DesignStrategy {
  designObjective: string;
  audience: string;
  coreMetaphor: string;
  typographyPairing: { heading: string; body: string };
  colorPsychology: string;
  spacingSystem: string;
  palettes: string[][];
  trends: string[];
  antiCliches: string[];
  layers: Layer[];
}

export interface VariantSignature {
  compositionGrammar: string;
  heroPosition: string;
  alignment: string;
  typographyClass: string;
  paletteFamily: string;
  imageTreatment: string;
}

export interface SpatialPin {
  id: string;
  artboardId: string;
  x: number;
  y: number;
  targetLayerId?: string;
  targetLayerName?: string;
  targetLayerType?: string;
  nearbyLayerIds: string[];
  zoneSummary: string;
  createdAt: number;
}

export interface AIAssistantState {
  isActive: boolean;
  isAnalyzing: boolean;
  streamingResponseText?: string;
  streamingStepStatus?: string | null;
  streamingToolSteps?: AgentToolStep[];
  previewingCheckpointMessageId?: string | null;
  currentCritique?: DesignCritique;
  enhancedCritique?: any; // DesignCritiqueResult from designCritiqueEngine
  conversationHistory: any[];
  lastAnalysis: number;
  autoSuggest: boolean;
  position: { x: number; y: number };
  isMinimized: boolean;
  isSpatialPinMode?: boolean;
  spatialPin?: SpatialPin | null;
}
