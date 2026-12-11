/**
 * Strips potentially dangerous XSS payloads from untrusted SVG markup (user uploads,
 * pasted clipboard SVGs, or AI-generated vector markup) while preserving valid
 * vector geometry, gradients, filters, clipPaths, and typography.
 */
export function sanitizeImportedSvg(svg: string): string {
  if (!svg || typeof svg !== 'string') {
    return '';
  }

  let safe = svg;

  // 1. Remove active/executable or embedding tags (paired and self-closing)
  const dangerousBlockTags = ['script', 'foreignObject', 'iframe', 'object', 'embed', 'applet'];
  for (const tag of dangerousBlockTags) {
    const pairedRe = new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}\\s*>`, 'gi');
    const selfClosingRe = new RegExp(`<${tag}\\b[^>]*\\/?>`, 'gi');
    safe = safe.replace(pairedRe, '').replace(selfClosingRe, '');
  }
  // Remove standalone dangerous void/metadata tags
  safe = safe.replace(/<(?:meta|base|link)\b[^>]*\/?>/gi, '');

  // 2. Strip inline event handler attributes (onload=, onclick=, onerror=, etc.)
  safe = safe.replace(/\s+on[a-zA-Z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');

  // 3. Neutralize javascript:, vbscript:, and data:text/html URIs in href/xlink:href/src/action/formaction
  safe = safe.replace(
    /\s+(?:xlink:)?(?:href|src|action|formaction)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi,
    (match, dqVal: string | undefined, sqVal: string | undefined) => {
      const rawVal = dqVal ?? sqVal ?? '';
      // Normalize whitespace & basic numeric entities before scheme inspection
      const decoded = rawVal
        .replace(/&#x([0-9a-f]+);?/gi, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)))
        .replace(/&#(\d+);?/g, (_, dec: string) => String.fromCharCode(parseInt(dec, 10)));
      const normalized = Array.from(decoded)
        .filter((ch) => ch.charCodeAt(0) > 32)
        .join('')
        .toLowerCase();
      if (
        normalized.startsWith('javascript:') ||
        normalized.startsWith('vbscript:') ||
        normalized.startsWith('data:text/html') ||
        normalized.startsWith('data:application/xhtml')
      ) {
        return '';
      }
      return match;
    }
  );

  // 4. Neutralize CSS expression() and javascript:/data:text/html inside url(...)
  safe = safe.replace(/expression\s*\([^)]*\)/gi, '');
  safe = safe.replace(/url\s*\(\s*['"]?\s*(?:javascript:|vbscript:|data:text\/html)[^)]*\)/gi, 'none');

  return safe.trim();
}

/**
 * Strips editor-only data-* attributes and empty <g>/<defs> wrappers from SVG markup
 * without pulling in heavy export/canvas libraries.
 */
export function cleanSvgMarkup(svg: string): string {
  if (!svg || typeof svg !== 'string') {
    return svg;
  }
  let cleaned = svg;

  cleaned = cleaned.replace(/\s+data-[a-zA-Z0-9_-]+="[^"]*"/g, '');

  let prev = '';
  while (prev !== cleaned) {
    prev = cleaned;
    cleaned = cleaned.replace(/<g[^>]*>\s*<\/g>/gi, '');
  }

  cleaned = cleaned.replace(/<defs[^>]*>\s*<\/defs>/gi, '');

  cleaned = cleaned
    .split('\n')
    .map((line) => line.trimRight())
    .filter((line, idx, arr) => line !== '' || (idx > 0 && arr[idx - 1] !== ''))
    .join('\n');

  return cleaned.trim();
}
