import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { creativeIRToSvg, svgToCreativeIR } from '../../services/creativeIrService';
import { executeStudioTool } from '../../services/studioToolRegistry';
import { useStore } from '../../store/useStore';
import type { TextLayer } from '../../types';

async function rasterizeSvgRgba(svg: string, width: number, height: number): Promise<Buffer> {
  const { data } = await sharp(Buffer.from(svg, 'utf8'))
    .resize(width, height, { fit: 'fill' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return data;
}

function comparePixelBuffers(a: Buffer, b: Buffer, perChannelTolerance = 10): { matchRatio: number; rmse: number } {
  const pixelCount = Math.min(a.length, b.length) / 4;
  let matchingPixels = 0;
  let sumSq = 0;
  for (let i = 0; i < pixelCount * 4; i += 4) {
    const dr = a[i] - b[i];
    const dg = a[i + 1] - b[i + 1];
    const db = a[i + 2] - b[i + 2];
    const da = a[i + 3] - b[i + 3];
    if (
      Math.abs(dr) <= perChannelTolerance &&
      Math.abs(dg) <= perChannelTolerance &&
      Math.abs(db) <= perChannelTolerance &&
      Math.abs(da) <= perChannelTolerance
    ) {
      matchingPixels++;
    }
    sumSq += dr * dr + dg * dg + db * db + da * da;
  }
  return {
    matchRatio: matchingPixels / Math.max(1, pixelCount),
    rmse: Math.sqrt(sumSq / Math.max(1, pixelCount * 4)),
  };
}

describe('SVG Visual Regression (Real RGBA Pixel Comparison via sharp)', () => {
  it('renders nested transforms, negative flips, and CSS !important cascade pixel-identically after compile -> export', async () => {
    const originalSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240">
      <style>
        rect { fill: #222222; }
        .accent { fill: #D4AF37 !important; }
        #badge { fill: #E11D48; }
      </style>
      <rect x="0" y="0" width="240" height="240" style="fill:#09090B" />
      <g id="outer" transform="translate(120 40) scale(-1 1)">
        <rect class="accent" x="20" y="10" width="60" height="40" fill="#00FF00" />
      </g>
      <g id="scaled" transform="translate(20 120) scale(2 1.5)">
        <rect id="badge" x="10" y="10" width="40" height="30" />
        <circle cx="70" cy="25" r="15" style="fill:#38BDF8" />
      </g>
    </svg>`;

    const bundle = svgToCreativeIR(originalSvg, 240, 240, { cleanPaths: false, autoHealWcag: false });
    const roundTrippedSvg = creativeIRToSvg(bundle.ir);

    const [origBuf, compiledBuf] = await Promise.all([
      rasterizeSvgRgba(originalSvg, 240, 240),
      rasterizeSvgRgba(roundTrippedSvg, 240, 240),
    ]);

    const diff = comparePixelBuffers(origBuf, compiledBuf, 8);
    expect(diff.matchRatio).toBeGreaterThanOrEqual(0.995);
    expect(diff.rmse).toBeLessThan(2.5);
  });

  it('renders arbitrary pivot rotations, <defs>/<use> instancing, and objectBoundingBox clipPaths visually identical', async () => {
    const originalSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240">
      <defs>
        <clipPath id="circle-clip" clipPathUnits="objectBoundingBox">
          <circle cx="0.5" cy="0.5" r="0.5" />
        </clipPath>
        <g id="stamp">
          <rect x="0" y="0" width="50" height="24" fill="#F59E0B" />
        </g>
      </defs>
      <rect x="0" y="0" width="240" height="240" fill="#0A0A0C" />
      <rect x="30" y="30" width="80" height="80" fill="#8B5CF6" clip-path="url(#circle-clip)" />
      <rect x="140" y="50" width="60" height="28" transform="rotate(90 140 50)" fill="#10B981" />
      <use href="#stamp" x="40" y="160" />
      <path d="M 130 150 L 210 150 L 170 215 Z" transform="translate(5 -5)" fill="#EC4899" />
    </svg>`;

    const bundle = svgToCreativeIR(originalSvg, 240, 240, { cleanPaths: false, autoHealWcag: false });
    const roundTrippedSvg = creativeIRToSvg(bundle.ir);

    const [origBuf, compiledBuf] = await Promise.all([
      rasterizeSvgRgba(originalSvg, 240, 240),
      rasterizeSvgRgba(roundTrippedSvg, 240, 240),
    ]);

    const diff = comparePixelBuffers(origBuf, compiledBuf, 10);
    expect(diff.matchRatio).toBeGreaterThanOrEqual(0.99);
    expect(diff.rmse).toBeLessThan(4.0);
  });
});

describe('P2 AI Document Operations — End-to-End StudioToolRegistry Protection & Role Editing', () => {
  it('exposes semantic roles in inspect_canvas, edits via edit_by_semantic_role, and blocks all mutations on protected roles', async () => {
    const store = useStore.getState();
    const board = store.artboards.find((b) => b.id === store.activeArtboardId) || store.artboards[0];
    const savedLayers = [...board.layers];

    try {
      const bundle = svgToCreativeIR(
        `<svg viewBox="0 0 1080 1080">
          <rect id="bg" x="0" y="0" width="1080" height="1080" fill="#09090B" />
          <text id="title" x="80" y="220" font-size="110" font-weight="800" fill="#FAFAFA">LAGOS ARCHIVE</text>
          <text id="sub" x="80" y="380" font-size="28" font-weight="400" fill="#A1A1AA">Limited capsule collection</text>
        </svg>`,
        1080,
        1080
      );
      store.setLayers(bundle.ir.layers);

      const inspected = await executeStudioTool('inspect_canvas', {});
      expect(inspected.success).toBe(true);
      const inspectedLayers: any[] = inspected.data?.activeArtboard?.layers || [];
      const titleEntry = inspectedLayers.find((l) => l.text === 'LAGOS ARCHIVE');
      expect(titleEntry?.semanticRole).toBe('headline');

      // 1. Blocked when `headline` is protected across update_layers_batch, delete_layers, reorder_layer_z, AND edit_by_semantic_role
      const blockedBatch = await executeStudioTool(
        'update_layers_batch',
        { patches: [{ id: titleEntry.id, updates: { text: 'OVERWRITTEN' } }] },
        null,
        { protectedRoles: ['headline'] }
      );
      expect(blockedBatch.success).toBe(false);
      expect(blockedBatch.didMutate).toBe(false);

      const blockedDelete = await executeStudioTool('delete_layers', { layerIds: [titleEntry.id] }, null, {
        protectedRoles: ['headline'],
      });
      expect(blockedDelete.success).toBe(false);

      const blockedReorder = await executeStudioTool(
        'reorder_layer_z',
        { layerId: titleEntry.id, direction: 'back' },
        null,
        { protectedRoles: ['headline'] }
      );
      expect(blockedReorder.success).toBe(false);

      const blockedRoleEdit = await executeStudioTool(
        'edit_by_semantic_role',
        { role: 'headline', updates: { text: 'OVERWRITTEN' } },
        null,
        { protectedRoles: ['headline'] }
      );
      expect(blockedRoleEdit.success).toBe(false);

      // Verify headline text remained untouched in store
      const currentBoard = useStore.getState().artboards.find((b) => b.id === board.id)!;
      const liveTitle = currentBoard.layers.find((l) => l.id === titleEntry.id) as TextLayer;
      expect(liveTitle.text).toBe('LAGOS ARCHIVE');

      // 2. Unprotected role (`subheadline`) edits cleanly via edit_by_semantic_role while `headline` stays protected
      const okSubEdit = await executeStudioTool(
        'edit_by_semantic_role',
        { role: 'subheadline', updates: { text: 'Winter 2027 Drop' } },
        null,
        { protectedRoles: ['headline'] }
      );
      expect(okSubEdit.success).toBe(true);
      expect(okSubEdit.didMutate).toBe(true);

      const afterBoard = useStore.getState().artboards.find((b) => b.id === board.id)!;
      const liveSub = afterBoard.layers.find((l) => l.type === 'text' && l.id !== titleEntry.id) as TextLayer;
      expect(liveSub.text).toBe('Winter 2027 Drop');
    } finally {
      useStore.getState().setLayers(savedLayers);
    }
  });
});
