/**
 * Multi-Market Campaign Localization & Cultural Transcreation Engine
 *
 * Solves global & pan-African campaign adaptation without breaking layout geometry:
 *   1. True RTL Geometric Mirroring (Arabic `ar-AE`): mirrors X coordinates (`W - x - w`),
 *      flips left/right alignment, and assigns script-safe fonts (`Cairo` / `Noto Sans Arabic`).
 *   2. Text-Expansion Auto-Fitting (German/French +25-35% expansion): scales font size and
 *      line-box height deterministically before running `rectifyLayoutGrid` + WCAG critic so
 *      longer translated headlines never clip or collide with CTAs.
 *   3. Immutable Fact Protection: preserves brand names, URLs, emails, and phone numbers
 *      verbatim via `buildRequirementLedger`.
 *   4. Currency & Built-in CTA/Campaign Phrasebook Localization ($0 credits deterministic core)
 *      plus optional custom translation dictionary override (e.g., from LLM transcreation).
 */

import type { Artboard, Layer, TextLayer } from '../../types';
import { rectifyLayoutGrid } from '../typographyFittingEngine';
import { runPostGenerationDesignCritic } from './postGenerationCritic';
import { buildRequirementLedger } from './requirementLedger';

export type SupportedLocaleCode =
  | 'en-US'
  | 'en-NG'
  | 'fr-FR'
  | 'es-ES'
  | 'pt-BR'
  | 'de-DE'
  | 'ar-AE'
  | 'yo-NG'
  | 'sw-KE'
  | 'ja-JP';

export interface LocaleProfile {
  code: SupportedLocaleCode;
  label: string;
  direction: 'ltr' | 'rtl';
  currencySymbol: string;
  usdRate: number;
  displayFontFallback?: string;
  bodyFontFallback?: string;
  expansionFactor: number;
}

export const STUDIO_LOCALE_PROFILES: Record<SupportedLocaleCode, LocaleProfile> = {
  'en-US': {
    code: 'en-US',
    label: 'English (US)',
    direction: 'ltr',
    currencySymbol: '$',
    usdRate: 1,
    expansionFactor: 1,
  },
  'en-NG': {
    code: 'en-NG',
    label: 'Nigeria (Pidgin / NGN)',
    direction: 'ltr',
    currencySymbol: '₦',
    usdRate: 1550,
    expansionFactor: 1.05,
  },
  'fr-FR': {
    code: 'fr-FR',
    label: 'French (France / West Africa)',
    direction: 'ltr',
    currencySymbol: '€',
    usdRate: 0.92,
    expansionFactor: 1.24,
  },
  'es-ES': {
    code: 'es-ES',
    label: 'Spanish (ES / LATAM)',
    direction: 'ltr',
    currencySymbol: '€',
    usdRate: 0.92,
    expansionFactor: 1.22,
  },
  'pt-BR': {
    code: 'pt-BR',
    label: 'Portuguese (Brazil)',
    direction: 'ltr',
    currencySymbol: 'R$',
    usdRate: 5.5,
    expansionFactor: 1.2,
  },
  'de-DE': {
    code: 'de-DE',
    label: 'German (DACH)',
    direction: 'ltr',
    currencySymbol: '€',
    usdRate: 0.92,
    expansionFactor: 1.32,
  },
  'ar-AE': {
    code: 'ar-AE',
    label: 'Arabic (MENA RTL)',
    direction: 'rtl',
    currencySymbol: 'AED ',
    usdRate: 3.67,
    displayFontFallback: 'Cairo',
    bodyFontFallback: 'Noto Sans Arabic',
    expansionFactor: 1.15,
  },
  'yo-NG': {
    code: 'yo-NG',
    label: 'Yoruba (Nigeria)',
    direction: 'ltr',
    currencySymbol: '₦',
    usdRate: 1550,
    expansionFactor: 1.12,
  },
  'sw-KE': {
    code: 'sw-KE',
    label: 'Swahili (East Africa)',
    direction: 'ltr',
    currencySymbol: 'KSh ',
    usdRate: 130,
    expansionFactor: 1.14,
  },
  'ja-JP': {
    code: 'ja-JP',
    label: 'Japanese (Japan)',
    direction: 'ltr',
    currencySymbol: '¥',
    usdRate: 152,
    displayFontFallback: 'Noto Sans JP',
    bodyFontFallback: 'Noto Sans JP',
    expansionFactor: 0.95,
  },
};

const BUILTIN_CTA_PHRASEBOOK: Record<SupportedLocaleCode, Record<string, string>> = {
  'en-US': {},
  'en-NG': {
    'book now': 'BOOK YOUR SPOT NOW',
    'book vip pass': 'GRAB VIP PASS NOW',
    'register now': 'SIGN UP SHARP',
    'shop now': 'SHOP AM NOW',
    'start free': 'START FOR FREE',
    'limited offer': 'NO MISS THIS OFFER',
    'early bird': 'EARLY BIRD DEAL',
    'buy now': 'ORDER NOW',
  },
  'fr-FR': {
    'book now': 'RESERVER MAINTENANT',
    'book vip pass': 'RESERVER PASS VIP',
    'register now': "S'INSCRIRE MAINTENANT",
    'shop now': 'ACHETER MAINTENANT',
    'start free': 'COMMENCER GRATUITEMENT',
    'limited offer': 'OFFRE LIMITEE',
    'early bird': 'TARIF PREFERENTIEL',
    'buy now': 'COMMANDER',
  },
  'es-ES': {
    'book now': 'RESERVAR AHORA',
    'book vip pass': 'RESERVAR PASE VIP',
    'register now': 'REGISTRARSE AHORA',
    'shop now': 'COMPRAR AHORA',
    'start free': 'EMPEZAR GRATIS',
    'limited offer': 'OFERTA LIMITADA',
    'early bird': 'PRECIO ANTICIPADO',
    'buy now': 'COMPRAR YA',
  },
  'pt-BR': {
    'book now': 'RESERVAR AGORA',
    'book vip pass': 'GARANTIR PASSE VIP',
    'register now': 'INSCREVA-SE AGORA',
    'shop now': 'COMPRAR AGORA',
    'start free': 'COMECAR GRATIS',
    'limited offer': 'OFERTA LIMITADA',
    'early bird': 'LOTE PROMOCIONAL',
    'buy now': 'COMPRAR AGORA',
  },
  'de-DE': {
    'book now': 'JETZT BUCHEN',
    'book vip pass': 'VIP-PASS SICHERN',
    'register now': 'JETZT REGISTRIEREN',
    'shop now': 'JETZT ENTDECKEN',
    'start free': 'KOSTENLOS STARTEN',
    'limited offer': 'LIMITIERTES ANGEBOT',
    'early bird': 'FRUEHBUCHER-VORTEIL',
    'buy now': 'JETZT KAUFEN',
  },
  'ar-AE': {
    'book now': 'احجز الآن',
    'book vip pass': 'احجز تذكرة كبار الشخصيات',
    'register now': 'سجّل الآن',
    'shop now': 'تسوّق الآن',
    'start free': 'ابدأ مجاناً',
    'limited offer': 'عرض لفترة محدودة',
    'early bird': 'الحجز المبكر',
    'buy now': 'اشترِ الآن',
  },
  'yo-NG': {
    'book now': 'FI AYE SILE BAYII',
    'book vip pass': 'GBA IWE VIP BAYII',
    'register now': 'FORUKOSILE BAYII',
    'shop now': 'RA BAYII',
    'start free': 'BERE LOFE',
    'limited offer': 'ANFAANI IGBADUN',
    'early bird': 'OWO AKOKO',
    'buy now': 'RA BAYII',
  },
  'sw-KE': {
    'book now': 'WEKA NAFASI SASA',
    'book vip pass': 'PATA TIKETI YA VIP',
    'register now': 'JISAJILI SASA',
    'shop now': 'NUNUA SASA',
    'start free': 'ANZA BURE',
    'limited offer': 'OFA YA MUDA MFUPI',
    'early bird': 'BEI YA MAPEMA',
    'buy now': 'NUNUA SASA',
  },
  'ja-JP': {
    'book now': '今すぐ予約',
    'book vip pass': 'VIPパスを予約',
    'register now': '今すぐ登録',
    'shop now': '今すぐ購入',
    'start free': '無料で始める',
    'limited offer': '期間限定オファー',
    'early bird': '早割チケット',
    'buy now': '今すぐ購入',
  },
};

export interface LocalizationOptions {
  targetLocale: SupportedLocaleCode;
  /** Optional layerId -> translated string map (e.g., from LLM transcreation). */
  translatedTextByLayerId?: Record<string, string>;
  /** Convert USD `$NN` prices into target locale currency. Defaults to true. */
  convertCurrency?: boolean;
  /** Preserve URLs, emails, and phone numbers verbatim. Defaults to true. */
  preserveContactFacts?: boolean;
}

export interface LocalizationResult {
  artboard: Artboard;
  locale: LocaleProfile;
  mirroredRtl: boolean;
  adaptedLayerCount: number;
  resizedForExpansionCount: number;
  summary: string;
}

function formatLocalizedAmount(amountUsd: number, profile: LocaleProfile): string {
  const raw = amountUsd * profile.usdRate;
  const rounded = raw >= 1000 ? Math.round(raw / 100) * 100 : Math.round(raw);
  const formatted = rounded.toLocaleString('en-US');
  return `${profile.currencySymbol}${formatted}`;
}

function localizeUsdPricesInText(text: string, profile: LocaleProfile): string {
  if (profile.code === 'en-US') {
    return text;
  }
  return text.replace(/\$\s?(\d[\d,]*(?:\.\d{1,2})?)/g, (_match, numStr: string) => {
    const val = Number(numStr.replace(/,/g, ''));
    if (!Number.isFinite(val) || val <= 0) {
      return _match;
    }
    return formatLocalizedAmount(val, profile);
  });
}

function mirrorLayerXForRtl(layer: Layer, artboardWidth: number): Layer {
  const w = Math.max(16, layer.width || 120);
  const mirroredX = Math.max(0, Math.min(artboardWidth - w, Math.round(artboardWidth - (layer.x || 0) - w)));
  if (layer.type === 'text') {
    const tl = layer as TextLayer;
    const nextAlign = tl.textAlign === 'left' ? 'right' : tl.textAlign === 'right' ? 'left' : 'center';
    return {
      ...tl,
      x: mirroredX,
      textAlign: nextAlign,
    };
  }
  return {
    ...layer,
    x: mirroredX,
  };
}

/**
 * Deterministically localizes & transcreates an artboard into a target global/African locale:
 * - Translates text layers via supplied dictionary or built-in phrasebook
 * - Converts USD pricing into local currency (NGN, EUR, BRL, AED, KES, JPY)
 * - Mirrors layout geometry & alignment for RTL locales (Arabic)
 * - Auto-fits font size & box height when translated copy expands (German/French)
 * - Preserves contact URLs, emails, and phone numbers verbatim via Requirement Ledger
 */
export function localizeArtboardToLocale(source: Artboard, options: LocalizationOptions): LocalizationResult {
  const profile = STUDIO_LOCALE_PROFILES[options.targetLocale] || STUDIO_LOCALE_PROFILES['en-US'];
  const W = Math.max(300, source.width || 1080);
  const H = Math.max(300, source.height || 1350);
  const convertCurrency = options.convertCurrency !== false;
  const preserveContactFacts = options.preserveContactFacts !== false;
  const isRtl = profile.direction === 'rtl';
  const phrasebook = BUILTIN_CTA_PHRASEBOOK[profile.code] || {};

  // Extract immutable contact facts (URLs, emails, phones) from source artboard
  const sourceCorpus = (source.layers || [])
    .filter((l): l is TextLayer => l.type === 'text' && l.visible !== false)
    .map((l) => l.text || '')
    .join('\n');
  const ledger = buildRequirementLedger(sourceCorpus, []);
  const immutableContactSet = new Set<string>(
    ledger.facts
      .filter((f) => f.status === 'active' && (f.kind === 'url' || f.kind === 'email' || f.kind === 'phone'))
      .map((f) => f.value)
  );
  for (const m of sourceCorpus.match(/https?:\/\/[^\s|,;]+/gi) || []) {
    immutableContactSet.add(m.trim());
  }
  const immutableContacts = Array.from(immutableContactSet);

  let adaptedLayerCount = 0;
  let resizedForExpansionCount = 0;

  const localizedLayers: Layer[] = (source.layers || []).map((origLayer) => {
    let layer: Layer = { ...origLayer };

    if (layer.type === 'text' && layer.visible !== false) {
      let tl = layer as TextLayer;
      const originalText = tl.text || '';
      let nextText = originalText;

      const customTranslated = options.translatedTextByLayerId?.[tl.id];
      if (typeof customTranslated === 'string' && customTranslated.trim().length > 0) {
        nextText = customTranslated.trim();
      } else {
        const directMatch = phrasebook[originalText.trim().toLowerCase()];
        if (directMatch) {
          nextText = directMatch;
        }
      }

      if (convertCurrency) {
        nextText = localizeUsdPricesInText(nextText, profile);
      }

      // Restore any immutable contact facts (URL/email/phone) that belonged on this layer
      if (preserveContactFacts) {
        for (const factVal of immutableContacts) {
          if (originalText.includes(factVal) && !nextText.includes(factVal)) {
            nextText = `${nextText} | ${factVal}`;
          }
        }
      }

      // Script-safe font fallback for Arabic / Japanese
      const isDisplay = /\b(headline|title|hero|h1)\b/i.test(tl.name || '') || (tl.fontSize || 0) >= 40;
      const nextFont = isDisplay
        ? profile.displayFontFallback || tl.fontFamily
        : profile.bodyFontFallback || tl.fontFamily;

      // Text-expansion auto-fitting: shrink font cleanly when translated text expands > 18%
      let nextFontSize = tl.fontSize || 24;
      let nextHeight = tl.height || Math.round(nextFontSize * 1.4);
      const lenRatio = nextText.length / Math.max(1, originalText.length);
      if (lenRatio > 1.18) {
        const shrinkFactor = Math.max(0.72, Math.min(0.95, 1 / Math.sqrt(lenRatio)));
        nextFontSize = Math.max(13, Math.round(nextFontSize * shrinkFactor));
        nextHeight = Math.round(nextHeight * Math.min(1.28, Math.sqrt(lenRatio)));
        resizedForExpansionCount += 1;
      }

      if (nextText !== originalText || nextFont !== tl.fontFamily || nextFontSize !== tl.fontSize) {
        adaptedLayerCount += 1;
      }

      tl = {
        ...tl,
        text: nextText,
        fontFamily: nextFont,
        fontSize: nextFontSize,
        height: nextHeight,
        textTransform: isRtl || profile.code === 'ja-JP' ? 'none' : tl.textTransform,
      };
      layer = tl;
    }

    if (isRtl) {
      const bW = layer.width || 0;
      const isFullBg = bW >= W * 0.9 && (layer.height || 0) >= H * 0.9;
      if (!isFullBg) {
        layer = mirrorLayerXForRtl(layer, W);
      }
    }

    return layer;
  });

  const rectified = rectifyLayoutGrid(localizedLayers, { width: W, height: H });
  const critiqued = runPostGenerationDesignCritic(
    {
      ...source,
      id: `${source.id}_${profile.code.toLowerCase()}`,
      name: `${source.name || 'Campaign'} (${profile.code})`,
      layers: rectified.layers,
    },
    { minBodyContrast: 4.5, minHeadingContrast: 4.5 }
  );

  return {
    artboard: critiqued.artboard,
    locale: profile,
    mirroredRtl: isRtl,
    adaptedLayerCount,
    resizedForExpansionCount,
    summary: `Localized "${source.name || 'Artboard'}" to ${profile.label} (${profile.code})${isRtl ? ' with RTL mirror' : ''}: adapted ${adaptedLayerCount} layer(s), expansion-fitted ${resizedForExpansionCount} layer(s) ($0 credits).`,
  };
}
