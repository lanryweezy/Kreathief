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

// 2027 Anti-Slop Human Craft Prompt Archetypes (7 Core 2027 Visual Movements)
registerPromptArchetypeStrategy({
  id: 'analog_craft_2027',
  label: 'Analog Craft',
  icon: 'Scissors',
  guidance:
    'Emphasize 2027 handmade analog physical craft: tactile cotton paper fibers, torn deckle edges, subtle painter masking tape, wax seal or flat-lay studio light, organic human warmth, zero glossy CGI sheen, zero baked text or watermarks.',
  localSuffix:
    ', handmade analog flat-lay studio photography, tactile cotton paper texture, torn deckle edges, warm natural daylight, authentic craft material, zero plastic CGI sheen, no text, no watermark',
});

registerPromptArchetypeStrategy({
  id: 'friendly_mascot_2027',
  label: 'Brand Mascot',
  icon: 'Smile',
  guidance:
    'Emphasize 2027 friendly brand mascot design: collectible matte-vinyl designer toy or warm risograph character silhouette, expressive charming face, bold readable shape at small sizes, clean studio bounce light, zero baked text.',
  localSuffix:
    ', charming designer matte-vinyl 3D character mascot, expressive friendly silhouette, tactile soft matte clay finish, studio bounce light, clean isolated composition, no text, no watermark',
});

registerPromptArchetypeStrategy({
  id: 'process_blueprint_2027',
  label: 'Process Grid',
  icon: 'Grid',
  guidance:
    'Emphasize 2027 process-driven studio design: architectural engineering graph paper, drafting table overhead light, clean technical composition with generous open space for hand-drawn marker callouts, zero gibberish text.',
  localSuffix:
    ', architectural drafting studio flat-lay, subtle cream graph paper ground, crisp natural overhead light, structured process-driven editorial composition, clean negative space, no text, no watermark',
});

registerPromptArchetypeStrategy({
  id: 'real_texture_2027',
  label: 'Real Textures',
  icon: 'Layers',
  guidance:
    'Emphasize 2027 tactile physical surfaces: authentic 35mm Kodak film grain, recycled newsprint paper tooth, creased kraft cardstock, woven linen or matte cloth texture, rich natural tonal contrast, zero synthetic plastic glow.',
  localSuffix:
    ', tactile 35mm analog photography, coarse film grain, authentic physical paper and woven fabric texture, natural studio shadows, rich print contrast, no text, no watermark',
});

registerPromptArchetypeStrategy({
  id: 'surreal_editorial_2027',
  label: 'Surrealism',
  icon: 'Compass',
  guidance:
    'Emphasize 2027 editorial surrealism: bold unexpected scale juxtaposition, dreamlike sculptural objects floating in clean architectural negative space, crisp gallery lighting, museum poster atmosphere, zero clutter or text.',
  localSuffix:
    ', editorial surrealism photography, dreamlike unexpected scale juxtaposition, sculptural floating hero subject in crisp minimalist gallery light, generous negative space, no text, no watermark',
});

registerPromptArchetypeStrategy({
  id: 'custom_type_zine_2027',
  label: 'Zine Collage',
  icon: 'Type',
  guidance:
    'Emphasize 2027 indie zine and scissor-cut editorial collage framing: bold high-contrast cutout silhouettes, layered paper depth, unapologetic print-shop attitude, clean focal negative space for live custom typography, zero baked letters.',
  localSuffix:
    ', indie print zine editorial collage photography, crisp scissor-cut silhouette depth, high-contrast paper print aesthetic, bold focal breathing room for typography, no text, no watermark',
});

registerPromptArchetypeStrategy({
  id: 'anti_slop_riso_2027',
  label: 'Anti-Slop Riso',
  icon: 'Zap',
  guidance:
    'Emphasize 2027 Japanese Risograph and Xerox anti-slop print aesthetics: 2-to-3 spot soy-ink palette (cobalt, fluorescent pink, vermilion, or kelly green), grainy halftone dot texture, slight organic ink misregistration, raw human energy, zero text.',
  localSuffix:
    ', authentic Japanese risograph spot-ink print illustration, grainy halftone dot texture, subtle organic ink misregistration, warm uncoated paper tooth, raw anti-slop editorial charm, no text, no watermark',
});

export const DEFAULT_ARCHETYPE_GUIDANCE =
  'Specify natural directional lighting, authentic medium/camera lens, tactile surface texture, deliberate negative space for typography, and strictly zero text or watermarks.';
export const DEFAULT_ARCHETYPE_LOCAL_SUFFIX =
  ', authentic studio lighting, natural tactile texture, balanced editorial composition, clean negative space, no text, no watermark';
