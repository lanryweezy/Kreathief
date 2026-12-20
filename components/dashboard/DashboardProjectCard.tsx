import React from 'react';
import { motion } from 'framer-motion';
import { Icons } from '../../constants';
import { TemplatePreview } from '../TemplatePreview';
import type { Project } from '../../types';

interface DashboardProjectCardProps {
  project: Project;
  isSelected: boolean;
  isEditing: boolean;
  newName: string;
  isMenuOpen: boolean;
  onOpen: (project: Project) => void;
  onToggleSelect: (e: React.MouseEvent, id: string) => void;
  onNewNameChange: (val: string) => void;
  onRenameCommit: (id: string) => void | Promise<void>;
  onRenameCancel: () => void;
  onToggleMenu: (e: React.MouseEvent, id: string) => void;
  onStartRename: (e: React.MouseEvent, project: Project) => void;
  onDuplicate: (e: React.MouseEvent, project: Project) => void;
  onDelete: (e: React.MouseEvent, id: string) => void;
}

export const DashboardProjectCard: React.FC<DashboardProjectCardProps> = React.memo(
  ({
    project,
    isSelected,
    isEditing,
    newName,
    isMenuOpen,
    onOpen,
    onToggleSelect,
    onNewNameChange,
    onRenameCommit,
    onRenameCancel,
    onToggleMenu,
    onStartRename,
    onDuplicate,
    onDelete,
  }) => {
    return (
      <motion.div
        layout
        data-testid={`project-card-${project.id}`}
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        onClick={() => onOpen(project)}
        className={`group bg-surface-dark-2 border rounded-xl overflow-hidden cursor-pointer transition-all shadow-lg hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${isSelected ? 'border-white ring-2 ring-white/40' : 'border-white/5 hover:border-white/25'}`}
      >
        <div className="aspect-[16/10] bg-surface-dark-3 relative overflow-hidden">
          <div className="absolute top-3 left-3 z-20 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              onClick={(e) => onToggleSelect(e, project.id)}
              className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${isSelected ? 'bg-brand-500 border-brand-500 opacity-100' : 'bg-black/50 border-white/30 hover:border-white'}`}
            >
              {isSelected && <Icons.Check className="w-3 h-3 text-white" />}
            </button>
          </div>
          <div className="absolute top-3 right-3 z-10">
            <span className="bg-black/60 backdrop-blur-md px-2.5 py-1 rounded-lg text-micro font-bold uppercase tracking-wider text-white">
              {project.state?.artboards?.[0]?.width || project.state.canvasSize?.width}×
              {project.state?.artboards?.[0]?.height || project.state.canvasSize?.height}
            </span>
          </div>
          <div className="absolute inset-0 flex items-center justify-center p-4 pointer-events-none">
            {project.state?.artboards?.length ? (
              <TemplatePreview template={project} containerWidth={280} containerHeight={180} />
            ) : project.thumbnail ? (
              <div
                style={{
                  width: `${project.state.canvasSize?.width || 1080}px`,
                  height: `${project.state.canvasSize?.height || 1080}px`,
                  transform: `scale(${Math.min(280 / (project.state.canvasSize?.width || 1080), 180 / (project.state.canvasSize?.height || 1080))})`,
                  transformOrigin: 'center',
                  backgroundColor: project.state.canvasBackgroundColor || '#ffffff',
                }}
                className="shadow-xl rounded border border-white/5 overflow-hidden relative shrink-0"
              >
                <img src={project.thumbnail} alt={project.name} className="w-full h-full object-cover object-center" />
              </div>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center bg-black/20 text-white/20 border border-white/5 rounded">
                <span className="text-micro font-bold uppercase tracking-widest text-center px-4 leading-tight">
                  Empty Canvas
                </span>
              </div>
            )}
          </div>
        </div>
        <div className="p-4 flex items-start justify-between">
          <div className="min-w-0 flex-1">
            <div className="font-bold text-sm text-white truncate mb-1 group-hover:text-zinc-200 transition-colors">
              {isEditing ? (
                <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                  <input
                    autoFocus
                    data-testid="rename-project-input"
                    aria-label="Project name"
                    value={newName}
                    onChange={(e) => onNewNameChange(e.target.value)}
                    onBlur={() => void onRenameCommit(project.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void onRenameCommit(project.id);
                      }
                      if (e.key === 'Escape') {
                        e.preventDefault();
                        onRenameCancel();
                      }
                    }}
                    className="bg-black/70 border border-brand-500 rounded px-2 py-0.5 text-white flex-1 min-w-0 h-7 text-xs focus:outline-none"
                  />
                  <button
                    type="button"
                    data-testid="save-rename-btn"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => void onRenameCommit(project.id)}
                    className="px-2 h-7 rounded bg-brand-600 hover:bg-brand-500 text-white text-[11px] font-semibold shrink-0"
                  >
                    Save
                  </button>
                </div>
              ) : (
                project.name
              )}
            </div>
            <div className="text-xs text-muted">{new Date(project.updatedAt).toLocaleDateString()}</div>
          </div>
          <div className="relative group/menu ml-2">
            <button
              type="button"
              aria-label="Project options"
              aria-expanded={isMenuOpen}
              onClick={(e) => onToggleMenu(e, project.id)}
              className="p-1 rounded bg-transparent hover:bg-white/10 text-gray-400 hover:text-white"
            >
              <Icons.MoreHorizontal className="w-4 h-4" />
            </button>
            <div
              className={`absolute bottom-full right-0 mb-1 w-32 bg-surface-dark-2 border border-white/10 rounded-lg shadow-xl transition-all z-20 overflow-hidden ${
                isMenuOpen
                  ? 'opacity-100 visible'
                  : 'opacity-0 invisible group-hover/menu:opacity-100 group-hover/menu:visible'
              }`}
            >
              <button
                type="button"
                onClick={(e) => onStartRename(e, project)}
                className="w-full text-left px-3 py-2 text-xs text-gray-300 hover:bg-white/5 hover:text-white"
              >
                Rename
              </button>
              <button
                type="button"
                onClick={(e) => onDuplicate(e, project)}
                className="w-full text-left px-3 py-2 text-xs text-gray-300 hover:bg-white/5 hover:text-white"
              >
                Duplicate
              </button>
              <div className="h-px bg-white/10 w-full" />
              <button
                type="button"
                onClick={(e) => onDelete(e, project.id)}
                className="w-full text-left px-3 py-2 text-xs text-red-400 hover:bg-red-400/10 hover:text-red-300"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    );
  }
);
DashboardProjectCard.displayName = 'DashboardProjectCard';
