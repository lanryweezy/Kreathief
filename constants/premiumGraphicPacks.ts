import { CORE_VECTOR_GRAPHIC_PACKS, type PremiumGraphicAsset, type PremiumGraphicPack } from './coreVectorGraphicPacks';
import { NB3_2026_TREND_PACKS } from './nb3Studio2026Packs';

export { CORE_VECTOR_GRAPHIC_PACKS, type PremiumGraphicAsset, type PremiumGraphicPack };

/**
 * Full combined catalog (Core Vector/Atmosphere packs + 49 NB3 Studio 3D cutout packs).
 * Runtime UI components should import CORE_VECTOR_GRAPHIC_PACKS and lazy-load NB3 packs
 * via services/nb3PackCatalogLoader.ts so the 4,870-line NB3 array stays out of the
 * initial JS bundle. This combined export remains available for integrity tests and scripts.
 */
export const PREMIUM_GRAPHIC_PACKS: PremiumGraphicPack[] = [...CORE_VECTOR_GRAPHIC_PACKS, ...NB3_2026_TREND_PACKS];
