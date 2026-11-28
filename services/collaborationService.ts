import { isSupabaseConfigured, supabase } from '../lib/supabase/client';
import { LayerSoftLock, ReviewApprovalRecord } from '../types';
import { log } from '../utils/log';
import type { CanvasComment } from './commentService';

export type { CanvasComment };

export interface PresenceState {
  userId: string;
  userName: string;
  userAvatar: string | null;
  cursor: { x: number; y: number } | null;
  color: string;
  activeLayerId: string | null;
  isTyping: boolean;
  lastSeen: number;
}

export interface LayerChange {
  type: 'update' | 'create' | 'delete' | 'reorder';
  userId: string;
  layerId: string;
  data: any;
  timestamp: number;
}

export interface RealtimeReviewEvent {
  kind: 'comment' | 'approval';
  actorName: string;
  summary: string;
  userId?: string;
  comment?: CanvasComment;
  approval?: ReviewApprovalRecord;
  timestamp: number;
}

const CURSOR_COLORS = [
  '#FF6B6B',
  '#4ECDC4',
  '#45B7D1',
  '#96CEB4',
  '#FFEAA7',
  '#DDA0DD',
  '#98D8C8',
  '#F7DC6F',
  '#BB8FCE',
  '#85C1E9',
  '#F1948A',
  '#82E0AA',
  '#F8C471',
  '#AED6F1',
  '#D7BDE2',
];

export function getColorForUser(userId: string): string {
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = userId.charCodeAt(i) + ((hash << 5) - hash);
  }
  return CURSOR_COLORS[Math.abs(hash) % CURSOR_COLORS.length];
}

class CollaborationService {
  private channel: any = null;
  private projectId: string | null = null;
  private userId: string | null = null;
  private userName: string = 'Guest Designer';
  private userColor: string = CURSOR_COLORS[0];
  private onPresenceChange: ((users: PresenceState[]) => void) | null = null;
  private onCursorMove: ((userId: string, cursor: { x: number; y: number }) => void) | null = null;
  private onLayerChange: ((change: LayerChange) => void) | null = null;
  private onSelectionChange:
    | ((
        userId: string,
        selection: { x: number; y: number; width: number; height: number; layerId: string | null } | null
      ) => void)
    | null = null;
  private onLayerLock: ((lock: LayerSoftLock) => void) | null = null;
  private onLayerUnlock: ((payload: { layerId: string; userId?: string }) => void) | null = null;
  private onReviewEvent: ((event: RealtimeReviewEvent) => void) | null = null;
  private onUserJoined: ((user: PresenceState) => void) | null = null;
  private onUserLeft: ((userId: string) => void) | null = null;
  private cursorThrottleTimer: ReturnType<typeof setTimeout> | null = null;
  private lastCursorBroadcast: { x: number; y: number } | null = null;

  async joinProject(
    projectId: string,
    user: { id: string; name: string; avatar: string | null },
    callbacks: {
      onPresenceChange?: (users: PresenceState[]) => void;
      onCursorMove?: (userId: string, cursor: { x: number; y: number }) => void;
      onLayerChange?: (change: LayerChange) => void;
      onSelectionChange?: (
        userId: string,
        selection: { x: number; y: number; width: number; height: number; layerId: string | null } | null
      ) => void;
      onLayerLock?: (lock: LayerSoftLock) => void;
      onLayerUnlock?: (payload: { layerId: string; userId?: string }) => void;
      onReviewEvent?: (event: RealtimeReviewEvent) => void;
      onUserJoined?: (user: PresenceState) => void;
      onUserLeft?: (userId: string) => void;
    }
  ): Promise<void> {
    if (!isSupabaseConfigured || !projectId || !user?.id) {
      return;
    }

    // Leave any existing channel completely
    if (this.channel) {
      await this.leaveProject();
    }

    this.userId = user.id;
    this.userName = user.name || 'Guest Designer';
    this.userColor = getColorForUser(user.id);
    this.projectId = projectId;
    this.onPresenceChange = callbacks.onPresenceChange || null;
    this.onCursorMove = callbacks.onCursorMove || null;
    this.onLayerChange = callbacks.onLayerChange || null;
    this.onSelectionChange = callbacks.onSelectionChange || null;
    this.onLayerLock = callbacks.onLayerLock || null;
    this.onLayerUnlock = callbacks.onLayerUnlock || null;
    this.onReviewEvent = callbacks.onReviewEvent || null;
    this.onUserJoined = callbacks.onUserJoined || null;
    this.onUserLeft = callbacks.onUserLeft || null;

    const channelName = `project:${projectId}`;
    const channel = supabase.channel(channelName, {
      config: {
        presence: {
          key: user.id,
        },
      },
    });

    if ((channel as any).state === 'joined' || (channel as any).state === 'joining') {
      log.debug('[Collaboration] Channel already active, skipping re-init', { channelName });
      this.channel = channel;
      return;
    }

    // Track presence
    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        const users: PresenceState[] = [];
        for (const key in state) {
          const presences = state[key] as unknown as PresenceState[];
          if (Array.isArray(presences) && presences.length > 0) {
            users.push(presences[0]);
          }
        }
        this.onPresenceChange?.(users);
      })
      .on('presence', { event: 'join' }, ({ newPresences }: any) => {
        for (const p of newPresences || []) {
          if (p.userId !== user.id) {
            this.onUserJoined?.(p);
          }
        }
      })
      .on('presence', { event: 'leave' }, ({ leftPresences }: any) => {
        for (const p of leftPresences || []) {
          this.onUserLeft?.(p.userId);
        }
      });

    // Listen for cursor broadcasts
    channel.on('broadcast', { event: 'cursor_move' }, ({ payload }: any) => {
      if (payload?.userId && payload.userId !== user.id && payload.cursor) {
        this.onCursorMove?.(payload.userId, payload.cursor);
      }
    });

    // Listen for layer change broadcasts
    channel.on('broadcast', { event: 'layer_change' }, ({ payload }: any) => {
      if (payload?.userId !== user.id) {
        this.onLayerChange?.(payload as LayerChange);
      }
    });

    // Listen for selection broadcasts
    channel.on('broadcast', { event: 'selection_change' }, ({ payload }: any) => {
      if (payload?.userId !== user.id) {
        this.onSelectionChange?.(payload.userId, payload.selection || null);
      }
    });

    // Listen for layer soft-lock / unlock broadcasts
    channel.on('broadcast', { event: 'layer_lock' }, ({ payload }: any) => {
      if (payload?.layerId && payload?.userId && payload.userId !== user.id) {
        this.onLayerLock?.(payload as LayerSoftLock);
      }
    });

    channel.on('broadcast', { event: 'layer_unlock' }, ({ payload }: any) => {
      if (payload?.layerId && payload.userId !== user.id) {
        this.onLayerUnlock?.({ layerId: payload.layerId, userId: payload.userId });
      }
    });

    // Listen for live review comment / sign-off alerts
    channel.on('broadcast', { event: 'review_event' }, ({ payload }: any) => {
      if (payload && payload.userId !== user.id) {
        this.onReviewEvent?.(payload as RealtimeReviewEvent);
      }
    });

    return new Promise((resolve) => {
      const timeout = setTimeout(() => {
        log.warn('[Collaboration] Subscribe timed out after 10s', { projectId });
        this.channel = channel;
        resolve();
      }, 10000);

      channel.subscribe(async (status: any) => {
        if (status === 'SUBSCRIBED') {
          clearTimeout(timeout);
          await channel.track({
            userId: user.id,
            userName: this.userName,
            userAvatar: user.avatar,
            cursor: null,
            color: this.userColor,
            activeLayerId: null,
            isTyping: false,
            lastSeen: Date.now(),
          });
          this.channel = channel;
          log.info('[Collaboration] Joined project channel', { projectId, status });
          resolve();
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          clearTimeout(timeout);
          log.error('[Collaboration] Failed to join channel', { status, projectId });
          resolve();
        }
      });
    });
  }

  async leaveProject(): Promise<void> {
    if (this.channel) {
      await this.channel.untrack();
      await supabase.removeChannel(this.channel);
      this.channel = null;
    }
    this.projectId = null;
    this.userId = null;
    this.onPresenceChange = null;
    this.onCursorMove = null;
    this.onLayerChange = null;
    this.onSelectionChange = null;
    this.onLayerLock = null;
    this.onLayerUnlock = null;
    this.onReviewEvent = null;
    this.onUserJoined = null;
    this.onUserLeft = null;
    if (this.cursorThrottleTimer) {
      clearTimeout(this.cursorThrottleTimer);
      this.cursorThrottleTimer = null;
    }
  }

  // Throttled cursor broadcast (max 10 per second)
  broadcastCursor(cursor: { x: number; y: number }): void {
    if (!this.channel || !this.userId) {
      return;
    }

    this.lastCursorBroadcast = cursor;

    if (this.cursorThrottleTimer) {
      return;
    }

    this.cursorThrottleTimer = setTimeout(() => {
      this.cursorThrottleTimer = null;
      if (this.lastCursorBroadcast && this.channel && this.userId) {
        this.channel.send({
          type: 'broadcast',
          event: 'cursor_move',
          payload: { userId: this.userId, cursor: this.lastCursorBroadcast },
        });
      }
    }, 100);
  }

  broadcastLayerChange(change: Omit<LayerChange, 'userId' | 'timestamp'>): void {
    if (!this.channel || !this.userId) {
      return;
    }

    this.channel.send({
      type: 'broadcast',
      event: 'layer_change',
      payload: {
        ...change,
        userId: this.userId,
        timestamp: Date.now(),
      },
    });
  }

  broadcastSelection(
    selection: { x: number; y: number; width: number; height: number; layerId: string | null } | null
  ): void {
    if (!this.channel || !this.userId) {
      return;
    }

    this.channel.send({
      type: 'broadcast',
      event: 'selection_change',
      payload: {
        userId: this.userId,
        selection,
        timestamp: Date.now(),
      },
    });
  }

  broadcastLayerLock(
    layerId: string,
    action: 'dragging' | 'editing' | 'resizing',
    ttlMs = 15000
  ): LayerSoftLock | null {
    if (!layerId) {
      return null;
    }
    const now = Date.now();
    const lock: LayerSoftLock = {
      layerId,
      userId: this.userId || 'local',
      userName: this.userName,
      color: this.userColor,
      action,
      acquiredAt: now,
      expiresAt: now + Math.max(2000, ttlMs),
    };

    if (this.channel && this.userId) {
      this.channel.send({
        type: 'broadcast',
        event: 'layer_lock',
        payload: lock,
      });
      void this.updatePresence({ activeLayerId: layerId });
    }
    return lock;
  }

  broadcastLayerUnlock(layerId: string): void {
    if (!layerId || !this.channel || !this.userId) {
      return;
    }
    this.channel.send({
      type: 'broadcast',
      event: 'layer_unlock',
      payload: {
        layerId,
        userId: this.userId,
        timestamp: Date.now(),
      },
    });
    void this.updatePresence({ activeLayerId: null });
  }

  broadcastReviewEvent(event: Omit<RealtimeReviewEvent, 'userId' | 'timestamp'>): void {
    if (!this.channel) {
      return;
    }
    this.channel.send({
      type: 'broadcast',
      event: 'review_event',
      payload: {
        ...event,
        userId: this.userId || 'guest-reviewer',
        timestamp: Date.now(),
      },
    });
  }

  async updatePresence(updates: Partial<PresenceState>): Promise<void> {
    if (!this.channel || !this.userId) {
      return;
    }

    const state = this.channel.presenceState();
    const myKey = Object.keys(state).find((key) => {
      const presences = state[key];
      return Array.isArray(presences) && presences.length > 0 && presences[0].userId === this.userId;
    });

    if (myKey) {
      const current = state[myKey][0];
      await this.channel.track({ ...current, ...updates, lastSeen: Date.now() });
    }
  }

  getOnlineUsers(): PresenceState[] {
    if (!this.channel) {
      return [];
    }
    const state = this.channel.presenceState();
    const users: PresenceState[] = [];
    for (const key in state) {
      const presences = state[key];
      if (Array.isArray(presences) && presences.length > 0) {
        users.push(presences[0]);
      }
    }
    return users;
  }
}

export const collaborationService = new CollaborationService();
