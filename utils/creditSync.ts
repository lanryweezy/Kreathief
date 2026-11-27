/**
 * Real-Time Client Credit Synchronization
 * Reads the `X-Credits-Remaining` header returned by Kreathief Edge API routes
 * (`/api/fal`, `/api/openrouter`) and immediately syncs the Zustand store so the
 * Studio credit counter never shows stale balances after AI generations.
 */

export function syncCreditsFromResponseHeaders(response: Pick<Response, 'headers'> | null | undefined): number | null {
  if (!response?.headers || typeof response.headers.get !== 'function') {
    return null;
  }

  const raw = response.headers.get('X-Credits-Remaining') ?? response.headers.get('x-credits-remaining');
  if (raw === null || raw === '') {
    return null;
  }

  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return null;
  }

  const remaining = Math.floor(parsed);

  // Lazy import avoids any circular dependency between services and store
  import('../store/useStore')
    .then(({ useStore }) => {
      useStore.setState({ credits: remaining } as any);
    })
    .catch(() => {});

  if (typeof window !== 'undefined' && typeof CustomEvent !== 'undefined') {
    window.dispatchEvent(new CustomEvent('kreathief:credits-updated', { detail: { remaining } }));
  }

  return remaining;
}
