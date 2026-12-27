import fs from 'node:fs';
import path from 'node:path';
import React, { useState } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { useStore } from '../../../store/useStore';
import { BrushType, type Artboard, type Layer, type Project, type User } from '../../../types';

const mockSearchAllProviders = vi.fn();
const mockCanNativeShareFiles = vi.fn(() => true);
const mockShareOrDownloadBlob = vi.fn(async () => ({ shared: true }));
const mockExportDesignToImage = vi.fn();
const mockAnalyzeAudioBeatSync = vi.fn();
const mockAuthFetch = vi.fn();
const mockStickerSearch = vi.fn(async () => [] as any[]);
const mockFreepikSearchIcons = vi.fn(async () => ({ items: [] }) as any);

vi.mock('../../../services/assetSearch', () => ({
  searchAllProviders: (...args: any[]) => mockSearchAllProviders(...args),
}));

vi.mock('../../../utils/shareExport', () => ({
  canNativeShareFiles: () => mockCanNativeShareFiles(),
  shareOrDownloadBlob: (...args: any[]) => mockShareOrDownloadBlob(...args),
}));

vi.mock('../../../services/exportService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../services/exportService')>();
  return {
    ...actual,
    exportDesignToImage: (...args: any[]) => mockExportDesignToImage(...args),
  };
});

vi.mock('../../../utils/motion/beatSync', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../utils/motion/beatSync')>();
  return {
    ...actual,
    analyzeAudioBeatSync: (...args: any[]) => mockAnalyzeAudioBeatSync(...args),
  };
});

vi.mock('../../../utils/authFetch', () => ({
  authFetch: (...args: any[]) => mockAuthFetch(...args),
}));

vi.mock('../../../services/stickerService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../services/stickerService')>();
  return {
    ...actual,
    searchStickers: (...args: any[]) => mockStickerSearch(...args),
  };
});

vi.mock('../../../services/freepikService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../services/freepikService')>();
  return {
    ...actual,
    searchIcons: (...args: any[]) => mockFreepikSearchIcons(...args),
  };
});

vi.mock('../../../services/iconifyService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../services/iconifyService')>();
  return {
    ...actual,
    searchIcons: vi.fn(async () => []),
  };
});

vi.mock('../../../services/materialIconService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../services/materialIconService')>();
  return {
    ...actual,
    searchIcons: vi.fn(async () => []),
  };
});

vi.mock('../../../services/lucideIconService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../services/lucideIconService')>();
  return {
    ...actual,
    searchIcons: vi.fn(async () => []),
  };
});

import { ModalWrapper } from '../../../components/modals/ModalWrapper';
import { CommandPalette } from '../../../components/modals/CommandPalette';
import { Dashboard } from '../../../components/Dashboard';
import { LayersPanel } from '../../../components/panels/LayersPanel';
import { ElementsPanel } from '../../../components/panels/ElementsPanel';
import { MockupPanel } from '../../../components/panels/MockupPanel';
import { ExportModal } from '../../../components/modals/ExportModal';
import { ProfileModal } from '../../../components/modals/ProfileModal';
import { FeedbackModal } from '../../../components/modals/FeedbackModal';
import { SettingsModal } from '../../../components/modals/SettingsModal';
import { MediaPanel } from '../../../components/panels/MediaPanel';
import { DrawPanel } from '../../../components/panels/DrawPanel';
import { MotionPanel } from '../../../components/panels/MotionPanel';
import feedbackApiHandler from '../../../api/_routes/feedback';
import { communityService } from '../../../services/communityService';
import { iconScoutService } from '../../../services/iconScoutService';
import * as stickerService from '../../../services/stickerService';
import {
  profileService,
  isGuestAccount,
  normalizeExportFormatPreference,
  loadPersistedUserSettings,
} from '../../../services/profileService';

function makeRectLayer(id: string, name: string, overrides: Partial<Layer> = {}): Layer {
  return {
    id,
    type: 'rectangle',
    name,
    x: 100,
    y: 100,
    width: 200,
    height: 120,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    color: '#3b82f6',
    cornerRadius: 0,
    ...overrides,
  } as Layer;
}

function makeArtboard(layers: Layer[], id = 'ab-1'): Artboard {
  return {
    id,
    name: 'Main Artboard',
    x: 0,
    y: 0,
    width: 1080,
    height: 1080,
    layers,
  };
}

function makeProject(id: string, name: string): Project {
  return {
    id,
    name,
    thumbnail: '',
    updatedAt: Date.now(),
    state: {
      artboards: [makeArtboard([makeRectLayer(`l-${id}`, `${name} Rect`)])],
      activeArtboardId: 'ab-1',
      canvasSize: { width: 1080, height: 1080, name: 'Square' },
      canvasBackgroundColor: '#ffffff',
    },
  };
}

function resetStore(layers: Layer[] = []) {
  const ab = makeArtboard(layers);
  useStore.setState({
    artboards: [ab],
    activeArtboardId: ab.id,
    selectedLayerIds: [],
    past: [],
    future: [],
    __batchDepth: 0,
    __hasPendingBatchChange: false,
    __batchPreSnapshot: null,
    toasts: [],
    projects: [],
    favoriteProjects: [],
    isCommandPaletteOpen: false,
    showProfileModal: false,
    showFeedbackModal: false,
    showPricingModal: false,
    user: null,
    canvasBackgroundColor: '#ffffff',
    canvasSize: { width: 1080, height: 1080, name: 'Square' },
  } as any);
}

describe('UI, Modals, Dashboard & Panels Integrity Sprint (10 items)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    resetStore();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  // ---------------------------------------------------------------------------
  // Item 1: ModalWrapper Focus Retention & Trap
  // ---------------------------------------------------------------------------
  describe('Item 1: ModalWrapper focus stability', () => {
    it('does not steal focus back to the Close button on every keystroke when parent passes an inline onClose', async () => {
      let closeCalls = 0;

      function ParentWithInlineOnClose() {
        const [text, setText] = useState('');
        return (
          <ModalWrapper
            isOpen
            onClose={() => {
              closeCalls += 1;
            }}
            ariaLabel="Test Modal"
          >
            <div className="p-4">
              <input
                data-testid="typing-input"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Type here"
              />
              <button type="button" data-testid="submit-btn">
                Submit
              </button>
            </div>
          </ModalWrapper>
        );
      }

      render(<ParentWithInlineOnClose />);

      const input = screen.getByTestId('typing-input') as HTMLInputElement;
      input.focus();
      expect(document.activeElement).toBe(input);

      for (const value of ['H', 'He', 'Hel', 'Hell', 'Hello']) {
        fireEvent.change(input, { target: { value } });
        await new Promise((resolve) => requestAnimationFrame(resolve));
        expect(document.activeElement).toBe(input);
      }

      // Pressing Escape invokes the latest inline onClose callback
      fireEvent.keyDown(window, { key: 'Escape' });
      expect(closeCalls).toBe(1);

      // Tab from last focusable element wraps back to first focusable element inside the modal
      const submitBtn = screen.getByTestId('submit-btn');
      submitBtn.focus();
      fireEvent.keyDown(window, { key: 'Tab' });
      expect(document.activeElement).toBe(screen.getByLabelText(/Close Modal/i));
    });
  });

  // ---------------------------------------------------------------------------
  // Item 2: CommandPalette Community Template Project Shape & Empty NaN Guard
  // ---------------------------------------------------------------------------
  describe('Item 2: CommandPalette community templates & empty search guard', () => {
    it('guards ArrowDown/ArrowUp against modulo 0 NaN and constructs a full Project for community templates', async () => {
      const sampleCommunityTemplate = {
        id: 'ct-hero-1',
        name: 'Detty December Poster',
        description: 'Community flyer template',
        category: 'Social',
        thumbnail: 'data:image/png;base64,AA==',
        author_name: 'Creator',
        likes: 12,
        created_at: new Date().toISOString(),
        state: {
          artboards: [makeArtboard([makeRectLayer('l-comm', 'Hero Bg')])],
          activeArtboardId: 'ab-1',
          canvasSize: { width: 1080, height: 1350, name: 'Portrait' },
          canvasBackgroundColor: '#111111',
        },
      };

      vi.spyOn(communityService, 'fetchTemplates').mockImplementation(async (_cat?: string, q?: string) =>
        q && /detty/i.test(q) ? ([sampleCommunityTemplate] as any) : []
      );
      mockFreepikSearchIcons.mockResolvedValue([]);

      const initSpy = vi.fn();
      useStore.setState({
        isCommandPaletteOpen: true,
        initializeProject: initSpy,
      } as any);

      render(<CommandPalette />);

      const input = screen.getByRole('combobox') as HTMLInputElement;

      // 1. Empty search results: pressing ArrowDown / ArrowUp / Enter must NEVER produce cmd-option-NaN
      fireEvent.change(input, { target: { value: 'zzzzz-definitely-no-match-99999' } });
      await waitFor(() => {
        expect(screen.getByText(/No results found for/i)).toBeInTheDocument();
      });

      fireEvent.keyDown(input, { key: 'ArrowDown' });
      fireEvent.keyDown(input, { key: 'ArrowUp' });
      fireEvent.keyDown(input, { key: 'Enter' });

      const activeDescendant = input.getAttribute('aria-activedescendant');
      expect(activeDescendant).not.toBe('cmd-option-NaN');
      expect(activeDescendant).toBeNull();

      // 2. Community template click passes a complete Project object (not bare t.state)
      fireEvent.change(input, { target: { value: 'Detty December' } });
      const templateTitle = await screen.findByText('Template: Detty December Poster');
      fireEvent.click(templateTitle);

      expect(initSpy).toHaveBeenCalledTimes(1);
      const passedProject = initSpy.mock.calls[0][0] as Project;
      expect(passedProject.name).toBe('Detty December Poster');
      expect(typeof passedProject.id).toBe('string');
      expect(typeof passedProject.updatedAt).toBe('number');
      expect(passedProject.state?.artboards).toHaveLength(1);
    });
  });

  // ---------------------------------------------------------------------------
  // Item 3: Dashboard Search Bar, Uncaught Load Skeleton, & Lazy StylePicker
  // ---------------------------------------------------------------------------
  describe('Item 3: Dashboard search filter, loading resilience, and lazy StylePicker', () => {
    it('filters rendered projects via search bar, clears loading skeleton when loadAllProjects rejects, and avoids static StyleChip import', async () => {
      const p1 = makeProject('proj-alpha', 'Alpha Brand Deck');
      const p2 = makeProject('proj-beta', 'Beta Launch Flyer');
      const failingLoad = vi.fn().mockRejectedValue(new Error('IndexedDB unavailable'));

      const user: User = {
        id: 'u-dash-1',
        name: 'Tunde Designer',
        email: 'tunde@kreathief.test',
        plan: 'pro',
      };

      useStore.setState({
        projects: [p1, p2],
        loadAllProjects: failingLoad,
        user,
      } as any);

      render(<Dashboard user={user} onOpenProject={vi.fn()} onCreateProject={vi.fn()} onLogout={vi.fn()} />);

      // Even though loadAllProjects rejected, .finally() unlocks the UI and renders projects
      await waitFor(() => {
        expect(screen.getByTestId('project-card-proj-alpha')).toBeInTheDocument();
        expect(screen.getByTestId('project-card-proj-beta')).toBeInTheDocument();
      });

      const searchInput = screen.getByTestId('dashboard-search-input');
      fireEvent.change(searchInput, { target: { value: 'Alpha' } });

      expect(screen.getByTestId('project-card-proj-alpha')).toBeInTheDocument();
      expect(screen.queryByTestId('project-card-proj-beta')).not.toBeInTheDocument();

      // Non-matching query displays dedicated empty state with Clear filters button
      fireEvent.change(searchInput, { target: { value: 'UnmatchedXYZ' } });
      expect(screen.getByText(/No matching projects/i)).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /Clear filters/i }));
      expect(screen.getByTestId('project-card-proj-beta')).toBeInTheDocument();

      // Static analysis verification: Dashboard.tsx must not statically import StyleChip from StylePicker
      const dashboardSource = fs.readFileSync(path.resolve(process.cwd(), 'components/Dashboard.tsx'), 'utf8');
      expect(dashboardSource).not.toMatch(/import\s+\{[^}]*StyleChip[^}]*\}\s+from\s+['"]\.\/panels\/StylePicker['"]/);
    });
  });

  // ---------------------------------------------------------------------------
  // Item 4: LayersPanel Virtualization, Fresh Reorder Closures & Atomic Clear All
  // ---------------------------------------------------------------------------
  describe('Item 4: LayersPanel virtualization, fresh drop closures, and atomic Clear All', () => {
    it('virtualizes large layer lists above threshold with spacer elements', () => {
      const manyLayers = Array.from({ length: 65 }, (_, i) => makeRectLayer(`layer-${i}`, `Layer ${i}`));
      resetStore(manyLayers);

      render(<LayersPanel />);

      const renderedRows = screen.getAllByTestId('layer-item');
      expect(renderedRows.length).toBeGreaterThan(0);
      expect(renderedRows.length).toBeLessThan(65);
      expect(screen.getByTestId('layers-virtual-bottom-spacer')).toBeInTheDocument();
    });

    it('uses fresh layer state inside onDrop after store mutations without stale closure clobbering', () => {
      const l1 = makeRectLayer('l-1', 'Bottom');
      const l2 = makeRectLayer('l-2', 'Middle');
      const l3 = makeRectLayer('l-3', 'Top');
      resetStore([l1, l2, l3]);

      render(<LayersPanel />);

      // Mutate store after initial render (adding l4) without unmounting LayersPanel
      const l4 = makeRectLayer('l-4', 'Newest Top');
      act(() => {
        useStore.getState().addLayer(l4);
      });

      const items = screen.getAllByTestId('layer-item');
      // Visually top item is l4, bottom is l1. Drop l4 below l1.
      const targetBottom = items[items.length - 1];
      targetBottom.getBoundingClientRect = () =>
        ({ top: 100, height: 50, bottom: 150, left: 0, right: 200, width: 200, x: 0, y: 100, toJSON: () => {} }) as any;

      const dataTransfer = {
        getData: vi.fn((key: string) => (key === 'layerId' ? 'l-4' : '')),
        setData: vi.fn(),
        effectAllowed: 'move',
      };

      fireEvent.dragOver(targetBottom, { clientY: 145, dataTransfer });
      fireEvent.drop(targetBottom, { clientY: 145, dataTransfer });

      const resultingIds = useStore.getState().artboards[0].layers.map((l) => l.id);
      expect(resultingIds).toHaveLength(4);
      expect(resultingIds).toContain('l-4');
      expect(resultingIds[0]).toBe('l-4');
    });

    it('clears all layers atomically in a single undo step and restores every layer on one Undo', () => {
      const layers = [
        makeRectLayer('a1', 'Layer A'),
        makeRectLayer('a2', 'Layer B'),
        makeRectLayer('a3', 'Layer C'),
        makeRectLayer('a4', 'Layer D'),
      ];
      resetStore(layers);

      render(<LayersPanel />);

      fireEvent.click(screen.getByRole('button', { name: 'Clear Canvas' }));
      fireEvent.click(screen.getByRole('button', { name: /Clear all/i }));

      expect(useStore.getState().artboards[0].layers).toHaveLength(0);
      expect(useStore.getState().past).toHaveLength(1);

      act(() => {
        useStore.getState().undo();
      });

      expect(useStore.getState().artboards[0].layers).toHaveLength(4);
    });
  });

  // ---------------------------------------------------------------------------
  // Item 5: ElementsPanel Populated Trending Lanes & Search Race Cancellation
  // ---------------------------------------------------------------------------
  describe('Item 5: ElementsPanel trending hydration and search race cancellation', () => {
    it('populates trendingStickers and trendingIllustrations on mount and discards stale out-of-order searches', async () => {
      vi.spyOn(iconScoutService, 'search').mockResolvedValue([]);
      mockFreepikSearchIcons.mockResolvedValue({ items: [] });

      let resolveSlowSearch!: (val: any[]) => void;
      let resolveFastSearch!: (val: any[]) => void;
      const slowPromise = new Promise<any[]>((resolve) => {
        resolveSlowSearch = resolve;
      });
      const fastPromise = new Promise<any[]>((resolve) => {
        resolveFastSearch = resolve;
      });

      mockStickerSearch.mockImplementation((q: string) => {
        if (q === 'slow-query') {
          return slowPromise as any;
        }
        if (q === 'fast-query') {
          return fastPromise as any;
        }
        return Promise.resolve([]);
      });

      render(<ElementsPanel />);

      // Trending Stickers & Illustrations lanes should immediately hydrate curated assets (no permanent empty shimmer)
      await waitFor(() => {
        const curated = stickerService.getCuratedStickers();
        expect(curated.length).toBeGreaterThan(0);
        expect(screen.getByAltText(curated[0].name)).toBeInTheDocument();
      });

      // Race two searches: slow-query starts first, fast-query finishes first
      const searchInput = screen.getByPlaceholderText(/Search/i);
      fireEvent.change(searchInput, { target: { value: 'slow-query' } });
      fireEvent.keyDown(searchInput, { key: 'Enter' });

      await waitFor(
        () => {
          expect(mockStickerSearch).toHaveBeenCalledWith('slow-query');
        },
        { timeout: 3000 }
      );

      fireEvent.change(searchInput, { target: { value: 'fast-query' } });
      fireEvent.keyDown(searchInput, { key: 'Enter' });

      await waitFor(
        () => {
          expect(mockStickerSearch).toHaveBeenCalledWith('fast-query');
        },
        { timeout: 3000 }
      );

      await act(async () => {
        resolveFastSearch([
          {
            id: 'fast-sticker-1',
            name: 'Fast Winner Sticker',
            thumbnail: 'https://example.com/fast.png',
            url: 'https://example.com/fast.png',
            source: 'giphy',
            width: 200,
            height: 200,
          },
        ]);
      });

      await waitFor(() => {
        expect(screen.getByAltText('Fast Winner Sticker')).toBeInTheDocument();
      });

      // Now resolve the stale slow search; request-ID guard must discard it
      await act(async () => {
        resolveSlowSearch([
          {
            id: 'stale-sticker-1',
            name: 'Stale Loser Sticker',
            thumbnail: 'https://example.com/stale.png',
            url: 'https://example.com/stale.png',
            source: 'giphy',
            width: 200,
            height: 200,
          },
        ]);
      });

      expect(screen.getByAltText('Fast Winner Sticker')).toBeInTheDocument();
      expect(screen.queryByAltText('Stale Loser Sticker')).not.toBeInTheDocument();
    });
  });

  // ---------------------------------------------------------------------------
  // Item 6: MockupPanel Live Sync Survival & Unmount Blob Revocation
  // ---------------------------------------------------------------------------
  describe('Item 6: MockupPanel Live Sync persistence and blob cleanup', () => {
    it('keeps Live Sync active across artboard updates and revokes preview blob URLs on unmount', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
      try {
        vi.spyOn(globalThis, 'fetch').mockResolvedValue({
          ok: false,
          status: 404,
          blob: async () => new Blob(),
        } as any);
        const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
        let exportCount = 0;
        const onExportForMockup = vi.fn(async () => {
          exportCount += 1;
          return `blob:http://localhost/mockup-preview-${exportCount}`;
        });

        const { unmount } = render(<MockupPanel onExportForMockup={onExportForMockup} />);

        const flushMicrotasks = async () => {
          for (let i = 0; i < 8; i += 1) {
            await Promise.resolve();
          }
        };

        // Initial capture after 500ms debounce
        act(() => {
          vi.advanceTimersByTime(550);
        });
        await flushMicrotasks();
        expect(onExportForMockup).toHaveBeenCalledTimes(1);

        // Enable Live Sync
        fireEvent.click(screen.getByRole('button', { name: /SYNC OFF/i }));
        await flushMicrotasks();
        const callsAfterEnable = onExportForMockup.mock.calls.length;
        expect(screen.getByRole('button', { name: /LIVE SYNC/i })).toBeInTheDocument();

        // Simulate a canvas edit updating artboards — must NOT cancel Live Sync interval
        act(() => {
          useStore.getState().addLayer(makeRectLayer('edited-1', 'Live Edit Layer'));
        });
        act(() => {
          vi.advanceTimersByTime(600);
        });
        await flushMicrotasks();
        const callsAfterArtboardEdit = onExportForMockup.mock.calls.length;
        expect(callsAfterArtboardEdit).toBeGreaterThan(callsAfterEnable);

        // Advance past the 2000ms interval with NO further artboard edits: Live Sync must still fire
        act(() => {
          vi.advanceTimersByTime(2200);
        });
        await flushMicrotasks();
        expect(onExportForMockup.mock.calls.length).toBeGreaterThan(callsAfterArtboardEdit);

        const latestBlobUrl = `blob:http://localhost/mockup-preview-${exportCount}`;
        const revokesBeforeUnmount = revokeSpy.mock.calls.length;
        unmount();
        await flushMicrotasks();
        expect(revokeSpy.mock.calls.length).toBeGreaterThan(revokesBeforeUnmount);
        expect(revokeSpy).toHaveBeenCalledWith(latestBlobUrl);
      } finally {
        vi.useRealTimers();
      }
    });
  });

  // ---------------------------------------------------------------------------
  // Item 7: ExportModal Pro Gate, Video Size Estimate, Share Format & Dead Files
  // ---------------------------------------------------------------------------
  describe('Item 7: ExportModal Pro gate, video estimate, share format, and dead file cleanup', () => {
    it('defaults autoUpscale OFF for free users, estimates non-zero MB for video, shares in selected JPEG format, and removes dead export subcomponents', async () => {
      const freeUser: User = {
        id: 'u-free-1',
        name: 'Free User',
        email: 'free@kreathief.test',
        plan: 'free',
      };
      resetStore([makeRectLayer('exp-1', 'Hero')]);
      useStore.setState({ user: freeUser, projectTitle: 'Campaign Poster' } as any);

      const onGetPngBlob = vi.fn(async () => new Blob(['png-bytes'], { type: 'image/png' }));
      mockExportDesignToImage.mockResolvedValue(new Blob(['jpeg-bytes'], { type: 'image/jpeg' }));
      mockCanNativeShareFiles.mockReturnValue(true);

      render(
        <ExportModal
          onClose={vi.fn()}
          onExport={vi.fn()}
          onGetPngBlob={onGetPngBlob}
          currentSize={{ width: 1080, height: 1080, name: 'Square' }}
        />
      );

      // 1. Switch to PDF + Print Mode: auto-upscale toggle must default OFF for free users and stay OFF when clicked
      fireEvent.click(screen.getByTestId('export-pdf-btn'));
      fireEvent.click(screen.getByRole('switch', { name: /Toggle Professional Print Mode/i }));
      const upscaleToggle = screen.getByRole('switch', { name: /Toggle AI Auto-Upscale for Print/i });
      expect(upscaleToggle).toHaveAttribute('aria-checked', 'false');
      fireEvent.click(upscaleToggle);
      expect(upscaleToggle).toHaveAttribute('aria-checked', 'false');
      expect(useStore.getState().toasts.some((t) => /AI Auto-Upscale is a Pro feature/i.test(t.message))).toBe(true);

      // 2. Switching to MP4 must compute a realistic non-zero MB estimate (never ~0 B)
      fireEvent.click(screen.getByTestId('export-mp4-btn'));
      const sizeText = screen.getByText(/~\d+(\.\d+)?\s*(KB|MB|GB)/i).textContent || '';
      expect(sizeText).not.toMatch(/~0\s*B/i);
      expect(sizeText).toMatch(/MB/i);

      // 3. Switching to JPEG and clicking Share must export JPEG (not PNG) and share .jpg file
      fireEvent.click(screen.getByRole('button', { name: /^JPEG$/i }));
      fireEvent.click(screen.getByTestId('native-share-export-btn'));

      await waitFor(() => {
        expect(mockExportDesignToImage).toHaveBeenCalledWith(
          expect.any(Array),
          expect.objectContaining({ format: 'jpeg' })
        );
        expect(mockShareOrDownloadBlob).toHaveBeenCalledWith(
          expect.any(Blob),
          expect.stringMatching(/\.jpg$/),
          'Campaign Poster'
        );
      });
      expect(onGetPngBlob).not.toHaveBeenCalled();

      // 4. Dead export subcomponent files must not exist
      const exportDir = path.resolve(process.cwd(), 'components/modals/export');
      expect(fs.existsSync(path.join(exportDir, 'ExportFormatSelector.tsx'))).toBe(false);
      expect(fs.existsSync(path.join(exportDir, 'ExportPreview.tsx'))).toBe(false);
      expect(fs.existsSync(path.join(exportDir, 'PrintOptions.tsx'))).toBe(false);
      expect(fs.existsSync(path.join(exportDir, 'types.ts'))).toBe(false);
    });
  });

  // ---------------------------------------------------------------------------
  // Item 8: ProfileModal Guest Guard, Persisted Settings, JPEG Format & Real Storage
  // ---------------------------------------------------------------------------
  describe('Item 8: ProfileModal guest guard, settings persistence, jpeg normalization & storage', () => {
    it('blocks profileService cloud sync for guest_* users and reports real storage bytes instead of fabricated 0.05 GB', async () => {
      const updateSpy = vi.spyOn(profileService, 'updateProfile').mockResolvedValue(true);

      const guestUser: User = {
        id: 'guest_987654321',
        name: 'Guest Artist',
        email: 'guest@local',
        plan: 'free',
        isGuest: true,
      };
      expect(isGuestAccount(guestUser)).toBe(true);
      expect(normalizeExportFormatPreference('jpg')).toBe('jpeg');

      useStore.setState({
        showProfileModal: true,
        user: guestUser,
        projects: [],
      } as any);

      render(<ProfileModal />);

      // Switch to Plan & Storage tab and verify real 0 MB storage usage (not fabricated 0.05 GB)
      fireEvent.click(screen.getByRole('button', { name: /Plan & Storage/i }));
      const storageText = screen.getByTestId('profile-storage-usage').textContent || '';
      expect(storageText).toContain('0 MB');
      expect(storageText).not.toContain('0.05 GB');

      // Save profile as guest -> must NOT call cloud profileService.updateProfile
      fireEvent.click(screen.getByRole('button', { name: /Save All Changes/i }));
      await waitFor(() => {
        expect(updateSpy).not.toHaveBeenCalled();
      });
    });

    it('persists role and jpeg default export format across setUser re-hydration', async () => {
      vi.spyOn(profileService, 'updateProfile').mockResolvedValue(true);

      const authUser: User = {
        id: 'user-real-42',
        name: 'Ada Obi',
        email: 'ada@kreathief.test',
        plan: 'pro',
      };

      useStore.setState({
        showProfileModal: true,
        user: authUser,
        projects: [makeProject('p1', 'Poster')],
      } as any);

      render(<ProfileModal />);

      // Set Role in General tab
      const roleInput = screen.getByPlaceholderText(/Senior Creative Director/i);
      fireEvent.change(roleInput, { target: { value: 'Creative Director' } });

      // Switch to Studio Settings tab and pick JPEG
      fireEvent.click(screen.getByRole('button', { name: /Studio Settings/i }));
      const formatSelect = screen.getByDisplayValue(/PNG/i) as HTMLSelectElement;
      expect(Array.from(formatSelect.options).map((o) => o.value)).toContain('jpeg');
      expect(Array.from(formatSelect.options).map((o) => o.value)).not.toContain('jpg');
      fireEvent.change(formatSelect, { target: { value: 'jpeg' } });

      fireEvent.click(screen.getByRole('button', { name: /Save All Changes/i }));

      await waitFor(() => {
        const persisted = loadPersistedUserSettings('user-real-42');
        expect(persisted?.role).toBe('Creative Director');
        expect(persisted?.preferences?.defaultFormat).toBe('jpeg');
      });

      // Simulate page reload where auth returns base user without local role/preferences
      act(() => {
        useStore.getState().setUser({
          id: 'user-real-42',
          name: 'Ada Obi',
          email: 'ada@kreathief.test',
          plan: 'pro',
        });
      });

      expect(useStore.getState().user?.role).toBe('Creative Director');
      expect((useStore.getState().user?.preferences as any)?.defaultFormat).toBe('jpeg');
      expect(localStorage.getItem('kreathief_export_format')).toBe('jpeg');
    });
  });

  // ---------------------------------------------------------------------------
  // Item 9: FeedbackModal Backend Endpoint & SettingsModal Plan/Upgrade Fix
  // ---------------------------------------------------------------------------
  describe('Item 9: FeedbackModal API wiring and SettingsModal plan/upgrade button', () => {
    it('validates and accepts feedback payloads in api/feedback.ts and submits via authFetch from FeedbackModal', async () => {
      // 1. Direct API handler check: invalid body -> 400
      const badReq = new Request('http://localhost/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'invalid', message: '' }),
      });
      const badRes = await feedbackApiHandler(badReq);
      expect(badRes.status).toBe(400);

      // 2. Direct API handler check: valid body -> 201
      const okReq = new Request('http://localhost/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'bug', message: 'Text kerning preview looks crisp', route: '/editor' }),
      });
      const okRes = await feedbackApiHandler(okReq);
      expect(okRes.status).toBe(201);
      const okJson = await okRes.json();
      expect(okJson.ok).toBe(true);
      expect(typeof okJson.id).toBe('string');

      // 3. FeedbackModal calls POST /api/feedback via authFetch
      mockAuthFetch.mockResolvedValue({
        ok: true,
        status: 201,
        json: async () => ({ ok: true, id: 'fb-1' }),
      });
      useStore.setState({ showFeedbackModal: true } as any);

      render(<FeedbackModal />);
      const textarea = screen.getByPlaceholderText(/Describe the workflow or tool/i);
      fireEvent.change(textarea, { target: { value: 'Love the new vector pen handles' } });
      fireEvent.click(screen.getByRole('button', { name: /Submit Feedback/i }));

      await waitFor(() => {
        expect(mockAuthFetch).toHaveBeenCalledWith(
          '/api/feedback',
          expect.objectContaining({
            method: 'POST',
          })
        );
        expect(useStore.getState().showFeedbackModal).toBe(false);
      });
    });

    it('detects lowercase free plan in SettingsModal and wires Upgrade button to open PricingModal', () => {
      const onClose = vi.fn();
      useStore.setState({
        user: {
          id: 'u-settings-1',
          name: 'Chidi',
          email: 'chidi@kreathief.test',
          plan: 'free',
        },
        showPricingModal: false,
      } as any);

      render(<SettingsModal isOpen onClose={onClose} />);

      const upgradeBtn = screen.getByRole('button', { name: /Upgrade/i });
      expect(upgradeBtn).toBeInTheDocument();

      fireEvent.click(upgradeBtn);
      expect(onClose).toHaveBeenCalledTimes(1);
      expect((useStore.getState() as any).showPricingModal).toBe(true);
    });
  });

  // ---------------------------------------------------------------------------
  // Item 10: MediaPanel Cache, DrawPanel Hoisted Preview + #brush-neon-0, MotionPanel Undo & Error Toast
  // ---------------------------------------------------------------------------
  describe('Item 10: MediaPanel cache preservation, DrawPanel previews/neon filter, and MotionPanel undo/errors', () => {
    it('preserves AssetsPanel tab cache across MediaPanel tab switches including Uploads', async () => {
      mockSearchAllProviders.mockImplementation(async (_q: string, source: string) => [
        {
          id: `photo-${source}-1`,
          url: `https://example.com/${source}.jpg`,
          thumbnail: `https://example.com/${source}-thumb.jpg`,
          alt: `${source} photo`,
          author: 'Photographer',
          provider: source,
        },
      ]);

      render(<MediaPanel />);

      // Initial 'all' fetch
      await waitFor(() => {
        expect(mockSearchAllProviders).toHaveBeenCalledWith('abstract', 'all');
      });
      expect(mockSearchAllProviders).toHaveBeenCalledTimes(1);

      // Switch to Unsplash -> fetches once
      fireEvent.click(screen.getByRole('tab', { name: 'Unsplash' }));
      await waitFor(() => {
        expect(mockSearchAllProviders).toHaveBeenCalledWith('abstract', 'unsplash');
      });
      expect(mockSearchAllProviders).toHaveBeenCalledTimes(2);

      // Switch to Uploads, then back to Unsplash and All -> MUST hit cache with ZERO additional network calls
      fireEvent.click(screen.getByRole('tab', { name: 'Uploads' }));
      fireEvent.click(screen.getByRole('tab', { name: 'Unsplash' }));
      fireEvent.click(screen.getByRole('tab', { name: 'All' }));

      await act(async () => {
        await Promise.resolve();
      });
      expect(mockSearchAllProviders).toHaveBeenCalledTimes(2);
    });

    it('defines #brush-neon-0 in DrawPanel SVG defs and keeps brush preview SVG nodes mounted across prop updates', () => {
      const props = {
        brushColor: '#00ff88',
        setBrushColor: vi.fn(),
        brushSize: 10,
        setBrushSize: vi.fn(),
        isDrawing: false,
        setIsDrawing: vi.fn(),
        brushOpacity: 1,
        setBrushOpacity: vi.fn(),
        brushType: BrushType.NEON,
        setBrushType: vi.fn(),
        onFinishDrawing: vi.fn(),
      };

      const { container, rerender } = render(<DrawPanel {...props} />);

      // Scoped #previewNeonFilter filter must exist in DrawPanel <defs> (avoids duplicate #brush-neon-0 ID with brushEngine)
      const neonFilter = container.querySelector('defs filter#previewNeonFilter');
      expect(neonFilter).not.toBeNull();

      // Re-rendering DrawPanel with changed brushSize/brushColor must update in place without unmounting preview SVG
      const initialSvgNode = screen.getByTestId('brush-preview-neon');
      rerender(<DrawPanel {...props} brushSize={24} brushColor="#ff00aa" />);
      const updatedSvgNode = screen.getByTestId('brush-preview-neon');
      expect(updatedSvgNode).toBe(initialSvgNode);
    });

    it('records Undo history for Beat Sync and layer animation edits and shows an error toast on audio failure', async () => {
      const l1 = makeRectLayer('m-1', 'Headline');
      const l2 = makeRectLayer('m-2', 'CTA');
      resetStore([l1, l2]);

      const { rerender } = render(<MotionPanel />);

      // 1. Audio analysis failure surfaces an error toast instead of silently swallowing
      mockAnalyzeAudioBeatSync.mockRejectedValueOnce(new Error('Unsupported codec'));
      const fileInput = document.querySelector('input[type="file"][accept="audio/*"]') as HTMLInputElement;
      expect(fileInput).not.toBeNull();

      const badAudio = new File(['not-real-audio'], 'broken.mp3', { type: 'audio/mpeg' });
      Object.defineProperty(badAudio, 'arrayBuffer', {
        value: async () => new ArrayBuffer(8),
      });
      fireEvent.change(fileInput, { target: { files: [badAudio] } });

      await waitFor(() => {
        const errorToast = useStore.getState().toasts.find((t) => t.type === 'error');
        expect(errorToast).toBeDefined();
      });

      // 2. Apply Beat Sync records a single Undo snapshot that reverts delays cleanly
      expect(useStore.getState().past).toHaveLength(0);
      fireEvent.click(screen.getByRole('button', { name: /Apply Sync/i }));
      expect(useStore.getState().past).toHaveLength(1);
      expect(useStore.getState().artboards[0].layers[0].animation?.type).toBe('zoom');

      act(() => {
        useStore.getState().undo();
      });
      expect(useStore.getState().artboards[0].layers[0].animation).toBeUndefined();

      // 3. Individual layer animation change records Undo snapshot
      act(() => {
        useStore.setState({ selectedLayerIds: ['m-1'], past: [] });
      });
      rerender(<MotionPanel />);

      fireEvent.click(screen.getByRole('button', { name: /^Fade$/i }));
      expect(useStore.getState().past).toHaveLength(1);
      expect(useStore.getState().artboards[0].layers[0].animation?.type).toBe('fade');

      act(() => {
        useStore.getState().undo();
      });
      expect(useStore.getState().artboards[0].layers[0].animation).toBeUndefined();
    });
  });
});
