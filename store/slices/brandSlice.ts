import { StateCreator } from 'zustand';
import { BrandKit, Layer, Artboard } from '../../types';
import { DEFAULT_BRAND_KITS } from '../../config/defaultBrandKits';
import type { StoreState } from '../useStore';

// Get perceived brightness of a hex color (0-255)
function getBrightness(hex: string): number {
  const h = hex.replace('#', '');
  const r = parseInt(h.substring(0, 2), 16);
  const g = parseInt(h.substring(2, 4), 16);
  const b = parseInt(h.substring(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000;
}

export interface BrandSlice {
  brandKits: BrandKit[];
  activeBrandKitId: string | null;
  addBrandKit: (kit: BrandKit) => void;
  deleteBrandKit: (id: string) => void;
  updateBrandKit: (id: string, updates: Partial<BrandKit>) => void;
  applyBrandColors: (colors: string[], kitId?: string) => void;
  applyBrandFonts: (heading: string, body: string, kitId?: string) => void;
  applyFullBrandKit: (kitId: string) => void;
  setActiveBrandKit: (id: string | null) => void;
  syncLayersWithTokens: () => void;
}

export const createBrandSlice: StateCreator<StoreState, [], [], BrandSlice> = (set, get) => ({
  brandKits: DEFAULT_BRAND_KITS,
  activeBrandKitId: null,

  setActiveBrandKit: (id) => set({ activeBrandKitId: id }),

  addBrandKit: (kit) =>
    set((state) => ({
      brandKits: [...state.brandKits, kit],
      hasUnsavedChanges: true,
    })),

  deleteBrandKit: (id) =>
    set((state) => ({
      brandKits: state.brandKits.filter((k: BrandKit) => k.id !== id),
      activeBrandKitId: state.activeBrandKitId === id ? null : state.activeBrandKitId,
      hasUnsavedChanges: true,
    })),

  updateBrandKit: (id, updates) => {
    set((state) => ({
      brandKits: state.brandKits.map((k: BrandKit) => (k.id === id ? { ...k, ...updates } : k)),
      hasUnsavedChanges: true,
    }));
    // Pro: Auto-sync any layers using tokens from this kit
    get().syncLayersWithTokens();
  },

  syncLayersWithTokens: () => {
    const { artboards, brandKits } = get();
    if (!brandKits.length) {
      return;
    }

    const newArtboards = artboards.map((artboard: Artboard) => ({
      ...artboard,
      layers: artboard.layers.map((l: any) => {
        const updatedLayer = { ...l };
        let changed = false;

        // Resolve Color Token
        if (l.colorToken) {
          const kit = brandKits.find((k: any) => k.id === l.colorToken.kitId);
          if (kit) {
            // path 'colors.0' -> kit.colors[0]
            const [type, index] = l.colorToken.path.split('.');
            const newValue = (kit as any)[type]?.[parseInt(index)];
            if (newValue && l.color !== newValue) {
              updatedLayer.color = newValue;
              changed = true;
            }
          }
        }

        // Resolve Font Token
        if (l.fontToken) {
          const kit = brandKits.find((k: any) => k.id === l.fontToken.kitId);
          if (kit) {
            const [type, index] = l.fontToken.path.split('.');
            const newValue = (kit as any)[type]?.[parseInt(index)];
            if (newValue && l.fontFamily !== newValue) {
              updatedLayer.fontFamily = newValue;
              changed = true;
            }
          }
        }

        return changed ? updatedLayer : l;
      }),
    }));

    set({ artboards: newArtboards });
  },

  applyBrandColors: (colors: string[], kitId?: string) => {
    if (!colors || colors.length === 0) {
      return;
    }
    get().saveToHistory?.();

    // 1-Click Brand Shuffle: Randomize background color
    const shuffledColors = [...colors].sort(() => Math.random() - 0.5);
    const background = shuffledColors[0];
    const colorPool = shuffledColors.slice(1).length > 0 ? shuffledColors.slice(1) : shuffledColors;

    // Smart contrast: determine if background is light or dark
    const bgBrightness = getBrightness(background);
    const isLightBg = bgBrightness > 128;

    // Sort colors by brightness for smart assignment
    const sortedColors = [...colorPool].sort((a, b) => getBrightness(a) - getBrightness(b));
    const lightColors = sortedColors.filter((c) => getBrightness(c) > 128);
    const darkColors = sortedColors.filter((c) => getBrightness(c) <= 128);

    set((state) => ({
      canvasBackgroundColor: background,
      artboards: state.artboards.map((artboard: any) => ({
        ...artboard,
        backgroundColor: background,
        layers: artboard.layers.map((l: Layer, layerIdx: number) => {
          // Do not override locked layers!
          if (l.locked || l.lockStyle) {
            return l;
          }

          if (l.type === 'text') {
            // Text gets contrasting color (readable on background)
            const textColor = isLightBg
              ? darkColors[0] || colorPool[colorPool.length - 1]
              : lightColors[0] || colorPool[0];
            return {
              ...l,
              color: textColor,
              colorToken: kitId ? { kitId, type: 'color', path: 'colors.1' } : undefined,
            };
          }
          if (['rectangle', 'circle', 'triangle', 'path', 'star'].includes(l.type)) {
            // 1-Click Brand Shuffle: Assign random color from pool
            const colorIdx = Math.floor(Math.random() * colorPool.length);
            return {
              ...l,
              color: colorPool[colorIdx],
              colorToken: kitId
                ? { kitId, type: 'color', path: `colors.${colors.indexOf(colorPool[colorIdx])}` }
                : undefined,
            };
          }
          return l;
        }),
      })),
    }));
  },

  applyBrandFonts: (heading, body, kitId?: string) => {
    get().saveToHistory?.();
    set((state) => ({
      artboards: state.artboards.map((artboard: any) => ({
        ...artboard,
        layers: artboard.layers.map((l: any) => {
          if (l.locked || l.lockStyle) {
            return l;
          }

          if (l.type === 'text') {
            const isHeading = l.fontWeight === '700' || l.fontSize > 32;
            return {
              ...l,
              fontFamily: isHeading ? heading : body,
              fontToken: kitId ? { kitId, type: 'font', path: isHeading ? 'fonts.0' : 'fonts.1' } : undefined,
            };
          }
          return l;
        }),
      })),
    }));
  },

  applyFullBrandKit: (kitId: string) => {
    const kit = get().brandKits.find((k: BrandKit) => k.id === kitId);
    if (!kit || !kit.colors?.length) {
      return;
    }
    get().saveToHistory?.();

    // Deterministic WCAG-safe role mapping:
    // - Darkest brand surface for canvas backdrop (or neutral dark fallback)
    // - Primary brand accent (colors[0]) for CTAs, badges, and dividers
    // - Highest-contrast light ink for headings & body on dark surface (or dark ink on light)
    const sorted = [...kit.colors].sort((a, b) => getBrightness(a) - getBrightness(b));
    const darkSurface = sorted[0];
    const lightInk = sorted[sorted.length - 1];
    const primaryAccent = kit.colors[0];
    const secondaryAccent = kit.colors[2] || kit.colors[1] || primaryAccent;
    const isLightBg = getBrightness(darkSurface) > 140;
    const headingFont = kit.fonts?.[0] || 'Space Grotesk';
    const bodyFont = kit.fonts?.[1] || 'Inter';
    const primaryInk = isLightBg ? '#0F172A' : getBrightness(lightInk) > 180 ? lightInk : '#FFFFFF';
    const subInk = isLightBg ? '#334155' : '#D1D5DB';

    set((state) => ({
      activeBrandKitId: kit.id,
      canvasBackgroundColor: darkSurface,
      artboards: state.artboards.map((artboard: any) => ({
        ...artboard,
        backgroundColor: darkSurface,
        layers: artboard.layers.map((l: any, idx: number) => {
          if (l.locked || l.lockStyle) {
            return l;
          }
          if (l.type === 'text') {
            const isHeading =
              l.fontWeight === '700' || l.fontWeight === '800' || l.fontWeight === '900' || (l.fontSize || 0) > 32;
            const isEyebrow = (l.fontSize || 0) <= 22 && (l.letterSpacing || 0) >= 2;
            return {
              ...l,
              color: isEyebrow ? primaryAccent : isHeading ? primaryInk : subInk,
              fontFamily: isHeading ? headingFont : bodyFont,
              colorToken: { kitId: kit.id, type: 'color', path: isEyebrow ? 'colors.0' : 'colors.3' },
              fontToken: { kitId: kit.id, type: 'font', path: isHeading ? 'fonts.0' : 'fonts.1' },
            };
          }
          if (['rectangle', 'circle', 'triangle', 'path', 'star'].includes(l.type)) {
            if (l.color === 'transparent') {
              return l.stroke ? { ...l, stroke: { ...l.stroke, color: primaryAccent } } : l;
            }
            const isLargeBackdrop =
              (l.width || 0) >= (artboard.width || 1080) * 0.85 && (l.height || 0) >= (artboard.height || 1080) * 0.4;
            const nextColor = isLargeBackdrop ? darkSurface : idx % 2 === 0 ? primaryAccent : secondaryAccent;
            return {
              ...l,
              color: nextColor,
              colorToken: { kitId: kit.id, type: 'color', path: isLargeBackdrop ? 'colors.1' : 'colors.0' },
            };
          }
          return l;
        }),
      })),
    }));
  },
});
