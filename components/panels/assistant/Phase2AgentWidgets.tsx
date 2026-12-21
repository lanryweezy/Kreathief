/**
 * Phase 2 Agent UI Widgets:
 *   1. StudioRulesModal       — Kreathief's per-workspace & per-project AGENTS.md panel (G5)
 *   2. BestOfNCandidateStrip  — Swipeable Winner + Runner-up candidate selector (G7)
 */

import React, { useState, useEffect } from 'react';
import type { ChatMessage } from '../../../types';
import {
  DEFAULT_STUDIO_RULES,
  STUDIO_RULES_PRESETS,
  type StudioBrandVoice,
  type StudioRules,
} from '../../../services/aiDirector/studioRulesEngine';

interface StudioRulesModalProps {
  isOpen: boolean;
  onClose: () => void;
  workspaceRules: StudioRules;
  projectRules: Partial<StudioRules> | null;
  onSaveWorkspace: (rules: Partial<StudioRules>) => void;
  onSaveProject: (rules: Partial<StudioRules> | null) => void;
}

function joinCsv(list?: string[]): string {
  return Array.isArray(list) ? list.join(', ') : '';
}

function splitCsv(raw: string): string[] {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export const StudioRulesModal: React.FC<StudioRulesModalProps> = ({
  isOpen,
  onClose,
  workspaceRules,
  projectRules,
  onSaveWorkspace,
  onSaveProject,
}) => {
  const [scope, setScope] = useState<'project' | 'workspace'>('workspace');
  const activeSource: StudioRules =
    scope === 'workspace'
      ? workspaceRules || DEFAULT_STUDIO_RULES
      : { ...DEFAULT_STUDIO_RULES, ...(projectRules || {}) };

  const [draft, setDraft] = useState<StudioRules>(activeSource);

  const switchScope = (next: 'project' | 'workspace') => {
    setScope(next);
    setDraft(
      next === 'workspace'
        ? workspaceRules || DEFAULT_STUDIO_RULES
        : { ...DEFAULT_STUDIO_RULES, ...(projectRules || {}) }
    );
  };

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  const handleSave = () => {
    if (scope === 'workspace') {
      onSaveWorkspace(draft);
    } else {
      onSaveProject(draft);
    }
    onClose();
  };

  return (
    <div
      data-testid="studio-rules-modal"
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-white/15 bg-[#12131a] text-zinc-100 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
          <div>
            <h3 className="text-sm font-bold text-white">Studio Rules (AGENTS.md)</h3>
            <p className="text-[11px] text-zinc-400">
              Injected into every AI turn and enforced automatically by the design-lint hook.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-2 py-1 text-xs rounded-lg bg-white/5 hover:bg-white/10 text-zinc-300"
          >
            Close
          </button>
        </div>

        <div className="p-4 space-y-3 max-h-[75vh] overflow-y-auto text-xs">
          {/* Scope tabs */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => switchScope('workspace')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-colors ${
                scope === 'workspace' ? 'bg-white text-black' : 'bg-white/5 text-zinc-300 hover:bg-white/10'
              }`}
            >
              Workspace Defaults
            </button>
            <button
              type="button"
              onClick={() => switchScope('project')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-colors ${
                scope === 'project' ? 'bg-white text-black' : 'bg-white/5 text-zinc-300 hover:bg-white/10'
              }`}
            >
              This Project Override
            </button>
          </div>

          {/* 1-click Presets */}
          <div>
            <div className="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold mb-1.5">Quick Presets</div>
            <div className="flex flex-wrap gap-1.5">
              {Object.entries(STUDIO_RULES_PRESETS).map(([key, preset]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setDraft((prev) => ({ ...prev, ...preset.rules }))}
                  className="px-2.5 py-1 rounded-lg border border-white/15 bg-white/5 hover:bg-white/12 text-[11px] font-medium text-zinc-200"
                  title={preset.description}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-[11px] text-zinc-400">Brand Voice</span>
              <select
                value={draft.brandVoice}
                onChange={(e) => setDraft({ ...draft, brandVoice: e.target.value as StudioBrandVoice })}
                className="mt-1 w-full rounded-lg bg-black/40 border border-white/15 px-2.5 py-1.5 text-xs text-white"
              >
                <option value="balanced">Balanced Studio</option>
                <option value="nigerian-church">Nigerian Church Media</option>
                <option value="lagos-club">Lagos Club / Nightlife</option>
                <option value="luxury-editorial">Luxury Editorial</option>
                <option value="streetwear-hype">Streetwear Drop</option>
                <option value="food-hospitality">Food &amp; Hospitality</option>
                <option value="corporate-fintech">Corporate / Fintech</option>
                <option value="custom">Custom</option>
              </select>
            </label>

            <label className="flex items-center gap-2 pt-5 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.allowPidgin}
                onChange={(e) => setDraft({ ...draft, allowPidgin: e.target.checked })}
                className="rounded border-white/20 bg-black/40"
              />
              <span className="text-xs text-zinc-200">Allow Nigerian Pidgin punchlines</span>
            </label>
          </div>

          <label className="block">
            <span className="text-[11px] text-zinc-400">Preferred Fonts (comma-separated)</span>
            <input
              type="text"
              value={joinCsv(draft.preferredFonts)}
              onChange={(e) => setDraft({ ...draft, preferredFonts: splitCsv(e.target.value) })}
              placeholder="Montserrat, Bebas Neue, Playfair Display"
              className="mt-1 w-full rounded-lg bg-black/40 border border-white/15 px-2.5 py-1.5 text-xs text-white"
            />
          </label>

          <label className="block">
            <span className="text-[11px] text-zinc-400">Forbidden Words (blocked by Design Lint)</span>
            <input
              type="text"
              value={joinCsv(draft.forbiddenWords)}
              onChange={(e) => setDraft({ ...draft, forbiddenWords: splitCsv(e.target.value) })}
              placeholder="cheap, guaranteed, spam"
              className="mt-1 w-full rounded-lg bg-black/40 border border-white/15 px-2.5 py-1.5 text-xs text-white"
            />
          </label>

          <label className="block">
            <span className="text-[11px] text-zinc-400">Forbidden Colors (hex, blocked by Design Lint)</span>
            <input
              type="text"
              value={joinCsv(draft.forbiddenColors)}
              onChange={(e) => setDraft({ ...draft, forbiddenColors: splitCsv(e.target.value) })}
              placeholder="#FF00FF, #00FF00"
              className="mt-1 w-full rounded-lg bg-black/40 border border-white/15 px-2.5 py-1.5 text-xs text-white"
            />
          </label>

          <label className="block">
            <span className="text-[11px] text-zinc-400">Mandatory Elements (comma-separated)</span>
            <input
              type="text"
              value={joinCsv(draft.mandatoryElements)}
              onChange={(e) => setDraft({ ...draft, mandatoryElements: splitCsv(e.target.value) })}
              placeholder="church logo, date, time, venue"
              className="mt-1 w-full rounded-lg bg-black/40 border border-white/15 px-2.5 py-1.5 text-xs text-white"
            />
          </label>

          <label className="block">
            <span className="text-[11px] text-zinc-400">Custom Rules (AGENTS.md markdown)</span>
            <textarea
              rows={3}
              value={draft.customMarkdown}
              onChange={(e) => setDraft({ ...draft, customMarkdown: e.target.value })}
              placeholder="- Always keep pastor face clear of headline text&#10;- Put RSVP line in the bottom safe zone"
              className="mt-1 w-full rounded-lg bg-black/40 border border-white/15 px-2.5 py-1.5 text-xs text-white font-mono"
            />
          </label>
        </div>

        <div className="flex items-center justify-between px-4 py-3 border-t border-white/10 bg-black/30">
          {scope === 'project' && projectRules ? (
            <button
              type="button"
              onClick={() => {
                onSaveProject(null);
                onClose();
              }}
              className="px-2.5 py-1.5 rounded-lg text-[11px] text-rose-300 hover:bg-rose-500/15"
            >
              Clear Project Override
            </button>
          ) : (
            <span className="text-[10px] text-zinc-500">Saved locally &amp; active on next turn</span>
          )}
          <button
            type="button"
            data-testid="studio-rules-save"
            onClick={handleSave}
            className="px-3.5 py-1.5 rounded-lg bg-white text-black text-xs font-bold hover:bg-zinc-200 transition-colors"
          >
            Save Rules
          </button>
        </div>
      </div>
    </div>
  );
};

interface BestOfNCandidateStripProps {
  message: ChatMessage;
  onSelectCandidate: (candidateId: string) => void;
}

export const BestOfNCandidateStrip: React.FC<BestOfNCandidateStripProps> = ({ message, onSelectCandidate }) => {
  const candidates = message.bestOfNCandidates || [];
  if (candidates.length === 0) {
    return null;
  }
  const activeId = message.activeCandidateId || candidates[0]?.id;

  return (
    <div
      data-testid="best-of-n-strip"
      className="mt-2.5 rounded-xl border border-white/12 bg-white/[0.03] p-2.5 space-y-2"
    >
      <div className="flex items-center justify-between text-[10px] text-zinc-400">
        <span className="font-semibold text-zinc-200">Best-of-3 Directions</span>
        <span>Judged by {candidates[0]?.judgeModel || 'independent critic'}</span>
      </div>
      <div className="grid grid-cols-1 gap-2">
        {candidates.map((cand) => {
          const isActive = cand.id === activeId;
          return (
            <button
              key={cand.id}
              type="button"
              data-testid={`best-of-n-candidate-${cand.id}`}
              onClick={() => onSelectCandidate(cand.id)}
              className={`w-full text-left rounded-lg border p-2 transition-all ${
                isActive
                  ? 'border-white/40 bg-white/10'
                  : 'border-white/10 bg-black/25 hover:border-white/25 hover:bg-white/[0.06]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-[11px] font-bold text-white truncate">{cand.label}</span>
                  {cand.isWinner && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[9px] font-bold uppercase">
                      Winner
                    </span>
                  )}
                  {isActive && (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[9px] font-bold uppercase">
                      Applied
                    </span>
                  )}
                </div>
                <span className="text-[11px] font-mono font-bold text-zinc-200">{cand.score}/100</span>
              </div>
              <p className="mt-1 text-[10px] text-zinc-400 line-clamp-2">{cand.rationale}</p>
              <div className="mt-1.5 flex items-center gap-2 text-[9px] font-mono text-zinc-400">
                <span>H:{cand.scores.hierarchy}</span>
                <span>C:{cand.scores.contrast}</span>
                <span>W:{cand.scores.whitespace}</span>
                <span>B:{cand.scores.brand}</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
