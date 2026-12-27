import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import {
  MESH_3D_MODELS,
  build3dMeshPayload,
  create3dMeshJobController,
  extractGlbUrlFromFalResponse,
  generate3dMeshFromImage,
} from '../../services/fal3dMeshService';
import * as fal3dMeshService from '../../services/fal3dMeshService';
import { buildOrbitMvpMatrices, parseGlbBinary } from '../../utils/glbMeshViewer';
import { ImageTo3dMeshSection } from '../../components/panels/mockup/ImageTo3dMeshSection';
import { useStore } from '../../store/useStore';
import * as authFetchMod from '../../utils/authFetch';

/**
 * Constructs a valid glTF 2.0 binary (.glb) containing a single triangle for deterministic parser testing.
 */
function createSyntheticTriangleGlb(): ArrayBuffer {
  const positions = new Float32Array([0, 2, 0, -2, -2, 0, 2, -2, 0]);
  const indices = new Uint16Array([0, 1, 2, 0]); // padded to 8 bytes (4-byte aligned)

  const binLength = positions.byteLength + indices.byteLength;
  const gltfJson = JSON.stringify({
    asset: { version: '2.0' },
    buffers: [{ byteLength: binLength }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: positions.byteLength },
      { buffer: 0, byteOffset: positions.byteLength, byteLength: 6 },
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 3, type: 'VEC3' },
      { bufferView: 1, componentType: 5123, count: 3, type: 'SCALAR' },
    ],
    materials: [{ pbrMetallicRoughness: { baseColorFactor: [0.95, 0.75, 0.25, 1] } }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1, material: 0 }] }],
  });

  const jsonBytes = new TextEncoder().encode(gltfJson);
  const jsonPad = (4 - (jsonBytes.byteLength % 4)) % 4;
  const jsonChunkLen = jsonBytes.byteLength + jsonPad;

  const binPad = (4 - (binLength % 4)) % 4;
  const binChunkLen = binLength + binPad;

  const totalLen = 12 + 8 + jsonChunkLen + 8 + binChunkLen;
  const out = new ArrayBuffer(totalLen);
  const view = new DataView(out);
  const u8 = new Uint8Array(out);

  // Header
  view.setUint32(0, 0x46546c67, true); // glTF
  view.setUint32(4, 2, true); // version 2
  view.setUint32(8, totalLen, true);

  // JSON chunk
  view.setUint32(12, jsonChunkLen, true);
  view.setUint32(16, 0x4e4f534a, true); // JSON
  u8.set(jsonBytes, 20);
  for (let i = 0; i < jsonPad; i++) {
    u8[20 + jsonBytes.byteLength + i] = 0x20;
  }

  // BIN chunk
  const binHeaderOffset = 20 + jsonChunkLen;
  view.setUint32(binHeaderOffset, binChunkLen, true);
  view.setUint32(binHeaderOffset + 4, 0x004e4942, true); // BIN\0
  const binStart = binHeaderOffset + 8;
  u8.set(new Uint8Array(positions.buffer), binStart);
  u8.set(new Uint8Array(indices.buffer), binStart + positions.byteLength);

  return out;
}

describe('Task 18: Image-to-3D Mesh (.glb) Service & Binary GLB Viewer', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('registers Trellis (10 cr) & Hunyuan3D v2 (10 cr) and builds model-specific sanitized payloads', () => {
    expect(MESH_3D_MODELS.map((m) => m.id)).toEqual(['fal-ai/trellis', 'fal-ai/hunyuan3d/v2']);
    expect(MESH_3D_MODELS.every((m) => m.credits === 10)).toBe(true);

    const trellisPayload = build3dMeshPayload({
      model: 'fal-ai/trellis',
      imageUrl: 'https://cdn.example.com/bottle.png',
      textureSize: 2048,
      meshSimplify: 0.96,
    });
    expect(trellisPayload).toEqual({
      image_url: 'https://cdn.example.com/bottle.png',
      texture_size: 2048,
      mesh_simplify: 0.96,
    });

    const hunyuanPayload = build3dMeshPayload({
      model: 'fal-ai/hunyuan3d/v2',
      imageUrl: 'https://cdn.example.com/sneaker.png',
      texturedMesh: true,
    });
    expect(hunyuanPayload).toEqual({
      input_image_url: 'https://cdn.example.com/sneaker.png',
      textured_mesh: true,
    });

    expect(
      extractGlbUrlFromFalResponse({
        model_mesh: { url: 'https://fal.media/product.glb', file_size: 2_400_000 },
      })
    ).toEqual({
      url: 'https://fal.media/product.glb',
      fileSizeBytes: 2_400_000,
    });
  });

  it('parses binary glTF 2.0 (.glb), auto-computes normals, normalizes bounds, and builds finite MVP matrices', () => {
    const glb = createSyntheticTriangleGlb();
    const parsed = parseGlbBinary(glb);

    expect(parsed.vertexCount).toBe(3);
    expect(parsed.triangleCount).toBe(1);
    expect(parsed.baseColorFactor).toEqual([0.95, 0.75, 0.25, 1]);
    // Auto-normalized max coordinate <= 1.0
    for (let i = 0; i < parsed.positions.length; i++) {
      expect(Math.abs(parsed.positions[i])).toBeLessThanOrEqual(1.0);
    }
    // Normals auto-computed (non-zero Z normal for XY triangle)
    expect(Math.abs(parsed.normals[2])).toBeGreaterThan(0.9);

    const { mvp, model } = buildOrbitMvpMatrices({ yawRad: 0.5, pitchRad: 0.2, distance: 3.1, aspect: 1.5 });
    expect(mvp.length).toBe(16);
    expect(model.length).toBe(16);
    expect(Array.from(mvp).every((n) => Number.isFinite(n))).toBe(true);

    // Rejects non-GLB binary
    expect(() => parseGlbBinary(new ArrayBuffer(32))).toThrow(/Unsupported 3D file format/i);
  });

  it('executes async /api/fal Trellis queue lifecycle and persists .glb permanently to Supabase', async () => {
    const mockAuthFetch = vi
      .spyOn(authFetchMod, 'authFetch')
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: async () => ({ request_id: 'req-trellis-18', jobOwnerToken: 'tok-18' }),
      } as unknown as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: async () => ({ status: 'IN_PROGRESS' }),
      } as unknown as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: async () => ({ status: 'COMPLETED' }),
      } as unknown as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: async () => ({ model_mesh: { url: 'https://fal.media/perfume.glb', file_size: 1_500_000 } }),
      } as unknown as Response);

    const stages: string[] = [];
    const res = await generate3dMeshFromImage({
      model: 'fal-ai/trellis',
      imageUrl: 'https://cdn.example.com/perfume.png',
      textureSize: 1024,
      pollIntervalMs: 5,
      persistFn: async () => 'https://supabase.example.com/ai-3d-meshes/perfume.glb',
      onProgress: (p) => stages.push(p.stage),
    });

    expect(mockAuthFetch).toHaveBeenCalledTimes(4);
    expect(res.glbUrl).toBe('https://supabase.example.com/ai-3d-meshes/perfume.glb');
    expect(res.persisted).toBe(true);
    expect(res.creditsUsed).toBe(10);
    expect(res.fileSizeBytes).toBe(1_500_000);
    expect(stages).toContain('submitting');
    expect(stages).toContain('generating');
    expect(stages[stages.length - 1]).toBe('completed');
  });

  it('aborts cleanly with CANCELLED when AbortSignal is triggered', async () => {
    const controller = create3dMeshJobController();
    controller.abort();

    await expect(
      generate3dMeshFromImage({
        model: 'fal-ai/hunyuan3d/v2',
        imageUrl: 'https://cdn.example.com/shoe.png',
        signal: controller.signal,
      })
    ).rejects.toMatchObject({ code: 'CANCELLED' });
  });

  it('ImageTo3dMeshSection UI picks a canvas cutout, converts via Trellis/Hunyuan3D, and shows rotatable GLB viewer', async () => {
    useStore.setState({
      artboards: [
        {
          id: 'ab-3d-test',
          name: 'Product Canvas',
          x: 0,
          y: 0,
          width: 1080,
          height: 1080,
          backgroundColor: '#111111',
          layers: [
            {
              id: 'cutout-bottle',
              type: 'image',
              name: 'Gold Perfume Cutout',
              src: 'https://cdn.example.com/perfume-cutout.png',
              x: 200,
              y: 200,
              width: 400,
              height: 500,
              rotation: 0,
              opacity: 1,
              locked: false,
              visible: true,
              flipX: false,
              flipY: false,
              cornerRadius: 0,
            },
          ],
        },
      ],
      activeArtboardId: 'ab-3d-test',
    });

    const glbBytes = createSyntheticTriangleGlb();
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      arrayBuffer: async () => glbBytes,
    } as unknown as Response);

    vi.spyOn(fal3dMeshService, 'generate3dMeshFromImage').mockResolvedValue({
      glbUrl: 'https://supabase.example.com/ai-3d-meshes/perfume.glb',
      rawProviderUrl: 'https://fal.media/perfume.glb',
      persisted: true,
      requestId: 'req-ui-18',
      model: 'fal-ai/hunyuan3d/v2',
      creditsUsed: 10,
      sourceImageUrl: 'https://cdn.example.com/perfume-cutout.png',
    });

    const onAddSnapshot = vi.fn();
    render(
      <ImageTo3dMeshSection
        currentMockupPreview="https://cdn.example.com/mockup-preview.png"
        onAdd3dSnapshotToCanvas={onAddSnapshot}
      />
    );

    // Expand the collapsible 360 AI .GLB drawer, pick cutout from canvas & switch engine to Hunyuan3D v2
    fireEvent.click(screen.getByTestId('mockup-3d-ai-glb-toggle'));
    fireEvent.click(screen.getByTestId('mesh-pick-layer-cutout-bottle'));
    fireEvent.change(screen.getByTestId('mesh-3d-engine-select'), {
      target: { value: 'fal-ai/hunyuan3d/v2' },
    });

    fireEvent.click(screen.getByTestId('convert-2d-to-3d-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('glb-mesh-viewer')).toBeTruthy();
      expect(screen.getByTestId('download-glb-btn')).toBeTruthy();
      expect(screen.getByTestId('capture-3d-angle-btn')).toBeTruthy();
    });

    // Snap 3D angle back onto Kreathief canvas
    fireEvent.click(screen.getByTestId('capture-3d-angle-btn'));
    expect(onAddSnapshot).toHaveBeenCalledTimes(1);
  });
});
