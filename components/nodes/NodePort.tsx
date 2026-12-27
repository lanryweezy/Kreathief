import { memo, useState, useCallback } from 'react';
import { NodePort as NodePortDefinition } from '../../types/nodes';
import { useNodeGraph } from '../../hooks/useNodeGraph';
import { getNodeDefinition } from '../../data/nodeDefinitions';

interface NodePortProps {
  port: NodePortDefinition;
  side: 'input' | 'output';
  nodeId: string;
  color: string;
  onMouseDown: (e: React.MouseEvent, nodeId: string, portId: string, side: 'input' | 'output') => void;
  onMouseUp: (e: React.MouseEvent, nodeId: string, portId: string, side: 'input' | 'output') => void;
}

export const PORT_TYPE_BG: Record<string, string> = {
  image: 'bg-blue-300',
  video: 'bg-slate-300',
  audio: 'bg-emerald-300',
  text: 'bg-zinc-200',
  string: 'bg-zinc-200',
  color: 'bg-zinc-400',
  number: 'bg-zinc-400',
  layer: 'bg-zinc-300',
  layers: 'bg-zinc-300',
  any: 'bg-zinc-400',
};

export const PORT_TYPE_HEX: Record<string, string> = {
  image: '#93c5fd',
  video: '#cbd5e1',
  audio: '#6ee7b7',
  text: '#e4e4e7',
  string: '#e4e4e7',
  color: '#a1a1aa',
  number: '#a1a1aa',
  layer: '#d4d4d8',
  layers: '#d4d4d8',
  any: '#a1a1aa',
};

function NodePort({ port, side, nodeId, color, onMouseDown, onMouseUp }: NodePortProps) {
  const resolvedBg = PORT_TYPE_BG[port.dataType] || color;
  const resolvedHex = PORT_TYPE_HEX[port.dataType] || '#a1a1aa';
  const [showTooltip, setShowTooltip] = useState(false);
  const wireState = useNodeGraph((s) => s.wireState);
  const graph = useNodeGraph((s) => s.graph);

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      onMouseDown(e, nodeId, port.id, side);
    },
    [nodeId, port.id, side, onMouseDown]
  );

  const handleMouseUp = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      onMouseUp(e, nodeId, port.id, side);
    },
    [nodeId, port.id, side, onMouseUp]
  );

  const handleMouseEnter = useCallback(() => setShowTooltip(true), []);
  const handleMouseLeave = useCallback(() => setShowTooltip(false), []);

  const isInput = side === 'input';

  let matchState: 'idle' | 'compatible' | 'incompatible' = 'idle';
  if (wireState?.isDrawing && graph && isInput && nodeId !== wireState.fromNode) {
    const fromNode = graph.nodes?.find((n) => n.id === wireState.fromNode);
    const fromPortDef = fromNode
      ? getNodeDefinition(fromNode.type)?.outputs.find((p) => p.id === wireState.fromPort)
      : null;
    const activeDataType = fromPortDef?.dataType;
    const isCompatible = activeDataType === 'any' || port.dataType === 'any' || port.dataType === activeDataType;
    matchState = isCompatible ? 'compatible' : 'incompatible';
  }

  const socketEl = (
    <span className="relative flex items-center justify-center w-4 h-4 shrink-0">
      <span
        className={`w-2.5 h-2.5 rounded-full ${resolvedBg} ring-2 ring-[#131419] transition-all duration-150 ${
          matchState === 'compatible'
            ? 'scale-125 ring-emerald-400/70 shadow-[0_0_12px_rgba(52,211,153,0.75)]'
            : matchState === 'incompatible'
              ? 'opacity-25 scale-75'
              : 'group-hover/port:scale-125 group-hover/port:ring-white/30'
        }`}
        style={
          matchState === 'compatible' ? undefined : showTooltip ? { boxShadow: `0 0 10px ${resolvedHex}88` } : undefined
        }
      />
    </span>
  );

  return (
    <div
      className={`group/port relative h-6 flex items-center gap-1.5 cursor-crosshair select-none ${
        isInput ? '-ml-[20px] justify-start' : '-mr-[20px] justify-end'
      } ${matchState === 'incompatible' ? 'opacity-35 pointer-events-none' : ''}`}
      onMouseDown={handleMouseDown}
      onMouseUp={handleMouseUp}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {isInput ? (
        <>
          {socketEl}
          <span className="text-[10px] font-medium text-zinc-400 group-hover/port:text-zinc-100 transition-colors truncate max-w-[92px]">
            {port.label}
          </span>
        </>
      ) : (
        <>
          <span className="text-[10px] font-medium text-zinc-400 group-hover/port:text-zinc-100 transition-colors truncate max-w-[92px] text-right">
            {port.label}
          </span>
          {socketEl}
        </>
      )}

      {showTooltip && (
        <div
          className={`absolute z-50 px-2 py-1 rounded-md bg-[#0b0c10]/95 border border-white/10 shadow-xl text-white text-[10px] whitespace-nowrap pointer-events-none flex items-center gap-1.5 ${
            isInput ? 'left-full ml-2 top-1/2 -translate-y-1/2' : 'right-full mr-2 top-1/2 -translate-y-1/2'
          }`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${resolvedBg}`} />
          <span className="font-medium">{port.label}</span>
          <span className="text-[9px] font-mono text-zinc-500 uppercase">{port.dataType}</span>
        </div>
      )}
    </div>
  );
}

export default memo(NodePort);
