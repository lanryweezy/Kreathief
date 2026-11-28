import React, { useEffect, useState } from 'react';

type Listener = (message: string) => void;
const listeners = new Set<Listener>();

/**
 * Emit a polite screen-reader announcement for canvas mutations and keyboard navigation.
 */
export function announceCanvasChange(message: string): void {
  if (!message) {
    return;
  }
  listeners.forEach((cb) => cb(message));
}

export const AriaLiveAnnouncer: React.FC = () => {
  const [announcement, setAnnouncement] = useState('');

  useEffect(() => {
    let clearTimer: ReturnType<typeof setTimeout> | null = null;
    const handler: Listener = (msg) => {
      setAnnouncement('');
      requestAnimationFrame(() => {
        setAnnouncement(msg);
      });
      if (clearTimer) {
        clearTimeout(clearTimer);
      }
      clearTimer = setTimeout(() => setAnnouncement(''), 3000);
    };
    listeners.add(handler);
    return () => {
      listeners.delete(handler);
      if (clearTimer) {
        clearTimeout(clearTimer);
      }
    };
  }, []);

  return (
    <div data-testid="aria-live-announcer" role="status" aria-live="polite" aria-atomic="true" className="sr-only">
      {announcement}
    </div>
  );
};
