import React from 'react';
import { Icons } from '../../constants';
import { storageService, type SyncConflictRecord } from '../../services/storageService';

/**
 * Non-blocking IndexedDB sync conflict banner.
 * Only surfaces when an explicit cloud-vs-local conflict needs user resolution.
 */
export const OfflineSyncBanner: React.FC = () => {
  const [conflict, setConflict] = React.useState<SyncConflictRecord | null>(() => storageService.getSyncConflict());

  React.useEffect(() => {
    const refresh = () => {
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

  if (!conflict) {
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
          {`Sync conflict on "${conflict.projectName || conflict.projectId}": choose version to keep.`}
        </span>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          data-testid="sync-conflict-keep-local"
          onClick={async () => {
            await storageService.resolveSyncConflict('keep_local');
            setConflict(storageService.getSyncConflict());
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
          }}
          className="px-2.5 py-1.5 min-h-[32px] rounded-lg bg-white/10 text-white font-semibold hover:bg-white/20 transition-colors"
        >
          Use Cloud
        </button>
      </div>
    </div>
  );
};
