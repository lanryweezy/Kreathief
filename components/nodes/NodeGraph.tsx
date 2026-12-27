import React, { useCallback, useRef, useState, useEffect, useMemo } from 'react';
import { useNodeGraph } from '../../hooks/useNodeGraph';
import { useNodeDrag } from '../../hooks/useNodeDrag';
import { getNodeDefinition, NODE_DEFINITIONS } from '../../data/nodeDefinitions';
import { Node } from './Node';
import { Wire } from './Wire';
import { NodeSidebar } from './NodeSidebar';
import { WorkflowPresets } from './WorkflowPresets';
import { NodeMinimap } from './NodeMinimap';
import { PORT_TYPE_HEX } from './NodePort';
import { WORKFLOW_PRESETS } from '../../data/workflowPresets';
import { estimateNodeGraphCredits } from '../../utils/nodePixelOps';
import { validateNodeGraph } from '../../utils/nodeGraphValidator';
import { Icons } from '../../constants';

export const NodeGraph: React.FC<{ onClose: () => void; onExportToCanvas: (result: any) => void }> = ({
  onClose,
  onExportToCanvas,
}) => {
  const {
    graph,
    selectedNodeId,
    selectedNodeIds,
    selectedWireId,
    nodeOutputs,
    viewport,
    wireState,
    addNode,
    removeNode,
    removeNodes,
    duplicateNode,
    toggleBypassNode,
    toggleCollapseNode,
    selectNode,
    selectAllNodes,
    copySelectedNodes,
    pasteClipboardNodes,
    selectWire,
    removeWire,
    updateNodeSettings,
    endWireDrag,
    loadPreset,
    clearGraph,
    autoArrange,
    undo,
    redo,
    canUndo,
    canRedo,
    exportGraphJson,
    importGraphJson,
    executeGraph,
    executeNodeSubgraph,
    buildFromPrompt,
    isExecuting,
    snapToGrid,
    toggleSnapToGrid,
    setViewport,
  } = useNodeGraph();

  const { handlers } = useNodeDrag();

  const handleZoomIn = useCallback(() => {
    const newZoom = Math.min(viewport.zoom * 1.2, 5);
    setViewport({ zoom: newZoom });
  }, [viewport.zoom, setViewport]);

  const handleZoomOut = useCallback(() => {
    const newZoom = Math.max(viewport.zoom / 1.2, 0.1);
    setViewport({ zoom: newZoom });
  }, [viewport.zoom, setViewport]);

  const handleZoomReset = useCallback(() => {
    setViewport({ x: 0, y: 0, zoom: 1 });
  }, [setViewport]);

  const handleFitToView = useCallback(() => {
    const nodes = useNodeGraph.getState().graph.nodes;
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!nodes.length || !rect) {
      setViewport({ x: 0, y: 0, zoom: 1 });
      return;
    }
    const minX = Math.min(...nodes.map((n) => n.x));
    const minY = Math.min(...nodes.map((n) => n.y));
    const maxX = Math.max(...nodes.map((n) => n.x + (n.width || 240)));
    const maxY = Math.max(...nodes.map((n) => n.y + 240));
    const pad = 80;
    const contentW = Math.max(200, maxX - minX + pad * 2);
    const contentH = Math.max(200, maxY - minY + pad * 2);
    const zoom = Math.min(1.2, Math.max(0.25, Math.min(rect.width / contentW, rect.height / contentH)));
    const x = Math.round((rect.width - (maxX - minX) * zoom) / 2 - minX * zoom);
    const y = Math.round((rect.height - (maxY - minY) * zoom) / 2 - minY * zoom);
    setViewport({ x, y, zoom });
  }, [setViewport]);

  const canvasRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showPresets, setShowPresets] = useState(true);
  const [showSidebar, setShowSidebar] = useState(true);
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [quickAddQuery, setQuickAddQuery] = useState('');
  const [showAiFlowBuilder, setShowAiFlowBuilder] = useState(false);
  const [aiFlowPrompt, setAiFlowPrompt] = useState('');
  const [lastResult, setLastResult] = useState<any>(null);
  const [showSuccess, setShowSuccess] = useState(false);
  const [inspectingNodeId, setInspectingNodeId] = useState<string | null>(null);

  useEffect(() => {
    const onShortcutKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditing =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if (isEditing) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd' && selectedNodeId) {
        e.preventDefault();
        duplicateNode(selectedNodeId);
        return;
      }
      if (e.key.toLowerCase() === 'm' && !e.ctrlKey && !e.metaKey && selectedNodeId) {
        e.preventDefault();
        toggleBypassNode(selectedNodeId);
        return;
      }
      if (e.key.toLowerCase() === 'h' && !e.ctrlKey && !e.metaKey && selectedNodeId) {
        e.preventDefault();
        toggleCollapseNode(selectedNodeId);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        selectAllNodes();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
        const count = copySelectedNodes();
        if (count > 0) {
          e.preventDefault();
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
        const pasted = pasteClipboardNodes();
        if (pasted.length > 0) {
          e.preventDefault();
        }
        return;
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedNodeIds && selectedNodeIds.length > 1) {
        e.preventDefault();
        removeNodes(selectedNodeIds);
        return;
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedWireId) {
        e.preventDefault();
        removeWire(selectedWireId);
        return;
      }
      if (e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setShowQuickAdd((prev) => !prev);
        return;
      }
      if (e.key === 'Escape' && showQuickAdd) {
        setShowQuickAdd(false);
      }
    };
    window.addEventListener('keydown', onShortcutKeyDown);
    return () => window.removeEventListener('keydown', onShortcutKeyDown);
  }, [
    undo,
    redo,
    duplicateNode,
    toggleBypassNode,
    toggleCollapseNode,
    selectAllNodes,
    copySelectedNodes,
    pasteClipboardNodes,
    removeNodes,
    removeWire,
    selectedNodeId,
    selectedNodeIds,
    selectedWireId,
    showQuickAdd,
  ]);

  const diagnostics = useMemo(() => validateNodeGraph(graph), [graph]);

  useEffect(() => {
    window.addEventListener('keydown', handlers.onKeyDown);
    window.addEventListener('keyup', handlers.onKeyUp);
    return () => {
      window.removeEventListener('keydown', handlers.onKeyDown);
      window.removeEventListener('keyup', handlers.onKeyUp);
    };
  }, [handlers.onKeyDown, handlers.onKeyUp]);

  const { onWheel: handleGraphWheel, startWireDraw, onCanvasMouseDown } = handlers;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      handleGraphWheel(e);
    };

    canvas.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      canvas.removeEventListener('wheel', handleWheel);
    };
  }, [handleGraphWheel]);

  const handleRunGraph = useCallback(
    async (force = false) => {
      try {
        await executeGraph({ force });
        // Need to fetch fresh state since React state hasn't updated in this closure yet
        const state = useNodeGraph.getState();

        // Check for errors in ANY node
        const hasErrors = Object.values(state.nodeOutputs).some((output) => output?.error);
        if (hasErrors) {
          // We will need to import useStore at the top of the file to use addToast, handled in another replacement chunk
          import('../../store/useStore').then(({ useStore }) => {
            useStore.getState().addToast('Graph execution failed. Check nodes for errors.', 'error');
          });
          return;
        }

        const exportNodes = state.graph.nodes.filter(
          (n: any) => n.type === 'export-canvas' || n.type.includes('export')
        );
        let result = null;
        if (exportNodes.length > 0) {
          result = state.nodeOutputs[exportNodes[exportNodes.length - 1].id];
        } else {
          const allOutputs = Object.values(state.nodeOutputs);
          if (allOutputs.length > 0) {
            result = allOutputs[allOutputs.length - 1];
          }
        }

        if (result && !result.error) {
          setLastResult(result);
          setShowSuccess(true);
          setTimeout(() => setShowSuccess(false), 3000);
        }
      } catch (err: any) {
        import('../../store/useStore').then(({ useStore }) => {
          useStore.getState().addToast(err.message || 'Failed to execute graph', 'error');
        });
      }
    },
    [executeGraph]
  );

  const handleSendToCanvas = useCallback(() => {
    if (lastResult) {
      onExportToCanvas(lastResult);
      setLastResult(null);
    }
  }, [lastResult, onExportToCanvas]);

  const handleAddNode = useCallback(
    (type: string, x: number, y: number) => {
      addNode(type, (x - viewport.x) / viewport.zoom, (y - viewport.y) / viewport.zoom);
    },
    [addNode, viewport]
  );

  const handleLoadPreset = useCallback(
    (presetId: string) => {
      loadPreset(presetId);
      setShowPresets(false);
      setTimeout(() => handleFitToView(), 50);
    },
    [loadPreset, handleFitToView]
  );

  const handleExportWorkflowJson = useCallback(() => {
    const json = exportGraphJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(graph.name || 'kreathief-workflow').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.kreathief-flow.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [exportGraphJson, graph.name]);

  const handleImportWorkflowJson = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) {
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          const ok = importGraphJson(reader.result);
          void import('../../store/useStore').then(({ useStore }) => {
            useStore
              .getState()
              .addToast(ok ? 'Workflow JSON imported.' : 'Invalid workflow JSON file.', ok ? 'success' : 'error');
          });
          if (ok) {
            setTimeout(() => handleFitToView(), 50);
          }
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    },
    [importGraphJson, handleFitToView]
  );

  const handleRunSelectedNode = useCallback(async () => {
    if (!selectedNodeId) {
      return;
    }
    await executeNodeSubgraph(selectedNodeId);
    const out = useNodeGraph.getState().nodeOutputs[selectedNodeId];
    if (out && !out.error) {
      setLastResult(out);
    }
  }, [selectedNodeId, executeNodeSubgraph]);

  const handlePortMouseUp = useCallback(
    (_e: React.MouseEvent, nodeId: string, portId: string, side: 'input' | 'output') => {
      if (wireState.isDrawing && side === 'input') {
        endWireDrag(nodeId, portId);
      }
    },
    [wireState.isDrawing, endWireDrag]
  );

  const handlePortMouseDown = useCallback(
    (_e: React.MouseEvent, nodeId: string, portId: string, side: 'input' | 'output') => {
      if (side === 'output') {
        startWireDraw(nodeId, portId, _e);
      }
    },
    [startWireDraw]
  );

  const getPortPosition = (nodeId: string, portId: string, side: 'input' | 'output') => {
    const node = graph.nodes.find((n) => n.id === nodeId);
    if (!node) {
      return { x: 0, y: 0 };
    }
    const def = getNodeDefinition(node.type);
    if (!def) {
      return { x: node.x, y: node.y };
    }
    const ports = side === 'input' ? def.inputs : def.outputs;
    const index = Math.max(
      0,
      ports.findIndex((p) => p.id === portId)
    );
    // Locked to Node.tsx header (37px) + container py-2 (8px) + row stride (28px) + half row (12px)
    const nodeWidth = node.width || 240;
    return {
      x: side === 'input' ? node.x : node.x + nodeWidth,
      y: node.y + 57 + index * 28,
    };
  };

  const getWireColor = (fromNodeId: string, fromPortId: string): string => {
    const fromNode = graph.nodes.find((n) => n.id === fromNodeId);
    const fromPort = fromNode ? getNodeDefinition(fromNode.type)?.outputs.find((p) => p.id === fromPortId) : undefined;
    return (fromPort && PORT_TYPE_HEX[fromPort.dataType]) || '#71717a';
  };

  const handleCanvasClick = useCallback(
    (e: React.MouseEvent) => {
      if (e.target === canvasRef.current || (e.target as HTMLElement).classList.contains('node-graph-bg')) {
        onCanvasMouseDown(e);
      }
    },
    [onCanvasMouseDown]
  );
  const inspectedNode = inspectingNodeId ? graph.nodes.find((n) => n.id === inspectingNodeId) : null;
  const inspectedOutputs = inspectingNodeId ? nodeOutputs[inspectingNodeId] : null;
  const inspectedImage = inspectedOutputs?.image?.src || inspectedOutputs?.image || inspectedOutputs?.imageUrl;

  const starterPresets = useMemo(() => WORKFLOW_PRESETS.slice(0, 3), []);

  return (
    <div className="fixed inset-0 z-[200] bg-[#0a0b0e] flex flex-col">
      {/* Studio Top Bar */}
      <header className="h-[52px] bg-[#0e0f13]/95 backdrop-blur-xl border-b border-white/[0.07] flex items-center justify-between px-3 gap-2 shrink-0">
        {/* Left: Brand + Panel Toggles */}
        <div className="flex items-center gap-2 min-w-0 shrink-0">
          <button
            type="button"
            onClick={onClose}
            aria-label="Back to Editor"
            title="Back to Studio Editor"
            className="w-8 h-8 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.06] flex items-center justify-center text-zinc-400 hover:text-white transition-colors shrink-0"
          >
            <Icons.ChevronLeft className="w-4 h-4" />
          </button>
          <div className="flex items-center gap-2 pr-2 border-r border-white/[0.07]">
            <div className="w-7 h-7 rounded-lg bg-white/[0.06] border border-white/[0.1] flex items-center justify-center shrink-0">
              <Icons.Layers className="w-3.5 h-3.5 text-zinc-200" />
            </div>
            <div className="hidden sm:block leading-none">
              <h2 className="text-[12.5px] font-semibold text-white tracking-[-0.01em]">Workflow Studio</h2>
              <p className="text-[9.5px] text-zinc-500 mt-0.5">Visual AI pipelines</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setShowSidebar(!showSidebar)}
              title="Toggle nodes library"
              className={`px-2.5 h-7 text-[11px] font-medium rounded-lg border transition-colors flex items-center gap-1.5 ${
                showSidebar
                  ? 'bg-white/[0.09] text-white border-white/[0.14]'
                  : 'bg-transparent text-zinc-400 border-transparent hover:text-white hover:bg-white/[0.05]'
              }`}
            >
              <Icons.Box className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Nodes</span>
            </button>
            <button
              type="button"
              onClick={() => setShowPresets(!showPresets)}
              title="Toggle workflow templates"
              className={`px-2.5 h-7 text-[11px] font-medium rounded-lg border transition-colors flex items-center gap-1.5 ${
                showPresets
                  ? 'bg-white/[0.09] text-white border-white/[0.14]'
                  : 'bg-transparent text-zinc-400 border-transparent hover:text-white hover:bg-white/[0.05]'
              }`}
            >
              <Icons.Layout className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Templates</span>
            </button>
          </div>
        </div>

        {/* Center: Clean Segmented Canvas Controls */}
        <div className="hidden lg:flex items-center gap-1 bg-[#14161c] border border-white/[0.07] rounded-xl p-1">
          <button
            type="button"
            onClick={() => setShowQuickAdd((prev) => !prev)}
            title="Quick Add Node (Shift+A)"
            className="px-2.5 h-7 text-[11px] font-medium rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-zinc-100 transition-colors flex items-center gap-1"
          >
            <Icons.Plus className="w-3.5 h-3.5" />
            <span>Add</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAiFlowBuilder((prev) => !prev)}
            title="Describe a workflow in plain English to auto-build connected nodes"
            className={`px-2.5 h-7 text-[11px] font-medium rounded-lg transition-colors flex items-center gap-1 ${
              showAiFlowBuilder ? 'bg-white text-zinc-950' : 'text-zinc-300 hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <Icons.Sparkles className="w-3.5 h-3.5" />
            <span>AI Flow</span>
          </button>
          <div className="w-px h-4 bg-white/[0.08] mx-0.5" />
          <button
            type="button"
            onClick={undo}
            disabled={!canUndo}
            title="Undo (Ctrl+Z)"
            aria-label="Undo"
            className="w-7 h-7 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/[0.06] disabled:opacity-25 transition-colors"
          >
            <Icons.Undo className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={!canRedo}
            title="Redo (Ctrl+Shift+Z)"
            aria-label="Redo"
            className="w-7 h-7 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/[0.06] disabled:opacity-25 transition-colors"
          >
            <Icons.Redo className="w-3.5 h-3.5" />
          </button>
          <div className="w-px h-4 bg-white/[0.08] mx-0.5" />
          <button
            type="button"
            onClick={() => {
              autoArrange();
              setTimeout(() => handleFitToView(), 30);
            }}
            disabled={graph.nodes.length === 0}
            title="Auto-arrange nodes left to right"
            className="px-2 h-7 text-[11px] font-medium rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] disabled:opacity-25 transition-colors"
          >
            Arrange
          </button>
          <button
            type="button"
            onClick={handleFitToView}
            disabled={graph.nodes.length === 0}
            title="Fit all nodes into view"
            className="px-2 h-7 text-[11px] font-medium rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] disabled:opacity-25 transition-colors"
          >
            Fit
          </button>
          <button
            type="button"
            onClick={toggleSnapToGrid}
            title={snapToGrid ? 'Disable grid snap' : 'Enable grid snap'}
            aria-label="Snap to Grid"
            className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${
              snapToGrid ? 'bg-white/[0.14] text-white' : 'text-zinc-400 hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <Icons.Grid className="w-3.5 h-3.5" />
          </button>
          {selectedNodeId && (
            <>
              <div className="w-px h-4 bg-white/[0.08] mx-0.5" />
              <button
                type="button"
                onClick={() => duplicateNode(selectedNodeId)}
                title="Duplicate selected node (Ctrl+D)"
                aria-label="Duplicate node"
                className="w-7 h-7 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors"
              >
                <Icons.Copy className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => toggleBypassNode(selectedNodeId)}
                title="Bypass / Mute selected node (M)"
                className={`px-2 h-7 text-[11px] font-medium rounded-lg transition-colors ${
                  graph.nodes.find((n) => n.id === selectedNodeId)?.bypassed
                    ? 'bg-amber-500/20 text-amber-300'
                    : 'text-zinc-400 hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                {graph.nodes.find((n) => n.id === selectedNodeId)?.bypassed ? 'Unmute' : 'Mute'}
              </button>
              <button
                type="button"
                onClick={handleRunSelectedNode}
                disabled={isExecuting}
                title="Run only selected node and its upstream dependencies"
                className="px-2 h-7 text-[11px] font-medium rounded-lg text-zinc-200 hover:bg-white/[0.08] disabled:opacity-35 transition-colors"
              >
                Run Node
              </button>
            </>
          )}
        </div>

        {/* Right: Diagnostics + File Actions + Primary Run CTA */}
        <div className="flex items-center gap-1.5 shrink-0">
          {diagnostics.length > 0 && (
            <button
              type="button"
              data-testid="node-graph-diagnostics-pill"
              onClick={() => {
                const firstWithNode = diagnostics.find((d) => d.nodeId);
                if (firstWithNode?.nodeId) {
                  selectNode(firstWithNode.nodeId);
                }
              }}
              title={diagnostics.map((d) => d.message).join('\n')}
              className="px-2 h-7 text-[10.5px] font-medium rounded-lg bg-rose-500/15 text-rose-300 border border-rose-500/30 hover:bg-rose-500/25 transition-colors"
            >
              {diagnostics.length} {diagnostics.length === 1 ? 'Issue' : 'Issues'}
            </button>
          )}
          <div className="hidden sm:flex items-center gap-0.5 pr-1 border-r border-white/[0.07]">
            <button
              type="button"
              onClick={handleExportWorkflowJson}
              disabled={graph.nodes.length === 0}
              title="Save workflow JSON"
              aria-label="Save workflow"
              className="px-2 h-7 text-[11px] font-medium rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.05] disabled:opacity-25 transition-colors"
            >
              Save
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Import workflow JSON"
              aria-label="Load workflow"
              className="px-2 h-7 text-[11px] font-medium rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.05] transition-colors"
            >
              Load
            </button>
            <button
              type="button"
              onClick={clearGraph}
              disabled={graph.nodes.length === 0}
              title="Clear workflow canvas"
              aria-label="Clear workflow"
              className="px-2 h-7 text-[11px] font-medium rounded-lg text-zinc-500 hover:text-rose-300 hover:bg-rose-500/10 disabled:opacity-25 transition-colors"
            >
              Clear
            </button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportWorkflowJson}
            className="hidden"
          />
          {lastResult && (
            <button
              type="button"
              onClick={handleSendToCanvas}
              className="px-3 h-8 text-[11px] font-semibold bg-white/[0.08] text-zinc-100 border border-white/[0.14] rounded-lg hover:bg-white/[0.14] transition-colors"
            >
              Send to Canvas
            </button>
          )}
          <button
            type="button"
            onClick={() => handleRunGraph(true)}
            disabled={isExecuting || graph.nodes.length === 0}
            title="Force fresh run (ignore cached outputs)"
            aria-label="Re-run all nodes"
            className="hidden md:flex w-8 h-8 rounded-lg items-center justify-center text-zinc-400 hover:text-white hover:bg-white/[0.06] disabled:opacity-25 transition-colors"
          >
            <Icons.RefreshCw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleRunGraph(false)}
            disabled={isExecuting || graph.nodes.length === 0}
            className={`px-3.5 h-8 text-[11.5px] font-semibold rounded-lg flex items-center gap-1.5 transition-all ${
              isExecuting
                ? 'bg-emerald-500/30 text-emerald-100 cursor-not-allowed'
                : graph.nodes.length === 0
                  ? 'bg-white/[0.06] text-zinc-500 cursor-not-allowed'
                  : 'bg-white text-zinc-950 hover:bg-zinc-200 active:scale-[0.98] shadow-sm'
            }`}
          >
            {isExecuting ? (
              <Icons.Loader className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Icons.Play className="w-3 h-3 fill-current" />
            )}
            <span>{isExecuting ? 'Running...' : 'Run'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close node graph"
            title="Close Workflow Studio"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-500 hover:text-white hover:bg-white/[0.06] transition-colors"
          >
            <Icons.X className="w-4 h-4" />
          </button>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        {showSidebar && (
          <NodeSidebar onAddNode={(type) => handleAddNode(type, window.innerWidth / 2, window.innerHeight / 2)} />
        )}

        <div
          ref={canvasRef}
          className="flex-1 relative overflow-hidden node-graph-bg"
          onMouseDown={handleCanvasClick}
          onMouseMove={handlers.onCanvasMouseMove}
          onMouseUp={handlers.onCanvasMouseUp}
          onContextMenu={(e) => {
            e.preventDefault();
            setShowQuickAdd(true);
          }}
        >
          <div
            className="node-graph-bg absolute inset-0"
            style={{
              backgroundImage: 'radial-gradient(circle, rgba(255,255,255,0.085) 1px, transparent 1px)',
              backgroundSize: `${22 * viewport.zoom}px ${22 * viewport.zoom}px`,
              backgroundPosition: `${viewport.x}px ${viewport.y}px`,
            }}
          />

          {/* Welcoming Studio Empty State */}
          {graph.nodes.length === 0 && !showAiFlowBuilder && !showQuickAdd && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6 z-10">
              <div
                className="pointer-events-auto w-full max-w-[460px] rounded-2xl bg-[#111217]/92 border border-white/[0.09] backdrop-blur-xl shadow-[0_24px_64px_rgba(0,0,0,0.65)] p-6 text-center"
                onMouseDown={(e) => e.stopPropagation()}
              >
                <div className="w-10 h-10 rounded-xl bg-white/[0.05] border border-white/[0.09] flex items-center justify-center mx-auto mb-3.5">
                  <Icons.Sparkles className="w-5 h-5 text-zinc-200" />
                </div>
                <h3 className="text-[16px] font-semibold text-white tracking-[-0.02em]">Start a creative pipeline</h3>
                <p className="text-[12px] text-zinc-400 mt-1.5 leading-relaxed max-w-[360px] mx-auto">
                  Connect AI models, 3D cutouts, cinema video, and export straight to your editable canvas.
                </p>
                <div className="flex items-center justify-center gap-2 mt-5">
                  <button
                    type="button"
                    onClick={() => setShowAiFlowBuilder(true)}
                    className="px-4 h-9 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-[12px] font-semibold flex items-center gap-1.5 transition-colors"
                  >
                    <Icons.Sparkles className="w-3.5 h-3.5" />
                    <span>Build with AI Flow</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowQuickAdd(true)}
                    className="px-4 h-9 rounded-lg bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.09] text-zinc-100 text-[12px] font-medium flex items-center gap-1.5 transition-colors"
                  >
                    <Icons.Plus className="w-3.5 h-3.5" />
                    <span>Add Node</span>
                  </button>
                </div>
                {starterPresets.length > 0 && (
                  <div className="mt-5 pt-4 border-t border-white/[0.06] text-left">
                    <p className="text-[10px] font-medium text-zinc-500 mb-2">Or start from a template</p>
                    <div className="space-y-1">
                      {starterPresets.map((preset) => {
                        const PresetIcon = (Icons as any)[preset.icon] || Icons.Box;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => handleLoadPreset(preset.id)}
                            className="w-full px-3 py-2 rounded-lg bg-white/[0.025] hover:bg-white/[0.06] border border-white/[0.05] hover:border-white/[0.12] flex items-center gap-2.5 text-left transition-colors group"
                          >
                            <PresetIcon className="w-3.5 h-3.5 text-zinc-400 group-hover:text-white shrink-0" />
                            <span className="text-[11.5px] font-medium text-zinc-200 truncate flex-1">
                              {preset.name}
                            </span>
                            <Icons.ChevronRight className="w-3.5 h-3.5 text-zinc-600 group-hover:text-zinc-300 shrink-0" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{ zIndex: 1 }}>
            {graph.wires.map((wire) => {
              const from = getPortPosition(wire.fromNode, wire.fromPort, 'output');
              const to = getPortPosition(wire.toNode, wire.toPort, 'input');
              return (
                <g key={wire.id} transform={`translate(${viewport.x}, ${viewport.y}) scale(${viewport.zoom})`}>
                  <Wire
                    fromX={from.x}
                    fromY={from.y}
                    toX={to.x}
                    toY={to.y}
                    color={getWireColor(wire.fromNode, wire.fromPort)}
                    isActive={isExecuting}
                    isSelected={selectedWireId === wire.id}
                    onMouseEnter={() => {}}
                    onMouseLeave={() => {}}
                    onClick={() => selectWire(wire.id)}
                    onDoubleClick={() => removeWire(wire.id)}
                  />
                </g>
              );
            })}
            {wireState.isDrawing && wireState.fromNode && wireState.fromPort && (
              <g transform={`translate(${viewport.x}, ${viewport.y}) scale(${viewport.zoom})`}>
                {(() => {
                  const start = getPortPosition(wireState.fromNode, wireState.fromPort, 'output');
                  const endX = (wireState.mousePos.x - viewport.x) / viewport.zoom;
                  const endY = (wireState.mousePos.y - viewport.y) / viewport.zoom;
                  const curve = Math.max(52, Math.abs(endX - start.x) * 0.52);
                  const liveColor = getWireColor(wireState.fromNode, wireState.fromPort);
                  return (
                    <path
                      d={`M ${start.x},${start.y} C ${start.x + curve},${start.y} ${endX - curve},${endY} ${endX},${endY}`}
                      fill="none"
                      stroke={liveColor}
                      strokeWidth={2}
                      strokeDasharray="6 5"
                      strokeLinecap="round"
                    />
                  );
                })()}
              </g>
            )}
          </svg>

          <div
            className="absolute inset-0"
            style={{
              zIndex: 2,
              transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`,
              transformOrigin: '0 0',
            }}
          >
            {graph.nodes.map((node) => {
              const nodeWidth = node.width || 240;
              const nodeHeight = 250;
              const margin = 300;

              const minX = -viewport.x / viewport.zoom - margin;
              const minY = -viewport.y / viewport.zoom - margin;
              const maxX = (window.innerWidth - viewport.x) / viewport.zoom + margin;
              const maxY = (window.innerHeight - viewport.y) / viewport.zoom + margin;

              const isVisible =
                node.x + nodeWidth >= minX && node.x <= maxX && node.y + nodeHeight >= minY && node.y <= maxY;

              return (
                <Node
                  key={node.id}
                  node={node}
                  isSelected={selectedNodeId === node.id || Boolean(selectedNodeIds?.includes(node.id))}
                  isVisible={isVisible}
                  output={nodeOutputs[node.id]}
                  onMouseDown={handlers.onNodeMouseDown}
                  onPortMouseDown={handlePortMouseDown}
                  onPortMouseUp={handlePortMouseUp}
                  onDelete={() => removeNode(node.id)}
                  onSettingsChange={(key, value) => updateNodeSettings(node.id, { [key]: value })}
                  onInspect={(nodeId) => setInspectingNodeId(nodeId)}
                  onCompositeVideoToCanvas={(videoOut, sourceNode) => {
                    const sourceDef = getNodeDefinition(sourceNode.type);
                    onExportToCanvas({
                      video: {
                        ...videoOut,
                        aspectRatio: sourceNode.settings?.aspectRatio || '9:16',
                        prompt: sourceNode.settings?.prompt || '',
                        name: sourceNode.settings?.layerName || sourceDef?.label || 'Cinema Video Shot',
                      },
                    });
                  }}
                />
              );
            })}
          </div>

          <div className="absolute bottom-4 left-4 z-40 flex items-center gap-3 bg-[#101116]/92 border border-white/[0.08] px-3 py-1.5 rounded-xl backdrop-blur-xl shadow-[0_12px_32px_rgba(0,0,0,0.5)] select-none">
            <div className="text-[10.5px] text-zinc-400 font-medium flex items-center gap-2">
              <span className="font-mono text-zinc-300">{graph.nodes.length} nodes</span>
              <span className="text-zinc-600">·</span>
              <span className="font-mono text-zinc-300">{graph.wires.length} links</span>
              <span className="text-zinc-600">·</span>
              <span className="font-mono text-emerald-400">Est. {estimateNodeGraphCredits(graph.nodes)} cr</span>
            </div>
            <div className="hidden xl:flex items-center gap-1.5 text-[9.5px] text-zinc-500 border-l border-white/[0.08] pl-3">
              <kbd className="px-1 py-0.5 rounded bg-white/[0.06] font-mono text-[9px] text-zinc-400">Shift+A</kbd>
              <span>Add</span>
              <kbd className="px-1 py-0.5 rounded bg-white/[0.06] font-mono text-[9px] text-zinc-400 ml-1">M</kbd>
              <span>Mute</span>
              <kbd className="px-1 py-0.5 rounded bg-white/[0.06] font-mono text-[9px] text-zinc-400 ml-1">Ctrl+Z</kbd>
              <span>Undo</span>
            </div>
            <div className="w-px h-3.5 bg-white/[0.08]" />
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleZoomOut}
                title="Zoom Out"
                aria-label="Zoom out"
                className="w-6 h-6 rounded-md flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/[0.07] transition-colors"
              >
                <Icons.Minus className="w-3 h-3" />
              </button>
              <span className="text-[10px] font-mono font-semibold text-zinc-200 min-w-[36px] text-center">
                {Math.round(viewport.zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={handleZoomIn}
                title="Zoom In"
                aria-label="Zoom in"
                className="w-6 h-6 rounded-md flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/[0.07] transition-colors"
              >
                <Icons.Plus className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={handleZoomReset}
                title="Reset Workspace (100%)"
                className="px-1.5 h-6 rounded-md text-zinc-500 hover:text-white hover:bg-white/[0.07] transition-colors text-[10px] font-medium ml-0.5"
              >
                100%
              </button>
            </div>
          </div>

          {showSuccess && (
            <div className="absolute top-4 left-1/2 -translate-x-1/2 px-4 py-2 bg-green-600/90 text-white text-[11px] font-bold rounded-lg shadow-lg z-50 backdrop-blur-sm">
              Graph executed successfully — Click "Send to Canvas" to add result
            </div>
          )}

          {showAiFlowBuilder && (
            <div
              data-testid="ai-flow-builder-bar"
              className="absolute top-4 left-1/2 -translate-x-1/2 z-50 w-[520px] max-w-[92vw] rounded-2xl bg-[#111113]/95 border border-white/[0.12] shadow-2xl backdrop-blur-xl p-3.5 space-y-2.5"
              onMouseDown={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] font-semibold text-zinc-200">
                  AI Prompt-to-Pipeline Builder · 0 Credits
                </span>
                <button
                  type="button"
                  data-testid="ai-flow-close-btn"
                  aria-label="Close AI Flow builder"
                  onClick={() => setShowAiFlowBuilder(false)}
                  className="text-zinc-400 hover:text-white text-xs"
                >
                  Close
                </button>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  autoFocus
                  value={aiFlowPrompt}
                  onChange={(e) => setAiFlowPrompt(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && aiFlowPrompt.trim()) {
                      buildFromPrompt(aiFlowPrompt.trim());
                      setShowAiFlowBuilder(false);
                      setShowPresets(false);
                      setTimeout(() => handleFitToView(), 40);
                    }
                  }}
                  placeholder="e.g. Church flyer with gold crown 3D cutout, warm filter, headline, 4:5, A/B compare"
                  className="flex-1 px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white focus:outline-none focus-visible:outline-none focus:border-white/35"
                />
                <button
                  type="button"
                  disabled={!aiFlowPrompt.trim()}
                  onClick={() => {
                    if (!aiFlowPrompt.trim()) {
                      return;
                    }
                    buildFromPrompt(aiFlowPrompt.trim());
                    setShowAiFlowBuilder(false);
                    setShowPresets(false);
                    setTimeout(() => handleFitToView(), 40);
                  }}
                  className="px-4 py-2 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold disabled:opacity-40 transition-colors shrink-0"
                >
                  Build Flow
                </button>
              </div>
            </div>
          )}

          {showQuickAdd && (
            <div
              data-testid="node-quick-add-palette"
              className="absolute top-4 left-1/2 -translate-x-1/2 z-50 w-80 rounded-2xl bg-[#111216]/95 border border-white/15 shadow-2xl backdrop-blur-xl p-3 space-y-2"
              onMouseDown={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] font-semibold text-zinc-200">Quick Add Node · Shift+A</span>
                <button
                  type="button"
                  onClick={() => setShowQuickAdd(false)}
                  className="text-zinc-400 hover:text-white text-xs"
                >
                  Close
                </button>
              </div>
              <input
                type="text"
                autoFocus
                value={quickAddQuery}
                onChange={(e) => setQuickAddQuery(e.target.value)}
                placeholder="Search nodes (e.g. NB3, FLUX, Filter, Export)..."
                className="w-full px-2.5 py-1.5 rounded-lg bg-black/50 border border-white/15 text-xs text-white focus:outline-none focus-visible:outline-none focus:border-white/35"
              />
              <div className="max-h-56 overflow-y-auto space-y-1 custom-scrollbar">
                {NODE_DEFINITIONS.filter((def) => {
                  const q = quickAddQuery.trim().toLowerCase();
                  if (!q) {
                    return true;
                  }
                  return (
                    def.label.toLowerCase().includes(q) ||
                    def.description.toLowerCase().includes(q) ||
                    def.category.toLowerCase().includes(q)
                  );
                }).map((def) => (
                  <button
                    key={def.type}
                    type="button"
                    onClick={() => {
                      const rect = canvasRef.current?.getBoundingClientRect();
                      handleAddNode(
                        def.type,
                        rect ? rect.width / 2 : window.innerWidth / 2,
                        rect ? rect.height / 2 : window.innerHeight / 2
                      );
                      setShowQuickAdd(false);
                      setQuickAddQuery('');
                    }}
                    className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-white/10 transition-colors flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">{def.label}</div>
                      <div className="text-[10px] text-zinc-400 truncate">{def.description}</div>
                    </div>
                    <span className="text-[9px] uppercase font-bold px-1.5 py-0.5 rounded bg-white/5 text-zinc-400 shrink-0">
                      {def.category}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {!lastResult && (
            <NodeMinimap
              nodes={graph.nodes}
              wires={graph.wires}
              selectedNodeId={selectedNodeId}
              viewport={viewport}
              onNavigate={(next) => setViewport(next)}
            />
          )}

          {lastResult && (lastResult.image || lastResult.canvas || lastResult.download) && (
            <div className="absolute bottom-4 right-4 z-50 animate-fade-in">
              <div className="bg-surface-dark-3/80 border border-white/10 rounded-2xl p-4 shadow-2xl backdrop-blur-xl ring-1 ring-white/10">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-[10px] text-zinc-400 font-black uppercase tracking-widest">Output Preview</p>
                  <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                </div>
                <div className="relative group overflow-hidden rounded-xl border border-white/10">
                  <img
                    src={
                      lastResult.image?.src ||
                      lastResult.canvas?.src ||
                      lastResult.download?.src ||
                      (typeof lastResult.image === 'string' ? lastResult.image : '')
                    }
                    alt="Node output"
                    className="w-40 h-40 object-cover group-hover:scale-110 transition-transform duration-500"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src =
                        'data:image/svg+xml;utf8,' +
                        encodeURIComponent(
                          '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"><rect width="128" height="128" fill="#09090b"/><rect x="12" y="12" width="104" height="104" rx="12" fill="#18181b" stroke="#52525b" stroke-opacity="0.4"/><text x="64" y="68" text-anchor="middle" fill="#a1a1aa" font-family="Inter, sans-serif" font-size="11" font-weight="600">Preview</text></svg>'
                        );
                    }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-3">
                    <p className="text-[10px] text-white font-medium">Ready to export</p>
                  </div>
                </div>
                <button
                  onClick={handleSendToCanvas}
                  className="mt-4 w-full px-4 py-2 text-[10px] font-black uppercase tracking-wider bg-brand-600 text-white rounded-xl hover:bg-brand-500 transition-all shadow-lg shadow-brand-600/20 active:scale-95"
                >
                  Add to Canvas
                </button>
              </div>
            </div>
          )}
        </div>

        {showPresets && (
          <div className="w-[268px] shrink-0 border-l border-white/[0.07] bg-[#0e0f13] overflow-hidden">
            <WorkflowPresets onSelect={handleLoadPreset} />
          </div>
        )}
      </div>

      {/* High-Fidelity Node Output Inspector Overlay */}
      {inspectingNodeId && inspectedNode && (
        <div className="fixed inset-0 z-[300] bg-black/80 backdrop-blur-md flex items-center justify-center p-6 animate-fade-in">
          <div className="bg-surface-dark-2 border border-white/10 rounded-2xl w-full max-w-4xl max-h-[85vh] overflow-hidden flex flex-col shadow-2xl">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-surface-dark-1 border-b border-white/10 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-white/[0.05] rounded-lg">
                  <Icons.Info className="w-4 h-4 text-zinc-300" />
                </div>
                <div>
                  <h3 className="text-sm font-black uppercase tracking-widest text-white">
                    Telemetry & Output Inspector
                  </h3>
                  <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">
                    Node: {inspectedNode.id} ({inspectedNode.type})
                  </p>
                </div>
              </div>
              <button
                onClick={() => setInspectingNodeId(null)}
                aria-label="Close inspector"
                className="text-zinc-400 hover:text-white transition-colors p-1"
              >
                <Icons.X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* Left Column: Visual Output */}
              <div className="space-y-4">
                <p className="text-[10px] text-zinc-400 font-black uppercase tracking-widest">Render Output Preview</p>
                {inspectedOutputs ? (
                  <div className="rounded-xl overflow-hidden border border-white/10 bg-surface-dark-3/50 aspect-square flex items-center justify-center p-4 relative group">
                    {inspectedOutputs.images ? (
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 w-full max-h-[60vh] overflow-y-auto p-2">
                        {inspectedOutputs.images.map((img: any) => (
                          <div
                            key={img.id}
                            className="relative group rounded-lg overflow-hidden border border-white/5 bg-surface-dark-3 flex flex-col justify-end aspect-square"
                          >
                            <img
                              src={img.src}
                              alt={img.name}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-2">
                              <p className="text-[9px] font-black text-white uppercase tracking-wider">{img.name}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : inspectedOutputs.video?.src ? (
                      <video
                        src={inspectedOutputs.video.src}
                        poster={inspectedOutputs.video.posterSrc}
                        controls
                        muted
                        loop
                        playsInline
                        className="max-w-full max-h-full object-contain rounded shadow-lg bg-black"
                      />
                    ) : inspectedImage?.src ? (
                      <img
                        src={inspectedImage.src}
                        alt="High-res output"
                        className="max-w-full max-h-full object-contain rounded shadow-lg"
                      />
                    ) : inspectedOutputs.text ? (
                      <div className="w-full h-full bg-zinc-950 p-4 rounded font-mono text-xs text-green-400 overflow-auto border border-white/5 whitespace-pre-wrap select-text">
                        {inspectedOutputs.text}
                      </div>
                    ) : inspectedOutputs.colors ? (
                      <div className="grid grid-cols-3 gap-3 w-full p-4">
                        {inspectedOutputs.colors.map((color: string, idx: number) => (
                          <div key={idx} className="flex flex-col gap-2 items-center">
                            <div
                              className="w-16 h-16 rounded-xl border border-white/10 shadow-lg"
                              style={{ backgroundColor: color }}
                            />
                            <span className="text-[10px] font-mono text-zinc-400 font-bold">{color}</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-zinc-500 font-mono text-xs p-4">
                        {JSON.stringify(inspectedOutputs, null, 2)}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-white/10 aspect-square flex flex-col items-center justify-center p-6 text-center bg-white/[0.01]">
                    <Icons.Help className="w-8 h-8 text-zinc-600 mb-2" />
                    <p className="text-xs font-bold text-zinc-400 uppercase tracking-wider">No output generated yet</p>
                    <p className="text-[10px] text-zinc-600 mt-1 max-w-[200px]">
                      Execute the pipeline graph to populate visual telemetry logs.
                    </p>
                  </div>
                )}
              </div>

              {/* Right Column: Telemetry Logs & Histogram */}
              <div className="space-y-6">
                {/* Stats */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-surface-dark-3/40 border border-white/5 rounded-xl p-3">
                    <p className="text-[8px] text-zinc-500 font-black uppercase tracking-widest mb-1">
                      Execution Status
                    </p>
                    <div className="flex items-center gap-1.5">
                      <div
                        className={`w-1.5 h-1.5 rounded-full ${inspectedOutputs ? 'bg-green-500' : 'bg-amber-500'}`}
                      />
                      <span className="text-xs font-bold text-white uppercase">
                        {inspectedOutputs ? 'Completed' : 'Pending'}
                      </span>
                    </div>
                  </div>
                  <div className="bg-surface-dark-3/40 border border-white/5 rounded-xl p-3">
                    <p className="text-[8px] text-zinc-500 font-black uppercase tracking-widest mb-1">Output Status</p>
                    <span className="text-xs font-bold text-brand-400 font-mono">
                      {inspectedOutputs ? 'Ready' : 'Idle'}
                    </span>
                  </div>
                </div>

                {/* Real Prompt Token Preview */}
                {inspectedNode.settings.prompt && (
                  <div className="space-y-2">
                    <p className="text-[10px] text-zinc-400 font-black uppercase tracking-widest">
                      Active Prompt ({String(inspectedNode.settings.prompt).trim().split(/\s+/).filter(Boolean).length}{' '}
                      words)
                    </p>
                    <div className="bg-surface-dark-3/30 border border-white/5 rounded-xl p-3 text-xs text-zinc-300 leading-relaxed">
                      {String(inspectedNode.settings.prompt)}
                    </div>
                  </div>
                )}

                {/* Schema Metadata Settings */}
                <div className="space-y-2">
                  <p className="text-[10px] text-zinc-400 font-black uppercase tracking-widest font-bold">
                    Raw Schema Configuration
                  </p>
                  <div className="bg-surface-dark-3/50 border border-white/5 p-4 rounded-xl font-mono text-[9px] text-zinc-400 max-h-36 overflow-y-auto">
                    <pre>{JSON.stringify(inspectedNode.settings, null, 2)}</pre>
                  </div>
                </div>

                {inspectedOutputs && inspectedOutputs?.video?.src && (
                  <button
                    type="button"
                    data-testid="inspector-composite-video-btn"
                    onClick={() => {
                      onExportToCanvas({
                        video: {
                          ...inspectedOutputs.video,
                          aspectRatio: inspectedNode.settings?.aspectRatio || '9:16',
                          prompt: inspectedNode.settings?.prompt || '',
                          name:
                            inspectedNode.settings?.layerName ||
                            getNodeDefinition(inspectedNode.type)?.label ||
                            'Cinema Video Shot',
                        },
                      });
                      setInspectingNodeId(null);
                    }}
                    className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Composite on Editable Canvas
                  </button>
                )}

                {inspectedOutputs &&
                  !inspectedOutputs?.video?.src &&
                  (inspectedImage?.src || typeof inspectedImage === 'string') && (
                    <button
                      type="button"
                      data-testid="inspector-send-to-canvas-btn"
                      onClick={() => {
                        onExportToCanvas(inspectedOutputs);
                        setInspectingNodeId(null);
                      }}
                      className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold transition-colors"
                    >
                      Send This Node to Canvas
                    </button>
                  )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
