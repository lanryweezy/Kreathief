import React from 'react';
import { NavTab } from '../types';
import { Icons } from '../constants';
import { haptics } from '../utils/haptics';
import { useStore } from '../store/useStore';

interface MobileNavBarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
}

/**
 * Mobile bottom navigation bar in Obsidian & Chalk styling,
 * including a first-class Agent trigger so mobile creators can direct AI anywhere.
 */
export const MobileNavBar: React.FC<MobileNavBarProps> = ({ activeTab, onSelectTab }) => {
  const showAIOverlay = useStore((s) => s.showAIOverlay);
  const setShowAIOverlay = useStore((s) => s.setShowAIOverlay);

  const navItems = [
    { id: NavTab.TEMPLATES, icon: Icons.Templates, label: 'Templates' },
    { id: NavTab.TEXT, icon: Icons.Text, label: 'Text' },
    { id: NavTab.ELEMENTS, icon: Icons.Shapes, label: 'Elements' },
    { id: NavTab.MEDIA, icon: Icons.Image, label: 'Media' },
    { id: NavTab.BRAND, icon: Icons.Palette, label: 'Brand' },
    { id: NavTab.MOCKUP, icon: Icons.Box, label: 'Mockup' },
    { id: NavTab.LAYERS, icon: Icons.Layers, label: 'Layers' },
  ];

  const handleTabSelect = (tab: NavTab) => {
    haptics.selection();
    setShowAIOverlay(false);
    onSelectTab(tab);
  };

  const handleToggleAgent = () => {
    haptics.selection();
    setShowAIOverlay(!showAIOverlay, 'assistant');
  };

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 md:hidden" role="navigation" aria-label="Main navigation">
      <div className="absolute inset-0 backdrop-blur-2xl bg-[#0A0A0C]/95 border-t border-white/10" />

      <div className="relative flex items-center h-16 px-2 gap-1 pb-safe">
        <button
          type="button"
          onClick={handleToggleAgent}
          data-testid="mobile-agent-btn"
          className={`shrink-0 flex flex-col items-center justify-center gap-1 min-w-[58px] min-h-[46px] px-2.5 py-1 rounded-xl transition-all duration-200 active:scale-95 border ${
            showAIOverlay
              ? 'bg-[#FAFAFA] text-[#0A0A0C] border-white'
              : 'bg-white/10 text-white border-white/15 hover:bg-white/15'
          }`}
          aria-label="Open Kreathief Agent"
          aria-pressed={showAIOverlay}
        >
          <Icons.Sparkles className="w-4 h-4" aria-hidden="true" />
          <span className="text-[10px] font-semibold tracking-tight">Agent</span>
        </button>

        <div className="w-px h-7 bg-white/10 shrink-0 mx-0.5" />

        <div className="flex-1 flex items-center gap-1 overflow-x-auto no-scrollbar">
          {navItems.map(({ id, icon: Icon, label }) => {
            const isActive = !showAIOverlay && activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleTabSelect(id)}
                className={`shrink-0 flex flex-col items-center justify-center gap-1 min-w-[54px] min-h-[46px] px-2 py-1 rounded-xl transition-all duration-200 active:scale-95 ${
                  isActive ? 'bg-[#FAFAFA] text-[#0A0A0C]' : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/5'
                }`}
                aria-label={label}
                aria-current={isActive ? 'page' : undefined}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
                <span className="text-[10px] font-semibold tracking-tight">{label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
};

export default MobileNavBar;
