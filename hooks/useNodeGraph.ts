import { create } from 'zustand';
import { GraphNode, GraphWire, NodeGraph, NodeGraphState } from '../types/nodes';
import { getNodeDefinition } from '../data/nodeDefinitions';
import { WORKFLOW_PRESETS } from '../data/workflowPresets';
import { getAIErrorMessage } from '../utils/errorMessages';
import { buildNodeGraphFromPrompt } from '../utils/nodeWorkflowBuilder';
import { log } from '../utils/log';

let nodeIdCounter = 0;
let wireIdCounter = 0;

function extractTrailingNumber(id: string, prefix: string): number {
  if (!id || !id.startsWith(prefix)) {
    return 0;
  }
  const n = Number.parseInt(id.slice(prefix.length), 10);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function syncNodeGraphIdCounters(graph: Pick<NodeGraph, 'nodes' | 'wires'> | null | undefined): void {
  if (!graph) {
    return;
  }
  for (const node of graph.nodes || []) {
    const n = extractTrailingNumber(node.id, 'node-');
    if (n > nodeIdCounter) {
      nodeIdCounter = n;
    }
  }
  for (const wire of graph.wires || []) {
    const n = extractTrailingNumber(wire.id, 'wire-');
    if (n > wireIdCounter) {
      wireIdCounter = n;
    }
  }
}

const genNodeId = (existingNodes?: GraphNode[]) => {
  if (existingNodes && existingNodes.length > 0) {
    syncNodeGraphIdCounters({ nodes: existingNodes, wires: [] });
  }
  const existingIds = new Set((existingNodes || []).map((n) => n.id));
  let candidate = `node-${++nodeIdCounter}`;
  while (existingIds.has(candidate)) {
    candidate = `node-${++nodeIdCounter}`;
  }
  return candidate;
};

const genWireId = (existingWires?: GraphWire[]) => {
  if (existingWires && existingWires.length > 0) {
    syncNodeGraphIdCounters({ nodes: [], wires: existingWires });
  }
  const existingIds = new Set((existingWires || []).map((w) => w.id));
  let candidate = `wire-${++wireIdCounter}`;
  while (existingIds.has(candidate)) {
    candidate = `wire-${++wireIdCounter}`;
  }
  return candidate;
};

const buildAdjacencyList = (nodes: GraphNode[], wires: GraphWire[]): Map<string, string[]> => {
  const adj = new Map<string, string[]>();
  for (const node of nodes) {
    adj.set(node.id, []);
  }
  for (const wire of wires) {
    const list = adj.get(wire.fromNode);
    if (list) {
      list.push(wire.toNode);
    }
  }
  return adj;
};

const topologicalSort = (nodes: GraphNode[], wires: GraphWire[]): string[] => {
  const adj = buildAdjacencyList(nodes, wires);
  const inDegree = new Map<string, number>();
  for (const node of nodes) {
    inDegree.set(node.id, 0);
  }
  for (const wire of wires) {
    inDegree.set(wire.toNode, (inDegree.get(wire.toNode) ?? 0) + 1);
  }

  const queue: string[] = [];
  for (const [id, deg] of inDegree) {
    if (deg === 0) {
      queue.push(id);
    }
  }

  const sorted: string[] = [];
  while (queue.length > 0) {
    const current = queue.shift()!;
    sorted.push(current);
    for (const neighbor of adj.get(current) ?? []) {
      const newDeg = (inDegree.get(neighbor) ?? 1) - 1;
      inDegree.set(neighbor, newDeg);
      if (newDeg === 0) {
        queue.push(neighbor);
      }
    }
  }

  return sorted;
};

function computeAutoArrangedNodes(nodes: GraphNode[], wires: GraphWire[]): GraphNode[] {
  if (nodes.length === 0) {
    return nodes;
  }
  const order = topologicalSort(nodes, wires);
  const depth = new Map<string, number>();
  for (const id of order) {
    let d = 0;
    for (const w of wires) {
      if (w.toNode === id) {
        d = Math.max(d, (depth.get(w.fromNode) ?? 0) + 1);
      }
    }
    depth.set(id, d);
  }
  const columns = new Map<number, string[]>();
  for (const n of nodes) {
    const col = depth.get(n.id) ?? 0;
    const list = columns.get(col) || [];
    list.push(n.id);
    columns.set(col, list);
  }
  const colWidth = 340;
  const rowHeight = 320;
  const posMap = new Map<string, { x: number; y: number }>();
  for (const [col, ids] of columns.entries()) {
    ids.forEach((id, rowIdx) => {
      posMap.set(id, { x: 60 + col * colWidth, y: 80 + rowIdx * rowHeight });
    });
  }
  return nodes.map((n) => {
    const pos = posMap.get(n.id);
    return pos ? { ...n, x: pos.x, y: pos.y } : n;
  });
}

const STORAGE_KEY = 'kreathief_node_graph_v1';
const MAX_HISTORY = 30;

function persistGraph(graph: NodeGraph): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(graph));
    }
  } catch {
    // Ignore storage quota errors
  }
}

function loadPersistedGraph(): NodeGraph | null {
  try {
    if (typeof localStorage === 'undefined') {
      return null;
    }
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as NodeGraph;
    if (parsed && Array.isArray(parsed.nodes) && Array.isArray(parsed.wires)) {
      syncNodeGraphIdCounters(parsed);
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Returns true if adding a directed edge `fromNode -> toNode` would introduce a cycle.
 */
export function wouldCreateCycle(nodes: GraphNode[], wires: GraphWire[], fromNode: string, toNode: string): boolean {
  if (fromNode === toNode) {
    return true;
  }
  const adj = buildAdjacencyList(nodes, wires);
  const visited = new Set<string>();
  const stack = [toNode];
  while (stack.length > 0) {
    const curr = stack.pop()!;
    if (curr === fromNode) {
      return true;
    }
    if (visited.has(curr)) {
      continue;
    }
    visited.add(curr);
    for (const next of adj.get(curr) ?? []) {
      stack.push(next);
    }
  }
  return false;
}

const collectInputs = (
  nodeId: string,
  wires: GraphWire[],
  nodeOutputs: Record<string, Record<string, any>>
): Record<string, any> => {
  const inputs: Record<string, any> = {};
  const incomingWires = wires.filter((w) => w.toNode === nodeId);
  for (const wire of incomingWires) {
    const output = nodeOutputs[wire.fromNode]?.[wire.fromPort];
    if (output !== undefined) {
      inputs[wire.toPort] = output;
    }
  }
  return inputs;
};

interface NodeGraphActions {
  addNode: (type: string, x?: number, y?: number) => string;
  removeNode: (nodeId: string) => void;
  removeNodes: (nodeIds: string[]) => void;
  duplicateNode: (nodeId: string) => string | null;
  toggleBypassNode: (nodeId: string) => void;
  toggleCollapseNode: (nodeId: string) => void;
  moveNode: (nodeId: string, x: number, y: number) => void;
  addWire: (fromNode: string, fromPort: string, toNode: string, toPort: string) => boolean;
  removeWire: (wireId: string) => void;
  selectNode: (nodeId: string | null, additive?: boolean) => void;
  selectAllNodes: () => void;
  copySelectedNodes: () => number;
  pasteClipboardNodes: () => string[];
  selectWire: (wireId: string | null) => void;
  updateNodeSettings: (nodeId: string, settings: Record<string, any>) => void;
  executeGraph: (options?: { force?: boolean }) => Promise<void>;
  executeNodeSubgraph: (targetNodeId: string) => Promise<void>;
  buildFromPrompt: (prompt: string) => void;
  loadPreset: (presetId: string) => void;
  clearGraph: () => void;
  autoArrange: () => void;
  undo: () => void;
  redo: () => void;
  exportGraphJson: () => string;
  importGraphJson: (raw: string) => boolean;
  setViewport: (viewport: Partial<NodeGraphState['viewport']>) => void;
  startWireDrag: (fromNode: string, fromPort: string, x?: number, y?: number) => void;
  updateWireDrag: (x: number, y: number) => void;
  endWireDrag: (toNode: string | null, toPort: string | null) => void;
  toggleSnapToGrid: () => void;
}

interface NodeGraphHistoryState {
  past: NodeGraph[];
  future: NodeGraph[];
  canUndo: boolean;
  canRedo: boolean;
  nodeCacheKeys: Record<string, string>;
  clipboard: { nodes: GraphNode[]; wires: GraphWire[] } | null;
}

type NodeGraphStore = NodeGraphState & NodeGraphHistoryState & NodeGraphActions;

const initialGraph: NodeGraph = {
  id: 'default',
  name: 'Untitled Graph',
  description: '',
  nodes: [],
  wires: [],
  createdAt: Date.now(),
  updatedAt: Date.now(),
};

export const useNodeGraph = create<NodeGraphStore>((set, get) => {
  const pushHistory = (prevGraph: NodeGraph, nextGraph: NodeGraph) => {
    persistGraph(nextGraph);
    const nextPast = [...get().past, structuredClone(prevGraph)].slice(-MAX_HISTORY);
    return {
      graph: nextGraph,
      past: nextPast,
      future: [],
      canUndo: nextPast.length > 0,
      canRedo: false,
    };
  };

  const initialPersistedOrDefault = loadPersistedGraph() || initialGraph;
  syncNodeGraphIdCounters(initialPersistedOrDefault);

  return {
    graph: initialPersistedOrDefault,
    past: [],
    future: [],
    canUndo: false,
    canRedo: false,
    nodeCacheKeys: {},
    clipboard: null,
    selectedNodeId: null,
    selectedNodeIds: [],
    selectedWireId: null,
    isExecuting: false,
    executionOrder: [],
    nodeOutputs: {},
    dragState: {
      isDragging: false,
      nodeId: null,
      offset: { x: 0, y: 0 },
    },
    wireState: {
      isDrawing: false,
      fromNode: null,
      fromPort: null,
      mousePos: { x: 0, y: 0 },
    },
    viewport: {
      x: 0,
      y: 0,
      zoom: 1,
    },
    executingNodeId: null,
    snapToGrid: true,
    nodeProgress: {},
    nodeProgressStep: {},
    nodeDurations: {},

    addNode: (type, x = 100, y = 100) => {
      const id = genNodeId(get().graph.nodes);
      const def = getNodeDefinition(type);
      const newNode: GraphNode = {
        id,
        type,
        x,
        y,
        settings: def ? { ...def.defaults } : {},
      };
      set((state) => {
        const nextGraph: NodeGraph = {
          ...state.graph,
          nodes: [...state.graph.nodes, newNode],
          updatedAt: Date.now(),
        };
        return {
          ...pushHistory(state.graph, nextGraph),
          selectedNodeId: id,
          selectedWireId: null,
        };
      });
      return id;
    },

    removeNode: (nodeId) => {
      set((state) => {
        const nextGraph: NodeGraph = {
          ...state.graph,
          nodes: state.graph.nodes.filter((n) => n.id !== nodeId),
          wires: state.graph.wires.filter((w) => w.fromNode !== nodeId && w.toNode !== nodeId),
          updatedAt: Date.now(),
        };
        const nextSelectedIds = (state.selectedNodeIds || []).filter((id) => id !== nodeId);
        return {
          ...pushHistory(state.graph, nextGraph),
          selectedNodeId: state.selectedNodeId === nodeId ? nextSelectedIds[0] || null : state.selectedNodeId,
          selectedNodeIds: nextSelectedIds,
        };
      });
    },

    removeNodes: (nodeIds) => {
      if (!nodeIds.length) {
        return;
      }
      const removeSet = new Set(nodeIds);
      set((state) => {
        const nextGraph: NodeGraph = {
          ...state.graph,
          nodes: state.graph.nodes.filter((n) => !removeSet.has(n.id)),
          wires: state.graph.wires.filter((w) => !removeSet.has(w.fromNode) && !removeSet.has(w.toNode)),
          updatedAt: Date.now(),
        };
        return {
          ...pushHistory(state.graph, nextGraph),
          selectedNodeId: null,
          selectedNodeIds: [],
        };
      });
    },

    duplicateNode: (nodeId) => {
      const { graph } = get();
      const source = graph.nodes.find((n) => n.id === nodeId);
      if (!source) {
        return null;
      }
      const id = genNodeId(graph.nodes);
      const cloned: GraphNode = {
        ...structuredClone(source),
        id,
        x: source.x + 44,
        y: source.y + 44,
      };
      set((state) => {
        const nextGraph: NodeGraph = {
          ...state.graph,
          nodes: [...state.graph.nodes, cloned],
          updatedAt: Date.now(),
        };
        return {
          ...pushHistory(state.graph, nextGraph),
          selectedNodeId: id,
          selectedWireId: null,
        };
      });
      return id;
    },

    moveNode: (nodeId, x, y) => {
      set((state) => {
        const nextGraph: NodeGraph = {
          ...state.graph,
          nodes: state.graph.nodes.map((n) => (n.id === nodeId ? { ...n, x, y } : n)),
          updatedAt: Date.now(),
        };
        persistGraph(nextGraph);
        return { graph: nextGraph };
      });
    },

    addWire: (fromNode, fromPort, toNode, toPort) => {
      const { graph } = get();
      const exists = graph.wires.some(
        (w) => w.fromNode === fromNode && w.fromPort === fromPort && w.toNode === toNode && w.toPort === toPort
      );
      if (exists || fromNode === toNode) {
        return false;
      }

      if (wouldCreateCycle(graph.nodes, graph.wires, fromNode, toNode)) {
        void import('../store/useStore')
          .then(({ useStore }) => {
            useStore.getState().addToast('Cannot connect: that wire would create a cycle.', 'error');
          })
          .catch(() => {});
        return false;
      }

      const dominated = graph.wires.some((w) => w.toNode === toNode && w.toPort === toPort);

      const newWire: GraphWire = {
        id: genWireId(graph.wires),
        fromNode,
        fromPort,
        toNode,
        toPort,
      };

      set((state) => {
        const nextGraph: NodeGraph = {
          ...state.graph,
          wires: dominated
            ? [...state.graph.wires.filter((w) => !(w.toNode === toNode && w.toPort === toPort)), newWire]
            : [...state.graph.wires, newWire],
          updatedAt: Date.now(),
        };
        return pushHistory(state.graph, nextGraph);
      });
      return true;
    },

    removeWire: (wireId) => {
      set((state) => {
        const nextGraph: NodeGraph = {
          ...state.graph,
          wires: state.graph.wires.filter((w) => w.id !== wireId),
          updatedAt: Date.now(),
        };
        return {
          ...pushHistory(state.graph, nextGraph),
          selectedWireId: state.selectedWireId === wireId ? null : state.selectedWireId,
        };
      });
    },

    selectNode: (nodeId, additive = false) => {
      set((state) => {
        if (!nodeId) {
          return { selectedNodeId: null, selectedNodeIds: [], selectedWireId: null };
        }
        if (additive) {
          const prev = state.selectedNodeIds || (state.selectedNodeId ? [state.selectedNodeId] : []);
          const exists = prev.includes(nodeId);
          const next = exists ? prev.filter((id) => id !== nodeId) : [...prev, nodeId];
          return {
            selectedNodeId: next[next.length - 1] || null,
            selectedNodeIds: next,
            selectedWireId: null,
          };
        }
        return { selectedNodeId: nodeId, selectedNodeIds: [nodeId], selectedWireId: null };
      });
    },

    selectAllNodes: () => {
      const ids = get().graph.nodes.map((n) => n.id);
      set({
        selectedNodeId: ids[ids.length - 1] || null,
        selectedNodeIds: ids,
        selectedWireId: null,
      });
    },

    copySelectedNodes: () => {
      const { graph, selectedNodeId, selectedNodeIds } = get();
      const ids =
        selectedNodeIds && selectedNodeIds.length > 0 ? selectedNodeIds : selectedNodeId ? [selectedNodeId] : [];
      if (ids.length === 0) {
        return 0;
      }
      const idSet = new Set(ids);
      const nodes = graph.nodes.filter((n) => idSet.has(n.id)).map((n) => structuredClone(n));
      const wires = graph.wires
        .filter((w) => idSet.has(w.fromNode) && idSet.has(w.toNode))
        .map((w) => structuredClone(w));
      set({ clipboard: { nodes, wires } });
      return nodes.length;
    },

    pasteClipboardNodes: () => {
      const { clipboard, graph } = get();
      if (!clipboard || clipboard.nodes.length === 0) {
        return [];
      }
      const idMap = new Map<string, string>();
      const newNodes: GraphNode[] = clipboard.nodes.map((n) => {
        const nextId = genNodeId();
        idMap.set(n.id, nextId);
        return {
          ...structuredClone(n),
          id: nextId,
          x: n.x + 56,
          y: n.y + 56,
        };
      });
      const newWires: GraphWire[] = clipboard.wires
        .map((w) => {
          const fromNode = idMap.get(w.fromNode);
          const toNode = idMap.get(w.toNode);
          if (!fromNode || !toNode) {
            return null;
          }
          return {
            ...structuredClone(w),
            id: genWireId(),
            fromNode,
            toNode,
          };
        })
        .filter((w): w is GraphWire => Boolean(w));

      const pastedIds = newNodes.map((n) => n.id);
      const nextGraph: NodeGraph = {
        ...graph,
        nodes: [...graph.nodes, ...newNodes],
        wires: [...graph.wires, ...newWires],
        updatedAt: Date.now(),
      };
      set({
        ...pushHistory(graph, nextGraph),
        selectedNodeId: pastedIds[pastedIds.length - 1] || null,
        selectedNodeIds: pastedIds,
        selectedWireId: null,
      });
      return pastedIds;
    },

    toggleCollapseNode: (nodeId) => {
      set((state) => {
        const nextGraph: NodeGraph = {
          ...state.graph,
          nodes: state.graph.nodes.map((n) => (n.id === nodeId ? { ...n, collapsed: !n.collapsed } : n)),
          updatedAt: Date.now(),
        };
        persistGraph(nextGraph);
        return { graph: nextGraph };
      });
    },

    toggleBypassNode: (nodeId) => {
      set((state) => {
        const nextGraph: NodeGraph = {
          ...state.graph,
          nodes: state.graph.nodes.map((n) => (n.id === nodeId ? { ...n, bypassed: !n.bypassed } : n)),
          updatedAt: Date.now(),
        };
        return pushHistory(state.graph, nextGraph);
      });
    },

    selectWire: (wireId) => {
      set({ selectedWireId: wireId, selectedNodeId: null });
    },

    updateNodeSettings: (nodeId, settings) => {
      set((state) => ({
        graph: {
          ...state.graph,
          nodes: state.graph.nodes.map((n) =>
            n.id === nodeId ? { ...n, settings: { ...n.settings, ...settings } } : n
          ),
          updatedAt: Date.now(),
        },
      }));
    },

    executeGraph: async (options) => {
      const force = Boolean(options?.force);
      const { graph, nodeOutputs: prevOutputs, nodeCacheKeys: prevCacheKeys } = get();
      if (graph.nodes.length === 0) {
        return;
      }

      set({ isExecuting: true, executingNodeId: null, nodeProgress: {}, nodeProgressStep: {} });

      try {
        const order = topologicalSort(graph.nodes, graph.wires);
        const outputs: Record<string, Record<string, any>> = {};
        const nextCacheKeys: Record<string, string> = {};
        const nodePromises: Record<string, Promise<void>> = {};

        const executeNode = async (nodeId: string) => {
          const node = graph.nodes.find((n) => n.id === nodeId);
          if (!node) {
            return;
          }

          const def = getNodeDefinition(node.type);
          if (!def) {
            return;
          }

          // Wait for all incoming dependencies to finish first
          const incomingWires = graph.wires.filter((w) => w.toNode === nodeId);
          const dependencyPromises = incomingWires.map((w) => nodePromises[w.fromNode]).filter(Boolean);
          await Promise.all(dependencyPromises);

          const inputs = collectInputs(nodeId, graph.wires, outputs);
          const cacheKey = JSON.stringify({
            type: node.type,
            bypassed: Boolean(node.bypassed),
            settings: node.settings,
            inputs,
          });
          nextCacheKeys[nodeId] = cacheKey;

          // Smart Output Cache: skip re-running unchanged nodes unless force=true
          if (
            !force &&
            !node.bypassed &&
            prevCacheKeys[nodeId] === cacheKey &&
            prevOutputs[nodeId] &&
            !prevOutputs[nodeId].error
          ) {
            outputs[nodeId] = prevOutputs[nodeId];
            set((state) => ({
              nodeOutputs: { ...state.nodeOutputs, [nodeId]: prevOutputs[nodeId] },
              nodeProgress: { ...state.nodeProgress, [nodeId]: 100 },
              nodeProgressStep: { ...state.nodeProgressStep, [nodeId]: 'Cached' },
              nodeDurations: { ...(state.nodeDurations || {}), [nodeId]: 0 },
            }));
            return;
          }

          set((state) => ({
            executingNodeId: nodeId,
            nodeProgress: { ...state.nodeProgress, [nodeId]: 25 },
            nodeProgressStep: { ...state.nodeProgressStep, [nodeId]: 'Running node...' },
          }));

          try {
            const startedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
            let result: Record<string, any>;
            if (node.bypassed) {
              const firstInputVal = Object.values(inputs)[0];
              const firstOutId = def.outputs[0]?.id || 'image';
              result =
                firstInputVal !== undefined ? { [firstOutId]: firstInputVal, bypassed: true } : { bypassed: true };
            } else {
              result = await def.execute(inputs, node.settings, {
                onProgress: (percent, step) => {
                  set((state) => ({
                    nodeProgress: { ...state.nodeProgress, [nodeId]: percent },
                    nodeProgressStep: { ...state.nodeProgressStep, [nodeId]: step },
                  }));
                },
              });
            }
            const durationMs = Math.max(
              0,
              Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - startedAt)
            );
            outputs[nodeId] = result;
            // Stream live output and progress metrics per completed node
            set((state) => ({
              nodeOutputs: { ...state.nodeOutputs, [nodeId]: result },
              nodeProgress: { ...state.nodeProgress, [nodeId]: 100 },
              nodeProgressStep: { ...state.nodeProgressStep, [nodeId]: node.bypassed ? 'Bypassed' : 'Completed' },
              nodeDurations: { ...(state.nodeDurations || {}), [nodeId]: durationMs },
            }));
          } catch (err) {
            log.error(`[NodeGraph] Node ${node.type} (${nodeId}) failed:`, err);
            const friendlyError = getAIErrorMessage(err);
            const errOutput = { error: friendlyError };
            outputs[nodeId] = errOutput;
            set((state) => ({
              nodeOutputs: { ...state.nodeOutputs, [nodeId]: errOutput },
              nodeProgressStep: { ...state.nodeProgressStep, [nodeId]: 'Failed' },
            }));
            void import('../store/useStore')
              .then(({ useStore }) => {
                useStore.getState().addToast(friendlyError, 'error');
              })
              .catch(() => {
                // Ignore if store is unavailable in isolated unit tests
              });
          }
        };

        // Start all nodes immediately (they will wait for their dependencies internally)
        for (const nodeId of order) {
          nodePromises[nodeId] = executeNode(nodeId);
        }

        await Promise.all(Object.values(nodePromises));

        set({ nodeOutputs: outputs, executionOrder: order, nodeCacheKeys: nextCacheKeys });
      } finally {
        set({ isExecuting: false, executingNodeId: null });
      }
    },

    buildFromPrompt: (prompt) => {
      const prev = get().graph;
      const generated = buildNodeGraphFromPrompt(prompt);
      set({
        ...pushHistory(prev, generated),
        nodeOutputs: {},
        nodeCacheKeys: {},
        executionOrder: [],
        selectedNodeId: null,
        selectedWireId: null,
      });
    },

    loadPreset: (presetId) => {
      const preset = WORKFLOW_PRESETS.find((p) => p.id === presetId);
      if (!preset) {
        return;
      }

      const maxNodeId = preset.graph.nodes.reduce((max, n) => {
        const num = parseInt(n.id.replace(/\D/g, ''), 10);
        return isNaN(num) ? max : Math.max(max, num);
      }, 0);
      nodeIdCounter = Math.max(nodeIdCounter, maxNodeId);

      const maxWireId = preset.graph.wires.reduce((max, w) => {
        const num = parseInt(w.id.replace(/\D/g, ''), 10);
        return isNaN(num) ? max : Math.max(max, num);
      }, 0);
      wireIdCounter = Math.max(wireIdCounter, maxWireId);

      const arrangedNodes = computeAutoArrangedNodes([...preset.graph.nodes], preset.graph.wires);

      set({
        graph: {
          id: `graph-${Date.now()}`,
          name: preset.graph.name,
          description: preset.graph.description,
          nodes: arrangedNodes,
          wires: [...preset.graph.wires],
          createdAt: Date.now(),
          updatedAt: Date.now(),
        },
        nodeOutputs: {},
        executionOrder: [],
        selectedNodeId: null,
        selectedWireId: null,
      });
    },

    clearGraph: () => {
      const prev = get().graph;
      const nextGraph: NodeGraph = {
        ...prev,
        nodes: [],
        wires: [],
        updatedAt: Date.now(),
      };
      set({
        ...pushHistory(prev, nextGraph),
        nodeOutputs: {},
        executionOrder: [],
        selectedNodeId: null,
        selectedWireId: null,
      });
    },

    executeNodeSubgraph: async (targetNodeId) => {
      const { graph } = get();
      if (!graph.nodes.some((n) => n.id === targetNodeId)) {
        return;
      }
      // Collect targetNodeId + all upstream ancestors
      const required = new Set<string>([targetNodeId]);
      const queue = [targetNodeId];
      while (queue.length > 0) {
        const curr = queue.shift()!;
        for (const w of graph.wires) {
          if (w.toNode === curr && !required.has(w.fromNode)) {
            required.add(w.fromNode);
            queue.push(w.fromNode);
          }
        }
      }
      const subNodes = graph.nodes.filter((n) => required.has(n.id));
      const subWires = graph.wires.filter((w) => required.has(w.fromNode) && required.has(w.toNode));
      const order = topologicalSort(subNodes, subWires);

      set({ isExecuting: true, executingNodeId: null });
      const outputs: Record<string, Record<string, any>> = { ...get().nodeOutputs };
      try {
        for (const nodeId of order) {
          const node = subNodes.find((n) => n.id === nodeId);
          const def = node ? getNodeDefinition(node.type) : null;
          if (!node || !def) {
            continue;
          }
          const inputs = collectInputs(nodeId, subWires, outputs);
          set((state) => ({
            executingNodeId: nodeId,
            nodeProgress: { ...state.nodeProgress, [nodeId]: 25 },
            nodeProgressStep: { ...state.nodeProgressStep, [nodeId]: 'Running node...' },
          }));
          try {
            const startedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
            let result: Record<string, any>;
            if (node.bypassed) {
              const firstInputVal = Object.values(inputs)[0];
              const firstOutId = def.outputs[0]?.id || 'image';
              result =
                firstInputVal !== undefined ? { [firstOutId]: firstInputVal, bypassed: true } : { bypassed: true };
            } else {
              result = await def.execute(inputs, node.settings, {
                onProgress: (percent, step) => {
                  set((state) => ({
                    nodeProgress: { ...state.nodeProgress, [nodeId]: percent },
                    nodeProgressStep: { ...state.nodeProgressStep, [nodeId]: step },
                  }));
                },
              });
            }
            const durationMs = Math.max(
              0,
              Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - startedAt)
            );
            outputs[nodeId] = result;
            set((state) => ({
              nodeOutputs: { ...state.nodeOutputs, [nodeId]: result },
              nodeProgress: { ...state.nodeProgress, [nodeId]: 100 },
              nodeProgressStep: { ...state.nodeProgressStep, [nodeId]: node.bypassed ? 'Bypassed' : 'Completed' },
              nodeDurations: { ...(state.nodeDurations || {}), [nodeId]: durationMs },
            }));
          } catch (err) {
            const friendlyError = getAIErrorMessage(err);
            outputs[nodeId] = { error: friendlyError };
            set((state) => ({
              nodeOutputs: { ...state.nodeOutputs, [nodeId]: { error: friendlyError } },
              nodeProgressStep: { ...state.nodeProgressStep, [nodeId]: 'Failed' },
            }));
            void import('../store/useStore')
              .then(({ useStore }) => useStore.getState().addToast(friendlyError, 'error'))
              .catch(() => {});
            break;
          }
        }
        set({ nodeOutputs: outputs, executionOrder: order });
      } finally {
        set({ isExecuting: false, executingNodeId: null });
      }
    },

    autoArrange: () => {
      const { graph } = get();
      if (graph.nodes.length === 0) {
        return;
      }
      const nextGraph: NodeGraph = {
        ...graph,
        nodes: computeAutoArrangedNodes(graph.nodes, graph.wires),
        updatedAt: Date.now(),
      };
      set(pushHistory(graph, nextGraph));
    },

    undo: () => {
      const { past, future, graph } = get();
      if (past.length === 0) {
        return;
      }
      const previous = past[past.length - 1];
      const nextPast = past.slice(0, -1);
      const nextFuture = [structuredClone(graph), ...future].slice(0, MAX_HISTORY);
      persistGraph(previous);
      set({
        graph: previous,
        past: nextPast,
        future: nextFuture,
        canUndo: nextPast.length > 0,
        canRedo: true,
        selectedNodeId: null,
        selectedWireId: null,
      });
    },

    redo: () => {
      const { past, future, graph } = get();
      if (future.length === 0) {
        return;
      }
      const next = future[0];
      const nextFuture = future.slice(1);
      const nextPast = [...past, structuredClone(graph)].slice(-MAX_HISTORY);
      persistGraph(next);
      set({
        graph: next,
        past: nextPast,
        future: nextFuture,
        canUndo: true,
        canRedo: nextFuture.length > 0,
        selectedNodeId: null,
        selectedWireId: null,
      });
    },

    exportGraphJson: () => JSON.stringify(get().graph, null, 2),

    importGraphJson: (raw) => {
      try {
        const parsed = JSON.parse(raw) as Partial<NodeGraph>;
        if (!parsed || !Array.isArray(parsed.nodes) || !Array.isArray(parsed.wires)) {
          return false;
        }
        const prev = get().graph;
        const nextGraph: NodeGraph = {
          id: parsed.id || `graph-${Date.now()}`,
          name: parsed.name || 'Imported Workflow',
          description: parsed.description || '',
          nodes: parsed.nodes,
          wires: parsed.wires,
          createdAt: parsed.createdAt || Date.now(),
          updatedAt: Date.now(),
        };
        syncNodeGraphIdCounters(nextGraph);
        set({
          ...pushHistory(prev, nextGraph),
          nodeOutputs: {},
          executionOrder: [],
          selectedNodeId: null,
          selectedWireId: null,
        });
        return true;
      } catch {
        return false;
      }
    },

    setViewport: (viewport) => {
      set((state) => ({
        viewport: { ...state.viewport, ...viewport },
      }));
    },

    startWireDrag: (fromNode, fromPort, x = 0, y = 0) => {
      set({
        wireState: {
          isDrawing: true,
          fromNode,
          fromPort,
          mousePos: { x, y },
        },
      });
    },

    updateWireDrag: (x, y) => {
      set((state) => ({
        wireState: { ...state.wireState, mousePos: { x, y } },
      }));
    },

    endWireDrag: (toNode, toPort) => {
      const { wireState, addWire } = get();
      if (wireState.isDrawing && toNode && toPort) {
        addWire(wireState.fromNode!, wireState.fromPort!, toNode, toPort);
      }
      set({
        wireState: {
          isDrawing: false,
          fromNode: null,
          fromPort: null,
          mousePos: { x: 0, y: 0 },
        },
      });
    },

    toggleSnapToGrid: () => {
      set((state) => ({ snapToGrid: !state.snapToGrid }));
    },
  };
});
