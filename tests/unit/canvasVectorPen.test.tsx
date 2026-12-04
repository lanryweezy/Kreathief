import React, { useState } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/react';
import type { VectorPath } from '../../types';
import {
  PEN_CLOSE_SNAP_SCREEN_PX,
  isPenShortcutBlockedTarget,
  constrainPointTo45Deg,
  constrainHandleTo45Deg,
  isWithinCloseRadius,
  buildRubberBandPathD,
  updatePointHandle,
  evaluateCubicBezier,
  findClosestPointOnSegment,
  insertPointIntoPathSegment,
  computeVectorPathBounds,
  buildCommittedVectorLayerPayload,
} from '../../utils/penGeometry';
import { PathEditorOverlay } from '../../components/VectorEditor/PathEditorOverlay';
import { useStore } from '../../store/useStore';

function makeOpenPath(overrides?: Partial<VectorPath>): VectorPath {
  return {
    isClosed: false,
    points: [
      { id: 'p0', x: 100, y: 100, type: 'corner', handleIn: { x: -25, y: 15 } },
      {
        id: 'p1',
        x: 200,
        y: 100,
        type: 'smooth',
        handleIn: { x: -30, y: 0 },
        handleOut: { x: 30, y: 0 },
      },
      {
        id: 'p2',
        x: 150,
        y: 200,
        type: 'smooth',
        handleIn: { x: 20, y: 10 },
        handleOut: { x: -40, y: -20 },
      },
    ],
    ...overrides,
  };
}

function ControlledPathEditor({
  initialPath,
  initialSelected = [],
  zoom = 1,
  panOffset,
  isSpacePanning,
  onPathChange,
}: {
  initialPath: VectorPath;
  initialSelected?: number[];
  zoom?: number;
  panOffset?: { x: number; y: number };
  isSpacePanning?: boolean;
  onPathChange?: (p: VectorPath) => void;
}) {
  const [path, setPath] = useState<VectorPath>(initialPath);
  const [selected, setSelected] = useState<number[]>(initialSelected);

  return (
    <PathEditorOverlay
      path={path}
      zoom={zoom}
      panOffset={panOffset}
      isSpacePanning={isSpacePanning}
      onUpdate={(next) => {
        setPath(next);
        onPathChange?.(next);
      }}
      onSelectPoint={setSelected}
      selectedPointIndices={selected}
    />
  );
}

describe('Improvement #7: Pro Vector Pen Tool (Input-Safe Shortcuts, Shift 45-Deg Lock, Clean Close Ring, Alt Handle Breaking, De Casteljau Split, Exact Bounds, Undo/Redo & Spacebar Reposition)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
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
          layers: [],
        },
      ],
      activeArtboardId: 'ab-1',
    } as any);
  });

  afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
  });

  describe('penGeometry pure helpers', () => {
    it('blocks shortcuts inside inputs, textareas, selects, contentEditable elements, active editable focus, and open dialogs', () => {
      const input = document.createElement('input');
      const textarea = document.createElement('textarea');
      const select = document.createElement('select');
      const editable = document.createElement('div');
      editable.setAttribute('contenteditable', 'true');
      const editableChild = document.createElement('span');
      editable.appendChild(editableChild);
      const canvasDiv = document.createElement('div');

      document.body.append(input, textarea, select, editable, canvasDiv);

      expect(isPenShortcutBlockedTarget(input)).toBe(true);
      expect(isPenShortcutBlockedTarget(textarea)).toBe(true);
      expect(isPenShortcutBlockedTarget(select)).toBe(true);
      expect(isPenShortcutBlockedTarget(editable)).toBe(true);
      expect(isPenShortcutBlockedTarget(editableChild)).toBe(true);
      expect(isPenShortcutBlockedTarget(canvasDiv)).toBe(false);
      expect(isPenShortcutBlockedTarget(document.body)).toBe(false);

      // Even if event target is window/body, focused input blocks shortcuts
      input.focus();
      expect(isPenShortcutBlockedTarget(document.body)).toBe(true);
      input.blur();
      expect(isPenShortcutBlockedTarget(canvasDiv)).toBe(false);

      // Open modal dialog blocks shortcuts
      const dialog = document.createElement('div');
      dialog.setAttribute('role', 'dialog');
      document.body.appendChild(dialog);
      expect(isPenShortcutBlockedTarget(canvasDiv)).toBe(true);
      dialog.remove();
      expect(isPenShortcutBlockedTarget(canvasDiv)).toBe(false);
    });

    it('constrains points and handles cleanly to exact 45-degree rays', () => {
      const horizontal = constrainPointTo45Deg({ x: 100, y: 100 }, { x: 200, y: 112 });
      expect(horizontal.angleDeg).toBe(0);
      expect(horizontal.y).toBeCloseTo(100, 6);
      expect(horizontal.x).toBeGreaterThan(200);

      const diag45 = constrainPointTo45Deg({ x: 100, y: 100 }, { x: 180, y: 175 });
      expect(diag45.angleDeg).toBe(45);
      expect(diag45.x - 100).toBeCloseTo(diag45.y - 100, 6);

      const vertical = constrainPointTo45Deg({ x: 100, y: 100 }, { x: 108, y: 220 });
      expect(vertical.angleDeg).toBe(90);
      expect(vertical.x).toBeCloseTo(100, 6);
      expect(vertical.y).toBeGreaterThan(220);

      const diag135 = constrainPointTo45Deg({ x: 100, y: 100 }, { x: 20, y: 170 });
      expect(diag135.angleDeg).toBe(135);
      expect(100 - diag135.x).toBeCloseTo(diag135.y - 100, 6);

      const zero = constrainPointTo45Deg({ x: 50, y: 60 }, { x: 50, y: 60 });
      expect(zero).toEqual({ x: 50, y: 60, angleDeg: 0 });

      const handle45 = constrainHandleTo45Deg(42, 40);
      expect(handle45.x).toBeCloseTo(handle45.y, 6);
    });

    it('computes zoom-aware close-path snap radius around the start anchor', () => {
      expect(PEN_CLOSE_SNAP_SCREEN_PX).toBe(12);
      const first = { x: 100, y: 100 };

      expect(isWithinCloseRadius({ x: 110, y: 100 }, first, 1)).toBe(true);
      expect(isWithinCloseRadius({ x: 115, y: 100 }, first, 1)).toBe(false);

      expect(isWithinCloseRadius({ x: 105, y: 100 }, first, 2)).toBe(true);
      expect(isWithinCloseRadius({ x: 108, y: 100 }, first, 2)).toBe(false);

      expect(isWithinCloseRadius({ x: 120, y: 100 }, first, 0.5)).toBe(true);
      expect(isWithinCloseRadius({ x: 126, y: 100 }, first, 0.5)).toBe(false);
    });

    it('builds straight or curved rubber-band SVG path strings including closing handleIn', () => {
      const straightLast = { id: 'a', x: 10, y: 20, type: 'corner' as const };
      expect(buildRubberBandPathD(straightLast, { x: 90, y: 40 })).toBe('M 10 20 L 90 40');

      const curvedLast = {
        id: 'b',
        x: 10,
        y: 20,
        type: 'smooth' as const,
        handleOut: { x: 30, y: -10 },
      };
      expect(buildRubberBandPathD(curvedLast, { x: 90, y: 40 })).toBe('M 10 20 C 40 10, 90 40, 90 40');

      const closingFirst = {
        id: 'c',
        x: 100,
        y: 120,
        type: 'smooth' as const,
        handleIn: { x: -20, y: 30 },
      };
      expect(buildRubberBandPathD(curvedLast, { x: 99, y: 118 }, closingFirst)).toBe(
        'M 10 20 C 40 10, 80 150, 100 120'
      );
    });

    it('breaks tangents into independent corner cusps on Alt, preserves symmetry/smoothness otherwise, and locks 45-deg on Shift', () => {
      const smoothPt = {
        id: 's',
        x: 200,
        y: 100,
        type: 'smooth' as const,
        handleIn: { x: -40, y: 0 },
        handleOut: { x: 20, y: 0 },
      };

      const broken = updatePointHandle(smoothPt, 'out', { x: 10, y: 50 }, { breakTangent: true });
      expect(broken.type).toBe('corner');
      expect(broken.handleOut).toEqual({ x: 10, y: 50 });
      expect(broken.handleIn).toEqual({ x: -40, y: 0 });

      const smoothRotated = updatePointHandle(smoothPt, 'out', { x: 0, y: 30 }, { breakTangent: false });
      expect(smoothRotated.type).toBe('smooth');
      expect(smoothRotated.handleOut).toEqual({ x: 0, y: 30 });
      expect(smoothRotated.handleIn?.x).toBeCloseTo(0, 6);
      expect(smoothRotated.handleIn?.y).toBeCloseTo(-40, 6);

      const symPt = { ...smoothPt, type: 'symmetric' as const };
      const symMoved = updatePointHandle(symPt, 'in', { x: -15, y: 25 }, { breakTangent: false });
      expect(symMoved.handleIn).toEqual({ x: -15, y: 25 });
      expect(symMoved.handleOut).toEqual({ x: 15, y: -25 });

      const constrained = updatePointHandle(
        smoothPt,
        'out',
        { x: 50, y: 6 },
        { breakTangent: true, constrain45: true }
      );
      expect(constrained.handleOut?.y).toBeCloseTo(0, 6);
      expect(constrained.handleOut?.x).toBeGreaterThan(50);
    });

    it('subdivides cubic Bezier curves with exact De Casteljau math preserving the curve silhouette identically', () => {
      const archPath: VectorPath = {
        isClosed: false,
        points: [
          { id: 'a', x: 0, y: 100, type: 'smooth', handleOut: { x: 20, y: -120 } },
          { id: 'b', x: 200, y: 100, type: 'smooth', handleIn: { x: -30, y: -80 } },
        ],
      };

      const p0 = { x: 0, y: 100 };
      const p1 = { x: 20, y: -20 };
      const p2 = { x: 170, y: 20 };
      const p3 = { x: 200, y: 100 };

      // Target a point at t = 0.35 on the curve
      const targetOnCurve = evaluateCubicBezier(p0, p1, p2, p3, 0.35);
      const closest = findClosestPointOnSegment(archPath.points[0]!, archPath.points[1]!, targetOnCurve);
      expect(closest.t).toBeCloseTo(0.35, 3);

      const { path: splitPath, insertedIndex } = insertPointIntoPathSegment(archPath, 0, targetOnCurve, 'mid');
      expect(insertedIndex).toBe(1);
      expect(splitPath.points).toHaveLength(3);

      const leftA = splitPath.points[0]!;
      const mid = splitPath.points[1]!;
      const rightB = splitPath.points[2]!;
      const splitT = closest.t;

      // Verify both left and right sub-curves match the original cubic Bezier to sub-micrometer precision
      for (const u of [0.25, 0.5, 0.75]) {
        const leftEval = evaluateCubicBezier(
          leftA,
          { x: leftA.x + leftA.handleOut!.x, y: leftA.y + leftA.handleOut!.y },
          { x: mid.x + mid.handleIn!.x, y: mid.y + mid.handleIn!.y },
          mid,
          u
        );
        const origLeft = evaluateCubicBezier(p0, p1, p2, p3, splitT * u);
        expect(leftEval.x).toBeCloseTo(origLeft.x, 4);
        expect(leftEval.y).toBeCloseTo(origLeft.y, 4);

        const rightEval = evaluateCubicBezier(
          mid,
          { x: mid.x + mid.handleOut!.x, y: mid.y + mid.handleOut!.y },
          { x: rightB.x + rightB.handleIn!.x, y: rightB.y + rightB.handleIn!.y },
          rightB,
          u
        );
        const origRight = evaluateCubicBezier(p0, p1, p2, p3, splitT + (1 - splitT) * u);
        expect(rightEval.x).toBeCloseTo(origRight.x, 4);
        expect(rightEval.y).toBeCloseTo(origRight.y, 4);
      }
    });

    it('computes exact analytical cubic Bezier bounding boxes and artboard-local commit payloads without clipping arcs', () => {
      // Symmetric arch: anchors at y = 100, handles push curve peak analytically up to y = 25!
      const arch: VectorPath = {
        isClosed: false,
        points: [
          { id: 'a', x: 1300, y: 500, type: 'smooth', handleOut: { x: 0, y: -100 } },
          { id: 'b', x: 1400, y: 500, type: 'smooth', handleIn: { x: 0, y: -100 } },
        ],
      };

      const tight = computeVectorPathBounds(arch);
      expect(tight.minX).toBeCloseTo(1300, 4);
      expect(tight.maxX).toBeCloseTo(1400, 4);
      expect(tight.minY).toBeCloseTo(425, 4);
      expect(tight.maxY).toBeCloseTo(500, 4);
      expect(tight.height).toBeCloseTo(75, 4);

      // Commit onto an offset artboard (x: 1200, y: 400) with 6px stroke -> 3px stroke pad, artboard-local coords!
      const payload = buildCommittedVectorLayerPayload(
        arch,
        { x: 1200, y: 400 },
        { hasFill: false, hasStroke: true, strokeWidth: 6, strokeColor: '#ff0066', fillColor: '#00ffaa' }
      );
      expect(payload.x).toBeCloseTo(97, 4); // 1300 - 3 - 1200
      expect(payload.y).toBeCloseTo(22, 4); // 425 - 3 - 400
      expect(payload.width).toBeCloseTo(106, 4);
      expect(payload.height).toBeCloseTo(81, 4);
      expect(payload.color).toBe('transparent');
      expect(payload.stroke).toEqual({ color: '#ff0066', width: 6, cap: 'round', join: 'round' });
      expect(payload.vectorPath.points[0]!.x).toBeCloseTo(3, 4);
      expect(payload.vectorPath.points[0]!.y).toBeCloseTo(78, 4);
    });
  });

  describe('PathEditorOverlay DOM interactions', () => {
    it('ignores P, A, C, G, T, Backspace, Delete, Enter, Escape, Arrow keys when typing in inputs/textareas/contentEditable or with Ctrl/Meta/Alt modifiers', () => {
      const onUpdate = vi.fn();
      const onSelectPoint = vi.fn();
      const onClose = vi.fn();
      const path = makeOpenPath();

      const { getByTestId } = render(
        <div>
          <input data-testid="sidebar-input" type="text" defaultValue="100" />
          <textarea data-testid="sidebar-textarea" defaultValue="notes" />
          <div data-testid="editable-div" contentEditable="true" suppressContentEditableWarning>
            hello
          </div>
          <PathEditorOverlay
            path={path}
            zoom={1}
            onUpdate={onUpdate}
            onSelectPoint={onSelectPoint}
            selectedPointIndices={[1]}
            onClose={onClose}
          />
        </div>
      );

      const keys = ['p', 'a', 'c', 'g', 't', 'Backspace', 'Delete', 'Enter', 'Escape', 'ArrowRight', 'ArrowDown'];

      for (const el of [getByTestId('sidebar-input'), getByTestId('sidebar-textarea'), getByTestId('editable-div')]) {
        el.focus();
        for (const key of keys) {
          fireEvent.keyDown(el, { key, bubbles: true });
        }
        el.blur();
      }

      expect(onUpdate).not.toHaveBeenCalled();
      expect(onClose).not.toHaveBeenCalled();

      // Modifier shortcuts (Ctrl+C, Ctrl+G, Meta+P, Alt+T) on window must also NOT mutate path
      fireEvent.keyDown(window, { key: 'c', ctrlKey: true });
      fireEvent.keyDown(window, { key: 'g', ctrlKey: true });
      fireEvent.keyDown(window, { key: 'p', metaKey: true });
      fireEvent.keyDown(window, { key: 't', altKey: true });
      expect(onUpdate).not.toHaveBeenCalled();
    });

    it('deletes the last anchor on plain Backspace in Pen mode when no input is focused', () => {
      const onUpdate = vi.fn();
      const path = makeOpenPath();

      render(
        <PathEditorOverlay path={path} zoom={1} onUpdate={onUpdate} onSelectPoint={vi.fn()} selectedPointIndices={[]} />
      );

      fireEvent.keyDown(window, { key: 'p' });
      fireEvent.keyDown(window, { key: 'Backspace' });

      expect(onUpdate).toHaveBeenCalledTimes(1);
      const updated: VectorPath = onUpdate.mock.calls[0]![0];
      expect(updated.points).toHaveLength(2);
      expect(updated.points.map((p) => p.id)).toEqual(['p0', 'p1']);
    });

    it('shows close-ring indicator and curved closing rubber-band near anchor 0, and closes path cleanly with zero duplicate point', () => {
      const onUpdate = vi.fn();
      const onSelectPoint = vi.fn();
      const path = makeOpenPath();

      const { getByTestId, queryByTestId } = render(
        <PathEditorOverlay
          path={path}
          zoom={1}
          onUpdate={onUpdate}
          onSelectPoint={onSelectPoint}
          selectedPointIndices={[]}
        />
      );

      fireEvent.keyDown(window, { key: 'p' });
      const surface = getByTestId('pen-click-surface');

      fireEvent.mouseMove(surface, { clientX: 300, clientY: 220 });
      const openRubberBand = getByTestId('pen-rubber-band');
      expect(openRubberBand.getAttribute('d')).toContain('C ');
      expect(queryByTestId('pen-close-ring')).toBeNull();

      fireEvent.mouseMove(surface, { clientX: 105, clientY: 103 });
      expect(getByTestId('pen-close-ring')).toBeTruthy();
      const closingRubberBand = getByTestId('pen-rubber-band');
      expect(closingRubberBand.getAttribute('d')).toBe('M 150 200 C 110 180, 75 115, 100 100');

      fireEvent.mouseDown(surface, { clientX: 104, clientY: 102 });
      fireEvent.mouseUp(document);

      expect(onUpdate).toHaveBeenCalledTimes(1);
      const closedPath: VectorPath = onUpdate.mock.calls[0]![0];
      expect(closedPath.isClosed).toBe(true);
      expect(closedPath.points).toHaveLength(3);
      expect(onSelectPoint).toHaveBeenCalledWith([0]);
    });

    it('also closes cleanly without duplicating points when clicking directly on anchor 0 element', () => {
      const onUpdate = vi.fn();
      const path = makeOpenPath();

      const { container } = render(
        <PathEditorOverlay path={path} zoom={1} onUpdate={onUpdate} onSelectPoint={vi.fn()} selectedPointIndices={[]} />
      );

      fireEvent.keyDown(window, { key: 'p' });
      const firstAnchor = container.querySelector('[data-anchor-index="0"]') as Element;
      expect(firstAnchor).toBeTruthy();

      fireEvent.mouseDown(firstAnchor, { clientX: 100, clientY: 100 });
      fireEvent.mouseUp(document);

      expect(onUpdate).toHaveBeenCalledTimes(1);
      const closedPath: VectorPath = onUpdate.mock.calls[0]![0];
      expect(closedPath.isClosed).toBe(true);
      expect(closedPath.points).toHaveLength(3);
    });

    it('constrains live preview and newly placed segment to exact 45-degree angles when Shift is held', () => {
      const onUpdate = vi.fn();
      const path: VectorPath = {
        isClosed: false,
        points: [{ id: 'p0', x: 150, y: 150, type: 'corner' }],
      };

      const { getByTestId, queryByTestId } = render(
        <PathEditorOverlay path={path} zoom={1} onUpdate={onUpdate} onSelectPoint={vi.fn()} selectedPointIndices={[]} />
      );

      fireEvent.keyDown(window, { key: 'p' });
      const surface = getByTestId('pen-click-surface');

      fireEvent.mouseMove(surface, { clientX: 260, clientY: 158, shiftKey: false });
      expect(queryByTestId('pen-angle-badge')).toBeNull();

      fireEvent.keyDown(window, { key: 'Shift', code: 'ShiftLeft', shiftKey: true });
      expect(getByTestId('pen-angle-badge').textContent).toBe('0°');

      fireEvent.keyUp(window, { key: 'Shift', code: 'ShiftLeft' });
      expect(queryByTestId('pen-angle-badge')).toBeNull();

      fireEvent.mouseMove(surface, { clientX: 260, clientY: 158, shiftKey: true });
      expect(getByTestId('pen-angle-badge').textContent).toBe('0°');

      fireEvent.mouseDown(surface, { clientX: 260, clientY: 158, shiftKey: true });
      fireEvent.mouseUp(document);

      expect(onUpdate).toHaveBeenCalledTimes(1);
      const updated: VectorPath = onUpdate.mock.calls[0]![0];
      expect(updated.points).toHaveLength(2);
      expect(updated.points[1]!.y).toBe(150);
      expect(updated.points[1]!.x).toBeGreaterThan(259);
    });

    it('supports Alt-dragging a Bezier handle to break tangents into an independent sharp cusp', () => {
      const onUpdate = vi.fn();
      const path = makeOpenPath();

      const { container } = render(
        <PathEditorOverlay
          path={path}
          zoom={1}
          onUpdate={onUpdate}
          onSelectPoint={vi.fn()}
          selectedPointIndices={[1]}
        />
      );

      const handleOutEl = container.querySelector('[data-handle-type="out"][data-point-index="1"]') as Element;
      expect(handleOutEl).toBeTruthy();

      fireEvent.mouseDown(handleOutEl, { clientX: 230, clientY: 100, altKey: true });
      fireEvent.mouseMove(document, { clientX: 230, clientY: 140, altKey: true });
      fireEvent.mouseUp(document);

      expect(onUpdate).toHaveBeenCalled();
      const updated: VectorPath = onUpdate.mock.calls[onUpdate.mock.calls.length - 1]![0];
      const pt1 = updated.points[1]!;
      expect(pt1.type).toBe('corner');
      expect(pt1.handleOut).toEqual({ x: 30, y: 40 });
      expect(pt1.handleIn).toEqual({ x: -30, y: 0 });
    });

    it('supports Alt mid-pull while placing a new anchor in Pen mode to freeze handleIn and bend handleOut independently', () => {
      const onUpdate = vi.fn();
      const path: VectorPath = {
        isClosed: false,
        points: [{ id: 'p0', x: 100, y: 100, type: 'corner' }],
      };

      const { getByTestId } = render(
        <PathEditorOverlay path={path} zoom={1} onUpdate={onUpdate} onSelectPoint={vi.fn()} selectedPointIndices={[]} />
      );

      fireEvent.keyDown(window, { key: 'p' });
      const surface = getByTestId('pen-click-surface');

      fireEvent.mouseDown(surface, { clientX: 200, clientY: 100 });
      fireEvent.mouseMove(document, { clientX: 230, clientY: 100, altKey: false });
      fireEvent.mouseMove(document, { clientX: 230, clientY: 150, altKey: true });
      fireEvent.mouseUp(document);

      const lastCall: VectorPath = onUpdate.mock.calls[onUpdate.mock.calls.length - 1]![0];
      const placed = lastCall.points[1]!;
      expect(placed.type).toBe('corner');
      expect(placed.handleIn).toEqual({ x: -30, y: 0 });
      expect(placed.handleOut).toEqual({ x: 30, y: 50 });
    });

    it('supports Spacebar mid-drag to reposition an anchor cleanly while keeping pulled Bezier handles intact, and passes clicks through when idle for canvas Hand-Pan', () => {
      const onUpdate = vi.fn();
      const path: VectorPath = {
        isClosed: false,
        points: [{ id: 'p0', x: 100, y: 100, type: 'corner' }],
      };

      const { getByTestId, rerender } = render(
        <PathEditorOverlay
          path={path}
          zoom={1}
          isSpacePanning={false}
          onUpdate={onUpdate}
          onSelectPoint={vi.fn()}
          selectedPointIndices={[]}
        />
      );

      fireEvent.keyDown(window, { key: 'p' });
      const surface = getByTestId('pen-click-surface');
      expect(surface.className).toContain('pointer-events-auto');

      // Place anchor at (200, 100), pull handles (+30, 0), hold Space, glide (+25, +40), release Space, release mouse
      fireEvent.mouseDown(surface, { clientX: 200, clientY: 100 });
      fireEvent.mouseMove(document, { clientX: 230, clientY: 100 });
      fireEvent.keyDown(window, { key: ' ', code: 'Space' });
      fireEvent.mouseMove(document, { clientX: 255, clientY: 140 });
      fireEvent.keyUp(window, { key: ' ', code: 'Space' });
      fireEvent.mouseUp(document);

      const lastCall: VectorPath = onUpdate.mock.calls[onUpdate.mock.calls.length - 1]![0];
      const movedAnchor = lastCall.points[1]!;
      expect(movedAnchor.x).toBe(225);
      expect(movedAnchor.y).toBe(140);
      expect(movedAnchor.handleOut).toEqual({ x: 30, y: 0 });
      expect(movedAnchor.handleIn).toEqual({ x: -30, y: 0 });

      // Idle Spacebar pan pass-through disables pointer capture on click surface
      rerender(
        <PathEditorOverlay
          path={path}
          zoom={1}
          isSpacePanning={true}
          onUpdate={onUpdate}
          onSelectPoint={vi.fn()}
          selectedPointIndices={[]}
        />
      );
      expect(getByTestId('pen-click-surface').className).toContain('pointer-events-none');
    });

    it('keeps toolbars outside the pan/zoom world stage and converts panned/zoomed clicks accurately', () => {
      const onUpdate = vi.fn();
      const path: VectorPath = {
        isClosed: false,
        points: [{ id: 'p0', x: 20, y: 20, type: 'corner' }],
      };

      const { getByTestId } = render(
        <PathEditorOverlay
          path={path}
          zoom={2}
          panOffset={{ x: 120, y: 60 }}
          onUpdate={onUpdate}
          onSelectPoint={vi.fn()}
          selectedPointIndices={[]}
        />
      );

      const worldStage = getByTestId('pen-world-stage');
      const miniToolbar = getByTestId('pen-mini-toolbar');
      // Toolbar must NEVER be nested inside the pan/zoom transformed world stage
      expect(worldStage.contains(miniToolbar)).toBe(false);

      fireEvent.keyDown(window, { key: 'p' });
      const surface = getByTestId('pen-click-surface');

      // Screen (320, 160) with pan (120, 60) and zoom 2 -> world ((320-120)/2, (160-60)/2) = (100, 50)
      fireEvent.mouseDown(surface, { clientX: 320, clientY: 160 });
      fireEvent.mouseUp(document);

      expect(onUpdate).toHaveBeenCalledTimes(1);
      const updated: VectorPath = onUpdate.mock.calls[0]![0];
      expect(updated.points[1]!.x).toBe(100);
      expect(updated.points[1]!.y).toBe(50);
    });

    it('supports in-session Pen Undo (Ctrl+Z) and Redo (Ctrl+Shift+Z) without leaking to global listeners', () => {
      let latestPath = makeOpenPath();
      const parentBubbleSpy = vi.fn();
      window.addEventListener('keydown', parentBubbleSpy);

      try {
        const { getByTestId } = render(
          <ControlledPathEditor
            initialPath={latestPath}
            onPathChange={(next) => {
              latestPath = next;
            }}
          />
        );

        fireEvent.keyDown(window, { key: 'p' });
        const surface = getByTestId('pen-click-surface');
        fireEvent.mouseDown(surface, { clientX: 320, clientY: 220 });
        fireEvent.mouseUp(document);
        expect(latestPath.points).toHaveLength(4);

        parentBubbleSpy.mockClear();
        fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
        expect(latestPath.points).toHaveLength(3);
        expect(parentBubbleSpy).not.toHaveBeenCalled();

        fireEvent.keyDown(window, { key: 'z', ctrlKey: true, shiftKey: true });
        expect(latestPath.points).toHaveLength(4);
      } finally {
        window.removeEventListener('keydown', parentBubbleSpy);
      }
    });

    it('supports clicking closed-path closing segments to split curves via De Casteljau subdivision and renders the live hover dot on the curve', () => {
      const closedPath = makeOpenPath({ isClosed: true });
      let latestPath = closedPath;

      const { container, getByTestId } = render(
        <ControlledPathEditor
          initialPath={closedPath}
          onPathChange={(next) => {
            latestPath = next;
          }}
        />
      );

      // Closed 3-point path MUST render 3 segment hit targets (0->1, 1->2, and closing 2->0!)
      const closingSeg = container.querySelector('[data-segment-index="2"]') as Element;
      expect(closingSeg).toBeTruthy();

      fireEvent.mouseMove(closingSeg, { clientX: 110, clientY: 150 });
      expect(getByTestId('pen-segment-insert-dot')).toBeTruthy();

      fireEvent.click(closingSeg, { clientX: 110, clientY: 150 });
      expect(latestPath.points).toHaveLength(4);
      // Newly inserted point on curved closing segment must have smooth Bezier handles (not zero-handle corner!)
      const inserted = latestPath.points[3]!;
      expect(inserted.type).toBe('smooth');
      expect(inserted.handleIn).toBeDefined();
      expect(inserted.handleOut).toBeDefined();
    });

    it('supports Arrow-key micro-nudging (1px / Shift 10px), Ctrl+A select-all, and PenToolbar Open/Closed + live styled preview sync', () => {
      const onUpdate = vi.fn();
      const onSelectPoint = vi.fn();
      const path = makeOpenPath();

      const { getByTestId, getByLabelText } = render(
        <PathEditorOverlay
          path={path}
          zoom={1}
          onUpdate={onUpdate}
          onSelectPoint={onSelectPoint}
          selectedPointIndices={[1]}
        />
      );

      // Live styled preview renders immediately
      expect(getByTestId('pen-styled-preview')).toBeTruthy();

      // ArrowRight nudges selected anchor by +1px
      fireEvent.keyDown(window, { key: 'ArrowRight' });
      expect(onUpdate.mock.calls[0]![0].points[1].x).toBe(201);

      // Shift+ArrowDown nudges selected anchor by +10px
      fireEvent.keyDown(window, { key: 'ArrowDown', shiftKey: true });
      expect(onUpdate.mock.calls[1]![0].points[1].y).toBe(110);

      // Ctrl+A selects all anchors
      fireEvent.keyDown(window, { key: 'a', ctrlKey: true });
      expect(onSelectPoint).toHaveBeenCalledWith([0, 1, 2]);

      // PenToolbar Closed Path button updates actual path.isClosed
      fireEvent.keyDown(window, { key: 'p' });
      fireEvent.click(getByLabelText('Closed Path'));
      expect(onUpdate.mock.calls[onUpdate.mock.calls.length - 1]![0].isClosed).toBe(true);
    });
  });
});
