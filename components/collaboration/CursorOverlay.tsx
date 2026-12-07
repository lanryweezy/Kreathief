import React from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useStore } from '../../store/useStore';

const CURSOR_SIZE = 20;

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
      onlineUsers: s.onlineUsers,
      activeLayerByUser: s.activeLayerByUser,
      remoteSelections: s.remoteSelections,
      layerLocks: s.layerLocks,
      zoom: s.zoom || 1,
      panOffset: s.panOffset || { x: 0, y: 0 },
      artboards: s.artboards || [],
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
        const screenX = cursor.x * zoom + panOffset.x;
        const screenY = cursor.y * zoom + panOffset.y;

        return (
          <div
            key={userId}
            className="absolute transition-all duration-100 ease-out"
            style={{
              left: screenX,
              top: screenY,
              transform: 'translate(-2px, -2px)',
            }}
          >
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
          </div>
        );
      })}
    </div>
  );
};
