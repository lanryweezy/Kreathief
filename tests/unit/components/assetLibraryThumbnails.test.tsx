import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ComponentsPanel } from '../../../components/panels/ComponentsPanel';
import { AssetThumbnail } from '../../../components/AssetThumbnail';
import { useStore } from '../../../store/useStore';
import { Artboard } from '../../../types';

describe('Asset Library & Thumbnail rendering', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useStore.setState({
      artboards: [
        {
          id: 'board-1',
          name: 'Main',
          x: 0,
          y: 0,
          width: 1080,
          height: 1080,
          backgroundColor: '#ffffff',
          layers: [],
        } as Artboard,
      ],
      activeArtboardId: 'board-1',
      selectedLayerIds: [],
      uploads: [],
    });
  });

  it('renders a real image thumbnail after adding an image layer to Asset Library', () => {
    useStore.setState({
      artboards: [
        {
          id: 'board-1',
          name: 'Main',
          x: 0,
          y: 0,
          width: 1080,
          height: 1080,
          backgroundColor: '#ffffff',
          layers: [
            {
              id: 'img-1',
              type: 'image',
              name: 'Hero Product Cutout',
              src: '/images/studio-2026/nb3-27-pod-travertine-cylinder.webp',
              x: 100,
              y: 100,
              width: 300,
              height: 300,
              rotation: 0,
              opacity: 1,
              locked: false,
              visible: true,
              componentId: 'comp_img_1',
            } as any,
          ],
        },
      ],
    });

    render(<ComponentsPanel />);

    const thumb = screen.getByAltText('Hero Product Cutout') as HTMLImageElement;
    expect(thumb).toBeInTheDocument();
    expect(thumb.getAttribute('src')).toBe('/images/studio-2026/nb3-27-pod-travertine-cylinder.webp');
  });

  it('renders live text and vector path previews in Asset Library', () => {
    useStore.setState({
      artboards: [
        {
          id: 'board-1',
          name: 'Main',
          x: 0,
          y: 0,
          width: 1080,
          height: 1080,
          backgroundColor: '#ffffff',
          layers: [
            {
              id: 'txt-1',
              type: 'text',
              name: 'Brand Headline',
              text: 'SUMMER DROP',
              fontSize: 64,
              fontWeight: '800',
              fontStyle: 'normal',
              textDecoration: 'none',
              color: '#f59e0b',
              fontFamily: 'Inter',
              textAlign: 'center',
              letterSpacing: 0,
              lineHeight: 1.1,
              textTransform: 'uppercase',
              x: 100,
              y: 100,
              width: 400,
              height: 120,
              rotation: 0,
              opacity: 1,
              locked: false,
              visible: true,
              componentId: 'comp_txt_1',
            } as any,
            {
              id: 'vec-1',
              type: 'path',
              name: 'Custom Emblem',
              pathData: 'M 10 10 L 90 10 L 50 90 Z',
              viewBox: '0 0 100 100',
              color: '#22d3ee',
              cornerRadius: 0,
              x: 200,
              y: 200,
              width: 150,
              height: 150,
              rotation: 0,
              opacity: 1,
              locked: false,
              visible: true,
              componentId: 'comp_vec_1',
            } as any,
          ],
        },
      ],
    });

    const { container } = render(<ComponentsPanel />);

    expect(screen.getByText('SUMMER DROP')).toBeInTheDocument();
    const pathEl = container.querySelector('svg path[d="M 10 10 L 90 10 L 50 90 Z"]');
    expect(pathEl).not.toBeNull();
    expect(pathEl?.getAttribute('fill')).toBe('#22d3ee');
  });

  it('reveals AssetThumbnail on load and renders clean fallback on error', () => {
    render(<AssetThumbnail src="/images/test-asset.webp" alt="Test Cutout" />);

    const img = screen.getByAltText('Test Cutout');
    expect(img.className).toContain('opacity-0');

    fireEvent.load(img);
    expect(img.className).toContain('opacity-100');

    fireEvent.error(img);
    expect(screen.getByText('Test Cutout')).toBeInTheDocument();
  });

  it('preserves SVG uploads in Media Library without failing canvas compression', async () => {
    const createObjectURLSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-svg-thumb');
    const svgFile = new File(['<svg xmlns="http://www.w3.org/2000/svg"><circle r="10"/></svg>'], 'logo.svg', {
      type: 'image/svg+xml',
    });

    await useStore.getState().handleFileUpload([svgFile]);

    expect(createObjectURLSpy).toHaveBeenCalledWith(svgFile);
    expect(useStore.getState().uploads).toContain('blob:mock-svg-thumb');
  });
});
