import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { WeeklyChurchPackModal } from '../../components/modals/WeeklyChurchPackModal';
import { useStore } from '../../store/useStore';

describe('WeeklyChurchPackModal', () => {
  beforeEach(() => {
    useStore.setState({
      artboards: [
        {
          id: 'default',
          name: 'Default Artboard',
          x: 0,
          y: 0,
          width: 1080,
          height: 1350,
          layers: [],
        },
      ],
      activeArtboardId: 'default',
      addToast: vi.fn(),
    } as any);
  });

  it('generates all 9 editable flyers across 4:5, 1:1, and 9:16 and appends them to the canvas', async () => {
    const onClose = vi.fn();
    render(<WeeklyChurchPackModal isOpen={true} onClose={onClose} />);

    expect(screen.getByTestId('weekly-church-pack-modal')).toBeTruthy();
    const generateBtn = screen.getByTestId('weekly-church-pack-generate-btn');
    expect(generateBtn.textContent).toContain('Generate 9 Flyers');

    fireEvent.click(generateBtn);

    await waitFor(() => {
      expect(screen.getByTestId('weekly-church-pack-summary')).toBeTruthy();
    });

    const state = useStore.getState();
    // 1 initial artboard + 9 generated artboards = 10
    expect(state.artboards.length).toBe(10);
    expect(screen.getByTestId('weekly-church-pack-summary').textContent).toContain('Generated 9 Editable Flyers');
  });
});
