/**
 * elementConsistencyService.ts
 * @Element Consistency Locker + Auto-Packed Numbered Mega-Sheet Composer
 *
 * Manages reusable @tag visual references (character sheets, outfit/prop sheets,
 * 3/4-angle location sheets) shared across Agent, Motion, and /node.
 * When a model caps direct reference images (e.g., 10 images), overflow refs are
 * automatically packed onto a single crisp numbered composite Mega-Sheet on a
 * neutral-gray studio ground so identity, props, and wardrobe stay locked.
 */

export type LockedElementKind = 'character' | 'outfit' | 'prop' | 'location';

export interface LockedElementRecord {
  id: string;
  tag: string; // e.g. "amara", "red_hoodie", "lekki_loft"
  label: string;
  kind: LockedElementKind;
  referenceUrls: string[];
  sheetPrompt: string;
  notes?: string;
  createdAt: number;
  updatedAt: number;
}

export interface PackedReferenceResult {
  directUrls: string[];
  overflowCount: number;
  megaSheetDataUrl: string | null;
  numberedManifest: Array<{ number: number; tag: string; label: string; kind: LockedElementKind }>;
  promptAppendix: string;
}

const STORAGE_KEY = 'kreathief_element_locker_v1';

export function normalizeElementTag(raw: string): string {
  return raw
    .trim()
    .replace(/^@+/, '')
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32);
}

/**
 * Generates deterministic studio turnaround prompts that prevent identity drift:
 * - Character: 3-panel neutral-gray turnaround sheet with face intentionally blanked on
 *   full-body views and a single crisp close-up portrait panel for facial identity lock.
 * - Outfit / Prop: isolated neutral-gray product sheet with zero distracting background.
 * - Location: 3/4-angle architectural establishing sheet preserving light & spatial layout.
 */
export function buildConsistencySheetPrompt(kind: LockedElementKind, label: string, description: string): string {
  const subject = `${label.trim()}${description.trim() ? ` — ${description.trim()}` : ''}`;
  switch (kind) {
    case 'character':
      return [
        `Professional 3-panel character turnaround reference sheet of ${subject}`,
        'on a flat neutral mid-gray (#808080) seamless studio backdrop.',
        'Panel 1 (left): crisp tight front headshot portrait capturing exact facial structure, hair, and skin tone.',
        'Panel 2 (center): full-body front view with face cleanly erased/smoothly blanked to prevent low-res face drift.',
        'Panel 3 (right): full-body 3/4 back view with face cleanly erased/smoothly blanked.',
        'Even flat studio lighting, zero cast shadows, no text overlays, sharp wardrobe consistency.',
      ].join(' ');
    case 'outfit':
      return [
        `Clean flat-lay and ghost-mannequin wardrobe reference sheet of ${subject}`,
        'on a flat neutral mid-gray (#808080) backdrop.',
        'Show front, side detail, and back garment construction with accurate fabric weave, stitching, and exact colors.',
        'Even softbox lighting, no human face, no text.',
      ].join(' ');
    case 'prop':
      return [
        `Multi-angle hero prop reference sheet of ${subject}`,
        'on a flat neutral mid-gray (#808080) backdrop.',
        'Front, 3/4 hero, and close-up material texture panels showing exact proportions, logo placement, and finish.',
        'Even neutral studio light, zero clutter.',
      ].join(' ');
    case 'location':
    default:
      return [
        `Architectural 3/4-angle location continuity sheet of ${subject}.`,
        'Include establishing wide 3/4 angle, reverse angle, and lighting/material palette strip.',
        'Consistent time of day, architectural geometry, wall colors, and practical fixtures. No people, no text.',
      ].join(' ');
  }
}

export function loadLockedElements(): LockedElementRecord[] {
  if (typeof window === 'undefined') {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLockedElements(elements: LockedElementRecord[]): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(elements.slice(0, 60)));
  } catch {
    // Ignore storage quota errors
  }
}

export function upsertLockedElement(input: {
  id?: string;
  tag: string;
  label: string;
  kind: LockedElementKind;
  referenceUrls: string[];
  notes?: string;
}): LockedElementRecord[] {
  const existing = loadLockedElements();
  const normTag = normalizeElementTag(input.tag || input.label) || 'element';
  const now = Date.now();
  const record: LockedElementRecord = {
    id: input.id || `el_${normTag}_${now.toString(36)}`,
    tag: normTag,
    label: input.label.trim() || normTag,
    kind: input.kind,
    referenceUrls: input.referenceUrls.filter((u) => typeof u === 'string' && u.trim().length > 0).slice(0, 6),
    sheetPrompt: buildConsistencySheetPrompt(input.kind, input.label || normTag, input.notes || ''),
    notes: input.notes?.trim() || undefined,
    createdAt: input.id ? existing.find((e) => e.id === input.id)?.createdAt || now : now,
    updatedAt: now,
  };
  const next = [record, ...existing.filter((e) => e.id !== record.id && e.tag !== normTag)];
  saveLockedElements(next);
  return next;
}

export function deleteLockedElement(id: string): LockedElementRecord[] {
  const next = loadLockedElements().filter((e) => e.id !== id);
  saveLockedElements(next);
  return next;
}

/**
 * Resolves @tag mentions inside any Agent, Motion, or Node prompt against the locked element library.
 */
export function resolveAtElementMentions(
  prompt: string,
  elements: LockedElementRecord[] = loadLockedElements()
): { matchedElements: LockedElementRecord[]; missingTags: string[] } {
  const regex = /@([a-zA-Z0-9_]{2,32})/g;
  const seen = new Set<string>();
  const matchedElements: LockedElementRecord[] = [];
  const missingTags: string[] = [];
  let match: RegExpExecArray | null;

  while ((match = regex.exec(prompt || '')) !== null) {
    const tag = normalizeElementTag(match[1]);
    if (!tag || seen.has(tag)) {
      continue;
    }
    seen.add(tag);
    const found = elements.find((el) => normalizeElementTag(el.tag) === tag);
    if (found) {
      matchedElements.push(found);
    } else {
      missingTags.push(tag);
    }
  }
  return { matchedElements, missingTags };
}

async function loadImageSafe(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (!url.startsWith('data:') && !url.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/**
 * Auto-packs overflow reference images onto ONE numbered composite Mega-Sheet when
 * the total reference count exceeds `maxDirectRefs` (e.g., 10 images).
 */
export async function packReferenceMegaSheet(
  elements: LockedElementRecord[],
  maxDirectRefs = 10
): Promise<PackedReferenceResult> {
  const items: Array<{ url: string; tag: string; label: string; kind: LockedElementKind }> = [];
  for (const el of elements) {
    for (const url of el.referenceUrls) {
      if (url?.trim()) {
        items.push({ url: url.trim(), tag: el.tag, label: el.label, kind: el.kind });
      }
    }
  }

  const limit = Math.max(1, maxDirectRefs);
  if (items.length <= limit) {
    return {
      directUrls: items.map((i) => i.url),
      overflowCount: 0,
      megaSheetDataUrl: null,
      numberedManifest: items.map((i, idx) => ({ number: idx + 1, tag: i.tag, label: i.label, kind: i.kind })),
      promptAppendix:
        items.length > 0
          ? `Reference lock: ${items.map((i, idx) => `#${idx + 1} @${i.tag} (${i.kind})`).join(', ')}.`
          : '',
    };
  }

  // Reserve 1 slot for the composite numbered Mega-Sheet
  const directSlice = items.slice(0, limit - 1);
  const overflowSlice = items.slice(limit - 1);
  const manifest = overflowSlice.map((item, idx) => ({
    number: idx + 1,
    tag: item.tag,
    label: item.label,
    kind: item.kind,
  }));

  let megaSheetDataUrl: string | null = null;
  if (typeof document !== 'undefined') {
    const cols = Math.min(4, Math.max(2, Math.ceil(Math.sqrt(overflowSlice.length))));
    const rows = Math.ceil(overflowSlice.length / cols);
    const tileW = 320;
    const tileH = 320;
    const pad = 16;
    const canvas = document.createElement('canvas');
    canvas.width = cols * tileW + (cols + 1) * pad;
    canvas.height = rows * tileH + (rows + 1) * pad + 44;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#6B6B70'; // Neutral mid-gray avoids color spill into model conditioning
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = '#F4F4F5';
      ctx.font = '600 18px Inter, system-ui, sans-serif';
      ctx.fillText(`COMPOSITE REFERENCE SHEET (${overflowSlice.length} LOCKED ELEMENTS)`, pad, 28);

      const loaded = await Promise.all(overflowSlice.map((item) => loadImageSafe(item.url)));
      loaded.forEach((img, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const x = pad + col * (tileW + pad);
        const y = 44 + pad + row * (tileH + pad);

        ctx.fillStyle = '#52525B';
        ctx.fillRect(x, y, tileW, tileH);

        if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
          const scale = Math.min(tileW / img.naturalWidth, tileH / img.naturalHeight);
          const dw = img.naturalWidth * scale;
          const dh = img.naturalHeight * scale;
          ctx.drawImage(img, x + (tileW - dw) / 2, y + (tileH - dh) / 2, dw, dh);
        }

        // Crisp numbered badge
        ctx.fillStyle = 'rgba(9, 9, 11, 0.88)';
        ctx.fillRect(x + 8, y + 8, 128, 28);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '700 14px Inter, system-ui, sans-serif';
        ctx.fillText(`#${idx + 1} @${overflowSlice[idx].tag}`.slice(0, 15), x + 16, y + 27);
      });

      megaSheetDataUrl = canvas.toDataURL('image/jpeg', 0.9);
    }
  }

  return {
    directUrls: megaSheetDataUrl ? [...directSlice.map((i) => i.url), megaSheetDataUrl] : directSlice.map((i) => i.url),
    overflowCount: overflowSlice.length,
    megaSheetDataUrl,
    numberedManifest: manifest,
    promptAppendix: `Composite reference sheet mapping: ${manifest.map((m) => `#${m.number}=@${m.tag} (${m.kind})`).join(', ')}. Preserve exact identity, wardrobe, and prop details.`,
  };
}
