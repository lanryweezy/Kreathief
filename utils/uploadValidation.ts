export type ValidatedUploadKind = 'image' | 'font' | 'psd';

export interface UploadValidationResult {
  valid: boolean;
  detectedType: string | null;
  width?: number;
  height?: number;
  error?: string;
}

export const MAX_IMAGE_BYTES = 25 * 1024 * 1024;
export const MAX_FONT_BYTES = 10 * 1024 * 1024;
export const MAX_PSD_BYTES = 100 * 1024 * 1024;
export const MAX_IMAGE_DIMENSION = 16384;
export const MAX_IMAGE_PIXELS = 100_000_000;

const DANGEROUS_SVG_PATTERNS = [/<script[\s>]/i, /\son[a-z]+\s*=/i, /javascript:/i, /<foreignObject[\s>]/i];

function startsWithBytes(bytes: Uint8Array, prefix: number[], offset = 0): boolean {
  if (bytes.length < offset + prefix.length) {
    return false;
  }
  for (let i = 0; i < prefix.length; i++) {
    if (bytes[offset + i] !== prefix[i]) {
      return false;
    }
  }
  return true;
}

function readUint16BE(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] << 8) | bytes[offset + 1];
}

function readUint32BE(bytes: Uint8Array, offset: number): number {
  return ((bytes[offset] << 24) | (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3]) >>> 0;
}

function readUint16LE(bytes: Uint8Array, offset: number): number {
  return bytes[offset] | (bytes[offset + 1] << 8);
}

function parsePngDimensions(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length < 24) {
    return null;
  }
  return {
    width: readUint32BE(bytes, 16),
    height: readUint32BE(bytes, 20),
  };
}

function parseGifDimensions(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length < 10) {
    return null;
  }
  return {
    width: readUint16LE(bytes, 6),
    height: readUint16LE(bytes, 8),
  };
}

function parseJpegDimensions(bytes: Uint8Array): { width: number; height: number } | null {
  let offset = 2;
  while (offset + 4 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = bytes[offset + 1];
    if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }
    const segmentLength = readUint16BE(bytes, offset + 2);
    if (segmentLength < 2 || offset + 2 + segmentLength > bytes.length) {
      break;
    }
    // SOF0..SOF3, SOF5..SOF7, SOF9..SOF11, SOF13..SOF15
    if (
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf)
    ) {
      if (offset + 9 <= bytes.length) {
        return {
          height: readUint16BE(bytes, offset + 5),
          width: readUint16BE(bytes, offset + 7),
        };
      }
      break;
    }
    offset += 2 + segmentLength;
  }
  return null;
}

function checkDimensions(width?: number, height?: number): string | null {
  if (!width || !height) {
    return null;
  }
  if (width > MAX_IMAGE_DIMENSION || height > MAX_IMAGE_DIMENSION) {
    return `Image dimensions (${width}x${height}) exceed maximum allowed ${MAX_IMAGE_DIMENSION}px.`;
  }
  if (width * height > MAX_IMAGE_PIXELS) {
    return `Image pixel count (${width}x${height}) exceeds ${MAX_IMAGE_PIXELS.toLocaleString()} pixel safety cap.`;
  }
  return null;
}

/**
 * Validate uploaded bytes by magic signature, size cap, SVG XSS patterns, and dimension bomb bounds.
 */
export function validateUploadBytes(
  bytes: Uint8Array,
  options: { fileName?: string; mimeType?: string; expectedKind?: ValidatedUploadKind } = {}
): UploadValidationResult {
  const { fileName = '', mimeType = '', expectedKind } = options;
  const lowerName = fileName.toLowerCase();

  if (!bytes || bytes.length === 0) {
    return { valid: false, detectedType: null, error: 'Upload is empty.' };
  }

  // Reject SVG XSS vectors early
  const headText = new TextDecoder('utf-8', { fatal: false }).decode(bytes.subarray(0, Math.min(bytes.length, 8192)));
  const looksLikeSvg =
    mimeType === 'image/svg+xml' || lowerName.endsWith('.svg') || /^\s*(?:<\?xml[^>]*>\s*)?<svg[\s>]/i.test(headText);

  if (looksLikeSvg) {
    if (expectedKind && expectedKind !== 'image') {
      return { valid: false, detectedType: 'image/svg+xml', error: 'Unexpected SVG payload.' };
    }
    const fullText = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    for (const pattern of DANGEROUS_SVG_PATTERNS) {
      if (pattern.test(fullText)) {
        return {
          valid: false,
          detectedType: 'image/svg+xml',
          error: 'SVG contains disallowed active script or event handler markup.',
        };
      }
    }
    if (bytes.length > MAX_IMAGE_BYTES) {
      return { valid: false, detectedType: 'image/svg+xml', error: 'SVG exceeds 25 MB upload limit.' };
    }
    return { valid: true, detectedType: 'image/svg+xml' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (startsWithBytes(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    if (expectedKind && expectedKind !== 'image') {
      return { valid: false, detectedType: 'image/png', error: 'Expected a different file type, received PNG.' };
    }
    if (bytes.length > MAX_IMAGE_BYTES) {
      return { valid: false, detectedType: 'image/png', error: 'PNG exceeds 25 MB upload limit.' };
    }
    const dims = parsePngDimensions(bytes);
    const dimError = checkDimensions(dims?.width, dims?.height);
    if (dimError) {
      return { valid: false, detectedType: 'image/png', width: dims?.width, height: dims?.height, error: dimError };
    }
    return { valid: true, detectedType: 'image/png', width: dims?.width, height: dims?.height };
  }

  // JPEG: FF D8 FF
  if (startsWithBytes(bytes, [0xff, 0xd8, 0xff])) {
    if (expectedKind && expectedKind !== 'image') {
      return { valid: false, detectedType: 'image/jpeg', error: 'Expected a different file type, received JPEG.' };
    }
    if (bytes.length > MAX_IMAGE_BYTES) {
      return { valid: false, detectedType: 'image/jpeg', error: 'JPEG exceeds 25 MB upload limit.' };
    }
    const dims = parseJpegDimensions(bytes);
    const dimError = checkDimensions(dims?.width, dims?.height);
    if (dimError) {
      return { valid: false, detectedType: 'image/jpeg', width: dims?.width, height: dims?.height, error: dimError };
    }
    return { valid: true, detectedType: 'image/jpeg', width: dims?.width, height: dims?.height };
  }

  // GIF: GIF87a / GIF89a
  if (
    startsWithBytes(bytes, [0x47, 0x49, 0x46, 0x38, 0x37, 0x61]) ||
    startsWithBytes(bytes, [0x47, 0x49, 0x46, 0x38, 0x39, 0x61])
  ) {
    if (expectedKind && expectedKind !== 'image') {
      return { valid: false, detectedType: 'image/gif', error: 'Expected a different file type, received GIF.' };
    }
    if (bytes.length > MAX_IMAGE_BYTES) {
      return { valid: false, detectedType: 'image/gif', error: 'GIF exceeds 25 MB upload limit.' };
    }
    const dims = parseGifDimensions(bytes);
    const dimError = checkDimensions(dims?.width, dims?.height);
    if (dimError) {
      return { valid: false, detectedType: 'image/gif', width: dims?.width, height: dims?.height, error: dimError };
    }
    return { valid: true, detectedType: 'image/gif', width: dims?.width, height: dims?.height };
  }

  // WebP: RIFF....WEBP
  if (startsWithBytes(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWithBytes(bytes, [0x57, 0x45, 0x42, 0x50], 8)) {
    if (expectedKind && expectedKind !== 'image') {
      return { valid: false, detectedType: 'image/webp', error: 'Expected a different file type, received WebP.' };
    }
    if (bytes.length > MAX_IMAGE_BYTES) {
      return { valid: false, detectedType: 'image/webp', error: 'WebP exceeds 25 MB upload limit.' };
    }
    return { valid: true, detectedType: 'image/webp' };
  }

  // PSD: 8BPS
  if (startsWithBytes(bytes, [0x38, 0x42, 0x50, 0x53])) {
    if (expectedKind && expectedKind !== 'psd') {
      return { valid: false, detectedType: 'image/vnd.adobe.photoshop', error: 'Unexpected PSD file.' };
    }
    if (bytes.length > MAX_PSD_BYTES) {
      return { valid: false, detectedType: 'image/vnd.adobe.photoshop', error: 'PSD exceeds 100 MB upload limit.' };
    }
    if (bytes.length >= 22) {
      const height = readUint32BE(bytes, 14);
      const width = readUint32BE(bytes, 18);
      const dimError = checkDimensions(width, height);
      if (dimError) {
        return { valid: false, detectedType: 'image/vnd.adobe.photoshop', width, height, error: dimError };
      }
      return { valid: true, detectedType: 'image/vnd.adobe.photoshop', width, height };
    }
    return { valid: true, detectedType: 'image/vnd.adobe.photoshop' };
  }

  // Fonts: TTF (00 01 00 00 or 'true'), OTF ('OTTO'), WOFF2 ('wOF2')
  const isTtf = startsWithBytes(bytes, [0x00, 0x01, 0x00, 0x00]) || startsWithBytes(bytes, [0x74, 0x72, 0x75, 0x65]);
  const isOtf = startsWithBytes(bytes, [0x4f, 0x54, 0x54, 0x4f]);
  const isWoff2 = startsWithBytes(bytes, [0x77, 0x4f, 0x46, 0x32]);

  if (isTtf || isOtf || isWoff2) {
    const fontMime = isWoff2 ? 'font/woff2' : isOtf ? 'font/otf' : 'font/ttf';
    if (expectedKind && expectedKind !== 'font') {
      return { valid: false, detectedType: fontMime, error: 'Unexpected font file.' };
    }
    if (bytes.length > MAX_FONT_BYTES) {
      return { valid: false, detectedType: fontMime, error: 'Font file exceeds 10 MB upload limit.' };
    }
    return { valid: true, detectedType: fontMime };
  }

  return {
    valid: false,
    detectedType: null,
    error: `Unsupported or unrecognized file signature${fileName ? ` for "${fileName}"` : ''}.`,
  };
}

export async function validateUploadFile(
  file: File,
  expectedKind?: ValidatedUploadKind
): Promise<UploadValidationResult> {
  const maxAllowed =
    expectedKind === 'psd' ? MAX_PSD_BYTES : expectedKind === 'font' ? MAX_FONT_BYTES : MAX_IMAGE_BYTES;
  if (file.size > maxAllowed) {
    return {
      valid: false,
      detectedType: null,
      error: `File "${file.name}" (${Math.round(file.size / (1024 * 1024))} MB) exceeds the upload size limit.`,
    };
  }
  const slice = file.slice(0, Math.min(file.size, 512 * 1024));
  const buffer = await slice.arrayBuffer();
  return validateUploadBytes(new Uint8Array(buffer), {
    fileName: file.name,
    mimeType: file.type,
    expectedKind,
  });
}
