import { describe, it, expect, beforeEach, vi } from 'vitest';

const { authMock } = vi.hoisted(() => ({
  authMock: {
    getUser: vi.fn(),
    updateUser: vi.fn(),
  },
}));

vi.mock('../../../lib/supabase/client', () => ({
  db: { auth: authMock },
  supabase: { auth: authMock },
}));

import {
  loadPersistentTasteMemory,
  savePersistentTasteMemory,
  clearPersistentTasteMemory,
  mergePersistentTasteMemory,
  recordTasteOutcome,
  addCustomTasteRule,
  removeTasteMemoryItem,
  formatTasteMemoryDirective,
  syncTasteMemoryToCloud,
  hydrateTasteMemoryFromCloud,
} from '../../../services/copyBrandIntelligenceEngine';

describe('Persistent Taste Memory (Account Cloud Sync & Outcome Learning)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    clearPersistentTasteMemory({ skipCloudSync: true });
  });

  it('merges local and remote taste memory while honoring newer background preference', () => {
    const local = {
      version: 1 as const,
      updatedAt: 1000,
      backgroundPreference: 'light' as const,
      preferredLayouts: ['Swiss minimal grid'],
      preferredFonts: ['High-contrast editorial serif'],
      dislikedStyles: ['Dislikes neon accents'],
      approvedDirections: ['Editorial Minimal'],
      notes: ['Keep generous margins'],
    };
    const remote = {
      version: 1 as const,
      updatedAt: 5000,
      backgroundPreference: 'dark' as const,
      preferredLayouts: ['Full-bleed editorial photo', 'Swiss minimal grid'],
      preferredFonts: ['Clean monospace accents'],
      dislikedStyles: ['Dislikes script/cursive fonts'],
      approvedDirections: ['Obsidian Luxury'],
      notes: ['Prefers sharp hairline dividers'],
    };

    const merged = mergePersistentTasteMemory(local, remote);
    expect(merged.backgroundPreference).toBe('dark');
    expect(merged.updatedAt).toBe(5000);
    expect(merged.preferredLayouts).toEqual(['Full-bleed editorial photo', 'Swiss minimal grid']);
    expect(merged.preferredFonts).toEqual(['Clean monospace accents', 'High-contrast editorial serif']);
    expect(merged.dislikedStyles).toContain('Dislikes neon accents');
    expect(merged.dislikedStyles).toContain('Dislikes script/cursive fonts');
    expect(merged.approvedDirections).toEqual(['Obsidian Luxury', 'Editorial Minimal']);
  });

  it('learns background polarity, chosen direction, rejected alternatives, and reverted turns', () => {
    recordTasteOutcome({
      approvedDirection: 'Noir Luxury Poster',
      rejectedDirections: ['Pastel Minimal', 'Kinetic Collage'],
      backgroundHex: '#0A0A0C',
    });
    recordTasteOutcome({
      revertedSummary: 'Swapped headline to cursive pink script font',
    });

    const mem = loadPersistentTasteMemory();
    expect(mem.backgroundPreference).toBe('dark');
    expect(mem.approvedDirections).toContain('Noir Luxury Poster');
    expect(mem.notes.some((n) => n.includes('Chose "Noir Luxury Poster" over Pastel Minimal / Kinetic Collage'))).toBe(
      true
    );
    expect(
      mem.notes.some((n) => n.includes('Recently reverted AI edit: "Swapped headline to cursive pink script font"'))
    ).toBe(true);

    const directive = formatTasteMemoryDirective(mem);
    expect(directive).toContain('dark obsidian');
    expect(directive).toContain('Noir Luxury Poster');
    expect(directive).toContain('Recently reverted AI edit');
  });

  it('supports adding custom prefer/avoid rules and removing individual memory items', () => {
    addCustomTasteRule('Always leave 35% negative space', 'prefer');
    addCustomTasteRule('Never use comic sans or neon gradients', 'avoid');

    let mem = loadPersistentTasteMemory();
    expect(mem.notes).toContain('Always leave 35% negative space');
    expect(mem.dislikedStyles).toContain('Never use comic sans or neon gradients');

    const directive = formatTasteMemoryDirective(mem);
    expect(directive).toContain('Always leave 35% negative space');
    expect(directive).toContain('Never use comic sans or neon gradients');

    mem = removeTasteMemoryItem('dislikedStyles', 'Never use comic sans or neon gradients');
    expect(mem.dislikedStyles).not.toContain('Never use comic sans or neon gradients');

    savePersistentTasteMemory({ ...mem, backgroundPreference: 'dark' }, { skipCloudSync: true });
    mem = removeTasteMemoryItem('backgroundPreference');
    expect(mem.backgroundPreference).toBeUndefined();
  });

  it('syncs taste memory to Supabase user_metadata and hydrates back across devices', async () => {
    authMock.getUser.mockResolvedValue({
      data: {
        user: {
          id: 'user-123',
          user_metadata: {
            kreathief_taste_memory: {
              version: 1,
              updatedAt: 9000,
              backgroundPreference: 'dark',
              preferredLayouts: ['Swiss minimal grid'],
              preferredFonts: [],
              dislikedStyles: ['Dislikes neon accents'],
              approvedDirections: ['Monochrome Editorial'],
              notes: ['Synced from desktop'],
            },
          },
        },
      },
    });
    authMock.updateUser.mockResolvedValue({ error: null });

    addCustomTasteRule('Keep mobile titles concise', 'prefer');
    const synced = await syncTasteMemoryToCloud();
    expect(synced).toBe(true);
    expect(authMock.updateUser).toHaveBeenCalledWith({
      data: {
        kreathief_taste_memory: expect.objectContaining({
          notes: expect.arrayContaining(['Keep mobile titles concise']),
        }),
      },
    });

    const hydrated = await hydrateTasteMemoryFromCloud();
    expect(hydrated.preferredLayouts).toContain('Swiss minimal grid');
    expect(hydrated.dislikedStyles).toContain('Dislikes neon accents');
    expect(hydrated.notes).toContain('Synced from desktop');
    expect(hydrated.notes).toContain('Keep mobile titles concise');

    // Second sync with unchanged memory must be deduplicated without another auth.updateUser call
    authMock.updateUser.mockClear();
    const dedupedSync = await syncTasteMemoryToCloud();
    expect(dedupedSync).toBe(true);
    expect(authMock.updateUser).not.toHaveBeenCalled();

    // Repeated reads hit in-memory cache without re-parsing localStorage
    const getItemSpy = vi.spyOn(Storage.prototype, 'getItem');
    const cached1 = loadPersistentTasteMemory();
    const cached2 = loadPersistentTasteMemory();
    expect(cached1.notes).toContain('Synced from desktop');
    expect(cached2.notes).toContain('Synced from desktop');
    expect(getItemSpy).not.toHaveBeenCalled();
    getItemSpy.mockRestore();
  });
});
