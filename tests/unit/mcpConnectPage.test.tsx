import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { McpPage } from '../../components/pages/McpPage';
import {
  KREATHIEF_MCP_PROMPTS,
  KREATHIEF_MCP_TOOLS,
  createDefaultMcpProject,
  handleKreathiefMcpRequest,
} from '../../mcp/kreathiefMcpCore';

describe('Kreathief MCP Connect Page (/mcp, /claude, /chatgpt) & Slash Skills', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.scrollTo = vi.fn();
  });

  it('supports ?tab=chatgpt deep-link, 1-click Open in Claude/ChatGPT skill cards, and category filtering', () => {
    render(
      <HelmetProvider>
        <MemoryRouter initialEntries={['/mcp?tab=chatgpt']}>
          <McpPage />
        </MemoryRouter>
      </HelmetProvider>
    );

    expect(screen.getByTestId('mcp-page')).toBeInTheDocument();
    expect(screen.getByTestId('mcp-endpoint-url')).toHaveTextContent('https://www.kreathief.com/api/mcp');
    expect(screen.getByTestId('mcp-client-tab-chatgpt')).toHaveAttribute('aria-selected', 'true');

    // Verify 1-click Claude & ChatGPT launch links carry the automatic MCP install fallback
    const claudeBtn = screen.getByTestId('open-claude-headline-multiplier');
    const chatgptBtn = screen.getByTestId('open-chatgpt-headline-multiplier');
    expect(claudeBtn.getAttribute('href')).toContain('https://claude.ai/new?q=');
    expect(claudeBtn.getAttribute('href')).toContain(encodeURIComponent('/headline-multiplier'));
    expect(chatgptBtn.getAttribute('href')).toContain('https://chatgpt.com/?q=');

    // Filter skills by Social & Print -> Buffer auto-publish skill stays visible
    fireEvent.click(screen.getByTestId('mcp-skill-cat-social'));
    expect(screen.getByTestId('mcp-skill-card-buffer-publish')).toBeInTheDocument();
    expect(screen.queryByTestId('mcp-skill-card-headline-multiplier')).not.toBeInTheDocument();
  });

  it('probes GET /api/mcp live and displays server capabilities', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          server: { name: 'kreathief-mcp', version: '4.0.0' },
          protocolVersion: '2025-03-26',
          capabilities: { toolCount: 29, promptCount: 14 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    render(
      <HelmetProvider>
        <MemoryRouter initialEntries={['/claude']}>
          <McpPage defaultClient="claude-desktop" />
        </MemoryRouter>
      </HelmetProvider>
    );

    expect(screen.getByTestId('mcp-client-tab-claude-desktop')).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(screen.getByTestId('probe-mcp-endpoint-btn'));

    await waitFor(() => {
      const result = screen.getByTestId('mcp-probe-result');
      expect(result).toHaveTextContent('LIVE 200 OK');
      expect(result).toHaveTextContent('29 tools ready');
      expect(result).toHaveTextContent('14 slash skills');
    });
  });

  it('exposes 29 MCP tools, 14 native slash prompts, and deterministic $0-regen generate_headline_variants', async () => {
    expect(KREATHIEF_MCP_TOOLS.length).toBeGreaterThanOrEqual(29);
    expect(KREATHIEF_MCP_PROMPTS.length).toBeGreaterThanOrEqual(14);

    let project = createDefaultMcpProject();
    project.artboards[0]!.layers.push(
      {
        id: 'bg_1',
        type: 'rectangle',
        name: 'Backdrop',
        x: 0,
        y: 0,
        width: 1080,
        height: 1080,
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        color: '#09090b',
      },
      {
        id: 'hl_1',
        type: 'text',
        name: 'Hero Headline',
        text: 'ORIGINAL OFFER',
        x: 80,
        y: 120,
        width: 900,
        height: 120,
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        fontSize: 72,
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        color: '#ffffff',
      }
    );

    const adapter = {
      getProject: async () => project,
      saveProject: async (p: typeof project) => {
        project = p;
      },
    };

    const promptRes = await handleKreathiefMcpRequest(
      {
        jsonrpc: '2.0',
        id: 1,
        method: 'prompts/get',
        params: { name: 'headline-multiplier', arguments: { count: '3' } },
      },
      adapter
    );
    expect((promptRes?.result as any)?.messages?.[0]?.content?.text).toContain('generate_headline_variants');

    const toolRes = await handleKreathiefMcpRequest(
      {
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: {
          name: 'generate_headline_variants',
          arguments: { headlines: ['ZERO FX FEES', 'INSTANT SETTLEMENT', 'BUILT FOR AFRICA'] },
        },
      },
      adapter
    );
    const parsed = JSON.parse((toolRes?.result as any).content[0].text);
    expect(parsed.variantCount).toBe(3);
    expect(parsed.imageGenerationCostUsd).toBe(0);
    expect(parsed.lockedNonHeadlineLayers).toBe(1);
    expect(project.artboards).toHaveLength(4);
    expect((project.artboards[1]!.layers.find((l) => l.name === 'Hero Headline') as any).text).toBe('ZERO FX FEES');
    expect((project.artboards[3]!.layers.find((l) => l.name === 'Hero Headline') as any).text).toBe('BUILT FOR AFRICA');
  });
});
