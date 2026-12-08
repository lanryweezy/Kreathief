import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  ArtboardSyncEngine,
  applySyncOps,
  diffArtboards,
  isDocumentReplacement,
  mergeArtboardsThreeWay,
  type SyncOp,
} from '../../services/collaborationSync';
import type { Artboard, Layer } from '../../types';

const layer = (id: string, extra: Record<string, unknown> = {}): Layer =>
  ({ id, type: 'rectangle', x: 0, y: 0, width: 100, height: 100, color: '#000000', ...extra }) as unknown as Layer;

const board = (id: string, layers: Layer[], extra: Record<string, unknown> = {}): Artboard =>
  ({ id, name: id, x: 0, y: 0, width: 1080, height: 1080, layers, ...extra }) as unknown as Artboard;

const roundTrip = (prev: Artboard[], next: Artboard[]) => applySyncOps(prev, diffArtboards(prev, next));

describe('collaborationSync: diff + apply round trip', () => {
  it('reproduces creates, updates, deletes, reorders, and artboard changes exactly', () => {
    const prev = [board('ab1', [layer('a'), layer('b'), layer('c')]), board('ab2', [layer('d')]), board('ab3', [])];
    const next = [
      board('ab2', [layer('d', { color: '#ff0000' })], { name: 'Renamed' }),
      board('ab1', [layer('c'), layer('new1', { x: 40 }), layer('a', { x: 10, y: 20 })]),
      board('ab4', [layer('e')]),
    ];
    expect(roundTrip(prev, next)).toEqual(next);
  });

  it('places created items correctly when deletions shift indices (no reorder needed)', () => {
    const prevBoards = [board('x', []), board('y', [])];
    const nextBoards = [board('y', []), board('z', [])];
    expect(roundTrip(prevBoards, nextBoards).map((a) => a.id)).toEqual(['y', 'z']);

    const prevLayers = [board('ab1', [layer('x'), layer('y')])];
    const nextLayers = [board('ab1', [layer('y'), layer('z')])];
    expect(roundTrip(prevLayers, nextLayers)[0]!.layers.map((l) => l.id)).toEqual(['y', 'z']);
  });

  it('emits nothing for identical references and skips transient keys', () => {
    const shared = [board('ab1', [layer('a')])];
    expect(diffArtboards(shared, shared)).toEqual([]);

    const dirtyOnly = [board('ab1', [{ ...layer('a'), dirty: true } as unknown as Layer])];
    expect(diffArtboards(shared, dirtyOnly)).toEqual([]);
  });

  it('removes unset properties on update', () => {
    const prev = [board('ab1', [layer('a', { shadow: { blur: 4 } })])];
    const next = [board('ab1', [layer('a')])];
    const ops = diffArtboards(prev, next);
    expect(ops).toEqual([expect.objectContaining({ type: 'update', layerId: 'a', unset: ['shadow'] })]);
    expect(applySyncOps(prev, ops)[0]!.layers[0]).not.toHaveProperty('shadow');
  });

  it("converges two replicas that exchange each other's diffs on disjoint edits", () => {
    const base = [board('ab1', [layer('a'), layer('b')])];
    const localNext = [board('ab1', [layer('a', { x: 50 }), layer('b')])];
    const remoteNext = [board('ab1', [layer('a'), layer('b', { color: '#00ff00' }), layer('c')])];

    const localOps = diffArtboards(base, localNext);
    const remoteOps = diffArtboards(base, remoteNext);

    const replicaA = applySyncOps(localNext, remoteOps);
    const replicaB = applySyncOps(remoteNext, localOps);
    expect(replicaA).toEqual(replicaB);
    expect(replicaA[0]!.layers.map((l) => l.id)).toEqual(['a', 'b', 'c']);
  });
});

describe('collaborationSync: applySyncOps safety', () => {
  it('never writes into the wrong artboard when artboardId is present', () => {
    const doc = [board('ab1', [layer('a')]), board('ab2', [])];
    const ops: SyncOp[] = [{ type: 'create', artboardId: 'ab2', layerId: 'x', index: 0, data: layer('x') }];
    const next = applySyncOps(doc, ops, { fallbackArtboardId: 'ab1' });
    expect(next[0]!.layers.map((l) => l.id)).toEqual(['a']);
    expect(next[1]!.layers.map((l) => l.id)).toEqual(['x']);
  });

  it('resolves legacy ops without artboardId by locating the layer', () => {
    const doc = [board('ab1', []), board('ab2', [layer('a')])];
    const next = applySyncOps(doc, [{ type: 'update', artboardId: '', layerId: 'a', data: { x: 99 } }]);
    expect((next[1]!.layers[0] as any).x).toBe(99);
  });

  it('respects skipLayerIds for layers this session is manipulating', () => {
    const doc = [board('ab1', [layer('a'), layer('b')])];
    const ops: SyncOp[] = [
      { type: 'update', artboardId: 'ab1', layerId: 'a', data: { x: 500 } },
      { type: 'delete', artboardId: 'ab1', layerId: 'b' },
    ];
    const next = applySyncOps(doc, ops, { skipLayerIds: new Set(['a', 'b']) });
    expect(next).toBe(doc);
  });

  it('applies reorder ops and keeps unknown layers at the end', () => {
    const doc = [board('ab1', [layer('a'), layer('b'), layer('c')])];
    const next = applySyncOps(doc, [{ type: 'reorder', artboardId: 'ab1', data: { order: ['c', 'a'] } }]);
    expect(next[0]!.layers.map((l) => l.id)).toEqual(['c', 'a', 'b']);
  });
});

describe('collaborationSync: three-way merge', () => {
  it('keeps both sides when they changed different properties of the same layer', () => {
    const base = [board('ab1', [layer('a', { x: 0, color: '#000000' })])];
    const local = [board('ab1', [layer('a', { x: 0, color: '#0000ff' })])];
    const remote = [board('ab1', [layer('a', { x: 100, color: '#000000' })])];
    const merged = mergeArtboardsThreeWay(base, local, remote);
    expect(merged[0]!.layers[0]).toMatchObject({ x: 100, color: '#0000ff' });
  });

  it('honours deletes on either side and keeps creations from both sides', () => {
    const base = [board('ab1', [layer('a'), layer('b')])];
    const local = [board('ab1', [layer('a'), layer('localNew')])]; // deleted b
    const remote = [board('ab1', [layer('a'), layer('b'), layer('remoteNew')])];
    const merged = mergeArtboardsThreeWay(base, local, remote);
    expect(merged[0]!.layers.map((l) => l.id).sort()).toEqual(['a', 'localNew', 'remoteNew']);
  });

  it('local wins when both sides edited the same property', () => {
    const base = [board('ab1', [layer('a', { x: 0 })])];
    const merged = mergeArtboardsThreeWay(
      base,
      [board('ab1', [layer('a', { x: 1 })])],
      [board('ab1', [layer('a', { x: 2 })])]
    );
    expect((merged[0]!.layers[0] as any).x).toBe(1);
  });

  it('without a base performs a local-wins union that drops nothing', () => {
    const merged = mergeArtboardsThreeWay(
      null,
      [board('ab1', [layer('a', { x: 1 })])],
      [board('ab1', [layer('a', { x: 2 }), layer('b')]), board('ab2', [])]
    );
    expect(merged.map((a) => a.id)).toEqual(['ab1', 'ab2']);
    expect(merged[0]!.layers.map((l) => l.id)).toEqual(['a', 'b']);
    expect((merged[0]!.layers[0] as any).x).toBe(1);
  });
});

describe('collaborationSync: ArtboardSyncEngine', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  const makeEngine = (initial: Artboard[], live = true) => {
    let doc = initial;
    const broadcast = vi.fn();
    const engine = new ArtboardSyncEngine({
      getArtboards: () => doc,
      commitRemoteArtboards: (next) => {
        doc = next;
        engine.notifyLocalChange(); // mimics the store subscription firing synchronously
      },
      isLive: () => live,
      broadcast,
      flushDelayMs: 10,
    });
    return {
      engine,
      broadcast,
      setDoc: (next: Artboard[]) => {
        doc = next;
        engine.notifyLocalChange();
      },
      getDoc: () => doc,
    };
  };

  it('coalesces a burst of local edits into one broadcast batch', () => {
    vi.useFakeTimers();
    const { engine, broadcast, setDoc } = makeEngine([board('ab1', [layer('a')])]);
    engine.rebaseline();
    setDoc([board('ab1', [layer('a', { x: 1 })])]);
    setDoc([board('ab1', [layer('a', { x: 2 })])]);
    setDoc([board('ab1', [layer('a', { x: 3 }), layer('b')])]);
    vi.advanceTimersByTime(20);
    expect(broadcast).toHaveBeenCalledTimes(1);
    const ops = broadcast.mock.calls[0]![0] as SyncOp[];
    expect(ops).toEqual([
      expect.objectContaining({ type: 'update', layerId: 'a', data: { x: 3 } }),
      expect.objectContaining({ type: 'create', layerId: 'b' }),
    ]);
  });

  it('never echoes remote changes back into the room', () => {
    vi.useFakeTimers();
    const { engine, broadcast, getDoc } = makeEngine([board('ab1', [layer('a')])]);
    engine.rebaseline();
    engine.applyRemote((current) =>
      applySyncOps(current, [{ type: 'update', artboardId: 'ab1', layerId: 'a', data: { x: 77 } }])
    );
    vi.advanceTimersByTime(50);
    expect((getDoc()[0]!.layers[0] as any).x).toBe(77);
    expect(broadcast).not.toHaveBeenCalled();
  });

  it('flushes pending local edits before applying a remote change', () => {
    vi.useFakeTimers();
    const { engine, broadcast, setDoc } = makeEngine([board('ab1', [layer('a')])]);
    engine.rebaseline();
    setDoc([board('ab1', [layer('a', { color: '#ff0000' })])]);
    engine.applyRemote((current) =>
      applySyncOps(current, [{ type: 'update', artboardId: 'ab1', layerId: 'a', data: { x: 5 } }])
    );
    expect(broadcast).toHaveBeenCalledTimes(1);
    expect(broadcast.mock.calls[0]![0]).toEqual([
      expect.objectContaining({ type: 'update', layerId: 'a', data: { color: '#ff0000' } }),
    ]);
  });

  it('does not broadcast project loads (document replacement) or while not live', () => {
    vi.useFakeTimers();
    const live = makeEngine([board('default', [])]);
    live.engine.rebaseline();
    live.setDoc([board('loaded-ab', [layer('a')])]);
    vi.advanceTimersByTime(20);
    expect(live.broadcast).not.toHaveBeenCalled();
    expect(isDocumentReplacement([board('x', [])], [board('y', [])])).toBe(true);

    const offline = makeEngine([board('ab1', [layer('a')])], false);
    offline.engine.rebaseline();
    offline.setDoc([board('ab1', [layer('a', { x: 9 })])]);
    vi.advanceTimersByTime(20);
    expect(offline.broadcast).not.toHaveBeenCalled();
  });
});
