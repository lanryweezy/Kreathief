import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  hasExplicitClosePath,
  multiplyMatrix,
  parseTransformToMatrix,
  svgToDesignNodes,
  transformPoint,
} from '../../utils/svgIngest';
import { compileSvgToKreathiefLayers } from '../../services/svgDocumentCompiler';
import {
  applyDocumentOperation,
  artboardToCreativeIR,
  creativeIRToSvg,
  projectIRToArtboard,
  scoreCreativeDocumentKCIB,
  svgToCreativeIR,
} from '../../services/creativeIrService';
import type { GroupLayer, ShapeLayer, TextLayer } from '../../types';
import { useStore } from '../../store/useStore';

const NB3_SVG = fs.readFileSync(path.resolve(__dirname, '../fixtures/nb3_svg_layering_sample.svg'), 'utf8');

describe('Universal SVG Compiler 2.0 — Matrix2D & Transforms', () => {
  it('1. preserves negative scaling across nested groups without losing flip or Matrix2D', () => {
    const svg = `<svg viewBox="0 0 200 200">
      <g id="outer" transform="translate(100 50) scale(-1 1)">
        <g id="inner" transform="scale(2 -1)">
          <rect id="box" x="10" y="10" width="20" height="10" fill="#ff0000"/>
        </g>
      </g>
    </svg>`;
    const { ir } = svgToCreativeIR(svg, 200, 200);
    const box = ir.layers.find((l) => l.name === 'box') as ShapeLayer;
    expect(box).toBeDefined();
    const meta = ir.transformsById[box.id];
    // outer: [-1, 0, 0, 1, 100, 50], inner: [2, 0, 0, -1, 0, 0] -> world: [-2, 0, 0, -1, 100, 50]
    expect(meta.worldMatrix[0]).toBeCloseTo(-2, 4);
    expect(meta.worldMatrix[3]).toBeCloseTo(-1, 4);
    expect(meta.worldMatrix[4]).toBeCloseTo(100, 4);
    expect(meta.worldMatrix[5]).toBeCloseTo(50, 4);
    // Point (10..30, 10..20) maps to x: 100 - 60 = 40 .. 100 - 20 = 80; y: 50 - 20 = 30 .. 50 - 10 = 40
    expect(box.x).toBe(40);
    expect(box.y).toBe(30);
    expect(box.width).toBe(40);
    expect(box.height).toBe(10);
  });

  it('2. rotates accurately around an arbitrary pivot point rotate(90, 50, 50)', () => {
    const m = parseTransformToMatrix('rotate(90, 50, 50)');
    // Rotating (60, 50) by +90 deg around (50, 50) yields (50, 60)
    const p = transformPoint(m, 60, 50);
    expect(p.x).toBeCloseTo(50, 4);
    expect(p.y).toBeCloseTo(60, 4);

    const svg = `<svg viewBox="0 0 100 100">
      <rect id="pivoted" x="50" y="50" width="20" height="10" transform="rotate(90 50 50)" fill="#00ff00"/>
    </svg>`;
    const { ir } = svgToCreativeIR(svg, 100, 100);
    const rect = ir.layers.find((l) => l.name === 'pivoted')!;
    expect(rect.rotation).toBeCloseTo(90, 1);
    // Unrotated 20x10 rect centered on rotated world center (45, 60) -> x=35, y=55, w=20, h=10
    expect(rect.x).toBe(35);
    expect(rect.y).toBe(55);
    expect(rect.width).toBe(20);
    expect(rect.height).toBe(10);
  });

  it('3. preserves SVG matrix multiplication order (translate then scale != scale then translate)', () => {
    const mTS = parseTransformToMatrix('translate(100 0) scale(2 2)');
    const mST = parseTransformToMatrix('scale(2 2) translate(100 0)');
    const pTS = transformPoint(mTS, 10, 0);
    const pST = transformPoint(mST, 10, 0);
    // translate(100,0) * scale(2,2) * (10,0) = (120, 0)
    expect(pTS.x).toBeCloseTo(120, 4);
    // scale(2,2) * translate(100,0) * (10,0) = (220, 0)
    expect(pST.x).toBeCloseTo(220, 4);

    const manual = multiplyMatrix([1, 0, 0, 1, 100, 0], [2, 0, 0, 2, 0, 0]);
    expect(mTS).toEqual(manual);
  });
});

describe('Universal SVG Compiler 2.0 — CSS Cascade, Path Closure, Groups & Clipping', () => {
  it('4. enforces exact CSS cascade priority (presentation < tag < .class < #id < inline < !important)', () => {
    const svg = `<svg viewBox="0 0 200 200">
      <style>
        rect { fill: #0000ff; }
        .card { fill: #00aa00; stroke: #222222 !important; }
        #hero { fill: #ffaa00; }
      </style>
      <g fill="#cccccc">
        <rect id="tag-wins-over-pres" x="0" y="0" width="20" height="20" fill="#ff0000" />
        <rect id="class-wins-over-tag" class="card" x="25" y="0" width="20" height="20" stroke="#ffffff" style="stroke:#999999" />
        <rect id="id-wins-over-class" class="card" x="50" y="0" width="20" height="20" />
        <rect id="inline-wins-over-id" class="card" x="75" y="0" width="20" height="20" style="fill:#112233" />
        <rect id="inline-important" class="card" x="100" y="0" width="20" height="20" style="stroke:#abcdef !important" />
      </g>
    </svg>`;
    const { nodes } = svgToDesignNodes(svg, { clean: false });
    const byName = (name: string) => nodes.find((n) => n.name === name)!;

    // Author element rule `rect { fill: #0000ff }` beats presentation attr `fill="#ff0000"`
    expect(byName('tag-wins-over-pres').fill).toBe('#0000ff');
    // Author `.card { stroke: #222222 !important }` beats inline `style="stroke:#999999"`
    expect(byName('class-wins-over-tag').fill).toBe('#00aa00');
    expect(byName('class-wins-over-tag').stroke).toBe('#222222');
    // Inline normal wins over `.card` normal
    expect(byName('inline-wins-over-id').fill).toBe('#112233');
    // Inline `!important` beats author `!important`
    expect(byName('inline-important').stroke).toBe('#abcdef');
  });

  it('4b. distinguishes explicit Z/z closepath from open paths returning to start coordinate', () => {
    expect(hasExplicitClosePath('M 0 0 L 50 0 L 50 50 L 0 0')).toBe(false);
    expect(hasExplicitClosePath('M 0 0 L 50 0 L 50 50 Z')).toBe(true);
    expect(hasExplicitClosePath('m 0 0 l 20 20 z')).toBe(true);

    const svg = `<svg viewBox="0 0 100 100">
      <path id="open-loop" d="M 0 0 L 50 0 L 50 50 L 0 0" stroke="#fff" fill="none" />
      <path id="closed-tri" d="M 0 0 L 50 0 L 25 40 Z" fill="#fff" />
    </svg>`;
    const { ir, metadata } = svgToCreativeIR(svg, 100, 100, { cleanPaths: false });
    const open = ir.layers.find((l) => l.name === 'open-loop')!;
    const closed = ir.layers.find((l) => l.name === 'closed-tri')!;
    expect(metadata.objectsById[open.id].prepress?.isClosedPath).toBe(false);
    expect(metadata.objectsById[closed.id].prepress?.isClosedPath).toBe(true);
    expect(metadata.metrics.openPathCount).toBe(1);
  });

  it('5. blocks external/scriptable SVG resources and logs warnings', () => {
    const svg = `<svg viewBox="0 0 100 100">
      <script>alert("xss")</script>
      <foreignObject width="50" height="50"><div>nope</div></foreignObject>
      <use href="https://evil.example/sprite.svg#icon" />
      <image href="javascript:alert(1)" x="0" y="0" width="100" height="100" />
      <rect id="safe" x="10" y="10" width="20" height="20" fill="#ffffff" />
    </svg>`;
    const { ir, metadata } = svgToCreativeIR(svg, 100, 100);
    expect(ir.layers).toHaveLength(1);
    expect(ir.layers[0].name).toBe('safe');
    expect(metadata.warnings.some((w) => /script/i.test(w))).toBe(true);
    expect(metadata.warnings.some((w) => /foreignObject/i.test(w))).toBe(true);
    expect(metadata.warnings.some((w) => /external/i.test(w))).toBe(true);
    expect(metadata.warnings.some((w) => /unsafe/i.test(w))).toBe(true);
  });

  it('6. preserves nested groups with opacity and mix-blend-mode semantics', () => {
    const svg = `<svg viewBox="0 0 200 200">
      <g id="outer-grp" opacity="0.5" style="mix-blend-mode: multiply">
        <g id="inner-grp" opacity="0.5">
          <rect id="leaf" x="10" y="10" width="40" height="40" fill="#ff0000" />
        </g>
      </g>
    </svg>`;
    const { ir } = svgToCreativeIR(svg, 200, 200);
    const outer = ir.layers.find((l) => l.type === 'group' && l.name === 'outer-grp') as GroupLayer;
    const inner = ir.layers.find((l) => l.type === 'group' && l.name === 'inner-grp') as GroupLayer;
    const leaf = ir.layers.find((l) => l.name === 'leaf')!;
    expect(outer).toBeDefined();
    expect(inner).toBeDefined();
    expect(outer.blendMode).toBe('multiply');
    expect(outer.opacity).toBeCloseTo(0.5, 2);
    expect(inner.groupId).toBe(outer.id);
    expect(leaf.groupId).toBe(inner.id);
    expect(leaf.opacity).toBeCloseTo(0.25, 2);
    expect(leaf.blendMode).toBe('multiply');
  });

  it('7. registers clipPaths (including objectBoundingBox) explicitly without emitting visible layers', () => {
    const svg = `<svg viewBox="0 0 200 200">
      <defs>
        <clipPath id="obb-clip" clipPathUnits="objectBoundingBox">
          <circle cx="0.5" cy="0.5" r="0.5" />
        </clipPath>
      </defs>
      <rect id="clipped-box" x="20" y="20" width="100" height="100" fill="#3366ff" clip-path="url(#obb-clip)" />
    </svg>`;
    const { ir } = svgToCreativeIR(svg, 200, 200);
    // ClipPath circle must NOT appear as a visible layer
    expect(ir.layers).toHaveLength(1);
    expect(ir.layers[0].name).toBe('clipped-box');
    expect(ir.clipPaths['obb-clip']).toBeDefined();
    expect(ir.clipPaths['obb-clip'].units).toBe('objectBoundingBox');
    expect(ir.clipPaths['obb-clip'].shapes[0]).toMatchObject({ kind: 'circle', cx: 0.5, cy: 0.5, r: 0.5 });
    expect(ir.clipPathRefsById[ir.layers[0].id]).toBe('obb-clip');
  });

  it('8. resolves SVG text font fallback stacks cleanly', () => {
    const svg = `<svg viewBox="0 0 400 200">
      <text id="t1" x="20" y="60" font-family="'BrandCustom404', 'Cormorant Garamond', Georgia, serif" font-size="36" fill="#ffffff">Luxury</text>
      <text id="t2" x="20" y="120" font-family="'MissingDisplayFont', monospace" font-size="18" fill="#ffffff">CODE</text>
    </svg>`;
    const { ir, metadata } = svgToCreativeIR(svg, 400, 200);
    const t1 = ir.layers.find((l) => (l as TextLayer).text === 'Luxury') as TextLayer;
    const t2 = ir.layers.find((l) => (l as TextLayer).text === 'CODE') as TextLayer;
    expect(t1.fontFamily).toBe('Cormorant Garamond');
    expect(metadata.objectsById[t1.id].fontFallbackStack).toEqual([
      'BrandCustom404',
      'Cormorant Garamond',
      'Georgia',
      'serif',
    ]);
    expect(t2.fontFamily).toBe('JetBrains Mono');
  });
});

describe('Creative IR — Round-Trip, Undo/Redo, Protected Ops, DoS & KCIB', () => {
  it('9. survives round-trip import -> edit -> export -> import cleanly', () => {
    const initialSvg = `<svg viewBox="0 0 400 400">
      <defs><clipPath id="c1" clipPathUnits="objectBoundingBox"><rect x="0" y="0" width="1" height="1" rx="0.1"/></clipPath></defs>
      <g id="card-group" opacity="0.9">
        <rect id="card-bg" x="20" y="20" width="360" height="200" fill="#111111" clip-path="url(#c1)" />
        <text id="headline" x="40" y="90" font-family="Inter" font-size="42" fill="#FAFAFA">OLD TITLE</text>
      </g>
    </svg>`;

    const first = svgToCreativeIR(initialSvg, 400, 400);
    const headline = first.ir.layers.find((l) => l.type === 'text') as TextLayer;
    const edited = applyDocumentOperation(first.ir, first.intentGraph, {
      type: 'update_layer',
      layerId: headline.id,
      patch: { text: 'NEW TITLE' } as Partial<TextLayer>,
    });
    expect(edited.applied).toBe(true);

    const exportedSvg = creativeIRToSvg(edited.ir);
    const reimported = svgToCreativeIR(exportedSvg, 400, 400);
    const reloadedText = reimported.ir.layers.find((l) => l.type === 'text') as TextLayer;
    expect(reloadedText.text).toBe('NEW TITLE');
    expect(reimported.ir.clipPaths['c1']).toBeDefined();
    expect(reimported.ir.clipPaths['c1'].units).toBe('objectBoundingBox');
    expect(reimported.ir.layers.some((l) => l.type === 'group' && l.name === 'card-group')).toBe(true);
  });

  it('10. supports atomic undo/redo after inserting compiled SVG layers into Zustand store', () => {
    const store = useStore.getState();
    const activeBoard = store.artboards.find((b) => b.id === store.activeArtboardId) || store.artboards[0];
    const beforeCount = activeBoard.layers.length;

    const bundle = svgToCreativeIR(
      `<svg viewBox="0 0 300 300"><rect x="0" y="0" width="300" height="300" fill="#111111"/><text x="20" y="80" font-size="36" fill="#FFFFFF">UNDO TEST</text></svg>`,
      300,
      300
    );
    const { layers } = projectIRToArtboard(bundle.ir);

    store.beginBatch?.();
    for (const l of layers) {
      useStore.getState().addLayer(l);
    }
    store.endBatch?.();

    const afterInsert = useStore.getState().artboards.find((b) => b.id === activeBoard.id)!;
    expect(afterInsert.layers.length).toBe(beforeCount + layers.length);

    useStore.getState().undo();
    const afterUndo = useStore.getState().artboards.find((b) => b.id === activeBoard.id)!;
    expect(afterUndo.layers.length).toBe(beforeCount);

    useStore.getState().redo();
    const afterRedo = useStore.getState().artboards.find((b) => b.id === activeBoard.id)!;
    expect(afterRedo.layers.length).toBe(beforeCount + layers.length);

    // Clean up test mutation
    useStore.getState().undo();
  });

  it('11. enforces protected-role immutability across EVERY exposed document operation', () => {
    const svg = `<svg viewBox="0 0 1080 1080">
      <rect x="0" y="0" width="1080" height="1080" fill="#09090B" />
      <text id="hero-title" x="80" y="220" font-size="96" font-weight="700" fill="#FAFAFA">PROTECTED HEADLINE</text>
      <text id="sub-copy" x="80" y="340" font-size="24" fill="#A1A1AA">Editable subcopy</text>
    </svg>`;
    const { ir, intentGraph } = svgToCreativeIR(svg, 1080, 1080, {
      protectedRoles: ['headline'],
    });
    const headlineNode = intentGraph.nodes.find((n) => n.role === 'headline')!;
    expect(headlineNode.protected_).toBe(true);

    const ops = [
      applyDocumentOperation(ir, intentGraph, {
        type: 'update_layer',
        layerId: headlineNode.layerId,
        patch: { text: 'HACKED' } as Partial<TextLayer>,
      }),
      applyDocumentOperation(ir, intentGraph, {
        type: 'update_by_role',
        role: 'headline',
        patch: { text: 'HACKED' } as Partial<TextLayer>,
      }),
      applyDocumentOperation(ir, intentGraph, {
        type: 'delete_layer',
        layerId: headlineNode.layerId,
      }),
      applyDocumentOperation(ir, intentGraph, {
        type: 'reorder_layer',
        layerId: headlineNode.layerId,
        toIndex: 0,
      }),
      applyDocumentOperation(ir, intentGraph, {
        type: 'restyle_layer',
        layerId: headlineNode.layerId,
        color: '#FF0000',
      }),
    ];

    for (const res of ops) {
      expect(res.applied).toBe(false);
      expect(res.blockedByProtection).toBe(true);
      expect(res.blockedLayerIds).toContain(headlineNode.layerId);
    }

    // Unprotected sibling remains freely editable
    const sub = ir.layers.find((l) => (l as TextLayer).text === 'Editable subcopy')!;
    const okRes = applyDocumentOperation(ir, intentGraph, {
      type: 'update_layer',
      layerId: sub.id,
      patch: { text: 'Updated cleanly' } as Partial<TextLayer>,
    });
    expect(okRes.applied).toBe(true);
  });

  it('12. guards against malformed SVG, recursive <use> cycles, and resource exhaustion', () => {
    // Recursive <use> cycle
    const cyclic = `<svg viewBox="0 0 100 100"><defs><g id="a"><use href="#b"/></g><g id="b"><use href="#a"/></g></defs><use href="#a"/><rect x="0" y="0" width="10" height="10" fill="#fff"/></svg>`;
    const cyclicRes = svgToCreativeIR(cyclic, 100, 100);
    expect(cyclicRes.ir.layers.length).toBeGreaterThanOrEqual(1);
    expect(cyclicRes.metadata.warnings.some((w) => /cycle/i.test(w))).toBe(true);

    // Oversized input rejection
    const huge = `<svg viewBox="0 0 100 100">${'<rect x="0" y="0" width="1" height="1"/>'.repeat(400)}</svg>`;
    const byteCapped = svgToCreativeIR(huge, 100, 100, { maxBytes: 500 });
    expect(byteCapped.ir.layers).toHaveLength(0);
    expect(byteCapped.metadata.warnings.some((w) => /maxBytes/i.test(w))).toBe(true);

    // Max element truncation
    const elCapped = svgToCreativeIR(huge, 100, 100, { maxElements: 10 });
    expect(elCapped.ir.layers).toHaveLength(10);
    expect(elCapped.metadata.warnings.some((w) => /maxElements/i.test(w))).toBe(true);

    // Garbage / malformed XML does not throw
    const garbage = compileSvgToKreathiefLayers('<svg><g><rect x="NaN" /><broken', 100, 100);
    expect(garbage.layers).toEqual([]);
  });

  it('scores the real NB3 layered SVG fixture cleanly via KCIB and projects from Artboard', () => {
    const bundle = svgToCreativeIR(NB3_SVG, 1080, 1440);
    const score = scoreCreativeDocumentKCIB(bundle);
    expect(bundle.metadata.metrics.groupCount).toBeGreaterThanOrEqual(3);
    expect(bundle.metadata.metrics.textCount).toBeGreaterThanOrEqual(8);
    expect(score.total).toBeGreaterThanOrEqual(75);

    const artboardBundle = artboardToCreativeIR({
      id: 'ab-1',
      name: 'NB3 Test',
      x: 0,
      y: 0,
      width: 1080,
      height: 1440,
      backgroundColor: '#0A0A0C',
      layers: bundle.ir.layers,
      isLocked: false,
      isVisible: true,
      opacity: 1,
    });
    expect(artboardBundle.ir.layers.length).toBe(bundle.ir.layers.length);
  });
});
