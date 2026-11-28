/**
 * Real-Time Client Credit Synchronization
 * Reads the `X-Credits-Remaining` header returned by Kreathief Edge API routes
 * (`/api/fal`, `/api/openrouter`) and immediately syncs the Zustand store so the
 * Studio credit counter never shows stale balances after AI generations.
 */

export interface InsufficientCreditsDetail {
  remaining: number;
  required?: number;
  reason?: string;
}

export function emitInsufficientCreditsEvent(detail?: Partial<InsufficientCreditsDetail>): void {
  if (typeof window !== 'undefined' && typeof CustomEvent !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('kreathief:insufficient-credits', {
        detail: {
          remaining: detail?.remaining ?? 0,
          required: detail?.required,
          reason: detail?.reason,
        },
      })
    );
  }
}

export function syncCreditsFromResponseHeaders(
  response: (Pick<Response, 'headers'> & { status?: number }) | null | undefined
): number | null {
  if (!response?.headers || typeof response.headers.get !== 'function') {
    return null;
  }

  const raw = response.headers.get('X-Credits-Remaining') ?? response.headers.get('x-credits-remaining');
  let remaining: number | null = null;
  if (raw !== null && raw !== '') {
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed >= 0) {
      remaining = Math.floor(parsed);
      import('../store/useStore')
        .then(({ useStore }) => {
          useStore.setState({ credits: remaining } as any);
        })
        .catch(() => {});

      if (typeof window !== 'undefined' && typeof CustomEvent !== 'undefined') {
        window.dispatchEvent(new CustomEvent('kreathief:credits-updated', { detail: { remaining } }));
      }
    }
  }

  if (response.status === 402) {
    emitInsufficientCreditsEvent({ remaining: remaining ?? 0 });
  }

  return remaining;
}
