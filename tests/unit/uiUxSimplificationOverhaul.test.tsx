import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { MorphingNavPill } from '../../components/ui/MorphingNavPill';
import { MobileNavBar } from '../../components/MobileNavBar';
import { NavTab } from '../../types';
import { useStore } from '../../store/useStore';

describe('UI/UX Simplification Overhaul Regression Suite', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useStore.setState({
      showAIOverlay: false,
      past: [],
      future: [],
      zoom: 1,
    });
  });

  it('MorphingNavPill stays collapsed with hidden links until toggled and dismisses on Escape', () => {
    const Wrapper: React.FC = () => {
      const [open, setOpen] = React.useState(false);
      return (
        <MemoryRouter>
          <MorphingNavPill
            isOpen={open}
            onToggle={() => setOpen((prev) => !prev)}
            onClose={() => setOpen(false)}
            primaryItems={[
              { label: 'Features', to: '#features', isAnchor: true },
              { label: 'Tools', to: '/tools' },
              { label: 'Pricing', to: '/pricing' },
            ]}
            secondaryItems={[{ label: 'Sign In', to: '/auth?mode=signin' }]}
          />
        </MemoryRouter>
      );
    };

    render(<Wrapper />);
    const toggle = screen.getByRole('button', { name: 'Open navigation menu' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('link', { name: 'Tools' })).not.toBeInTheDocument();

    fireEvent.click(toggle);
    expect(screen.getByRole('button', { name: 'Close navigation menu' })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('link', { name: 'Tools' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Sign In' })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByRole('button', { name: 'Open navigation menu' })).toHaveAttribute('aria-expanded', 'false');
  });

  it('MobileNavBar renders one unified morphing studio dock with Agent trigger and expandable tool links', () => {
    const onSelectTab = vi.fn();
    render(
      <MobileNavBar
        activeTab={NavTab.TEMPLATES}
        onSelectTab={onSelectTab}
        onAddText={vi.fn()}
        onAddShape={vi.fn()}
        onAddImage={vi.fn()}
        onDraw={vi.fn()}
      />
    );

    expect(screen.getByTestId('mobile-toolbar')).toBeInTheDocument();
    const agentBtn = screen.getByTestId('mobile-agent-btn');
    expect(agentBtn).toHaveAttribute('aria-pressed', 'false');

    const toolsToggle = screen.getByRole('button', { name: 'Open studio tools' });
    fireEvent.click(toolsToggle);

    expect(screen.getByTestId('mobile-thumb-controls')).toBeInTheDocument();
    expect(screen.getByTestId('mobile-low-memory-toggle')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Layers' }));
    expect(onSelectTab).toHaveBeenCalledWith(NavTab.LAYERS);
  });
});
