import type { RealtimeChannel } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase/client';
import type { Layer, LayerSoftLock, ReviewApprovalRecord } from '../types';
import { log } from '../utils/log';
import type { CanvasComment } from './commentService';
import type { SyncOp } from './collaborationSync';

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

export type LayerChangeType = 'update' | 'create' | 'delete' | 'reorder' | 'artboard_update' | 'batch';

const LAYER_CHANGE_TYPES = new Set<LayerChangeType>([
  'update',
  'create',
  'delete',
  'reorder',
  'artboard_update',
  'batch',
]);

export interface LayerChange {
  type: LayerChangeType;
  userId: string;
  /** Target layer, or '*' for batches / artboard-level ops. */
  layerId: string;
  /** Owning artboard. Required to avoid writing into the receiver's active artboard by mistake. */
  artboardId?: string;
  /** Monotonic per-sender-session sequence number (dedupe + ordering guard). */
  opSeq?: number;
  /** Random per-page-load id so a reloaded sender restarts opSeq safely. */
  sessionId?: string;
  /** Ops carried by a 'batch' change. */
  ops?: SyncOp[];
  data: Layer | Partial<Layer> | Record<string, unknown> | null;
  timestamp: number;
}

export interface StateSyncSnapshot {
  artboards: unknown[];
}

/** Stay comfortably under the Supabase Realtime per-message payload ceiling. */
const MAX_BROADCAST_PAYLOAD_CHARS = 180_000;
const SNAPSHOT_CHUNK_CHARS = 150_000;
const STATE_SYNC_FIRST_RESPONSE_TIMEOUT_MS = 1500;
const STATE_SYNC_TRANSFER_TIMEOUT_MS = 10_000;
const CURSOR_BROADCAST_INTERVAL_MS = 33;

function createSessionId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    // Fall through to Math.random
  }
  return `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function getColorForUser(userId: string): string {
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = userId.charCodeAt(i) + ((hash << 5) - hash);
  }
  return CURSOR_COLORS[Math.abs(hash) % CURSOR_COLORS.length];
}

class CollaborationService {
  private channel: RealtimeChannel | null = null;
  private pendingChannel: RealtimeChannel | null = null;
  private localChannel: BroadcastChannel | null = null;
  private localPeers = new Map<string, PresenceState>();
  private joinSeq = 0;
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

  // Op sequencing & dedupe
  private readonly sessionId = createSessionId();
  private opSeq = 0;
  private lastOpSeqBySender = new Map<string, number>();

  // Late-join state sync handshake
  private syncState: 'idle' | 'awaiting' | 'synced' = 'idle';
  private syncRequestId: string | null = null;
  private syncTimer: ReturnType<typeof setTimeout> | null = null;
  private snapshotTransfer: { responderKey: string; total: number; parts: string[]; received: number } | null = null;
  private pendingSnapshotResponses = new Map<string, ReturnType<typeof setTimeout>>();
  private getStateSnapshot: (() => StateSyncSnapshot | null) | null = null;
  private onStateSnapshot: ((snapshot: StateSyncSnapshot) => void) | null = null;
  private onSyncReady: (() => void) | null = null;

  private safeSend(event: string, payload: Record<string, unknown>): void {
    if (this.localChannel) {
      try {
        this.localChannel.postMessage({ event, payload, senderSessionId: this.sessionId });
      } catch (err) {
        log.warn('[Collaboration] Local BroadcastChannel postMessage failed', { event, err });
      }
      return;
    }
    const channel = this.channel;
    if (!channel) {
      return;
    }
    try {
      void Promise.resolve(channel.send({ type: 'broadcast', event, payload })).catch((err: unknown) => {
        log.warn('[Collaboration] Broadcast failed', { event, err });
      });
    } catch (err) {
      log.warn('[Collaboration] Broadcast threw', { event, err });
    }
  }

  private resetSyncHandshake(): void {
    if (this.syncTimer) {
      clearTimeout(this.syncTimer);
      this.syncTimer = null;
    }
    for (const timer of this.pendingSnapshotResponses.values()) {
      clearTimeout(timer);
    }
    this.pendingSnapshotResponses.clear();
    this.snapshotTransfer = null;
    this.syncRequestId = null;
    this.syncState = 'idle';
    this.lastOpSeqBySender.clear();
  }

  private markSynced(): void {
    if (this.syncTimer) {
      clearTimeout(this.syncTimer);
      this.syncTimer = null;
    }
    this.snapshotTransfer = null;
    this.syncRequestId = null;
    if (this.syncState !== 'synced') {
      this.syncState = 'synced';
      try {
        this.onSyncReady?.();
      } catch (err) {
        log.warn('[Collaboration] onSyncReady handler failed', { err });
      }
    }
  }

  /** Ask peers already in the room for the live in-memory document instead of trusting stale DB rows. */
  private startStateSyncHandshake(): void {
    this.syncState = 'awaiting';
    this.syncRequestId = createSessionId();
    this.snapshotTransfer = null;
    this.safeSend('request_state_sync', {
      userId: this.userId,
      sessionId: this.sessionId,
      requestId: this.syncRequestId,
      timestamp: Date.now(),
    });
    if (this.syncTimer) {
      clearTimeout(this.syncTimer);
    }
    // Nobody answered -> we are the first editor in the room; our state is authoritative.
    this.syncTimer = setTimeout(() => this.markSynced(), STATE_SYNC_FIRST_RESPONSE_TIMEOUT_MS);
  }

  private handleStateSyncRequest(payload: Record<string, unknown>): void {
    const requestId = typeof payload.requestId === 'string' ? payload.requestId : null;
    const targetSessionId = typeof payload.sessionId === 'string' ? payload.sessionId : null;
    if (!requestId || !targetSessionId || targetSessionId === this.sessionId) {
      return;
    }
    if (this.syncState !== 'synced' || !this.getStateSnapshot || this.pendingSnapshotResponses.has(requestId)) {
      return;
    }
    // Jitter so a single peer answers; others cancel when they observe the first answer.
    const delay = 40 + Math.floor(Math.random() * 260);
    const timer = setTimeout(() => {
      this.pendingSnapshotResponses.delete(requestId);
      this.sendStateSnapshot(requestId, targetSessionId);
    }, delay);
    this.pendingSnapshotResponses.set(requestId, timer);
  }

  private sendStateSnapshot(requestId: string, targetSessionId: string): void {
    if ((!this.channel && !this.localChannel) || !this.userId || !this.getStateSnapshot) {
      return;
    }
    let serialized: string;
    try {
      const snapshot = this.getStateSnapshot();
      if (!snapshot || !Array.isArray(snapshot.artboards)) {
        return;
      }
      serialized = JSON.stringify(snapshot);
    } catch (err) {
      log.warn('[Collaboration] Could not serialize state snapshot', { err });
      return;
    }
    const total = Math.max(1, Math.ceil(serialized.length / SNAPSHOT_CHUNK_CHARS));
    for (let part = 0; part < total; part++) {
      this.safeSend('state_sync_snapshot', {
        requestId,
        targetSessionId,
        responderId: this.userId,
        responderSessionId: this.sessionId,
        part,
        total,
        chunk: serialized.slice(part * SNAPSHOT_CHUNK_CHARS, (part + 1) * SNAPSHOT_CHUNK_CHARS),
      });
    }
  }

  private handleStateSyncSnapshot(payload: Record<string, unknown>): void {
    const requestId = typeof payload.requestId === 'string' ? payload.requestId : null;
    if (!requestId) {
      return;
    }
    // Another peer is already answering this request -> cancel our pending answer.
    const pending = this.pendingSnapshotResponses.get(requestId);
    if (pending) {
      clearTimeout(pending);
      this.pendingSnapshotResponses.delete(requestId);
    }

    if (
      payload.targetSessionId !== this.sessionId ||
      this.syncState !== 'awaiting' ||
      requestId !== this.syncRequestId ||
      typeof payload.chunk !== 'string' ||
      typeof payload.part !== 'number' ||
      typeof payload.total !== 'number' ||
      payload.total < 1 ||
      payload.part < 0 ||
      payload.part >= payload.total
    ) {
      return;
    }

    const responderKey = `${String(payload.responderId)}:${String(payload.responderSessionId)}`;
    if (!this.snapshotTransfer) {
      this.snapshotTransfer = {
        responderKey,
        total: payload.total,
        parts: new Array(payload.total).fill(''),
        received: 0,
      };
      // Allow time for multi-chunk transfers once a responder has committed.
      if (this.syncTimer) {
        clearTimeout(this.syncTimer);
      }
      this.syncTimer = setTimeout(() => {
        log.warn('[Collaboration] Late-join snapshot transfer timed out; keeping loaded state');
        this.markSynced();
      }, STATE_SYNC_TRANSFER_TIMEOUT_MS);
    }
    const transfer = this.snapshotTransfer;
    if (transfer.responderKey !== responderKey || transfer.total !== payload.total) {
      return;
    }
    if (transfer.parts[payload.part] === '') {
      transfer.parts[payload.part] = payload.chunk;
      transfer.received += 1;
    }
    if (transfer.received < transfer.total) {
      return;
    }

    try {
      const snapshot = JSON.parse(transfer.parts.join('')) as StateSyncSnapshot;
      if (snapshot && Array.isArray(snapshot.artboards)) {
        this.onStateSnapshot?.(snapshot);
        log.info('[Collaboration] Hydrated live session state from peer', { projectId: this.projectId });
      }
    } catch (err) {
      log.warn('[Collaboration] Invalid late-join snapshot payload', { err });
    }
    this.markSynced();
  }

  /** Drops duplicates / stale replays. Returns false when the change must be ignored. */
  private acceptSequencedChange(payload: Record<string, unknown>): boolean {
    if (typeof payload.sessionId !== 'string' || typeof payload.opSeq !== 'number') {
      return true; // Legacy clients without sequencing
    }
    const key = `${String(payload.userId)}:${payload.sessionId}`;
    const last = this.lastOpSeqBySender.get(key) ?? 0;
    if (payload.opSeq <= last) {
      return false;
    }
    this.lastOpSeqBySender.set(key, payload.opSeq);
    return true;
  }

  private async teardownChannels(): Promise<void> {
    if (this.localChannel) {
      try {
        if (this.userId) {
          this.localChannel.postMessage({
            event: 'presence_leave',
            payload: { userId: this.userId, sessionId: this.sessionId },
            senderSessionId: this.sessionId,
          });
        }
        this.localChannel.close();
      } catch {
        // Ignore BroadcastChannel close errors
      }
      this.localChannel = null;
    }
    this.localPeers.clear();

    const channelsToRemove = new Set<RealtimeChannel>();
    if (this.pendingChannel) {
      channelsToRemove.add(this.pendingChannel);
      this.pendingChannel = null;
    }
    if (this.channel) {
      channelsToRemove.add(this.channel);
      this.channel = null;
    }
    for (const ch of channelsToRemove) {
      try {
        await ch.untrack();
      } catch {
        // Ignore untrack failures during teardown
      }
      try {
        await supabase.removeChannel(ch);
      } catch {
        // Ignore removeChannel failures
      }
    }
    if (this.cursorThrottleTimer) {
      clearTimeout(this.cursorThrottleTimer);
      this.cursorThrottleTimer = null;
    }
    this.lastCursorBroadcast = null;
  }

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
      /** Live document provider used to answer late joiners. */
      getStateSnapshot?: () => StateSyncSnapshot | null;
      /** Receives the live document from a peer when we join an active room. */
      onStateSnapshot?: (snapshot: StateSyncSnapshot) => void;
      /** Fired once live sync is safe (snapshot applied or no peers answered). */
      onSyncReady?: () => void;
    }
  ): Promise<void> {
    if (!projectId || !user.id) {
      return;
    }

    const mySeq = ++this.joinSeq;

    // Tear down any existing or in-flight channel before opening a new subscription
    await this.teardownChannels();
    if (mySeq !== this.joinSeq) {
      return;
    }

    let accessToken: string | null = null;
    if (isSupabaseConfigured) {
      const { data: sessionData } = await supabase.auth.getSession();
      if (mySeq !== this.joinSeq) {
        return;
      }
      accessToken = sessionData?.session?.access_token ?? null;
    }

    const attachCallbacks = () => {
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
      this.getStateSnapshot = callbacks.getStateSnapshot || null;
      this.onStateSnapshot = callbacks.onStateSnapshot || null;
      this.onSyncReady = callbacks.onSyncReady || null;
      this.resetSyncHandshake();
    };

    // Local / guest multi-tab realtime fallback via same-origin BroadcastChannel (never opens Supabase channel without auth)
    if (!isSupabaseConfigured || !accessToken) {
      if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') {
        return;
      }
      attachCallbacks();
      const bc = new BroadcastChannel(`kreathief:collab:${projectId}`);
      this.localChannel = bc;
      const myPresence: PresenceState = {
        userId: user.id,
        userName: this.userName,
        userAvatar: user.avatar,
        cursor: null,
        color: this.userColor,
        activeLayerId: null,
        isTyping: false,
        lastSeen: Date.now(),
      };
      this.localPeers.set(this.sessionId, myPresence);
      const emitLocalPresence = () => {
        this.onPresenceChange?.(Array.from(this.localPeers.values()));
      };
      bc.onmessage = (ev: MessageEvent) => {
        const msg = ev.data as { event?: string; payload?: unknown; senderSessionId?: string } | null;
        if (!msg || typeof msg.event !== 'string' || msg.senderSessionId === this.sessionId) {
          return;
        }
        const payload = msg.payload;
        if (msg.event === 'presence_announce' && isRecord(payload) && typeof payload.userId === 'string') {
          const peerSession = typeof msg.senderSessionId === 'string' ? msg.senderSessionId : payload.userId;
          const isNew = !this.localPeers.has(peerSession);
          const peerState = payload as unknown as PresenceState;
          this.localPeers.set(peerSession, peerState);
          emitLocalPresence();
          if (isNew) {
            this.onUserJoined?.(peerState);
            this.safeSend('presence_reply', myPresence as unknown as Record<string, unknown>);
          }
          return;
        }
        if (msg.event === 'presence_reply' && isRecord(payload) && typeof payload.userId === 'string') {
          const peerSession = typeof msg.senderSessionId === 'string' ? msg.senderSessionId : payload.userId;
          this.localPeers.set(peerSession, payload as unknown as PresenceState);
          emitLocalPresence();
          return;
        }
        if (msg.event === 'presence_leave' && isRecord(payload) && typeof payload.userId === 'string') {
          const peerSession = typeof msg.senderSessionId === 'string' ? msg.senderSessionId : payload.userId;
          this.localPeers.delete(peerSession);
          emitLocalPresence();
          this.onUserLeft?.(payload.userId);
          return;
        }
        if (
          msg.event === 'cursor_move' &&
          isRecord(payload) &&
          typeof payload.userId === 'string' &&
          isRecord(payload.cursor) &&
          typeof payload.cursor.x === 'number' &&
          Number.isFinite(payload.cursor.x) &&
          typeof payload.cursor.y === 'number' &&
          Number.isFinite(payload.cursor.y)
        ) {
          this.onCursorMove?.(payload.userId, { x: payload.cursor.x, y: payload.cursor.y });
          return;
        }
        if (
          msg.event === 'layer_change' &&
          isRecord(payload) &&
          typeof payload.userId === 'string' &&
          typeof payload.layerId === 'string' &&
          LAYER_CHANGE_TYPES.has(payload.type as LayerChangeType) &&
          (payload.type !== 'batch' || Array.isArray(payload.ops)) &&
          this.acceptSequencedChange(payload)
        ) {
          this.onLayerChange?.(payload as unknown as LayerChange);
          return;
        }
        if (msg.event === 'request_state_sync' && isRecord(payload) && payload.userId !== undefined) {
          this.handleStateSyncRequest(payload);
          return;
        }
        if (msg.event === 'state_sync_snapshot' && isRecord(payload)) {
          this.handleStateSyncSnapshot(payload);
          return;
        }
        if (msg.event === 'selection_change' && isRecord(payload) && typeof payload.userId === 'string') {
          const sel = isRecord(payload.selection)
            ? (payload.selection as { x: number; y: number; width: number; height: number; layerId: string | null })
            : null;
          this.onSelectionChange?.(payload.userId, sel);
          return;
        }
        if (
          msg.event === 'layer_lock' &&
          isRecord(payload) &&
          typeof payload.layerId === 'string' &&
          typeof payload.userId === 'string'
        ) {
          this.onLayerLock?.(payload as unknown as LayerSoftLock);
          return;
        }
        if (
          msg.event === 'layer_unlock' &&
          isRecord(payload) &&
          typeof payload.layerId === 'string' &&
          typeof payload.userId === 'string'
        ) {
          this.onLayerUnlock?.({ layerId: payload.layerId, userId: payload.userId });
          return;
        }
        if (
          msg.event === 'review_event' &&
          isRecord(payload) &&
          (payload.kind === 'comment' || payload.kind === 'approval')
        ) {
          this.onReviewEvent?.(payload as unknown as RealtimeReviewEvent);
        }
      };
      emitLocalPresence();
      this.safeSend('presence_announce', myPresence as unknown as Record<string, unknown>);
      this.startStateSyncHandshake();
      if (this.syncTimer) {
        clearTimeout(this.syncTimer);
        this.syncTimer = setTimeout(() => this.markSynced(), 350);
      }
      log.info('[Collaboration] Joined local multi-tab BroadcastChannel', { projectId });
      return;
    }

    const realtimeClient = supabase.realtime as { setAuth?: (token: string) => Promise<void> | void } | undefined;
    if (realtimeClient && typeof realtimeClient.setAuth === 'function') {
      await realtimeClient.setAuth(accessToken);
    }
    if (mySeq !== this.joinSeq) {
      return;
    }

    attachCallbacks();

    const channelName = `project:${projectId}`;
    const channel = supabase.channel(channelName, {
      config: {
        private: true,
        broadcast: { self: false },
        presence: {
          key: user.id,
        },
      },
    });
    this.pendingChannel = channel;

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
      .on('presence', { event: 'join' }, ({ newPresences }: { newPresences?: unknown[] }) => {
        for (const p of newPresences || []) {
          const presence = p as Partial<PresenceState>;
          if (presence.userId && presence.userId !== user.id) {
            this.onUserJoined?.(presence as PresenceState);
          }
        }
      })
      .on('presence', { event: 'leave' }, ({ leftPresences }: { leftPresences?: unknown[] }) => {
        for (const p of leftPresences || []) {
          const presence = p as Partial<PresenceState>;
          if (presence.userId) {
            this.onUserLeft?.(presence.userId);
          }
        }
      });

    // Listen for validated cursor broadcasts
    channel.on('broadcast', { event: 'cursor_move' }, ({ payload }: { payload?: unknown }) => {
      if (
        isRecord(payload) &&
        typeof payload.userId === 'string' &&
        payload.userId !== user.id &&
        isRecord(payload.cursor) &&
        typeof payload.cursor.x === 'number' &&
        Number.isFinite(payload.cursor.x) &&
        typeof payload.cursor.y === 'number' &&
        Number.isFinite(payload.cursor.y)
      ) {
        this.onCursorMove?.(payload.userId, { x: payload.cursor.x, y: payload.cursor.y });
      }
    });

    // Listen for validated layer change broadcasts
    channel.on('broadcast', { event: 'layer_change' }, ({ payload }: { payload?: unknown }) => {
      if (
        isRecord(payload) &&
        typeof payload.userId === 'string' &&
        payload.userId !== user.id &&
        typeof payload.layerId === 'string' &&
        LAYER_CHANGE_TYPES.has(payload.type as LayerChangeType) &&
        (payload.type !== 'batch' || Array.isArray(payload.ops)) &&
        this.acceptSequencedChange(payload)
      ) {
        this.onLayerChange?.(payload as unknown as LayerChange);
      }
    });

    // Late-join live state handshake
    channel.on('broadcast', { event: 'request_state_sync' }, ({ payload }: { payload?: unknown }) => {
      if (isRecord(payload) && payload.userId !== undefined) {
        this.handleStateSyncRequest(payload);
      }
    });

    channel.on('broadcast', { event: 'state_sync_snapshot' }, ({ payload }: { payload?: unknown }) => {
      if (isRecord(payload)) {
        this.handleStateSyncSnapshot(payload);
      }
    });

    // Listen for validated selection broadcasts
    channel.on('broadcast', { event: 'selection_change' }, ({ payload }: { payload?: unknown }) => {
      if (isRecord(payload) && typeof payload.userId === 'string' && payload.userId !== user.id) {
        const sel = isRecord(payload.selection)
          ? (payload.selection as { x: number; y: number; width: number; height: number; layerId: string | null })
          : null;
        this.onSelectionChange?.(payload.userId, sel);
      }
    });

    // Listen for layer soft-lock / unlock broadcasts
    channel.on('broadcast', { event: 'layer_lock' }, ({ payload }: { payload?: unknown }) => {
      if (
        isRecord(payload) &&
        typeof payload.layerId === 'string' &&
        typeof payload.userId === 'string' &&
        payload.userId !== user.id
      ) {
        this.onLayerLock?.(payload as unknown as LayerSoftLock);
      }
    });

    channel.on('broadcast', { event: 'layer_unlock' }, ({ payload }: { payload?: unknown }) => {
      if (
        isRecord(payload) &&
        typeof payload.layerId === 'string' &&
        typeof payload.userId === 'string' &&
        payload.userId !== user.id
      ) {
        this.onLayerUnlock?.({ layerId: payload.layerId, userId: payload.userId });
      }
    });

    // Listen for live review comment / sign-off alerts
    channel.on('broadcast', { event: 'review_event' }, ({ payload }: { payload?: unknown }) => {
      if (
        isRecord(payload) &&
        payload.userId !== user.id &&
        (payload.kind === 'comment' || payload.kind === 'approval')
      ) {
        this.onReviewEvent?.(payload as unknown as RealtimeReviewEvent);
      }
    });

    return new Promise((resolve) => {
      let settled = false;
      let channelRemoved = false;
      const finish = () => {
        if (!settled) {
          settled = true;
          resolve();
        }
      };
      const safeRemoveChannel = () => {
        if (!channelRemoved) {
          channelRemoved = true;
          void supabase.removeChannel(channel);
        }
      };

      const timeout = setTimeout(() => {
        log.warn('[Collaboration] Subscribe timed out after 10s', { projectId });
        if (this.pendingChannel === channel) {
          this.pendingChannel = null;
        }
        if (this.channel === channel) {
          this.channel = null;
        }
        safeRemoveChannel();
        finish();
      }, 10000);

      channel.subscribe(async (status: string) => {
        if (channelRemoved) {
          finish();
          return;
        }

        if (mySeq !== this.joinSeq) {
          clearTimeout(timeout);
          if (this.pendingChannel === channel) {
            this.pendingChannel = null;
          }
          safeRemoveChannel();
          finish();
          return;
        }

        if (status === 'SUBSCRIBED') {
          clearTimeout(timeout);
          if (this.pendingChannel === channel) {
            this.pendingChannel = null;
          }
          this.channel = channel;
          try {
            await channel.track({
              userId: user.id,
              userName: user.name,
              userAvatar: user.avatar,
              cursor: null,
              color: this.userColor,
              activeLayerId: null,
              isTyping: false,
              lastSeen: Date.now(),
            });
          } catch (err) {
            log.warn('[Collaboration] Presence track failed after subscribe', { err, projectId });
          }
          log.info('[Collaboration] Joined private project channel', { projectId });
          this.startStateSyncHandshake();
          finish();
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          clearTimeout(timeout);
          log.error('[Collaboration] Failed to join channel', { status, projectId });
          if (this.pendingChannel === channel) {
            this.pendingChannel = null;
          }
          if (this.channel === channel) {
            this.channel = null;
          }
          safeRemoveChannel();
          finish();
        }
      });
    });
  }

  async leaveProject(): Promise<void> {
    this.joinSeq += 1;
    this.resetSyncHandshake();
    await this.teardownChannels();
    this.projectId = null;
    this.userId = null;
    this.getStateSnapshot = null;
    this.onStateSnapshot = null;
    this.onSyncReady = null;
    this.onPresenceChange = null;
    this.onCursorMove = null;
    this.onLayerChange = null;
    this.onSelectionChange = null;
    this.onLayerLock = null;
    this.onLayerUnlock = null;
    this.onReviewEvent = null;
    this.onUserJoined = null;
    this.onUserLeft = null;
  }

  // Throttled cursor broadcast (~30 per second); receivers interpolate between samples
  broadcastCursor(cursor: { x: number; y: number }): void {
    if ((!this.channel && !this.localChannel) || !this.userId) {
      return;
    }

    this.lastCursorBroadcast = cursor;

    if (this.cursorThrottleTimer) {
      return;
    }

    this.cursorThrottleTimer = setTimeout(() => {
      this.cursorThrottleTimer = null;
      if (this.lastCursorBroadcast && (this.channel || this.localChannel) && this.userId) {
        this.safeSend('cursor_move', { userId: this.userId, cursor: this.lastCursorBroadcast });
      }
    }, CURSOR_BROADCAST_INTERVAL_MS);
  }

  /** True when local edits may be broadcast: joined, late-join sync resolved, same project. */
  isLiveSyncReady(projectId?: string | null): boolean {
    return Boolean(
      (this.channel || this.localChannel) &&
      this.userId &&
      this.syncState === 'synced' &&
      (!projectId || projectId === this.projectId)
    );
  }

  broadcastLayerChange(change: Omit<LayerChange, 'userId' | 'timestamp' | 'opSeq' | 'sessionId'>): void {
    if ((!this.channel && !this.localChannel) || !this.userId) {
      return;
    }

    this.safeSend('layer_change', {
      ...change,
      userId: this.userId,
      sessionId: this.sessionId,
      opSeq: ++this.opSeq,
      timestamp: Date.now(),
    });
  }

  /** Broadcast store-derived ops as size-bounded 'batch' changes. */
  broadcastSyncOps(ops: SyncOp[]): void {
    if ((!this.channel && !this.localChannel) || !this.userId || ops.length === 0) {
      return;
    }
    let batch: SyncOp[] = [];
    let batchChars = 0;
    const flushBatch = () => {
      if (batch.length === 0) {
        return;
      }
      const artboardIds = new Set(batch.map((op) => op.artboardId));
      this.broadcastLayerChange({
        type: 'batch',
        layerId: '*',
        artboardId: artboardIds.size === 1 ? batch[0]!.artboardId : '*',
        ops: batch,
        data: null,
      });
      batch = [];
      batchChars = 0;
    };
    for (const op of ops) {
      let opChars = 0;
      try {
        opChars = JSON.stringify(op).length;
      } catch {
        continue;
      }
      if (opChars > MAX_BROADCAST_PAYLOAD_CHARS) {
        log.warn('[Collaboration] Single sync op exceeds realtime payload budget', {
          type: op.type,
          layerId: op.layerId,
          chars: opChars,
        });
      }
      if (batch.length > 0 && batchChars + opChars > MAX_BROADCAST_PAYLOAD_CHARS) {
        flushBatch();
      }
      batch.push(op);
      batchChars += opChars;
    }
    flushBatch();
  }

  broadcastSelection(
    selection: { x: number; y: number; width: number; height: number; layerId: string | null } | null
  ): void {
    if ((!this.channel && !this.localChannel) || !this.userId) {
      return;
    }

    this.safeSend('selection_change', {
      userId: this.userId,
      selection,
      timestamp: Date.now(),
    });
  }

  broadcastLayerLock(
    layerId: string,
    action: 'dragging' | 'editing' | 'resizing',
    ttlMs = 15000
  ): LayerSoftLock | null {
    if (!layerId || (!this.channel && !this.localChannel) || !this.userId) {
      return null;
    }
    const now = Date.now();
    const lock: LayerSoftLock = {
      layerId,
      userId: this.userId,
      userName: this.userName,
      color: this.userColor,
      action,
      acquiredAt: now,
      expiresAt: now + Math.max(2000, ttlMs),
    };

    this.safeSend('layer_lock', lock as unknown as Record<string, unknown>);
    void this.updatePresence({ activeLayerId: layerId });
    return lock;
  }

  broadcastLayerUnlock(layerId: string): void {
    if (!layerId || (!this.channel && !this.localChannel) || !this.userId) {
      return;
    }
    this.safeSend('layer_unlock', {
      layerId,
      userId: this.userId,
      timestamp: Date.now(),
    });
    void this.updatePresence({ activeLayerId: null });
  }

  broadcastReviewEvent(event: Omit<RealtimeReviewEvent, 'userId' | 'timestamp'>): void {
    if (!this.channel && !this.localChannel) {
      return;
    }
    this.safeSend('review_event', {
      ...event,
      userId: this.userId || 'guest-reviewer',
      timestamp: Date.now(),
    });
  }

  async updatePresence(updates: Partial<PresenceState>): Promise<void> {
    if (this.localChannel && this.userId) {
      const current = this.localPeers.get(this.sessionId);
      if (current) {
        const next = { ...current, ...updates, lastSeen: Date.now() };
        this.localPeers.set(this.sessionId, next);
        this.safeSend('presence_announce', next as unknown as Record<string, unknown>);
        this.onPresenceChange?.(Array.from(this.localPeers.values()));
      }
      return;
    }
    if (!this.channel || !this.userId) {
      return;
    }

    const state = this.channel.presenceState();
    const myKey = Object.keys(state).find((key) => {
      const presences = state[key] as unknown as PresenceState[];
      return Array.isArray(presences) && presences.length > 0 && presences[0].userId === this.userId;
    });

    if (myKey) {
      const current = (state[myKey] as unknown as PresenceState[])[0];
      await this.channel.track({ ...current, ...updates, lastSeen: Date.now() });
    }
  }

  getOnlineUsers(): PresenceState[] {
    if (this.localChannel) {
      return Array.from(this.localPeers.values());
    }
    if (!this.channel) {
      return [];
    }
    const state = this.channel.presenceState();
    const users: PresenceState[] = [];
    for (const key in state) {
      const presences = state[key] as unknown as PresenceState[];
      if (Array.isArray(presences) && presences.length > 0) {
        users.push(presences[0]);
      }
    }
    return users;
  }
}

export const collaborationService = new CollaborationService();
