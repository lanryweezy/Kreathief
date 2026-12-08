/**
 * Optimistic concurrency for cloud saves: a stale writer must merge, never overwrite.
 * The fake `projects` table enforces the `updated_at` precondition exactly like PostgREST
 * `.update().eq('id').eq('updated_at', token).select()` (0 rows returned on mismatch).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

const fakeDb = vi.hoisted(() => {
  const state: { row: any | null; updateCalls: number; upsertCalls: number } = {
    row: null,
    updateCalls: 0,
    upsertCalls: 0,
  };
  const from = vi.fn(() => ({
    select: () => ({
      eq: () => ({
        maybeSingle: async () => ({ data: state.row ? structuredClone(state.row) : null, error: null }),
      }),
    }),
    update: (fields: any) => ({
      eq: () => ({
        eq: (_col: string, token: string) => ({
          select: async () => {
            state.updateCalls += 1;
            if (!state.row || state.row.updated_at !== token) {
              return { data: [], error: null };
            }
            state.row = { ...state.row, ...structuredClone(fields) };
            return { data: [{ updated_at: state.row.updated_at }], error: null };
          },
        }),
      }),
    }),
    upsert: async (payload: any) => {
      state.upsertCalls += 1;
      state.row = structuredClone(payload);
      return { error: null };
    },
  }));
  return { state, client: { from } };
});

vi.mock('../../../lib/supabase/client', () => ({
  db: fakeDb.client,
  supabase: fakeDb.client,
  isSupabaseConfigured: true,
}));

import { storageService } from '../../../services/storageService';
import type { Project } from '../../../types';

const layer = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  type: 'rectangle',
  x: 0,
  y: 0,
  width: 100,
  height: 100,
  color: '#000000',
  ...extra,
});

const projectWith = (artboards: any[]): Project =>
  ({
    id: 'proj-occ',
    name: 'Concurrent Project',
    updatedAt: Date.now(),
    state: {
      artboards,
      canvasBackgroundColor: '#ffffff',
      canvasFilters: {},
      canvasSize: { width: 1080, height: 1080 },
    },
  }) as unknown as Project;

describe('storageService optimistic concurrency + per-layer merge', () => {
  beforeEach(() => {
    fakeDb.state.row = null;
    fakeDb.state.updateCalls = 0;
    fakeDb.state.upsertCalls = 0;
    (storageService as any).cloudRevisions.clear();
  });

  it("merges a concurrent writer's changes instead of overwriting them", async () => {
    const R1 = '2026-12-08T10:00:00.000Z';
    const baseArtboards = [{ id: 'ab1', name: 'A', layers: [layer('a'), layer('b')] }];
    // This session loaded revision R1.
    (storageService as any).rememberCloudRevision('proj-occ', R1, structuredClone(baseArtboards), true);

    // Collaborator saved first: moved `a`, added `c` -> revision R2.
    fakeDb.state.row = {
      id: 'proj-occ',
      updated_at: '2026-12-08T10:00:05.000Z',
      state: { artboards: [{ id: 'ab1', name: 'A', layers: [layer('a', { x: 100 }), layer('b'), layer('c')] }] },
    };

    const merged = vi.fn();
    const unsubscribe = storageService.onProjectMerged(merged);

    // Local edits made against R1: recolor `a`, delete `b`.
    const local = projectWith([{ id: 'ab1', name: 'A', layers: [layer('a', { color: '#0000ff' })] }]);
    const result = await (storageService as any).writeProjectWithConcurrencyControl(local, 'user-1');
    unsubscribe();

    expect(result.error).toBeNull();
    expect(fakeDb.state.upsertCalls).toBe(0); // never a blind overwrite
    expect(fakeDb.state.updateCalls).toBe(2); // stale precondition, then merged retry

    const saved = fakeDb.state.row.state.artboards[0].layers;
    expect(saved.map((l: any) => l.id).sort()).toEqual(['a', 'c']);
    expect(saved.find((l: any) => l.id === 'a')).toMatchObject({ x: 100, color: '#0000ff' });

    expect(merged).toHaveBeenCalledWith(expect.objectContaining({ projectId: 'proj-occ' }));
  });

  it('writes directly when the observed revision is still current', async () => {
    const R1 = '2026-12-08T11:00:00.000Z';
    const artboards = [{ id: 'ab1', name: 'A', layers: [layer('a')] }];
    (storageService as any).rememberCloudRevision('proj-occ', R1, structuredClone(artboards), true);
    fakeDb.state.row = { id: 'proj-occ', updated_at: R1, state: { artboards } };

    const local = projectWith([{ id: 'ab1', name: 'A', layers: [layer('a', { x: 7 })] }]);
    const result = await (storageService as any).writeProjectWithConcurrencyControl(local, 'user-1');

    expect(result.error).toBeNull();
    expect(fakeDb.state.updateCalls).toBe(1);
    expect(fakeDb.state.row.state.artboards[0].layers[0].x).toBe(7);
    expect(fakeDb.state.row.updated_at).not.toBe(R1); // fresh token for the next conditional write
  });

  it('creates the row when it does not exist yet', async () => {
    const local = projectWith([{ id: 'ab1', name: 'A', layers: [layer('a')] }]);
    const result = await (storageService as any).writeProjectWithConcurrencyControl(local, 'user-1');
    expect(result.error).toBeNull();
    expect(fakeDb.state.upsertCalls).toBe(1);
    expect(fakeDb.state.row.user_id).toBe('user-1');
  });

  it('without an observed revision merges as a union so cloud-only layers survive', async () => {
    fakeDb.state.row = {
      id: 'proj-occ',
      updated_at: '2026-12-08T12:00:00.000Z',
      state: { artboards: [{ id: 'ab1', name: 'A', layers: [layer('cloudOnly')] }] },
    };
    const local = projectWith([{ id: 'ab1', name: 'A', layers: [layer('localOnly')] }]);
    const result = await (storageService as any).writeProjectWithConcurrencyControl(local, 'user-1');
    expect(result.error).toBeNull();
    expect(fakeDb.state.row.state.artboards[0].layers.map((l: any) => l.id).sort()).toEqual(['cloudOnly', 'localOnly']);
  });
});
