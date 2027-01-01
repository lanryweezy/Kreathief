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

const INSERT_TABS = [
  { id: NavTab.TEMPLATES, icon: Icons.Templates, label: 'Templates', title: 'Templates' },
  { id: NavTab.TEXT, icon: Icons.Text, label: 'Text', title: 'Text (T)' },
  { id: NavTab.ELEMENTS, icon: Icons.Shapes, label: 'Elements', title: 'Elements & Shapes' },
  { id: NavTab.MEDIA, icon: Icons.Image, label: 'Media', title: 'Media & Uploads' },
];

const SYSTEM_TABS = [
  { id: NavTab.LAYERS, icon: Icons.Layers, label: 'Layers', title: 'Layers (L)' },
  { id: NavTab.BRAND, icon: Icons.Brand, label: 'Brand', title: 'Brand Kits' },
];

const STAGE_TABS = [
  { id: NavTab.MOCKUP, icon: Icons.Mockup, label: 'Mockups', title: '3D Mockup Studio (M)' },
  { id: NavTab.MOTION, icon: Icons.Play, label: 'Motion', title: 'Motion & Video Studio' },
];

const MORE_TABS = [
  { id: NavTab.DRAW, icon: Icons.Brush, label: 'Draw' },
  { id: NavTab.TEXTURES, icon: Icons.Sparkles, label: 'Textures' },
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
      (item: { id: NavTab; icon: any; label: string; title?: string }) => {
        const isActive = activeTab === item.id && !isCollapsed;
        return (
          <button
            key={item.id}
            onClick={() => handleSelectTab(item.id)}
            title={item.title || item.label}
            aria-label={item.label}
            aria-pressed={isActive}
            className={`
              w-full flex flex-col items-center justify-center gap-0.5 py-1.5 px-1
              transition-all duration-150 relative group rounded-lg
              ${isActive ? 'text-white bg-white/[0.06]' : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]'}
            `}
          >
            {isActive && <div className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 bg-white rounded-r-full" />}
            <div
              className={`
                flex items-center justify-center w-7 h-7 rounded-lg transition-all duration-150
                ${isActive ? 'bg-white/10 text-white border border-white/15' : 'group-hover:bg-white/5'}
              `}
            >
              <item.icon
                className={`w-[15px] h-[15px] transition-all duration-150 ${
                  isActive ? 'text-white' : 'group-hover:text-zinc-100'
                }`}
              />
            </div>
            <span
              className={`text-micro font-semibold leading-none tracking-normal transition-all duration-150 w-full text-center ${
                isActive ? 'text-white/95' : 'text-zinc-400 group-hover:text-zinc-200'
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
        className="w-[74px] bg-surface-dark-1/95 backdrop-blur-3xl flex flex-col items-center z-[120] shrink-0 border-r border-white/[0.06] h-full relative shadow-[20px_0_50px_rgba(0,0,0,0.45)]"
      >
        <ErrorBoundary fallback={<div className="text-xs text-red-400 p-2">Sidebar error</div>}>
          {/* Grouped design tool rail: Insert / System / Stage */}
          <div className="flex flex-col items-center w-full gap-0.5 px-1.5 pt-4 pb-2 flex-1 overflow-y-auto no-scrollbar">
            {INSERT_TABS.map(renderTool)}
            <div className="w-8 h-px bg-white/[0.06] my-1 shrink-0" />
            {SYSTEM_TABS.map(renderTool)}
            <div className="w-8 h-px bg-white/[0.06] my-1 shrink-0" />
            {STAGE_TABS.map(renderTool)}
          </div>
        </ErrorBoundary>

        {/* Bottom utilities */}
        <div
          ref={moreContainerRef}
          className="pb-3 border-t border-white/[0.06] w-full flex flex-col items-center gap-1 px-1.5 pt-2 shrink-0 relative"
        >
          <button
            type="button"
            onClick={() => setShowMoreMenu((prev) => !prev)}
            aria-label="More tools"
            aria-expanded={showMoreMenu}
            title="More tools (Draw, Textures, Saved Assets)"
            className={`w-full flex flex-col items-center justify-center gap-0.5 py-1 px-1 rounded-lg transition-all duration-150 relative ${
              isMoreActive || showMoreMenu
                ? 'text-white bg-white/10'
                : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]'
            }`}
          >
            {isMoreActive && (
              <div className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-4 bg-white rounded-r-full" />
            )}
            <Icons.MoreVertical className="w-3.5 h-3.5" />
            <span className="text-micro font-semibold leading-none">More</span>
          </button>

          {showMoreMenu && (
            <div
              role="menu"
              aria-label="Additional studio tools"
              className="absolute left-full bottom-2 ml-2 z-[200] w-48 p-1.5 rounded-xl bg-surface-dark-2/95 backdrop-blur-xl border border-white/10 shadow-2xl space-y-1"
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
                        ? 'bg-white/12 text-white border border-white/20'
                        : 'text-zinc-300 hover:text-white hover:bg-white/10 border border-transparent'
                    }`}
                  >
                    <item.icon className="w-3.5 h-3.5 shrink-0 text-zinc-300" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
              <div className="my-1 border-t border-white/10" />
              <button
                type="button"
                role="menuitem"
                data-testid="sidebar-more-carousel-studio"
                onClick={() => {
                  window.dispatchEvent(new CustomEvent('open-carousel-studio'));
                  setShowMoreMenu(false);
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors text-zinc-300 hover:text-white hover:bg-white/10 border border-transparent"
              >
                <Icons.Layers className="w-3.5 h-3.5 shrink-0 text-zinc-300" />
                <span>Carousel Studio</span>
              </button>
              <button
                type="button"
                role="menuitem"
                data-testid="sidebar-more-ad-batch"
                onClick={() => {
                  window.dispatchEvent(new CustomEvent('open-launch-drop', { detail: { mode: 'ad-batch' } }));
                  setShowMoreMenu(false);
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors text-zinc-300 hover:text-white hover:bg-white/10 border border-transparent"
              >
                <Icons.LayoutGrid className="w-3.5 h-3.5 shrink-0 text-zinc-300" />
                <span>12-Angle Ad Studio</span>
              </button>
              <button
                type="button"
                role="menuitem"
                data-testid="sidebar-more-launch-drop"
                onClick={() => {
                  window.dispatchEvent(new CustomEvent('open-launch-drop', { detail: { mode: 'launch-drop' } }));
                  setShowMoreMenu(false);
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors text-zinc-300 hover:text-white hover:bg-white/10 border border-transparent"
              >
                <Icons.Sparkles className="w-3.5 h-3.5 shrink-0 text-zinc-300" />
                <span>Launch Drop Kit</span>
              </button>
            </div>
          )}

          <button
            onClick={() => useStore.getState().setShowFeedbackModal(true)}
            aria-label="Send Feedback"
            title="Send Feedback"
            className="relative w-full flex items-center justify-center h-7 rounded-lg text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.06] transition-colors"
          >
            <Icons.MessageSquare className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  }
);

Sidebar.displayName = 'Sidebar';
