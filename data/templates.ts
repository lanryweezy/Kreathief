import { CanvasSize, Artboard, Project } from '../types';
import { SPOTLIGHT_2027_TEMPLATES } from './spotlight2027Templates';
import { NEW_YEAR_2027_TEMPLATES } from './newYear2027Templates';
import { NEW_YEAR_2027_COLLECTION_TEMPLATES } from './newYear2027CollectionTemplates';
import { ANTI_SLOP_2027_TEMPLATES } from './antiSlop2027Templates';
import { ALBUM_ART_TEMPLATES_2027 } from './albumArtTemplates2027';
import { MASTERPIECE_TEMPLATES } from './masterpieceTemplates';
import { FLAGSHIP_STUDIO_TEMPLATES } from './flagshipTemplates';
import { CHRISTMAS_TEMPLATES } from './christmasTemplates';
import { CHURCH_TEMPLATES } from './churchTemplates';
import { HIGH_DEMAND_TEMPLATES } from './highDemandTemplates';
import { FLAGSHIP_VERTICAL_EXPANSION_TEMPLATES } from './flagshipVerticalExpansionTemplates';

export interface TemplateState {
  artboards?: (Artboard | any)[];
  layers?: any[];
  activeArtboardId?: string;
  canvasBackgroundColor?: string;
  canvasFilters?: {
    brightness: number;
    contrast: number;
    saturation: number;
    grayscale: number;
    blur: number;
    sepia: number;
    hueRotate: number;
    vignette: number;
    opacity: number;
  };
  [key: string]: unknown;
}

export interface StarterTemplate {
  id: string;
  name: string;
  category:
    | 'Studio Masterpieces'
    | 'New Year 2027'
    | 'Anti-Slop 2027'
    | 'Album Art & Music'
    | 'Social'
    | 'Video'
    | 'Business'
    | 'Personal'
    | 'African Market'
    | 'Church & Gospel'
    | 'Club & Nightlife'
    | 'Food & QSR'
    | 'Streetwear'
    | 'Real Estate'
    | 'Fintech & Crypto'
    | 'Christmas';
  description: string;
  size: CanvasSize;
  state: TemplateState;
}

/**
 * Curated Agency-Grade Starter Templates:
 * - Every template pairs bespoke studio photography or photorealistic 3D WebP renders
 *   with clean typographic hierarchy, verified zero text overlaps, and zero clipart placeholders.
 */
export const STARTER_TEMPLATES: StarterTemplate[] = [
  ...NEW_YEAR_2027_COLLECTION_TEMPLATES,
  ...NEW_YEAR_2027_TEMPLATES,
  ...SPOTLIGHT_2027_TEMPLATES,
  ...ANTI_SLOP_2027_TEMPLATES,
  ...ALBUM_ART_TEMPLATES_2027,
  ...MASTERPIECE_TEMPLATES,
  ...FLAGSHIP_STUDIO_TEMPLATES,
  ...CHURCH_TEMPLATES,
  ...HIGH_DEMAND_TEMPLATES,
  ...FLAGSHIP_VERTICAL_EXPANSION_TEMPLATES,
  ...CHRISTMAS_TEMPLATES,
];

export const createProjectFromTemplate = (template: StarterTemplate): Project => {
  const timestamp = Date.now();
  const templateArtboards = template.state.artboards;
  const hasMultipleArtboards = Array.isArray(templateArtboards) && templateArtboards.length > 1;
  const rawLayers = templateArtboards?.[0]?.layers || (template.state as any).layers || [];
  const canvasWidth = template.size.width;
  const canvasHeight = template.size.height;
  const defaultBg = template.state.canvasBackgroundColor || templateArtboards?.[0]?.backgroundColor || '#0f172a';

  return {
    id: `tmpl_${template.id}_${timestamp}`,
    name: template.name,
    updatedAt: timestamp,
    state: {
      ...template.state,
      canvasSize: template.size,
      canvasBackgroundColor: defaultBg,
      activeArtboardId: hasMultipleArtboards ? templateArtboards[0].id : 'default-artboard',
      artboards: hasMultipleArtboards
        ? templateArtboards
        : [
            {
              id: 'default-artboard',
              name: 'Artboard 1',
              x: 0,
              y: 0,
              width: canvasWidth,
              height: canvasHeight,
              backgroundColor: defaultBg,
              layers: rawLayers,
            },
          ],
    } as unknown as Project['state'],
  };
};
