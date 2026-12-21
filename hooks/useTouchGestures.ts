import { useEffect, useRef } from 'react';
import { haptics } from '../utils/haptics';

interface TouchGestureOptions {
  onPinchStart?: () => void;
  onPinchEnd?: () => void;
  onPinchZoom?: (scale: number, center: { x: number; y: number }, panDelta?: { x: number; y: number }) => void;
  onRotate?: (angle: number, center: { x: number; y: number }) => void;
  onPan?: (deltaX: number, deltaY: number) => void;
  onTwoFingerTap?: () => void;
  minZoom?: number;
  maxZoom?: number;
  enabled?: boolean;
}

interface TouchPoint {
  x: number;
  y: number;
}

/**
 * Custom hook for handling touch gestures on mobile.
 * Supports: pinch to zoom with momentum inertia, two-finger rotate,
 * single-finger pan with inertia, and two-finger tap undo.
 */
export const useTouchGestures = (elementRef: React.RefObject<HTMLElement>, options: TouchGestureOptions = {}) => {
  const {
    onPinchStart,
    onPinchEnd,
    onPinchZoom,
    onRotate,
    onPan,
    onTwoFingerTap,
    minZoom = 0.1,
    maxZoom = 10,
    enabled = true,
  } = options;

  const initialDistance = useRef<number>(0);
  const initialAngle = useRef<number>(0);
  const lastTouchPoints = useRef<TouchPoint[]>([]);
  const isGesturing = useRef(false);
  const twoFingerStartRef = useRef<{ time: number; p1: TouchPoint; p2: TouchPoint; moved: boolean } | null>(null);
  const lastPinchScaleRef = useRef<number>(1);
  const lastPinchVelocityRef = useRef<number>(0);
  const lastPinchCenterRef = useRef<TouchPoint>({ x: 0, y: 0 });
  const lastPinchTimeRef = useRef<number>(0);
  const panVelocityRef = useRef<{ vx: number; vy: number; time: number }>({ vx: 0, vy: 0, time: 0 });
  const inertiaRafRef = useRef<number | null>(null);

  const getDistance = (touch1: Touch, touch2: Touch): number => {
    const dx = touch2.clientX - touch1.clientX;
    const dy = touch2.clientY - touch1.clientY;
    return Math.hypot(dx, dy);
  };

  const getAngle = (touch1: Touch, touch2: Touch): number => {
    const dx = touch2.clientX - touch1.clientX;
    const dy = touch2.clientY - touch1.clientY;
    return Math.atan2(dy, dx) * (180 / Math.PI);
  };

  const getCenter = (touch1: Touch, touch2: Touch): TouchPoint => ({
    x: (touch1.clientX + touch2.clientX) / 2,
    y: (touch1.clientY + touch2.clientY) / 2,
  });

  useEffect(() => {
    if (!enabled || !elementRef.current) {
      return;
    }

    const element = elementRef.current;

    const cancelInertia = () => {
      if (inertiaRafRef.current !== null) {
        cancelAnimationFrame(inertiaRafRef.current);
        inertiaRafRef.current = null;
      }
    };

    const handleTouchStart = (e: TouchEvent) => {
      cancelInertia();

      if (e.touches.length === 2) {
        e.preventDefault();
        isGesturing.current = true;

        const touch1 = e.touches[0];
        const touch2 = e.touches[1];

        initialDistance.current = Math.max(1, getDistance(touch1, touch2));
        initialAngle.current = getAngle(touch1, touch2);
        lastPinchScaleRef.current = 1;
        lastPinchVelocityRef.current = 0;
        lastPinchCenterRef.current = getCenter(touch1, touch2);
        lastPinchTimeRef.current = performance.now();

        twoFingerStartRef.current = {
          time: Date.now(),
          p1: { x: touch1.clientX, y: touch1.clientY },
          p2: { x: touch2.clientX, y: touch2.clientY },
          moved: false,
        };

        lastTouchPoints.current = [
          { x: touch1.clientX, y: touch1.clientY },
          { x: touch2.clientX, y: touch2.clientY },
        ];

        onPinchStart?.();
        haptics.light();
      } else if (e.touches.length === 1) {
        twoFingerStartRef.current = null;
        panVelocityRef.current = { vx: 0, vy: 0, time: performance.now() };
        lastTouchPoints.current = [{ x: e.touches[0].clientX, y: e.touches[0].clientY }];
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && isGesturing.current) {
        e.preventDefault();

        const touch1 = e.touches[0];
        const touch2 = e.touches[1];

        if (twoFingerStartRef.current && !twoFingerStartRef.current.moved) {
          const d1 = Math.hypot(
            touch1.clientX - twoFingerStartRef.current.p1.x,
            touch1.clientY - twoFingerStartRef.current.p1.y
          );
          const d2 = Math.hypot(
            touch2.clientX - twoFingerStartRef.current.p2.x,
            touch2.clientY - twoFingerStartRef.current.p2.y
          );
          if (d1 > 12 || d2 > 12) {
            twoFingerStartRef.current.moved = true;
          }
        }

        if (onPinchZoom) {
          const currentDistance = getDistance(touch1, touch2);
          const scale = currentDistance / Math.max(1, initialDistance.current);
          const center = getCenter(touch1, touch2);
          const panDelta = {
            x: center.x - lastPinchCenterRef.current.x,
            y: center.y - lastPinchCenterRef.current.y,
          };
          const clampedScale = Math.max(minZoom, Math.min(maxZoom, scale));

          const now = performance.now();
          const dt = Math.max(1, now - lastPinchTimeRef.current);
          lastPinchVelocityRef.current = (clampedScale - lastPinchScaleRef.current) / dt;
          lastPinchScaleRef.current = clampedScale;
          lastPinchCenterRef.current = center;
          lastPinchTimeRef.current = now;

          onPinchZoom(clampedScale, center, panDelta);
        }

        if (onRotate && twoFingerStartRef.current?.moved) {
          const currentAngle = getAngle(touch1, touch2);
          const angleDelta = currentAngle - initialAngle.current;
          const center = getCenter(touch1, touch2);
          onRotate(angleDelta, center);
        }
      } else if (e.touches.length === 1 && onPan && lastTouchPoints.current.length === 1) {
        const touch = e.touches[0];
        const lastTouch = lastTouchPoints.current[0];

        const deltaX = touch.clientX - lastTouch.x;
        const deltaY = touch.clientY - lastTouch.y;
        const now = performance.now();
        const dt = Math.max(1, now - panVelocityRef.current.time);
        panVelocityRef.current = { vx: deltaX / dt, vy: deltaY / dt, time: now };

        onPan(deltaX, deltaY);
        lastTouchPoints.current = [{ x: touch.clientX, y: touch.clientY }];
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (twoFingerStartRef.current && e.touches.length < 2) {
        const elapsed = Date.now() - twoFingerStartRef.current.time;
        if (!twoFingerStartRef.current.moved && elapsed < 260 && onTwoFingerTap) {
          twoFingerStartRef.current = null;
          isGesturing.current = false;
          initialDistance.current = 0;
          initialAngle.current = 0;
          haptics.medium();
          onTwoFingerTap();
          return;
        }
        twoFingerStartRef.current = null;
      }

      if (e.touches.length < 2 && isGesturing.current) {
        isGesturing.current = false;
        const velocity = lastPinchVelocityRef.current;
        if (onPinchZoom && Math.abs(velocity) > 0.0004) {
          let currentScale = lastPinchScaleRef.current;
          let stepVelocity = velocity * 16;
          const center = lastPinchCenterRef.current;
          const step = () => {
            stepVelocity *= 0.86;
            currentScale = Math.max(minZoom, Math.min(maxZoom, currentScale + stepVelocity));
            onPinchZoom(currentScale, center);
            if (Math.abs(stepVelocity) > 0.001) {
              inertiaRafRef.current = requestAnimationFrame(step);
            } else {
              inertiaRafRef.current = null;
              onPinchEnd?.();
            }
          };
          inertiaRafRef.current = requestAnimationFrame(step);
        } else {
          onPinchEnd?.();
        }
        initialDistance.current = 0;
        initialAngle.current = 0;
      } else if (e.touches.length === 0 && onPan) {
        const { vx, vy, time } = panVelocityRef.current;
        if (performance.now() - time < 80 && (Math.abs(vx) > 0.15 || Math.abs(vy) > 0.15)) {
          let stepVx = vx * 16;
          let stepVy = vy * 16;
          const stepPan = () => {
            stepVx *= 0.9;
            stepVy *= 0.9;
            onPan(stepVx, stepVy);
            if (Math.hypot(stepVx, stepVy) > 0.4) {
              inertiaRafRef.current = requestAnimationFrame(stepPan);
            } else {
              inertiaRafRef.current = null;
            }
          };
          inertiaRafRef.current = requestAnimationFrame(stepPan);
        }
      }

      if (e.touches.length === 0) {
        lastTouchPoints.current = [];
      }
    };

    element.addEventListener('touchstart', handleTouchStart, { passive: false });
    element.addEventListener('touchmove', handleTouchMove, { passive: false });
    element.addEventListener('touchend', handleTouchEnd);
    element.addEventListener('touchcancel', handleTouchEnd);

    return () => {
      cancelInertia();
      element.removeEventListener('touchstart', handleTouchStart);
      element.removeEventListener('touchmove', handleTouchMove);
      element.removeEventListener('touchend', handleTouchEnd);
      element.removeEventListener('touchcancel', handleTouchEnd);
    };
  }, [enabled, onPinchStart, onPinchEnd, onPinchZoom, onRotate, onPan, onTwoFingerTap, minZoom, maxZoom, elementRef]);

  return { isGesturing: isGesturing.current };
};
