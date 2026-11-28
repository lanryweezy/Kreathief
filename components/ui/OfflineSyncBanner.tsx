import React from 'react';
import { Icons } from '../../constants';
import { storageService, type ConnectionStatus, type SyncConflictRecord } from '../../services/storageService';

/**
 * Non-blocking offline & IndexedDB sync conflict banner.
 * Surfaces pending sync count, manual retry, and conflict resolution actions.
 */
export const OfflineSyncBanner: React.FC = () => {
  const [status, setStatus] = React.useState<ConnectionStatus>(() => storageService.getConnectionStatus());
  const [pendingCount, setPendingCount] = React.useState<number>(() => storageService.getPendingChangesCount());
  const [conflict, setConflict] = React.useState<SyncConflictRecord | null>(() => storageService.getSyncConflict());
  const [isRetrying, setIsRetrying] = React.useState(false);

  React.useEffect(() => {
    const refresh = () => {
      setStatus(navigator.onLine ? storageService.getConnectionStatus() : 'offline');
      setPendingCount(storageService.getPendingChangesCount());
      setConflict(storageService.getSyncConflict());
    };
    const unsub = storageService.onStatusChange(refresh);
    window.addEventListener('online', refresh);
    window.addEventListener('offline', refresh);
    return () => {
      unsub();
      window.removeEventListener('online', refresh);
      window.removeEventListener('offline', refresh);
    };
  }, []);

  const isOffline = status === 'offline' || (typeof navigator !== 'undefined' && !navigator.onLine);
  if (!isOffline && pendingCount === 0 && !conflict && status !== 'error') {
    return null;
  }

  return (
    <div
      data-testid="offline-sync-banner"
      role="status"
      className="fixed top-16 left-1/2 -translate-x-1/2 z-overlay w-[min(560px,calc(100vw-24px))] rounded-2xl bg-surface-dark-2/95 backdrop-blur-md border border-warning/40 px-4 py-2.5 shadow-elevated flex flex-wrap items-center justify-between gap-2 text-xs text-amber-100"
    >
      <div className="flex items-center gap-2 min-w-0">
        <Icons.AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
        <span className="truncate font-medium">
          {conflict
            ? `Sync conflict on "${conflict.projectName || conflict.projectId}": choose version to keep.`
            : isOffline
              ? `Offline mode — edits saved locally (${pendingCount} pending).`
              : `${pendingCount} local edit${pendingCount === 1 ? '' : 's'} waiting to sync to cloud.`}
        </span>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {conflict ? (
          <>
            <button
              type="button"
              data-testid="sync-conflict-keep-local"
              onClick={async () => {
                await storageService.resolveSyncConflict('keep_local');
                setConflict(storageService.getSyncConflict());
                setPendingCount(storageService.getPendingChangesCount());
              }}
              className="px-2.5 py-1.5 min-h-[32px] rounded-lg bg-amber-500 text-slate-950 font-bold hover:bg-amber-400 transition-colors"
            >
              Keep Local
            </button>
            <button
              type="button"
              data-testid="sync-conflict-use-cloud"
              onClick={async () => {
                await storageService.resolveSyncConflict('use_cloud');
                setConflict(storageService.getSyncConflict());
                setPendingCount(storageService.getPendingChangesCount());
              }}
              className="px-2.5 py-1.5 min-h-[32px] rounded-lg bg-white/10 text-white font-semibold hover:bg-white/20 transition-colors"
            >
              Use Cloud
            </button>
          </>
        ) : (
          !isOffline && (
            <button
              type="button"
              data-testid="retry-sync-btn"
              disabled={isRetrying}
              onClick={async () => {
                setIsRetrying(true);
                try {
                  await storageService.retryPendingSync();
                  setPendingCount(storageService.getPendingChangesCount());
                  setStatus(storageService.getConnectionStatus());
                } finally {
                  setIsRetrying(false);
                }
              }}
              className="px-2.5 py-1.5 min-h-[32px] rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/35 text-amber-100 font-bold transition-colors disabled:opacity-50"
            >
              {isRetrying ? 'Syncing...' : 'Retry Sync'}
            </button>
          )
        )}
      </div>
    </div>
  );
};
