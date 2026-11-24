import { useState, useRef, useCallback, useEffect } from 'react';
import { useStore } from '../../store/useStore';

export const useCanvasPanning = () => {
  const panOffset = useStore((state) => (state as any).panOffset) || { x: 0, y: 0 };
  const setPanOffset = useStore((state) => (state as any).setPanOffset);

  const [isPanning, setIsPanning] = useState(false);
  const [isSpacePressed, setIsSpacePressed] = useState(false);
  const panOffsetRef = useRef(panOffset);
  const panStartRef = useRef({ x: 0, y: 0 });
  const rafIdRef = useRef<number | null>(null);
  const viewportElRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    panOffsetRef.current = panOffset;
  }, [panOffset]);

  useEffect(() => {
    return () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
      }
    };
  }, []);

  const startPanning = useCallback((e: React.MouseEvent) => {
    setIsPanning(true);
    panStartRef.current = { x: e.clientX, y: e.clientY };
    viewportElRef.current = document.querySelector('.canvas-container') as HTMLElement | null;
  }, []);

  const updatePanning = useCallback((e: MouseEvent) => {
    const dx = e.clientX - panStartRef.current.x;
    const dy = e.clientY - panStartRef.current.y;
    const newOffset = {
      x: panOffsetRef.current.x + dx,
      y: panOffsetRef.current.y + dy,
    };

    panOffsetRef.current = newOffset;
    panStartRef.current = { x: e.clientX, y: e.clientY };

    // Coalesce to a single rAF per frame and reuse cached container element
    if (rafIdRef.current !== null) {
      return;
    }
    rafIdRef.current = requestAnimationFrame(() => {
      rafIdRef.current = null;
      const viewport = viewportElRef.current || (document.querySelector('.canvas-container') as HTMLElement | null);
      if (viewport) {
        viewportElRef.current = viewport;
        viewport.style.setProperty('--pan-x', `${panOffsetRef.current.x}px`);
        viewport.style.setProperty('--pan-y', `${panOffsetRef.current.y}px`);
      }
    });
  }, []);

  const stopPanning = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    setIsPanning(false);
    // Commit the final state to Zustand to sync React components
    setPanOffset(panOffsetRef.current);

    // Clean up CSS variables so React state takes over seamlessly
    const viewport = viewportElRef.current || (document.querySelector('.canvas-container') as HTMLElement | null);
    if (viewport) {
      viewport.style.removeProperty('--pan-x');
      viewport.style.removeProperty('--pan-y');
    }
    viewportElRef.current = null;
  }, [setPanOffset]);

  return {
    panOffset,
    setPanOffset,
    isPanning,
    setIsPanning,
    isSpacePressed,
    setIsSpacePressed,
    startPanning,
    updatePanning,
    stopPanning,
    panOffsetRef,
  };
};
