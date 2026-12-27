import JSZip from 'jszip';
import type { Artboard, ShapeLayer, TextLayer } from '../types';

/**
 * Editable PPTX (OpenXML PresentationML) & Standalone Swipeable Web Deck Exporter
 * Zero new npm dependencies — reuses Kreathief's existing `jszip` dependency.
 * Every text box and vector shape exports as an editable native PowerPoint element
 * (never flattened screenshots), ready for Google Slides, PowerPoint, and Keynote.
 */

const EMU_PER_PX = 9525; // 914400 EMU per inch / 96 px per inch

function escapeXml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function hex6(color: string | undefined, fallback = '09090B'): string {
  if (!color || typeof color !== 'string') {
    return fallback;
  }
  const clean = color.trim().replace('#', '');
  if (clean.length === 3) {
    return (clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2]).toUpperCase();
  }
  if (clean.length >= 6 && /^[0-9a-fA-F]{6}/.test(clean)) {
    return clean.slice(0, 6).toUpperCase();
  }
  return fallback;
}

function pxToEmu(px: number): number {
  return Math.max(0, Math.round((Number.isFinite(px) ? px : 0) * EMU_PER_PX));
}

function buildSlideXml(board: Artboard, slideNumber: number): string {
  const bgHex = hex6(board.backgroundColor, '09090B');
  const shapes: string[] = [];
  let spId = 2;

  for (const layer of board.layers || []) {
    if (layer.visible === false) {
      continue;
    }
    const x = pxToEmu(layer.x || 0);
    const y = pxToEmu(layer.y || 0);
    const w = Math.max(12700, pxToEmu((layer as any).width || 100));
    const h = Math.max(12700, pxToEmu((layer as any).height || 40));

    if (layer.type === 'rectangle' || layer.type === 'circle') {
      const sl = layer as ShapeLayer;
      const fillHex = sl.color && sl.color !== 'transparent' ? hex6(sl.color, '18181B') : null;
      const geom = layer.type === 'circle' ? 'ellipse' : sl.cornerRadius ? 'roundRect' : 'rect';
      const fillXml = fillHex ? `<a:solidFill><a:srgbClr val="${fillHex}"/></a:solidFill>` : '<a:noFill/>';
      const strokeXml = sl.stroke?.color
        ? `<a:ln w="${Math.round((sl.stroke.width || 1) * 12700)}"><a:solidFill><a:srgbClr val="${hex6(sl.stroke.color, '3F3F46')}"/></a:solidFill></a:ln>`
        : '<a:ln><a:noFill/></a:ln>';

      shapes.push(
        `<p:sp>
          <p:nvSpPr>
            <p:cNvPr id="${spId++}" name="${escapeXml(sl.name || `Shape ${spId}`)}"/>
            <p:cNvSpPr/>
            <p:nvPr/>
          </p:nvSpPr>
          <p:spPr>
            <a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${w}" cy="${h}"/></a:xfrm>
            <a:prstGeom prst="${geom}"><a:avLst/></a:prstGeom>
            ${fillXml}
            ${strokeXml}
          </p:spPr>
        </p:sp>`
      );
    } else if (layer.type === 'text') {
      const tl = layer as TextLayer;
      const fontPt = Math.max(8, Math.round((tl.fontSize || 24) * 0.75 * 100)); // hundredths of a point
      const align =
        tl.textAlign === 'center' ? 'ctr' : tl.textAlign === 'right' ? 'r' : tl.textAlign === 'justify' ? 'just' : 'l';
      const isBold = Number(tl.fontWeight) >= 600 || tl.fontWeight === 'bold';
      const textHex = hex6(tl.color, 'FFFFFF');
      const fontName = escapeXml(tl.fontFamily || 'Inter');
      const paragraphs = String(tl.text || '')
        .split('\n')
        .map(
          (line) =>
            `<a:p><a:pPr algn="${align}"/><a:r><a:rPr lang="en-US" sz="${fontPt}" b="${isBold ? '1' : '0'}" dirty="0"><a:solidFill><a:srgbClr val="${textHex}"/></a:solidFill><a:latin typeface="${fontName}"/></a:rPr><a:t>${escapeXml(line)}</a:t></a:r></a:p>`
        )
        .join('');

      shapes.push(
        `<p:sp>
          <p:nvSpPr>
            <p:cNvPr id="${spId++}" name="${escapeXml(tl.name || `Text ${slideNumber}_${spId}`)}"/>
            <p:cNvSpPr txBox="1"/>
            <p:nvPr/>
          </p:nvSpPr>
          <p:spPr>
            <a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${w}" cy="${h}"/></a:xfrm>
            <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
            <a:noFill/>
          </p:spPr>
          <p:txBody>
            <a:bodyPr wrap="square" lIns="0" tIns="0" rIns="0" bIns="0"/>
            <a:lstStyle/>
            ${paragraphs}
          </p:txBody>
        </p:sp>`
      );
    }
  }

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:bg>
      <p:bgPr>
        <a:solidFill><a:srgbClr val="${bgHex}"/></a:solidFill>
        <a:effectLst/>
      </p:bgPr>
    </p:bg>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
      ${shapes.join('\n      ')}
    </p:spTree>
  </p:cSld>
  <p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sld>`;
}

/**
 * Exports an array of Kreathief artboards as a native, editable `.pptx` Blob.
 */
export async function exportArtboardsToPptxBlob(
  artboards: Artboard[],
  options: { title?: string } = {}
): Promise<Blob> {
  if (!Array.isArray(artboards) || artboards.length === 0) {
    throw new Error('At least one artboard is required for PPTX export.');
  }
  const title = (options.title || 'Kreathief Deck').trim();
  const slideW = pxToEmu(artboards[0].width || 1280);
  const slideH = pxToEmu(artboards[0].height || 720);
  const zip = new JSZip();

  const slideOverrides = artboards
    .map(
      (_, i) =>
        `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`
    )
    .join('\n  ');

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
  ${slideOverrides}
</Types>`
  );

  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
</Relationships>`
  );

  zip.file(
    'docProps/core.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <dc:title>${escapeXml(title)}</dc:title>
  <dc:creator>Kreathief Studio</dc:creator>
</cp:coreProperties>`
  );

  const sldIds = artboards.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 1}"/>`).join('\n    ');
  const presRels = artboards
    .map(
      (_, i) =>
        `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i + 1}.xml"/>`
    )
    .join('\n  ');

  zip.file(
    'ppt/presentation.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:sldIdLst>
    ${sldIds}
  </p:sldIdLst>
  <p:sldSz cx="${slideW}" cy="${slideH}" type="custom"/>
  <p:notesSz cx="${slideH}" cy="${slideW}"/>
</p:presentation>`
  );

  zip.file(
    'ppt/_rels/presentation.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${presRels}
</Relationships>`
  );

  artboards.forEach((board, idx) => {
    zip.file(`ppt/slides/slide${idx + 1}.xml`, buildSlideXml(board, idx + 1));
    zip.file(
      `ppt/slides/_rels/slide${idx + 1}.xml.rels`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"/>`
    );
  });

  return zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  });
}

/**
 * Generates a standalone, zero-dependency, keyboard/touch-swipeable HTML Web Deck
 * preserving crisp CSS-positioned typography and editable DOM text.
 */
export function exportArtboardsToSwipeableDeckHtml(artboards: Artboard[], options: { title?: string } = {}): string {
  const title = escapeHtml(options.title || 'Kreathief Web Deck');
  const slidesHtml = artboards
    .map((board, idx) => {
      const w = Math.max(1, board.width || 1080);
      const h = Math.max(1, board.height || 1350);
      const bg = escapeHtml(board.backgroundColor || '#09090B');
      const layersHtml = (board.layers || [])
        .filter((l) => l.visible !== false)
        .map((l) => {
          const leftPct = (((l.x || 0) / w) * 100).toFixed(2);
          const topPct = (((l.y || 0) / h) * 100).toFixed(2);
          const widthPct = ((((l as any).width || 100) / w) * 100).toFixed(2);
          const heightPct = ((((l as any).height || 40) / h) * 100).toFixed(2);
          if (l.type === 'text') {
            const tl = l as TextLayer;
            const fontSizeCqw = (((tl.fontSize || 24) / w) * 100).toFixed(2);
            return `<div style="position:absolute;left:${leftPct}%;top:${topPct}%;width:${widthPct}%;color:${escapeHtml(tl.color || '#FFFFFF')};font-family:${escapeHtml(tl.fontFamily || 'Inter')},sans-serif;font-weight:${escapeHtml(String(tl.fontWeight || '600'))};font-size:${fontSizeCqw}cqw;line-height:${tl.lineHeight || 1.15};text-align:${escapeHtml(tl.textAlign || 'left')};">${escapeHtml(tl.text || '').replace(/\n/g, '<br/>')}</div>`;
          }
          if (l.type === 'rectangle' || l.type === 'circle') {
            const sl = l as ShapeLayer;
            const radius =
              l.type === 'circle' ? '9999px' : `${typeof sl.cornerRadius === 'number' ? sl.cornerRadius : 0}px`;
            return `<div style="position:absolute;left:${leftPct}%;top:${topPct}%;width:${widthPct}%;height:${heightPct}%;background:${escapeHtml(sl.color || 'transparent')};border-radius:${radius};opacity:${sl.opacity ?? 1};"></div>`;
          }
          return '';
        })
        .join('');

      return `<section class="slide" data-slide="${idx}" style="aspect-ratio:${w}/${h};background:${bg};container-type:inline-size;">${layersHtml}</section>`;
    })
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${title}</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{background:#09090b;color:#f4f4f5;font-family:Inter,system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;padding:16px}
  .deck{width:min(92vw,720px);overflow:hidden;border-radius:16px;border:1px solid #27272a;position:relative}
  .track{display:flex;transition:transform .38s cubic-bezier(.16,1,.3,1)}
  .slide{flex:0 0 100%;position:relative;overflow:hidden}
  .nav{display:flex;gap:12px;align-items:center;margin-top:16px;font-size:13px;color:#a1a1aa}
  button{background:#18181b;color:#f4f4f5;border:1px solid #3f3f46;border-radius:8px;padding:6px 14px;cursor:pointer}
  button:hover{background:#27272a}
</style>
</head>
<body>
  <main class="deck" aria-label="${title}">
    <div class="track" id="track">
      ${slidesHtml}
    </div>
  </main>
  <nav class="nav">
    <button type="button" id="prev">Prev</button>
    <span id="counter">1 / ${artboards.length}</span>
    <button type="button" id="next">Next</button>
  </nav>
<script>
  (function(){
    var i=0,n=${artboards.length},track=document.getElementById('track'),counter=document.getElementById('counter');
    function go(next){i=Math.max(0,Math.min(n-1,next));track.style.transform='translateX(-'+(i*100)+'%)';counter.textContent=(i+1)+' / '+n;}
    document.getElementById('prev').onclick=function(){go(i-1);};
    document.getElementById('next').onclick=function(){go(i+1);};
    window.addEventListener('keydown',function(e){if(e.key==='ArrowRight')go(i+1);if(e.key==='ArrowLeft')go(i-1);});
  })();
</script>
</body>
</html>`;
}
