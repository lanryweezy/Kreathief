import { describe, it, expect } from 'vitest';
import {
  MASTER_DESIGN_SKILLS,
  applyMasterSkillToArtboard,
  auditCanvasWithMasterSkill,
  formatMasterSkillDirective,
  matchMasterDesignSkill,
} from '../services/masterDesignSkills';
import { STUDIO_SLASH_COMMANDS, filterSlashCommands } from '../utils/promptEnhancer';
import { selectOpenRouterToolsForIntent } from '../services/studioToolRegistry';
import type { Artboard } from '../types';

describe('Master Art Director & Concept Art Skills Engine', () => {
  it('registers all 16 Master Design Skills with valid constraints and palettes', () => {
    expect(MASTER_DESIGN_SKILLS.length).toBe(16);
    for (const skill of MASTER_DESIGN_SKILLS) {
      expect(skill.specifications.length).toBeGreaterThanOrEqual(4);
      expect(skill.antiPatterns.length).toBeGreaterThanOrEqual(3);
      expect(skill.constraints.palette.background).toMatch(/^#[0-9A-F]{6}$/i);
      expect(skill.constraints.palette.primaryText).toMatch(/^#[0-9A-F]{6}$/i);
      expect(skill.constraints.palette.accent).toMatch(/^#[0-9A-F]{6}$/i);
    }
  });

  it('matches both natural-language master prompts and slash commands', () => {
    expect(matchMasterDesignSkill('Design a Saul Bass cut-paper poster')?.id).toBe('saul-bass');
    expect(matchMasterDesignSkill('Make a Chip Kidd conceptual cover')?.id).toBe('chip-kidd');
    expect(matchMasterDesignSkill('/director walsh vibrant drop')?.id).toBe('jessica-walsh');
    expect(matchMasterDesignSkill('/critique vignelli')?.id).toBe('massimo-vignelli');
    expect(matchMasterDesignSkill('/book-cover thriller novel')?.id).toBe('book-cover-pro');
    expect(matchMasterDesignSkill('/pop-art burger ad')?.id).toBe('pop-art-graphic');
    expect(matchMasterDesignSkill('/storyboard opening sequence')?.id).toBe('minimal-storyboard');
    expect(matchMasterDesignSkill('Geometric planes in Sachin Teng style')?.id).toBe('sachin-teng');

    const directive = formatMasterSkillDirective(matchMasterDesignSkill('Saul Bass')!);
    expect(directive).toContain('ACTIVE MASTER ART DIRECTOR SKILL: Saul Bass');
    expect(directive).toContain('apply_master_art_direction');
  });

  it('detects six-typeface bloat, size-only hierarchy, thumbnail illegibility, and book-cover title zone', () => {
    const messyCover: Artboard = {
      id: 'ab-1',
      name: 'Messy Cover',
      x: 0,
      y: 0,
      width: 1200,
      height: 1800,
      backgroundColor: '#FFFFFF',
      layers: [
        {
          id: 't1',
          type: 'text',
          name: 'Title',
          text: 'THE SILENT VAULT',
          x: 100,
          y: 1100, // too low for book-cover upper third
          width: 800,
          height: 80,
          rotation: 0,
          opacity: 1,
          locked: false,
          visible: true,
          fontFamily: 'Inter',
          fontSize: 42, // ~3.5px at 150px thumbnail -> fails thumbnail test
          fontWeight: '400',
          color: '#222222',
          textAlign: 'left',
          letterSpacing: 0,
          lineHeight: 1.2,
        } as any,
        {
          id: 't2',
          type: 'text',
          name: 'Sub',
          text: 'A novel of suspense',
          x: 100,
          y: 1220,
          width: 600,
          height: 50,
          rotation: 0,
          opacity: 1,
          locked: false,
          visible: true,
          fontFamily: 'Playfair Display',
          fontSize: 28,
          fontWeight: '400',
          color: '#222222',
          textAlign: 'left',
          letterSpacing: 0,
          lineHeight: 1.2,
        } as any,
        {
          id: 't3',
          type: 'text',
          name: 'Author',
          text: 'BY A. WRITER',
          x: 100,
          y: 1320,
          width: 400,
          height: 40,
          rotation: 0,
          opacity: 1,
          locked: false,
          visible: true,
          fontFamily: 'Roboto Mono',
          fontSize: 24,
          fontWeight: '400',
          color: '#222222',
          textAlign: 'left',
          letterSpacing: 0,
          lineHeight: 1.2,
        } as any,
      ],
    };

    const coverAudit = auditCanvasWithMasterSkill(messyCover, 'book-cover-pro');
    const codes = coverAudit.findings.map((f) => f.code);
    expect(codes).toContain('SIX_TYPEFACE_BLOAT');
    expect(codes).toContain('THUMBNAIL_LEGIBILITY');
    expect(codes).toContain('TITLE_SAFE_ZONE');
    expect(coverAudit.score).toBeLessThan(70);

    // David Carson explicitly permits expressive multi-font layering
    const carsonAudit = auditCanvasWithMasterSkill(messyCover, 'david-carson');
    expect(carsonAudit.findings.map((f) => f.code)).not.toContain('SIX_TYPEFACE_BLOAT');
  });

  it('transforms live layers atomically via applyMasterSkillToArtboard and skips locked layers', () => {
    const board: Artboard = {
      id: 'ab-2',
      name: 'Poster',
      x: 0,
      y: 0,
      width: 1080,
      height: 1620,
      backgroundColor: '#FFFFFF',
      layers: [
        {
          id: 'h1',
          type: 'text',
          name: 'Headline',
          text: 'MIDNIGHT ECHO',
          x: 80,
          y: 900,
          width: 900,
          height: 140,
          rotation: 0,
          opacity: 1,
          locked: false,
          visible: true,
          fontFamily: 'Arial',
          fontSize: 54,
          fontWeight: '400',
          color: '#000000',
          textAlign: 'left',
          letterSpacing: 0,
          lineHeight: 1.2,
        } as any,
        {
          id: 'shape-1',
          type: 'rectangle',
          name: 'Accent Badge',
          x: 80,
          y: 1200,
          width: 240,
          height: 80,
          rotation: 0,
          opacity: 1,
          locked: false,
          visible: true,
          color: '#999999',
        } as any,
        {
          id: 'locked-1',
          type: 'text',
          name: 'Locked Logo',
          text: 'LOCKED',
          x: 80,
          y: 1480,
          width: 200,
          height: 40,
          rotation: 0,
          opacity: 1,
          locked: true,
          visible: true,
          fontFamily: 'Georgia',
          fontSize: 20,
          fontWeight: '700',
          color: '#123456',
          textAlign: 'left',
          letterSpacing: 0,
          lineHeight: 1.2,
        } as any,
      ],
    };

    const popResult = applyMasterSkillToArtboard(board, 'pop-art-graphic');
    expect(popResult.backgroundColor).toBe('#FFE600');
    const popHeadline = popResult.layers.find((l) => l.id === 'h1') as any;
    const popShape = popResult.layers.find((l) => l.id === 'shape-1') as any;
    const lockedLayer = popResult.layers.find((l) => l.id === 'locked-1') as any;
    expect(popHeadline.fontFamily).toBe('Anton');
    expect(popShape.stroke).toEqual({ color: '#0A0A0A', width: 5 });
    expect(lockedLayer.fontFamily).toBe('Georgia');

    const bookResult = applyMasterSkillToArtboard(board, 'book-cover-pro');
    const bookHeadline = bookResult.layers.find((l) => l.id === 'h1') as any;
    expect(bookHeadline.y).toBeLessThan(300);
    expect(bookHeadline.fontFamily).toBe('Cinzel');
  });

  it('routes master critique & art direction tools and keeps slash menu free of NB3 branding', () => {
    const tools = selectOpenRouterToolsForIntent(
      'Critique this poster like Massimo Vignelli and apply Saul Bass style'
    );
    const toolNames = tools.map((t) => t.function.name);
    expect(toolNames).toContain('audit_master_design_critique');
    expect(toolNames).toContain('apply_master_art_direction');

    expect(filterSlashCommands('/dir').some((c) => c.command === '/director')).toBe(true);
    expect(filterSlashCommands('/crit').some((c) => c.command === '/critique')).toBe(true);
    expect(filterSlashCommands('/book').some((c) => c.command === '/book-cover')).toBe(true);
    for (const cmd of STUDIO_SLASH_COMMANDS) {
      expect(`${cmd.label} ${cmd.description} ${cmd.badge}`).not.toMatch(/\bNB3\b|Nano Banana 3/i);
    }
  });
});
