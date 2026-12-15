/**
 * Enhanced error message utilities
 * Provides specific, actionable error messages for better UX
 */

export enum ErrorCode {
  QUOTA_EXCEEDED = 'QUOTA_EXCEEDED',
  NETWORK_ERROR = 'NETWORK_ERROR',
  MEMORY_ERROR = 'MEMORY_ERROR',
  INVALID_INPUT = 'INVALID_INPUT',
  FILE_TOO_LARGE = 'FILE_TOO_LARGE',
  UNSUPPORTED_FORMAT = 'UNSUPPORTED_FORMAT',
  PERMISSION_DENIED = 'PERMISSION_DENIED',
  TIMEOUT = 'TIMEOUT',
  RATE_LIMIT = 'RATE_LIMIT',
  CONTENT_POLICY = 'CONTENT_POLICY',
  UNKNOWN = 'UNKNOWN',
}

interface ErrorDetails {
  code: ErrorCode;
  message: string;
  suggestion: string;
  recoverable: boolean;
}

/** Extract normalized text from Error instances, strings, or structured API error objects. */
function extractErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return `${error.name} ${error.message}`.toLowerCase();
  }
  if (typeof error === 'object' && error !== null) {
    const rec = error as Record<string, unknown>;
    const nested = rec.error && typeof rec.error === 'object' ? (rec.error as Record<string, unknown>) : null;
    const fields = [
      rec.name,
      rec.message,
      rec.error,
      rec.code,
      rec.status,
      rec.statusCode,
      nested?.message,
      nested?.code,
    ];
    const text = fields.filter((v): v is string | number => typeof v === 'string' || typeof v === 'number').join(' ');
    if (text) {
      return text.toLowerCase();
    }
  }
  return String(error).toLowerCase();
}

/**
 * Parse error and return user-friendly message with actionable suggestions
 */
export function getErrorDetails(error: Error | unknown): ErrorDetails {
  const errorMessage = extractErrorMessage(error);

  // Credit exhaustion and storage quota errors
  if (/\b402\b|insufficient credits|out of credits/.test(errorMessage)) {
    return {
      code: ErrorCode.QUOTA_EXCEEDED,
      message: 'Not enough credits',
      suggestion: 'Upgrade your plan or add more credits to continue.',
      recoverable: true,
    };
  }

  if (errorMessage.includes('quota') || errorMessage.includes('storage')) {
    return {
      code: ErrorCode.QUOTA_EXCEEDED,
      message: 'Storage limit reached',
      suggestion: 'Try deleting old projects or reducing canvas size.',
      recoverable: true,
    };
  }

  if (/too large|max size|file size|payload|\b413\b/.test(errorMessage)) {
    return {
      code: ErrorCode.FILE_TOO_LARGE,
      message: 'File size too large',
      suggestion: 'Try reducing canvas size, quality, or use a different format.',
      recoverable: true,
    };
  }

  if (/timeout|timed out|abort|\b504\b/.test(errorMessage)) {
    return {
      code: ErrorCode.TIMEOUT,
      message: 'Operation timed out',
      suggestion: 'The operation took too long. Try again or reduce complexity.',
      recoverable: true,
    };
  }

  // Memory errors
  if (errorMessage.includes('memory') || errorMessage.includes('heap')) {
    return {
      code: ErrorCode.MEMORY_ERROR,
      message: 'Not enough memory',
      suggestion: 'Try closing other tabs, reducing canvas size, or using fewer layers.',
      recoverable: true,
    };
  }

  // Format errors
  if (errorMessage.includes('format') || errorMessage.includes('unsupported')) {
    return {
      code: ErrorCode.UNSUPPORTED_FORMAT,
      message: 'Unsupported file format',
      suggestion: 'Try using PNG, JPEG, or WEBP format instead.',
      recoverable: true,
    };
  }

  // Authentication required (401) — never expose internal .env instructions to end users
  if (/\b401\b|authentication required|unauthorized/.test(errorMessage)) {
    return {
      code: ErrorCode.PERMISSION_DENIED,
      message: 'Sign in required',
      suggestion: 'Please sign in with Google or email to run AI studio tools.',
      recoverable: true,
    };
  }

  // Provider configuration errors
  if (/api[_\s]?key|openrouter_api_key|gemini_api_key|\.env\.local/.test(errorMessage)) {
    return {
      code: ErrorCode.PERMISSION_DENIED,
      message: 'AI service is temporarily unavailable',
      suggestion: 'Please try again shortly or contact support if this persists.',
      recoverable: true,
    };
  }

  // Input validation errors
  if (errorMessage.includes('invalid') || errorMessage.includes('validation')) {
    return {
      code: ErrorCode.INVALID_INPUT,
      message: 'Invalid input',
      suggestion: 'Please check your input and try again.',
      recoverable: true,
    };
  }

  // Rate limit errors
  if (/\b429\b|too many requests|rate limit/.test(errorMessage)) {
    return {
      code: ErrorCode.RATE_LIMIT,
      message: 'Too many requests',
      suggestion: 'Please wait a moment before trying again.',
      recoverable: true,
    };
  }

  // Content policy errors
  if (/safety|content policy|nsfw|moderation/.test(errorMessage)) {
    return {
      code: ErrorCode.CONTENT_POLICY,
      message: 'Content policy violation',
      suggestion: 'Your request was blocked by the safety filter. Try modifying your prompt or image.',
      recoverable: true,
    };
  }

  // Stale lazy-chunk / deploy update errors must never masquerade as offline network errors
  if (
    /failed to fetch dynamically imported module|importing a module script failed|chunkloaderror|loading chunk .* failed|error loading dynamically imported module|unable to preload css|expected a javascript module script/.test(
      errorMessage
    )
  ) {
    return {
      code: ErrorCode.NETWORK_ERROR,
      message: 'New studio version available',
      suggestion: 'Kreathief was just updated. Click Clear Cache & Reload to load the latest version.',
      recoverable: true,
    };
  }

  // Network and permission checks follow policy/rate-limit/timeout so safety blocks, 429s, and aborts match first
  if (
    /(?:network\s?error|network\s+request\s+failed|failed to fetch|fetch\s+failed|load failed|err_network|err_internet_disconnected|connection\s+(?:refused|reset|failed|lost|closed)|offline|\b50[23]\b)/.test(
      errorMessage
    )
  ) {
    return {
      code: ErrorCode.NETWORK_ERROR,
      message: 'Network connection error',
      suggestion: 'Check your internet connection and try again.',
      recoverable: true,
    };
  }

  if (errorMessage.includes('permission') || errorMessage.includes('denied') || errorMessage.includes('blocked')) {
    return {
      code: ErrorCode.PERMISSION_DENIED,
      message: 'Permission denied',
      suggestion: 'Please grant the necessary permissions in your browser settings.',
      recoverable: true,
    };
  }

  // Unknown error
  return {
    code: ErrorCode.UNKNOWN,
    message: 'An unexpected error occurred',
    suggestion: 'Please try again. If the problem persists, contact support.',
    recoverable: false,
  };
}

/**
 * Get error message for AI generation operations
 */
export function getAIErrorMessage(error: Error | unknown): string {
  const details = getErrorDetails(error);

  if (details.code === ErrorCode.NETWORK_ERROR) {
    return 'AI generation failed: Network error. Check your connection and try again.';
  }

  if (details.code === ErrorCode.TIMEOUT) {
    return 'AI generation timed out. Try a simpler prompt or try again later.';
  }

  if (details.code === ErrorCode.QUOTA_EXCEEDED) {
    return 'AI generation limit reached. Please upgrade your plan or try again later.';
  }

  if (details.code === ErrorCode.RATE_LIMIT) {
    return 'AI generation failed: Too many requests. Please wait a moment and try again.';
  }

  if (details.code === ErrorCode.CONTENT_POLICY) {
    return 'AI generation blocked: Your prompt or image triggered the safety filter. Please modify it and try again.';
  }

  return `AI generation failed: ${details.message}. ${details.suggestion}`;
}
