import type { PremiumGraphicPack } from '../constants/premiumGraphicPacks';
import { log } from '../utils/log';

export interface HolidayVectorVaultPayload {
  version: number;
  totalItems: number;
  styles: Array<{ id: string; name: string }>;
  packs: PremiumGraphicPack[];
}

const VAULT_URL = '/data/holiday-2027-vector-library.json';

let cachedPacks: PremiumGraphicPack[] | null = null;
let inFlightPromise: Promise<PremiumGraphicPack[]> | null = null;

export function getCachedHolidayVectorPacks(): PremiumGraphicPack[] | null {
  return cachedPacks;
}

/**
 * Lazy-loads the 800-asset Holiday 2027 editable SVG vector vault from
 * `/data/holiday-2027-vector-library.json` so zero SVG metadata bloats the main JS bundle.
 */
export async function loadHolidayVectorPacks(): Promise<PremiumGraphicPack[]> {
  if (cachedPacks) {
    return cachedPacks;
  }
  if (inFlightPromise) {
    return inFlightPromise;
  }

  inFlightPromise = (async () => {
    try {
      if (typeof window !== 'undefined' && typeof fetch === 'function') {
        const res = await fetch(VAULT_URL, { cache: 'force-cache' });
        if (res.ok) {
          const json = (await res.json()) as HolidayVectorVaultPayload;
          if (Array.isArray(json?.packs) && json.packs.length > 0) {
            cachedPacks = json.packs;
            return cachedPacks;
          }
        }
      }
    } catch (err) {
      log.warn('[holidayVectorVaultLoader] Failed to load holiday vector vault', err);
    } finally {
      inFlightPromise = null;
    }
    return [];
  })();

  return inFlightPromise;
}
