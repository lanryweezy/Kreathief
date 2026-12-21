import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Icons } from '../../constants';
import { useStore } from '../../store/useStore';
import { storageService, type ConnectionStatus } from '../../services/storageService';
import type { Artboard, HistoryState } from '../../types';

export interface RestorePointItem {
  id: string;
  label: string;
  timestamp: number;
  state: HistoryState;
  source: 'cloud' | 'local';
}

const LOCAL_RESTORE_PREFIX = 'kreathief_restore_points_v1_';
const MAX_LOCAL_RESTORE_POINTS = 15;

export function readLocalRestorePoints(projectId: string): RestorePointItem[] {
  if (typeof window === 'undefined' || !window.localStorage) {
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

export function saveLocalRestorePoint(
  projectId: string,
  state: HistoryState,
  label = 'Manual Restore Point'
): RestorePointItem {
  const item: RestorePointItem = {
    id: `rp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    label,
    timestamp: Date.now(),
    state: structuredClone(state),
    source: 'local',
  };
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const existing = readLocalRestorePoints(projectId);
      const next = [item, ...existing].slice(0, MAX_LOCAL_RESTORE_POINTS);
      window.localStorage.setItem(`${LOCAL_RESTORE_PREFIX}${projectId}`, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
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

    const loadPoints = useCallback(async () => {
      const localPoints = readLocalRestorePoints(projectId);
      let cloudPoints: RestorePointItem[] = [];
      try {
        const versions = await storageService.getVersions(projectId, 12);
        cloudPoints = versions.map((v) => ({
          id: v.id,
          label: 'Cloud Snapshot',
          timestamp: v.timestamp,
          state: v.state,
          source: 'cloud' as const,
        }));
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
        saveLocalRestorePoint(projectId, snapshot, 'Checkpoint');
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
          title={`${tooltip} — Click for 1-click Version History & Restore Points`}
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
            className="absolute right-0 sm:left-0 top-full mt-2 w-72 rounded-2xl bg-[#101116]/95 backdrop-blur-2xl border border-white/15 shadow-2xl p-3 z-[220] space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-bold text-white">Save &amp; Restore Points</div>
                <div className="text-[10px] text-zinc-400">{indicator.text}</div>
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

            <div className="max-h-52 overflow-y-auto custom-scrollbar space-y-1.5">
              {restorePoints.length === 0 ? (
                <p className="text-[10px] text-zinc-500 py-3 text-center">
                  No restore points yet. Click + Checkpoint to save a 1-click rollback point.
                </p>
              ) : (
                restorePoints.map((pt) => (
                  <div
                    key={pt.id}
                    className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-white/[0.04] border border-white/10 hover:border-white/20"
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold text-white truncate">{pt.label}</div>
                      <div className="text-[9px] text-zinc-400">
                        {formatTimeAgo(pt.timestamp)} · {pt.source === 'cloud' ? 'Cloud' : 'Offline Backup'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRestore(pt)}
                      className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[10px] font-bold shrink-0 cursor-pointer"
                    >
                      Restore
                    </button>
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
