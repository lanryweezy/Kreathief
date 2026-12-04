import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, cleanup, act } from '@testing-library/react';
import type { Artboard, ImageLayer } from '../../types';
import {
  screenDeltaToLayerLocalCropDelta,
  computeCropRectFromDrag,
  fitCropToAspectRatio,
  computeRotatedAppliedCropGeometry,
  computeRotatedCropToolbarAnchor,
} from '../../utils/cropGeometry';
import { CropOverlay } from '../../components/canvas/CropOverlay';
import { ImageLayerItem } from '../../components/canvas/LayerItems';
import { useStore } from '../../store/useStore';

function makeImageLayer(overrides: Partial<ImageLayer> = {}): ImageLayer {
  return {
    id: 'img-crop-1',
    type: 'image',
    name: 'Hero Photo',
    src: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
    x: 100,
    y: 100,
    width: 400,
    height: 300,
    naturalWidth: 800,
    naturalHeight: 600,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    flipX: false,
    flipY: false,
    filters: {
      brightness: 100,
      contrast: 100,
      saturation: 100,
      grayscale: 0,
      sepia: 0,
      blur: 0,
      hueRotate: 0,
      vignette: 0,
      opacity: 1,
    },
    ...overrides,
  } as ImageLayer;
}

describe('Improvement #8: Pro Image Crop Overlay (8-Handle Crop, Rotation Parity, Shift Aspect Lock, Preset Ratios, Rule-of-Thirds Grid & Double-Click Toggle)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const img = makeImageLayer();
    const artboard: Artboard = {
      id: 'ab-1',
      name: 'Page 1',
      x: 0,
      y: 0,
      width: 1000,
      height: 800,
      backgroundColor: '#ffffff',
      layers: [img],
    };
    useStore.setState({
      artboards: [artboard],
      activeArtboardId: 'ab-1',
      selectedLayerIds: [img.id],
      isCropMode: true,
      croppingLayerId: img.id,
      cropArea: { x: 0, y: 0, width: 800, height: 600 },
      cropAspectRatio: null,
      past: [],
      future: [],
    } as any);
  });

  afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
  });

  describe('cropGeometry pure helpers', () => {
    it('inverse-rotates screen pointer deltas into layer-local natural coordinates accurately', () => {
      // 0 deg, zoom = 2, imgScale = 0.5 -> scale product = 1
      expect(screenDeltaToLayerLocalCropDelta(100, -40, 2, 0.5, 0)).toEqual({ x: 100, y: -40 });

      // 90 deg clockwise: local +X points screen DOWN, local +Y points screen LEFT
      const downAt90 = screenDeltaToLayerLocalCropDelta(0, 60, 1, 1, 90);
      expect(downAt90.x).toBeCloseTo(60, 5);
      expect(downAt90.y).toBeCloseTo(0, 5);

      const leftAt90 = screenDeltaToLayerLocalCropDelta(-60, 0, 1, 1, 90);
      expect(leftAt90.x).toBeCloseTo(0, 5);
      expect(leftAt90.y).toBeCloseTo(60, 5);

      // 180 deg: screen right maps to local -X
      const rightAt180 = screenDeltaToLayerLocalCropDelta(50, 0, 1, 1, 180);
      expect(rightAt180.x).toBeCloseTo(-50, 5);
      expect(rightAt180.y).toBeCloseTo(0, 5);
    });

    it('computes free-mode 8-handle edge/corner crop drags with strict clamping', () => {
      const start = { x: 100, y: 100, width: 400, height: 300 };

      // West edge moves x & width while keeping right (500) fixed
      const wDrag = computeCropRectFromDrag({
        handle: 'w',
        startCrop: start,
        dx: 50,
        dy: 99,
        naturalWidth: 800,
        naturalHeight: 600,
      });
      expect(wDrag).toEqual({ x: 150, y: 100, width: 350, height: 300 });

      // East edge clamps to naturalWidth
      const eDrag = computeCropRectFromDrag({
        handle: 'e',
        startCrop: start,
        dx: 999,
        dy: -50,
        naturalWidth: 800,
        naturalHeight: 600,
      });
      expect(eDrag).toEqual({ x: 100, y: 100, width: 700, height: 300 });

      // North edge enforces MIN_CROP_PX
      const nDrag = computeCropRectFromDrag({
        handle: 'n',
        startCrop: start,
        dx: 20,
        dy: 500,
        naturalWidth: 800,
        naturalHeight: 600,
        minSize: 20,
      });
      expect(nDrag).toEqual({ x: 100, y: 380, width: 400, height: 20 });

      // South edge adjusts height cleanly
      const sDrag = computeCropRectFromDrag({
        handle: 's',
        startCrop: start,
        dx: 0,
        dy: -100,
        naturalWidth: 800,
        naturalHeight: 600,
      });
      expect(sDrag).toEqual({ x: 100, y: 100, width: 400, height: 200 });
    });

    it('strictly preserves locked aspect ratios on both corner and edge drags even against image boundaries', () => {
      const start = { x: 200, y: 150, width: 300, height: 300 };

      // SE corner with 1:1 lock pushed far past bottom boundary -> never stretches!
      const seLocked = computeCropRectFromDrag({
        handle: 'se',
        startCrop: start,
        dx: 500,
        dy: 50,
        naturalWidth: 800,
        naturalHeight: 600,
        lockedAspectRatio: 1,
      });
      expect(seLocked.width).toBeCloseTo(seLocked.height, 5);
      expect(seLocked.x + seLocked.width).toBeLessThanOrEqual(800);
      expect(seLocked.y + seLocked.height).toBeLessThanOrEqual(600);
      expect(seLocked.width).toBeCloseTo(450, 5); // limited by 600 - 150 = 450

      // East edge with 16:9 lock adjusts height symmetrically around centerY
      const eLocked = computeCropRectFromDrag({
        handle: 'e',
        startCrop: { x: 100, y: 150, width: 320, height: 180 },
        dx: 160,
        dy: 0,
        naturalWidth: 800,
        naturalHeight: 600,
        lockedAspectRatio: 16 / 9,
      });
      expect(eLocked.width).toBeCloseTo(480, 5);
      expect(eLocked.height).toBeCloseTo(270, 5);
      expect(eLocked.width / eLocked.height).toBeCloseTo(16 / 9, 5);
    });

    it('fits preset ratios (1:1, 4:5, 16:9) centered cleanly inside natural bounds', () => {
      const full = { x: 0, y: 0, width: 800, height: 600 };

      const sq = fitCropToAspectRatio(full, 800, 600, 1);
      expect(sq).toEqual({ x: 100, y: 0, width: 600, height: 600 });

      const portrait = fitCropToAspectRatio(full, 800, 600, 4 / 5);
      expect(portrait).toEqual({ x: 160, y: 0, width: 480, height: 600 });

      const wide = fitCropToAspectRatio(full, 800, 600, 16 / 9);
      expect(wide.width).toBeCloseTo(800, 5);
      expect(wide.height).toBeCloseTo(450, 5);
      expect(wide.x).toBeCloseTo(0, 5);
      expect(wide.y).toBeCloseTo(75, 5);
    });

    it('keeps cropped pixels stationary on screen when applying crop to rotated images (0, 45, 90 deg)', () => {
      // 90 deg clockwise rotated 200x100 layer at (100, 100) (center = (200, 150))
      const rot90Layer = makeImageLayer({
        x: 100,
        y: 100,
        width: 200,
        height: 100,
        naturalWidth: 200,
        naturalHeight: 100,
        rotation: 90,
      });
      // Crop local right half (x: 100..200, y: 0..100) -> screen bottom half!
      const applied90 = computeRotatedAppliedCropGeometry(rot90Layer, { x: 100, y: 0, width: 100, height: 100 });
      expect(applied90.x).toBeCloseTo(150, 5);
      expect(applied90.y).toBeCloseTo(150, 5);
      expect(applied90.width).toBeCloseTo(100, 5);
      expect(applied90.height).toBeCloseTo(100, 5);

      // 45 deg rotated layer: verify crop center maps to exact same world pixel before and after applyCrop
      const rot45Layer = makeImageLayer({
        x: 200,
        y: 150,
        width: 400,
        height: 300,
        naturalWidth: 800,
        naturalHeight: 600,
        rotation: 45,
      });
      const nextCrop = { x: 200, y: 100, width: 400, height: 300 };
      const applied45 = computeRotatedAppliedCropGeometry(rot45Layer, nextCrop);

      // Expected world position of nextCrop's center before commit (scale = 0.5)
      const oldCenterX = 200 + 200;
      const oldCenterY = 150 + 150;
      const localDeltaX = (200 + 200 - 400) * 0.5; // 0
      const localDeltaY = (100 + 150 - 300) * 0.5; // -25
      const rad = (45 * Math.PI) / 180;
      const expectedWorldCenterX = oldCenterX + localDeltaX * Math.cos(rad) - localDeltaY * Math.sin(rad);
      const expectedWorldCenterY = oldCenterY + localDeltaX * Math.sin(rad) + localDeltaY * Math.cos(rad);

      expect(applied45.x + applied45.width / 2).toBeCloseTo(expectedWorldCenterX, 5);
      expect(applied45.y + applied45.height / 2).toBeCloseTo(expectedWorldCenterY, 5);

      // Toolbar anchor sits upright below the rotated bounding box
      const anchor = computeRotatedCropToolbarAnchor(rot90Layer, { x: 0, y: 0, width: 200, height: 100 }, 1);
      expect(anchor.x).toBeCloseTo(200, 5);
      expect(anchor.y).toBeCloseTo(250, 5); // centerY 150 + half of rotated 200px width
    });
  });

  describe('CropOverlay & ImageLayerItem DOM interactions', () => {
    it('renders all 8 crop handles (nw/ne/sw/se + n/s/e/w) with rotated cursors, rotated frame parity, and upright controls bar', () => {
      const rotLayer = makeImageLayer({ rotation: 90 });
      const { container, getByTestId } = render(<CropOverlay layer={rotLayer} zoom={1} />);

      const handles = ['nw', 'ne', 'sw', 'se', 'n', 's', 'e', 'w'];
      for (const h of handles) {
        expect(container.querySelector(`[data-crop-handle="${h}"]`)).toBeTruthy();
      }

      const rotatedFrame = getByTestId('crop-rotated-frame');
      expect(rotatedFrame.style.transform).toBe('rotate(90deg)');

      // North edge handle on a 90-deg rotated image gets ew-resize cursor!
      const northHandle = container.querySelector('[data-crop-handle="n"]') as HTMLElement;
      expect(northHandle.style.cursor).toBe('ew-resize');

      // Controls bar stays upright OUTSIDE the rotated frame
      const controlsBar = getByTestId('crop-controls-bar');
      expect(rotatedFrame.contains(controlsBar)).toBe(false);
    });

    it('supports dragging side edge bars (e, n) and inverse-rotates drag deltas on a 90-deg rotated image', () => {
      // Unrotated image: width=400, naturalWidth=800 => imgScale = 0.5 (1 screen px = 2 natural px at zoom=1)
      const layer = makeImageLayer({ rotation: 0 });
      const { container, rerender } = render(<CropOverlay layer={layer} zoom={1} />);

      const eastHandle = container.querySelector('[data-crop-handle="e"]') as HTMLElement;
      fireEvent.pointerDown(eastHandle, { clientX: 500, clientY: 250, pointerId: 1 });
      fireEvent.pointerMove(eastHandle, { clientX: 450, clientY: 250, pointerId: 1 });
      fireEvent.pointerUp(eastHandle, { pointerId: 1 });

      // -50 screen px / 0.5 imgScale = -100 natural px -> width 700, height untouched 600
      expect(useStore.getState().cropArea).toEqual({ x: 0, y: 0, width: 700, height: 600 });

      // Reset and test 90-deg clockwise rotated image: dragging UP (-50 screen Y) shrinks local +X width by 100!
      act(() => {
        useStore.getState().setCropArea({ x: 0, y: 0, width: 800, height: 600 });
      });
      const rot90 = makeImageLayer({ rotation: 90 });
      rerender(<CropOverlay layer={rot90} zoom={1} />);

      const rotEast = container.querySelector('[data-crop-handle="e"]') as HTMLElement;
      fireEvent.pointerDown(rotEast, { clientX: 300, clientY: 450, pointerId: 2 });
      fireEvent.pointerMove(rotEast, { clientX: 300, clientY: 400, pointerId: 2 });
      fireEvent.pointerUp(rotEast, { pointerId: 2 });

      expect(useStore.getState().cropArea.width).toBeCloseTo(700, 4);
      expect(useStore.getState().cropArea.height).toBeCloseTo(600, 4);
    });

    it('supports Shift aspect-ratio lock during drag and preset ratio buttons (1:1, 4:5, 16:9, Free)', () => {
      const layer = makeImageLayer();
      const { container, getByTestId } = render(<CropOverlay layer={layer} zoom={1} />);

      // Click 1:1 preset -> centered 600x600 square + store aspect ratio locked to 1
      fireEvent.click(getByTestId('crop-preset-1:1'));
      expect(useStore.getState().cropAspectRatio).toBe(1);
      expect(useStore.getState().cropArea).toEqual({ x: 100, y: 0, width: 600, height: 600 });

      // Drag SE corner asymmetrically -> strictly preserves 1:1 ratio
      const seHandle = container.querySelector('[data-crop-handle="se"]') as HTMLElement;
      fireEvent.pointerDown(seHandle, { clientX: 400, clientY: 400, pointerId: 1 });
      fireEvent.pointerMove(seHandle, { clientX: 350, clientY: 390, pointerId: 1 });
      fireEvent.pointerUp(seHandle, { pointerId: 1 });
      const afterSq = useStore.getState().cropArea;
      expect(afterSq.width).toBeCloseTo(afterSq.height, 4);

      // Click 4:5 and 16:9 presets
      fireEvent.click(getByTestId('crop-preset-4:5'));
      const after45 = useStore.getState().cropArea;
      expect(after45.width / after45.height).toBeCloseTo(4 / 5, 4);

      fireEvent.click(getByTestId('crop-preset-16:9'));
      const after169 = useStore.getState().cropArea;
      expect(after169.width / after169.height).toBeCloseTo(16 / 9, 4);

      // Switch back to Free and test Shift-lock during drag
      fireEvent.click(getByTestId('crop-preset-free'));
      expect(useStore.getState().cropAspectRatio).toBeNull();

      act(() => {
        useStore.getState().setCropArea({ x: 0, y: 0, width: 800, height: 600 }); // 4:3 starting aspect
      });

      fireEvent.pointerDown(seHandle, { clientX: 500, clientY: 400, shiftKey: true, pointerId: 2 });
      fireEvent.pointerMove(seHandle, { clientX: 400, clientY: 395, shiftKey: true, pointerId: 2 });
      fireEvent.pointerUp(seHandle, { pointerId: 2 });

      const afterShift = useStore.getState().cropArea;
      expect(afterShift.width / afterShift.height).toBeCloseTo(800 / 600, 4);
    });

    it('reveals the Rule-of-Thirds grid while dragging and hides it at rest', () => {
      const layer = makeImageLayer();
      const { getByTestId } = render(<CropOverlay layer={layer} zoom={1} />);

      const thirds = getByTestId('crop-thirds-grid');
      const frame = getByTestId('crop-frame');

      expect(thirds.getAttribute('data-active')).toBe('false');

      fireEvent.pointerDown(frame, { clientX: 250, clientY: 250, pointerId: 1 });
      expect(thirds.getAttribute('data-active')).toBe('true');

      fireEvent.pointerUp(frame, { pointerId: 1 });
      expect(thirds.getAttribute('data-active')).toBe('false');
    });

    it('supports double-clicking an image layer to enter crop mode and double-clicking crop frame to apply & exit cleanly', async () => {
      const layer = makeImageLayer({
        rotation: 90,
        x: 100,
        y: 100,
        width: 200,
        height: 100,
        naturalWidth: 200,
        naturalHeight: 100,
      });
      useStore.setState({
        artboards: [
          {
            id: 'ab-1',
            name: 'Page 1',
            x: 0,
            y: 0,
            width: 1000,
            height: 800,
            backgroundColor: '#ffffff',
            layers: [layer],
          },
        ],
        activeArtboardId: 'ab-1',
        isCropMode: false,
        croppingLayerId: null,
        cropArea: { x: 0, y: 0, width: 0, height: 0 },
      } as any);

      const { getByRole, unmount } = render(
        <ImageLayerItem
          layer={layer}
          isSelected={true}
          isHovered={false}
          onPointerDown={vi.fn()}
          onResize={vi.fn()}
          onRotate={vi.fn()}
          onContextMenu={vi.fn()}
          zoom={1}
        />
      );

      // 1) Double-click ImageLayerItem -> enters crop mode cleanly
      await act(async () => {
        fireEvent.doubleClick(getByRole('img'));
      });
      expect(useStore.getState().isCropMode).toBe(true);
      expect(useStore.getState().croppingLayerId).toBe(layer.id);
      expect(useStore.getState().cropArea).toEqual({ x: 0, y: 0, width: 200, height: 100 });
      unmount();

      // 2) Adjust crop to local right half and double-click crop frame -> commits rotated geometry & exits!
      act(() => {
        useStore.getState().setCropArea({ x: 100, y: 0, width: 100, height: 100 });
      });

      const { getByTestId } = render(<CropOverlay layer={layer} zoom={1} />);
      await act(async () => {
        fireEvent.doubleClick(getByTestId('crop-frame'));
      });

      const st = useStore.getState();
      expect(st.isCropMode).toBe(false);
      expect(st.croppingLayerId).toBeNull();
      const committed = st.artboards[0]!.layers[0] as ImageLayer;
      expect(committed.x).toBeCloseTo(150, 4);
      expect(committed.y).toBeCloseTo(150, 4);
      expect(committed.width).toBeCloseTo(100, 4);
      expect(committed.height).toBeCloseTo(100, 4);
      expect(committed.crop).toEqual({ x: 100, y: 0, width: 100, height: 100 });
    });

    it('guards Escape/Enter crop shortcuts when typing in an input field', () => {
      const layer = makeImageLayer();
      const { getByTestId } = render(
        <div>
          <input data-testid="side-input" type="text" />
          <CropOverlay layer={layer} zoom={1} />
        </div>
      );

      const input = getByTestId('side-input');
      input.focus();
      fireEvent.keyDown(input, { key: 'Escape', bubbles: true });
      expect(useStore.getState().isCropMode).toBe(true);
      input.blur();

      fireEvent.keyDown(window, { key: 'Escape' });
      expect(useStore.getState().isCropMode).toBe(false);
    });
  });
});
