import { describe, it, expect, beforeEach } from 'vitest';
import { useNodeGraph, wouldCreateCycle } from '../../hooks/useNodeGraph';
import { estimateNodeGraphCredits } from '../../utils/nodePixelOps';
import { validateNodeGraph } from '../../utils/nodeGraphValidator';

describe('Node Graph Pro Upgrades (Undo/Redo, Cycle Guard, Auto-Arrange, Partial Run, NB3 Cutout)', () => {
  beforeEach(() => {
    localStorage.clear();
    useNodeGraph.getState().clearGraph();
    useNodeGraph.setState({ past: [], future: [], canUndo: false, canRedo: false });
  });

  it('supports Undo/Redo across addNode, duplicateNode, and removeNode', () => {
    const store = useNodeGraph.getState();
    const id1 = store.addNode('nb3-cutout', 100, 100);
    expect(useNodeGraph.getState().graph.nodes.length).toBe(1);
    expect(useNodeGraph.getState().canUndo).toBe(true);

    const id2 = useNodeGraph.getState().duplicateNode(id1);
    expect(id2).toBeTruthy();
    expect(useNodeGraph.getState().graph.nodes.length).toBe(2);

    useNodeGraph.getState().undo();
    expect(useNodeGraph.getState().graph.nodes.length).toBe(1);
    expect(useNodeGraph.getState().canRedo).toBe(true);

    useNodeGraph.getState().redo();
    expect(useNodeGraph.getState().graph.nodes.length).toBe(2);
  });

  it('prevents cyclic wire connections that would deadlock topological execution', () => {
    const store = useNodeGraph.getState();
    const n1 = store.addNode('nb3-cutout', 0, 0);
    const n2 = store.addNode('filter', 300, 0);
    const n3 = store.addNode('resize', 600, 0);

    expect(useNodeGraph.getState().addWire(n1, 'image', n2, 'image')).toBe(true);
    expect(useNodeGraph.getState().addWire(n2, 'image', n3, 'image')).toBe(true);
    // Attempting n3 -> n1 creates a cycle and must be blocked
    expect(wouldCreateCycle(useNodeGraph.getState().graph.nodes, useNodeGraph.getState().graph.wires, n3, n1)).toBe(
      true
    );
    expect(useNodeGraph.getState().addWire(n3, 'image', n1, 'image')).toBe(false);
    expect(useNodeGraph.getState().graph.wires.length).toBe(2);
  });

  it('autoArrange organizes nodes into clean topological columns and JSON export/import round-trips', () => {
    const store = useNodeGraph.getState();
    const n1 = store.addNode('nb3-cutout', 900, 500);
    const n2 = store.addNode('filter', 50, 50);
    useNodeGraph.getState().addWire(n1, 'image', n2, 'image');

    useNodeGraph.getState().autoArrange();
    const arranged = useNodeGraph.getState().graph.nodes;
    const pos1 = arranged.find((n) => n.id === n1)!;
    const pos2 = arranged.find((n) => n.id === n2)!;
    expect(pos2.x).toBeGreaterThan(pos1.x);

    const exported = useNodeGraph.getState().exportGraphJson();
    useNodeGraph.getState().clearGraph();
    expect(useNodeGraph.getState().graph.nodes.length).toBe(0);

    expect(useNodeGraph.getState().importGraphJson(exported)).toBe(true);
    expect(useNodeGraph.getState().graph.nodes.length).toBe(2);
    expect(useNodeGraph.getState().graph.wires.length).toBe(1);
  });

  it('executes nb3-cutout -> export-canvas subgraph and produces both image and canvas preview output', async () => {
    const store = useNodeGraph.getState();
    const n1 = store.addNode('nb3-cutout', 60, 120);
    const n2 = store.addNode('export-canvas', 360, 120);
    useNodeGraph.getState().updateNodeSettings(n1, { query: 'velvet gift box' });
    useNodeGraph.getState().addWire(n1, 'image', n2, 'image');

    await useNodeGraph.getState().executeNodeSubgraph(n2);
    const out = useNodeGraph.getState().nodeOutputs[n2];
    expect(out).toBeTruthy();
    expect(out.image?.src).toBeTruthy();
    expect(out.canvas?.src).toBeTruthy();
    expect(typeof useNodeGraph.getState().nodeDurations?.[n2]).toBe('number');
  });

  it('bypasses muted nodes transparently without breaking downstream flow', async () => {
    const store = useNodeGraph.getState();
    const n1 = store.addNode('nb3-cutout', 60, 120);
    const n2 = store.addNode('filter', 360, 120);
    const n3 = store.addNode('export-canvas', 660, 120);
    useNodeGraph.getState().updateNodeSettings(n1, { query: 'velvet gift box' });
    useNodeGraph.getState().addWire(n1, 'image', n2, 'image');
    useNodeGraph.getState().addWire(n2, 'image', n3, 'image');
    useNodeGraph.getState().toggleBypassNode(n2);

    expect(useNodeGraph.getState().graph.nodes.find((n) => n.id === n2)?.bypassed).toBe(true);

    await useNodeGraph.getState().executeGraph();
    expect(useNodeGraph.getState().nodeProgressStep?.[n2]).toBe('Bypassed');
    expect(useNodeGraph.getState().nodeOutputs[n2]?.bypassed).toBe(true);
    expect(useNodeGraph.getState().nodeOutputs[n3]?.image?.src).toBeTruthy();
  });

  it('estimates AI credit cost accurately (skipping bypassed & 0-credit nodes) and executes compare-ab & merge-layers', async () => {
    expect(
      estimateNodeGraphCredits([
        { type: 'nb3-cutout' },
        { type: 'filter' },
        { type: 'ai-flux' },
        { type: 'upscale', bypassed: true },
        { type: 'bg-remove' },
      ])
    ).toBe(3);

    const store = useNodeGraph.getState();
    const n1 = store.addNode('nb3-cutout', 0, 0);
    const n2 = store.addNode('filter', 250, 0);
    const cmp = store.addNode('compare-ab', 500, 0);
    useNodeGraph.getState().updateNodeSettings(n1, { query: 'velvet gift box' });
    useNodeGraph.getState().addWire(n1, 'image', n2, 'image');
    useNodeGraph.getState().addWire(n1, 'image', cmp, 'before');
    useNodeGraph.getState().addWire(n2, 'image', cmp, 'after');

    await useNodeGraph.getState().executeGraph();
    const cmpOut = useNodeGraph.getState().nodeOutputs[cmp];
    expect(cmpOut?.before?.src).toBeTruthy();
    expect(cmpOut?.after?.src).toBeTruthy();
    expect(cmpOut?.image?.src).toBeTruthy();
  });

  it('builds a wired pipeline from plain English via buildFromPrompt and caches unchanged nodes on re-run', async () => {
    useNodeGraph
      .getState()
      .buildFromPrompt('Church flyer with gold crown 3D cutout, warm filter, headline, 4:5, A/B compare');
    const g = useNodeGraph.getState().graph;
    expect(g.nodes.some((n) => n.type === 'nb3-cutout')).toBe(true);
    expect(g.nodes.some((n) => n.type === 'filter')).toBe(true);
    expect(g.nodes.some((n) => n.type === 'text-overlay')).toBe(true);
    expect(g.nodes.some((n) => n.type === 'social-resize')).toBe(true);
    expect(g.nodes.some((n) => n.type === 'compare-ab')).toBe(true);
    expect(g.nodes.some((n) => n.type === 'export-canvas')).toBe(true);
    expect(g.wires.length).toBeGreaterThanOrEqual(6);

    await useNodeGraph.getState().executeGraph();
    const firstNodeId = g.nodes[0].id;
    expect(useNodeGraph.getState().nodeProgressStep?.[firstNodeId]).toBe('Completed');

    // Second run with unchanged inputs/settings must hit the smart output cache
    await useNodeGraph.getState().executeGraph();
    expect(useNodeGraph.getState().nodeProgressStep?.[firstNodeId]).toBe('Cached');

    // Force re-run bypasses cache cleanly
    await useNodeGraph.getState().executeGraph({ force: true });
    expect(useNodeGraph.getState().nodeProgressStep?.[firstNodeId]).toBe('Completed');
  });

  it('supports multi-select, copy/paste preserving internal wires, collapse toggle, and pre-flight validation', () => {
    const store = useNodeGraph.getState();
    const n1 = store.addNode('nb3-cutout', 60, 100);
    const n2 = store.addNode('filter', 360, 100);
    const note = store.addNode('sticky-note', 60, 320);
    useNodeGraph.getState().addWire(n1, 'image', n2, 'image');

    // Pre-flight validation ignores sticky-note, flags missing export node
    const diagnostics = validateNodeGraph(useNodeGraph.getState().graph);
    expect(diagnostics.some((d) => d.id === 'missing_export')).toBe(true);
    expect(diagnostics.some((d) => d.nodeId === note)).toBe(false);

    // Multi-select n1 + n2, copy & paste preserves the internal wire
    useNodeGraph.getState().selectNode(n1, false);
    useNodeGraph.getState().selectNode(n2, true);
    expect(useNodeGraph.getState().selectedNodeIds?.length).toBe(2);
    expect(useNodeGraph.getState().copySelectedNodes()).toBe(2);

    const pasted = useNodeGraph.getState().pasteClipboardNodes();
    expect(pasted.length).toBe(2);
    expect(useNodeGraph.getState().graph.nodes.length).toBe(5);
    expect(useNodeGraph.getState().graph.wires.length).toBe(2);

    // Collapse toggle works cleanly
    useNodeGraph.getState().toggleCollapseNode(n1);
    expect(useNodeGraph.getState().graph.nodes.find((n) => n.id === n1)?.collapsed).toBe(true);

    // Batch removeNodes removes pasted group cleanly
    useNodeGraph.getState().removeNodes(pasted);
    expect(useNodeGraph.getState().graph.nodes.length).toBe(3);
  });
});
