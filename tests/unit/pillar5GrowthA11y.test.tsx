import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { resolveFeaturePage } from '../../data/featuresData';
import { analyticsService } from '../../services/analyticsService';
import { templateMarketplace } from '../../services/templateMarketplace';
import { AriaLiveAnnouncer, announceCanvasChange } from '../../components/ui/AriaLiveAnnouncer';
import { cycleLayerSelection } from '../../components/editor/EditorShortcuts';
import { setLocale, t } from '../../utils/i18n';
import { ToolWorkbench } from '../../components/pages/ToolWorkbench';
import { useStore } from '../../store/useStore';
import { db as supabase } from '../../lib/supabase/client';

describe('Pillar 5: Programmatic SEO Moat Pages', () => {
  it('resolves all 4 moat tool pages with matching editorToolParam', () => {
    expect(resolveFeaturePage('explode-image-to-layers')?.editorToolParam).toBe('explode');
    expect(resolveFeaturePage('cmyk-print-pdf')?.editorToolParam).toBe('cmyk-pdf');
    expect(resolveFeaturePage('psd-editor-online')?.editorToolParam).toBe('psd');
    expect(resolveFeaturePage('ai-brand-poster-maker')?.editorToolParam).toBe('poster-maker');
  });

  it('ToolWorkbench renders live CMYK gamut checker and PSD/Prompt workbenches', () => {
    const cmykFeature = resolveFeaturePage('cmyk-print-pdf')!;
    const onLaunch = vi.fn();
    const { unmount } = render(<ToolWorkbench feature={cmykFeature} onLaunchEditor={onLaunch} />);
    expect(screen.getByTestId('tool-workbench')).toBeTruthy();
    expect(screen.getByTestId('cmyk-gamut-status')).toBeTruthy();
    fireEvent.change(screen.getByTestId('cmyk-hex-input'), { target: { value: '#00FF00' } });
    expect(screen.getByTestId('cmyk-gamut-status').textContent).toContain('Out of Gamut');
    unmount();

    const psdFeature = resolveFeaturePage('psd-editor-online')!;
    render(<ToolWorkbench feature={psdFeature} onLaunchEditor={onLaunch} />);
    expect(screen.getByTestId('workbench-psd-input')).toBeTruthy();
  });
});

describe('Pillar 5: Creator Marketplace & Revenue Share', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('recordRemix invokes record_template_remix RPC and returns awarded credits', async () => {
    vi.spyOn(supabase.auth, 'getUser').mockResolvedValue({
      data: { user: { id: 'remixer-1' } as any },
      error: null,
    } as any);
    const rpcSpy = vi
      .spyOn(supabase, 'rpc')
      .mockResolvedValue({ data: { credited: true, authorCreditsAwarded: 2 }, error: null } as any);

    const res = await templateMarketplace.recordRemix('tpl-123');
    expect(rpcSpy).toHaveBeenCalledWith('record_template_remix', {
      p_template_id: 'tpl-123',
      p_remixer_id: 'remixer-1',
    });
    expect(res).toEqual({ credited: true, authorCreditsAwarded: 2 });
  });
});

describe('Pillar 5: End-to-End Funnel Analytics', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
  });

  it('tracks deduplicated funnel stages and updates funnel summary', () => {
    const providerSpy = vi.fn();
    analyticsService.registerProvider({ id: 'test-funnel', track: providerSpy });

    analyticsService.trackFunnelStep('landing_view', { slug: 'explode-image-to-layers' });
    analyticsService.trackFunnelStep('landing_view', { slug: 'explode-image-to-layers' });
    analyticsService.trackExport('png', 1);

    const funnelCalls = providerSpy.mock.calls.filter((c) => c[0] === 'funnel_step');
    expect(funnelCalls.length).toBe(2);
    expect(funnelCalls[0][1].stage).toBe('landing_view');
    expect(funnelCalls[1][1].stage).toBe('first_export');

    const summary = analyticsService.getFunnelSummary();
    expect(typeof summary.landing_view).toBe('number');
    expect(typeof summary.first_export).toBe('number');
  });
});

describe('Pillar 5: Keyboard Accessibility & Multi-Language i18n', () => {
  afterEach(() => {
    setLocale('en');
  });

  it('cycles layers with Tab/Shift+Tab and announces changes via AriaLiveAnnouncer', () => {
    const selectLayer = vi.fn();
    useStore.setState({
      activeArtboardId: 'art-1',
      artboards: [
        {
          id: 'art-1',
          name: 'Main',
          x: 0,
          y: 0,
          width: 1080,
          height: 1080,
          layers: [
            { id: 'l1', name: 'Headline', type: 'text' },
            { id: 'l2', name: 'Product Photo', type: 'image' },
          ],
        },
      ],
      selectedLayerIds: ['l1'],
      selectLayer,
    } as any);

    render(<AriaLiveAnnouncer />);
    act(() => {
      cycleLayerSelection(1);
    });
    expect(selectLayer).toHaveBeenCalledWith('l2');

    act(() => {
      announceCanvasChange('Selected layer Product Photo (2 of 2).');
    });
    expect(screen.getByTestId('aria-live-announcer')).toBeTruthy();
  });

  it('supports EN, FR, ES, AR (RTL), and PT translations and updates document dir/lang', () => {
    setLocale('ar');
    expect(document.documentElement.lang).toBe('ar');
    expect(document.documentElement.dir).toBe('rtl');
    expect(t('nav.export')).toBe('تصدير');

    setLocale('fr');
    expect(document.documentElement.lang).toBe('fr');
    expect(document.documentElement.dir).toBe('ltr');
    expect(t('nav.export')).toBe('Exporter');

    setLocale('es');
    expect(t('nav.templates')).toBe('Plantillas');

    setLocale('pt');
    expect(t('nav.layers')).toBe('Camadas');
  });
});
