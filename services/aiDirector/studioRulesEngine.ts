/**
 * Studio Rules Engine — Kreathief's AGENTS.md (Roadmap Phase 2, Item 6 / G5)
 *
 * Per-workspace and per-project design rules (brand voice, Pidgin toggle, mandatory
 * elements, forbidden words & colors, preferred fonts, default canvas size, and freeform
 * custom rules). Injected into every agent turn + specialist subagent and enforced
 * deterministically by the Design-Lint hook.
 */

import type { Artboard, TextLayer } from '../../types';
import type { DesignLintViolation } from './agentDesignLint';

export type StudioBrandVoice =
  | 'balanced'
  | 'nigerian-church'
  | 'lagos-club'
  | 'luxury-editorial'
  | 'streetwear-hype'
  | 'food-hospitality'
  | 'corporate-fintech'
  | 'custom';

export interface StudioRules {
  enabled: boolean;
  brandVoice: StudioBrandVoice;
  allowPidgin: boolean;
  voiceNotes: string;
  mandatoryElements: string[];
  forbiddenWords: string[];
  forbiddenColors: string[];
  preferredFonts: string[];
  defaultSize?: {
    width: number;
    height: number;
    label?: string;
  };
  customMarkdown: string;
}

export const WORKSPACE_STUDIO_RULES_KEY = 'kreathief_workspace_studio_rules_v1';

export const DEFAULT_STUDIO_RULES: StudioRules = {
  enabled: true,
  brandVoice: 'balanced',
  allowPidgin: false,
  voiceNotes: '',
  mandatoryElements: [],
  forbiddenWords: [],
  forbiddenColors: [],
  preferredFonts: [],
  customMarkdown: '',
};

export const STUDIO_RULES_PRESETS: Record<string, { label: string; description: string; rules: Partial<StudioRules> }> =
  {
    'nigerian-church': {
      label: 'Nigerian Church Media',
      description: 'Anointed, authoritative church flyer rules with gold/navy hierarchy and mandatory service info.',
      rules: {
        enabled: true,
        brandVoice: 'nigerian-church',
        allowPidgin: false,
        voiceNotes:
          'Bold, reverent, Spirit-filled headline cadence. Clear Minister/Host hierarchy and readable venue/date footer.',
        mandatoryElements: ['date', 'venue', 'time'],
        forbiddenWords: ['party', 'alcohol', 'club'],
        forbiddenColors: [],
        preferredFonts: ['Montserrat', 'Playfair Display', 'Cinzel', 'Bebas Neue'],
        defaultSize: { width: 1080, height: 1350, label: 'Church Flyer 4:5' },
        customMarkdown:
          '- Keep pastor portrait clear of headline text.\n- Always display Date, Time, and Venue in high-contrast footer band.',
      },
    },
    'lagos-club': {
      label: 'Lagos Club & Detty December',
      description: 'High-energy Lagos nightlife voice with optional Pidgin hype, VIP table CTA, and neon contrast.',
      rules: {
        enabled: true,
        brandVoice: 'lagos-club',
        allowPidgin: true,
        voiceNotes:
          'Energetic Lagos nightlife tone. Crisp DJ lineup, date, dress code, and VIP table reservation line.',
        mandatoryElements: ['date', 'venue'],
        forbiddenWords: ['boring', 'corporate'],
        forbiddenColors: [],
        preferredFonts: ['Syne', 'Bebas Neue', 'Space Grotesk', 'Montserrat'],
        defaultSize: { width: 1080, height: 1350, label: 'Club Poster 4:5' },
        customMarkdown:
          '- Keep dark club backdrop (#07070D - #140826) so neon accents pop.\n- Never clutter the DJ face.',
      },
    },
    'clean-brand': {
      label: 'Clean Corporate / Fintech',
      description: 'Minimalist, high-trust brand layout with strict contrast and restrained typography.',
      rules: {
        enabled: true,
        brandVoice: 'corporate-fintech',
        allowPidgin: false,
        voiceNotes: 'Direct, trustworthy, benefit-first copy. Zero hype exclamation spam.',
        mandatoryElements: [],
        forbiddenWords: ['guaranteed returns', '100% free'],
        forbiddenColors: ['#FF00FF', '#00FF00'],
        preferredFonts: ['Inter', 'Plus Jakarta Sans', 'Space Grotesk'],
        defaultSize: { width: 1080, height: 1080, label: 'Social Square 1:1' },
        customMarkdown: '- Maintain generous whitespace (>= 30% breathing room).\n- Max 2 font families per artboard.',
      },
    },
  };

export function loadWorkspaceStudioRules(): StudioRules {
  try {
    if (typeof localStorage === 'undefined') {
      return { ...DEFAULT_STUDIO_RULES };
    }
    const raw = localStorage.getItem(WORKSPACE_STUDIO_RULES_KEY);
    if (!raw) {
      return { ...DEFAULT_STUDIO_RULES };
    }
    const parsed = JSON.parse(raw);
    return normalizeStudioRules(parsed);
  } catch {
    return { ...DEFAULT_STUDIO_RULES };
  }
}

export function saveWorkspaceStudioRules(rules: StudioRules): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(WORKSPACE_STUDIO_RULES_KEY, JSON.stringify(normalizeStudioRules(rules)));
    }
  } catch {
    // Ignore storage quota errors
  }
}

function cleanStringList(arr: unknown, max = 24): string[] {
  if (!Array.isArray(arr)) {
    return [];
  }
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of arr) {
    const trimmed = String(item || '').trim();
    if (!trimmed) {
      continue;
    }
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(trimmed);
    }
    if (out.length >= max) {
      break;
    }
  }
  return out;
}

export function normalizeStudioRules(raw: Partial<StudioRules> | null | undefined): StudioRules {
  const src = raw || {};
  return {
    enabled: src.enabled !== false,
    brandVoice: src.brandVoice || 'balanced',
    allowPidgin: Boolean(src.allowPidgin),
    voiceNotes: String(src.voiceNotes || '')
      .trim()
      .slice(0, 600),
    mandatoryElements: cleanStringList(src.mandatoryElements),
    forbiddenWords: cleanStringList(src.forbiddenWords),
    forbiddenColors: cleanStringList(src.forbiddenColors).map((c) => c.toUpperCase()),
    preferredFonts: cleanStringList(src.preferredFonts),
    defaultSize:
      src.defaultSize && Number(src.defaultSize.width) > 0 && Number(src.defaultSize.height) > 0
        ? {
            width: Math.round(Number(src.defaultSize.width)),
            height: Math.round(Number(src.defaultSize.height)),
            label: src.defaultSize.label ? String(src.defaultSize.label).slice(0, 40) : undefined,
          }
        : undefined,
    customMarkdown: String(src.customMarkdown || '')
      .trim()
      .slice(0, 2000),
  };
}

/**
 * Merges workspace defaults with per-project overrides (project rules take priority).
 */
export function mergeStudioRules(
  workspaceRules?: Partial<StudioRules> | null,
  projectRules?: Partial<StudioRules> | null
): StudioRules {
  const ws = normalizeStudioRules(workspaceRules);
  if (!projectRules) {
    return ws;
  }
  const pr = normalizeStudioRules(projectRules);
  if (projectRules.enabled === false) {
    return { ...pr, enabled: false };
  }
  return {
    enabled: ws.enabled || pr.enabled,
    brandVoice: pr.brandVoice !== 'balanced' ? pr.brandVoice : ws.brandVoice,
    allowPidgin: projectRules.allowPidgin !== undefined ? pr.allowPidgin : ws.allowPidgin,
    voiceNotes: [ws.voiceNotes, pr.voiceNotes].filter(Boolean).join(' ').slice(0, 800),
    mandatoryElements: cleanStringList([...ws.mandatoryElements, ...pr.mandatoryElements]),
    forbiddenWords: cleanStringList([...ws.forbiddenWords, ...pr.forbiddenWords]),
    forbiddenColors: cleanStringList([...ws.forbiddenColors, ...pr.forbiddenColors]).map((c) => c.toUpperCase()),
    preferredFonts: pr.preferredFonts.length > 0 ? pr.preferredFonts : ws.preferredFonts,
    defaultSize: pr.defaultSize || ws.defaultSize,
    customMarkdown: [ws.customMarkdown, pr.customMarkdown].filter(Boolean).join('\n').slice(0, 2400),
  };
}

export function hasActiveStudioRules(rules: StudioRules | null | undefined): boolean {
  if (!rules || !rules.enabled) {
    return false;
  }
  return Boolean(
    rules.brandVoice !== 'balanced' ||
    rules.allowPidgin ||
    rules.voiceNotes ||
    rules.mandatoryElements.length > 0 ||
    rules.forbiddenWords.length > 0 ||
    rules.forbiddenColors.length > 0 ||
    rules.preferredFonts.length > 0 ||
    rules.defaultSize ||
    rules.customMarkdown
  );
}

/**
 * Formats merged Studio Rules as a compact prompt block injected into every agent turn.
 */
export function formatStudioRulesForPrompt(rules: StudioRules | null | undefined): string {
  if (!hasActiveStudioRules(rules) || !rules) {
    return '';
  }
  const lines: string[] = ['STUDIO RULES (AGENTS.md — follow strictly on every edit):'];
  if (rules.brandVoice !== 'balanced') {
    lines.push(
      `- Brand Voice: ${rules.brandVoice}${rules.allowPidgin ? ' (Nigerian Pidgin allowed/encouraged for punchlines)' : ''}`
    );
  } else if (rules.allowPidgin) {
    lines.push('- Language: Nigerian Pidgin allowed for punchy headlines/CTAs.');
  }
  if (rules.voiceNotes) {
    lines.push(`- Voice Notes: ${rules.voiceNotes}`);
  }
  if (rules.mandatoryElements.length > 0) {
    lines.push(`- Mandatory Elements: ${rules.mandatoryElements.join(', ')}`);
  }
  if (rules.forbiddenWords.length > 0) {
    lines.push(`- FORBIDDEN Words (never write): ${rules.forbiddenWords.join(', ')}`);
  }
  if (rules.forbiddenColors.length > 0) {
    lines.push(`- FORBIDDEN Colors (never use): ${rules.forbiddenColors.join(', ')}`);
  }
  if (rules.preferredFonts.length > 0) {
    lines.push(`- Preferred Fonts: ${rules.preferredFonts.join(', ')}`);
  }
  if (rules.defaultSize) {
    lines.push(
      `- Default Canvas Size: ${rules.defaultSize.width}x${rules.defaultSize.height}${rules.defaultSize.label ? ` (${rules.defaultSize.label})` : ''}`
    );
  }
  if (rules.customMarkdown) {
    lines.push(`- Custom Rules:\n${rules.customMarkdown}`);
  }
  return lines.join('\n');
}

function normalizeHex(raw: string | undefined | null): string | null {
  const clean = String(raw || '')
    .trim()
    .toUpperCase();
  if (/^#[0-9A-F]{6}$/.test(clean)) {
    return clean;
  }
  if (/^#[0-9A-F]{3}$/.test(clean)) {
    return `#${clean[1]}${clean[1]}${clean[2]}${clean[2]}${clean[3]}${clean[3]}`;
  }
  return null;
}

/**
 * Deterministically enforces Studio Rules as DesignLintViolations so the PostToolUse
 * hook and Finish Gate catch forbidden words, forbidden colors, and unapproved fonts.
 */
export function lintArtboardAgainstStudioRules(
  artboard: Artboard | null | undefined,
  rules: StudioRules | null | undefined,
  focusLayerIds?: Iterable<string>
): DesignLintViolation[] {
  if (!artboard || !rules || !hasActiveStudioRules(rules)) {
    return [];
  }
  const focus = focusLayerIds ? new Set(focusLayerIds) : null;
  const isFocused = (id: string) => !focus || focus.has(id);
  const violations: DesignLintViolation[] = [];

  const forbiddenHexSet = new Set(
    rules.forbiddenColors.map((c) => normalizeHex(c)).filter((c): c is string => Boolean(c))
  );
  const preferredFontSet = new Set(rules.preferredFonts.map((f) => f.toLowerCase()));

  // 1. Artboard background forbidden color check
  const bgHex = normalizeHex(artboard.backgroundColor);
  if (bgHex && forbiddenHexSet.has(bgHex)) {
    violations.push({
      code: 'forbidden_color',
      severity: 'hard',
      layerIds: [],
      message: `Artboard background color ${bgHex} is forbidden by Studio Rules. Pick an approved color.`,
    });
  }

  // 2. Per-layer forbidden words, forbidden colors, and preferred fonts
  const visibleLayers = (artboard.layers || []).filter((l) => l && l.visible !== false);
  for (const layer of visibleLayers) {
    if (!isFocused(layer.id)) {
      continue;
    }

    const layerHex = normalizeHex((layer as any).color);
    if (layerHex && forbiddenHexSet.has(layerHex)) {
      violations.push({
        code: 'forbidden_color',
        severity: 'hard',
        layerIds: [layer.id],
        message: `Layer "${layer.name || layer.id}" (${layer.id}) uses forbidden color ${layerHex} from Studio Rules.`,
      });
    }

    if (layer.type === 'text') {
      const tl = layer as TextLayer;
      const textLower = String(tl.text || '').toLowerCase();
      for (const word of rules.forbiddenWords) {
        const wLower = word.toLowerCase();
        if (wLower && textLower.includes(wLower)) {
          violations.push({
            code: 'forbidden_word',
            severity: 'hard',
            layerIds: [tl.id],
            message: `Text "${tl.name || tl.id}" (${tl.id}) contains forbidden word "${word}" from Studio Rules. Rewrite it.`,
          });
        }
      }

      if (preferredFontSet.size > 0 && tl.fontFamily) {
        const primaryFont = tl.fontFamily.split(',')[0].replace(/['"]/g, '').trim().toLowerCase();
        if (primaryFont && !preferredFontSet.has(primaryFont)) {
          violations.push({
            code: 'non_preferred_font',
            severity: 'soft',
            layerIds: [tl.id],
            message: `Text "${tl.name || tl.id}" (${tl.id}) uses font "${tl.fontFamily}", which is not in Studio Rules preferred fonts (${rules.preferredFonts.join(', ')}).`,
          });
        }
      }
    }
  }

  return violations;
}
