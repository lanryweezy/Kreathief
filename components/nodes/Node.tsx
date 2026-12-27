import React, { memo, useCallback, useState } from 'react';
import { GraphNode } from '../../types/nodes';
import { getNodeDefinition } from '../../data/nodeDefinitions';
import { useNodeGraph } from '../../hooks/useNodeGraph';
import NodePort from './NodePort';
import * as Icons from '../icons';
import { CINEMA_CAMERA_RIG_SELECT_OPTIONS, CINEMA_OPTICAL_SELECT_OPTIONS } from '../../constants/cinemaCameraRigs';
import { FRONTIER_VIDEO_MODELS } from '../../services/falVideoService';
import { BRIDGE_CAPABLE_VIDEO_MODELS } from '../../services/artboardBridgeService';
import { VOICEOVER_MODELS, VOICEOVER_VOICE_PRESETS } from '../../services/falAudioService';
import { DUB_TARGET_LANGUAGES } from '../../services/videoDubService';

interface NodeProps {
  node: GraphNode;
  isSelected: boolean;
  isVisible?: boolean; // LOD Optimization
  output?: Record<string, any>;
  onMouseDown: (e: React.MouseEvent, nodeId: string) => void;
  onPortMouseDown: (e: React.MouseEvent, nodeId: string, portId: string, side: 'input' | 'output') => void;
  onPortMouseUp: (e: React.MouseEvent, nodeId: string, portId: string, side: 'input' | 'output') => void;
  onDelete?: () => void;
  onSettingsChange?: (key: string, value: any) => void;
  onInspect?: (nodeId: string) => void;
  onCompositeVideoToCanvas?: (videoOutput: Record<string, any>, node: GraphNode) => void;
}

const CATEGORY_ICON_STYLE: Record<string, string> = {
  input: 'bg-white/[0.04] text-zinc-300 border-white/[0.08]',
  ai: 'bg-white/[0.04] text-zinc-300 border-white/[0.08]',
  edit: 'bg-white/[0.04] text-zinc-300 border-white/[0.08]',
  layout: 'bg-white/[0.04] text-zinc-300 border-white/[0.08]',
  mockup: 'bg-white/[0.04] text-zinc-300 border-white/[0.08]',
  composite: 'bg-white/[0.04] text-zinc-300 border-white/[0.08]',
  export: 'bg-white/[0.04] text-zinc-300 border-white/[0.08]',
};

const CATEGORY_PORT_FALLBACK: Record<string, string> = {
  input: 'bg-zinc-300',
  ai: 'bg-zinc-300',
  edit: 'bg-zinc-300',
  layout: 'bg-zinc-300',
  mockup: 'bg-zinc-300',
  composite: 'bg-zinc-300',
  export: 'bg-zinc-300',
};

const CATEGORY_ACCENT_HEX: Record<string, string> = {
  input: 'rgba(255,255,255,0.34)',
  ai: 'rgba(255,255,255,0.34)',
  edit: 'rgba(255,255,255,0.34)',
  layout: 'rgba(255,255,255,0.34)',
  mockup: 'rgba(255,255,255,0.34)',
  composite: 'rgba(255,255,255,0.34)',
  export: 'rgba(255,255,255,0.34)',
};

/**
 * Quality Gap: The node workflow UI felt detached from the main app's high-fidelity aesthetic,
 * using static emojis and flat designs. Improved with glassmorphism, category-specific
 * gradients, and professional SVG iconography to match 'Pro' creative tool standards.
 */
export function Node({
  node,
  isSelected,
  isVisible = true,
  onMouseDown,
  onPortMouseDown,
  onPortMouseUp,
  onSettingsChange,
  onInspect,
  onCompositeVideoToCanvas,
}: NodeProps) {
  const [activeScenicId, setActiveScenicId] = useState<string>('tshirt');
  const removeNode = useNodeGraph((s) => s.removeNode);
  const selectNode = useNodeGraph((s) => s.selectNode);
  const toggleCollapseNode = useNodeGraph((s) => s.toggleCollapseNode);
  const nodeOutputs = useNodeGraph((s) => s.nodeOutputs);
  const executeGraph = useNodeGraph((s) => s.executeGraph);
  const isExecuting = useNodeGraph((s) => s.isExecuting);
  const executingNodeId = useNodeGraph((s) => s.executingNodeId);
  const nodeProgress = useNodeGraph((s) => s.nodeProgress);
  const nodeProgressStep = useNodeGraph((s) => s.nodeProgressStep);
  const nodeDurations = useNodeGraph((s) => s.nodeDurations);
  const def = getNodeDefinition(node.type);

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      if (e.shiftKey) {
        selectNode(node.id, true);
        return;
      }
      onMouseDown(e, node.id);
    },
    [onMouseDown, selectNode, node.id]
  );

  const handleDoubleClick = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      onInspect?.(node.id);
    },
    [onInspect, node.id]
  );

  const handleDelete = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      removeNode(node.id);
    },
    [removeNode, node.id]
  );

  if (!def) {
    return null;
  }

  const outputs = nodeOutputs[node.id];
  const hasOutput = outputs && Object.keys(outputs).length > 0;
  const imageOutput = outputs?.image as { src?: string } | undefined;

  const iconChipStyle = CATEGORY_ICON_STYLE[def.category] || 'bg-white/10 text-zinc-200 border-white/15';
  const portFallback = CATEGORY_PORT_FALLBACK[def.category] || 'bg-zinc-400';
  const accentHex = CATEGORY_ACCENT_HEX[def.category] || 'rgba(255,255,255,0.28)';
  const defaultNodeWidth = 240;

  const isExecutingNode = node.id === executingNodeId;

  return (
    <div
      className={`group/node absolute select-none cursor-grab active:cursor-grabbing rounded-xl transition-shadow duration-150 ${
        node.bypassed ? 'opacity-50 saturate-50' : ''
      }`}
      style={{
        left: node.x,
        top: node.y,
        width: node.width || defaultNodeWidth,
        boxShadow: isExecutingNode
          ? '0 0 0 1.5px rgba(52,211,153,0.9), 0 16px 40px rgba(0,0,0,0.65), 0 0 28px rgba(52,211,153,0.22)'
          : isSelected
            ? `0 0 0 1.5px ${accentHex}, 0 18px 42px rgba(0,0,0,0.68)`
            : '0 12px 32px rgba(0,0,0,0.52)',
      }}
      onMouseDown={handleMouseDown}
      onDoubleClick={handleDoubleClick}
    >
      <div
        className={`bg-[#131419]/96 backdrop-blur-xl rounded-xl border flex flex-col transition-colors ${
          isSelected ? 'border-white/25' : 'border-white/[0.08] hover:border-white/[0.16]'
        }`}
      >
        {/* Studio Header */}
        <div className="h-9 px-2.5 flex items-center gap-2 border-b border-white/[0.06] bg-white/[0.02] rounded-t-xl">
          <div className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${iconChipStyle}`}>
            {(() => {
              const NodeIcon = (Icons as any)[def.icon] || Icons.Box;
              return <NodeIcon className="w-3 h-3" />;
            })()}
          </div>
          <span className="text-[11.5px] font-medium text-zinc-100 truncate flex-1 tracking-[-0.01em]">
            {def.label}
          </span>
          {node.bypassed && (
            <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 text-[8.5px] font-semibold">
              Muted
            </span>
          )}
          {!node.bypassed && !isExecutingNode && nodeProgressStep?.[node.id] === 'Cached' && (
            <span className="px-1.5 py-0.5 rounded bg-white/[0.06] text-zinc-400 text-[8.5px] font-medium">Cached</span>
          )}
          {!node.bypassed &&
            !isExecutingNode &&
            nodeProgressStep?.[node.id] !== 'Cached' &&
            nodeDurations?.[node.id] !== undefined && (
              <span className="px-1.5 py-0.5 rounded bg-white/[0.05] text-zinc-400 text-[8.5px] font-mono">
                {nodeDurations[node.id]}ms
              </span>
            )}
          {isExecutingNode && (
            <div className="flex items-center gap-1 bg-emerald-500/15 text-emerald-300 px-1.5 py-0.5 rounded text-[8.5px] font-semibold">
              <Icons.Loader className="w-2.5 h-2.5 animate-spin" />
              <span>Run</span>
            </div>
          )}
          <div className="flex items-center gap-0.5 opacity-60 group-hover/node:opacity-100 transition-opacity">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleCollapseNode(node.id);
              }}
              aria-label={node.collapsed ? 'Expand node' : 'Collapse node'}
              title={node.collapsed ? 'Expand node (H)' : 'Collapse node (H)'}
              className="w-5 h-5 rounded-md hover:bg-white/10 flex items-center justify-center text-zinc-400 hover:text-white text-[11px] font-medium transition-colors"
            >
              {node.collapsed ? '+' : '-'}
            </button>
            {isSelected && !isExecutingNode && (
              <button
                type="button"
                onClick={handleDelete}
                aria-label="Delete node"
                title="Delete node"
                className="w-5 h-5 rounded-md hover:bg-rose-500/20 flex items-center justify-center text-zinc-400 hover:text-rose-300 transition-colors"
              >
                <Icons.X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        {/* Progress Bar Loader */}
        {isExecutingNode &&
          nodeProgress?.[node.id] !== undefined &&
          nodeProgress[node.id] > 0 &&
          nodeProgress[node.id] < 100 && (
            <div className="bg-[#0e0f14] px-3 py-1.5 border-b border-white/[0.06] space-y-1">
              <div className="flex justify-between text-[8.5px] font-mono text-zinc-400">
                <span>{nodeProgressStep?.[node.id] || 'Generating'}</span>
                <span className="text-emerald-400">{nodeProgress[node.id]}%</span>
              </div>
              <div className="w-full bg-white/[0.07] h-1 rounded-full overflow-hidden">
                <div
                  className="bg-emerald-400 h-full transition-all duration-300"
                  style={{ width: `${nodeProgress[node.id]}%` }}
                />
              </div>
            </div>
          )}

        {/* Ports Container — Clean 2-column row so inputs/outputs never overlap settings */}
        {(def.inputs.length > 0 || def.outputs.length > 0) && (
          <div className="flex items-start justify-between gap-2 px-3 py-2">
            <div className="space-y-1 min-w-0 flex-1">
              {def.inputs.map((port) => (
                <NodePort
                  key={port.id}
                  port={port}
                  side="input"
                  nodeId={node.id}
                  color={portFallback}
                  onMouseDown={onPortMouseDown}
                  onMouseUp={onPortMouseUp}
                />
              ))}
            </div>
            <div className="space-y-1 min-w-0 flex-1 flex flex-col items-end">
              {def.outputs.map((port) => (
                <NodePort
                  key={port.id}
                  port={port}
                  side="output"
                  nodeId={node.id}
                  color={portFallback}
                  onMouseDown={onPortMouseDown}
                  onMouseUp={onPortMouseUp}
                />
              ))}
            </div>
          </div>
        )}

        {/* Custom Interactive Settings Inputs */}
        {isVisible && !node.collapsed && (
          <div className="px-3 pb-3 space-y-2.5">
            {/* STICKY NOTE ANNOTATION NODE */}
            {node.type === 'sticky-note' && (
              <div className="space-y-1.5" onMouseDown={(e) => e.stopPropagation()}>
                <input
                  aria-label="Sticky note title"
                  type="text"
                  value={node.settings.title || ''}
                  onChange={(e) => onSettingsChange?.('title', e.target.value)}
                  placeholder="Section title..."
                  className="w-full bg-white/[0.05] border border-white/[0.12] rounded-lg px-2 py-1 text-[10px] font-semibold text-zinc-100 focus:outline-none focus:border-white/30"
                />
                <textarea
                  aria-label="Sticky note body"
                  rows={3}
                  value={node.settings.note || ''}
                  onChange={(e) => onSettingsChange?.('note', e.target.value)}
                  placeholder="Write pipeline notes..."
                  className="w-full bg-black/30 border border-white/10 rounded-lg px-2 py-1.5 text-[10px] text-zinc-200 focus:outline-none focus:border-white/30 resize-none"
                />
              </div>
            )}
            {/* TEXT PROMPT NODE */}
            {node.type === 'text-prompt' && (
              <div className="space-y-2 pt-1 border-t border-white/5" onMouseDown={(e) => e.stopPropagation()}>
                <div>
                  <label className="text-[9px] text-white/40 uppercase font-black tracking-wider block mb-1">
                    Prompt
                  </label>
                  <textarea
                    aria-label="Prompt"
                    className="w-full bg-surface-dark-1/80 border border-white/10 rounded-lg px-2 py-1 text-xs text-white placeholder-white/30 focus:outline-none focus:border-brand-500 transition-colors resize-none"
                    rows={2}
                    placeholder="Describe what to generate..."
                    value={node.settings.prompt || ''}
                    onChange={(e) => onSettingsChange?.('prompt', e.target.value)}
                  />
                </div>
                <div>
                  <label className="text-[9px] text-white/40 uppercase font-black tracking-wider block mb-1">
                    Negative Prompt
                  </label>
                  <input
                    aria-label="Negative prompt"
                    type="text"
                    className="w-full bg-surface-dark-1/80 border border-white/10 rounded-lg px-2 py-1 text-[10px] text-white placeholder-white/30 focus:outline-none focus:border-brand-500 transition-colors"
                    placeholder="Ugly, low quality, etc..."
                    value={node.settings.negativePrompt || ''}
                    onChange={(e) => onSettingsChange?.('negativePrompt', e.target.value)}
                  />
                </div>
              </div>
            )}

            {/* IMAGE UPLOAD & STYLE REFERENCE NODES */}
            {(node.type === 'image-upload' || node.type === 'style-reference') && (
              <div className="space-y-2 pt-1 border-t border-white/5" onMouseDown={(e) => e.stopPropagation()}>
                <label className="text-[9px] text-white/40 uppercase font-black tracking-wider block mb-1">
                  {node.type === 'image-upload' ? 'Upload Image' : 'Style Reference'}
                </label>
                {node.settings.src ? (
                  <div className="relative group rounded-lg overflow-hidden border border-white/10 aspect-video bg-surface-dark-2 flex items-center justify-center">
                    <img src={node.settings.src} alt="Uploaded reference" className="w-full h-full object-cover" />
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onSettingsChange?.('src', '');
                      }}
                      aria-label="Clear image"
                      className="absolute top-1 right-1 p-1 rounded-full bg-black/60 hover:bg-red-600 text-white/80 hover:text-white transition-colors"
                      title="Clear Image"
                    >
                      <Icons.X className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center border border-dashed border-white/15 hover:border-brand-500/50 rounded-lg py-4 px-2 cursor-pointer bg-white/[0.01] hover:bg-brand-500/[0.02] transition-all group">
                    <Icons.Upload className="w-4 h-4 text-white/30 group-hover:text-brand-400 transition-colors mb-1" />
                    <span className="text-[9px] text-white/40 group-hover:text-white/70">Click to upload image</span>
                    <input
                      aria-label="Upload image"
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          const reader = new FileReader();
                          reader.onload = () => {
                            if (typeof reader.result === 'string') {
                              onSettingsChange?.('src', reader.result);
                            }
                          };
                          reader.readAsDataURL(file);
                        }
                        // Reset so selecting the same file again re-triggers onChange
                        e.target.value = '';
                      }}
                    />
                  </label>
                )}

                {node.type === 'style-reference' && (
                  <div className="pt-1">
                    <div className="flex justify-between text-[8px] text-white/40 mb-1">
                      <span className="uppercase font-black tracking-wider">Strength</span>
                      <span className="font-mono font-bold text-brand-400">
                        {(node.settings.strength ?? 0.7).toFixed(1)}
                      </span>
                    </div>
                    <input
                      aria-label="Filter strength"
                      type="range"
                      min="0"
                      max="1"
                      step="0.1"
                      className="w-full h-1 bg-surface-dark-1 rounded-lg appearance-none cursor-pointer accent-brand-500 focus:outline-none"
                      value={node.settings.strength ?? 0.7}
                      onChange={(e) => onSettingsChange?.('strength', parseFloat(e.target.value))}
                    />
                  </div>
                )}
              </div>
            )}

            {/* NB3 3D CUTOUT LIBRARY NODE */}
            {node.type === 'nb3-cutout' && (
              <div className="space-y-1.5 pt-1 border-t border-white/5" onMouseDown={(e) => e.stopPropagation()}>
                <label className="text-[9px] text-zinc-400 uppercase font-medium tracking-wider block">
                  3D Cutout Search (0 Credits)
                </label>
                <input
                  aria-label="NB3 3D cutout query"
                  type="text"
                  className="w-full bg-surface-dark-1 border border-white/10 rounded-lg px-2 py-1 text-[10px] text-white focus:outline-none focus:border-white/30"
                  placeholder="e.g. gold crown, dj turntable, mango..."
                  value={node.settings.query || ''}
                  onChange={(e) => onSettingsChange?.('query', e.target.value)}
                />
              </div>
            )}

            {/* COLOR PALETTE NODE */}
            {node.type === 'color-palette' && (
              <div className="space-y-1.5 pt-1 border-t border-white/5" onMouseDown={(e) => e.stopPropagation()}>
                <label className="text-[9px] text-white/40 uppercase font-black tracking-wider block">
                  Palette Colors
                </label>
                <div className="flex flex-wrap gap-1">
                  {(node.settings.colors || []).map((color: string, idx: number) => (
                    <div
                      key={idx}
                      className="relative group flex items-center gap-1 bg-surface-dark-1/50 border border-white/5 rounded-full pl-0.5 pr-1 py-0.5"
                    >
                      <input
                        aria-label={`Color ${idx + 1}`}
                        type="color"
                        value={color}
                        onChange={(e) => {
                          const newColors = [...(node.settings.colors || [])];
                          newColors[idx] = e.target.value;
                          onSettingsChange?.('colors', newColors);
                        }}
                        className="w-3.5 h-3.5 rounded-full border-0 cursor-pointer bg-transparent overflow-hidden"
                        style={{ padding: 0 }}
                      />
                      <span className="text-[8px] font-mono font-bold text-white/50">{color.toUpperCase()}</span>
                      <button
                        onClick={() => {
                          const newColors = (node.settings.colors || []).filter((_: any, i: number) => i !== idx);
                          onSettingsChange?.('colors', newColors);
                        }}
                        aria-label="Remove color"
                        className="text-white/30 hover:text-red-400 text-[8px] ml-0.5"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                  <button
                    onClick={() => {
                      const newColors = [...(node.settings.colors || []), '#FFFFFF'];
                      onSettingsChange?.('colors', newColors);
                    }}
                    aria-label="Add color"
                    className="w-5 h-5 rounded-full border border-dashed border-white/20 hover:border-brand-500/50 flex items-center justify-center text-[10px] text-white/40 hover:text-brand-400 bg-white/[0.01]"
                  >
                    +
                  </button>
                </div>
              </div>
            )}

            {/* AI MODEL NODES (Flux, Gemini, Recraft, Seedream) */}
            {def.category === 'ai' && (
              <div className="space-y-2 pt-1 border-t border-white/5" onMouseDown={(e) => e.stopPropagation()}>
                {node.settings.width !== undefined && node.settings.height !== undefined && (
                  <div>
                    <label className="text-[9px] text-white/40 uppercase font-black tracking-wider block mb-1">
                      Dimensions
                    </label>
                    <select
                      aria-label="Dimensions"
                      value={`${node.settings.width}x${node.settings.height}`}
                      onChange={(e) => {
                        const [w, h] = e.target.value.split('x').map(Number);
                        onSettingsChange?.('width', w);
                        onSettingsChange?.('height', h);
                      }}
                      className="w-full bg-surface-dark-1 border border-white/10 rounded-lg px-2 py-1 text-[10px] text-white/80 focus:outline-none focus:border-brand-500"
                    >
                      <option value="1024x1024">Square (1024x1024)</option>
                      <option value="1024x768">Landscape (1024x768)</option>
                      <option value="768x1024">Portrait (768x1024)</option>
                      <option value="512x512">Square Low (512x512)</option>
                    </select>
                  </div>
                )}

                {node.type === 'ai-flux' && (
                  <div className="grid grid-cols-2 gap-1.5">
                    <div>
                      <label className="text-[9px] text-white/40 uppercase font-black tracking-wider block mb-1">
                        Model
                      </label>
                      <select
                        aria-label="Model"
                        value={node.settings.model || 'flux-schnell'}
                        onChange={(e) => onSettingsChange?.('model', e.target.value)}
                        className="w-full bg-surface-dark-1 border border-white/10 rounded-lg px-1.5 py-1 text-[9px] text-white/80 focus:outline-none focus:border-brand-500"
                      >
                        <option value="flux-schnell">Schnell (Fast)</option>
                        <option value="flux-dev">Dev (Quality)</option>
                        <option value="flux-pro">Pro (Ultra)</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[9px] text-white/40 uppercase font-black tracking-wider block mb-1">
                        Steps
                      </label>
                      <input
                        aria-label="Steps"
                        type="number"
                        min="1"
                        max="100"
                        value={node.settings.steps ?? 20}
                        onChange={(e) => onSettingsChange?.('steps', parseInt(e.target.value) || 20)}
                        className="w-full bg-surface-dark-1 border border-white/10 rounded-lg px-1.5 py-1 text-[9px] text-white/80 focus:outline-none focus:border-brand-500 font-mono"
                      />
                    </div>
                  </div>
                )}

                {node.type === 'ai-gemini' && (
                  <div>
                    <label className="text-[9px] text-white/40 uppercase font-black tracking-wider block mb-1">
                      AI Image Engine
                    </label>
                    <select
                      aria-label="AI Image Engine"
                      value={node.settings.model || 'nano-banana-3'}
                      onChange={(e) => onSettingsChange?.('model', e.target.value)}
                      className="w-full bg-surface-dark-1 border border-white/10 rounded-lg px-1.5 py-1 text-[9px] text-white/80 focus:outline-none focus:border-brand-500"
                    >
                      <option value="nano-banana-3">Studio AI Pro (Latest)</option>
                      <option value="nano-banana-2">Studio AI Fast</option>
                      <option value="gemini-pro-vision">Studio Vision Pro</option>
                    </select>
                  </div>
                )}

                {node.type === 'ai-recraft' && (
                  <div>
                    <label className="text-[9px] text-white/40 uppercase font-black tracking-wider block mb-1">
                      Art Style
                    </label>
                    <select
                      aria-label="Art style"
                      value={node.settings.style || 'digital_illustration'}
                      onChange={(e) => onSettingsChange?.('style', e.target.value)}
                      className="w-full bg-surface-dark-1 border border-white/10 rounded-lg px-1.5 py-1 text-[9px] text-white/80 focus:outline-none focus:border-brand-500"
                    >
                      <option value="digital_illustration">Digital Illustration</option>
                      <option value="vector_graphic">Vector Graphic</option>
                      <option value="line_art">Line Art</option>
                    </select>
                  </div>
                )}

                {/* Prompt Override Input inside AI Node itself */}
                {node.settings.prompt !== undefined && (
                  <div>
                    <label className="text-[9px] text-white/40 uppercase font-black tracking-wider block mb-1">
                      Prompt Override
                    </label>
                    <input
                      aria-label="Prompt override"
                      type="text"
                      className="w-full bg-surface-dark-1 border border-white/10 rounded-lg px-2 py-1 text-[10px] text-white focus:outline-none focus:border-brand-500"
                      placeholder="Optional inline prompt..."
                      value={node.settings.prompt || ''}
                      onChange={(e) => onSettingsChange?.('prompt', e.target.value)}
                    />
                  </div>
                )}

                {/* GORGEOUS GENERATE ACTION BUTTON */}
                <button
                  onClick={async (e) => {
                    e.stopPropagation();
                    await executeGraph();
                  }}
                  disabled={isExecuting}
                  className="w-full mt-2 py-1.5 px-3 text-[10px] font-semibold bg-white hover:bg-zinc-200 text-zinc-950 rounded-lg transition-colors flex items-center justify-center gap-1.5 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isExecuting ? (
                    <>
                      <Icons.Loader className="w-3 h-3 animate-spin" />
                      <span>Generating...</span>
                    </>
                  ) : (
                    <>
                      <Icons.Sparkles className="w-3 h-3" />
                      <span>Generate Image</span>
                    </>
                  )}
                </button>
              </div>
            )}

            {/* EDIT FILTER NODE */}
            {node.type === 'filter' && (
              <div className="space-y-1.5 pt-1 border-t border-white/5" onMouseDown={(e) => e.stopPropagation()}>
                <label className="text-[9px] text-white/40 uppercase font-black tracking-wider block">
                  Filters & adjustments
                </label>
                {['brightness', 'contrast', 'saturation'].map((adj) => (
                  <div key={adj} className="space-y-0.5">
                    <div className="flex justify-between text-[8px] text-white/40">
                      <span
                        className="capitalize cursor-pointer hover:text-white transition-colors"
                        title="Double-click to reset to 100%"
                        onDoubleClick={() => onSettingsChange?.(adj, 100)}
                      >
                        {adj}
                      </span>
                      <span className="font-mono">{node.settings[adj] ?? 100}%</span>
                    </div>
                    <input
                      aria-label={adj}
                      type="range"
                      min="0"
                      max="200"
                      className="w-full h-1 bg-surface-dark-1 rounded-lg appearance-none cursor-pointer accent-brand-500 focus:outline-none"
                      value={node.settings[adj] ?? 100}
                      onChange={(e) => onSettingsChange?.(adj, parseInt(e.target.value))}
                    />
                  </div>
                ))}
              </div>
            )}

            {/* COMPOSITE MERGE LAYERS NODE */}
            {node.type === 'merge-layers' && (
              <div className="space-y-1.5 pt-1 border-t border-white/5" onMouseDown={(e) => e.stopPropagation()}>
                <label className="text-[9px] text-zinc-400 uppercase font-medium tracking-wider block">
                  Blend Mode & Opacity
                </label>
                <select
                  aria-label="Merge blend mode"
                  value={node.settings.blendMode || 'normal'}
                  onChange={(e) => onSettingsChange?.('blendMode', e.target.value)}
                  className="w-full bg-surface-dark-1 border border-white/10 rounded-lg px-2 py-1 text-[10px] text-white focus:outline-none focus:border-white/30"
                >
                  <option value="normal">Normal</option>
                  <option value="multiply">Multiply</option>
                  <option value="screen">Screen</option>
                  <option value="overlay">Overlay</option>
                  <option value="soft-light">Soft Light</option>
                  <option value="color-dodge">Color Dodge</option>
                </select>
                <div className="flex justify-between text-[8px] text-white/40">
                  <span>Opacity</span>
                  <span className="font-mono">{Math.round((node.settings.opacity ?? 1) * 100)}%</span>
                </div>
                <input
                  aria-label="Merge opacity"
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={node.settings.opacity ?? 1}
                  onChange={(e) => onSettingsChange?.('opacity', parseFloat(e.target.value))}
                  className="w-full h-1 bg-surface-dark-1 rounded-lg appearance-none cursor-pointer accent-white"
                />
              </div>
            )}

            {/* COMPOSITE A/B SPLIT COMPARE NODE */}
            {node.type === 'compare-ab' && (
              <div className="space-y-1.5 pt-1 border-t border-white/5" onMouseDown={(e) => e.stopPropagation()}>
                <div className="flex justify-between text-[8px] text-zinc-400 uppercase font-medium tracking-wider">
                  <span>Before (A)</span>
                  <span>{node.settings.split ?? 50}%</span>
                  <span>After (B)</span>
                </div>
                {outputs?.before?.src && outputs?.after?.src ? (
                  <div className="relative w-full h-28 rounded-lg overflow-hidden border border-white/15 bg-black/50">
                    <img
                      src={outputs.after.src}
                      alt="After"
                      className="absolute inset-0 w-full h-full object-contain"
                    />
                    <div
                      className="absolute inset-0 overflow-hidden"
                      style={{ clipPath: `inset(0 ${100 - (node.settings.split ?? 50)}% 0 0)` }}
                    >
                      <img src={outputs.before.src} alt="Before" className="w-full h-full object-contain" />
                    </div>
                    <div
                      className="absolute top-0 bottom-0 w-0.5 bg-white shadow-[0_0_6px_rgba(255,255,255,0.6)]"
                      style={{ left: `${node.settings.split ?? 50}%` }}
                    />
                  </div>
                ) : (
                  <div className="text-[9px] text-white/40 bg-black/30 rounded-lg px-2 py-2 text-center">
                    Connect Before &amp; After then Run
                  </div>
                )}
                <input
                  aria-label="Before and after split slider"
                  type="range"
                  min="0"
                  max="100"
                  value={node.settings.split ?? 50}
                  onChange={(e) => onSettingsChange?.('split', parseInt(e.target.value, 10))}
                  className="w-full h-1 bg-surface-dark-1 rounded-lg appearance-none cursor-pointer accent-white"
                />
              </div>
            )}

            {/* EDIT UPSCALE NODE */}
            {node.type === 'upscale' && (
              <div className="space-y-1.5 pt-1 border-t border-white/5" onMouseDown={(e) => e.stopPropagation()}>
                <label className="text-[9px] text-white/40 uppercase font-black tracking-wider block">
                  Upscale Factor
                </label>
                <select
                  aria-label="Upscale factor"
                  value={node.settings.scale || 2}
                  onChange={(e) => onSettingsChange?.('scale', parseInt(e.target.value))}
                  className="w-full bg-surface-dark-1 border border-white/10 rounded-lg px-2 py-1 text-[10px] text-white focus:outline-none focus:border-brand-500"
                >
                  <option value={2}>2x Scale</option>
                  <option value={4}>4x Ultra High</option>
                </select>
              </div>
            )}

            {/* EDIT TEXT OVERLAY NODE */}
            {node.type === 'text-overlay' && (
              <div className="space-y-1.5 pt-1 border-t border-white/5" onMouseDown={(e) => e.stopPropagation()}>
                <label className="text-[9px] text-white/40 uppercase font-black tracking-wider block">
                  Text Overlay
                </label>
                <input
                  aria-label="Text overlay"
                  type="text"
                  className="w-full bg-surface-dark-1 border border-white/10 rounded-lg px-2 py-1 text-[10px] text-white focus:outline-none focus:border-brand-500"
                  placeholder="Overlay text..."
                  value={node.settings.text || ''}
                  onChange={(e) => onSettingsChange?.('text', e.target.value)}
                />
                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label className="text-[8px] text-white/40">Font Size</label>
                    <input
                      aria-label="Font size"
                      type="number"
                      className="w-full bg-surface-dark-1 border border-white/10 rounded-lg px-1.5 py-0.5 text-[9px] text-white focus:outline-none focus:border-brand-500"
                      value={node.settings.fontSize ?? 72}
                      onChange={(e) => onSettingsChange?.('fontSize', parseInt(e.target.value) || 72)}
                    />
                  </div>
                  <div>
                    <label className="text-[8px] text-white/40 block">Color</label>
                    <div className="flex items-center gap-1 mt-0.5">
                      <input
                        aria-label="Text color"
                        type="color"
                        className="w-4 h-4 rounded cursor-pointer border-0 bg-transparent"
                        value={node.settings.color || '#FFFFFF'}
                        onChange={(e) => onSettingsChange?.('color', e.target.value)}
                      />
                      <span className="text-[8px] font-mono">{node.settings.color || '#FFFFFF'}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* BRAND KIT NODE */}
            {node.type === 'brand-kit' && (
              <div className="space-y-2 pt-1 border-t border-white/5" onMouseDown={(e) => e.stopPropagation()}>
                <label className="text-[9px] text-white/40 uppercase font-black tracking-wider block mb-1">
                  Brand Swatches
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {['primaryColor', 'secondaryColor', 'tertiaryColor'].map((key) => {
                    const label = key.replace('Color', '');
                    const color =
                      node.settings[key] ||
                      (key === 'primaryColor' ? '#18181B' : key === 'secondaryColor' ? '#71717A' : '#FFFFFF');
                    return (
                      <div
                        key={key}
                        className="flex flex-col items-center bg-surface-dark-1/40 border border-white/5 p-1.5 rounded-lg gap-1"
                      >
                        <span className="text-[8px] font-mono text-zinc-500 font-bold capitalize">{label}</span>
                        <input
                          aria-label={`${label} color`}
                          type="color"
                          value={color}
                          onChange={(e) => onSettingsChange?.(key, e.target.value)}
                          className="w-8 h-8 rounded-lg cursor-pointer border border-white/10 bg-transparent overflow-hidden"
                          style={{ padding: 0 }}
                        />
                        <span className="text-[9px] font-mono text-zinc-400 font-bold">{color.toUpperCase()}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* CANVAS LAYER NODE */}
            {node.type === 'canvas-layer' && (
              <div className="space-y-2 pt-1 border-t border-white/5" onMouseDown={(e) => e.stopPropagation()}>
                <label className="text-[9px] text-white/40 uppercase font-black tracking-wider block mb-1">
                  Active Target Layer
                </label>
                <select
                  aria-label="Active target layer"
                  value={node.settings.layerId || 'layer_1'}
                  onChange={(e) => {
                    const names: Record<string, string> = {
                      layer_1: 'Vector Path 1',
                      layer_2: 'Headline Brand Text',
                      layer_3: 'Product Cutout Mask',
                    };
                    onSettingsChange?.('layerId', e.target.value);
                    onSettingsChange?.('layerName', names[e.target.value] || 'Canvas Layer');
                  }}
                  className="w-full bg-surface-dark-1 border border-white/10 rounded-lg px-2 py-1 text-[10px] text-white focus:outline-none focus:border-brand-500 font-bold"
                >
                  <option value="layer_1">Vector Path 1 (Pen Tool)</option>
                  <option value="layer_2">Headline Brand Text (Text Tool)</option>
                  <option value="layer_3">Product Cutout Mask (Mask Tool)</option>
                </select>
                <div className="flex items-center gap-1.5 mt-2 bg-brand-500/5 px-2 py-1 border border-brand-500/10 rounded-lg">
                  <div className="w-1.5 h-1.5 rounded-full bg-brand-400 animate-pulse" />
                  <span className="text-[8px] font-mono text-brand-300 font-bold uppercase tracking-wider">
                    Listening live...
                  </span>
                </div>
              </div>
            )}

            {/* TYPOGRAPHIC STYLE NODE */}
            {node.type === 'typographic-style' && (
              <div className="space-y-2 pt-1 border-t border-white/5" onMouseDown={(e) => e.stopPropagation()}>
                <label className="text-[9px] text-white/40 uppercase font-black tracking-wider block mb-1">
                  Text Style Settings
                </label>
                <input
                  aria-label="Text style input"
                  type="text"
                  className="w-full bg-surface-dark-1 border border-white/10 rounded-lg px-2 py-1 text-[10px] text-white focus:outline-none"
                  placeholder="Enter stylized text..."
                  value={node.settings.text || ''}
                  onChange={(e) => onSettingsChange?.('text', e.target.value)}
                />
                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label className="text-[8px] text-white/40 block mb-0.5">Font Family</label>
                    <select
                      aria-label="Font family"
                      value={node.settings.fontFamily || 'Inter'}
                      onChange={(e) => onSettingsChange?.('fontFamily', e.target.value)}
                      className="w-full bg-surface-dark-1 border border-white/10 rounded-lg px-1.5 py-0.5 text-[9px] text-white focus:outline-none"
                    >
                      <option value="Inter">Inter</option>
                      <option value="Bebas Neue">Bebas Neue</option>
                      <option value="Lobster">Lobster</option>
                      <option value="Pacifico">Pacifico</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[8px] text-white/40 block mb-0.5">Color</label>
                    <div className="flex items-center gap-1 mt-0.5">
                      <input
                        aria-label="Style text color"
                        type="color"
                        value={node.settings.color || '#E4E4E7'}
                        onChange={(e) => onSettingsChange?.('color', e.target.value)}
                        className="w-5 h-5 rounded cursor-pointer border border-white/10 bg-transparent overflow-hidden"
                        style={{ padding: 0 }}
                      />
                      <span className="text-[8px] font-mono font-bold text-zinc-400">
                        {String(node.settings.color || '#E4E4E7').toUpperCase()}
                      </span>
                    </div>
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-[8px] text-white/40 mb-1">
                    <span className="uppercase font-black tracking-wider">Curvature</span>
                    <span className="font-mono font-bold text-brand-400">{node.settings.curvature ?? 50}%</span>
                  </div>
                  <input
                    aria-label="Curvature"
                    type="range"
                    min="0"
                    max="100"
                    className="w-full h-1 bg-surface-dark-1 rounded-lg appearance-none cursor-pointer accent-brand-500"
                    value={node.settings.curvature ?? 50}
                    onChange={(e) => onSettingsChange?.('curvature', parseInt(e.target.value))}
                  />
                </div>
              </div>
            )}

            {/* CINEMA VIDEO, START/END BRIDGE & KLING O1 V2V NODES (Task 9) */}
            {(node.type === 'cinema-video' || node.type === 'start-end-bridge' || node.type === 'video-edit-o1') && (
              <div className="space-y-2 pt-1 border-t border-white/5" onMouseDown={(e) => e.stopPropagation()}>
                {node.type !== 'video-edit-o1' && (
                  <div>
                    <label className="text-[8px] text-white/40 uppercase font-black tracking-wider block mb-0.5">
                      Cinema Model
                    </label>
                    <select
                      aria-label="Cinema Video Model"
                      value={node.settings.model || 'fal-ai/happy-wan/image-to-video'}
                      onChange={(e) => onSettingsChange?.('model', e.target.value)}
                      className="w-full bg-surface-dark-1 border border-white/10 rounded-lg px-1.5 py-1 text-[9px] text-white focus:outline-none focus:border-white/30"
                    >
                      {(node.type === 'start-end-bridge'
                        ? BRIDGE_CAPABLE_VIDEO_MODELS
                        : FRONTIER_VIDEO_MODELS.filter((m) => m.mode !== 'v2v')
                      ).map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.shortLabel} ({m.credits} cr)
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="text-[8px] text-white/40 uppercase font-black tracking-wider block mb-0.5">
                    Render Tier (Draft -&gt; Final)
                  </label>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: '480p', label: '480p Draft' },
                        { id: '720p', label: '720p' },
                        { id: '1080p', label: '1080p Final' },
                      ] as const
                    ).map((tier) => (
                      <button
                        key={tier.id}
                        type="button"
                        onClick={() => onSettingsChange?.('resolution', tier.id)}
                        className={`py-0.5 px-1 rounded text-[8px] font-medium border cursor-pointer transition-colors ${
                          (node.settings.resolution || '480p') === tier.id
                            ? 'bg-white text-zinc-950 border-white font-semibold'
                            : 'bg-surface-dark-1 text-zinc-400 border-white/10 hover:text-white'
                        }`}
                      >
                        {tier.label}
                      </button>
                    ))}
                  </div>
                </div>

                {node.type !== 'video-edit-o1' && (
                  <div className="grid grid-cols-2 gap-1.5">
                    <div>
                      <label className="text-[8px] text-white/40 uppercase font-black tracking-wider block mb-0.5">
                        Camera Rig
                      </label>
                      <select
                        aria-label="Camera Rig"
                        value={node.settings.rigId || 'dolly-push-in'}
                        onChange={(e) => onSettingsChange?.('rigId', e.target.value)}
                        className="w-full bg-surface-dark-1 border border-white/10 rounded-lg px-1.5 py-1 text-[9px] text-white focus:outline-none"
                      >
                        {CINEMA_CAMERA_RIG_SELECT_OPTIONS.map((r) => (
                          <option key={r.value} value={r.value}>
                            {r.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[8px] text-white/40 uppercase font-black tracking-wider block mb-0.5">
                        Optical Lens
                      </label>
                      <select
                        aria-label="Optical Lens"
                        value={node.settings.opticalId || 'none'}
                        onChange={(e) => onSettingsChange?.('opticalId', e.target.value)}
                        className="w-full bg-surface-dark-1 border border-white/10 rounded-lg px-1.5 py-1 text-[9px] text-white focus:outline-none"
                      >
                        {CINEMA_OPTICAL_SELECT_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label className="text-[8px] text-white/40 uppercase font-black tracking-wider block mb-0.5">
                      Ratio
                    </label>
                    <select
                      aria-label="Video Aspect Ratio"
                      value={node.settings.aspectRatio || '9:16'}
                      onChange={(e) => onSettingsChange?.('aspectRatio', e.target.value)}
                      className="w-full bg-surface-dark-1 border border-white/10 rounded-lg px-1.5 py-1 text-[9px] text-white focus:outline-none"
                    >
                      <option value="9:16">9:16 Reel</option>
                      <option value="16:9">16:9 Cinema</option>
                      <option value="1:1">1:1 Square</option>
                      <option value="4:5">4:5 Feed</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[8px] text-white/40 uppercase font-black tracking-wider block mb-0.5">
                      Length
                    </label>
                    <select
                      aria-label="Video Duration"
                      value={node.settings.duration || '5'}
                      onChange={(e) => onSettingsChange?.('duration', e.target.value)}
                      className="w-full bg-surface-dark-1 border border-white/10 rounded-lg px-1.5 py-1 text-[9px] text-white focus:outline-none"
                    >
                      <option value="5">5s</option>
                      <option value="8">8s</option>
                      <option value="10">10s</option>
                    </select>
                  </div>
                </div>

                <input
                  aria-label="Cinema motion prompt"
                  type="text"
                  value={node.settings.prompt || ''}
                  onChange={(e) => onSettingsChange?.('prompt', e.target.value)}
                  placeholder={node.type === 'video-edit-o1' ? 'Edit lighting or style...' : 'Motion direction...'}
                  className="w-full bg-surface-dark-1 border border-white/10 rounded-lg px-2 py-1 text-[9px] text-white placeholder-white/30 focus:outline-none focus:border-white/30"
                />

                {node.type !== 'video-edit-o1' && (
                  <label className="flex items-center gap-1.5 text-[9px] text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(node.settings.generateAudio)}
                      onChange={(e) => onSettingsChange?.('generateAudio', e.target.checked)}
                      className="accent-white cursor-pointer"
                    />
                    <span>Native Cinema Audio</span>
                  </label>
                )}
              </div>
            )}

            {/* TALKING PRESENTER NODE (Task 16) */}
            {node.type === 'talking-presenter' && (
              <div className="space-y-2 pt-1 border-t border-white/5" onMouseDown={(e) => e.stopPropagation()}>
                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label className="text-[8px] text-white/40 uppercase font-black tracking-wider block mb-0.5">
                      Voice Engine
                    </label>
                    <select
                      aria-label="Talking Presenter Voice Engine"
                      value={node.settings.voiceModel || 'fal-ai/minimax/speech-02-turbo'}
                      onChange={(e) => onSettingsChange?.('voiceModel', e.target.value)}
                      className="w-full bg-surface-dark-1 border border-white/10 rounded-lg px-1.5 py-1 text-[9px] text-white focus:outline-none focus:border-white/30"
                    >
                      {VOICEOVER_MODELS.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.shortLabel} ({m.credits} cr)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[8px] text-white/40 uppercase font-black tracking-wider block mb-0.5">
                      Voice Preset
                    </label>
                    <select
                      aria-label="Talking Presenter Voice Preset"
                      value={node.settings.voicePresetId || 'church-authority'}
                      onChange={(e) => onSettingsChange?.('voicePresetId', e.target.value)}
                      className="w-full bg-surface-dark-1 border border-white/10 rounded-lg px-1.5 py-1 text-[9px] text-white focus:outline-none focus:border-white/30"
                    >
                      {VOICEOVER_VOICE_PRESETS.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <textarea
                  aria-label="Talking Presenter Script"
                  rows={2}
                  value={node.settings.script || ''}
                  onChange={(e) => onSettingsChange?.('script', e.target.value)}
                  placeholder="Optional script (if Audio port not wired)..."
                  className="w-full bg-surface-dark-1 border border-white/10 rounded-lg px-2 py-1 text-[9px] text-white placeholder-white/30 focus:outline-none focus:border-white/30 resize-none"
                />
              </div>
            )}

            {/* VIDEO DUBBING & LOCALIZATION NODE (Task 16) */}
            {node.type === 'video-dub' && (
              <div className="space-y-2 pt-1 border-t border-white/5" onMouseDown={(e) => e.stopPropagation()}>
                <div>
                  <label className="text-[8px] text-white/40 uppercase font-black tracking-wider block mb-0.5">
                    Target Language
                  </label>
                  <select
                    aria-label="Dub Target Language"
                    value={node.settings.targetLanguage || 'fr'}
                    onChange={(e) => onSettingsChange?.('targetLanguage', e.target.value)}
                    className="w-full bg-surface-dark-1 border border-white/10 rounded-lg px-1.5 py-1 text-[9px] text-white focus:outline-none focus:border-white/30"
                  >
                    {DUB_TARGET_LANGUAGES.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label className="text-[8px] text-white/40 uppercase font-black tracking-wider block mb-0.5">
                      Voice TTS
                    </label>
                    <select
                      aria-label="Dub Voice Engine"
                      value={node.settings.voiceModel || 'fal-ai/elevenlabs/tts/multilingual-v2'}
                      onChange={(e) => onSettingsChange?.('voiceModel', e.target.value)}
                      className="w-full bg-surface-dark-1 border border-white/10 rounded-lg px-1.5 py-1 text-[9px] text-white focus:outline-none"
                    >
                      {VOICEOVER_MODELS.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.shortLabel}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[8px] text-white/40 uppercase font-black tracking-wider block mb-0.5">
                      Lip-Sync
                    </label>
                    <select
                      aria-label="Dub LipSync Engine"
                      value={node.settings.lipSyncModel || 'fal-ai/sync-lipsync/v2'}
                      onChange={(e) => onSettingsChange?.('lipSyncModel', e.target.value)}
                      className="w-full bg-surface-dark-1 border border-white/10 rounded-lg px-1.5 py-1 text-[9px] text-white focus:outline-none"
                    >
                      <option value="fal-ai/sync-lipsync/v2">Sync v2 (50 cr)</option>
                      <option value="fal-ai/kling-video/lipsync/audio-to-video">Kling (50 cr)</option>
                    </select>
                  </div>
                </div>
                <input
                  aria-label="Optional Source Script"
                  type="text"
                  value={node.settings.sourceScript || ''}
                  onChange={(e) => onSettingsChange?.('sourceScript', e.target.value)}
                  placeholder="Optional script override (skips Whisper)..."
                  className="w-full bg-surface-dark-1 border border-white/10 rounded-lg px-2 py-1 text-[9px] text-white placeholder-white/30 focus:outline-none focus:border-white/30"
                />
              </div>
            )}

            {/* MOCKUP SCENIC PRESET NODE */}
            {node.type === 'mockup-scenic-preset' && (
              <div className="space-y-2 pt-1 border-t border-white/5" onMouseDown={(e) => e.stopPropagation()}>
                <label className="text-[9px] text-white/40 uppercase font-black tracking-wider block mb-1">
                  Scenic Renders (10 Concurrent)
                </label>
                {outputs?.images ? (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-5 gap-1">
                      {outputs.images.map((img: any) => {
                        const isActive = img.id === activeScenicId;
                        return (
                          <button
                            key={img.id}
                            title={img.name}
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveScenicId(img.id);
                            }}
                            className={`aspect-square rounded border overflow-hidden bg-surface-dark-2 transition-all ${
                              isActive
                                ? 'border-brand-500 scale-105 ring-1 ring-brand-500'
                                : 'border-white/10 hover:border-white/30'
                            }`}
                          >
                            <img src={img.src} alt="" className="w-full h-full object-cover" />
                          </button>
                        );
                      })}
                    </div>
                    {(() => {
                      const featured = outputs.images.find((x: any) => x.id === activeScenicId) || outputs.images[0];
                      return (
                        <div className="rounded-lg overflow-hidden border border-white/10 aspect-video relative bg-surface-dark-3 flex flex-col justify-end">
                          <img src={featured.src} alt="" className="w-full h-full object-cover opacity-80" />
                          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-1.5">
                            <span className="text-[8px] font-bold text-white uppercase tracking-wider">
                              {featured.name}
                            </span>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                ) : (
                  <div className="py-3 px-2 rounded-lg border border-dashed border-white/10 bg-white/[0.01] text-center">
                    <span className="text-[9px] text-zinc-500">Run graph to render 10 mockups concurrently</span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Output Previews */}
        {isVisible && hasOutput && outputs?.video?.src && (
          <div className="px-3 pb-3 space-y-2" onMouseDown={(e) => e.stopPropagation()}>
            <div className="w-full rounded-lg bg-surface-dark-2 border border-white/[0.12] overflow-hidden">
              <video
                src={outputs.video.src}
                poster={outputs.video.posterSrc}
                controls
                muted
                loop
                playsInline
                className="w-full h-28 object-cover bg-black"
              />
            </div>
            {onCompositeVideoToCanvas && (
              <button
                type="button"
                data-testid="node-composite-video-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  onCompositeVideoToCanvas(outputs.video, node);
                }}
                className="w-full py-1.5 px-2.5 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-[9.5px] font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Icons.Sparkles className="w-3 h-3" />
                <span>Composite on Editable Canvas</span>
              </button>
            )}
          </div>
        )}

        {isVisible && node.type !== 'mockup-scenic-preset' && hasOutput && !outputs?.video?.src && imageOutput?.src && (
          <div className="px-3 pb-3">
            <div className="w-full h-24 rounded-lg bg-surface-dark-2 border border-white/5 overflow-hidden flex items-center justify-center">
              <img src={imageOutput.src} alt="" className="w-full h-full object-cover opacity-70" />
            </div>
          </div>
        )}

        {isVisible && hasOutput && !imageOutput?.src && !outputs?.video?.src && (
          <div className="px-3 pb-2">
            <div className="text-[10px] text-white/40 truncate">
              {Object.keys(outputs)
                .filter((k) => k !== 'image')
                .slice(0, 2)
                .join(', ')}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default memo(Node);
