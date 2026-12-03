import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { DrawPanel } from './DrawPanel';
import { BrushType } from '../../types';

describe('DrawPanel brush activation', () => {
  const baseProps = {
    brushColor: '#09090B',
    setBrushColor: vi.fn(),
    brushSize: 10,
    setBrushSize: vi.fn(),
    isDrawing: false,
    setIsDrawing: vi.fn(),
    brushOpacity: 1,
    setBrushOpacity: vi.fn(),
    brushType: BrushType.BASIC,
    setBrushType: vi.fn(),
    brushSmoothing: 50,
    setBrushSmoothing: vi.fn(),
    brushJitter: 0,
    setBrushJitter: vi.fn(),
    onFinishDrawing: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('activates drawing immediately on Pro Studio Brush Preset click without a confirmation modal', () => {
    render(<DrawPanel {...baseProps} />);

    fireEvent.click(screen.getByRole('button', { name: /Pro Ink Fineliner/i }));

    expect(baseProps.setBrushType).toHaveBeenCalledWith(BrushType.BASIC);
    expect(baseProps.setBrushSize).toHaveBeenCalledWith(4);
    expect(baseProps.setIsDrawing).toHaveBeenCalledWith(true);
    expect(screen.queryByText(/Start Drawing\?/i)).not.toBeInTheDocument();
  });

  it('activates drawing in a single click when selecting a Creative Brush tool', () => {
    render(<DrawPanel {...baseProps} />);

    fireEvent.click(screen.getByRole('button', { name: 'Calligraphy' }));

    expect(baseProps.setBrushType).toHaveBeenCalledWith(BrushType.CALLIGRAPHY);
    expect(baseProps.setIsDrawing).toHaveBeenCalledWith(true);
    expect(screen.queryByText(/Start Drawing\?/i)).not.toBeInTheDocument();
  });
});
