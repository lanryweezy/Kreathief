import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Icons } from '../../constants';
import { useStore } from '../../store/useStore';
import { storageService, type ConnectionStatus } from '../../services/storageService';
import type { Artboard, HistoryState } from '../../types';
import { computeArtboardFingerprint, generateArtboardMiniThumbnail } from '../../utils/checkpointThumbnail';

export interface RestorePointItem {
  id: string;
  label: string;
  timestamp: number;
  state: HistoryState;
  source: 'cloud' | 'local' | 'autosave';
  thumbnail?: string;
  layerCount?: number;
}

const LOCAL_RESTORE_PREFIX = 'kreathief_restore_points_v1_';
const MAX_LOCAL_RESTORE_POINTS = 15;
const AUTO_SAVE_INTERVAL_MS = 60_000;

export function readLocalRestorePoints(projectId: string): RestorePointItem[] {
  if (typeof window === 'undefined') {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(`${LOCAL_RESTORE_PREFIX}${projectId}`);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as RestorePointItem[]) : [];
  } catch {
    return [];
  }
}

export function deleteLocalRestorePoint(projectId: string, pointId: string): RestorePointItem[] {
  const existing = readLocalRestorePoints(projectId);
  const next = existing.filter((pt) => pt.id !== pointId);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(`${LOCAL_RESTORE_PREFIX}${projectId}`, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}

export function saveLocalRestorePoint(
  projectId: string,
  state: HistoryState,
  label = 'Manual Restore Point',
  source: 'local' | 'autosave' = 'local'
): RestorePointItem {
  const activeBoard = (state.artboards || []).find((a) => a.id === state.activeArtboardId) || state.artboards?.[0];
  const layerCount = (state.artboards || []).reduce((acc, ab) => acc + (ab.layers?.length || 0), 0);
  const thumbnail = generateArtboardMiniThumbnail(activeBoard, state.canvasBackgroundColor);

  const item: RestorePointItem = {
    id: `rp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    label,
    timestamp: Date.now(),
    state: structuredClone(state),
    source,
    thumbnail,
    layerCount,
  };

  if (typeof window !== 'undefined') {
    const existing = readLocalRestorePoints(projectId);
    const next = [item, ...existing].slice(0, MAX_LOCAL_RESTORE_POINTS);
    // Graceful quota eviction: trim oldest entries if localStorage quota is full
    for (let keep = next.length; keep >= 1; keep--) {
      try {
        window.localStorage.setItem(`${LOCAL_RESTORE_PREFIX}${projectId}`, JSON.stringify(next.slice(0, keep)));
        break;
      } catch {
        // Retry with fewer older checkpoints
      }
    }
  }
  return item;
}

export function computeSaveIndicatorLabel(params: {
  isSaving: boolean;
  hasUnsavedChanges: boolean;
  isOffline: boolean;
  pendingCount: number;
  lastSaved: Date | number | null | undefined;
}): { text: string; tone: 'syncing' | 'offline' | 'unsaved' | 'saved' } {
  if (params.isSaving) {
    return { text: 'Syncing...', tone: 'syncing' };
  }
  if (params.isOffline || params.pendingCount > 0) {
    return { text: 'Offline Backup Ready', tone: 'offline' };
  }
  if (params.hasUnsavedChanges) {
    return { text: 'Unsaved', tone: 'unsaved' };
  }
  if (params.lastSaved) {
    return { text: 'Saved', tone: 'saved' };
  }
  return { text: 'Saved Locally', tone: 'saved' };
}

function formatTimeAgo(ts: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) {
    return 'Just now';
  }
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) {
    return `${mins}m ago`;
  }
  const d = new Date(ts);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

interface SaveStatusAndHistoryMenuProps {
  isSaving: boolean;
  hasUnsavedChanges: boolean;
  lastSaved: Date | number | null | undefined;
  tooltip: string;
}

export const SaveStatusAndHistoryMenu: React.FC<SaveStatusAndHistoryMenuProps> = React.memo(
  ({ isSaving, hasUnsavedChanges, lastSaved, tooltip }) => {
    const projectId = useStore((s) => s.projectId) || 'active-project';
    const addToast = useStore((s) => s.addToast);

    const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>(() =>
      storageService.getConnectionStatus()
    );
    const [pendingCount, setPendingCount] = useState<number>(() => storageService.getPendingChangesCount());
    const [isOpen, setIsOpen] = useState(false);
    const [restorePoints, setRestorePoints] = useState<RestorePointItem[]>([]);
    const [isCreatingPoint, setIsCreatingPoint] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);
    const lastAutoSavedFingerprintRef = useRef<string>('');

    useEffect(() => {
      const unsub = storageService.onStatusChange((status) => {
        setConnectionStatus(status);
        setPendingCount(storageService.getPendingChangesCount());
      });
      const onOnline = () => {
        setConnectionStatus('connected');
        setPendingCount(storageService.getPendingChangesCount());
      };
      const onOffline = () => {
        setConnectionStatus('offline');
      };
      window.addEventListener('online', onOnline);
      window.addEventListener('offline', onOffline);
      return () => {
        unsub();
        window.removeEventListener('online', onOnline);
        window.removeEventListener('offline', onOffline);
      };
    }, []);

    // Crash-proof rolling local auto-save checkpoint (every 60s on changes + tab hide / pagehide)
    const flushAutoCheckpoint = useCallback(
      (label: string) => {
        const st = useStore.getState();
        const artboards = st.artboards || [];
        const totalLayers = artboards.reduce((acc, ab) => acc + (ab.layers?.length || 0), 0);
        if (totalLayers === 0) {
          return;
        }
        const fp = computeArtboardFingerprint(artboards);
        if (fp === lastAutoSavedFingerprintRef.current) {
          return;
        }
        lastAutoSavedFingerprintRef.current = fp;
        const snapshot: HistoryState = {
          artboards: structuredClone(artboards),
          activeArtboardId: st.activeArtboardId,
          canvasBackgroundColor: st.canvasBackgroundColor,
          canvasFilters: structuredClone(st.canvasFilters),
          canvasSize: structuredClone(st.canvasSize),
        };
        saveLocalRestorePoint(projectId, snapshot, label, 'autosave');
      },
      [projectId]
    );

    useEffect(() => {
      const timer = window.setInterval(() => {
        flushAutoCheckpoint('Auto-Save');
      }, AUTO_SAVE_INTERVAL_MS);

      const onVisibilityChange = () => {
        if (document.visibilityState === 'hidden') {
          flushAutoCheckpoint('Crash Recovery Backup');
        }
      };
      const onPageHide = () => {
        flushAutoCheckpoint('Crash Recovery Backup');
      };

      document.addEventListener('visibilitychange', onVisibilityChange);
      window.addEventListener('pagehide', onPageHide);
      return () => {
        window.clearInterval(timer);
        document.removeEventListener('visibilitychange', onVisibilityChange);
        window.removeEventListener('pagehide', onPageHide);
      };
    }, [flushAutoCheckpoint]);

    const loadPoints = useCallback(async () => {
      const localPoints = readLocalRestorePoints(projectId);
      let cloudPoints: RestorePointItem[] = [];
      try {
        const versions = await storageService.getVersions(projectId, 12);
        cloudPoints = versions.map((v) => {
          const activeBoard =
            (v.state?.artboards || []).find((a) => a.id === v.state?.activeArtboardId) || v.state?.artboards?.[0];
          const layerCount = (v.state?.artboards || []).reduce((acc, ab) => acc + (ab.layers?.length || 0), 0);
          return {
            id: v.id,
            label: 'Cloud Snapshot',
            timestamp: v.timestamp,
            state: v.state,
            source: 'cloud' as const,
            thumbnail: generateArtboardMiniThumbnail(activeBoard, v.state?.canvasBackgroundColor),
            layerCount,
          };
        });
      } catch {
        // Offline / IndexedDB unavailable: rely on local restore points
      }
      const combined = [...localPoints, ...cloudPoints].sort((a, b) => b.timestamp - a.timestamp).slice(0, 15);
      setRestorePoints(combined);
    }, [projectId]);

    useEffect(() => {
      if (isOpen) {
        void loadPoints();
      }
    }, [isOpen, loadPoints]);

    useEffect(() => {
      if (!isOpen) {
        return;
      }
      const onDocClick = (e: MouseEvent) => {
        if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
          setIsOpen(false);
        }
      };
      document.addEventListener('mousedown', onDocClick);
      return () => document.removeEventListener('mousedown', onDocClick);
    }, [isOpen]);

    const handleCreateRestorePoint = async () => {
      setIsCreatingPoint(true);
      try {
        const st = useStore.getState();
        const snapshot: HistoryState = {
          artboards: structuredClone(st.artboards || []),
          activeArtboardId: st.activeArtboardId,
          canvasBackgroundColor: st.canvasBackgroundColor,
          canvasFilters: structuredClone(st.canvasFilters),
          canvasSize: structuredClone(st.canvasSize),
        };
        lastAutoSavedFingerprintRef.current = computeArtboardFingerprint(st.artboards || []);
        saveLocalRestorePoint(projectId, snapshot, 'Checkpoint', 'local');
        try {
          await storageService.saveVersion(projectId, snapshot);
        } catch {
          // Offline backup already saved in localStorage
        }
        await loadPoints();
        addToast?.('Timestamped restore point saved.', 'success');
      } finally {
        setIsCreatingPoint(false);
      }
    };

    const handleRestore = (point: RestorePointItem) => {
      const st = useStore.getState();
      st.saveToHistory?.();
      const restoredArtboards: Artboard[] = Array.isArray(point.state?.artboards)
        ? structuredClone(point.state.artboards)
        : st.artboards;
      useStore.setState({
        artboards: restoredArtboards,
        activeArtboardId: point.state?.activeArtboardId || restoredArtboards[0]?.id || st.activeArtboardId,
        canvasBackgroundColor: point.state?.canvasBackgroundColor || st.canvasBackgroundColor,
        canvasSize: point.state?.canvasSize || st.canvasSize,
      });
      setIsOpen(false);
      addToast?.(`Restored checkpoint from ${formatTimeAgo(point.timestamp)}.`, 'success');
    };

    const handleDeletePoint = (pointId: string) => {
      deleteLocalRestorePoint(projectId, pointId);
      setRestorePoints((prev) => prev.filter((p) => p.id !== pointId));
    };

    const indicator = computeSaveIndicatorLabel({
      isSaving,
      hasUnsavedChanges,
      isOffline: connectionStatus === 'offline',
      pendingCount,
      lastSaved,
    });

    const pillToneClass =
      indicator.tone === 'offline'
        ? 'bg-amber-500/15 text-amber-300 border-amber-400/35'
        : indicator.tone === 'syncing'
          ? 'bg-sky-500/15 text-sky-300 border-sky-400/35'
          : indicator.tone === 'unsaved'
            ? 'bg-white/10 text-zinc-200 border-white/15'
            : 'bg-emerald-500/12 text-emerald-300 border-emerald-500/25';

    return (
      <div className="relative shrink-0" ref={menuRef}>
        <button
          type="button"
          data-testid="header-save-status-pill"
          onClick={() => setIsOpen((v) => !v)}
          title={`${tooltip} — Click for Visual Version History & Crash-Safe Restore Points`}
          className={`flex items-center gap-1.5 px-2 py-1 rounded-full border text-[10px] font-bold transition-colors cursor-pointer ${pillToneClass}`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              indicator.tone === 'syncing'
                ? 'bg-sky-400 animate-pulse'
                : indicator.tone === 'offline'
                  ? 'bg-amber-400'
                  : indicator.tone === 'unsaved'
                    ? 'bg-zinc-400'
                    : 'bg-emerald-400'
            }`}
          />
          <span className="hidden sm:inline whitespace-nowrap">{indicator.text}</span>
          <Icons.ChevronDown className="w-2.5 h-2.5 opacity-70" />
        </button>

        {isOpen && (
          <div
            data-testid="version-restore-popover"
            className="absolute right-0 sm:left-0 top-full mt-2 w-80 rounded-2xl bg-[#101116]/95 backdrop-blur-2xl border border-white/15 shadow-2xl p-3 z-[220] space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-bold text-white">Version History Timeline</div>
                <div className="text-[10px] text-zinc-400">{indicator.text} · Auto-backup every 60s</div>
              </div>
              <button
                type="button"
                data-testid="create-restore-point-btn"
                disabled={isCreatingPoint}
                onClick={() => void handleCreateRestorePoint()}
                className="px-2.5 py-1 rounded-lg bg-white text-zinc-950 hover:bg-zinc-200 text-[10px] font-bold transition-colors cursor-pointer disabled:opacity-50"
              >
                {isCreatingPoint ? 'Saving...' : '+ Checkpoint'}
              </button>
            </div>

            {pendingCount > 0 && connectionStatus !== 'offline' && (
              <button
                type="button"
                onClick={() => {
                  void storageService.retryPendingSync();
                  addToast?.('Syncing queued offline changes to cloud...', 'info');
                }}
                className="w-full py-1.5 px-2.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/35 text-amber-200 text-[10px] font-bold cursor-pointer"
              >
                Sync {pendingCount} Offline Change(s) Now
              </button>
            )}

            <div className="max-h-64 overflow-y-auto custom-scrollbar space-y-1.5">
              {restorePoints.length === 0 ? (
                <p className="text-[10px] text-zinc-500 py-4 text-center">
                  No restore points yet. Click + Checkpoint to save a 1-click visual rollback point.
                </p>
              ) : (
                restorePoints.map((pt) => (
                  <div
                    key={pt.id}
                    data-testid="version-timeline-item"
                    className="flex items-center gap-2.5 p-2 rounded-xl bg-white/[0.04] border border-white/10 hover:border-white/25 transition-colors"
                  >
                    {/* Visual Mini-Canvas Thumbnail */}
                    <div className="w-12 h-9 rounded-lg bg-black/50 border border-white/10 overflow-hidden shrink-0 flex items-center justify-center">
                      {pt.thumbnail ? (
                        <img
                          src={pt.thumbnail}
                          alt={pt.label}
                          data-testid="version-checkpoint-thumb"
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <Icons.Layers className="w-3.5 h-3.5 text-zinc-500" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-semibold text-white truncate">{pt.label}</div>
                      <div className="text-[9px] text-zinc-400 truncate">
                        {formatTimeAgo(pt.timestamp)} ·{' '}
                        {pt.source === 'cloud' ? 'Cloud' : pt.source === 'autosave' ? 'Auto-Save' : 'Local'}
                        {typeof pt.layerCount === 'number' ? ` · ${pt.layerCount}L` : ''}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleRestore(pt)}
                        className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[10px] font-bold cursor-pointer"
                      >
                        Restore
                      </button>
                      {pt.source !== 'cloud' && (
                        <button
                          type="button"
                          onClick={() => handleDeletePoint(pt.id)}
                          title="Remove local checkpoint"
                          aria-label="Remove checkpoint"
                          className="p-1 rounded-md text-zinc-500 hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
                        >
                          <Icons.Trash className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    );
  }
);
SaveStatusAndHistoryMenu.displayName = 'SaveStatusAndHistoryMenu';
