import { CanvasSize, Artboard, Project } from '../types';
import { FLAGSHIP_STUDIO_TEMPLATES } from './flagshipTemplates';
import { CURATED_PROMPT_TEMPLATES } from './curatedPromptTemplates';
import { CURATED_PROMPT_TEMPLATES_BATCH_2 } from './curatedPromptTemplatesBatch2';
import { CHRISTMAS_TEMPLATES } from './christmasTemplates';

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
  category: 'Social' | 'Video' | 'Business' | 'Personal' | 'African Market' | 'Christmas';
  description: string;
  size: CanvasSize;
  state: TemplateState;
}

/**
 * Curated Starter Templates (45 total):
 * - 10 seasonal Christmas & Holiday templates (6 corporate customer greetings,
 *   plus retail sale, carol service, gala story, and gift voucher)
 * - Top 5 flagship studio templates (AURA Magazine, Brand Identity & Style Sheet,
 *   Y2K Chrome Drop, 3-Slide Product Carousel, Viral YouTube Thumbnail)
 * - 30 high-craft templates engineered from the curated prompt library.
 */
export const STARTER_TEMPLATES: StarterTemplate[] = [
  ...CHRISTMAS_TEMPLATES,
  ...FLAGSHIP_STUDIO_TEMPLATES,
  ...CURATED_PROMPT_TEMPLATES,
  ...CURATED_PROMPT_TEMPLATES_BATCH_2,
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
