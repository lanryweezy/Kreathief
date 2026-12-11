/**
 * Error Handling Utilities
 * Centralized error handling with proper logging and user feedback
 */

import { log } from './log';

type ErrorContext = {
  component?: string;
  action?: string;
  userId?: string;
  projectId?: string;
  [key: string]: any;
};

/**
 * Logs an error with context information
 */
export const logError = (error: unknown, context: ErrorContext = {}): void => {
  const appError = error instanceof Error ? error : new Error(String(error));

  const errorInfo = {
    message: appError.message,
    stack: appError.stack,
    context,
    timestamp: new Date().toISOString(),
    url: typeof window !== 'undefined' ? window.location.href : '',
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
  };

  // Always log to console in development
  if (import.meta.env.DEV) {
    log.error('[App Error]', errorInfo);
  }

  // In production, lazy-load Sentry only when DSN is configured so the 494KB SDK stays off the critical path
  if (import.meta.env.PROD) {
    if (import.meta.env.VITE_SENTRY_DSN) {
      void import('@sentry/react')
        .then((Sentry) => {
          Sentry.captureException(appError, { extra: context });
        })
        .catch(() => {
          // Ignore telemetry load failures
        });
    } else if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      // Fallback to basic logging endpoint if Sentry is not configured
      try {
        navigator.sendBeacon('/api/error-log', JSON.stringify(errorInfo));
      } catch (e) {
        // Fallback failed, error is lost
        log.error('[Error Logging Failed]', e);
      }
    }
  }
};

/**
 * Checks if an error is retryable
 */
export const isRetryableError = (error: unknown): boolean => {
  if (error instanceof TypeError && error.message.includes('fetch')) {
    return true;
  }

  if (error instanceof Error) {
    return ['NetworkError', 'TimeoutError', 'AbortError', 'QuotaExceededError'].includes(error.name);
  }

  return false;
};

/**
 * Retry utility with exponential backoff.
 * `maxRetries` counts RETRIES after the first attempt — the task always runs
 * at least once (maxRetries = 0 means a single attempt, never zero).
 */
export const retryWithBackoff = async <T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  baseDelay: number = 1000
): Promise<T> => {
  let lastError: unknown;
  const attempts = Math.max(1, maxRetries + 1);

  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;

      if (!isRetryableError(error) || attempt === attempts - 1) {
        break;
      }

      // Exponential backoff with jitter
      const delay = baseDelay * Math.pow(2, attempt) + Math.random() * 1000;
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  throw lastError;
};

/**
 * Safely parses a JSON string, returning a fallback value if parsing fails.
 * Useful for handling raw LLM outputs which may occasionally be malformed.
 */
export const safeParseJSON = <T>(text: string, fallback: T): T => {
  if (!text || typeof text !== 'string') {
    return fallback;
  }
  const trimmed = text.trim();
  const stripped = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(stripped) as T;
  } catch {
    // Attempt extracting the outermost JSON object or array if prose surrounded it
    const firstObj = stripped.indexOf('{');
    const firstArr = stripped.indexOf('[');
    let start = -1;
    let end = -1;
    if (firstArr !== -1 && (firstObj === -1 || firstArr < firstObj)) {
      start = firstArr;
      end = stripped.lastIndexOf(']');
    } else if (firstObj !== -1) {
      start = firstObj;
      end = stripped.lastIndexOf('}');
    }
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(stripped.slice(start, end + 1)) as T;
      } catch (innerErr) {
        logError(innerErr, { action: 'parse JSON output', text: stripped.substring(0, 100) });
        return fallback;
      }
    }
    logError(new Error('Invalid JSON payload'), { action: 'parse JSON output', text: stripped.substring(0, 100) });
    return fallback;
  }
};
