/**
 * Media Reliability Suite — Ported & Cleaned from TIMEFRAME- Port #8
 *   1. OpfsMediaCache       — persists large media blobs in Origin Private File System
 *   2. BlobUrlManager       — reference-counted blob: URL garbage collector
 *   3. OfflineRetryQueue    — localStorage-persisted exponential backoff queue (2^retries)
 */

import { log } from '../utils/log';

// ---------------------------------------------------------------------------
// 1. Origin Private File System (OPFS) Local Media Cache
// ---------------------------------------------------------------------------

function sanitizeOpfsName(key: string): string {
  return key.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) || 'media_blob';
}

export class OpfsMediaCache {
  private readonly folderName: string;

  constructor(folderName = 'kreathief-media-cache') {
    this.folderName = folderName;
  }

  isSupported(): boolean {
    return typeof navigator !== 'undefined' && typeof navigator.storage?.getDirectory === 'function';
  }

  private async getDir(): Promise<FileSystemDirectoryHandle | null> {
    if (!this.isSupported()) {
      return null;
    }
    try {
      const root = await navigator.storage.getDirectory();
      return await root.getDirectoryHandle(this.folderName, { create: true });
    } catch (err) {
      log.warn('[OpfsMediaCache] Unable to open OPFS directory', err);
      return null;
    }
  }

  async put(key: string, blob: Blob): Promise<boolean> {
    const dir = await this.getDir();
    if (!dir) {
      return false;
    }
    try {
      const fileHandle = await dir.getFileHandle(sanitizeOpfsName(key), { create: true });
      const writable = await fileHandle.createWritable();
      await writable.write(blob);
      await writable.close();
      return true;
    } catch (err) {
      log.warn('[OpfsMediaCache] Failed to write media blob', { key, err });
      return false;
    }
  }

  async get(key: string): Promise<File | null> {
    const dir = await this.getDir();
    if (!dir) {
      return null;
    }
    try {
      const fileHandle = await dir.getFileHandle(sanitizeOpfsName(key), { create: false });
      return await fileHandle.getFile();
    } catch {
      return null;
    }
  }

  async remove(key: string): Promise<boolean> {
    const dir = await this.getDir();
    if (!dir) {
      return false;
    }
    try {
      await dir.removeEntry(sanitizeOpfsName(key));
      return true;
    } catch {
      return false;
    }
  }
}

export const opfsMediaCache = new OpfsMediaCache();

// ---------------------------------------------------------------------------
// 2. Reference-Counted Blob URL Garbage Collector
// ---------------------------------------------------------------------------

interface TrackedBlobEntry {
  url: string;
  refCount: number;
  lastAccessMs: number;
}

export class BlobUrlManager {
  private readonly entries = new Map<string, TrackedBlobEntry>();

  acquire(key: string, blob: Blob): string {
    const now = Date.now();
    const existing = this.entries.get(key);
    if (existing) {
      existing.refCount += 1;
      existing.lastAccessMs = now;
      return existing.url;
    }
    const url = URL.createObjectURL(blob);
    this.entries.set(key, { url, refCount: 1, lastAccessMs: now });
    return url;
  }

  release(key: string): void {
    const existing = this.entries.get(key);
    if (!existing) {
      return;
    }
    existing.refCount = Math.max(0, existing.refCount - 1);
    existing.lastAccessMs = Date.now();
    if (existing.refCount === 0) {
      try {
        URL.revokeObjectURL(existing.url);
      } catch (err) {
        log.warn('[BlobUrlManager] Failed to revoke blob URL', { key, err });
      }
      this.entries.delete(key);
    }
  }

  revokeStale(maxAgeMs: number): number {
    const cutoff = Date.now() - Math.max(0, maxAgeMs);
    let revoked = 0;
    for (const [key, entry] of Array.from(this.entries.entries())) {
      if (entry.refCount === 0 || entry.lastAccessMs < cutoff) {
        try {
          URL.revokeObjectURL(entry.url);
        } catch (err) {
          log.warn('[BlobUrlManager] Failed to revoke stale blob URL', { key, err });
        }
        this.entries.delete(key);
        revoked += 1;
      }
    }
    return revoked;
  }

  revokeAll(): number {
    const count = this.entries.size;
    for (const entry of this.entries.values()) {
      try {
        URL.revokeObjectURL(entry.url);
      } catch {
        // Ignore teardown errors
      }
    }
    this.entries.clear();
    return count;
  }

  getActiveCount(): number {
    return this.entries.size;
  }

  getRefCount(key: string): number {
    return this.entries.get(key)?.refCount ?? 0;
  }
}

export const blobUrlManager = new BlobUrlManager();

// ---------------------------------------------------------------------------
// 3. Offline Retry Queue with Exponential Backoff (2^retries)
// ---------------------------------------------------------------------------

export interface RetryQueueItem<T = unknown> {
  id: string;
  taskType: string;
  payload: T;
  retries: number;
  maxRetries: number;
  nextAttemptAt: number;
  createdAt: number;
}

const DEFAULT_QUEUE_STORAGE_KEY = 'kreathief_offline_retry_queue_v1';

export class OfflineRetryQueue {
  private readonly storageKey: string;
  private readonly baseDelayMs: number;
  private items: RetryQueueItem[] = [];
  private handlers = new Map<string, (payload: unknown) => Promise<void>>();
  private isFlushing = false;
  private onlineListenerAttached = false;

  constructor(options: { storageKey?: string; baseDelayMs?: number } = {}) {
    this.storageKey = options.storageKey || DEFAULT_QUEUE_STORAGE_KEY;
    this.baseDelayMs = Math.max(50, options.baseDelayMs ?? 1000);
    this.load();
  }

  private load(): void {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(this.storageKey) : null;
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          this.items = parsed;
        }
      }
    } catch (err) {
      log.warn('[OfflineRetryQueue] Failed to load persisted queue', err);
      this.items = [];
    }
  }

  private persist(): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(this.storageKey, JSON.stringify(this.items));
      }
    } catch (err) {
      log.warn('[OfflineRetryQueue] Failed to persist queue', err);
    }
  }

  registerHandler<T>(taskType: string, handler: (payload: T) => Promise<void>): void {
    this.handlers.set(taskType, handler as (payload: unknown) => Promise<void>);
    if (!this.onlineListenerAttached && typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        void this.flush();
      });
      this.onlineListenerAttached = true;
    }
  }

  enqueue<T>(taskType: string, payload: T, maxRetries = 5): RetryQueueItem<T> {
    const item: RetryQueueItem<T> = {
      id: `rq_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      taskType,
      payload,
      retries: 0,
      maxRetries: Math.max(1, maxRetries),
      nextAttemptAt: Date.now(),
      createdAt: Date.now(),
    };
    this.items.push(item);
    this.persist();
    return item;
  }

  getPendingCount(): number {
    return this.items.length;
  }

  getItems(): ReadonlyArray<RetryQueueItem> {
    return this.items;
  }

  clear(): void {
    this.items = [];
    this.persist();
  }

  async flush(nowMs = Date.now()): Promise<{ succeeded: number; rescheduled: number; dropped: number }> {
    if (this.isFlushing) {
      return { succeeded: 0, rescheduled: 0, dropped: 0 };
    }
    this.isFlushing = true;
    let succeeded = 0;
    let rescheduled = 0;
    let dropped = 0;
    const remaining: RetryQueueItem[] = [];

    try {
      for (const item of this.items) {
        if (item.nextAttemptAt > nowMs) {
          remaining.push(item);
          continue;
        }
        const handler = this.handlers.get(item.taskType);
        if (!handler) {
          remaining.push(item);
          continue;
        }
        try {
          await handler(item.payload);
          succeeded += 1;
        } catch (err) {
          const nextRetries = item.retries + 1;
          if (nextRetries >= item.maxRetries) {
            log.warn('[OfflineRetryQueue] Dropping task after max retries', {
              id: item.id,
              taskType: item.taskType,
              retries: nextRetries,
              err,
            });
            dropped += 1;
          } else {
            const backoffMs = this.baseDelayMs * Math.pow(2, nextRetries);
            remaining.push({
              ...item,
              retries: nextRetries,
              nextAttemptAt: nowMs + backoffMs,
            });
            rescheduled += 1;
          }
        }
      }
      this.items = remaining;
      this.persist();
    } finally {
      this.isFlushing = false;
    }

    return { succeeded, rescheduled, dropped };
  }
}

export const offlineRetryQueue = new OfflineRetryQueue();
