import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { SmartSuggestions } from './SmartSuggestions';
import { useStore } from '../../store/useStore';
import { NavTab } from '../../types';

describe('SmartSuggestions wired canvas actions', () => {
  const mocks = {
    updateLayer: vi.fn(),
    saveToHistory: vi.fn(),
    alignLayers: vi.fn(),
    distributeLayers: vi.fn(),
    groupSelected: vi.fn(),
    convertToComponent: vi.fn(),
    setActiveTab: vi.fn(),
    setShowAIOverlay: vi.fn(),
    addToast: vi.fn(),
  };

  const sampleLayers = [
    {
      id: 'txt-1',
      type: 'text',
      name: 'Title',
      x: 10,
      y: 20,
      width: 200,
      height: 40,
      fontSize: 33,
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
    },
    {
      id: 'shp-1',
      type: 'rectangle',
      name: 'Box',
      x: 50,
      y: 80,
      width: 120,
      height: 120,
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
    },
  ] as any[];

  beforeEach(() => {
    vi.clearAllMocks();
    useStore.setState({
      ...mocks,
      selectedLayerIds: ['txt-1', 'shp-1'],
    } as any);
  });

  it('invokes real store actions for align, spacing, group, component, font-size, remove-bg, match-colors, and lock-ratio', () => {
    const onApply = vi.fn();
    const suggestions = [
      { id: 'align', type: 'multi', label: 'Align', icon: 'AlignCenter', action: () => {} },
      { id: 'spacing', type: 'multi', label: 'Equal spacing', icon: 'Spacing', action: () => {} },
      { id: 'group', type: 'multi', label: 'Group', icon: 'Group', action: () => {} },
      { id: 'component', type: 'multi', label: 'Make component', icon: 'Layers', action: () => {} },
      { id: 'font-size', type: 'text', label: 'Recommended: 34px', icon: 'Text', action: () => {} },
      { id: 'lock-ratio', type: 'shape', label: 'Lock ratio', icon: 'Lock', action: () => {} },
      { id: 'remove-bg', type: 'image', label: 'Remove background', icon: 'Scissors', action: () => {} },
      { id: 'match-colors', type: 'image', label: 'Match brand colors', icon: 'EyeDropper', action: () => {} },
    ];

    render(
      <SmartSuggestions
        suggestions={suggestions}
        onDismiss={vi.fn()}
        onApply={onApply}
        selectedIds={['txt-1', 'shp-1']}
        layers={sampleLayers}
        zoom={1}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Align' }));
    expect(mocks.alignLayers).toHaveBeenCalledWith('center');

    fireEvent.click(screen.getByRole('button', { name: 'Equal spacing' }));
    expect(mocks.distributeLayers).toHaveBeenCalledWith('horizontal');

    fireEvent.click(screen.getByRole('button', { name: 'Group' }));
    expect(mocks.groupSelected).toHaveBeenCalledTimes(1);

    useStore.setState({ selectedLayerIds: ['group-1'] } as any);
    fireEvent.click(screen.getByRole('button', { name: 'Make component' }));
    expect(mocks.groupSelected).toHaveBeenCalledTimes(2);
    expect(mocks.convertToComponent).toHaveBeenCalledWith('group-1');

    fireEvent.click(screen.getByRole('button', { name: 'Recommended: 34px' }));
    expect(mocks.saveToHistory).toHaveBeenCalled();
    expect(mocks.updateLayer).toHaveBeenCalledWith('txt-1', { fontSize: 34 });

    fireEvent.click(screen.getByRole('button', { name: 'Lock ratio' }));
    expect(mocks.updateLayer).toHaveBeenCalledWith('txt-1', { lockProportions: true });
    expect(mocks.updateLayer).toHaveBeenCalledWith('shp-1', { lockProportions: true });

    fireEvent.click(screen.getByRole('button', { name: 'Remove background' }));
    expect(mocks.setShowAIOverlay).toHaveBeenCalledWith(true, 'assistant');
    expect(mocks.addToast).toHaveBeenCalledWith('Opened Kreathief Agent for background removal', 'info');

    fireEvent.click(screen.getByRole('button', { name: 'Match brand colors' }));
    expect(mocks.setActiveTab).toHaveBeenCalledWith(NavTab.BRAND);
    expect(mocks.addToast).toHaveBeenCalledWith('Opened Brand Kit to match colors', 'info');

    expect(onApply).toHaveBeenCalledTimes(8);
  });
});
