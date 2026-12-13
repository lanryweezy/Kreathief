import { describe, it, expect } from 'vitest';
import {
  enhanceCreativeBrief,
  filterSlashCommands,
  parseRichAgentSegments,
  STUDIO_SLASH_COMMANDS,
} from '../utils/promptEnhancer';

describe('AI Composer Prompt Enhancer, Slash Commands & Rich Message Parser', () => {
  it('filters studio slash commands accurately and closes after whitespace', () => {
    expect(filterSlashCommands('/').length).toBe(STUDIO_SLASH_COMMANDS.length);
    expect(filterSlashCommands('/3d').some((c) => c.command === '/3d')).toBe(true);
    expect(filterSlashCommands('/con').some((c) => c.command === '/contrast')).toBe(true);
    expect(filterSlashCommands('/3d gift box')).toEqual([]);
    expect(filterSlashCommands('normal prompt')).toEqual([]);
  });

  it('enhances short briefs with domain art direction while staying idempotent', () => {
    const first = enhanceCreativeBrief('Christmas flyer for my bakery', 'Editorial Luxury');
    expect(first).toContain('Christmas flyer for my bakery');
    expect(first).toContain('Editorial Luxury');
    expect(first.length).toBeGreaterThan(90);

    // Calling Enhance a second time must not keep appending boilerplate
    const second = enhanceCreativeBrief(first, 'Editorial Luxury');
    expect(second).toBe(first);
  });

  it('parses bold, inline code, and hex color swatch tokens safely without HTML', () => {
    const segs = parseRichAgentSegments(
      'Updated **Headline** to `#F59E0B` and accent #10B981 with `Playfair Display`.'
    );
    expect(segs.some((s) => s.kind === 'bold' && s.value === 'Headline')).toBe(true);
    expect(segs.some((s) => s.kind === 'hex' && s.value === '#F59E0B')).toBe(true);
    expect(segs.some((s) => s.kind === 'hex' && s.value === '#10B981')).toBe(true);
    expect(segs.some((s) => s.kind === 'code' && s.value === 'Playfair Display')).toBe(true);
  });
});
