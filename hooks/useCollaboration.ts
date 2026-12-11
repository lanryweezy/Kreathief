import { useEffect, useCallback, useRef } from 'react';
import { useShallow } from 'zustand/react/shallow';
import {
  collaborationService,
  PresenceState,
  LayerChange,
  RealtimeReviewEvent,
} from '../services/collaborationService';
import { isLayerSoftLockedByOther } from '../store/slices/collaborationSlice';
import { useStore, collaborationSyncEngine } from '../store/useStore';
import { Artboard, LayerSoftLock, User } from '../types';
import { applySyncOps, type SyncOp, type SyncOpType } from '../services/collaborationSync';

const LEGACY_OP_TYPES = new Set<SyncOpType>(['create', 'update', 'delete', 'reorder', 'artboard_update']);

/** Normalize any inbound change (batch or legacy single op) into SyncOps. */
function toSyncOps(change: LayerChange): SyncOp[] {
  if (change.type === 'batch') {
    return Array.isArray(change.ops) ? change.ops : [];
  }
  if (!LEGACY_OP_TYPES.has(change.type as SyncOpType)) {
    return [];
  }
  return [
    {
      type: change.type as SyncOpType,
      artboardId: change.artboardId && change.artboardId !== '*' ? change.artboardId : '',
      layerId: change.layerId,
      data: change.data ?? undefined,
    },
  ];
}

const EMPTY_ONLINE_USERS: PresenceState[] = [];

export function useCollaboration(projectId: string | null, user: User | null) {
  const {
    setOnlineUsers,
    updateCursor,
    removeCursor,
    setActiveLayerByUser,
    setRemoteSelection,
    acquireLayerLock,
    releaseLayerLock,
    releaseAllLocksForUser,
    pruneExpiredLayerLocks,
    addReviewCommentLocal,
    setReviewApproval,
    clearCollaborationState,
    addToast,
    onlineUsers,
  } = useStore(
    useShallow((s) => ({
      setOnlineUsers: s.setOnlineUsers,
      updateCursor: s.updateCursor,
      removeCursor: s.removeCursor,
      setActiveLayerByUser: s.setActiveLayerByUser,
      setRemoteSelection: s.setRemoteSelection,
      acquireLayerLock: s.acquireLayerLock,
      releaseLayerLock: s.releaseLayerLock,
      releaseAllLocksForUser: s.releaseAllLocksForUser,
      pruneExpiredLayerLocks: s.pruneExpiredLayerLocks,
      addReviewCommentLocal: s.addReviewCommentLocal,
      setReviewApproval: s.setReviewApproval,
      clearCollaborationState: s.clearCollaborationState,
      addToast: s.addToast,
      onlineUsers: Array.isArray(s.onlineUsers) ? s.onlineUsers : EMPTY_ONLINE_USERS,
    }))
  );
  const joinedRef = useRef(false);
  const prevUserCountRef = useRef(0);

  useEffect(() => {
    if (!projectId || !user) {
      return;
    }
    if (joinedRef.current) {
      return;
    }
    joinedRef.current = true;

    collaborationService.joinProject(
      projectId,
      {
        id: user.id,
        name: user.name || 'Guest Designer',
        avatar: user.avatar || null,
      },
      {
        onPresenceChange: (users: PresenceState[]) => {
          setOnlineUsers(users);
          for (const u of users) {
            if (u.userId) {
              setActiveLayerByUser(u.userId, u.activeLayerId || null);
            }
          }
        },
        onCursorMove: (userId: string, cursor: { x: number; y: number }) => {
          updateCursor(userId, cursor);
        },
        onSelectionChange: (userId: string, selection) => {
          setRemoteSelection(userId, selection);
        },
        onLayerLock: (lock: LayerSoftLock) => {
          acquireLayerLock(lock);
        },
        onLayerUnlock: ({ layerId, userId }) => {
          releaseLayerLock(layerId, userId);
        },
        onLayerChange: (change: LayerChange) => {
          const ops = toSyncOps(change);
          if (ops.length === 0) {
            return;
          }
          const state = useStore.getState();
          const now = Date.now();
          const skipLayerIds = new Set<string>();
          for (const [layerId, lock] of Object.entries(state.layerLocks || {})) {
            // Never let a remote write clobber a layer this session is actively manipulating
            if (lock && lock.userId === user.id && lock.expiresAt > now) {
              skipLayerIds.add(layerId);
            }
          }
          for (const op of ops) {
            // Ignore writes to layers soft-locked by a third collaborator (not the sender)
            if (op.layerId && isLayerSoftLockedByOther(state.layerLocks, op.layerId, change.userId)) {
              skipLayerIds.add(op.layerId);
            }
          }

          collaborationSyncEngine.applyRemote((current) =>
            applySyncOps(current, ops, {
              skipLayerIds,
              fallbackArtboardId: useStore.getState().activeArtboardId ?? null,
            })
          );
        },
        getStateSnapshot: () => ({ artboards: useStore.getState().artboards || [] }),
        onStateSnapshot: (snapshot) => {
          const incoming = (snapshot.artboards || []).filter(
            (board): board is Artboard =>
              Boolean(board) && typeof (board as Artboard).id === 'string' && Array.isArray((board as Artboard).layers)
          );
          if (incoming.length === 0) {
            return;
          }
          collaborationSyncEngine.applyRemote(() => incoming);
        },
        onSyncReady: () => {
          collaborationSyncEngine.rebaseline();
        },
        onReviewEvent: (event: RealtimeReviewEvent) => {
          addToast(event.summary, event.kind === 'approval' ? 'success' : 'info');
          if (event.comment) {
            addReviewCommentLocal(event.comment);
          }
          if (event.approval) {
            setReviewApproval(event.approval);
          }
        },
        onUserLeft: (userId: string) => {
          removeCursor(userId);
          setRemoteSelection(userId, null);
          setActiveLayerByUser(userId, null);
          releaseAllLocksForUser(userId);
        },
      }
    );

    const pruneInterval = setInterval(() => {
      pruneExpiredLayerLocks();
    }, 5000);

    return () => {
      clearInterval(pruneInterval);
      collaborationSyncEngine.reset();
      collaborationService.leaveProject();
      clearCollaborationState();
      joinedRef.current = false;
      prevUserCountRef.current = 0;
    };
  }, [projectId, user?.id]);

  // Toast notifications for user join/leave
  useEffect(() => {
    if (onlineUsers.length === 0) {
      return;
    }

    const otherUsers = onlineUsers.filter((u) => u.userId !== user?.id);
    const prevOtherCount = Math.max(0, prevUserCountRef.current - (user ? 1 : 0));

    if (otherUsers.length > prevOtherCount && prevUserCountRef.current > 0) {
      const newUser = otherUsers.find(
        (u) => !onlineUsers.slice(0, prevOtherCount + 1).some((p) => p.userId === u.userId)
      );
      if (newUser) {
        addToast(`${newUser.userName} joined the design`, 'info');
      }
    } else if (otherUsers.length < prevOtherCount && otherUsers.length >= 0) {
      addToast('Someone left the design', 'info');
    }

    prevUserCountRef.current = onlineUsers.length;
  }, [onlineUsers, user?.id]);

  const broadcastCursor = useCallback((cursor: { x: number; y: number }) => {
    collaborationService.broadcastCursor(cursor);
  }, []);

  const broadcastSelection = useCallback(
    (selection: { x: number; y: number; width: number; height: number; layerId: string | null } | null) => {
      collaborationService.broadcastSelection(selection);
    },
    []
  );

  const broadcastLayerChange = useCallback(
    (change: Omit<LayerChange, 'userId' | 'timestamp' | 'opSeq' | 'sessionId'>) => {
      collaborationService.broadcastLayerChange(change);
    },
    []
  );

  const updatePresence = useCallback((updates: Partial<PresenceState>) => {
    collaborationService.updatePresence(updates);
  }, []);

  return {
    broadcastCursor,
    broadcastSelection,
    broadcastLayerChange,
    updatePresence,
  };
}
