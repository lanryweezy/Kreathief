import { useState, useRef, useCallback, useEffect, useLayoutEffect } from 'react';
import { useStore } from '../../store/useStore';

function isTypingTarget(target: EventTarget | null): boolean {
  if (!target || !(target instanceof HTMLElement)) {
    return false;
  }
  if (
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.tagName === 'SELECT' ||
    target.isContentEditable
  ) {
    return true;
  }
  return Boolean(target.closest?.('[contenteditable="true"]'));
}

export const useCanvasPanning = (viewportRef?: React.RefObject<HTMLDivElement>) => {
  const panOffset = useStore((state) => (state as any).panOffset) || { x: 0, y: 0 };
  const setPanOffset = useStore((state) => (state as any).setPanOffset);

  const [isPanning, setIsPanning] = useState(false);
  const [isSpacePressed, setIsSpacePressed] = useState(false);
  const isPanningRef = useRef(false);
  const isSpacePressedRef = useRef(false);
  const panOffsetRef = useRef(panOffset);
  // Never overwrite live CSS-var panOffsetRef with stale store state during an active pan
  // (e.g. when releasing Spacebar mid-drag triggers a React re-render before pointerup).
  if (!isPanningRef.current) {
    panOffsetRef.current = panOffset;
  }
  const panStartRef = useRef({ x: 0, y: 0 });
  const rafIdRef = useRef<number | null>(null);
  const viewportElRef = useRef<HTMLElement | null>(null);

  // Global Spacebar Hand-Pan tool (safely ignored inside text inputs, contentEditable, or open dialogs)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' && e.key !== ' ') {
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }
      if (isTypingTarget(e.target)) {
        return;
      }
      if (typeof document !== 'undefined' && document.querySelector('[role="dialog"]')) {
        return;
      }
      e.preventDefault();
      if (!isSpacePressedRef.current) {
        isSpacePressedRef.current = true;
        setIsSpacePressed(true);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code !== 'Space' && e.key !== ' ') {
        return;
      }
      if (isSpacePressedRef.current) {
        // Prevent focused toolbar buttons from firing an accidental click on Space keyup
        e.preventDefault();
        isSpacePressedRef.current = false;
        setIsSpacePressed(false);
      }
    };

    const handleBlur = () => {
      if (isSpacePressedRef.current) {
        isSpacePressedRef.current = false;
        setIsSpacePressed(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
      }
    };
  }, []);

  const startPanning = useCallback(
    (e: React.MouseEvent | React.PointerEvent) => {
      isPanningRef.current = true;
      setIsPanning(true);
      panStartRef.current = { x: e.clientX, y: e.clientY };
      viewportElRef.current =
        viewportRef?.current || (document.querySelector('.canvas-container') as HTMLElement | null);
    },
    [viewportRef]
  );

  const updatePanning = useCallback(
    (e: MouseEvent | PointerEvent) => {
      if (!isPanningRef.current) {
        return;
      }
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
        const viewport =
          viewportElRef.current ||
          viewportRef?.current ||
          (document.querySelector('.canvas-container') as HTMLElement | null);
        if (viewport) {
          viewportElRef.current = viewport;
          viewport.style.setProperty('--pan-x', `${panOffsetRef.current.x}px`);
          viewport.style.setProperty('--pan-y', `${panOffsetRef.current.y}px`);
        }
      });
    },
    [viewportRef]
  );

  const stopPanning = useCallback(() => {
    if (!isPanningRef.current) {
      return;
    }
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    isPanningRef.current = false;
    setIsPanning(false);
    // Commit the final state to Zustand so React writes the new transform before CSS vars clear.
    setPanOffset(panOffsetRef.current);
  }, [setPanOffset]);

  // Clear live drag CSS variables right after React commits the updated panOffset (zero 1-frame flicker).
  useLayoutEffect(() => {
    if (isPanning) {
      return;
    }
    const viewport =
      viewportElRef.current ||
      viewportRef?.current ||
      (document.querySelector('.canvas-container') as HTMLElement | null);
    if (viewport) {
      viewport.style.removeProperty('--pan-x');
      viewport.style.removeProperty('--pan-y');
    }
    viewportElRef.current = null;
  }, [isPanning, panOffset.x, panOffset.y, viewportRef]);

  return {
    panOffset,
    setPanOffset,
    isPanning,
    setIsPanning,
    isSpacePressed,
    setIsSpacePressed,
    isPanningRef,
    isSpacePressedRef,
    startPanning,
    updatePanning,
    stopPanning,
    panOffsetRef,
  };
};
