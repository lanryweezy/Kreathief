import { describe, it, expect } from 'vitest';
import { getErrorDetails, getAIErrorMessage, ErrorCode } from '../../../utils/errorMessages';

describe('errorMessages', () => {
  describe('getErrorDetails', () => {
    it('categorizes quota exceeded errors', () => {
      const result = getErrorDetails(new Error('Local storage quota exceeded'));
      expect(result.code).toBe(ErrorCode.QUOTA_EXCEEDED);
      expect(result.recoverable).toBe(true);
    });

    it('categorizes network errors', () => {
      const result = getErrorDetails(new Error('Failed to fetch'));
      expect(result.code).toBe(ErrorCode.NETWORK_ERROR);
    });

    it('handles string errors', () => {
      const result = getErrorDetails('Operation timed out');
      expect(result.code).toBe(ErrorCode.TIMEOUT);
    });

    it('returns UNKNOWN for unhandled errors', () => {
      const result = getErrorDetails(new Error('Something weird happened'));
      expect(result.code).toBe(ErrorCode.UNKNOWN);
      expect(result.recoverable).toBe(false);
    });

    it('categorizes memory errors', () => {
      const result = getErrorDetails(new Error('out of memory'));
      expect(result.code).toBe(ErrorCode.MEMORY_ERROR);
    });

    it('categorizes file too large errors', () => {
      const result = getErrorDetails(new Error('file is too large'));
      expect(result.code).toBe(ErrorCode.FILE_TOO_LARGE);
    });

    it('categorizes unsupported format errors', () => {
      const result = getErrorDetails(new Error('invalid format'));
      expect(result.code).toBe(ErrorCode.UNSUPPORTED_FORMAT);
    });

    it('categorizes invalid input errors', () => {
      const result = getErrorDetails(new Error('validation failed'));
      expect(result.code).toBe(ErrorCode.INVALID_INPUT);
    });

    it('categorizes permission denied errors', () => {
      const result = getErrorDetails(new Error('access blocked'));
      expect(result.code).toBe(ErrorCode.PERMISSION_DENIED);
    });

    it('extracts message, error, and status from structured API error objects', () => {
      expect(getErrorDetails({ error: 'Rate limit exceeded', status: 429 }).code).toBe(ErrorCode.RATE_LIMIT);
      expect(getErrorDetails({ error: { message: 'Request blocked by safety filter' } }).code).toBe(
        ErrorCode.CONTENT_POLICY
      );
    });

    it('prioritizes content policy over permission denied when safety messages say blocked', () => {
      expect(getErrorDetails(new Error('Request was blocked by safety filter')).code).toBe(ErrorCode.CONTENT_POLICY);
      expect(getErrorDetails(new Error('Blocked by moderation')).code).toBe(ErrorCode.CONTENT_POLICY);
      expect(getErrorDetails(new Error('access blocked')).code).toBe(ErrorCode.PERMISSION_DENIED);
    });

    it('treats credit exhaustion and 402 responses as QUOTA_EXCEEDED with credit guidance', () => {
      const result = getErrorDetails({ error: 'Insufficient credits', status: 402 });
      expect(result.code).toBe(ErrorCode.QUOTA_EXCEEDED);
      expect(result.message).toBe('Not enough credits');
      expect(result.recoverable).toBe(true);
    });

    it('categorizes AbortError, gateway timeout 504, offline, and 503 accurately', () => {
      const abortErr = Object.assign(new Error('The operation was aborted'), { name: 'AbortError' });
      expect(getErrorDetails(abortErr).code).toBe(ErrorCode.TIMEOUT);
      expect(getErrorDetails(new Error('Connection timed out')).code).toBe(ErrorCode.TIMEOUT);
      expect(getErrorDetails(new Error('504 Gateway Timeout')).code).toBe(ErrorCode.TIMEOUT);
      expect(getErrorDetails(new Error('Device is offline')).code).toBe(ErrorCode.NETWORK_ERROR);
      expect(getErrorDetails({ status: 503, message: 'Service unavailable' }).code).toBe(ErrorCode.NETWORK_ERROR);
    });

    it('avoids false FILE_TOO_LARGE classification on unrelated size messages', () => {
      expect(getErrorDetails(new Error('Invalid font size')).code).toBe(ErrorCode.INVALID_INPUT);
      expect(getErrorDetails(new Error('Failed to resize image: timed out')).code).toBe(ErrorCode.TIMEOUT);
      expect(getErrorDetails(new Error('HTTP 413 Payload Too Large')).code).toBe(ErrorCode.FILE_TOO_LARGE);
      expect(getErrorDetails(new Error('nsfw content detected')).code).toBe(ErrorCode.CONTENT_POLICY);
      expect(getErrorDetails(new Error('API returned 429')).code).toBe(ErrorCode.RATE_LIMIT);
    });
  });

  describe('getAIErrorMessage', () => {
    it('returns specific message for network errors', () => {
      const msg = getAIErrorMessage(new Error('Network error'));
      expect(msg).toContain('Network error. Check your connection');
    });

    it('returns specific message for timeouts', () => {
      const msg = getAIErrorMessage(new Error('timeout'));
      expect(msg).toContain('timed out');
    });

    it('returns specific message for quota exceeded', () => {
      const msg = getAIErrorMessage(new Error('quota exceeded'));
      expect(msg).toContain('limit reached');
      expect(getAIErrorMessage({ error: 'Insufficient credits', status: 402 })).toContain('limit reached');
    });

    it('returns generic message with suggestion for unknown errors', () => {
      const msg = getAIErrorMessage(new Error('Random AI failure'));
      expect(msg).toContain('AI generation failed: An unexpected error occurred');
      expect(msg).toContain('If the problem persists');
    });
  });
});
