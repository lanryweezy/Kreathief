import { useEffect, useRef } from 'react';
import { haptics } from '../utils/haptics';

interface TouchGestureOptions {
  onPinchStart?: () => void;
  onPinchEnd?: () => void;
  onPinchZoom?: (scale: number, center: { x: number; y: number }, panDelta?: { x: number; y: number }) => void;
  onRotate?: (angle: number, center: { x: number; y: number }) => void;
  onPan?: (deltaX: number, deltaY: number) => void;
  onTwoFingerTap?: () => void;
  onThreeFingerTap?: () => void;
  minZoom?: number;
  maxZoom?: number;
  enabled?: boolean;
}

interface TouchPoint {
  x: number;
  y: number;
}

/**
 * Custom hook for smooth 60fps mobile touch gestures.
 * Keeps gesture callbacks in a stable ref so touch listeners are never torn down
 * mid-pinch when zoom/pan state updates.
 * Supports: pinch-to-zoom with momentum inertia, two-finger rotate,
 * single-finger pan with inertia, two-finger tap undo, and three-finger tap redo.
 */
export const useTouchGestures = (elementRef: React.RefObject<HTMLElement>, options: TouchGestureOptions = {}) => {
  const { enabled = true, minZoom = 0.1, maxZoom = 10 } = options;

  const callbacksRef = useRef(options);
  callbacksRef.current = options;

  const initialDistance = useRef<number>(0);
  const initialAngle = useRef<number>(0);
  const lastTouchPoints = useRef<TouchPoint[]>([]);
  const isGesturing = useRef(false);
  const multiTapRef = useRef<{
    fingers: 2 | 3;
    time: number;
    points: TouchPoint[];
    moved: boolean;
  } | null>(null);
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

      if (e.touches.length === 3) {
        e.preventDefault();
        isGesturing.current = true;
        multiTapRef.current = {
          fingers: 3,
          time: Date.now(),
          points: [0, 1, 2].map((i) => ({ x: e.touches[i].clientX, y: e.touches[i].clientY })),
          moved: false,
        };
        return;
      }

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

        multiTapRef.current = {
          fingers: 2,
          time: Date.now(),
          points: [
            { x: touch1.clientX, y: touch1.clientY },
            { x: touch2.clientX, y: touch2.clientY },
          ],
          moved: false,
        };

        lastTouchPoints.current = [
          { x: touch1.clientX, y: touch1.clientY },
          { x: touch2.clientX, y: touch2.clientY },
        ];

        callbacksRef.current.onPinchStart?.();
        haptics.light();
      } else if (e.touches.length === 1) {
        multiTapRef.current = null;
        panVelocityRef.current = { vx: 0, vy: 0, time: performance.now() };
        lastTouchPoints.current = [{ x: e.touches[0].clientX, y: e.touches[0].clientY }];
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (multiTapRef.current && !multiTapRef.current.moved && e.touches.length >= multiTapRef.current.fingers) {
        for (let i = 0; i < multiTapRef.current.fingers; i++) {
          const d = Math.hypot(
            e.touches[i].clientX - multiTapRef.current.points[i].x,
            e.touches[i].clientY - multiTapRef.current.points[i].y
          );
          if (d > 14) {
            multiTapRef.current.moved = true;
            break;
          }
        }
      }

      if (e.touches.length === 2 && isGesturing.current) {
        e.preventDefault();

        const touch1 = e.touches[0];
        const touch2 = e.touches[1];
        const cbs = callbacksRef.current;

        if (cbs.onPinchZoom) {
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

          cbs.onPinchZoom(clampedScale, center, panDelta);
        }

        if (cbs.onRotate && multiTapRef.current?.moved) {
          const currentAngle = getAngle(touch1, touch2);
          const angleDelta = currentAngle - initialAngle.current;
          const center = getCenter(touch1, touch2);
          cbs.onRotate(angleDelta, center);
        }
      } else if (e.touches.length === 1 && callbacksRef.current.onPan && lastTouchPoints.current.length === 1) {
        const touch = e.touches[0];
        const lastTouch = lastTouchPoints.current[0];

        const deltaX = touch.clientX - lastTouch.x;
        const deltaY = touch.clientY - lastTouch.y;
        const now = performance.now();
        const dt = Math.max(1, now - panVelocityRef.current.time);
        panVelocityRef.current = { vx: deltaX / dt, vy: deltaY / dt, time: now };

        callbacksRef.current.onPan(deltaX, deltaY);
        lastTouchPoints.current = [{ x: touch.clientX, y: touch.clientY }];
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      const cbs = callbacksRef.current;

      if (multiTapRef.current && e.touches.length < multiTapRef.current.fingers) {
        const elapsed = Date.now() - multiTapRef.current.time;
        const tapFingers = multiTapRef.current.fingers;
        const wasTap = !multiTapRef.current.moved && elapsed < 280;
        multiTapRef.current = null;

        if (wasTap) {
          isGesturing.current = false;
          initialDistance.current = 0;
          initialAngle.current = 0;
          if (tapFingers === 3 && cbs.onThreeFingerTap) {
            haptics.medium();
            cbs.onThreeFingerTap();
            return;
          }
          if (tapFingers === 2 && cbs.onTwoFingerTap) {
            haptics.medium();
            cbs.onTwoFingerTap();
            return;
          }
        }
      }

      if (e.touches.length < 2 && isGesturing.current) {
        isGesturing.current = false;
        const velocity = lastPinchVelocityRef.current;
        if (cbs.onPinchZoom && Math.abs(velocity) > 0.0004) {
          let currentScale = lastPinchScaleRef.current;
          let stepVelocity = velocity * 16;
          const center = lastPinchCenterRef.current;
          const step = () => {
            stepVelocity *= 0.86;
            currentScale = Math.max(minZoom, Math.min(maxZoom, currentScale + stepVelocity));
            callbacksRef.current.onPinchZoom?.(currentScale, center);
            if (Math.abs(stepVelocity) > 0.001) {
              inertiaRafRef.current = requestAnimationFrame(step);
            } else {
              inertiaRafRef.current = null;
              callbacksRef.current.onPinchEnd?.();
            }
          };
          inertiaRafRef.current = requestAnimationFrame(step);
        } else {
          cbs.onPinchEnd?.();
        }
        initialDistance.current = 0;
        initialAngle.current = 0;
      } else if (e.touches.length === 0 && cbs.onPan) {
        const { vx, vy, time } = panVelocityRef.current;
        if (performance.now() - time < 80 && (Math.abs(vx) > 0.15 || Math.abs(vy) > 0.15)) {
          let stepVx = vx * 16;
          let stepVy = vy * 16;
          const stepPan = () => {
            stepVx *= 0.9;
            stepVy *= 0.9;
            callbacksRef.current.onPan?.(stepVx, stepVy);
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
  }, [enabled, minZoom, maxZoom, elementRef]);

  return { isGesturing: isGesturing.current };
};
