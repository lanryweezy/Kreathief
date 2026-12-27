/**
 * Custom Font Upload Engine (.ttf / .otf / .woff / .woff2) (Pillar 5, Item 40)
 *
 * Lets brand designers and agencies upload proprietary client fonts directly into
 * Kreathief Studio, loads them immediately via the browser FontFace API, and persists
 * them cleanly across sessions in localStorage.
 */

export interface UploadedCustomFont {
  id: string;
  family: string;
  fileName: string;
  format: 'ttf' | 'otf' | 'woff' | 'woff2';
  dataUrl: string;
  uploadedAt: string;
}

const CUSTOM_FONTS_STORAGE_KEY = 'kreathief_custom_uploaded_fonts_v1';
const ALLOWED_EXT_RE = /\.(ttf|otf|woff2?)$/i;

export function parseFontFamilyFromFileName(fileName: string): string {
  const stem = fileName.replace(/\.[^.]+$/, '');
  const clean = stem
    .replace(/[-_]+/g, ' ')
    .replace(/\b(regular|bold|medium|light|italic|variable|vf)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  return clean || 'Custom Brand Font';
}

export function isSupportedFontFileName(fileName: string): boolean {
  return ALLOWED_EXT_RE.test(fileName || '');
}

export function loadPersistedCustomFonts(): UploadedCustomFont[] {
  if (typeof window === 'undefined' || !window.localStorage) {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(CUSTOM_FONTS_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as UploadedCustomFont[]) : [];
  } catch {
    return [];
  }
}

export async function registerCustomFontInDocument(font: UploadedCustomFont): Promise<boolean> {
  if (typeof window === 'undefined' || typeof FontFace === 'undefined' || !document.fonts) {
    return false;
  }
  try {
    const face = new FontFace(font.family, `url(${font.dataUrl})`);
    const loaded = await face.load();
    document.fonts.add(loaded);
    return true;
  } catch {
    return false;
  }
}

export async function hydratePersistedCustomFonts(): Promise<UploadedCustomFont[]> {
  const list = loadPersistedCustomFonts();
  await Promise.all(list.map((f) => registerCustomFontInDocument(f)));
  return list;
}

export async function uploadCustomFontFile(file: File): Promise<{
  font: UploadedCustomFont;
  allFonts: UploadedCustomFont[];
}> {
  if (!isSupportedFontFileName(file.name)) {
    throw new Error('Unsupported font format. Please upload a .ttf, .otf, .woff, or .woff2 file.');
  }
  const extMatch = file.name.match(ALLOWED_EXT_RE);
  const format = (extMatch?.[1]?.toLowerCase() || 'woff2') as UploadedCustomFont['format'];
  const family = parseFontFamilyFromFileName(file.name);

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read font file.'));
    reader.readAsDataURL(file);
  });

  const entry: UploadedCustomFont = {
    id: `cfont_${Date.now().toString(36)}`,
    family,
    fileName: file.name,
    format,
    dataUrl,
    uploadedAt: new Date().toISOString(),
  };

  await registerCustomFontInDocument(entry);

  const existing = loadPersistedCustomFonts().filter((f) => f.family.toLowerCase() !== family.toLowerCase());
  const allFonts = [entry, ...existing].slice(0, 12);
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(CUSTOM_FONTS_STORAGE_KEY, JSON.stringify(allFonts));
    } catch {
      // Ignore quota errors if font binary is very large
    }
  }
  return { font: entry, allFonts };
}

export function deleteCustomFont(id: string): UploadedCustomFont[] {
  const updated = loadPersistedCustomFonts().filter((f) => f.id !== id);
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(CUSTOM_FONTS_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage failures
    }
  }
  return updated;
}
