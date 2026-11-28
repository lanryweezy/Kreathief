import React, { useCallback, useEffect, useRef, useState } from 'react';
import { NavTab } from '../types';
import { Icons } from '../constants';
import { useStore } from '../store/useStore';
import { ErrorBoundary } from './ErrorBoundary';

interface SidebarProps {
  isCollapsed: boolean;
  isAutoCollapsed?: boolean;
  onToggleCollapse: () => void;
  onExpand: () => void;
}

const PRIMARY_TABS = [
  { id: NavTab.TEMPLATES, icon: Icons.Templates, label: 'Templates' },
  { id: NavTab.TEXT, icon: Icons.Text, label: 'Text' },
  { id: NavTab.ELEMENTS, icon: Icons.Shapes, label: 'Elements' },
  { id: NavTab.MEDIA, icon: Icons.Image, label: 'Media' },
  { id: NavTab.DRAW, icon: Icons.Brush, label: 'Draw' },
  { id: NavTab.BRAND, icon: Icons.Brand, label: 'Brand' },
  { id: NavTab.LAYERS, icon: Icons.Layers, label: 'Layers' },
  { id: NavTab.MOCKUP, icon: Icons.Mockup, label: 'Mockups' },
  { id: NavTab.MOTION, icon: Icons.Play, label: 'Motion' },
];

const MORE_TABS = [
  { id: NavTab.TEXTURES, icon: Icons.Sparkles, label: 'Textures' },
  { id: NavTab.ACCESSIBILITY, icon: Icons.Help, label: 'Design Linter' },
  { id: NavTab.COMPONENTS, icon: Icons.LayoutGrid, label: 'Saved Assets' },
];

export const Sidebar: React.FC<SidebarProps> = React.memo(
  ({ isCollapsed, isAutoCollapsed, onToggleCollapse, onExpand }) => {
    const activeTab = useStore((state) => state.activeTab);
    const setActiveTab = useStore((state) => state.setActiveTab);
    const [showMoreMenu, setShowMoreMenu] = useState(false);
    const moreContainerRef = useRef<HTMLDivElement>(null);
    const isMoreActive = MORE_TABS.some((tab) => tab.id === activeTab) && !isCollapsed;

    useEffect(() => {
      if (!showMoreMenu) {
        return;
      }
      const handlePointerDown = (e: MouseEvent) => {
        if (moreContainerRef.current && !moreContainerRef.current.contains(e.target as Node)) {
          setShowMoreMenu(false);
        }
      };
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          setShowMoreMenu(false);
        }
      };
      document.addEventListener('mousedown', handlePointerDown);
      window.addEventListener('keydown', handleKeyDown);
      return () => {
        document.removeEventListener('mousedown', handlePointerDown);
        window.removeEventListener('keydown', handleKeyDown);
      };
    }, [showMoreMenu]);

    const handleSelectTab = useCallback(
      (tabId: NavTab) => {
        if (activeTab === tabId) {
          onToggleCollapse();
        } else {
          setActiveTab(tabId);
          if (isCollapsed || isAutoCollapsed) {
            onExpand();
          }
        }
      },
      [activeTab, isCollapsed, isAutoCollapsed, onToggleCollapse, setActiveTab, onExpand]
    );

    const renderTool = useCallback(
      (item: { id: NavTab; icon: any; label: string }) => {
        const isActive = activeTab === item.id && !isCollapsed;
        return (
          <button
            key={item.id}
            onClick={() => handleSelectTab(item.id)}
            title={item.label}
            aria-label={item.label}
            aria-pressed={isActive}
            className={`
              w-full flex flex-col items-center justify-center gap-0.5 py-1.5 px-1
              transition-all duration-150 relative group rounded-lg
              ${isActive ? 'text-white bg-white/5' : 'text-gray-500 hover:text-gray-200 hover:bg-white/[0.02]'}
            `}
          >
            {isActive && (
              <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 bg-brand-500 rounded-r-full shadow-[0_0_8px_rgba(139,92,246,0.8)]" />
            )}
            <div
              className={`
                flex items-center justify-center w-7 h-7 rounded-lg transition-all duration-150
                ${
                  isActive
                    ? 'bg-brand-600/25 text-white border border-brand-600/30 shadow-[0_0_8px_rgba(139,92,246,0.3)]'
                    : 'group-hover:bg-white/5'
                }
              `}
            >
              <item.icon
                className={`w-[15px] h-[15px] transition-all duration-150 ${
                  isActive ? 'text-white' : 'group-hover:text-gray-200'
                }`}
              />
            </div>
            <span
              className={`text-[9px] font-semibold leading-none tracking-normal transition-all duration-150 w-full text-center ${
                isActive ? 'text-white/90' : 'text-gray-500 group-hover:text-gray-300'
              }`}
            >
              {item.label}
            </span>
          </button>
        );
      },
      [activeTab, isCollapsed, handleSelectTab]
    );

    return (
      <div
        id="sidebar"
        role="navigation"
        aria-label="Design tools"
        className="w-[74px] bg-surface-dark-1/90 backdrop-blur-3xl flex flex-col items-center z-[100] shrink-0 border-r border-white/5 h-full relative shadow-[20px_0_50px_rgba(0,0,0,0.5)]"
      >
        {/* Top accent gradient */}
        <div className="absolute top-0 left-0 w-full h-32 bg-gradient-to-b from-brand-600/5 to-transparent pointer-events-none" />

        <ErrorBoundary fallback={<div className="text-xs text-red-400 p-2">Sidebar error</div>}>
          {/* Primary tools */}
          <div className="flex flex-col items-center w-full gap-0.5 px-1.5 pt-4 pb-2 flex-1 overflow-y-auto no-scrollbar">
            {PRIMARY_TABS.map(renderTool)}
          </div>
        </ErrorBoundary>

        {/* Bottom utilities */}
        <div
          ref={moreContainerRef}
          className="pb-3 border-t border-white/5 w-full flex flex-col items-center gap-1 px-1.5 pt-2 shrink-0 relative"
        >
          <button
            type="button"
            onClick={() => setShowMoreMenu((prev) => !prev)}
            aria-label="More tools"
            aria-expanded={showMoreMenu}
            title="More tools (Textures, Design Linter, Saved Assets)"
            className={`w-full flex flex-col items-center justify-center gap-0.5 py-1 px-1 rounded-lg transition-all duration-150 relative ${
              isMoreActive || showMoreMenu
                ? 'text-white bg-white/10'
                : 'text-gray-500 hover:text-gray-200 hover:bg-white/[0.04]'
            }`}
          >
            {isMoreActive && (
              <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-4 bg-brand-500 rounded-r-full shadow-[0_0_8px_rgba(139,92,246,0.8)]" />
            )}
            <Icons.MoreVertical className="w-3.5 h-3.5" />
            <span className="text-[9px] font-semibold leading-none">More</span>
          </button>

          {showMoreMenu && (
            <div
              role="menu"
              aria-label="Additional studio tools"
              className="fixed left-[78px] bottom-12 z-[200] w-48 p-1.5 rounded-xl bg-surface-dark-2/95 backdrop-blur-xl border border-white/10 shadow-2xl space-y-1"
            >
              {MORE_TABS.map((item) => {
                const selected = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      if (selected) {
                        if (isCollapsed || isAutoCollapsed) {
                          onExpand();
                        }
                      } else {
                        setActiveTab(item.id);
                        if (isCollapsed || isAutoCollapsed) {
                          onExpand();
                        }
                      }
                      setShowMoreMenu(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                      selected
                        ? 'bg-brand-600/25 text-white border border-brand-500/30'
                        : 'text-gray-300 hover:text-white hover:bg-white/10 border border-transparent'
                    }`}
                  >
                    <item.icon className="w-3.5 h-3.5 shrink-0 text-brand-400" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          <button
            onClick={() => useStore.getState().setShowFeedbackModal(true)}
            aria-label="Send Feedback"
            title="Send Feedback"
            className="relative w-full flex items-center justify-center h-7 rounded-lg text-gray-500 hover:text-pink-400 hover:bg-pink-500/10 transition-all duration-150"
          >
            <Icons.MessageSquare className="w-3.5 h-3.5" />
            <span className="absolute top-1 right-2 w-1.5 h-1.5 bg-pink-500 rounded-full" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }
);

Sidebar.displayName = 'Sidebar';
