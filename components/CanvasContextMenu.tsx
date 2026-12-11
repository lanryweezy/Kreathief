import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icons } from '../constants';
import { useStore } from '../store/useStore';
import { useShallow } from 'zustand/react/shallow';

interface CanvasContextMenuProps {
  x: number;
  y: number;
  onClose: () => void;
}

export const CanvasContextMenu: React.FC<CanvasContextMenuProps> = ({ x, y, onClose }) => {
  const menuRef = useRef<HTMLDivElement>(null);
  const menuItemsRef = useRef<HTMLButtonElement[]>([]);
  const [coords, setCoords] = useState({ left: x, top: y });
  const [activeIndex, setActiveIndex] = useState(0);

  const {
    addArtboard,
    showGrid,
    setShowGrid,
    showRulers,
    setShowRulers,
    clipboardLayer,
    pasteLayer,
    undo,
    redo,
    past,
    future,
  } = useStore(
    useShallow((s) => ({
      addArtboard: s.addArtboard,
      showGrid: s.showGrid,
      setShowGrid: s.setShowGrid,
      showRulers: s.showRulers,
      setShowRulers: s.setShowRulers,
      clipboardLayer: s.clipboardLayer,
      pasteLayer: s.pasteLayer,
      undo: s.undo,
      redo: s.redo,
      past: s.past,
      future: s.future,
    }))
  );

  useLayoutEffect(() => {
    const el = menuRef.current;
    if (!el || typeof window === 'undefined') {
      setCoords({ left: x, top: y });
      return;
    }
    const rect = el.getBoundingClientRect();
    const width = rect.width || 240;
    const height = rect.height || 260;
    const clampedLeft = Math.max(8, Math.min(x, window.innerWidth - width - 8));
    const clampedTop = Math.max(8, Math.min(y, window.innerHeight - height - 8));
    setCoords({ left: clampedLeft, top: clampedTop });
  }, [x, y]);

  useEffect(() => {
    const handleOut = (e: MouseEvent) => {
      if (e.button === 2) {
        return;
      }
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('mousedown', handleOut);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOut);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [onClose]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => {
        const next = Math.min(prev + 1, menuItemsRef.current.length - 1);
        menuItemsRef.current[next]?.focus();
        return next;
      });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => {
        const next = Math.max(prev - 1, 0);
        menuItemsRef.current[next]?.focus();
        return next;
      });
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      menuItemsRef.current[activeIndex]?.click();
    }
  };

  menuItemsRef.current = [];
  let miIndex = 0;

  const MI = ({ onClick, icon: Icon, children, disabled = false }: any) => {
    const currentIndex = miIndex++;
    return (
      <button
        ref={(el) => {
          if (el) {
            menuItemsRef.current[currentIndex] = el;
          }
        }}
        type="button"
        role="menuitem"
        tabIndex={currentIndex === activeIndex ? 0 : -1}
        onClick={disabled ? undefined : onClick}
        disabled={disabled}
        className={`w-full flex items-center gap-2.5 px-3 py-1.5 text-xs font-medium transition-colors text-left rounded-lg mx-1 group/mi ${
          disabled ? 'text-zinc-600 cursor-not-allowed' : 'text-zinc-200 hover:bg-white/10 hover:text-white'
        }`}
        style={{ width: 'calc(100% - 8px)' }}
      >
        <Icon className="w-3.5 h-3.5 shrink-0 opacity-75 group-hover/mi:opacity-100" />
        <span className="flex-1 flex items-center min-w-0 truncate">{children}</span>
      </button>
    );
  };

  const Div = () => <div className="h-px bg-white/10 my-1 mx-2" />;

  return createPortal(
    <div
      ref={menuRef}
      data-context-menu
      role="menu"
      onKeyDown={handleKeyDown}
      className="fixed z-[9999] w-60 bg-[#121216] border border-white/15 rounded-xl shadow-[0_24px_60px_rgba(0,0,0,0.85)] py-1.5 flex flex-col max-h-[calc(100vh-16px)] overflow-y-auto custom-scrollbar select-none pointer-events-auto"
      style={{ top: coords.top, left: coords.left }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="px-3.5 py-1.5 mb-1 border-b border-white/10">
        <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider truncate">Canvas Workspace</p>
      </div>

      <MI
        onClick={() => {
          pasteLayer();
          onClose();
        }}
        icon={Icons.Copy}
        disabled={!clipboardLayer}
      >
        Paste Here
        <span className="ml-auto text-[10px] text-zinc-500 font-mono">Ctrl+V</span>
      </MI>

      <Div />

      <MI
        onClick={() => {
          addArtboard();
          onClose();
        }}
        icon={Icons.Plus}
      >
        Add Artboard
      </MI>

      <Div />

      <MI
        onClick={() => {
          setShowGrid(!showGrid);
          onClose();
        }}
        icon={showGrid ? Icons.CheckSquare : Icons.Square}
      >
        {showGrid ? 'Hide Grid' : 'Show Grid'}
        <span className="ml-auto text-[10px] text-zinc-500 font-mono">Ctrl+&apos;</span>
      </MI>
      <MI
        onClick={() => {
          setShowRulers(!showRulers);
          onClose();
        }}
        icon={showRulers ? Icons.CheckSquare : Icons.Square}
      >
        {showRulers ? 'Hide Rulers' : 'Show Rulers'}
        <span className="ml-auto text-[10px] text-zinc-500 font-mono">Shift+R</span>
      </MI>

      <Div />

      <MI
        onClick={() => {
          undo();
          onClose();
        }}
        icon={Icons.Undo}
        disabled={past.length === 0}
      >
        Undo
        <span className="ml-auto text-[10px] text-zinc-500 font-mono">Ctrl+Z</span>
      </MI>
      <MI
        onClick={() => {
          redo();
          onClose();
        }}
        icon={Icons.Redo}
        disabled={future.length === 0}
      >
        Redo
        <span className="ml-auto text-[10px] text-zinc-500 font-mono">Ctrl+Y</span>
      </MI>
    </div>,
    document.body
  );
};
