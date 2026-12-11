import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

const { supabaseMock, authSessionMock } = vi.hoisted(() => {
  const upsert = vi.fn();
  const maybeSingle = vi.fn();
  const eq = vi.fn(() => ({ maybeSingle }));
  const select = vi.fn(() => ({ eq }));
  const from = vi.fn(() => ({ upsert, select }));
  const getSession = vi.fn();
  return {
    supabaseMock: { db: { from }, upsert, select, eq, maybeSingle, from },
    authSessionMock: { getSession },
  };
});

vi.mock('../../../lib/supabase/client', () => ({ db: supabaseMock.db, supabase: supabaseMock.db }));
vi.mock('../../../services/authService', () => ({ authService: authSessionMock }));
vi.mock('../../../lib/supabase/adapters', () => ({
  toDbJson: (x: any) => x,
  toDbProjectState: (x: any) => x,
  toDbCanvasSize: (x: any) => x,
  toDbCanvasFilters: (x: any) => x,
  fromDbProjectState: (x: any) => x,
}));

import { storageService } from '../../../services/storageService';
import type { Project } from '../../../types';

const svc = storageService as any;

const ORIG_LOCATION = window.location;
const forceProdHost = () =>
  Object.defineProperty(window, 'location', {
    configurable: true,
    writable: true,
    value: { hostname: 'app.kreathief.com' },
  });

const makeProject = (id: string, overrides: Partial<Project> = {}): Project =>
  ({
    id,
    name: `Project ${id}`,
    updatedAt: 1000,
    state: {
      artboards: [],
      canvasBackgroundColor: '#ffffff',
      canvasFilters: {},
      canvasSize: { width: 1080, height: 1080, name: 'Square' },
    },
    ...overrides,
  }) as unknown as Project;

describe('storageService P0/P1 hardening (Items 3, 7, 8)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    svc.isOnline = true;
    svc.isSyncing = false;
    svc.pendingChanges = new Map();
    svc.syncConflict = null;
    svc.forceOverwriteIds = new Set();
    svc._projectsCache = null;
    supabaseMock.upsert.mockResolvedValue({ error: null });
    supabaseMock.maybeSingle.mockResolvedValue({ data: null, error: null });
    authSessionMock.getSession.mockResolvedValue({
      id: '11111111-1111-1111-1111-111111111111',
      email: 'creator@kreathief.com',
      name: 'Creator',
      plan: 'free',
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    Object.defineProperty(window, 'location', { configurable: true, writable: true, value: ORIG_LOCATION });
  });

  it('Item 3: supports unlimited projects across Starter, Pro, and Team plans', async () => {
    forceProdHost();
    const tenExisting = Array.from({ length: 10 }, (_, i) => makeProject(`proj-${i}`));
    vi.spyOn(svc, 'getAllProjects').mockResolvedValue(tenExisting);
    vi.spyOn(svc, 'persistPendingChanges').mockResolvedValue(undefined);
    vi.spyOn(svc, 'setConnectionStatus').mockImplementation(() => {});

    // Starter (free) plan supports unlimited canvas projects per config/plans.ts
    await expect(storageService.saveProject(makeProject('proj-11'))).resolves.toBeUndefined();
    expect(supabaseMock.upsert).toHaveBeenCalledTimes(1);

    // Pro plan allowed beyond 10 projects
    authSessionMock.getSession.mockResolvedValue({
      id: '11111111-1111-1111-1111-111111111111',
      email: 'pro@kreathief.com',
      name: 'Pro Creator',
      plan: 'pro',
    });
    await expect(storageService.saveProject(makeProject('proj-12'))).resolves.toBeUndefined();
    expect(supabaseMock.upsert).toHaveBeenCalledTimes(2);

    // Team plan allowed beyond 10 projects
    authSessionMock.getSession.mockResolvedValue({
      id: '11111111-1111-1111-1111-111111111111',
      email: 'team@kreathief.com',
      name: 'Team Creator',
      plan: 'team',
    });
    await expect(storageService.saveProject(makeProject('proj-13'))).resolves.toBeUndefined();
    expect(supabaseMock.upsert).toHaveBeenCalledTimes(3);
  });

  it('Item 7a: preserves pending offline edits when getUserId() is transiently null at startup', async () => {
    authSessionMock.getSession.mockResolvedValue(null);
    svc.pendingChanges.set('offline-proj-1', {
      id: 'op-1',
      projectId: 'offline-proj-1',
      operation: 'update',
      timestamp: Date.now(),
      retryCount: 0,
    });
    const persistSpy = vi.spyOn(svc, 'persistPendingChanges').mockResolvedValue(undefined);

    await svc.syncOfflineChanges();

    expect(svc.pendingChanges.has('offline-proj-1')).toBe(true);
    expect(svc.pendingChanges.size).toBe(1);
    expect(persistSpy).not.toHaveBeenCalled();
  });

  it('Item 7b: never drops conflicted offline edits across repeated sync attempts until user resolves conflict', async () => {
    const project = makeProject('11111111-2222-3333-4444-555555555555', { updatedAt: 1000 });
    vi.spyOn(svc, 'getProjectFromIndexedDB').mockResolvedValue(project);
    vi.spyOn(svc, 'persistPendingChanges').mockResolvedValue(undefined);
    vi.spyOn(svc, 'showToast').mockImplementation(() => {});

    // Cloud has a newer timestamp (> local + 5000ms) -> triggers Sync conflict detected
    supabaseMock.maybeSingle.mockResolvedValue({
      data: {
        id: project.id,
        name: project.name,
        updated_at: new Date(50_000).toISOString(),
        state: project.state,
      },
      error: null,
    });

    svc.pendingChanges.set(project.id, {
      id: 'op-conflict',
      projectId: project.id,
      operation: 'update',
      timestamp: Date.now(),
      retryCount: 5, // Even if retryCount were already at the cap
    });

    // Run sync multiple times -- conflicted op MUST stay preserved and paused, NEVER deleted
    await svc.syncOfflineChanges();
    await svc.syncOfflineChanges();

    expect(svc.pendingChanges.has(project.id)).toBe(true);
    expect(svc.pendingChanges.get(project.id).conflicted).toBe(true);
    expect(storageService.getSyncConflict()?.projectId).toBe(project.id);

    // Resolving with keep_local clears conflict and pushes to Supabase
    await storageService.resolveSyncConflict('keep_local');
    expect(supabaseMock.upsert).toHaveBeenCalledTimes(1);
    expect(svc.pendingChanges.has(project.id)).toBe(false);
    expect(storageService.getSyncConflict()).toBeNull();
  });

  it('Item 7c: does not overwrite is_public: false on save when project.isPublic is unspecified', async () => {
    vi.spyOn(svc, 'getAllProjects').mockResolvedValue([]);
    vi.spyOn(svc, 'persistPendingChanges').mockResolvedValue(undefined);
    vi.spyOn(svc, 'setConnectionStatus').mockImplementation(() => {});

    await storageService.saveProject(makeProject('p-public-keep'));
    const firstPayload = supabaseMock.upsert.mock.calls[0][0];
    expect('is_public' in firstPayload).toBe(false);

    await storageService.saveProject(makeProject('p-public-explicit', { isPublic: true }));
    const secondPayload = supabaseMock.upsert.mock.calls[1][0];
    expect(secondPayload.is_public).toBe(true);
  });

  it('Item 7d: migrates legacy kreathief_projects only once and never overwrites newer projects', async () => {
    const legacyOlder = makeProject('proj-existing', { name: 'Stale Legacy Name', updatedAt: 100 });
    const legacyNew = makeProject('proj-legacy-only', { name: 'Legacy Only', updatedAt: 500 });
    localStorage.setItem('kreathief_projects', JSON.stringify([legacyOlder, legacyNew]));

    const existingNewer = makeProject('proj-existing', { name: 'Fresh Cloud Name', updatedAt: 9999 });
    vi.spyOn(storageService, 'getProject').mockImplementation(async (id: string) =>
      id === 'proj-existing' ? existingNewer : undefined
    );
    const saveSpy = vi.spyOn(storageService, 'saveProject').mockResolvedValue(undefined);

    await storageService.migrateFromLocalStorage();

    expect(saveSpy).toHaveBeenCalledTimes(1);
    expect(saveSpy).toHaveBeenCalledWith(expect.objectContaining({ id: 'proj-legacy-only' }));
    expect(localStorage.getItem('kreathief_projects')).toBeNull();
    expect(localStorage.getItem('kreathief_projects_migrated_v1')).toBe('true');

    // Second call (simulating reload) does nothing even if legacy key is somehow absent or re-checked
    saveSpy.mockClear();
    await storageService.migrateFromLocalStorage();
    expect(saveSpy).not.toHaveBeenCalled();
  });

  it('Item 8: cacheAsset awaits fetch() OUTSIDE IndexedDB transactions so no TransactionInactiveError occurs', async () => {
    let txCounter = 0;
    const txStates = new Map<number, { mode: IDBTransactionMode; active: boolean }>();
    const storedRecords = new Map<string, any>();

    vi.spyOn(svc, 'getStore').mockImplementation(async (_name: string, mode: IDBTransactionMode = 'readonly') => {
      const txId = ++txCounter;
      txStates.set(txId, { mode, active: true });
      return {
        get: (key: string) => {
          const req: any = {};
          queueMicrotask(() => {
            req.result = storedRecords.get(key);
            req.onsuccess?.();
            // Simulate browser IDB auto-commit immediately after the request completes
            txStates.get(txId)!.active = false;
          });
          return req;
        },
        put: (item: any) => {
          const state = txStates.get(txId)!;
          if (!state.active) {
            throw new DOMException('Transaction has already finished', 'TransactionInactiveError');
          }
          if (state.mode !== 'readwrite') {
            throw new DOMException('ReadOnlyError', 'ReadOnlyError');
          }
          const req: any = {};
          queueMicrotask(() => {
            storedRecords.set(item.id, item);
            req.onsuccess?.();
            state.active = false;
          });
          return req;
        },
      } as any;
    });

    const blobData = new Blob(['fake-image-bytes'], { type: 'image/png' });
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async () => {
        // Every open transaction MUST already be committed/inactive during network fetch
        await new Promise((r) => setTimeout(r, 10));
        return { ok: true, blob: async () => blobData };
      })
    );
    const createObjectUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:cached-asset-1');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    const resultUrl = await storageService.cacheAsset('https://cdn.example.com/photo.png');

    expect(resultUrl).toBe('blob:cached-asset-1');
    expect(txCounter).toBe(2); // 1 readonly lookup + 1 fresh readwrite put after fetch!
    expect(txStates.get(1)?.mode).toBe('readonly');
    expect(txStates.get(2)?.mode).toBe('readwrite');
    expect(storedRecords.size).toBe(1);
    expect(createObjectUrlSpy).toHaveBeenCalledTimes(1);
  });

  it('Item 9a: auto-adopts newer cloud project over empty Restored Session shell on login sync without raising conflict', async () => {
    const emptyRestored = makeProject('22222222-3333-4444-5555-666666666666', {
      name: 'Restored Session',
      updatedAt: 1000,
      state: {
        artboards: [{ id: 'a1', name: 'Artboard 1', x: 0, y: 0, width: 1080, height: 1080, layers: [] }],
        canvasBackgroundColor: '#ffffff',
        canvasFilters: {} as any,
        canvasSize: { width: 1080, height: 1080, name: 'Square' },
      },
    });
    const cloudArtboards = [
      {
        id: 'a1',
        name: 'Artboard 1',
        x: 0,
        y: 0,
        width: 1080,
        height: 1080,
        layers: [{ id: 'layer-1', type: 'text', name: 'Hero', x: 100, y: 100, width: 400, height: 80, text: 'LAUNCH' }],
      },
    ];
    vi.spyOn(svc, 'getProjectFromIndexedDB').mockResolvedValue(emptyRestored);
    const saveIdbSpy = vi.spyOn(svc, 'saveProjectIndexedDB').mockResolvedValue(undefined);
    vi.spyOn(svc, 'persistPendingChanges').mockResolvedValue(undefined);
    const resolvedListener = vi.fn();
    const unsub = storageService.onSyncConflictResolved(resolvedListener);

    supabaseMock.maybeSingle.mockResolvedValue({
      data: {
        id: emptyRestored.id,
        name: 'Real Cloud Flyer',
        updated_at: new Date(80_000).toISOString(),
        state: { artboards: cloudArtboards },
        canvas_size: { width: 1080, height: 1080, name: 'Square' },
        background_color: '#111111',
      },
      error: null,
    });

    svc.pendingChanges.set(emptyRestored.id, {
      id: 'op-restored',
      projectId: emptyRestored.id,
      operation: 'update',
      timestamp: Date.now(),
      retryCount: 0,
    });

    await svc.syncOfflineChanges();
    unsub();

    expect(storageService.getSyncConflict()).toBeNull();
    expect(svc.pendingChanges.has(emptyRestored.id)).toBe(false);
    expect(saveIdbSpy).toHaveBeenCalledWith(expect.objectContaining({ name: 'Real Cloud Flyer' }));
    expect(resolvedListener).toHaveBeenCalledWith(expect.objectContaining({ name: 'Real Cloud Flyer' }));
  });

  it('Item 9b: real Restored Session divergence shows cloud title, reloads editor on Use Cloud, and preserves title on Keep Local', async () => {
    const editedRestored = makeProject('33333333-4444-5555-6666-777777777777', {
      name: 'Restored Session',
      updatedAt: 1000,
      state: {
        artboards: [
          {
            id: 'a1',
            name: 'Artboard 1',
            x: 0,
            y: 0,
            width: 1080,
            height: 1080,
            layers: [
              {
                id: 'local-edit',
                type: 'text',
                name: 'Draft',
                x: 50,
                y: 50,
                width: 200,
                height: 40,
                text: 'LOCAL',
              } as any,
            ],
          },
        ],
        canvasBackgroundColor: '#ffffff',
        canvasFilters: {} as any,
        canvasSize: { width: 1080, height: 1080, name: 'Square' },
      },
    });
    vi.spyOn(svc, 'getProjectFromIndexedDB').mockResolvedValue(editedRestored);
    vi.spyOn(svc, 'saveProjectIndexedDB').mockResolvedValue(undefined);
    vi.spyOn(svc, 'getSessionMirror').mockResolvedValue(null);
    vi.spyOn(svc, 'persistPendingChanges').mockResolvedValue(undefined);
    vi.spyOn(svc, 'showToast').mockImplementation(() => {});

    supabaseMock.maybeSingle.mockResolvedValue({
      data: {
        id: editedRestored.id,
        name: 'Summer Drop Poster',
        updated_at: new Date(90_000).toISOString(),
        state: {
          artboards: [
            {
              id: 'a1',
              name: 'Artboard 1',
              x: 0,
              y: 0,
              width: 1080,
              height: 1080,
              layers: [
                { id: 'cloud-edit', type: 'text', name: 'Cloud', x: 50, y: 50, width: 200, height: 40, text: 'CLOUD' },
              ],
            },
          ],
        },
        canvas_size: { width: 1080, height: 1080, name: 'Square' },
        background_color: '#0a0a0c',
      },
      error: null,
    });

    svc.pendingChanges.set(editedRestored.id, {
      id: 'op-diverged',
      projectId: editedRestored.id,
      operation: 'update',
      timestamp: Date.now(),
      retryCount: 0,
    });

    await svc.syncOfflineChanges();
    expect(storageService.getSyncConflict()?.projectName).toBe('Summer Drop Poster');

    // Keeping local overwrites cloud while preserving "Summer Drop Poster" instead of overwriting with "Restored Session"
    await storageService.resolveSyncConflict('keep_local');
    expect(supabaseMock.upsert).toHaveBeenCalledWith(expect.objectContaining({ name: 'Summer Drop Poster' }), {
      onConflict: 'id',
    });
    expect(storageService.getSyncConflict()).toBeNull();

    // Now simulate Use Cloud resolution notifying open editor listener
    svc.pendingChanges.set(editedRestored.id, {
      id: 'op-diverged-2',
      projectId: editedRestored.id,
      operation: 'update',
      timestamp: Date.now(),
      retryCount: 0,
    });
    await svc.syncOfflineChanges();
    const onResolved = vi.fn();
    const unsub = storageService.onSyncConflictResolved(onResolved);
    await storageService.resolveSyncConflict('use_cloud');
    unsub();

    expect(onResolved).toHaveBeenCalledWith(
      expect.objectContaining({ id: editedRestored.id, name: 'Summer Drop Poster' })
    );
    expect(storageService.getSyncConflict()).toBeNull();
  });
});
