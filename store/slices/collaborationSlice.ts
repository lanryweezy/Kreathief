import { StateCreator } from 'zustand';
import type { CanvasComment, PresenceState } from '../../services/collaborationService';
import type { ActiveShareSession, LayerSoftLock, ReviewApprovalRecord } from '../../types';
import type { StoreState } from '../useStore';

export interface RemoteSelection {
  x: number;
  y: number;
  width: number;
  height: number;
  layerId: string | null;
}

export interface PendingCommentPin {
  x: number;
  y: number;
  artboardId: string;
  layerId?: string;
  layerName?: string;
}

/**
 * Checks whether a layer is actively soft-locked by a different collaborator.
 * Expired locks are automatically ignored so stale sessions never permanently block edits.
 */
export function isLayerSoftLockedByOther(
  layerLocks: Record<string, LayerSoftLock> | undefined,
  layerId: string,
  currentUserId?: string | null,
  now = Date.now()
): LayerSoftLock | null {
  if (!layerLocks || !layerId) {
    return null;
  }
  const lock = layerLocks[layerId];
  if (!lock) {
    return null;
  }
  if (lock.expiresAt <= now) {
    return null;
  }
  if (!lock.userId || lock.userId === 'local') {
    return null;
  }
  if (currentUserId && lock.userId === currentUserId) {
    return null;
  }
  return lock;
}

export interface CollaborationSlice {
  // Presence & soft-locking
  onlineUsers: PresenceState[];
  cursors: Record<string, { x: number; y: number }>;
  activeLayerByUser: Record<string, string | null>;
  remoteSelections: Record<string, RemoteSelection | null>;
  layerLocks: Record<string, LayerSoftLock>;

  // Pinned client review comments & sign-off
  reviewComments: CanvasComment[];
  isCommentPinMode: boolean;
  pendingCommentPin: PendingCommentPin | null;
  activeCommentId: string | null;
  activeShareSession: ActiveShareSession | null;
  reviewApproval: ReviewApprovalRecord | null;

  // Actions
  setOnlineUsers: (users: PresenceState[]) => void;
  updateCursor: (userId: string, cursor: { x: number; y: number }) => void;
  removeCursor: (userId: string) => void;
  setActiveLayerByUser: (userId: string, layerId: string | null) => void;
  setRemoteSelection: (userId: string, selection: RemoteSelection | null) => void;
  acquireLayerLock: (lock: LayerSoftLock) => void;
  releaseLayerLock: (layerId: string, userId?: string) => void;
  releaseAllLocksForUser: (userId: string) => void;
  pruneExpiredLayerLocks: (now?: number) => void;
  setReviewComments: (comments: CanvasComment[]) => void;
  addReviewCommentLocal: (comment: CanvasComment) => void;
  updateReviewCommentLocal: (commentId: string, updates: Partial<CanvasComment>) => void;
  setCommentPinMode: (enabled: boolean) => void;
  setPendingCommentPin: (pin: PendingCommentPin | null) => void;
  setActiveCommentId: (id: string | null) => void;
  setActiveShareSession: (session: ActiveShareSession | null) => void;
  setReviewApproval: (approval: ReviewApprovalRecord | null) => void;
  clearCollaborationState: () => void;
}

export const createCollaborationSlice: StateCreator<StoreState, [], [], CollaborationSlice> = (set) => ({
  onlineUsers: [],
  cursors: {},
  activeLayerByUser: {},
  remoteSelections: {},
  layerLocks: {},
  reviewComments: [],
  isCommentPinMode: false,
  pendingCommentPin: null,
  activeCommentId: null,
  activeShareSession: null,
  reviewApproval: null,

  setOnlineUsers: (users) => {
    set({ onlineUsers: users });
  },

  updateCursor: (userId, cursor) => {
    set((state) => ({
      cursors: { ...state.cursors, [userId]: cursor },
    }));
  },

  removeCursor: (userId) => {
    set((state) => {
      const { [userId]: _, ...restCursors } = state.cursors;
      const { [userId]: __, ...restSelections } = state.remoteSelections;
      return { cursors: restCursors, remoteSelections: restSelections };
    });
  },

  setActiveLayerByUser: (userId, layerId) => {
    set((state) => ({
      activeLayerByUser: { ...state.activeLayerByUser, [userId]: layerId },
    }));
  },

  setRemoteSelection: (userId, selection) => {
    set((state) => ({
      remoteSelections: { ...state.remoteSelections, [userId]: selection },
    }));
  },

  acquireLayerLock: (lock) => {
    if (!lock?.layerId) {
      return;
    }
    set((state) => ({
      layerLocks: {
        ...state.layerLocks,
        [lock.layerId]: lock,
      },
    }));
  },

  releaseLayerLock: (layerId, userId) => {
    if (!layerId) {
      return;
    }
    set((state) => {
      const existing = state.layerLocks[layerId];
      if (!existing) {
        return state;
      }
      if (userId && existing.userId !== userId) {
        return state;
      }
      const { [layerId]: _, ...rest } = state.layerLocks;
      return { layerLocks: rest };
    });
  },

  releaseAllLocksForUser: (userId) => {
    if (!userId) {
      return;
    }
    set((state) => {
      let changed = false;
      const next: Record<string, LayerSoftLock> = {};
      for (const [layerId, lock] of Object.entries(state.layerLocks)) {
        if (lock.userId === userId) {
          changed = true;
        } else {
          next[layerId] = lock;
        }
      }
      return changed ? { layerLocks: next } : state;
    });
  },

  pruneExpiredLayerLocks: (now = Date.now()) => {
    set((state) => {
      let changed = false;
      const next: Record<string, LayerSoftLock> = {};
      for (const [layerId, lock] of Object.entries(state.layerLocks)) {
        if (lock.expiresAt <= now) {
          changed = true;
        } else {
          next[layerId] = lock;
        }
      }
      return changed ? { layerLocks: next } : state;
    });
  },

  setReviewComments: (reviewComments) => set({ reviewComments }),

  addReviewCommentLocal: (comment) =>
    set((state) => {
      if (state.reviewComments.some((c) => c.id === comment.id)) {
        return state;
      }
      return { reviewComments: [...state.reviewComments, comment] };
    }),

  updateReviewCommentLocal: (commentId, updates) =>
    set((state) => ({
      reviewComments: state.reviewComments.map((c) => (c.id === commentId ? { ...c, ...updates } : c)),
    })),

  setCommentPinMode: (isCommentPinMode) => set({ isCommentPinMode }),

  setPendingCommentPin: (pendingCommentPin) => set({ pendingCommentPin }),

  setActiveCommentId: (activeCommentId) => set({ activeCommentId }),

  setActiveShareSession: (activeShareSession) => set({ activeShareSession }),

  setReviewApproval: (reviewApproval) => set({ reviewApproval }),

  clearCollaborationState: () => {
    set({
      onlineUsers: [],
      cursors: {},
      activeLayerByUser: {},
      remoteSelections: {},
      layerLocks: {},
    });
  },
});
