/**
 * Category classification for authentic Kreathief Studio Graphic Packs.
 *
 * IMPORTANT: Never pad NB3 3D cutout packs or curated graphic packs with
 * procedurally stamped SVG icon/logo tiles. Every pack must contain only
 * genuine, bespoke studio artwork or real Nano Banana 3 transparent cutouts.
 */

export type PackCategory =
  | 'nb3-3d'
  | 'vector-people'
  | 'seasonal'
  | 'finance-crypto'
  | 'tech-creator'
  | 'commerce-lifestyle'
  | 'trends-2027';

const PACK_PRIMARY_CATEGORY: Record<string, PackCategory> = {
  // NB3 Anti-Slop Multi-Racial Human 3D & Editorial Cutout Packs (25 domains, 3,000 portrait cutouts)
  'nb3-hum27-creators-reactions': 'tech-creator',
  'nb3-hum27-founders-corporate': 'finance-crypto',
  'nb3-hum27-church-faith-speakers': 'commerce-lifestyle',
  'nb3-hum27-ecommerce-shoppers': 'commerce-lifestyle',
  'nb3-hum27-fashion-streetwear': 'commerce-lifestyle',
  'nb3-hum27-beauty-skincare': 'commerce-lifestyle',
  'nb3-hum27-fitness-athletes': 'commerce-lifestyle',
  'nb3-hum27-music-dj-nightlife': 'commerce-lifestyle',
  'nb3-hum27-food-chefs-hospitality': 'commerce-lifestyle',
  'nb3-hum27-healthcare-medical': 'commerce-lifestyle',
  'nb3-hum27-education-tech-trades': 'tech-creator',
  'nb3-hum27-lifestyle-family-archviz': 'commerce-lifestyle',
  'nb3-hum27-realestate-property': 'finance-crypto',
  'nb3-hum27-gaming-esports-creative': 'tech-creator',
  'nb3-hum27-retail-service-banking': 'commerce-lifestyle',
  'nb3-hum27-weddings-cultural-events': 'commerce-lifestyle',
  'nb3-hum27-kids-teens-campus': 'commerce-lifestyle',
  'nb3-hum27-travel-aviation-tourism': 'commerce-lifestyle',
  'nb3-hum27-automotive-mechanics-logistics': 'commerce-lifestyle',
  'nb3-hum27-legal-civic-public-service': 'finance-crypto',
  'nb3-hum27-arts-makers-craft': 'commerce-lifestyle',
  'nb3-hum27-green-agri-sustainability': 'commerce-lifestyle',
  'nb3-hum27-pets-vet-animalcare': 'commerce-lifestyle',
  'nb3-hum27-festive-holidays-global': 'seasonal',
  'nb3-hum27-inclusive-adaptive-seniors': 'commerce-lifestyle',

  // NB3 Holiday & New Year 2027 3D Cutout Packs (9 packs, 200 real WebPs)
  'nb3-xmas-ornaments-2027': 'seasonal',
  'nb3-xmas-gifts-wrapping-2027': 'seasonal',
  'nb3-winter-wonderland-2027': 'seasonal',
  'nb3-festive-bakery-feast-2027': 'seasonal',
  'nb3-north-pole-magic-2027': 'seasonal',
  'nb3-newyear-2027-gala': 'seasonal',
  'nb3-newyear-2027-party-neon': 'seasonal',
  'nb3-holiday-promo-sale-2027': 'seasonal',
  'nb3-christmas-luxury-2026': 'seasonal',

  // NB3 Finance, Crypto & Property 3D Cutout Packs
  'nb3-crypto-web3-2026': 'finance-crypto',
  'nb3-fintech-banking-2026': 'finance-crypto',
  'nb3-realestate-green-2027': 'finance-crypto',

  // NB3 AI, Creator & Tech 3D Cutout Packs
  'nb3-ai-robotics-2027': 'tech-creator',
  'nb3-creator-gaming-2027': 'tech-creator',

  // NB3 Streetwear, Music, Commerce & Lifestyle 3D Cutout Packs
  'nb3-nigeria-church-gospel-2027': 'commerce-lifestyle',
  'nb3-club-party-dj-2027': 'commerce-lifestyle',
  'nb3-characters-poses-2027': 'commerce-lifestyle',
  'nb3-football-fightnight-2027': 'commerce-lifestyle',
  'nb3-blank-packaging-2027': 'commerce-lifestyle',
  'nb3-hiphop-culture-2027': 'commerce-lifestyle',
  'nb3-basketball-hoops-2027': 'commerce-lifestyle',
  'nb3-gridiron-football-2027': 'commerce-lifestyle',
  'nb3-lagos-eko-culture-2027': 'commerce-lifestyle',
  'nb3-product-podiums-2027': 'commerce-lifestyle',
  'nb3-vintage-labels-merch-2027': 'commerce-lifestyle',
  'nb3-streetwear-prints-2027': 'commerce-lifestyle',
  'nb3-streetwear-archive-2027': 'commerce-lifestyle',
  'nb3-album-art-3d-2027': 'commerce-lifestyle',
  'nb3-y2k-chrome-3d-2027': 'commerce-lifestyle',
  'nb3-ecommerce-drops-2027': 'commerce-lifestyle',
  'nb3-food-cafe-2027': 'commerce-lifestyle',
  'nb3-beauty-wellness-2027': 'commerce-lifestyle',
  'nb3-afrobeats-nightlife-2027': 'commerce-lifestyle',
  'nb3-streetwear-sports-2027': 'commerce-lifestyle',

  // NB3 2026/2027 Aesthetic & Material 3D Cutout Packs
  'nb3-splashes-motion-fx-2027': 'trends-2027',
  'nb3-human-craft-stamps-2027': 'trends-2027',
  'nb3-lowpoly-lofi-2027': 'trends-2027',
  'nb3-collage-phone-ui-2027': 'trends-2027',
  'nb3-whimsical-mascots-2027': 'trends-2027',
  'nb3-retro-aero-zine-2027': 'trends-2027',
  'nb3-liquid-glass-2026': 'trends-2027',
  'nb3-inflated-clay-2026': 'trends-2027',
  'nb3-tactile-collage-2026': 'trends-2027',
  'nb3-bedazzled-editorial-2026': 'trends-2027',

  // Curated Bespoke Vector, Collage & Editorial Packs
  'chu-atmosphere-overlays-2027': 'trends-2027',
  'stage-atmosphere-overlays-2027': 'trends-2027',
  'typography-3d-chrome-gold-2027': 'trends-2027',
  'typography-3d-graffiti-numbers-2027': 'trends-2027',
  'streetwear-graffiti-drop-2027': 'commerce-lifestyle',
  'south-africa-contemporary-2027': 'commerce-lifestyle',
  'kenya-nairobi-contemporary-2027': 'commerce-lifestyle',
  'ghana-accra-contemporary-2027': 'commerce-lifestyle',
  'future-robots-drones-2027': 'tech-creator',
  'future-chips-holo-ui-2027': 'tech-creator',
  'frames-gothic-cybersigil-2027': 'trends-2027',
  'infographics-data-pitch-2027': 'tech-creator',
  'sports-soccer-fightnight-2027': 'commerce-lifestyle',
  'food-hospitality-menu-2027': 'commerce-lifestyle',
  'future-tech-ai-hud-2027': 'tech-creator',
  'african-contemporary-editorial-2027': 'commerce-lifestyle',
  'streetwear-merch-graffiti-2027': 'commerce-lifestyle',
  'stickers-2d-street-2027': 'trends-2027',
  'vectors-handdrawn-editorial-2027': 'trends-2027',
  'christmas-magic': 'seasonal',
  'danfo-lagos': 'commerce-lifestyle',
  'streetwear-stamps': 'commerce-lifestyle',
  'promo-marketing': 'commerce-lifestyle',
  'ui-saas-cards': 'tech-creator',
  'scifi-hud-collage': 'tech-creator',
  'retro-os-doodle': 'tech-creator',
  'collage-kit': 'trends-2027',
  'lofi-xerox-2026': 'trends-2027',
  'neo-deco-2026': 'trends-2027',
  'laser-gradient': 'trends-2027',
  'bauhaus-vector': 'trends-2027',
  'diffusion-aura': 'trends-2027',
  'abstract-op-art': 'trends-2027',
  'acid-bezier': 'trends-2027',
  'pastel-abstract': 'trends-2027',
  'paper-cut-emboss': 'trends-2027',
  'noise-glow-shapes': 'trends-2027',
  'chrome-y2k': 'trends-2027',
  'swiss-editorial': 'trends-2027',
  'neo-tribal': 'trends-2027',
  'starburst-vault': 'trends-2027',
  'marker-doodles': 'trends-2027',
};

export function getPackCategory(packId: string): PackCategory {
  if (PACK_PRIMARY_CATEGORY[packId]) {
    return PACK_PRIMARY_CATEGORY[packId];
  }
  if (packId.startsWith('vec27-')) {
    return 'vector-people';
  }
  return packId.startsWith('nb3-') ? 'nb3-3d' : 'trends-2027';
}

export function packMatchesCategory(packId: string, category: 'all' | PackCategory): boolean {
  if (category === 'all') {
    return true;
  }
  if (category === 'nb3-3d') {
    return packId.startsWith('nb3-');
  }
  if (category === 'vector-people' && packId.startsWith('nb3-hum27-')) {
    return true;
  }
  if (category === 'seasonal' && (packId.startsWith('holvec-') || packId.startsWith('nb3-hol27-'))) {
    return true;
  }
  return getPackCategory(packId) === category;
}
