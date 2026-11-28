import { Project } from '../types';
import { log } from './log';

function uint8ArrayToBase64Url(bytes: Uint8Array): string {
  const chunkSize = 8192;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...Array.from(slice));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToUint8Array(encoded: string): Uint8Array<ArrayBuffer> {
  let base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
  const padding = base64.length % 4;
  if (padding) {
    base64 += '='.repeat(4 - padding);
  }
  const binaryString = atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(binaryString.length));
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

/**
 * Serializes and compresses a Project into a shareable URL string.
 * Uses CompressionStream (GZIP) when stream APIs are available, falling back to UTF-8 Base64URL.
 */
export const generateShareLink = async (project: Project): Promise<string> => {
  try {
    const stateToShare = {
      id: project.id,
      name: project.name,
      state: project.state,
      v: 2,
    };

    const jsonString = JSON.stringify(stateToShare);
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://kreathief.com';
    const url = new URL('/editor', origin);

    const rawBlob = typeof Blob !== 'undefined' ? new Blob([jsonString]) : null;
    const canGzip =
      rawBlob !== null &&
      typeof rawBlob.stream === 'function' &&
      typeof CompressionStream !== 'undefined' &&
      typeof Response !== 'undefined';

    if (canGzip && rawBlob) {
      const stream = rawBlob.stream().pipeThrough(new CompressionStream('gzip'));
      const compressedBlob = await new Response(stream).blob();
      const buffer = await compressedBlob.arrayBuffer();
      url.searchParams.set('share', uint8ArrayToBase64Url(new Uint8Array(buffer)));
      url.searchParams.set('v', 'z1');
    } else {
      const utf8 = new TextEncoder().encode(jsonString);
      url.searchParams.set('share', uint8ArrayToBase64Url(utf8));
      url.searchParams.set('v', 'u1');
    }

    return url.toString();
  } catch (err) {
    log.error('Failed to generate share link:', err);
    throw new Error('Could not generate share link.');
  }
};

/**
 * Parses and decompresses a project from a URL share string.
 */
export const parseShareLink = async (currentUrl: string): Promise<Project | null> => {
  try {
    const url = new URL(currentUrl);
    const shareData = url.searchParams.get('share');
    const version = url.searchParams.get('v');

    if (!shareData) {
      return null;
    }

    let jsonString = '';

    if (version === 'z1' && typeof DecompressionStream !== 'undefined') {
      const bytes = base64UrlToUint8Array(shareData);
      const gzBlob = new Blob([bytes]);
      if (typeof gzBlob.stream === 'function') {
        const stream = gzBlob.stream().pipeThrough(new DecompressionStream('gzip'));
        const decompressedBlob = await new Response(stream).blob();
        jsonString = await decompressedBlob.text();
      } else {
        jsonString = await new Response(new Response(bytes).body!.pipeThrough(new DecompressionStream('gzip'))).text();
      }
    } else if (version === 'u1') {
      jsonString = new TextDecoder().decode(base64UrlToUint8Array(shareData));
    } else {
      jsonString = atob(shareData);
    }

    const data = JSON.parse(jsonString);

    return {
      id: typeof data.id === 'string' && data.id.trim() ? data.id : `shared_${Date.now()}`,
      name: data.name || 'Shared Design',
      updatedAt: Date.now(),
      state: data.state,
    } as Project;
  } catch (err) {
    log.error('Failed to parse share link:', err);
    return null;
  }
};
