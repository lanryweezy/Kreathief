import { describe, expect, it, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { Toolbar } from '../../components/Toolbar';
import { useStore } from '../../store/useStore';
import { BrushType, type ImageLayer, type ShapeLayer, type TextLayer } from '../../types';

const SAMPLE_TEXT: TextLayer = {
  id: 'txt-tb-1',
  type: 'text',
  name: 'Headline',
  text: 'STREET HEART',
  x: 100,
  y: 120,
  width: 480,
  height: 90,
  fontFamily: 'Inter',
  fontSize: 64,
  fontWeight: '700',
  fontStyle: 'normal',
  textDecoration: 'none',
  color: '#FFFFFF',
  textAlign: 'left',
  letterSpacing: 0,
  lineHeight: 1.15,
  opacity: 1,
  rotation: 0,
  locked: false,
  visible: true,
};

const SAMPLE_IMAGE: ImageLayer = {
  id: 'img-tb-1',
  type: 'image',
  name: 'Hero Bottle',
  src: 'https://cdn.example.com/bottle.png',
  x: 160,
  y: 160,
  width: 420,
  height: 520,
  flipX: false,
  flipY: false,
  naturalWidth: 420,
  naturalHeight: 520,
  opacity: 1,
  rotation: 0,
  locked: false,
  visible: true,
};

const SAMPLE_SHAPE: ShapeLayer = {
  id: 'shp-tb-1',
  type: 'rectangle',
  name: 'Accent Card',
  x: 80,
  y: 220,
  width: 300,
  height: 180,
  color: '#18181B',
  cornerRadius: 16,
  opacity: 1,
  rotation: 0,
  locked: false,
  visible: true,
};

describe('Simplified Contextual Toolbar & Pro Eraser Studio (Toolbar.tsx)', () => {
  beforeEach(() => {
    useStore.setState({
      artboards: [
        {
          id: 'ab-tb',
          name: 'Main',
          x: 0,
          y: 0,
          width: 1080,
          height: 1080,
          backgroundColor: '#0A0A0C',
          layers: [SAMPLE_TEXT, SAMPLE_IMAGE, SAMPLE_SHAPE],
        },
      ],
      activeArtboardId: 'ab-tb',
      selectedLayerIds: [],
      isPenMode: false,
      brushType: BrushType.BASIC,
      eraserMode: 'partial',
      isSpatialPinMode: false,
      refineBrushMode: 'none',
      refineBrushSize: 30,
      refineBrushHardness: 80,
      refineBrushOpacity: 100,
    });
  });

  it('shows the 5-icon tool dock ONLY in Canvas mode and hides it on Text, Shape, Image, and Multi-Select', () => {
    const { rerender } = render(<Toolbar uploadedImage={null} />);

    // Canvas mode: Select, Pen, Brush, Eraser, Pin
    const dock = screen.getByTestId('canvas-tool-dock');
    expect(dock.querySelectorAll('button')).toHaveLength(5);
    expect(screen.getByRole('button', { name: 'Eraser Tool (E)' })).toBeTruthy();

    // Text mode: canvas drawing dock must NOT appear
    useStore.setState({ selectedLayerIds: [SAMPLE_TEXT.id] });
    rerender(<Toolbar uploadedImage={null} />);
    expect(screen.queryByTestId('canvas-tool-dock')).toBeNull();

    // Shape mode: canvas drawing dock must NOT appear
    useStore.setState({ selectedLayerIds: [SAMPLE_SHAPE.id] });
    rerender(<Toolbar uploadedImage={null} />);
    expect(screen.queryByTestId('canvas-tool-dock')).toBeNull();

    // Image mode: canvas drawing dock must NOT appear
    useStore.setState({ selectedLayerIds: [SAMPLE_IMAGE.id] });
    rerender(<Toolbar uploadedImage={null} />);
    expect(screen.queryByTestId('canvas-tool-dock')).toBeNull();

    // Multi-Select mode: canvas drawing dock must NOT appear
    useStore.setState({ selectedLayerIds: [SAMPLE_TEXT.id, SAMPLE_SHAPE.id] });
    rerender(<Toolbar uploadedImage={null} />);
    expect(screen.queryByTestId('canvas-tool-dock')).toBeNull();
  });

  it('activates the Precision/Whole Canvas Eraser bar when clicking Eraser in Canvas mode', () => {
    render(<Toolbar uploadedImage={null} />);

    fireEvent.click(screen.getByRole('button', { name: 'Eraser Tool (E)' }));
    expect(useStore.getState().isPenMode).toBe(true);
    expect(useStore.getState().brushType).toBe(BrushType.ERASER);

    expect(screen.getByTestId('canvas-eraser-bar')).toBeTruthy();
    expect(screen.getByText('Precision')).toBeTruthy();
    expect(screen.getByText('Whole')).toBeTruthy();
    expect(screen.getByTestId('eraser-size-slider')).toBeTruthy();

    fireEvent.click(screen.getByText('Whole'));
    expect(useStore.getState().eraserMode).toBe('stroke');

    fireEvent.click(screen.getByText('Done'));
    expect(useStore.getState().isPenMode).toBe(false);
  });

  it('provides 1-click Image Eraser and focused Soft/Hard + Flow Image Eraser Studio bar', () => {
    useStore.setState({ selectedLayerIds: [SAMPLE_IMAGE.id] });
    render(<Toolbar uploadedImage={null} />);

    // Core direct actions including 1-click Image Eraser
    expect(screen.getByRole('button', { name: 'Remove Background' })).toBeTruthy();
    expect(screen.getByTestId('image-nb3-edit-btn')).toBeTruthy();
    expect(screen.getByTestId('image-eraser-btn')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cutout and Mask Tools' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Crop Image' })).toBeTruthy();

    // Clicking Image Eraser switches cleanly into the focused Pro Image Eraser Studio bar
    fireEvent.click(screen.getByTestId('image-eraser-btn'));
    expect(useStore.getState().refineBrushMode).toBe('erase');
    expect(screen.getByTestId('image-eraser-bar')).toBeTruthy();
    expect(screen.getByTestId('image-eraser-mode-erase')).toBeTruthy();
    expect(screen.getByTestId('image-eraser-mode-restore')).toBeTruthy();
    expect(screen.getByTestId('image-eraser-size')).toBeTruthy();
    expect(screen.getByTestId('image-eraser-hardness')).toBeTruthy();
    expect(screen.getByTestId('image-eraser-opacity')).toBeTruthy();

    // Switching to Restore updates store cleanly
    fireEvent.click(screen.getByTestId('image-eraser-mode-restore'));
    expect(useStore.getState().refineBrushMode).toBe('restore');

    // Clicking Done exits cleanly back to normal Image bar
    fireEvent.click(screen.getByTestId('image-eraser-done-btn'));
    expect(useStore.getState().refineBrushMode).toBe('none');
    expect(screen.queryByTestId('image-eraser-bar')).toBeNull();
  });

  it('replaces inline text spacing sprawl with Spacing popover and unlocks inline AI Rewrite tones', () => {
    useStore.setState({ selectedLayerIds: [SAMPLE_TEXT.id] });
    render(<Toolbar uploadedImage={null} />);

    expect(screen.queryByTitle('Letter Spacing (Tracking)')).toBeNull();
    expect(screen.queryByTitle('Line Height (Leading)')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Spacing, Auto-Fit and Writing Direction' }));
    expect(screen.getByTitle('Letter Spacing')).toBeTruthy();
    expect(screen.getByTitle('Line Height')).toBeTruthy();
    expect(screen.getByTestId('text-autofit-toggle')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'AI Rewrite' }));
    expect(screen.getByText('AI Rewrite')).toBeTruthy();
    expect(screen.getByText('Make Shorter')).toBeTruthy();
    expect(screen.getByText('Open Copy Agent')).toBeTruthy();
  });

  it('removes duplicated floating-bar layer buttons from top bar while keeping Position popover and Inspect icon', () => {
    useStore.setState({ selectedLayerIds: [SAMPLE_SHAPE.id] });
    render(<Toolbar uploadedImage={null} />);

    expect(screen.queryByTitle('Bring Forward')).toBeNull();
    expect(screen.queryByTitle('Send Backward')).toBeNull();
    expect(screen.queryByTitle('Duplicate (Ctrl+D)')).toBeNull();

    const posBtn = screen.getByRole('button', { name: 'Position, size and rotation' });
    fireEvent.click(posBtn);
    expect(screen.getByText('Position & Size')).toBeTruthy();
    expect(screen.getByText('Rotation & 3D Tilt')).toBeTruthy();

    expect(screen.getByTestId('context-properties-rail-toggle')).toBeTruthy();
  });
});
