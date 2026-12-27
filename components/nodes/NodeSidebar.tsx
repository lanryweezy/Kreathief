import React, { useState, useMemo, useCallback } from 'react';
import { NodeCategory } from '../../types/nodes';
import { NODE_DEFINITIONS, getNodesByCategory } from '../../data/nodeDefinitions';
import * as Icons from '../icons';
import { fuzzyMatch } from '../../utils/search';

interface NodeSidebarProps {
  onAddNode: (type: string, x: number, y: number) => void;
}

const CATEGORIES: { id: NodeCategory; label: string; icon: string }[] = [
  { id: 'input', label: 'Input', icon: 'Upload' },
  { id: 'ai', label: 'AI Models', icon: 'Zap' },
  { id: 'edit', label: 'Edit', icon: 'Edit' },
  { id: 'mockup', label: 'Mockup', icon: 'Box' },
  { id: 'layout', label: 'Layout', icon: 'Layout' },
  { id: 'composite', label: 'Composite', icon: 'Layers' },
  { id: 'export', label: 'Export', icon: 'Download' },
];

const CATEGORY_ICON_STYLE: Record<NodeCategory, string> = {
  input: 'bg-white/[0.04] text-zinc-300 border-white/[0.08]',
  ai: 'bg-white/[0.04] text-zinc-300 border-white/[0.08]',
  edit: 'bg-white/[0.04] text-zinc-300 border-white/[0.08]',
  layout: 'bg-white/[0.04] text-zinc-300 border-white/[0.08]',
  mockup: 'bg-white/[0.04] text-zinc-300 border-white/[0.08]',
  composite: 'bg-white/[0.04] text-zinc-300 border-white/[0.08]',
  export: 'bg-white/[0.04] text-zinc-300 border-white/[0.08]',
};

export function NodeSidebar({ onAddNode }: NodeSidebarProps) {
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState<NodeCategory | null>(null);

  const filteredNodes = useMemo(() => {
    const nodes = activeCategory ? getNodesByCategory(activeCategory) : NODE_DEFINITIONS;
    if (!search.trim()) {
      return nodes;
    }
    return nodes.filter(
      (n) => fuzzyMatch(search, n.label) || fuzzyMatch(search, n.description) || fuzzyMatch(search, n.type)
    );
  }, [search, activeCategory]);

  const handleAddNode = useCallback(
    (type: string) => {
      onAddNode(type, 400, 300);
    },
    [onAddNode]
  );

  return (
    <div className="w-[248px] shrink-0 bg-[#0e0f13] border-r border-white/[0.07] flex flex-col h-full">
      <div className="px-3 pt-3 pb-2.5">
        <div className="relative">
          <Icons.Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search nodes..."
            aria-label="Search nodes"
            className="w-full bg-[#15171d] border border-white/[0.08] rounded-lg pl-8 pr-7 py-1.5 text-[12px] text-white placeholder-zinc-500 focus:outline-none focus:border-white/25 transition-colors"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear node search"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white"
            >
              <Icons.X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      <div className="relative border-b border-white/[0.06]">
        <div className="flex gap-1 px-3 pb-2.5 overflow-x-auto no-scrollbar pr-6">
          <button
            type="button"
            onClick={() => setActiveCategory(null)}
            className={`px-2 py-1 rounded-md text-[10px] font-medium whitespace-nowrap transition-colors shrink-0 ${
              activeCategory === null
                ? 'bg-white text-zinc-950'
                : 'bg-white/[0.04] text-zinc-400 hover:text-white hover:bg-white/[0.08]'
            }`}
          >
            All
          </button>
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategory(activeCategory === cat.id ? null : cat.id)}
              className={`px-2 py-1 rounded-md text-[10px] font-medium whitespace-nowrap transition-colors shrink-0 ${
                activeCategory === cat.id
                  ? 'bg-white text-zinc-950'
                  : 'bg-white/[0.04] text-zinc-400 hover:text-white hover:bg-white/[0.08]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
        <div className="pointer-events-none absolute right-0 top-0 bottom-2 w-6 bg-gradient-to-l from-[#0e0f13] to-transparent" />
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1 custom-scrollbar">
        {filteredNodes.map((nodeDef) => {
          const NodeIcon = (Icons as any)[nodeDef.icon] || Icons.Box;
          const chipStyle = CATEGORY_ICON_STYLE[nodeDef.category];
          return (
            <button
              key={nodeDef.id}
              type="button"
              onClick={() => handleAddNode(nodeDef.type)}
              className="group w-full text-left px-2.5 py-2 rounded-lg bg-transparent hover:bg-white/[0.05] border border-transparent hover:border-white/[0.08] transition-all flex items-start gap-2.5 cursor-pointer"
            >
              <div
                className={`w-7 h-7 rounded-md border flex items-center justify-center shrink-0 mt-0.5 ${chipStyle}`}
              >
                <NodeIcon className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11.5px] font-medium text-zinc-100 truncate">{nodeDef.label}</span>
                  <span className="text-[10px] text-zinc-500 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                    +
                  </span>
                </div>
                <p className="text-[10px] text-zinc-500 mt-0.5 line-clamp-1 leading-snug">{nodeDef.description}</p>
              </div>
            </button>
          );
        })}
        {filteredNodes.length === 0 && (
          <div className="text-center py-12 px-4">
            <div className="flex justify-center mb-2.5">
              <Icons.Search className="w-6 h-6 text-zinc-700" />
            </div>
            <div className="text-zinc-400 text-xs font-medium">No nodes match</div>
            <p className="text-[10px] text-zinc-600 mt-1">Try another keyword or clear filters</p>
          </div>
        )}
      </div>

      <div className="px-3 py-2 border-t border-white/[0.06] flex items-center justify-between text-[10px] text-zinc-600">
        <span>{filteredNodes.length} nodes</span>
        <span className="font-mono">Shift+A</span>
      </div>
    </div>
  );
}

export default NodeSidebar;
