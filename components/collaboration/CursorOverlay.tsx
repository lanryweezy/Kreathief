import React from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useStore } from '../../store/useStore';

const CURSOR_SIZE = 20;
/** Fraction of the remaining distance covered per 60fps frame (frame-rate independent below). */
const CURSOR_LERP_PER_FRAME = 0.35;
/** World-space jumps larger than this snap instead of gliding across the canvas. */
const CURSOR_TELEPORT_DISTANCE = 1500;
const CURSOR_SETTLE_EPSILON = 0.1;

interface InterpolatedCursorProps {
  x: number;
  y: number;
  zoom: number;
  panX: number;
  panY: number;
  children: React.ReactNode;
}

/**
 * Remote cursor that glides between ~30Hz network samples with a requestAnimationFrame lerp.
 * Position is written straight to the DOM transform, so animation frames never re-render React.
 */
const InterpolatedCursor: React.FC<InterpolatedCursorProps> = ({ x, y, zoom, panX, panY, children }) => {
  const elRef = React.useRef<HTMLDivElement>(null);
  const positionRef = React.useRef<{ x: number; y: number } | null>(null);
  const targetRef = React.useRef({ x, y });
  const viewRef = React.useRef({ zoom, panX, panY });
  const rafRef = React.useRef<number | null>(null);
  const lastFrameRef = React.useRef<number | null>(null);

  targetRef.current = { x, y };
  viewRef.current = { zoom, panX, panY };

  const paint = React.useCallback(() => {
    const el = elRef.current;
    const pos = positionRef.current;
    if (!el || !pos) {
      return;
    }
    const view = viewRef.current;
    el.style.transform = `translate3d(${pos.x * view.zoom + view.panX - 2}px, ${pos.y * view.zoom + view.panY - 2}px, 0)`;
  }, []);

  const step = React.useCallback(
    (now: number) => {
      const pos = positionRef.current;
      if (!pos) {
        rafRef.current = null;
        return;
      }
      const target = targetRef.current;
      const elapsed = lastFrameRef.current === null ? 16.67 : Math.min(100, now - lastFrameRef.current);
      lastFrameRef.current = now;
      const alpha = 1 - Math.pow(1 - CURSOR_LERP_PER_FRAME, elapsed / 16.67);
      const nextX = pos.x + (target.x - pos.x) * alpha;
      const nextY = pos.y + (target.y - pos.y) * alpha;
      if (Math.abs(target.x - nextX) < CURSOR_SETTLE_EPSILON && Math.abs(target.y - nextY) < CURSOR_SETTLE_EPSILON) {
        positionRef.current = { x: target.x, y: target.y };
        paint();
        rafRef.current = null;
        lastFrameRef.current = null;
        return;
      }
      positionRef.current = { x: nextX, y: nextY };
      paint();
      rafRef.current = requestAnimationFrame(step);
    },
    [paint]
  );

  React.useLayoutEffect(() => {
    const pos = positionRef.current;
    if (!pos || Math.hypot(x - pos.x, y - pos.y) > CURSOR_TELEPORT_DISTANCE) {
      positionRef.current = { x, y };
      paint();
      return;
    }
    if (rafRef.current === null && typeof requestAnimationFrame === 'function') {
      lastFrameRef.current = null;
      rafRef.current = requestAnimationFrame(step);
    }
  }, [x, y, paint, step]);

  // Pan / zoom must move the cursor with the canvas immediately, not glide.
  React.useLayoutEffect(() => {
    paint();
  }, [zoom, panX, panY, paint]);

  React.useEffect(
    () => () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    },
    []
  );

  return (
    <div ref={elRef} data-testid="remote-cursor" className="absolute left-0 top-0 will-change-transform">
      {children}
    </div>
  );
};

import type { Artboard } from '../../types';
import type { StoreState } from '../../store/useStore';

const ZERO_PAN_OFFSET = { x: 0, y: 0 };
const EMPTY_ARTBOARDS: Artboard[] = [];
const EMPTY_ONLINE_USERS: StoreState['onlineUsers'] = [];

/**
 * Enhanced CursorOverlay — shows remote users' cursors (world -> screen transformed),
 * remote selection bounds, active collaborator badges, and active layer soft-lock overlays.
 */
export const CursorOverlay: React.FC = () => {
  const {
    cursors,
    onlineUsers,
    activeLayerByUser,
    remoteSelections,
    layerLocks,
    zoom,
    panOffset,
    artboards,
    activeArtboardId,
    currentUser,
  } = useStore(
    useShallow((s) => ({
      cursors: s.cursors,
      onlineUsers: Array.isArray(s.onlineUsers) ? s.onlineUsers : EMPTY_ONLINE_USERS,
      activeLayerByUser: s.activeLayerByUser,
      remoteSelections: s.remoteSelections,
      layerLocks: s.layerLocks,
      zoom: s.zoom || 1,
      panOffset: s.panOffset || ZERO_PAN_OFFSET,
      artboards: Array.isArray(s.artboards) ? s.artboards : EMPTY_ARTBOARDS,
      activeArtboardId: s.activeArtboardId,
      currentUser: s.user,
    }))
  );

  const userMap = React.useMemo(() => {
    const map: Record<string, { name: string; color: string; avatar: string | null }> = {};
    for (const u of onlineUsers) {
      map[u.userId] = { name: u.userName, color: u.color, avatar: u.userAvatar };
    }
    return map;
  }, [onlineUsers]);

  const activeBoard = React.useMemo(
    () => artboards.find((a) => a.id === activeArtboardId) || artboards[0],
    [artboards, activeArtboardId]
  );

  const layers = React.useMemo(() => activeBoard?.layers || [], [activeBoard]);

  const layerById = React.useMemo(() => {
    const map: Record<
      string,
      { name: string; x: number; y: number; width: number; height: number; artboardX: number; artboardY: number }
    > = {};
    for (const ab of artboards) {
      for (const l of ab.layers || []) {
        map[l.id] = {
          name: l.name || l.id.slice(0, 8),
          x: l.x || 0,
          y: l.y || 0,
          width: l.width || 0,
          height: l.height || 0,
          artboardX: ab.x || 0,
          artboardY: ab.y || 0,
        };
      }
    }
    return map;
  }, [artboards]);

  const now = Date.now();
  const activeRemoteLocks = Object.values(layerLocks || {}).filter(
    (lock) =>
      lock.expiresAt > now &&
      Boolean(lock.userId) &&
      lock.userId !== 'local' &&
      (!currentUser?.id || lock.userId !== currentUser.id)
  );

  return (
    <div className="absolute inset-0 pointer-events-none z-raised overflow-hidden">
      {/* Remote Layer Soft-Lock Indicators */}
      {activeRemoteLocks.map((lock) => {
        const layerInfo = layerById[lock.layerId];
        if (!layerInfo || layerInfo.width <= 0 || layerInfo.height <= 0) {
          return null;
        }
        const screenX = (layerInfo.artboardX + layerInfo.x) * zoom + panOffset.x;
        const screenY = (layerInfo.artboardY + layerInfo.y) * zoom + panOffset.y;
        const screenW = layerInfo.width * zoom;
        const screenH = layerInfo.height * zoom;

        return (
          <div
            key={`lock-${lock.layerId}`}
            data-testid={`remote-layer-lock-${lock.layerId}`}
            className="absolute rounded border-2 border-dashed pointer-events-none transition-all duration-75"
            style={{
              left: screenX,
              top: screenY,
              width: screenW,
              height: screenH,
              borderColor: lock.color,
              backgroundColor: `${lock.color}12`,
            }}
          >
            <div
              className="absolute -top-5 left-0 px-1.5 py-0.5 rounded-t text-[9px] font-bold text-white whitespace-nowrap shadow-sm flex items-center gap-1"
              style={{ backgroundColor: lock.color }}
            >
              <span>
                Locked by {lock.userName} ({lock.action})
              </span>
            </div>
          </div>
        );
      })}

      {/* Remote Selection Bounds */}
      {Object.entries(remoteSelections || {}).map(([userId, selection]) => {
        const user = userMap[userId];
        if (!user || !selection || selection.width <= 0 || selection.height <= 0) {
          return null;
        }

        const screenX = selection.x * zoom + panOffset.x;
        const screenY = selection.y * zoom + panOffset.y;

        return (
          <div
            key={`selection-${userId}`}
            className="absolute transition-all duration-75 ease-out rounded border-2 pointer-events-none"
            style={{
              left: screenX,
              top: screenY,
              width: selection.width * zoom,
              height: selection.height * zoom,
              borderColor: user.color,
              backgroundColor: `${user.color}15`,
            }}
          >
            <div
              className="absolute -top-5 left-0 px-1.5 py-0.5 rounded-t text-[9px] font-bold text-white whitespace-nowrap shadow-sm"
              style={{ backgroundColor: user.color }}
            >
              {user.name}
            </div>
          </div>
        );
      })}

      {/* Remote Cursors */}
      {Object.entries(cursors).map(([userId, cursor]) => {
        const user = userMap[userId];
        if (!user || !cursor) {
          return null;
        }

        const activeLayerId = activeLayerByUser?.[userId];
        const layerName = activeLayerId
          ? layers.find((l) => l.id === activeLayerId)?.name || layerById[activeLayerId]?.name
          : null;

        return (
          <InterpolatedCursor key={userId} x={cursor.x} y={cursor.y} zoom={zoom} panX={panOffset.x} panY={panOffset.y}>
            <div className="relative">
              <svg
                width={CURSOR_SIZE}
                height={CURSOR_SIZE}
                viewBox="0 0 24 24"
                fill="none"
                style={{ filter: 'drop-shadow(0 1px 3px rgba(0,0,0,0.4))' }}
              >
                <path
                  d="M5.65376 12.3673H5.46026L5.31717 12.4976L0.500002 16.8829L0.500002 1.19841L11.7841 12.3673H5.65376Z"
                  fill={user.color}
                  stroke="white"
                  strokeWidth="1.5"
                />
              </svg>

              <div
                className="absolute -inset-1 rounded-full animate-ping opacity-20"
                style={{ backgroundColor: user.color }}
              />
            </div>

            <div
              className="absolute left-4 top-4 px-2 py-0.5 rounded-full text-[10px] font-bold text-white whitespace-nowrap shadow-lg backdrop-blur-sm flex items-center gap-1"
              style={{ backgroundColor: user.color, border: '1px solid rgba(255,255,255,0.3)' }}
            >
              {user.avatar && <img src={user.avatar} className="w-3 h-3 rounded-full object-cover" alt="" />}
              {user.name}
            </div>

            {layerName && (
              <div
                className="absolute left-4 top-8 px-1.5 py-0.5 rounded text-[8px] font-medium text-white/80 whitespace-nowrap"
                style={{ backgroundColor: `${user.color}aa` }}
              >
                editing: {layerName}
              </div>
            )}
          </InterpolatedCursor>
        );
      })}
    </div>
  );
};
