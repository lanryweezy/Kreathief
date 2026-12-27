/**
 * Stateful Requirement Ledger (LedgerSVG arXiv:2612.18432 + Lovart Hard Field Locks)
 *
 * Breaks every user turn into atomic active/retired requirements (brand names, quoted copy,
 * prices, dates, times, phone numbers, URLs, emails, locked layers, and forbidden words)
 * and runs deterministic L1 verification so multi-turn AI edits NEVER silently drop a
 * phone number, distort a price, or shift a locked logo.
 */

import type { BrandKit, Layer, TextLayer } from '../../types';

export type LedgerFactKind =
  | 'quoted_copy'
  | 'price'
  | 'date'
  | 'time'
  | 'phone'
  | 'url'
  | 'email'
  | 'venue'
  | 'brand_name';

export interface LedgerFact {
  id: string;
  kind: LedgerFactKind;
  value: string;
  normalized: string;
  status: 'active' | 'retired';
  turnAdded: number;
}

export interface LockedLayerSnapshot {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface RequirementLedger {
  turn: number;
  facts: LedgerFact[];
  lockedLayers: LockedLayerSnapshot[];
  requiredBrandColors: string[];
  requiredBrandFonts: string[];
  forbiddenTerms: string[];
}

export interface LedgerVerificationResult {
  passed: boolean;
  score: number;
  missingFacts: LedgerFact[];
  lockedLayerDrifts: Array<{ layerId: string; layerName: string; reason: string }>;
  forbiddenHits: Array<{ term: string; layerId: string }>;
  summary: string;
}

const PRICE_RE =
  /(?:₦|NGN|USD|\$|£|€)\s?\d[\d,]*(?:\.\d{1,2})?(?:[kKmM])?\b|\b\d{1,3}(?:,\d{3})+\s?(?:naira|ngn|usd)\b/gi;
const DATE_RE =
  /\b(?:(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{4})?|\d{1,2}(?:st|nd|rd|th)?\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:,?\s+\d{4})?|\d{1,2}\/\d{1,2}\/\d{2,4})\b/gi;
const TIME_RE = /\b\d{1,2}(?::\d{2})?\s?(?:am|pm|AM|PM)\b/g;
const PHONE_RE = /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,4}\)?[\s.-]?)\d{3,4}[\s.-]?\d{3,4}\b/g;
const URL_RE = /\b(?:https?:\/\/)?(?:www\.)?[a-z0-9-]+(?:\.[a-z]{2,})+(?:\/[^\s,)"']*)?\b/gi;
const EMAIL_RE = /\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b/gi;
const QUOTED_RE = /["“]([^"”]{3,120})["”]/g;
const VENUE_RE =
  /\b(?:at|venue[:\s]+|location[:\s]+)\s*([A-Z][A-Za-z0-9\s,'-]{3,55}?)(?=[.,;\n]|(?:\s+(?:on|at|from|for|with)\b)|$)/g;
const FORBIDDEN_RE = /\b(?:no|without|avoid|never\s+use|don'?t\s+(?:use|add|include))\s+([a-z0-9-]{3,28})\b/gi;

function normalizeFactValue(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .replace(/[\s,._-]+/g, ' ')
    .trim();
}

function normalizeCompact(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function pushFact(list: LedgerFact[], seen: Set<string>, kind: LedgerFactKind, rawValue: string, turn: number): void {
  const value = rawValue.trim();
  if (value.length < 2) {
    return;
  }
  const normalized = normalizeFactValue(value);
  const key = `${kind}:${normalized}`;
  if (seen.has(key)) {
    return;
  }
  seen.add(key);
  list.push({
    id: `fact_${kind}_${list.length + 1}`,
    kind,
    value,
    normalized,
    status: 'active',
    turnAdded: turn,
  });
}

function collectMatches(re: RegExp, text: string): string[] {
  const out: string[] = [];
  const copy = new RegExp(re.source, re.flags);
  let match: RegExpExecArray | null;
  while ((match = copy.exec(text)) !== null) {
    const val = (match[1] ?? match[0] ?? '').trim();
    if (val) {
      out.push(val);
    }
  }
  return out;
}

/**
 * Extracts a deterministic Stateful Requirement Ledger from the user's brief, existing locked layers,
 * optional Brand Kit, and any prior turn's ledger.
 */
export function buildRequirementLedger(
  prompt: string,
  existingLayers: Layer[] = [],
  brandKit?: BrandKit | null,
  priorLedger?: RequirementLedger | null
): RequirementLedger {
  const turn = (priorLedger?.turn || 0) + 1;
  const facts: LedgerFact[] = priorLedger ? priorLedger.facts.map((f) => ({ ...f })) : [];
  const seen = new Set<string>(facts.filter((f) => f.status === 'active').map((f) => `${f.kind}:${f.normalized}`));

  // Strip appended internal system directives (pre-flight scratchpad, brand/style metadata, CAL-RAG)
  // so internal font names ("Outfit", "Inter") or negative-space targets ("45%") NEVER leak as user facts.
  const rawStr = String(prompt || '');
  const internalCutIdx = rawStr.search(
    /\n\s*(?:===|PRE-FLIGHT|CREATIVE DIRECTION|ART DIRECTION BRIEF|STYLE REFERENCE|CAL-RAG|REQUIREMENT LEDGER|BRAND BRAIN|Visual direction:|Canvas:|Palette:|Typography:|Negative space:)/i
  );
  const cleanPrompt = (internalCutIdx > 0 ? rawStr.slice(0, internalCutIdx) : rawStr).trim();

  // If the user explicitly updates a price, date, time, or phone in a follow-up turn, retire stale facts of that kind
  const newPrices = collectMatches(PRICE_RE, cleanPrompt);
  const newDates = collectMatches(DATE_RE, cleanPrompt);
  const newTimes = collectMatches(TIME_RE, cleanPrompt);
  const newPhones = collectMatches(PHONE_RE, cleanPrompt).filter((p) => p.replace(/\D/g, '').length >= 7);
  const newEmails = collectMatches(EMAIL_RE, cleanPrompt);
  const newUrls = collectMatches(URL_RE, cleanPrompt).filter(
    (u) => !u.includes('@') && !/^\d+\.\d+$/.test(u) && /\.[a-z]{2,}$/i.test(u.split('/')[0])
  );
  const newQuotes = collectMatches(QUOTED_RE, cleanPrompt);
  const newVenues = collectMatches(VENUE_RE, cleanPrompt);

  const retireIfUpdated = (kind: LedgerFactKind, incoming: string[]) => {
    if (incoming.length === 0 || !priorLedger) {
      return;
    }
    const isReplacementCue = /\b(change|update|replace|instead|new|now|make\s+it|switch\s+to)\b/i.test(cleanPrompt);
    if (!isReplacementCue) {
      return;
    }
    for (const f of facts) {
      if (f.kind === kind && f.status === 'active') {
        f.status = 'retired';
      }
    }
  };

  retireIfUpdated('price', newPrices);
  retireIfUpdated('date', newDates);
  retireIfUpdated('time', newTimes);
  retireIfUpdated('phone', newPhones);

  for (const q of newQuotes) {
    pushFact(facts, seen, 'quoted_copy', q, turn);
  }
  for (const p of newPrices) {
    pushFact(facts, seen, 'price', p, turn);
  }
  for (const d of newDates) {
    pushFact(facts, seen, 'date', d, turn);
  }
  for (const t of newTimes) {
    pushFact(facts, seen, 'time', t, turn);
  }
  for (const ph of newPhones) {
    pushFact(facts, seen, 'phone', ph, turn);
  }
  for (const em of newEmails) {
    pushFact(facts, seen, 'email', em, turn);
  }
  for (const u of newUrls) {
    pushFact(facts, seen, 'url', u, turn);
  }
  for (const v of newVenues) {
    pushFact(facts, seen, 'venue', v, turn);
  }

  if (brandKit?.name && brandKit.name.trim().length >= 2) {
    pushFact(facts, seen, 'brand_name', brandKit.name.trim(), turn);
  }

  // Capture locked layers (and preserve logo layers unless user explicitly asks to move/delete/replace logo)
  const touchesLogo = /\b(logo|brand\s*mark)\b/i.test(cleanPrompt);
  const lockedMap = new Map<string, LockedLayerSnapshot>();
  for (const prevLock of priorLedger?.lockedLayers || []) {
    lockedMap.set(prevLock.id, prevLock);
  }
  for (const l of existingLayers) {
    const isImplicitLogoLock = !touchesLogo && /\blogo\b/i.test(l.name || '') && l.visible !== false;
    if (l.locked || isImplicitLogoLock) {
      lockedMap.set(l.id, {
        id: l.id,
        name: l.name || l.id,
        x: Math.round(l.x),
        y: Math.round(l.y),
        width: Math.round(l.width || 0),
        height: Math.round(l.height || 0),
      });
    }
  }

  const forbiddenSet = new Set<string>(priorLedger?.forbiddenTerms || []);
  for (const term of collectMatches(FORBIDDEN_RE, cleanPrompt)) {
    const low = term.toLowerCase();
    if (!['the', 'any', 'more', 'less', 'that', 'this', 'too'].includes(low)) {
      forbiddenSet.add(low);
    }
  }

  return {
    turn,
    facts,
    lockedLayers: Array.from(lockedMap.values()),
    requiredBrandColors: Array.isArray(brandKit?.colors) ? brandKit.colors.slice(0, 6) : [],
    requiredBrandFonts: Array.isArray(brandKit?.fonts) ? brandKit.fonts.slice(0, 3) : [],
    forbiddenTerms: Array.from(forbiddenSet),
  };
}

/**
 * Deterministic L1 verification of a candidate layer stack against the active Requirement Ledger.
 */
export function verifyLayersAgainstLedger(layers: Layer[], ledger: RequirementLedger): LedgerVerificationResult {
  const textLayers = layers.filter((l): l is TextLayer => l.type === 'text' && l.visible !== false);
  const combinedText = textLayers.map((l) => l.text || '').join(' \n ');
  const combinedNorm = normalizeFactValue(combinedText);
  const combinedCompact = normalizeCompact(combinedText);

  const missingFacts: LedgerFact[] = [];
  for (const fact of ledger.facts) {
    if (fact.status !== 'active') {
      continue;
    }
    const factCompact = normalizeCompact(fact.value);
    const present =
      combinedNorm.includes(fact.normalized) || (factCompact.length >= 4 && combinedCompact.includes(factCompact));
    if (!present) {
      missingFacts.push(fact);
    }
  }

  const lockedLayerDrifts: Array<{ layerId: string; layerName: string; reason: string }> = [];
  const layerById = new Map(layers.map((l) => [l.id, l]));
  for (const locked of ledger.lockedLayers) {
    const found = layerById.get(locked.id);
    if (!found) {
      lockedLayerDrifts.push({
        layerId: locked.id,
        layerName: locked.name,
        reason: 'Locked layer was deleted',
      });
      continue;
    }
    const dx = Math.abs(Math.round(found.x) - locked.x);
    const dy = Math.abs(Math.round(found.y) - locked.y);
    if (dx > 2 || dy > 2) {
      lockedLayerDrifts.push({
        layerId: locked.id,
        layerName: locked.name,
        reason: `Locked layer moved by (${dx}px, ${dy}px)`,
      });
    }
  }

  const forbiddenHits: Array<{ term: string; layerId: string }> = [];
  for (const term of ledger.forbiddenTerms) {
    const termRe = new RegExp(`\\b${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    for (const tl of textLayers) {
      if (termRe.test(tl.text || '')) {
        forbiddenHits.push({ term, layerId: tl.id });
      }
    }
  }

  const penalty = missingFacts.length * 18 + lockedLayerDrifts.length * 25 + forbiddenHits.length * 15;
  const score = Math.max(0, 100 - penalty);
  const passed = missingFacts.length === 0 && lockedLayerDrifts.length === 0 && forbiddenHits.length === 0;

  const summary = passed
    ? `Ledger L1 PASS (turn ${ledger.turn}): all ${ledger.facts.filter((f) => f.status === 'active').length} active facts and ${ledger.lockedLayers.length} locked layers intact.`
    : `Ledger L1 FAIL: ${missingFacts.length} missing fact(s), ${lockedLayerDrifts.length} locked-layer drift(s), ${forbiddenHits.length} forbidden hit(s).`;

  return { passed, score, missingFacts, lockedLayerDrifts, forbiddenHits, summary };
}

/**
 * Deterministically repairs locked-layer drifts and appends missing structured facts (date/time/venue/phone/url/price)
 * into a clean footer or subcopy layer so zero user facts are ever silently lost.
 */
export function enforceLedgerOnLayers(
  layers: Layer[],
  ledger: RequirementLedger,
  canvasSize: { width: number; height: number }
): { layers: Layer[]; repairedCount: number; notes: string[] } {
  const out = layers.map((l) => ({ ...l }));
  const notes: string[] = [];
  let repairedCount = 0;

  // 1. Restore any drifted locked layer geometry
  const byId = new Map(out.map((l) => [l.id, l]));
  for (const locked of ledger.lockedLayers) {
    const found = byId.get(locked.id);
    if (found && (Math.abs(found.x - locked.x) > 2 || Math.abs(found.y - locked.y) > 2)) {
      found.x = locked.x;
      found.y = locked.y;
      if (locked.width > 0) {
        found.width = locked.width;
      }
      if (locked.height > 0) {
        found.height = locked.height;
      }
      repairedCount += 1;
      notes.push(`Ledger lock restored position of "${locked.name}"`);
    }
  }

  // 2. Check missing facts and inject a crisp footer details bar if essential metadata was dropped
  const check = verifyLayersAgainstLedger(out, ledger);
  const metadataMissing = check.missingFacts.filter((f) =>
    ['date', 'time', 'venue', 'phone', 'url', 'email', 'price'].includes(f.kind)
  );
  if (metadataMissing.length > 0) {
    const joinedDetails = metadataMissing.map((f) => f.value).join('  |  ');
    const existingFooter = out.find(
      (l): l is TextLayer => l.type === 'text' && /\b(footer|details|info|contact|meta)\b/i.test(l.name || '')
    );
    if (existingFooter) {
      existingFooter.text = existingFooter.text ? `${existingFooter.text}  |  ${joinedDetails}` : joinedDetails;
    } else {
      const marginX = Math.round(canvasSize.width * 0.06);
      const footerFontSize = Math.max(15, Math.round(Math.min(canvasSize.width, canvasSize.height) * 0.02));
      const footerLayer: TextLayer = {
        id: `ledger_footer_${Date.now()}`,
        type: 'text',
        name: 'Ledger Details Footer',
        text: joinedDetails,
        x: marginX,
        y: Math.round(canvasSize.height * 0.91),
        width: canvasSize.width - marginX * 2,
        height: Math.round(footerFontSize * 2),
        rotation: 0,
        opacity: 0.95,
        locked: false,
        visible: true,
        fontSize: footerFontSize,
        fontFamily: ledger.requiredBrandFonts[1] || ledger.requiredBrandFonts[0] || 'Inter',
        fontWeight: '600',
        fontStyle: 'normal',
        textDecoration: 'none',
        textAlign: 'left',
        color: '#F8FAFC',
        letterSpacing: 0.4,
        lineHeight: 1.25,
        textTransform: 'none',
      };
      out.push(footerLayer);
    }
    repairedCount += metadataMissing.length;
    notes.push(`Ledger preserved ${metadataMissing.length} required detail(s): ${joinedDetails}`);
  }

  return { layers: out, repairedCount, notes };
}

/**
 * Formats the active Requirement Ledger as a compact directive for LLM prompts.
 */
export function formatLedgerDirectiveForPrompt(ledger: RequirementLedger): string {
  const activeFacts = ledger.facts.filter((f) => f.status === 'active');
  if (activeFacts.length === 0 && ledger.lockedLayers.length === 0 && ledger.forbiddenTerms.length === 0) {
    return '';
  }

  const lines: string[] = ['STATEFUL REQUIREMENT LEDGER (L1 HARD LOCKS — DO NOT BREAK):'];
  if (activeFacts.length > 0) {
    lines.push('Required verbatim facts: ' + activeFacts.map((f) => `[${f.kind}] "${f.value}"`).join(', '));
  }
  if (ledger.lockedLayers.length > 0) {
    lines.push(
      'Locked layers (do NOT move, resize, or delete): ' +
        ledger.lockedLayers.map((l) => `${l.name} (${l.id})`).join(', ')
    );
  }
  if (ledger.forbiddenTerms.length > 0) {
    lines.push('Forbidden words/elements: ' + ledger.forbiddenTerms.join(', '));
  }
  return lines.join('\n');
}
