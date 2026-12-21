import React, { memo } from 'react';
import type { GraphNode, GraphWire } from '../../types/nodes';
import { getNodeDefinition } from '../../data/nodeDefinitions';

interface NodeMinimapProps {
  nodes: GraphNode[];
  wires: GraphWire[];
  selectedNodeId: string | null;
  viewport: { x: number; y: number; zoom: number };
  onNavigate: (nextViewport: { x: number; y: number }) => void;
}

const CATEGORY_HEX: Record<string, string> = {
  input: '#3b82f6',
  ai: '#a855f7',
  edit: '#22c55e',
  layout: '#f97316',
  mockup: '#ec4899',
  composite: '#06b6d4',
  export: '#ef4444',
};

const MAP_W = 180;
const MAP_H = 112;

export const NodeMinimap: React.FC<NodeMinimapProps> = memo(
  ({ nodes, wires, selectedNodeId, viewport, onNavigate }) => {
    if (nodes.length === 0) {
      return null;
    }

    const minX = Math.min(...nodes.map((n) => n.x)) - 120;
    const minY = Math.min(...nodes.map((n) => n.y)) - 120;
    const maxX = Math.max(...nodes.map((n) => n.x + (n.width || 220))) + 120;
    const maxY = Math.max(...nodes.map((n) => n.y + 220)) + 120;
    const spanX = Math.max(400, maxX - minX);
    const spanY = Math.max(300, maxY - minY);
    const scale = Math.min(MAP_W / spanX, MAP_H / spanY);

    const toMapX = (wx: number) => (wx - minX) * scale;
    const toMapY = (wy: number) => (wy - minY) * scale;

    const viewW = typeof window !== 'undefined' ? window.innerWidth / viewport.zoom : 1200;
    const viewH = typeof window !== 'undefined' ? window.innerHeight / viewport.zoom : 800;
    const viewLeft = -viewport.x / viewport.zoom;
    const viewTop = -viewport.y / viewport.zoom;

    const handleClick = (e: React.MouseEvent<SVGSVGElement>) => {
      e.stopPropagation();
      const rect = e.currentTarget.getBoundingClientRect();
      const clickX = e.clientX - rect.left;
      const clickY = e.clientY - rect.top;
      const worldX = clickX / scale + minX;
      const worldY = clickY / scale + minY;
      const screenW = typeof window !== 'undefined' ? window.innerWidth : 1200;
      const screenH = typeof window !== 'undefined' ? window.innerHeight : 800;
      onNavigate({
        x: Math.round(screenW / 2 - worldX * viewport.zoom),
        y: Math.round(screenH / 2 - worldY * viewport.zoom),
      });
    };

    return (
      <div
        data-testid="node-graph-minimap"
        className="absolute bottom-4 right-4 z-30 rounded-xl bg-[#0e1016]/90 border border-white/10 p-2 shadow-2xl backdrop-blur-md select-none"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-1 px-0.5">
          <span className="text-[9px] font-black uppercase tracking-widest text-zinc-400">Minimap</span>
          <span className="text-[9px] font-mono text-zinc-500">Click to pan</span>
        </div>
        <svg
          width={MAP_W}
          height={MAP_H}
          onClick={handleClick}
          className="rounded-lg bg-black/50 cursor-crosshair block"
        >
          {wires.map((w) => {
            const from = nodes.find((n) => n.id === w.fromNode);
            const to = nodes.find((n) => n.id === w.toNode);
            if (!from || !to) {
              return null;
            }
            return (
              <line
                key={w.id}
                x1={toMapX(from.x + (from.width || 220))}
                y1={toMapY(from.y + 60)}
                x2={toMapX(to.x)}
                y2={toMapY(to.y + 60)}
                stroke="rgba(255,255,255,0.22)"
                strokeWidth={1}
              />
            );
          })}
          {nodes.map((n) => {
            const def = getNodeDefinition(n.type);
            const fill = CATEGORY_HEX[def?.category || 'input'] || '#a855f7';
            const isSel = n.id === selectedNodeId;
            return (
              <rect
                key={n.id}
                x={toMapX(n.x)}
                y={toMapY(n.y)}
                width={Math.max(8, (n.width || 220) * scale)}
                height={Math.max(6, 160 * scale)}
                rx={2}
                fill={fill}
                fillOpacity={n.bypassed ? 0.3 : 0.85}
                stroke={isSel ? '#ffffff' : 'none'}
                strokeWidth={isSel ? 1.5 : 0}
              />
            );
          })}
          {/* Live Viewport Box */}
          <rect
            x={toMapX(viewLeft)}
            y={toMapY(viewTop)}
            width={Math.max(12, viewW * scale)}
            height={Math.max(10, viewH * scale)}
            fill="rgba(168,85,247,0.12)"
            stroke="#a855f7"
            strokeWidth={1}
            rx={2}
          />
        </svg>
      </div>
    );
  }
);

NodeMinimap.displayName = 'NodeMinimap';
