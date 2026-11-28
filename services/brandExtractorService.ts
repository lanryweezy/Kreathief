import {
  type ExtractedBrandKitData,
  isSafePublicBrandUrl,
  parseBrandTokensFromHtml,
  parseBrandTokensFromText,
} from '../utils/brandExtractParser';

export { type ExtractedBrandKitData, isSafePublicBrandUrl, parseBrandTokensFromHtml, parseBrandTokensFromText };

function decodePdfLiteralString(raw: string): string {
  return raw
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\r')
    .replace(/\\t/g, '\t')
    .replace(/\\\(/g, '(')
    .replace(/\\\)/g, ')')
    .replace(/\\\\/g, '\\');
}

function decodePdfHexString(rawHex: string): string {
  const hex = rawHex.replace(/\s+/g, '');
  if (hex.length < 2 || hex.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(hex)) {
    return '';
  }
  const bytes: number[] = [];
  for (let i = 0; i < hex.length; i += 2) {
    bytes.push(parseInt(hex.slice(i, i + 2), 16));
  }
  const looksUtf16Be = bytes.length >= 4 && bytes.length % 2 === 0 && bytes.every((b, idx) => idx % 2 === 1 || b === 0);
  if (looksUtf16Be) {
    let out = '';
    for (let i = 0; i < bytes.length; i += 2) {
      const code = (bytes[i] << 8) | bytes[i + 1];
      if (code >= 32 && code !== 127) {
        out += String.fromCharCode(code);
      }
    }
    return out;
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(new Uint8Array(bytes));
}

function extractTextOperatorsFromStream(content: string): string[] {
  const parts: string[] = [];
  const tjLiteralRegex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj/g;
  let m: RegExpExecArray | null;
  while ((m = tjLiteralRegex.exec(content)) !== null) {
    parts.push(decodePdfLiteralString(m[1]));
  }
  const tjHexRegex = /<([0-9a-fA-F\s]+)>\s*Tj/g;
  while ((m = tjHexRegex.exec(content)) !== null) {
    const decoded = decodePdfHexString(m[1]);
    if (decoded) {
      parts.push(decoded);
    }
  }
  const tjArrayRegex = /\[([^\]]+)\]\s*TJ/g;
  while ((m = tjArrayRegex.exec(content)) !== null) {
    const inner = m[1];
    const tokenRegex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)|<([0-9a-fA-F\s]+)>/g;
    let sm: RegExpExecArray | null;
    let line = '';
    while ((sm = tokenRegex.exec(inner)) !== null) {
      if (sm[1] !== undefined) {
        line += decodePdfLiteralString(sm[1]);
      } else if (sm[2] !== undefined) {
        line += decodePdfHexString(sm[2]);
      }
    }
    if (line.trim()) {
      parts.push(line);
    }
  }
  return parts;
}

async function tryInflateBytes(compressed: Uint8Array): Promise<Uint8Array | null> {
  if (typeof DecompressionStream === 'undefined') {
    return null;
  }
  for (const format of ['deflate', 'deflate-raw'] as const) {
    try {
      const ds = new DecompressionStream(format);
      const copy = new Uint8Array(compressed);
      const stream = new Blob([copy.buffer]).stream().pipeThrough(ds);
      const buf = await new Response(stream).arrayBuffer();
      return new Uint8Array(buf);
    } catch {
      // Try next deflate framing
    }
  }
  return null;
}

export async function extractTextFromPdfBytes(bytes: Uint8Array): Promise<string> {
  const chunks: string[] = [];
  try {
    const { PDFDocument, PDFRawStream, decodePDFRawStream } = await import('pdf-lib');
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
    const title = doc.getTitle();
    const subject = doc.getSubject();
    const keywords = doc.getKeywords();
    if (title) {
      chunks.push(`Brand Name: ${title}`);
    }
    if (subject) {
      chunks.push(subject);
    }
    if (keywords) {
      chunks.push(keywords);
    }
    for (const [, obj] of doc.context.enumerateIndirectObjects()) {
      if (obj instanceof PDFRawStream) {
        try {
          const decodedBytes = decodePDFRawStream(obj).decode();
          const streamText = new TextDecoder('latin1').decode(decodedBytes);
          chunks.push(...extractTextOperatorsFromStream(streamText));
        } catch {
          // Skip non-text binary streams (e.g., fonts or ICC profiles)
        }
      }
    }
  } catch {
    // Non-fatal if metadata/object tree fails; fall back to raw byte scan below
  }

  const latinText = new TextDecoder('latin1').decode(bytes);
  chunks.push(...extractTextOperatorsFromStream(latinText));

  // Fallback deflate scan for malformed/partial PDFs where PDFDocument.load did not walk streams
  if (chunks.length <= 3) {
    let searchPos = 0;
    while (searchPos < latinText.length) {
      const streamIdx = latinText.indexOf('stream', searchPos);
      if (streamIdx === -1) {
        break;
      }
      let dataStart = streamIdx + 6;
      if (latinText[dataStart] === '\r' && latinText[dataStart + 1] === '\n') {
        dataStart += 2;
      } else if (latinText[dataStart] === '\n' || latinText[dataStart] === '\r') {
        dataStart += 1;
      }
      const endIdx = latinText.indexOf('endstream', dataStart);
      if (endIdx === -1) {
        break;
      }
      let dataEnd = endIdx;
      if (latinText[dataEnd - 1] === '\n') {
        dataEnd--;
      }
      if (latinText[dataEnd - 1] === '\r') {
        dataEnd--;
      }
      if (dataEnd > dataStart && dataEnd - dataStart < 2_000_000) {
        const slice = bytes.subarray(dataStart, dataEnd);
        const inflated = await tryInflateBytes(slice);
        if (inflated) {
          const decoded = new TextDecoder('utf-8', { fatal: false }).decode(inflated);
          chunks.push(...extractTextOperatorsFromStream(decoded));
        }
      }
      searchPos = endIdx + 9;
    }
  }

  return chunks.join('\n').trim();
}

export async function extractBrandKitFromUrl(rawUrl: string): Promise<ExtractedBrandKitData> {
  const check = isSafePublicBrandUrl(rawUrl);
  if (!check.safe || !check.normalizedUrl || !check.domain) {
    throw new Error(check.reason || 'Invalid website URL.');
  }

  try {
    const { authFetch } = await import('../utils/authFetch');
    const res = await authFetch('/api/brand-extract', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: check.normalizedUrl }),
    });
    if (res.ok) {
      const data = (await res.json()) as ExtractedBrandKitData;
      if (data && Array.isArray(data.colors) && data.colors.length > 0) {
        return data;
      }
    }
  } catch {
    // Fall back to curated Logo.dev lookup below
  }

  const { fetchBrandKitFromDomain } = await import('./logoDevService');
  const fallback = await fetchBrandKitFromDomain(check.domain);
  return {
    name: fallback.name,
    domain: check.domain,
    logoUrl: fallback.logoUrl,
    colors: fallback.colors,
    fonts: fallback.fonts,
    forbiddenWords: [],
    forbiddenColors: [],
    source: 'url',
  };
}

export async function extractBrandKitFromPdf(file: File): Promise<ExtractedBrandKitData> {
  const buf = await file.arrayBuffer();
  const text = await extractTextFromPdfBytes(new Uint8Array(buf));
  const fallbackName =
    file.name
      .replace(/\.pdf$/i, '')
      .replace(/[_-]+/g, ' ')
      .trim() || 'Brand Guidelines';
  return parseBrandTokensFromText(text || fallbackName, fallbackName, { source: 'pdf' });
}
