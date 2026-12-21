import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { OnlineEvalsModal } from '../../components/modals/OnlineEvalsModal';
import { ViralFreeToolsStrip } from '../../components/pages/ViralFreeToolsStrip';
import {
  clearOnlineEvalTraces,
  recordAgentTurnTrace,
  recordUserChangeRejection,
} from '../../services/aiDirector/onlineEvalTelemetry';
import { decodeMcpProjectParam } from '../../hooks/useMcpDeepLinkImport';
import {
  createDefaultMcpProject,
  handleKreathiefMcpRequest,
  type McpProjectState,
  type McpStorageAdapter,
} from '../../mcp/kreathiefMcpCore';
import { executeStudioTool } from '../../services/studioToolRegistry';
import { useStore } from '../../store/useStore';

describe('Phase 4 Studio Upgrades (Online Evals, Motion Auto-Play, MCP Deep-Link, Viral Tools)', () => {
  beforeEach(() => {
    clearOnlineEvalTraces();
  });

  it('OnlineEvalsModal displays live rejection/undo/lint KPIs and enables Golden Eval export', () => {
    recordAgentTurnTrace({
      messageId: 'msg-1',
      promptSnippet: 'Make headline gold and bigger',
      didMutate: true,
      toolCount: 2,
      hadLintFailure: true,
      changeCount: 2,
    });
    recordUserChangeRejection('msg-1', false);

    render(<OnlineEvalsModal isOpen={true} onClose={vi.fn()} />);

    expect(screen.getByTestId('online-evals-modal')).toBeTruthy();
    expect(screen.getByTestId('eval-kpi-turns').textContent).toBe('1');
    expect(screen.getByTestId('eval-kpi-rejection').textContent).toBe('50%');
    expect(screen.getByTestId('eval-kpi-lint').textContent).toBe('100%');
    const exportBtn = screen.getByTestId('export-golden-evals-btn') as HTMLButtonElement;
    expect(exportBtn.disabled).toBe(false);
    expect(exportBtn.textContent).toContain('(1)');
  });

  it('MCP open_in_studio generates a valid ?mcpProject= deep link that decodes back to the exact project', async () => {
    const storeMap = new Map<string, McpProjectState>();
    let current = createDefaultMcpProject('Initial', 1080, 1080, '#ffffff');
    storeMap.set(current.id, current);
    const adapter: McpStorageAdapter = {
      getProject: async (id) => (id && storeMap.get(id)) || current,
      saveProject: async (p) => {
        storeMap.set(p.id, p);
        current = p;
      },
      listProjects: async () =>
        Array.from(storeMap.values()).map((p) => ({
          id: p.id,
          name: p.name,
          artboardCount: p.artboards.length,
          updatedAt: p.updatedAt,
        })),
    };
    const created = await handleKreathiefMcpRequest(
      {
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: {
          name: 'create_project',
          arguments: { name: 'Lagos Concert Flyer', width: 1080, height: 1350, backgroundColor: '#09090b' },
        },
      },
      adapter
    );
    const projectId = JSON.parse((created.result as any).content[0].text).projectId;

    const opened = await handleKreathiefMcpRequest(
      {
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: { name: 'open_in_studio', arguments: { projectId } },
      },
      adapter
    );
    const payload = JSON.parse((opened.result as any).content[0].text);
    expect(payload.deepLinkIncluded).toBe(true);
    expect(payload.studioUrl).toContain('https://www.kreathief.com/editor?mcpProject=');

    const encoded = new URL(payload.studioUrl).searchParams.get('mcpProject') || '';
    const decoded = decodeMcpProjectParam(encoded);
    expect(decoded).not.toBeNull();
    expect(decoded?.name).toBe('Lagos Concert Flyer');
    expect(decoded?.artboards?.length).toBe(1);
    expect(decoded?.artboards?.[0].width).toBe(1080);
  });

  it('AI motion tools auto-expand the bottom Timeline and start 60fps playback', async () => {
    const setShowMotionTimeline = vi.fn();
    const setMotionCurrentTime = vi.fn();
    const setMotionIsPlaying = vi.fn();

    useStore.setState({
      artboards: [
        {
          id: 'ab-motion',
          name: 'Reel',
          x: 0,
          y: 0,
          width: 1080,
          height: 1920,
          layers: [
            {
              id: 'txt-1',
              type: 'text',
              name: 'Headline',
              text: 'DETTY DECEMBER',
              x: 80,
              y: 400,
              width: 920,
              height: 120,
              fontSize: 80,
              color: '#ffffff',
              rotation: 0,
              opacity: 1,
              locked: false,
              visible: true,
            },
          ],
        },
      ],
      activeArtboardId: 'ab-motion',
      setShowMotionTimeline,
      setMotionCurrentTime,
      setMotionIsPlaying,
      saveToHistory: vi.fn(),
    } as any);

    const res = await executeStudioTool('sync_motion_to_bpm', {
      bpm: 120,
      subdivision: 'beat',
      enableBeatPunchCamera: true,
    });
    expect(res.success).toBe(true);
    expect(setShowMotionTimeline).toHaveBeenCalledWith(true);
    expect(setMotionCurrentTime).toHaveBeenCalledWith(0);
    expect(setMotionIsPlaying).toHaveBeenCalledWith(true);
  });

  it('ViralFreeToolsStrip renders all 4 free tools, interactive Safe-Zone presets, and Open in Studio CTA', () => {
    render(
      <MemoryRouter>
        <ViralFreeToolsStrip />
      </MemoryRouter>
    );

    expect(screen.getByTestId('viral-free-tools-strip')).toBeTruthy();
    expect(screen.getByTestId('viral-tools-open-studio-cta').textContent).toContain('Open in Kreathief Studio');
    expect(screen.getByText('AI Background Remover')).toBeTruthy();
    expect(screen.getByText('Church & Club Flyer Maker')).toBeTruthy();
    expect(screen.getByText('App Icon Generator')).toBeTruthy();
    expect(screen.getByText('Social & Print Safe-Zone Checker')).toBeTruthy();

    fireEvent.click(screen.getByTestId('safe-zone-preset-print-a4'));
    expect(screen.getByText(/3mm trim/i)).toBeTruthy();
  });
});
