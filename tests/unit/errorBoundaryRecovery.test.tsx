import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { ErrorBoundary, isChunkLoadError } from '../../components/ErrorBoundary';

const ThrowChunkError: React.FC = () => {
  throw new Error('Failed to fetch dynamically imported module: https://kreathief.com/assets/Editor-OLDHASH.js');
};

describe('ErrorBoundary production crash & stale-chunk recovery', () => {
  const originalLocation = window.location;

  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    sessionStorage.clear();
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(window, 'location', {
      configurable: true,
      writable: true,
      value: originalLocation,
    });
  });

  it('detects dynamic import and chunk load failures accurately', () => {
    expect(isChunkLoadError(new Error('Failed to fetch dynamically imported module: /assets/Editor.js'))).toBe(true);
    expect(isChunkLoadError(new Error('Importing a module script failed.'))).toBe(true);
    expect(isChunkLoadError(new Error('ChunkLoadError: Loading chunk 12 failed'))).toBe(true);
    expect(isChunkLoadError(new Error('Normal validation failure'))).toBe(false);
  });

  it('triggers a single guarded reload on stale chunk errors and shows friendly update fallback if reload already ran', async () => {
    const reloadMock = vi.fn();
    Object.defineProperty(window, 'location', {
      configurable: true,
      writable: true,
      value: { ...originalLocation, reload: reloadMock },
    });

    // First stale-chunk error renders a quiet BrandLoader and triggers a single guarded reload
    const { unmount } = render(
      <ErrorBoundary componentName="Studio" variant="fullscreen">
        <ThrowChunkError />
      </ErrorBoundary>
    );
    await waitFor(() => {
      expect(reloadMock).toHaveBeenCalledTimes(1);
    });
    expect(screen.queryByText('New Studio Version Available')).toBeNull();
    unmount();

    // Second stale-chunk error within 60s MUST NOT trigger an infinite reload loop
    reloadMock.mockClear();
    render(
      <ErrorBoundary componentName="Studio" variant="fullscreen">
        <ThrowChunkError />
      </ErrorBoundary>
    );
    expect(reloadMock).not.toHaveBeenCalled();
    expect(screen.getByText('New Studio Version Available')).toBeTruthy();
  });
});
