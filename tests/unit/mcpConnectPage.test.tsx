import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { McpPage } from '../../components/pages/McpPage';

describe('Kreathief MCP Connect Page (/mcp)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.scrollTo = vi.fn();
  });

  it('renders the remote Streamable HTTP endpoint and switches client setup snippets cleanly', () => {
    render(
      <HelmetProvider>
        <MemoryRouter initialEntries={['/mcp']}>
          <McpPage />
        </MemoryRouter>
      </HelmetProvider>
    );

    expect(screen.getByTestId('mcp-page')).toBeInTheDocument();
    expect(screen.getByTestId('mcp-endpoint-url')).toHaveTextContent('https://www.kreathief.com/api/mcp');
    expect(screen.getByTestId('mcp-config-snippet')).toHaveTextContent(
      'claude mcp add --transport http kreathief https://www.kreathief.com/api/mcp'
    );

    fireEvent.click(screen.getByTestId('mcp-client-tab-claude-desktop'));
    expect(screen.getByTestId('mcp-config-snippet')).toHaveTextContent('"mcpServers"');

    fireEvent.click(screen.getByTestId('mcp-client-tab-chatgpt'));
    expect(screen.getByTestId('mcp-config-snippet')).toHaveTextContent('https://www.kreathief.com/api/mcp');

    fireEvent.click(screen.getByTestId('mcp-client-tab-cursor-n8n'));
    expect(screen.getByTestId('mcp-config-snippet')).toHaveTextContent('"transport": "streamable-http"');
  });

  it('probes GET /api/mcp live and displays real server capabilities', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          server: { name: 'kreathief-mcp', version: '4.0.0' },
          protocolVersion: '2025-03-26',
          capabilities: { toolCount: 26, promptCount: 4 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    render(
      <HelmetProvider>
        <MemoryRouter initialEntries={['/mcp']}>
          <McpPage />
        </MemoryRouter>
      </HelmetProvider>
    );

    fireEvent.click(screen.getByTestId('probe-mcp-endpoint-btn'));

    await waitFor(() => {
      const result = screen.getByTestId('mcp-probe-result');
      expect(result).toHaveTextContent('LIVE 200 OK');
      expect(result).toHaveTextContent('kreathief-mcp v4.0.0');
      expect(result).toHaveTextContent('26 tools ready');
    });
  });
});
