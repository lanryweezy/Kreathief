/**
 * Font Loader Service
 * Lazy loads fonts on-demand. Uses local fonts first, falls back to Google Fonts CDN if needed
 */

import { logger } from './logger';
import { storageService } from './storageService';
import { FONT_FAMILIES } from '../constants';

// Cache of loaded fonts
const loadedFonts = new Set<string>();
const customFonts = new Set<string>();
// Families that failed both local and CDN loads — avoids re-injecting dead <link> tags
const failedFonts = new Set<string>();
// In-flight CDN load promises — prevents duplicate <link> tags on concurrent requests
const inFlightFonts = new Map<string, Promise<boolean>>();

// Fonts already loaded globally via fonts.css
const LOCAL_FONTS = [
  'Inter',
  'Space Grotesk',
  'Outfit',
  'Kreathief001',
  'Kreathief002',
  'Kreathief003',
  'Kreathief004',
  'Kreathief005',
  'Kreathief006',
  'Kreathief007',
  'Kreathief009',
  'Kreathief010',
  // 'Kreathief011', // TTF file not yet available — re-enable once font file is added
  'Kreathief014',
  'Kreathief015',
  'Kreathief016',
  'Kreathief017',
  'Kreathief018',
  'Kreathief019',
  'Kreathief020',
  'Kreathief021',
  'Kreathief022',
  'Kreathief023',
  'Kreathief024',
  'Kreathief025',
  'Kreathief026',
  'Kreathief027',
  'Kreathief028',
  'Kreathief029',
  'Kreathief030',
  'Kreathief031',
  'Kreathief032',
  'Kreathief033',
  'Kreathief034',
  'Kreathief040',
  'Kreathief041',
  'Kreathief047',
  'Kreathief048',
  'Kreathief049',
  'Kreathief050',
];

// Optional UI notifier so font failures surface to the user (registered in App init)
type FontToastCallback = (message: string, type: 'success' | 'error' | 'warning' | 'info') => void;
let toastCallback: FontToastCallback | null = null;

export function setFontToastCallback(callback: FontToastCallback): void {
  toastCallback = callback;
}

// Variable font axes registry: tracks available variation axes per family
const variableFontAxes = new Map<string, string[]>();

// Preloaded core local fonts (loaded when editor starts — avoids eager CDN fetches on cold boot)
const PRELOAD_FONTS = ['Inter', 'Space Grotesk', 'Outfit'];

// Single source of truth: derived from constants.FONT_FAMILIES
export const AVAILABLE_FONTS = FONT_FAMILIES;

// Local font files (downloaded from Google Fonts)
const LOCAL_FONT_WEIGHTS = ['300', '400', '500', '600', '700'];

/**
 * Load a single font - tries local first, falls back to CDN
 */
export async function loadFont(fontFamily: string): Promise<boolean> {
  // Strip CSS fallback (e.g. "Inter, sans-serif" → "Inter")
  const cleanFamily = fontFamily.split(',')[0].trim().replace(/['"]/g, '');

  // Skip if already loaded
  if (loadedFonts.has(cleanFamily)) {
    return true;
  }

  // If it's a known local font, manually load it to ensure it's ready for canvas rendering
  if (LOCAL_FONTS.includes(cleanFamily) || cleanFamily.startsWith('Kreathief')) {
    try {
      if (typeof document !== 'undefined' && document.fonts?.load) {
        await document.fonts.load(`16px "${cleanFamily}"`);
      }
      loadedFonts.add(cleanFamily);
      return true;
    } catch (e) {
      loadedFonts.add(cleanFamily);
      return true;
    }
  }

  // Skip families that already failed — no point retrying every render
  if (failedFonts.has(cleanFamily)) {
    return false;
  }

  // Skip if it's a system font
  if (cleanFamily === 'sans-serif' || cleanFamily === 'serif' || cleanFamily === 'monospace' || cleanFamily === '') {
    return true;
  }

  const existingRequest = inFlightFonts.get(cleanFamily);
  if (existingRequest) {
    return existingRequest;
  }

  const endTimer = logger.time(`Loading font: ${cleanFamily}`);
  const promise = loadFontFromCdn(cleanFamily)
    .then((ok) => {
      if (!ok) {
        failedFonts.add(cleanFamily);
      }
      return ok;
    })
    .finally(() => {
      inFlightFonts.delete(cleanFamily);
      endTimer();
    });
  inFlightFonts.set(cleanFamily, promise);
  return promise;
}

/**
 * Load a font from the Google Fonts CDN
 */
async function loadFontFromCdn(cleanFamily: string): Promise<boolean> {
  try {
    const endTimer = logger.time(`Loading font from CDN: ${cleanFamily}`);

    const encodedName = cleanFamily.replace(/ /g, '+');
    // Request default weights only to prevent 400 Bad Request on fonts that don't support 300-900
    const fontUrl = `https://fonts.googleapis.com/css2?family=${encodedName}&display=swap`;
    const isVariable = false;

    // Create link element for Google Fonts
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = fontUrl;

    // Wait for font to load
    await new Promise<void>((resolve, reject) => {
      link.onload = () => resolve();
      link.onerror = () => {
        // Remove the dead stylesheet so it isn't left in <head>
        link.remove();
        reject(new Error(`Failed to load font: ${cleanFamily}`));
      };
      document.head.appendChild(link);
    });

    // Wait for font to be actually available
    await document.fonts.ready;

    // Parse and store available axes from the loaded CSS
    if (isVariable) {
      variableFontAxes.set(cleanFamily, ['wght', 'ital']);
    } else {
      // Detect loaded weight variants from document.fonts
      const detectedWeights = new Set<string>();
      document.fonts.forEach((face) => {
        if (face.family.replace(/['"]/g, '') === cleanFamily && face.status === 'loaded') {
          detectedWeights.add(String(face.weight));
        }
      });
      if (detectedWeights.size > 0) {
        variableFontAxes.set(cleanFamily, Array.from(detectedWeights).sort());
      }
    }

    loadedFonts.add(cleanFamily);
    endTimer();
    return true;
  } catch (cdnError) {
    logger.warn(`Failed to load font from CDN: ${cleanFamily}`, {
      error: cdnError instanceof Error ? cdnError.message : String(cdnError),
    });
    failedFonts.add(cleanFamily);
    toastCallback?.(`Could not load font "${cleanFamily}" — a fallback font will be used.`, 'warning');
    return false;
  }
}

/**
 * Register a custom font file (OTF, TTF, WOFF)
 */
export async function registerCustomFont(
  name: string,
  data: string | ArrayBuffer,
  saveToStorage = true
): Promise<boolean> {
  try {
    const fontData = typeof data === 'string' ? data : await blobToBase64(new Blob([data]));
    const fontFace = new FontFace(name, `url(${fontData})`);
    const loadedFace = await fontFace.load();
    (document.fonts as any).add(loadedFace);

    customFonts.add(name);
    loadedFonts.add(name);

    if (saveToStorage) {
      const saved = await storageService.getSetting<{ name: string; data: string }[]>('kreathief_custom_fonts', []);
      if (!saved.find((f) => f.name === name)) {
        await storageService.setSetting('kreathief_custom_fonts', [...saved, { name, data: fontData }]);
      }
    }

    logger.info(`Custom font registered: ${name}`);
    return true;
  } catch (error) {
    logger.error(`Failed to register custom font: ${name}`, { error });
    return false;
  }
}

/**
 * Initialize custom fonts from storage
 */
export async function initCustomFonts(): Promise<void> {
  try {
    const saved = await storageService.getSetting<{ name: string; data: string }[]>('kreathief_custom_fonts', []);
    logger.info(`Initializing ${saved.length} custom fonts from storage`);
    await Promise.all(saved.map((font) => registerCustomFont(font.name, font.data, false)));
  } catch (error) {
    logger.error('Failed to initialize custom fonts', { error });
  }
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.readAsDataURL(blob);
  });
}

/**
 * Get all available fonts including custom ones
 */
export function getAllAvailableFonts(): string[] {
  const all = [...AVAILABLE_FONTS, ...Array.from(customFonts)];
  LOCAL_FONTS.forEach((font) => {
    if (!all.includes(font)) {
      all.push(font);
    }
  });
  return all.sort();
}

/**
 * Load multiple fonts at once
 */
export async function loadFonts(fontFamilies: string[]): Promise<void> {
  await Promise.all(fontFamilies.map(loadFont));
}

/**
 * Check if a font is loaded
 */
export function isFontLoaded(fontFamily: string): boolean {
  return loadedFonts.has(fontFamily);
}

/**
 * Get list of loaded fonts
 */
export function getLoadedFonts(): string[] {
  return Array.from(loadedFonts);
}

/**
 * Get available variation axes for a font family
 */
export type VariableAxisTag = 'wght' | 'wdth' | 'opsz' | 'slnt';

export interface VariableAxisSpec {
  tag: VariableAxisTag;
  label: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  nativeSupported: boolean;
}

const KNOWN_VARIABLE_FONT_AXES: Record<string, VariableAxisTag[]> = {
  Inter: ['wght', 'opsz'],
  'Space Grotesk': ['wght'],
  Outfit: ['wght'],
  'DM Sans': ['wght', 'opsz'],
  'Plus Jakarta Sans': ['wght'],
  Manrope: ['wght'],
  'Work Sans': ['wght'],
  Montserrat: ['wght'],
  Raleway: ['wght'],
  Nunito: ['wght'],
  Rubik: ['wght'],
  Lexend: ['wght'],
  Syne: ['wght'],
  Fraunces: ['wght', 'opsz'],
  'Playfair Display': ['wght'],
  Oswald: ['wght'],
  'Josefin Sans': ['wght'],
  'JetBrains Mono': ['wght'],
  'Roboto Flex': ['wght', 'wdth', 'opsz', 'slnt'],
  Recursive: ['wght', 'slnt'],
};

const AXIS_DEFINITIONS: Array<Omit<VariableAxisSpec, 'nativeSupported'>> = [
  { tag: 'wght', label: 'Weight', min: 100, max: 900, step: 10, defaultValue: 400 },
  { tag: 'wdth', label: 'Width', min: 75, max: 125, step: 1, defaultValue: 100 },
  { tag: 'opsz', label: 'Optical Size', min: 8, max: 144, step: 1, defaultValue: 32 },
  { tag: 'slnt', label: 'Slant', min: -15, max: 0, step: 0.5, defaultValue: 0 },
];

export function getFontAxes(fontFamily: string): string[] {
  const cleanFamily = fontFamily.split(',')[0].trim().replace(/['"]/g, '');
  return KNOWN_VARIABLE_FONT_AXES[cleanFamily] || variableFontAxes.get(cleanFamily) || ['wght'];
}

export function getVariableFontAxisSpecs(fontFamily: string): VariableAxisSpec[] {
  const nativeAxes = new Set(getFontAxes(fontFamily));
  return AXIS_DEFINITIONS.map((def) => ({
    ...def,
    nativeSupported: nativeAxes.has(def.tag),
  }));
}

export function formatFontVariationSettings(axes?: Partial<Record<VariableAxisTag, number>>): string | undefined {
  if (!axes) {
    return undefined;
  }
  const parts: string[] = [];
  (['wght', 'wdth', 'opsz', 'slnt'] as VariableAxisTag[]).forEach((tag) => {
    const val = axes[tag];
    if (typeof val === 'number' && Number.isFinite(val)) {
      parts.push(`"${tag}" ${val}`);
    }
  });
  return parts.length > 0 ? parts.join(', ') : undefined;
}

/**
 * Preload essential fonts on startup
 */
export function preloadEssentialFonts(): void {
  logger.info('Preloading essential fonts');

  // Pre-warm Google Fonts connections to minimize FOIT/FOUT latency
  if (!document.querySelector('link[href="https://fonts.googleapis.com"]')) {
    const preconnect1 = document.createElement('link');
    preconnect1.rel = 'preconnect';
    preconnect1.href = 'https://fonts.googleapis.com';
    const preconnect2 = document.createElement('link');
    preconnect2.rel = 'preconnect';
    preconnect2.href = 'https://fonts.gstatic.com';
    preconnect2.crossOrigin = 'anonymous';
    document.head.appendChild(preconnect1);
    document.head.appendChild(preconnect2);
  }

  loadFonts(PRELOAD_FONTS);
}

// Initialize FontLoader on-demand (called when editor or font-picker mounts)
export function initFontLoader(): void {
  if (typeof window !== 'undefined') {
    preloadEssentialFonts();
    initCustomFonts();
  }
}
