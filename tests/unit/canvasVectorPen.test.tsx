import React from 'react';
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

describe('Improvement #7: Pro Vector Pen Tool (Input-Safe Shortcuts, Shift 45-Deg Lock, Clean Close Ring, Alt Handle Breaking & Curved Rubber-Band)', () => {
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

      // At 100% zoom, world radius is 12
      expect(isWithinCloseRadius({ x: 110, y: 100 }, first, 1)).toBe(true);
      expect(isWithinCloseRadius({ x: 115, y: 100 }, first, 1)).toBe(false);

      // At 200% zoom, world radius tightens to 6
      expect(isWithinCloseRadius({ x: 105, y: 100 }, first, 2)).toBe(true);
      expect(isWithinCloseRadius({ x: 108, y: 100 }, first, 2)).toBe(false);

      // At 50% zoom, world radius expands to 24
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

      // Alt breaks handleOut independently while leaving handleIn untouched
      const broken = updatePointHandle(smoothPt, 'out', { x: 10, y: 50 }, { breakTangent: true });
      expect(broken.type).toBe('corner');
      expect(broken.handleOut).toEqual({ x: 10, y: 50 });
      expect(broken.handleIn).toEqual({ x: -40, y: 0 });

      // Normal drag on smooth keeps opposite collinear with original length (40)
      const smoothRotated = updatePointHandle(smoothPt, 'out', { x: 0, y: 30 }, { breakTangent: false });
      expect(smoothRotated.type).toBe('smooth');
      expect(smoothRotated.handleOut).toEqual({ x: 0, y: 30 });
      expect(smoothRotated.handleIn?.x).toBeCloseTo(0, 6);
      expect(smoothRotated.handleIn?.y).toBeCloseTo(-40, 6);

      // Symmetric drag mirrors handle vector exactly
      const symPt = { ...smoothPt, type: 'symmetric' as const };
      const symMoved = updatePointHandle(symPt, 'in', { x: -15, y: 25 }, { breakTangent: false });
      expect(symMoved.handleIn).toEqual({ x: -15, y: 25 });
      expect(symMoved.handleOut).toEqual({ x: 15, y: -25 });

      // Shift constrains handle vector to exact 45-degree ray
      const constrained = updatePointHandle(
        smoothPt,
        'out',
        { x: 50, y: 6 },
        { breakTangent: true, constrain45: true }
      );
      expect(constrained.handleOut?.y).toBeCloseTo(0, 6);
      expect(constrained.handleOut?.x).toBeGreaterThan(50);
    });
  });

  describe('PathEditorOverlay DOM interactions', () => {
    it('ignores P, A, C, G, T, Backspace, Delete, Enter, Escape when typing in inputs/textareas/contentEditable or with Ctrl/Meta/Alt modifiers', () => {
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

      const keys = ['p', 'a', 'c', 'g', 't', 'Backspace', 'Delete', 'Enter', 'Escape'];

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

      // Enter pen mode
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

      // Activate Pen tool
      fireEvent.keyDown(window, { key: 'p' });

      const surface = getByTestId('pen-click-surface');

      // Move far from anchor 0 -> curved rubber-band visible, no close ring
      fireEvent.mouseMove(surface, { clientX: 300, clientY: 220 });
      const openRubberBand = getByTestId('pen-rubber-band');
      expect(openRubberBand.getAttribute('d')).toContain('C ');
      expect(queryByTestId('pen-close-ring')).toBeNull();

      // Hover within close radius of anchor 0 (100, 100) -> close-ring appears and curve includes p0.handleIn
      fireEvent.mouseMove(surface, { clientX: 105, clientY: 103 });
      expect(getByTestId('pen-close-ring')).toBeTruthy();
      const closingRubberBand = getByTestId('pen-rubber-band');
      // p2 (150, 200) + handleOut (-40, -20) => cp1 (110, 180); p0 (100, 100) + handleIn (-25, 15) => cp2 (75, 115)
      expect(closingRubberBand.getAttribute('d')).toBe('M 150 200 C 110 180, 75 115, 100 100');

      // Click near anchor 0 -> closes path with ZERO duplicate point (length stays 3!)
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

      // Move without Shift first, then press Shift keydown -> preview snaps live without moving mouse
      fireEvent.mouseMove(surface, { clientX: 260, clientY: 158, shiftKey: false });
      expect(queryByTestId('pen-angle-badge')).toBeNull();

      fireEvent.keyDown(window, { key: 'Shift', code: 'ShiftLeft', shiftKey: true });
      expect(getByTestId('pen-angle-badge').textContent).toBe('0°');

      // Release Shift -> badge clears
      fireEvent.keyUp(window, { key: 'Shift', code: 'ShiftLeft' });
      expect(queryByTestId('pen-angle-badge')).toBeNull();

      // Move & click with Shift held -> new point locked to exact y = 150 (0 deg ray)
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

      // Alt+drag handleOut downward by 40px
      fireEvent.mouseDown(handleOutEl, { clientX: 230, clientY: 100, altKey: true });
      fireEvent.mouseMove(document, { clientX: 230, clientY: 140, altKey: true });
      fireEvent.mouseUp(document);

      expect(onUpdate).toHaveBeenCalled();
      const updated: VectorPath = onUpdate.mock.calls[onUpdate.mock.calls.length - 1]![0];
      const pt1 = updated.points[1]!;
      expect(pt1.type).toBe('corner');
      expect(pt1.handleOut).toEqual({ x: 30, y: 40 });
      // Opposite handleIn MUST remain completely untouched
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

      // Place anchor at (200, 100), pull symmetrically first (+30, 0), then hold Alt and pull down (+30, +50)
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
  });
});
