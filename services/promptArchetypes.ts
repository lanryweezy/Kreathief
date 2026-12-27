/**
 * Extension point for AI generation prompt archetypes.
 *
 * Evidence of extension pressure: The `PROMPT_ARCHETYPES` array in `MagicPanel.tsx`
 * and the `switch (archetype)` blocks in `geminiService.ts` required touching core
 * UI and API service files whenever adding a new prompt style.
 *
 * Contract: Implementors must provide the UI metadata (`label`, `icon`), the
 * semantic `guidance` for the cloud LLM prompt enhancer, and the fallback
 * `localSuffix` used when cloud enhancement fails.
 */
export interface PromptArchetypeStrategy {
  id: string;
  label: string;
  icon: string;
  guidance: string;
  localSuffix: string;
}

export const promptArchetypeStrategies = new Map<string, PromptArchetypeStrategy>();

export const registerPromptArchetypeStrategy = (strategy: PromptArchetypeStrategy) => {
  promptArchetypeStrategies.set(strategy.id, strategy);
};

// Pre-register core strategies
registerPromptArchetypeStrategy({
  id: 'cinematic',
  label: 'Cinematic',
  icon: 'Camera',
  guidance:
    'Emphasize authentic editorial photography: 50mm or 85mm prime lens optics, natural directional key and rim light, subtle 35mm film grain, realistic skin and surface texture, deliberate negative space, zero text or watermarks, zero plastic CGI sheen.',
  localSuffix:
    ', editorial 35mm photography, natural directional lighting, shallow depth of field, f/2.0 lens optics, subtle film grain, authentic surface texture, clean negative space, no text, no watermark',
});

registerPromptArchetypeStrategy({
  id: 'artistic',
  label: 'Concept Art',
  icon: 'Brush',
  guidance:
    'Emphasize tactile editorial illustration: intentional brushwork or risograph paper texture, disciplined 60-30-10 color harmony, strong silhouette contrast, clean uncluttered composition, zero text or watermarks.',
  localSuffix:
    ', editorial illustration, tactile paper grain, disciplined color harmony, expressive silhouette, clean composition, no text, no watermark',
});

registerPromptArchetypeStrategy({
  id: 'product',
  label: 'Product Shot',
  icon: 'Box',
  guidance:
    'Emphasize commercial studio product photography: softbox key light, crisp specular rim highlights, realistic material reflections, clean seamless studio sweep backdrop, generous breathing room, zero gibberish labels or watermarks.',
  localSuffix:
    ', studio product photography, softbox key light, crisp rim reflections, matte seamless studio backdrop, realistic material texture, clean negative space, no text, no watermark',
});

registerPromptArchetypeStrategy({
  id: 'render_3d',
  label: '3D Studio',
  icon: 'Sparkles',
  guidance:
    'Emphasize tactile industrial 3D studio rendering: physically accurate matte, glass, or brushed-metal shaders, studio softbox reflections, subtle contact shadow, clean silhouette, zero plastic sheen or text.',
  localSuffix:
    ', tactile 3D studio render, physically accurate materials, softbox rim lighting, subtle ambient occlusion, clean composition, no text, no watermark',
});

registerPromptArchetypeStrategy({
  id: 'vector_graphic',
  label: 'Vector Graphic',
  icon: 'Edit',
  guidance:
    'Emphasize Swiss graphic design precision: clean geometric vector paths, restrained flat color palette, bold silhouette readability at small sizes, zero visual clutter or baked text.',
  localSuffix:
    ', clean geometric vector illustration, Swiss graphic precision, restrained flat color palette, sharp silhouette, no text, no watermark',
});

export const DEFAULT_ARCHETYPE_GUIDANCE =
  'Specify natural directional lighting, authentic medium/camera lens, tactile surface texture, deliberate negative space for typography, and strictly zero text or watermarks.';
export const DEFAULT_ARCHETYPE_LOCAL_SUFFIX =
  ', authentic studio lighting, natural tactile texture, balanced editorial composition, clean negative space, no text, no watermark';
