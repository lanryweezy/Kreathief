import { useEffect, useState } from 'react';

export type SupportedLocale = 'en' | 'fr' | 'es' | 'ar' | 'pt';

export interface LocaleMeta {
  code: SupportedLocale;
  label: string;
  nativeName: string;
  dir: 'ltr' | 'rtl';
}

export const SUPPORTED_LOCALES: LocaleMeta[] = [
  { code: 'en', label: 'EN', nativeName: 'English', dir: 'ltr' },
  { code: 'fr', label: 'FR', nativeName: 'Francais', dir: 'ltr' },
  { code: 'es', label: 'ES', nativeName: 'Espanol', dir: 'ltr' },
  { code: 'ar', label: 'AR', nativeName: 'العربية', dir: 'rtl' },
  { code: 'pt', label: 'PT', nativeName: 'Portugues', dir: 'ltr' },
];

const LOCALE_STORAGE_KEY = 'kreathief_locale';
const listeners = new Set<(locale: SupportedLocale) => void>();

const DICTIONARY: Record<SupportedLocale, Record<string, string>> = {
  en: {
    'nav.export': 'Export',
    'nav.share': 'Share',
    'nav.undo': 'Undo',
    'nav.redo': 'Redo',
    'nav.ai_studio': 'AI Studio',
    'nav.templates': 'Templates',
    'nav.layers': 'Layers',
    'nav.brand': 'Brand Kit',
    'nav.text': 'Text',
    'nav.elements': 'Elements',
    'nav.accessibility': 'Accessibility',
    'nav.language': 'Language',
    'a11y.layer_selected': 'Selected layer',
    'a11y.layer_moved': 'Moved layer',
  },
  fr: {
    'nav.export': 'Exporter',
    'nav.share': 'Partager',
    'nav.undo': 'Annuler',
    'nav.redo': 'Retablir',
    'nav.ai_studio': 'Studio IA',
    'nav.templates': 'Modeles',
    'nav.layers': 'Calques',
    'nav.brand': 'Kit de marque',
    'nav.text': 'Texte',
    'nav.elements': 'Elements',
    'nav.accessibility': 'Accessibilite',
    'nav.language': 'Langue',
    'a11y.layer_selected': 'Calque selectionne',
    'a11y.layer_moved': 'Calque deplace',
  },
  es: {
    'nav.export': 'Exportar',
    'nav.share': 'Compartir',
    'nav.undo': 'Deshacer',
    'nav.redo': 'Rehacer',
    'nav.ai_studio': 'Estudio IA',
    'nav.templates': 'Plantillas',
    'nav.layers': 'Capas',
    'nav.brand': 'Kit de marca',
    'nav.text': 'Texto',
    'nav.elements': 'Elementos',
    'nav.accessibility': 'Accesibilidad',
    'nav.language': 'Idioma',
    'a11y.layer_selected': 'Capa seleccionada',
    'a11y.layer_moved': 'Capa movida',
  },
  ar: {
    'nav.export': 'تصدير',
    'nav.share': 'مشاركة',
    'nav.undo': 'تراجع',
    'nav.redo': 'إعادة',
    'nav.ai_studio': 'استوديو الذكاء',
    'nav.templates': 'القوالب',
    'nav.layers': 'الطبقات',
    'nav.brand': 'هوية العلامة',
    'nav.text': 'نص',
    'nav.elements': 'عناصر',
    'nav.accessibility': 'سهولة الوصول',
    'nav.language': 'اللغة',
    'a11y.layer_selected': 'تم تحديد الطبقة',
    'a11y.layer_moved': 'تم تحريك الطبقة',
  },
  pt: {
    'nav.export': 'Exportar',
    'nav.share': 'Compartilhar',
    'nav.undo': 'Desfazer',
    'nav.redo': 'Refazer',
    'nav.ai_studio': 'Estudio IA',
    'nav.templates': 'Modelos',
    'nav.layers': 'Camadas',
    'nav.brand': 'Kit de marca',
    'nav.text': 'Texto',
    'nav.elements': 'Elementos',
    'nav.accessibility': 'Acessibilidade',
    'nav.language': 'Idioma',
    'a11y.layer_selected': 'Camada selecionada',
    'a11y.layer_moved': 'Camada movida',
  },
};

export function getStoredLocale(): SupportedLocale {
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(LOCALE_STORAGE_KEY) as SupportedLocale | null;
      if (saved && SUPPORTED_LOCALES.some((l) => l.code === saved)) {
        return saved;
      }
    }
  } catch {
    // Ignore storage errors
  }
  return 'en';
}

export function applyDocumentLocale(locale: SupportedLocale): void {
  const meta = SUPPORTED_LOCALES.find((l) => l.code === locale) || SUPPORTED_LOCALES[0];
  if (typeof document !== 'undefined') {
    document.documentElement.lang = meta.code;
    document.documentElement.dir = meta.dir;
  }
}

export function setLocale(locale: SupportedLocale): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    }
  } catch {
    // Ignore storage errors
  }
  applyDocumentLocale(locale);
  listeners.forEach((cb) => cb(locale));
}

export function t(key: string, locale?: SupportedLocale): string {
  const active = locale || getStoredLocale();
  return DICTIONARY[active]?.[key] || DICTIONARY.en[key] || key;
}

export function useI18n() {
  const [locale, setLocaleState] = useState<SupportedLocale>(() => getStoredLocale());

  useEffect(() => {
    applyDocumentLocale(locale);
    const handler = (next: SupportedLocale) => setLocaleState(next);
    listeners.add(handler);
    return () => {
      listeners.delete(handler);
    };
  }, [locale]);

  return {
    locale,
    dir: (SUPPORTED_LOCALES.find((l) => l.code === locale)?.dir || 'ltr') as 'ltr' | 'rtl',
    setLocale,
    t: (key: string) => t(key, locale),
    locales: SUPPORTED_LOCALES,
  };
}
