import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ContextMenu } from '../../components/ContextMenu';
import { CanvasControls } from '../../components/canvas/CanvasControls';
import { useStore } from '../../store/useStore';

describe('ContextMenu & CanvasContextMenu Reliability', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useStore.setState({
      artboards: [
        {
          id: 'ab-1',
          name: 'Main Board',
          x: 0,
          y: 0,
          width: 1000,
          height: 1000,
          backgroundColor: '#0A0A0C',
          layers: [
            {
              id: 'layer-img-1',
              type: 'image',
              name: 'Hero Perfume',
              src: 'https://example.com/perfume.png',
              x: 40,
              y: 60,
              width: 200,
              height: 200,
              rotation: 0,
              opacity: 1,
              locked: false,
              visible: true,
            } as any,
          ],
        },
        {
          id: 'ab-2',
          name: 'Story Board',
          x: 1200,
          y: 0,
          width: 1080,
          height: 1920,
          backgroundColor: '#0A0A0C',
          layers: [
            {
              id: 'layer-txt-2',
              type: 'text',
              name: 'Story Headline',
              text: 'NEW ARRIVAL',
              x: 100,
              y: 200,
              width: 500,
              height: 80,
              fontSize: 48,
              color: '#FAFAFA',
              rotation: 0,
              opacity: 1,
              locked: false,
              visible: true,
            } as any,
          ],
        },
      ],
      activeArtboardId: 'ab-1',
      selectedLayerIds: ['layer-img-1'],
      clipboardLayer: null,
    } as any);
  });

  it('renders ContextMenu with solid opaque Obsidian background and removes dev noise', () => {
    render(<ContextMenu x={120} y={140} layerId="layer-img-1" onClose={vi.fn()} />);

    const menu = screen.getByRole('menu');
    expect(menu.className).toContain('bg-[#121216]');
    expect(menu.className).not.toContain('bg-surface-dark-3/98');

    expect(screen.queryByText(/Copy as React/i)).toBeNull();
    expect(screen.queryByText(/Snap as PNG/i)).toBeNull();
    expect(screen.queryByText(/CORE NODE/i)).toBeNull();
    expect(screen.queryByText(/Match & Cut Out/i)).toBeNull();

    expect(screen.getByText('Hero Perfume')).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: /Copy\s*Ctrl\+C/i })).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: /Cut\s*Ctrl\+X/i })).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: /Duplicate/i })).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: /Center on Canvas/i })).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: /Hide Layer/i })).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: /Lock Layer/i })).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: /^Delete/i })).toBeTruthy();
    // Image layer should expose image AI actions, not SVG export
    expect(screen.getByRole('menuitem', { name: /Remove Background/i })).toBeTruthy();
    expect(screen.queryByRole('menuitem', { name: /Copy as SVG/i })).toBeNull();
  });

  it('executes Copy, Center on Canvas, Hide Layer, Lock Layer, and Delete actions cleanly', () => {
    const onClose = vi.fn();
    const copySpy = vi.spyOn(useStore.getState(), 'copyLayer');
    const updateSpy = vi.spyOn(useStore.getState(), 'updateLayer');
    const deleteSpy = vi.spyOn(useStore.getState(), 'deleteLayer');

    render(<ContextMenu x={100} y={100} layerId="layer-img-1" onClose={onClose} />);

    fireEvent.click(screen.getByRole('menuitem', { name: /Copy\s*Ctrl\+C/i }));
    expect(copySpy).toHaveBeenCalledWith('layer-img-1');
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('menuitem', { name: /Center on Canvas/i }));
    expect(updateSpy).toHaveBeenCalledWith('layer-img-1', { x: 400, y: 400 });

    fireEvent.click(screen.getByRole('menuitem', { name: /Hide Layer/i }));
    expect(updateSpy).toHaveBeenCalledWith('layer-img-1', { visible: false });

    fireEvent.click(screen.getByRole('menuitem', { name: /Lock Layer/i }));
    expect(updateSpy).toHaveBeenCalledWith('layer-img-1', { locked: true });

    fireEvent.click(screen.getByRole('menuitem', { name: /^Delete/i }));
    expect(deleteSpy).toHaveBeenCalledWith('layer-img-1');
  });

  it('routes __canvas__ right-clicks in CanvasControls to opaque CanvasContextMenu instead of layer menu', () => {
    const setContextMenu = vi.fn();

    render(
      <CanvasControls
        selectedLayerIds={[]}
        selectedLayers={[]}
        activeArtboard={useStore.getState().artboards[0]}
        zoom={1}
        handleResizeStart={vi.fn()}
        handleRotateStart={vi.fn()}
        contextMenu={{ x: 200, y: 200, layerId: '__canvas__' }}
        setContextMenu={setContextMenu}
      />
    );

    const menu = screen.getByRole('menu');
    expect(menu.className).toContain('bg-[#121216]');
    expect(menu.className).not.toContain('bg-surface-dark-3/98');
    expect(screen.getByText('Canvas Workspace')).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: /Add Artboard/i })).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: /Paste Here/i })).toBeTruthy();
  });

  it('resolves layers on non-active artboards cleanly when right-clicked', () => {
    render(<ContextMenu x={150} y={150} layerId="layer-txt-2" onClose={vi.fn()} />);

    expect(screen.getByText('Story Headline')).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: /Copy as SVG/i })).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: /Auto-Fix Contrast & Layout/i })).toBeTruthy();
  });
});
