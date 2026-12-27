import { ProjectInsert, ProjectVersionInsert, ProjectSnapshotInsert, CommentInsert } from '../lib/supabase/types';
import {
  toDbJson,
  toDbProjectState,
  fromDbProjectState,
  toDbCanvasSize,
  toDbCanvasFilters,
} from '../lib/supabase/adapters';
/**
 * Hybrid Storage Service
 * Uses Supabase for cloud storage with IndexedDB as offline fallback
 */

import { logger } from './logger';
import { log } from '../utils/log';
import { mergeDefaultBrandKits } from '../config/defaultBrandKits';
import type { Project, HistoryState, Artboard } from '../types';
import { db as supabase } from '../lib/supabase/client';
import { authService } from './authService';
import { storage as storageConfig } from '../config';
import { mergeArtboardsThreeWay } from './collaborationSync';

const DB_NAME = storageConfig.indexedDB.name;
const DB_VERSION = storageConfig.indexedDB.version;

interface ProjectVersion {
  id: string;
  projectId: string;
  state: HistoryState;
  timestamp: number;
  thumbnail?: string;
}

interface ShareMapping {
  id: string;
  projectId: string;
  createdAt: number;
}

interface DesignComment {
  id: string;
  projectId: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  text: string;
  timestamp: number;
  position?: any;
  layerId?: string;
  parentId?: string;
  resolved?: boolean;
}

interface DesignSnapshot {
  id: string;
  projectId: string;
  name: string;
  timestamp: number;
  state: HistoryState;
  thumbnail?: string;
}

interface PendingSyncOperation {
  id: string;
  projectId: string;
  operation: 'create' | 'update' | 'delete';
  timestamp: number;
  retryCount: number;
  conflicted?: boolean;
}

const LEGACY_LOCALSTORAGE_MIGRATION_FLAG = 'kreathief_projects_migrated_v1';

export type ConnectionStatus = 'connected' | 'offline' | 'error';

export interface SyncConflictRecord {
  projectId: string;
  projectName: string;
  cloudName?: string;
  localUpdatedAt: number;
  cloudUpdatedAt: number;
  cloudProject?: Project;
}

type StatusChangeCallback = (status: ConnectionStatus) => void;
type ToastCallback = (message: string, type: 'success' | 'error' | 'warning' | 'info') => void;
type SyncConflictResolvedListener = (project: Project) => void;

export interface ProjectMergeEvent {
  projectId: string;
  /** Artboards this client attempted to save. */
  sentArtboards: Artboard[];
  /** Artboards actually persisted after merging a concurrent writer's changes. */
  mergedArtboards: Artboard[];
}
type ProjectMergeListener = (event: ProjectMergeEvent) => void;

interface CloudRevision {
  /** Exact `updated_at` text last observed for the row (optimistic concurrency token). */
  updatedAt: string;
  /** Artboards as persisted at that revision (common ancestor for three-way merges). */
  artboards: Artboard[];
}

const MAX_CONCURRENT_SAVE_ATTEMPTS = 3;

class StorageService {
  private db: IDBDatabase | null = null;
  private initPromise: Promise<void> | null = null;
  private isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
  private pendingChanges = new Map<string, PendingSyncOperation>();
  private isSyncing = false;
  private connectionStatus: ConnectionStatus =
    typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'connected';
  private lastSyncTime: number | null = null;
  private statusListeners: Set<StatusChangeCallback> = new Set();
  private toastCallback: ToastCallback | null = null;
  private syncConflict: SyncConflictRecord | null = null;
  private forceOverwriteIds = new Set<string>();
  private cloudRevisions = new Map<string, CloudRevision>();
  private mergeListeners = new Set<ProjectMergeListener>();
  private conflictResolvedListeners = new Set<SyncConflictResolvedListener>();
  private preservedConflictNames = new Map<string, string>();

  // In-memory cache for Supabase queries (reduces redundant network calls)
  private _projectsCache: { data: Project[]; timestamp: number } | null = null;
  private static CACHE_TTL_MS = 60_000; // 60 seconds

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        this.isOnline = true;
        this.setConnectionStatus('connected');
        logger.info('Storage service: online');
        this.syncOfflineChanges();
      });
      window.addEventListener('offline', () => {
        this.isOnline = false;
        this.setConnectionStatus('offline');
        logger.info('Storage service: offline');
      });
    }

    // Load pending changes on initialization
    this.loadPendingChanges();

    // Monitor IndexedDB quota
    this.checkStorageQuota();
  }

  private setConnectionStatus(status: ConnectionStatus): void {
    if (this.connectionStatus !== status) {
      this.connectionStatus = status;
      this.statusListeners.forEach((cb) => cb(status));
    }
  }

  onStatusChange(callback: StatusChangeCallback): () => void {
    this.statusListeners.add(callback);
    return () => this.statusListeners.delete(callback);
  }

  getConnectionStatus(): ConnectionStatus {
    return this.connectionStatus;
  }

  getLastSyncTime(): number | null {
    return this.lastSyncTime;
  }

  getPendingChangesCount(): number {
    return this.pendingChanges.size;
  }

  setToastCallback(callback: ToastCallback): void {
    this.toastCallback = callback;
  }

  /** Subscribe to concurrent-save merges so the open document can absorb the other writer's edits. */
  onProjectMerged(listener: ProjectMergeListener): () => void {
    this.mergeListeners.add(listener);
    return () => this.mergeListeners.delete(listener);
  }

  /** Subscribe to sync conflict resolution when user accepts cloud or auto-adopts newer cloud state. */
  onSyncConflictResolved(listener: SyncConflictResolvedListener): () => void {
    this.conflictResolvedListeners.add(listener);
    return () => this.conflictResolvedListeners.delete(listener);
  }

  /** Clear stale project cache when auth identity changes so cloud queries run fresh. */
  invalidateProjectsCache(): void {
    this._projectsCache = null;
  }

  /** Clear transient conflict/cache state on sign-out before switching accounts. */
  resetSessionStateForAuthChange(): void {
    this._projectsCache = null;
    this.preservedConflictNames.clear();
    if (this.syncConflict) {
      this.syncConflict = null;
      this.statusListeners.forEach((cb) => cb(this.connectionStatus));
    }
  }

  private rememberCloudRevision(projectId: string, updatedAt: unknown, artboards: Artboard[], force = false): void {
    if (!projectId || typeof updatedAt !== 'string' || !updatedAt) {
      return;
    }
    const existing = this.cloudRevisions.get(projectId);
    if (!force && existing) {
      const existingMs = Date.parse(existing.updatedAt);
      const incomingMs = Date.parse(updatedAt);
      if (Number.isFinite(existingMs) && Number.isFinite(incomingMs) && existingMs > incomingMs) {
        return;
      }
    }
    // Normalize exactly like cloud reads so base/remote comparisons never see phantom diffs.
    if (this.cloudRevisions.has(projectId)) {
      this.cloudRevisions.delete(projectId);
    } else if (this.cloudRevisions.size >= 50) {
      const oldestKey = this.cloudRevisions.keys().next().value;
      if (oldestKey) {
        this.cloudRevisions.delete(oldestKey);
      }
    }
    this.cloudRevisions.set(projectId, { updatedAt, artboards: this.sanitizeArtboards(artboards || []) });
  }

  /** Strictly increasing revision timestamp so the next conditional write has a fresh token. */
  private nextRevisionTimestamp(previous: string | null, localUpdatedAt: number): string {
    let ms = Math.max(Date.now(), Number.isFinite(localUpdatedAt) ? localUpdatedAt : 0);
    const previousMs = previous ? Date.parse(previous) : NaN;
    if (Number.isFinite(previousMs) && previousMs >= ms) {
      ms = previousMs + 1;
    }
    return new Date(ms).toISOString();
  }

  private buildProjectRowFields(project: Project, updatedAt: string) {
    return {
      name: project.name,
      state: toDbProjectState(project.state),
      canvas_size: toDbCanvasSize(project.state.canvasSize),
      background_color: project.state.canvasBackgroundColor || null,
      canvas_filters: toDbCanvasFilters(project.state.canvasFilters),
      updated_at: updatedAt,
      ...(typeof project.isPublic === 'boolean' ? { is_public: project.isPublic } : {}),
    };
  }

  private async fetchCloudRevision(projectId: string): Promise<{ row: CloudRevision | null; error: string | null }> {
    const { data, error } = await (supabase.from('projects') as any)
      .select('updated_at, state')
      .eq('id', projectId)
      .maybeSingle();
    if (error) {
      return { row: null, error: error.message || 'Failed to read cloud revision' };
    }
    if (!data?.updated_at) {
      return { row: null, error: null };
    }
    return {
      row: { updatedAt: data.updated_at, artboards: this.sanitizeArtboards(data.state?.artboards || []) },
      error: null,
    };
  }

  /**
   * Optimistic-concurrency cloud write. The row is only updated if its `updated_at` still equals the
   * revision we last observed; otherwise the concurrent writer's artboards are merged per layer and
   * per property (three-way against the last common revision) and the write is retried. Never
   * blindly overwrites another collaborator's work.
   */
  private async writeProjectWithConcurrencyControl(
    project: Project,
    userId: string
  ): Promise<{ error: string | null }> {
    const table = supabase.from('projects') as any;
    if (typeof table?.update !== 'function' || typeof table?.select !== 'function') {
      // Minimal clients (and isolated test doubles) without conditional update support
      const legacyPayload: ProjectInsert = {
        id: project.id,
        user_id: userId,
        ...this.buildProjectRowFields(project, new Date(project.updatedAt).toISOString()),
      };
      const { error } = await supabase.from('projects').upsert(legacyPayload, { onConflict: 'id' });
      return { error: error ? error.message : null };
    }

    const localArtboards: Artboard[] = project.state.artboards || [];
    let candidate = localArtboards;
    let known: CloudRevision | null = this.cloudRevisions.get(project.id) || null;
    let written = false;

    for (let attempt = 0; attempt < MAX_CONCURRENT_SAVE_ATTEMPTS && !written; attempt++) {
      if (!known) {
        const discovered = await this.fetchCloudRevision(project.id);
        if (discovered.error) {
          return { error: discovered.error };
        }
        if (!discovered.row) {
          // Row does not exist yet: creating it cannot overwrite anyone.
          const createdAt = this.nextRevisionTimestamp(null, project.updatedAt);
          const insertPayload: ProjectInsert = {
            id: project.id,
            user_id: userId,
            ...this.buildProjectRowFields({ ...project, state: { ...project.state, artboards: candidate } }, createdAt),
          };
          const { error } = await supabase.from('projects').upsert(insertPayload, { onConflict: 'id' });
          if (error) {
            return { error: error.message };
          }
          this.rememberCloudRevision(project.id, createdAt, candidate, true);
          written = true;
          break;
        }
        // Row exists but this session never observed a revision: local-wins union (drops nothing).
        candidate = mergeArtboardsThreeWay(null, candidate, discovered.row.artboards);
        known = discovered.row;
      }

      const nextUpdatedAt = this.nextRevisionTimestamp(known.updatedAt, project.updatedAt);
      const { data, error } = await (supabase.from('projects') as any)
        .update(
          this.buildProjectRowFields({ ...project, state: { ...project.state, artboards: candidate } }, nextUpdatedAt)
        )
        .eq('id', project.id)
        .eq('updated_at', known.updatedAt)
        .select('updated_at');
      if (error) {
        return { error: error.message };
      }
      if (Array.isArray(data) && data.length > 0) {
        this.rememberCloudRevision(project.id, data[0]?.updated_at || nextUpdatedAt, candidate, true);
        written = true;
        break;
      }

      // Precondition failed: another writer committed first. Merge against the last common revision.
      const latest = await this.fetchCloudRevision(project.id);
      if (latest.error) {
        return { error: latest.error };
      }
      if (!latest.row) {
        known = null;
        continue;
      }
      candidate = mergeArtboardsThreeWay(known.artboards, candidate, latest.row.artboards);
      known = latest.row;
      log.info('[Storage] Concurrent cloud edit detected; merged per layer before retrying', {
        id: project.id,
        attempt: attempt + 1,
      });
    }

    if (!written) {
      return { error: 'Cloud copy kept changing during save; will retry' };
    }
    if (candidate !== localArtboards) {
      const event: ProjectMergeEvent = {
        projectId: project.id,
        sentArtboards: localArtboards,
        mergedArtboards: candidate,
      };
      for (const listener of this.mergeListeners) {
        try {
          listener(event);
        } catch (err) {
          log.warn('[Storage] Project merge listener failed', { err });
        }
      }
    }
    return { error: null };
  }

  private showToast(message: string, type: 'success' | 'error' | 'warning' | 'info'): void {
    this.toastCallback?.(message, type);
  }

  private async checkStorageQuota(): Promise<void> {
    try {
      if ('storage' in navigator && 'estimate' in navigator.storage) {
        const estimate = await navigator.storage.estimate();
        const usedMB = (estimate.usage || 0) / (1024 * 1024);
        const quotaMB = (estimate.quota || 0) / (1024 * 1024);
        const percentUsed = quotaMB > 0 ? (usedMB / quotaMB) * 100 : 0;

        if (percentUsed > 80) {
          logger.warn(
            `IndexedDB storage at ${percentUsed.toFixed(1)}% (${usedMB.toFixed(1)}MB / ${quotaMB.toFixed(1)}MB)`
          );
        }
      }
    } catch (err) {
      // Quota API not available - that's fine
    }
  }

  private async getUserId(): Promise<string | null> {
    const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const isTest = import.meta.env.MODE === 'test' || Boolean((import.meta as any).vitest);
    if (!isTest && typeof navigator !== 'undefined' && navigator.onLine === false) {
      return null;
    }
    try {
      const user = await authService.getSession();
      if (user?.id) {
        if (
          user.id.startsWith('guest_') ||
          user.id === 'local_guest_user' ||
          (!isTest && (user.id.startsWith('qa') || import.meta.env.VITE_QA_BYPASS === 'true'))
        ) {
          return null;
        }
        if (!isTest && !UUID_RE.test(user.id)) {
          return null;
        }
        return user.id;
      }

      return null;
    } catch {
      return null;
    }
  }

  private async getUserPlan(): Promise<string> {
    try {
      const user = await authService.getSession();
      if (user?.plan) {
        return String(user.plan).toLowerCase();
      }
      return 'free';
    } catch {
      return 'free';
    }
  }

  /**
   * Load pending changes from IndexedDB on startup
   */
  private async loadPendingChanges(): Promise<void> {
    try {
      const store = await this.getStore('sync_queue', 'readonly');
      const allOperations = await this.getAllFromStore(store);

      this.pendingChanges.clear();
      for (const op of allOperations) {
        this.pendingChanges.set(op.projectId, op);
      }

      log.debug?.('[Storage] Loaded pending changes', { count: this.pendingChanges.size });

      // Auto-sync if online and has pending changes
      if (this.isOnline && this.pendingChanges.size > 0) {
        setTimeout(() => this.syncOfflineChanges(), 1000);
      }
    } catch (err) {
      log.debug?.('[Storage] No pending changes to load', { error: err instanceof Error ? err.message : String(err) });
    }
  }

  /**
   * Sync offline changes to Supabase when back online
   */
  private async syncOfflineChanges(): Promise<void> {
    if (!this.isOnline || this.isSyncing || this.pendingChanges.size === 0) {
      return;
    }

    const operationsToSync = Array.from(this.pendingChanges.values()).filter(
      (op) => !op.conflicted || this.forceOverwriteIds.has(op.projectId)
    );
    if (operationsToSync.length === 0) {
      return;
    }

    // Check auth once BEFORE mutating the queue. If getUserId() is transiently null
    // during startup session hydration, preserve all pending offline edits intact.
    const userId = await this.getUserId();
    if (!userId) {
      log.warn('[Storage] No authenticated user ID yet; preserving pending offline edits', {
        pendingCount: this.pendingChanges.size,
      });
      return;
    }

    this.isSyncing = true;

    log.info('[Storage] Starting sync', {
      count: operationsToSync.length,
      isOnline: this.isOnline,
    });

    let successCount = 0;
    let failCount = 0;

    for (const op of operationsToSync) {
      try {
        switch (op.operation) {
          case 'delete':
            await this.syncDeleteToSupabase(op.projectId, userId);
            break;
          case 'create':
          case 'update':
            await this.syncUpdateToSupabase(op.projectId, userId);
            break;
        }

        this.pendingChanges.delete(op.projectId);
        successCount++;
        log.debug('[Storage] Synced operation', {
          projectId: op.projectId,
          operation: op.operation,
        });
      } catch (err) {
        failCount++;
        const isConflictError = err instanceof Error && err.message.startsWith('Sync conflict detected');

        if (isConflictError) {
          // NEVER drop conflicted offline edits after retries -- pause this op for explicit user resolution.
          op.conflicted = true;
          this.pendingChanges.set(op.projectId, op);
          log.warn('[Storage] Sync paused pending user conflict resolution', {
            projectId: op.projectId,
            operation: op.operation,
          });
          this.showToast(
            'Cloud conflict detected -- choose whether to keep local edits or use cloud version',
            'warning'
          );
          continue;
        }

        const baseDelay = 2000;
        const retryDelay = baseDelay * Math.pow(2, op.retryCount);

        log.error('[Storage] Sync failed, retrying later', err, {
          projectId: op.projectId,
          retryCount: op.retryCount,
          nextRetryIn: `${retryDelay}ms`,
        });

        if (op.retryCount < 5) {
          op.retryCount++;
          this.pendingChanges.set(op.projectId, op);
          setTimeout(() => {
            if (this.isOnline && !this.isSyncing) {
              this.syncOfflineChanges();
            }
          }, retryDelay);
        } else {
          // Give up automatic retries on persistent non-conflict errors; local IndexedDB copy remains intact
          this.pendingChanges.delete(op.projectId);
          log.error('[Storage] Dropping sync operation after max retries', err, {
            projectId: op.projectId,
            operation: op.operation,
          });
          this.showToast('Cloud sync failed repeatedly -- your project is saved locally only', 'warning');
        }
      }
    }

    // Persist updated queue and always release sync lock
    try {
      await this.persistPendingChanges();
    } finally {
      this.isSyncing = false;
    }
    log.info('[Storage] Sync complete', {
      total: operationsToSync.length,
      success: successCount,
      failed: failCount,
      remaining: this.pendingChanges.size,
    });

    // Schedule retry only for remaining non-conflicted operations
    const hasRetryableOps = Array.from(this.pendingChanges.values()).some((op) => !op.conflicted);
    if (hasRetryableOps && this.isOnline) {
      const retryDelay = 5000;
      setTimeout(() => {
        this.syncOfflineChanges();
      }, retryDelay);
    }
  }

  /**
   * Return any active IndexedDB/cloud sync conflict awaiting user resolution.
   */
  getSyncConflict(): SyncConflictRecord | null {
    return this.syncConflict;
  }

  /**
   * Resolve an active sync conflict by keeping local IndexedDB state or accepting cloud state.
   */
  private countStateLayers(state: HistoryState | null | undefined): number {
    if (!state) {
      return 0;
    }
    const artboardCount = Array.isArray(state.artboards)
      ? state.artboards.reduce((acc, ab) => acc + (Array.isArray(ab?.layers) ? ab.layers.length : 0), 0)
      : 0;
    const rootCount = Array.isArray((state as any).layers) ? (state as any).layers.length : 0;
    return artboardCount + rootCount;
  }

  private emitConflictResolved(project: Project): void {
    for (const listener of this.conflictResolvedListeners) {
      try {
        listener(project);
      } catch (err) {
        log.warn('[Storage] Sync conflict resolution listener failed', { err });
      }
    }
  }

  async resolveSyncConflict(resolution: 'keep_local' | 'use_cloud'): Promise<void> {
    const conflict = this.syncConflict;
    if (!conflict) {
      return;
    }

    this.syncConflict = null;
    if (resolution === 'keep_local') {
      this.forceOverwriteIds.add(conflict.projectId);
      if (conflict.cloudName && conflict.cloudName !== 'Restored Session' && conflict.cloudName !== 'Untitled') {
        this.preservedConflictNames.set(conflict.projectId, conflict.cloudName);
      }
      const pendingOp = this.pendingChanges.get(conflict.projectId);
      if (pendingOp) {
        pendingOp.conflicted = false;
        pendingOp.retryCount = 0;
        this.pendingChanges.set(conflict.projectId, pendingOp);
      } else {
        this.pendingChanges.set(conflict.projectId, {
          id: `${conflict.projectId}_${Date.now()}`,
          projectId: conflict.projectId,
          operation: 'update',
          timestamp: Date.now(),
          retryCount: 0,
          conflicted: false,
        });
      }
      await this.persistPendingChanges();
      this.statusListeners.forEach((cb) => cb(this.connectionStatus));
      await this.retryPendingSync();
      return;
    }

    if (conflict.cloudProject) {
      await this.saveProjectIndexedDB(conflict.cloudProject);
      this._projectsCache = null;
      const mirror = await this.getSessionMirror();
      if (mirror && mirror.projectId === conflict.projectId) {
        await this.saveSessionMirror(
          conflict.cloudProject.id,
          conflict.cloudProject.state,
          [],
          [],
          conflict.cloudProject.name
        );
      }
      this.emitConflictResolved(conflict.cloudProject);
    }
    this.preservedConflictNames.delete(conflict.projectId);
    this.pendingChanges.delete(conflict.projectId);
    await this.persistPendingChanges();
    this.statusListeners.forEach((cb) => cb(this.connectionStatus));
  }

  /**
   * Manually retry pending offline sync operations.
   */
  async retryPendingSync(): Promise<void> {
    this.isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
    if (!this.isOnline) {
      this.connectionStatus = 'offline';
      this.statusListeners.forEach((cb) => cb(this.connectionStatus));
      return;
    }
    await this.syncOfflineChanges();
  }

  /**
   * Sync a project update to Supabase
   */
  private async syncUpdateToSupabase(projectId: string, userId: string): Promise<void> {
    const project = await this.getProjectFromIndexedDB(projectId);
    if (!project) {
      throw new Error(`Project not found: ${projectId}`);
    }

    const isTest = typeof process !== 'undefined' && (process.env?.NODE_ENV === 'test' || Boolean(process.env?.VITEST));
    const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!isTest && !UUID_RE.test(project.id)) {
      log.warn('[Storage] Skipping Supabase sync for non-UUID legacy project ID', { id: project.id });
      this.pendingChanges.delete(project.id);
      return;
    }

    const state = toDbProjectState(project.state);

    const forceOverwrite = this.forceOverwriteIds.has(project.id);
    const preservedName = this.preservedConflictNames.get(project.id);
    this.forceOverwriteIds.delete(project.id);
    this.preservedConflictNames.delete(project.id);

    if (!forceOverwrite) {
      try {
        const projectsTable = supabase.from('projects') as any;
        if (typeof projectsTable?.select === 'function') {
          const { data: cloudRow } = await projectsTable
            .select(
              'id, name, updated_at, state, canvas_size, background_color, canvas_filters, thumbnail_url, is_public'
            )
            .eq('id', project.id)
            .maybeSingle();
          if (cloudRow?.updated_at) {
            const cloudUpdatedAt = new Date(cloudRow.updated_at).getTime();
            if (Number.isFinite(cloudUpdatedAt) && cloudUpdatedAt > project.updatedAt + 5000) {
              const cloudState = cloudRow.state ? fromDbProjectState(cloudRow.state) : project.state;
              const cloudProject = this.supabaseProjectToLocal({
                ...cloudRow,
                name: cloudRow.name || project.name,
                state: cloudState,
              });
              const isRestoredPlaceholder = project.name === 'Restored Session' || project.name === 'Untitled';
              const localLayerCount = this.countStateLayers(project.state);
              const cloudLayerCount = this.countStateLayers(cloudProject.state);
              const isEquivalentRestoredShell =
                project.name === 'Restored Session' &&
                localLayerCount === cloudLayerCount &&
                JSON.stringify(toDbProjectState(project.state)) ===
                  JSON.stringify(toDbProjectState(cloudProject.state));

              // Empty or unchanged session-mirror shells recovered before login must not trigger a conflict dialog.
              if (
                (isRestoredPlaceholder && localLayerCount === 0 && cloudLayerCount > 0) ||
                isEquivalentRestoredShell
              ) {
                log.info('[Storage] Auto-adopting newer cloud project over stale restored session shell', {
                  projectId: project.id,
                });
                await this.saveProjectIndexedDB(cloudProject);
                this._projectsCache = null;
                this.emitConflictResolved(cloudProject);
                return;
              }

              const displayName = !isRestoredPlaceholder ? project.name : cloudRow.name || project.name;
              this.syncConflict = {
                projectId: project.id,
                projectName: displayName,
                cloudName: cloudRow.name || undefined,
                localUpdatedAt: project.updatedAt,
                cloudUpdatedAt,
                cloudProject,
              };
              this.statusListeners.forEach((cb) => cb(this.connectionStatus));
              throw new Error(`Sync conflict detected for project: ${project.id}`);
            }
          }
        }
      } catch (conflictErr: any) {
        if (conflictErr?.message?.startsWith('Sync conflict detected')) {
          throw conflictErr;
        }
      }
    }

    if (forceOverwrite) {
      // Explicit user choice ("keep local"): intentional overwrite of the cloud copy.
      const resolvedName =
        (project.name === 'Restored Session' || project.name === 'Untitled') && preservedName
          ? preservedName
          : project.name;
      const resolvedUpdatedAt = Math.max(project.updatedAt || 0, Date.now());
      const upsertPayload: ProjectInsert = {
        id: project.id,
        user_id: userId,
        name: resolvedName,
        state,
        canvas_size: toDbCanvasSize(project.state.canvasSize),
        background_color: project.state.canvasBackgroundColor || null,
        canvas_filters: toDbCanvasFilters(project.state.canvasFilters),
        updated_at: new Date(resolvedUpdatedAt).toISOString(),
        ...(typeof project.isPublic === 'boolean' ? { is_public: project.isPublic } : {}),
      };
      const { error } = await supabase.from('projects').upsert(upsertPayload, { onConflict: 'id' });
      if (error) {
        throw new Error(`Supabase upsert failed: ${error.message}`);
      }
      this.cloudRevisions.delete(project.id);
      this._projectsCache = null;
    } else {
      const { error } = await this.writeProjectWithConcurrencyControl(project, userId);
      if (error) {
        throw new Error(`Supabase upsert failed: ${error}`);
      }
    }

    log.debug('[Storage] Project synced to Supabase', { id: project.id });
  }

  /**
   * Sync a project deletion to Supabase
   */
  private async syncDeleteToSupabase(projectId: string, userId: string): Promise<void> {
    const { error } = await supabase.from('projects').delete().eq('id', projectId).eq('user_id', userId);

    if (error) {
      throw new Error(`Supabase delete failed: ${error.message}`);
    }

    log.debug('[Storage] Project deletion synced', { id: projectId });
  }

  /**
   * Persist pending changes to IndexedDB
   */
  private async persistPendingChanges(): Promise<void> {
    try {
      const store = await this.getStore('sync_queue', 'readwrite');

      // Clear existing queue
      await this.clearStore(store);

      // Add all pending operations
      for (const op of this.pendingChanges.values()) {
        await this.addToStore(store, op);
      }

      log.debug('[Storage] Pending changes persisted', {
        count: this.pendingChanges.size,
      });
    } catch (err) {
      log.error('[Storage] Failed to persist pending changes', err);
    }
  }

  /**
   * Queue a sync operation
   */
  private async queueSyncOperation(projectId: string, operation: 'create' | 'update' | 'delete'): Promise<void> {
    const syncOp: PendingSyncOperation = {
      id: `${projectId}_${Date.now()}`,
      projectId,
      operation,
      timestamp: Date.now(),
      retryCount: 0,
    };

    const existing = this.pendingChanges.get(projectId);
    if (existing && existing.operation === 'create' && operation === 'update') {
      // Keep the create; update will happen after sync
    } else {
      this.pendingChanges.set(projectId, syncOp);
    }
    await this.persistPendingChanges();

    log.debug('[Storage] Sync operation queued', {
      projectId,
      operation,
      totalPending: this.pendingChanges.size,
    });

    // Attempt immediate sync if online
    if (this.isOnline && !this.isSyncing) {
      setTimeout(() => this.syncOfflineChanges(), 100);
    }
  }

  async init(): Promise<void> {
    if (this.db) {
      return;
    }
    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onerror = () => {
        logger.error('Failed to open IndexedDB', { error: request.error });
        reject(request.error);
      };

      request.onsuccess = () => {
        this.db = request.result;
        logger.info('IndexedDB initialized');
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;

        if (!db.objectStoreNames.contains('projects')) {
          const projectsStore = db.createObjectStore('projects', { keyPath: 'id' });
          projectsStore.createIndex('updatedAt', 'updatedAt', { unique: false });
        }

        if (!db.objectStoreNames.contains('versions')) {
          const versionsStore = db.createObjectStore('versions', { keyPath: 'id' });
          versionsStore.createIndex('projectId', 'projectId', { unique: false });
          versionsStore.createIndex('timestamp', 'timestamp', { unique: false });
        }

        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'key' });
        }

        if (!db.objectStoreNames.contains('shares')) {
          const sharesStore = db.createObjectStore('shares', { keyPath: 'id' });
          sharesStore.createIndex('projectId', 'projectId', { unique: false });
        }

        if (!db.objectStoreNames.contains('snapshots')) {
          const snapshotsStore = db.createObjectStore('snapshots', { keyPath: 'id' });
          snapshotsStore.createIndex('projectId', 'projectId', { unique: false });
          snapshotsStore.createIndex('timestamp', 'timestamp', { unique: false });
        }

        if (!db.objectStoreNames.contains('comments')) {
          const commentsStore = db.createObjectStore('comments', { keyPath: 'id' });
          commentsStore.createIndex('projectId', 'projectId', { unique: false });
        }

        // Crash Recovery Mirror
        if (!db.objectStoreNames.contains('session_mirror')) {
          db.createObjectStore('session_mirror', { keyPath: 'key' });
        }

        // Sync queue for offline changes
        if (!db.objectStoreNames.contains('sync_queue')) {
          const queueStore = db.createObjectStore('sync_queue', { keyPath: 'id' });
          queueStore.createIndex('projectId', 'projectId', { unique: false });
          queueStore.createIndex('timestamp', 'timestamp', { unique: false });
          queueStore.createIndex('status', 'status', { unique: false });
        }

        if (!db.objectStoreNames.contains('assets')) {
          db.createObjectStore('assets', { keyPath: 'id' });
        }

        logger.info('IndexedDB schema updated');
      };
    });

    return this.initPromise;
  }

  // ===== Asset Caching =====

  async cacheAsset(url: string): Promise<string> {
    if (!url || url.startsWith('data:') || url.startsWith('blob:')) {
      return url;
    }

    try {
      // Unicode-safe deterministic ID (btoa throws on non-Latin1 URLs)
      let hash = 0;
      for (let i = 0; i < url.length; i++) {
        hash = (hash * 31 + url.charCodeAt(i)) | 0;
      }
      const id = `asset-${(hash >>> 0).toString(36)}-${url.length}`;

      // 1. Check cache inside a short-lived readonly transaction
      const readStore = await this.getStore('assets', 'readonly');
      const cached = await new Promise<any>((resolve) => {
        const req = readStore.get(id);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      });

      if (cached?.blob) {
        // Timed revoke after 5 minutes to avoid memory leaks
        const cachedUrl = URL.createObjectURL(cached.blob);
        setTimeout(() => URL.revokeObjectURL(cachedUrl), 300000);
        return cachedUrl;
      }

      // 2. Fetch completely OUTSIDE any IndexedDB transaction so IDB never auto-commits
      //    and throws TransactionInactiveError during the network round-trip.
      const response = await fetch(url);
      if (!response.ok) {
        return url;
      }
      const blob = await response.blob();

      // 3. Open a fresh short-lived readwrite transaction solely to persist the fetched blob
      const writeStore = await this.getStore('assets', 'readwrite');
      await this.addToStore(writeStore, { id, url, blob, timestamp: Date.now() });

      const newUrl = URL.createObjectURL(blob);
      setTimeout(() => URL.revokeObjectURL(newUrl), 300000);
      return newUrl;
    } catch (err) {
      log.warn('[Storage] Failed to cache asset', { url, error: err });
      return url;
    }
  }

  private async getStore(storeName: string, mode: IDBTransactionMode = 'readonly'): Promise<IDBObjectStore> {
    await this.init();
    const transaction = this.db!.transaction(storeName, mode);
    return transaction.objectStore(storeName);
  }

  /**
   * Helper to get all items from a store
   */
  private async getAllFromStore(store: IDBObjectStore): Promise<any[]> {
    return new Promise((resolve, reject) => {
      const request = store.getAll();
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Helper to add item to store
   */
  private async addToStore(store: IDBObjectStore, item: any): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = store.put(item);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Helper to clear a store
   */
  private async clearStore(store: IDBObjectStore): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = store.clear();
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Get project from IndexedDB (helper for sync)
   */
  private async getProjectFromIndexedDB(projectId: string): Promise<Project | undefined> {
    const store = await this.getStore('projects', 'readonly');
    return new Promise((resolve, reject) => {
      const request = store.get(projectId);
      request.onsuccess = () => {
        const raw = request.result;
        if (raw && raw.state && raw.state.artboards) {
          raw.state.artboards = this.sanitizeArtboards(raw.state.artboards);
        }
        resolve(raw);
      };
      request.onerror = () => reject(request.error);
    });
  }

  // ===== Projects =====

  /**
   * Save a project to Supabase (if online) with IndexedDB fallback.
   * All plans (Starter, Studio Pro, Team) support unlimited canvas projects.
   */
  async saveProject(project: Project): Promise<void> {
    const userId = await this.getUserId();

    const isTest = typeof process !== 'undefined' && (process.env?.NODE_ENV === 'test' || Boolean(process.env?.VITEST));
    const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (this.isOnline && userId && (isTest || UUID_RE.test(project.id))) {
      try {
        const { error: saveError } = await this.writeProjectWithConcurrencyControl(project, userId);
        const error = saveError ? { message: saveError } : null;

        if (!error) {
          logger.debug('Project saved to Supabase', { id: project.id });
          this.lastSyncTime = Date.now();
          this.setConnectionStatus('connected');
          // Invalidate projects cache after successful save
          this._projectsCache = null;
          // Remove from pending changes if synced successfully
          this.pendingChanges.delete(project.id);
          await this.persistPendingChanges();
          return;
        }
        logger.warn('Supabase save failed, falling back to IndexedDB', { error: error.message });
        this.setConnectionStatus('error');
      } catch (err) {
        logger.warn('Supabase error, using IndexedDB', { error: err });
        this.setConnectionStatus('error');
      }
    }

    // Offline or error - save locally and queue for sync only when an authenticated user exists
    this._projectsCache = null; // Invalidate cache
    await this.saveProjectIndexedDB(project);
    if (userId) {
      await this.queueSyncOperation(project.id, 'update');
    } else if (this.pendingChanges.delete(project.id)) {
      await this.persistPendingChanges();
    }
  }

  /**
   * Conflict resolution: compares local and remote timestamps.
   * Returns the project with the newer timestamp (last-write-wins).
   */
  private resolveConflict(local: Project, remote: any): Project {
    const localTime = local.updatedAt || 0;
    const remoteTime = remote?.updated_at ? new Date(remote.updated_at).getTime() : 0;

    if (remoteTime > localTime) {
      // Remote is newer - merge remote state into local project structure
      logger.info('[Storage] Conflict resolved: remote is newer', { projectId: local.id });
      return {
        ...local,
        state: remote.state || local.state,
        updatedAt: remoteTime,
      };
    }
    // Local is newer or same - keep local
    logger.info('[Storage] Conflict resolved: local is newer or same', { projectId: local.id });
    return local;
  }

  private async saveProjectIndexedDB(project: Project): Promise<void> {
    const store = await this.getStore('projects', 'readwrite');
    return new Promise((resolve, reject) => {
      const request = store.put(project);
      request.onsuccess = () => {
        logger.debug('Project saved to IndexedDB', { id: project.id });
        resolve();
      };
      request.onerror = () => reject(request.error);
    });
  }

  async getProject(id: string): Promise<Project | undefined> {
    const userId = await this.getUserId();

    if (this.isOnline && userId) {
      try {
        const { data, error } = await supabase.from('projects').select('*').eq('id', id).eq('user_id', userId).single();

        if (!error && data) {
          return this.supabaseProjectToLocal(data);
        }
      } catch (err) {
        logger.warn('Supabase error, using IndexedDB', { error: err });
      }
    }

    const store = await this.getStore('projects');
    return new Promise((resolve, reject) => {
      const request = store.get(id);
      request.onsuccess = () => {
        const raw = request.result;
        if (raw && raw.state && raw.state.artboards) {
          raw.state.artboards = this.sanitizeArtboards(raw.state.artboards);
        }
        resolve(raw);
      };
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Retrieve all projects for the current user.
   * Prefers Supabase when online; falls back to IndexedDB.
   * Returns projects sorted by most recently updated first.
   * Uses in-memory cache (60s TTL) to avoid redundant network calls.
   */
  async getAllProjects(): Promise<Project[]> {
    // Return cached data if still fresh
    if (this._projectsCache && Date.now() - this._projectsCache.timestamp < StorageService.CACHE_TTL_MS) {
      return this._projectsCache.data;
    }

    const userId = await this.getUserId();

    if (this.isOnline && userId) {
      try {
        const { data, error } = await supabase
          .from('projects')
          .select('*')
          .eq('user_id', userId)
          .order('updated_at', { ascending: false })
          .limit(100); // Cap at 100 projects to prevent unbounded queries

        if (!error && data) {
          this.lastSyncTime = Date.now();
          this.setConnectionStatus('connected');
          const projects = data.map((p: any) => this.supabaseProjectToLocal(p));
          this._projectsCache = { data: projects, timestamp: Date.now() };
          return projects;
        }
      } catch (err) {
        logger.warn('Supabase error, using IndexedDB', { error: err });
        this.setConnectionStatus('error');
        this.showToast('Failed to load cloud projects, showing local data', 'warning');
      }
    }

    const store = await this.getStore('projects');
    return new Promise((resolve, reject) => {
      const request = store.getAll();
      request.onsuccess = () => {
        const projects = (request.result || []).map((p: any) => {
          if (p && p.state && p.state.artboards) {
            p.state.artboards = this.sanitizeArtboards(p.state.artboards);
          }
          return p;
        });
        const sorted = projects.sort((a: Project, b: Project) => b.updatedAt - a.updatedAt);
        this._projectsCache = { data: sorted, timestamp: Date.now() };
        resolve(sorted);
      };
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Delete a project by ID from Supabase (if online) and local IndexedDB.
   * Queues the deletion for sync when offline.
   */
  async deleteProject(id: string): Promise<void> {
    const userId = await this.getUserId();

    if (this.isOnline && userId) {
      try {
        const { error } = await supabase.from('projects').delete().eq('id', id).eq('user_id', userId);

        if (!error) {
          logger.debug('Project deleted from Supabase', { id });
          // Invalidate projects cache after successful delete
          this._projectsCache = null;
          // Remove from pending changes
          this.pendingChanges.delete(id);
          await this.persistPendingChanges();

          // Try to clean up local IndexedDB as well since it might exist there too
          try {
            const localStore = await this.getStore('projects', 'readwrite');
            await new Promise<void>((resolve, reject) => {
              const req = localStore.delete(id);
              req.onsuccess = () => resolve();
              req.onerror = () => reject(req.error);
            });
          } catch (e) {
            log.warn('[Storage] Failed to cleanup local IndexedDB after delete', { error: e });
          }

          return;
        }
        logger.warn('Supabase delete failed, falling back to IndexedDB', { error: error.message });
      } catch (err) {
        logger.warn('Supabase delete error', { error: err });
      }
    }

    // Offline or error - delete locally and queue for sync only when an authenticated user exists
    const store = await this.getStore('projects', 'readwrite');
    return new Promise((resolve, reject) => {
      const request = store.delete(id);
      request.onsuccess = () => {
        logger.debug('Project deleted from IndexedDB', { id });
        if (userId) {
          this.queueSyncOperation(id, 'delete').then(resolve).catch(reject);
        } else {
          if (this.pendingChanges.delete(id)) {
            this.persistPendingChanges().then(resolve).catch(reject);
          } else {
            resolve();
          }
        }
      };
      request.onerror = () => reject(request.error);
    });
  }

  private sanitizeLayer(layer: any): any {
    if (!layer || typeof layer !== 'object') {
      return layer;
    }
    const safe = { ...layer };
    const str = (v: any, def = ''): string => {
      if (v === null || v === undefined) {
        return def;
      }
      if (typeof v === 'string') {
        return v;
      }
      if (typeof v === 'object') {
        return def;
      }
      return String(v);
    };
    const num = (v: any, def = 0): number => {
      if (typeof v === 'number') {
        return v;
      }
      if (typeof v === 'string') {
        const n = Number(v);
        return isNaN(n) ? def : n;
      }
      return def;
    };
    safe.id = str(safe.id, `layer_${Date.now()}`);
    safe.name = str(safe.name, `${safe.type || 'shape'} Layer`);
    safe.type = str(safe.type, 'shape');
    safe.x = num(safe.x);
    safe.y = num(safe.y);
    safe.width = num(safe.width, 100);
    safe.height = num(safe.height, 100);
    safe.rotation = num(safe.rotation);
    safe.opacity = typeof safe.opacity === 'number' ? safe.opacity : num(safe.opacity, 1);
    safe.locked = !!safe.locked;
    safe.visible = safe.visible !== false;
    if (typeof safe.text === 'object') {
      safe.text = str(safe.text);
    }
    if (typeof safe.fontFamily === 'object') {
      safe.fontFamily = str(safe.fontFamily);
    }
    if (typeof safe.fill === 'object' && typeof safe.fill !== 'string') {
      safe.fill = str(safe.fill);
    }
    if (typeof safe.color === 'object') {
      safe.color = str(safe.color, '#e4e4e7');
    }
    if (typeof safe.blendMode === 'object') {
      safe.blendMode = str(safe.blendMode);
    }
    if (typeof safe.maskLayerId === 'object') {
      safe.maskLayerId = str(safe.maskLayerId);
    }
    if (typeof safe.groupId === 'object') {
      safe.groupId = str(safe.groupId);
    }
    if (typeof safe.masterId === 'object') {
      safe.masterId = str(safe.masterId);
    }
    if (typeof safe.componentId === 'object') {
      safe.componentId = str(safe.componentId);
    }
    if (typeof safe.src === 'object') {
      safe.src = str(safe.src);
    }
    if (typeof safe.pathData === 'object') {
      safe.pathData = str(safe.pathData);
    }
    if (typeof safe.filter === 'object') {
      safe.filter = str(safe.filter);
    }
    if (typeof safe.fontSize === 'object') {
      safe.fontSize = num(safe.fontSize, 16);
    }
    if (typeof safe.fontWeight === 'object') {
      safe.fontWeight = str(safe.fontWeight, 'normal');
    }
    if (typeof safe.fontStyle === 'object') {
      safe.fontStyle = str(safe.fontStyle, 'normal');
    }
    if (typeof safe.textAlign === 'object') {
      safe.textAlign = str(safe.textAlign, 'left');
    }
    if (typeof safe.textDecoration === 'object') {
      safe.textDecoration = str(safe.textDecoration);
    }
    if (typeof safe.textTransform === 'object') {
      safe.textTransform = str(safe.textTransform);
    }
    if (typeof safe.letterSpacing === 'object') {
      safe.letterSpacing = num(safe.letterSpacing);
    }
    if (typeof safe.cornerRadius === 'object' && typeof safe.cornerRadius !== 'number') {
      safe.cornerRadius = num(safe.cornerRadius, 8);
    }
    if (typeof safe.gradient === 'object' && safe.gradient !== null) {
      if (typeof safe.gradient.type === 'object') {
        safe.gradient.type = str(safe.gradient.type, 'linear');
      }
    }
    return safe;
  }

  private sanitizeArtboards(artboards: any[]): any[] {
    return artboards.map((ab) => ({
      ...ab,
      id: typeof ab.id === 'string' ? ab.id : String(ab.id || ''),
      name: typeof ab.name === 'string' ? ab.name : String(ab.name || 'Artboard'),
      layers: Array.isArray(ab.layers) ? ab.layers.map((l: any) => this.sanitizeLayer(l)) : [],
    }));
  }

  private supabaseProjectToLocal(dbProject: any): Project {
    const project: Project = {
      id: dbProject.id,
      name: dbProject.name,
      updatedAt: new Date(dbProject.updated_at).getTime(),
      state: {
        artboards: this.sanitizeArtboards(dbProject.state?.artboards || []),
        canvasBackgroundColor: dbProject.background_color || '#ffffff',
        canvasFilters: dbProject.canvas_filters || {
          brightness: 100,
          contrast: 100,
          saturation: 100,
          sepia: 0,
          grayscale: 0,
          blur: 0,
          opacity: 1,
          vignette: 0,
          hueRotate: 0,
        },
        canvasSize: dbProject.canvas_size || { width: 1080, height: 1080, name: 'Square (IG Post)' },
        brandKits: mergeDefaultBrandKits(dbProject.state?.brandKits),
        showGrid: dbProject.state?.showGrid || false,
        showRulers: dbProject.state?.showRulers || false,
      },
    };

    if (dbProject.thumbnail_url) {
      project.thumbnail = dbProject.thumbnail_url;
    }
    if (typeof dbProject.is_public === 'boolean') {
      project.isPublic = dbProject.is_public;
    }

    // Record the observed cloud revision: the optimistic-concurrency token and merge ancestor.
    if (typeof dbProject.updated_at === 'string' && Array.isArray(dbProject.state?.artboards)) {
      this.rememberCloudRevision(dbProject.id, dbProject.updated_at, project.state.artboards || []);
    }

    return project;
  }

  // ===== Version History =====

  async saveVersion(projectId: string, state: HistoryState, thumbnail?: string): Promise<string> {
    const userId = await this.getUserId();
    const versionId = `${projectId}_${Date.now()}`;

    if (this.isOnline && userId) {
      try {
        const { error } = await supabase.from('project_versions').insert({
          id: versionId,
          project_id: projectId,
          user_id: userId,
          state: toDbProjectState(state),
          thumbnail_url: thumbnail,
          created_at: new Date().toISOString(),
        } as ProjectVersionInsert);

        if (!error) {
          logger.debug('Version saved to Supabase', { projectId, versionId });
          return versionId;
        }
      } catch (err) {
        logger.warn('Supabase version save error', { error: err });
      }
    }

    const store = await this.getStore('versions', 'readwrite');
    const version: ProjectVersion = {
      id: versionId,
      projectId,
      state,
      timestamp: Date.now(),
      thumbnail,
    };

    return new Promise((resolve, reject) => {
      const request = store.put(version);
      request.onsuccess = () => {
        logger.debug('Version saved to IndexedDB', { projectId, versionId });
        resolve(versionId);
      };
      request.onerror = () => reject(request.error);
    });
  }

  async getVersions(projectId: string, limit = 20): Promise<ProjectVersion[]> {
    const userId = await this.getUserId();

    if (this.isOnline && userId) {
      try {
        const { data, error } = await supabase
          .from('project_versions')
          .select('*')
          .eq('project_id', projectId)
          .eq('user_id', userId)
          .order('created_at', { ascending: false })
          .limit(limit);

        if (!error && data) {
          return data.map((v: any) => ({
            id: v.id,
            projectId: v.project_id,
            state: v.state as HistoryState,
            timestamp: new Date(v.created_at).getTime(),
            thumbnail: v.thumbnail_url || undefined,
          }));
        }
      } catch (err) {
        logger.warn('Supabase error, using IndexedDB', { error: err });
      }
    }

    const store = await this.getStore('versions');
    const index = store.index('projectId');

    return new Promise((resolve, reject) => {
      const versions: ProjectVersion[] = [];
      const request = index.openCursor(IDBKeyRange.only(projectId), 'prev');

      request.onsuccess = (event) => {
        const cursor = (event.target as IDBRequest<IDBCursorWithValue>).result;
        if (cursor && versions.length < limit) {
          versions.push(cursor.value);
          cursor.continue();
        } else {
          resolve(versions);
        }
      };
      request.onerror = () => reject(request.error);
    });
  }

  async getVersion(versionId: string): Promise<ProjectVersion | undefined> {
    if (this.isOnline) {
      try {
        const { data, error } = (await supabase
          .from('project_versions')
          .select('*')
          .eq('id', versionId)
          .single()) as unknown as { data: import('../lib/supabase/types').ProjectVersion; error: any };

        if (data) {
          return {
            id: data.id,
            projectId: data.project_id,
            state: fromDbProjectState(data.state),
            timestamp: new Date(data.created_at).getTime(),
            thumbnail: data.thumbnail_url || undefined,
          };
        }
      } catch (err) {
        logger.warn('Supabase error, using IndexedDB', { error: err });
      }
    }

    const store = await this.getStore('versions');
    return new Promise((resolve, reject) => {
      const request = store.get(versionId);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async cleanOldVersions(projectId: string, keepCount = 20): Promise<void> {
    const versions = await this.getVersions(projectId, 100);
    if (versions.length <= keepCount) {
      return;
    }

    const toDelete = versions.slice(keepCount);

    if (this.isOnline) {
      try {
        const userId = await this.getUserId();
        if (userId && toDelete.length > 0) {
          // ⚡ Bolt Optimization: Batched Supabase deletes to avoid N+1 queries, significantly reducing network overhead and DB connection time during cleanup.
          const ids = toDelete.map((v) => v.id);
          await supabase.from('project_versions').delete().in('id', ids).eq('user_id', userId);
        }
      } catch (err) {
        logger.warn('Supabase clean error', { error: err });
      }
    }

    const store = await this.getStore('versions', 'readwrite');
    for (const version of toDelete) {
      store.delete(version.id);
    }

    logger.debug('Cleaned old versions', { projectId, deleted: toDelete.length });
  }

  // ===== Snapshots =====

  async saveSnapshot(snapshot: DesignSnapshot): Promise<void> {
    const userId = await this.getUserId();

    if (this.isOnline && userId) {
      try {
        const { error } = await supabase.from('project_snapshots').insert({
          id: snapshot.id,
          project_id: snapshot.projectId,
          user_id: userId,
          name: snapshot.name,
          state: toDbProjectState(snapshot.state),
          thumbnail_url: snapshot.thumbnail,
          created_at: new Date(snapshot.timestamp).toISOString(),
        } as ProjectSnapshotInsert);

        if (!error) {
          logger.debug('Snapshot saved to Supabase', { id: snapshot.id, name: snapshot.name });
          return;
        }
      } catch (err) {
        logger.warn('Supabase snapshot save error', { error: err });
      }
    }

    const store = await this.getStore('snapshots', 'readwrite');
    return new Promise((resolve, reject) => {
      const request = store.put(snapshot);
      request.onsuccess = () => {
        logger.debug('Snapshot saved to IndexedDB', { id: snapshot.id, name: snapshot.name });
        resolve();
      };
      request.onerror = () => reject(request.error);
    });
  }

  async getSnapshots(projectId: string): Promise<DesignSnapshot[]> {
    const userId = await this.getUserId();

    if (this.isOnline && userId) {
      try {
        const { data, error } = await supabase
          .from('project_snapshots')
          .select('*')
          .eq('project_id', projectId)
          .eq('user_id', userId)
          .order('created_at', { ascending: false });

        if (!error && data) {
          return data.map((s: any) => ({
            id: s.id,
            projectId: s.project_id,
            name: s.name,
            timestamp: new Date(s.created_at).getTime(),
            state: s.state as HistoryState,
            thumbnail: s.thumbnail_url || undefined,
          }));
        }
      } catch (err) {
        logger.warn('Supabase error, using IndexedDB', { error: err });
      }
    }

    const store = await this.getStore('snapshots');
    const index = store.index('projectId');

    return new Promise((resolve, reject) => {
      const snapshots: DesignSnapshot[] = [];
      const request = index.openCursor(IDBKeyRange.only(projectId), 'prev');

      request.onsuccess = (event) => {
        const cursor = (event.target as IDBRequest<IDBCursorWithValue>).result;
        if (cursor) {
          snapshots.push(cursor.value);
          cursor.continue();
        } else {
          resolve(snapshots);
        }
      };
      request.onerror = () => reject(request.error);
    });
  }

  async deleteSnapshot(snapshotId: string): Promise<void> {
    const userId = await this.getUserId();

    if (this.isOnline && userId) {
      try {
        await supabase.from('project_snapshots').delete().eq('id', snapshotId).eq('user_id', userId);
        logger.debug('Snapshot deleted from Supabase', { id: snapshotId });
      } catch (err) {
        logger.warn('Supabase snapshot delete error', { error: err });
      }
    }

    const store = await this.getStore('snapshots', 'readwrite');
    return new Promise((resolve, reject) => {
      const request = store.delete(snapshotId);
      request.onsuccess = () => {
        logger.debug('Snapshot deleted from IndexedDB', { id: snapshotId });
        resolve();
      };
      request.onerror = () => reject(request.error);
    });
  }

  // ===== Comments =====

  async saveComment(comment: DesignComment): Promise<void> {
    const userId = await this.getUserId();

    if (this.isOnline && userId) {
      try {
        const { error } = await supabase.from('comments').insert({
          id: comment.id,
          project_id: comment.projectId,
          user_id: userId,
          user_name: comment.userName,
          user_avatar_url: comment.userAvatar,
          text: comment.text,
          position: toDbJson(comment.position),
          layer_id: comment.layerId,
          created_at: new Date(comment.timestamp).toISOString(),
          updated_at: new Date(comment.timestamp).toISOString(),
          parent_id: comment.parentId,
          resolved: false,
        } as CommentInsert);

        if (!error) {
          logger.debug('Comment saved to Supabase', { id: comment.id });
          return;
        }
      } catch (err) {
        logger.warn('Supabase comment save error', { error: err });
      }
    }

    const store = await this.getStore('comments', 'readwrite');
    return new Promise((resolve, reject) => {
      const request = store.put(comment);
      request.onsuccess = () => {
        logger.debug('Comment saved to IndexedDB', { id: comment.id });
        resolve();
      };
      request.onerror = () => reject(request.error);
    });
  }

  async getComments(projectId: string): Promise<DesignComment[]> {
    const userId = await this.getUserId();

    if (this.isOnline && userId) {
      try {
        const { data, error } = await supabase
          .from('comments')
          .select('*')
          .eq('project_id', projectId)
          .order('created_at', { ascending: false });

        if (!error && data) {
          return data.map((c: any) => ({
            id: c.id,
            projectId: c.project_id,
            userId: c.user_id,
            userName: c.user_name,
            userAvatar: c.user_avatar_url || undefined,
            text: c.text,
            position: c.position,
            layerId: c.layer_id,
            timestamp: new Date(c.created_at).getTime(),
            parentId: c.parent_id,
            resolved: c.resolved,
          }));
        }
      } catch (err) {
        logger.warn('Supabase error, using IndexedDB', { error: err });
      }
    }

    const store = await this.getStore('comments');
    const index = store.index('projectId');

    return new Promise((resolve, reject) => {
      const comments: DesignComment[] = [];
      const request = index.openCursor(IDBKeyRange.only(projectId));

      request.onsuccess = (event) => {
        const cursor = (event.target as IDBRequest<IDBCursorWithValue>).result;
        if (cursor) {
          comments.push(cursor.value);
          cursor.continue();
        } else {
          resolve(comments);
        }
      };
      request.onerror = () => reject(request.error);
    });
  }

  // ===== Settings =====

  async getSetting<T>(key: string, defaultValue: T): Promise<T> {
    const store = await this.getStore('settings');
    return new Promise((resolve, reject) => {
      const request = store.get(key);
      request.onsuccess = () => {
        resolve(request.result?.value ?? defaultValue);
      };
      request.onerror = () => reject(request.error);
    });
  }

  async setSetting<T>(key: string, value: T): Promise<void> {
    const store = await this.getStore('settings', 'readwrite');
    return new Promise((resolve, reject) => {
      const request = store.put({ key, value });
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  // ===== Session Mirror (Crash Recovery) =====

  async saveSessionMirror(
    projectId: string,
    state: HistoryState,
    past?: any[],
    future?: any[],
    projectName?: string
  ): Promise<void> {
    const store = await this.getStore('session_mirror', 'readwrite');
    return new Promise((resolve, reject) => {
      const request = store.put({
        key: 'last_active_session',
        projectId,
        projectName,
        state,
        past: past || [],
        future: future || [],
        timestamp: Date.now(),
      });
      request.onsuccess = () => {
        this.lastSyncTime = Date.now();
        this.statusListeners.forEach((cb) => cb(this.connectionStatus));
        resolve();
      };
      request.onerror = () => reject(request.error);
    });
  }

  async getSessionMirror(): Promise<{
    projectId: string;
    state: HistoryState;
    past?: any[];
    future?: any[];
    timestamp: number;
  } | null> {
    try {
      const store = await this.getStore('session_mirror', 'readonly');
      return new Promise((resolve, reject) => {
        const request = store.get('last_active_session');
        request.onsuccess = () => resolve(request.result || null);
        request.onerror = () => reject(request.error);
      });
    } catch (e) {
      log.warn('[Storage] Failed to get session mirror', { error: e });
      return null;
    }
  }

  async clearSessionMirror(): Promise<void> {
    const store = await this.getStore('session_mirror', 'readwrite');
    await this.clearStore(store);
  }

  // ===== Shares =====

  async saveShare(share: ShareMapping): Promise<void> {
    const store = await this.getStore('shares', 'readwrite');
    return new Promise((resolve, reject) => {
      const request = store.put(share);
      request.onsuccess = () => {
        logger.debug('Share saved', { id: share.id });
        resolve();
      };
      request.onerror = () => reject(request.error);
    });
  }

  async getShare(id: string): Promise<ShareMapping | undefined> {
    const store = await this.getStore('shares');
    return new Promise((resolve, reject) => {
      const request = store.get(id);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async getShareByProjectId(projectId: string): Promise<ShareMapping | undefined> {
    const store = await this.getStore('shares');
    const index = store.index('projectId');
    return new Promise((resolve, reject) => {
      const request = index.get(projectId);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  // ===== Migration =====

  async migrateFromLocalStorage(): Promise<void> {
    try {
      if (localStorage.getItem(LEGACY_LOCALSTORAGE_MIGRATION_FLAG) === 'true') {
        return;
      }

      const projectsStr = localStorage.getItem('kreathief_projects');
      if (!projectsStr) {
        localStorage.setItem(LEGACY_LOCALSTORAGE_MIGRATION_FLAG, 'true');
        return;
      }

      const parsed = JSON.parse(projectsStr);
      const projects: Project[] = Array.isArray(parsed) ? parsed : [];
      logger.info('Migrating legacy projects from localStorage', { count: projects.length });

      for (const project of projects) {
        if (!project || typeof project.id !== 'string') {
          continue;
        }
        const existing = await this.getProject(project.id).catch(() => undefined);
        if (existing && (existing.updatedAt || 0) >= (project.updatedAt || 0)) {
          continue;
        }
        await this.saveProject(project);
      }

      // Mark migration complete and clear legacy key so subsequent reloads never overwrite newer data
      localStorage.setItem(LEGACY_LOCALSTORAGE_MIGRATION_FLAG, 'true');
      localStorage.removeItem('kreathief_projects');
      logger.info('Legacy localStorage migration complete');
    } catch (error) {
      logger.error('Migration failed', { error });
    }
  }
}

export const storageService = new StorageService();

if (typeof window !== 'undefined') {
  storageService.init().then(() => {
    storageService.migrateFromLocalStorage();
  });
}
