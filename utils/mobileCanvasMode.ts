/**
 * Mobile & Low-Memory Android Canvas Mode Profile (Item 26)
 * Auto-detects budget/mid-range Android devices (<= 4 GB RAM or Save-Data / 3G)
 * and lets creators toggle Lite Canvas Mode on/off to eliminate memory crashes
 * while keeping crisp WYSIWYG export quality intact.
 */

export interface MobileCanvasProfile {
  isLowMemory: boolean;
  autoDetected: boolean;
  maxCanvasDpr: number;
  disableHeavyBackdropBlur: boolean;
  preferCompressedThumbnails: boolean;
}

const LOW_MEMORY_STORAGE_KEY = 'kreathief_low_memory_canvas_v1';

export function detectLowMemoryDevice(): boolean {
  if (typeof navigator === 'undefined') {
    return false;
  }
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean; effectiveType?: string };
  };
  if (typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 4) {
    return true;
  }
  if (typeof nav.hardwareConcurrency === 'number' && nav.hardwareConcurrency <= 4 && /Android/i.test(nav.userAgent)) {
    return true;
  }
  if (nav.connection?.saveData || nav.connection?.effectiveType === '2g' || nav.connection?.effectiveType === '3g') {
    return true;
  }
  return false;
}

export function getSavedLowMemoryPreference(): boolean | null {
  if (typeof window === 'undefined' || !window.localStorage) {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(LOW_MEMORY_STORAGE_KEY);
    if (raw === 'true') {
      return true;
    }
    if (raw === 'false') {
      return false;
    }
    return null;
  } catch {
    return null;
  }
}

export function setLowMemoryCanvasPreference(enabled: boolean): MobileCanvasProfile {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(LOW_MEMORY_STORAGE_KEY, String(enabled));
    } catch {
      // Ignore quota errors
    }
  }
  const profile = getMobileCanvasProfile();
  applyLowMemoryDocumentFlag(profile.isLowMemory);
  return profile;
}

export function applyLowMemoryDocumentFlag(enabled: boolean): void {
  if (typeof document === 'undefined') {
    return;
  }
  if (enabled) {
    document.documentElement.setAttribute('data-low-memory-canvas', 'true');
  } else {
    document.documentElement.removeAttribute('data-low-memory-canvas');
  }
}

export function getMobileCanvasProfile(): MobileCanvasProfile {
  const saved = getSavedLowMemoryPreference();
  const autoDetected = detectLowMemoryDevice();
  const isLowMemory = saved !== null ? saved : autoDetected;
  return {
    isLowMemory,
    autoDetected,
    maxCanvasDpr: isLowMemory ? 1.25 : 2,
    disableHeavyBackdropBlur: isLowMemory,
    preferCompressedThumbnails: isLowMemory,
  };
}
