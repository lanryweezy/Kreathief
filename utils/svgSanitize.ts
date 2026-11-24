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
