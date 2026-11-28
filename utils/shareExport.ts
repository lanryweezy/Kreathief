import { downloadBlob } from '../services/exportService';

/**
 * Checks whether the browser supports sharing File objects via the Web Share API.
 */
export function canNativeShareFiles(): boolean {
  if (typeof navigator === 'undefined') {
    return false;
  }
  return typeof navigator.share === 'function';
}

/**
 * Shares an exported Blob directly to native apps (WhatsApp, Instagram, Files)
 * using navigator.share({ files }) when supported, falling back cleanly to downloadBlob.
 */
export async function shareOrDownloadBlob(
  blob: Blob,
  filename: string,
  title = 'Kreathief Design'
): Promise<{ shared: boolean; downloaded: boolean }> {
  const safeName = filename || 'kreathief-design.png';

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof File !== 'undefined') {
    const file = new File([blob], safeName, { type: blob.type || 'application/octet-stream' });
    const shareData: ShareData = {
      title,
      files: [file],
    };

    const canShareFiles = typeof navigator.canShare !== 'function' || navigator.canShare(shareData);

    if (canShareFiles) {
      try {
        await navigator.share(shareData);
        return { shared: true, downloaded: false };
      } catch (err: any) {
        // User cancelled share sheet — do not force an unexpected download
        if (err?.name === 'AbortError') {
          return { shared: false, downloaded: false };
        }
      }
    }
  }

  downloadBlob(blob, safeName);
  return { shared: false, downloaded: true };
}
