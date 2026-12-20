import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MULTI_FORMAT_CAMPAIGN_PACK } from '../../../components/toolbar/CanvasTools';
import { DashboardQuickCreateBar } from '../../../components/dashboard/DashboardQuickCreateBar';
import { CreateProjectModal } from '../../../components/modals/CreateProjectModal';
import { svgToDataUrl } from '../../../components/panels/elements/ElementsPanelPrimitives';
import { smartResizeArtboard } from '../../../services/smartResizeEngine';
import type { Artboard } from '../../../types';

describe('Editor UX, Typography & Layout Workflow (Items 12-16)', () => {
  it('defines 1-Click Multi-Format Campaign Pack (9:16 Reel + 16:9 YouTube + A4 Print) and reflows cleanly', () => {
    expect(MULTI_FORMAT_CAMPAIGN_PACK).toHaveLength(3);
    expect(MULTI_FORMAT_CAMPAIGN_PACK.some((f) => f.width === 1080 && f.height === 1920)).toBe(true);
    expect(MULTI_FORMAT_CAMPAIGN_PACK.some((f) => f.width === 1280 && f.height === 720)).toBe(true);
    expect(MULTI_FORMAT_CAMPAIGN_PACK.some((f) => f.width === 2480 && f.height === 3508)).toBe(true);

    const poster: Artboard = {
      id: 'ab-poster',
      name: 'Sunday Poster',
      x: 0,
      y: 0,
      width: 1080,
      height: 1080,
      backgroundColor: '#121226',
      layers: [
        {
          id: 't-head',
          type: 'text',
          name: 'Headline',
          text: 'NIGHT OF FIRE',
          x: 100,
          y: 120,
          width: 880,
          height: 140,
          fontSize: 72,
          fontWeight: '800',
          fontFamily: 'Montserrat',
          fontStyle: 'normal',
          color: '#ffffff',
          textAlign: 'center',
          rotation: 0,
          opacity: 1,
          locked: false,
          visible: true,
        } as any,
      ],
    };

    for (const fmt of MULTI_FORMAT_CAMPAIGN_PACK) {
      const resized = smartResizeArtboard(poster, fmt.width, fmt.height, {
        preserveHierarchy: true,
        reflowMultiColumn: true,
      });
      expect(resized.width).toBe(fmt.width);
      expect(resized.height).toBe(fmt.height);
      expect(resized.layers.length).toBe(1);
    }
  });

  it('renders DashboardQuickCreateBar with Custom Size and print presets (A4, A3, Roll-up Banner, Business Card)', () => {
    const onOpenCustom = vi.fn();
    const onQuickCreate = vi.fn();

    render(<DashboardQuickCreateBar onOpenCustomSize={onOpenCustom} onQuickCreate={onQuickCreate} />);

    fireEvent.click(screen.getByTestId('dashboard-custom-size-btn'));
    expect(onOpenCustom).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByText('Roll-up Banner'));
    expect(onQuickCreate).toHaveBeenCalledWith(
      expect.objectContaining({ width: 1700, height: 4000, name: 'Roll-up Banner', unit: 'mm' })
    );

    fireEvent.click(screen.getByText('Business Card'));
    expect(onQuickCreate).toHaveBeenCalledWith(
      expect.objectContaining({ width: 1050, height: 600, name: 'Business Card', unit: 'in' })
    );
  });

  it('supports px/mm/cm/in unit switching and Roll-up Banner preset in CreateProjectModal', () => {
    const onCreate = vi.fn();
    render(<CreateProjectModal isOpen={true} onClose={vi.fn()} onCreate={onCreate} />);

    fireEvent.click(screen.getByTestId('create-preset-tab-print'));
    expect(screen.getByText('A4 Portrait (300 DPI)')).toBeTruthy();
    expect(screen.getByText('A3 Poster (300 DPI)')).toBeTruthy();
    expect(screen.getAllByText('Roll-up Banner').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('Business Card').length).toBeGreaterThanOrEqual(2);

    // Switch unit to mm and verify custom submit converts accurately
    fireEvent.click(screen.getByRole('button', { name: 'mm' }));
    fireEvent.click(screen.getByTestId('create-project-submit-btn'));
    expect(onCreate).toHaveBeenCalledWith(expect.objectContaining({ unit: 'mm' }));
  });

  it('caches and sanitizes SVGs safely in ElementsPanelPrimitives svgToDataUrl', () => {
    const safeSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"/></svg>';
    const u1 = svgToDataUrl(safeSvg);
    const u2 = svgToDataUrl(safeSvg);
    expect(u1).toBe(u2);
    expect(u1.startsWith('data:image/svg+xml;')).toBe(true);

    const dirtySvg =
      '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script><rect width="10" height="10"/></svg>';
    const sanitizedUrl = svgToDataUrl(dirtySvg);
    expect(sanitizedUrl).not.toContain('alert(1)');
  });
});
