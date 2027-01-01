import { describe, expect, it } from 'vitest';
import {
  KREATHIEF_MCP_PROTOCOL_VERSION,
  createDefaultMcpProject,
  handleKreathiefMcpRequest,
  renderArtboardToSvg,
  type McpCutoutItem,
  type McpProjectState,
  type McpRuntimeAdapter,
} from '../../../mcp/kreathiefMcpCore';
import mcpEdgeHandler from '../../../api/_routes/mcp';

function createMemoryAdapter(): { adapter: McpRuntimeAdapter; getState: () => McpProjectState } {
  let state = createDefaultMcpProject('Test Flyer', 1080, 1080, '#0B0D14');
  const mockCatalog: McpCutoutItem[] = [
    {
      id: 'nb3-27-fth-golden-cross',
      name: '24K Brushed Gold Cross 3D',
      packId: 'nb3-faith-gospel-2027',
      packTitle: 'Church, Faith & Religious 3D',
      category: 'church',
      thumbUrl: 'https://www.kreathief.com/images/studio-2026/nb3-27-fth-golden-cross.webp',
      fullUrl: 'https://www.kreathief.com/images/studio-2026/nb3-27-fth-golden-cross.webp',
      keywords: ['church', 'cross', 'gold', 'gospel'],
    },
    {
      id: 'nb3-clb-dj-turntable',
      name: 'Neon Club DJ Turntable 3D',
      packId: 'nb3-club-dj-2027',
      packTitle: 'Club & DJ Nightlife 3D',
      category: 'club',
      thumbUrl: 'https://www.kreathief.com/images/studio-2026/nb3-clb-dj-turntable.webp',
      fullUrl: 'https://www.kreathief.com/images/studio-2026/nb3-clb-dj-turntable.webp',
      keywords: ['club', 'dj', 'party', 'music'],
    },
  ];

  const adapter: McpRuntimeAdapter = {
    getProject: async () => state,
    saveProject: async (next) => {
      state = next;
    },
    searchCutouts: async (query, category, limit = 8) => {
      const q = query.toLowerCase();
      return mockCatalog
        .filter((item) => {
          if (category && !item.category.toLowerCase().includes(category.toLowerCase())) {
            return false;
          }
          return (
            item.name.toLowerCase().includes(q) ||
            item.keywords.some((k) => k.includes(q)) ||
            item.packTitle.toLowerCase().includes(q)
          );
        })
        .slice(0, limit);
    },
    listPacks: async () => [
      { id: 'nb3-faith-gospel-2027', title: 'Church, Faith & Religious 3D', category: 'church', count: 25 },
      { id: 'nb3-club-dj-2027', title: 'Club & DJ Nightlife 3D', category: 'club', count: 25 },
    ],
  };

  return { adapter, getState: () => state };
}

function parseToolPayload(res: any): any {
  expect(res?.error).toBeUndefined();
  expect(res?.result?.isError).toBe(false);
  return JSON.parse(res.result.content[0].text);
}

describe('Kreathief MCP Core (G9)', () => {
  it('handles initialize, tools/list, and resources/read cleanly', async () => {
    const { adapter } = createMemoryAdapter();

    const init = await handleKreathiefMcpRequest({ jsonrpc: '2.0', id: 1, method: 'initialize' }, adapter);
    expect((init?.result as any)?.protocolVersion).toBe(KREATHIEF_MCP_PROTOCOL_VERSION);

    const list = await handleKreathiefMcpRequest({ jsonrpc: '2.0', id: 2, method: 'tools/list' }, adapter);
    const names = ((list?.result as any)?.tools || []).map((t: any) => t.name);
    expect(names).toEqual(
      expect.arrayContaining([
        'create_project',
        'inspect_canvas',
        'add_layer',
        'update_layers',
        'search_3d_cutouts',
        'export',
      ])
    );

    const resRead = await handleKreathiefMcpRequest(
      { jsonrpc: '2.0', id: 3, method: 'resources/read', params: { uri: 'kreathief://catalog/packs' } },
      adapter
    );
    const packsPayload = JSON.parse((resRead?.result as any).contents[0].text);
    expect(packsPayload.packs).toHaveLength(2);

    const promptsList = await handleKreathiefMcpRequest({ jsonrpc: '2.0', id: 4, method: 'prompts/list' }, adapter);
    expect(((promptsList?.result as any)?.prompts || []).length).toBeGreaterThanOrEqual(16);

    const promptGet = await handleKreathiefMcpRequest(
      {
        jsonrpc: '2.0',
        id: 5,
        method: 'prompts/get',
        params: { name: 'design_nigerian_church_flyer', arguments: { theme: 'NIGHT OF DOMINION', date: 'Sun 8AM' } },
      },
      adapter
    );
    expect((promptGet?.result as any)?.messages[0].content.text).toContain('NIGHT OF DOMINION');
  });

  it('supports v2.0 power tools: list_templates, set_studio_rules, auto_fix_layout, manage_artboards, apply_brand_skin, and generate_campaign_pack', async () => {
    const { adapter } = createMemoryAdapter();

    // 1. List and instantiate starter template
    const templates = parseToolPayload(
      await handleKreathiefMcpRequest(
        {
          jsonrpc: '2.0',
          id: 20,
          method: 'tools/call',
          params: { name: 'list_templates', arguments: { vertical: 'church' } },
        },
        adapter
      )
    );
    expect(templates.count).toBeGreaterThanOrEqual(2);

    const created = parseToolPayload(
      await handleKreathiefMcpRequest(
        {
          jsonrpc: '2.0',
          id: 21,
          method: 'tools/call',
          params: { name: 'create_project', arguments: { templateId: 'nigerian-church-sunday' } },
        },
        adapter
      )
    );
    expect(created.layerCount).toBe(5);

    // 2. Configure Studio Rules & verify critique
    await handleKreathiefMcpRequest(
      {
        jsonrpc: '2.0',
        id: 22,
        method: 'tools/call',
        params: {
          name: 'set_studio_rules',
          arguments: { brandVoice: 'nigerian-church', forbiddenWords: ['alcohol'], preferredFonts: ['Montserrat'] },
        },
      },
      adapter
    );

    // 3. Introduce bad contrast + overlap, then run auto_fix_layout -> score recovers
    await handleKreathiefMcpRequest(
      {
        jsonrpc: '2.0',
        id: 23,
        method: 'tools/call',
        params: {
          name: 'update_layers',
          arguments: {
            patches: [{ id: 'tpl_headline', updates: { color: '#0E1228', y: 95 } }],
          },
        },
      },
      adapter
    );
    const beforeFix = parseToolPayload(
      await handleKreathiefMcpRequest(
        { jsonrpc: '2.0', id: 24, method: 'tools/call', params: { name: 'critique_design', arguments: {} } },
        adapter
      )
    );
    expect(beforeFix.hardViolations).toBeGreaterThanOrEqual(2);

    const fixed = parseToolPayload(
      await handleKreathiefMcpRequest(
        { jsonrpc: '2.0', id: 25, method: 'tools/call', params: { name: 'auto_fix_layout', arguments: {} } },
        adapter
      )
    );
    expect(fixed.fixedCount).toBeGreaterThan(0);
    expect(fixed.postFixCritique.hardViolations).toBe(0);
    expect(fixed.postFixCritique.verdict).toBe('approve');

    // 4. Generate a 3-format Weekly Church Pack (2 events x 3 presets = 6 artboards)
    const pack = parseToolPayload(
      await handleKreathiefMcpRequest(
        {
          jsonrpc: '2.0',
          id: 26,
          method: 'tools/call',
          params: {
            name: 'generate_campaign_pack',
            arguments: {
              presets: ['church-flyer', 'instagram-post', 'whatsapp-status'],
              events: [
                { title: 'SUNDAY GLORY', date: 'Sun 8AM', venue: 'Lekki Hall' },
                { title: 'NIGHT OF FIRE', date: 'Fri 10PM', venue: 'Lekki Hall' },
              ],
            },
          },
        },
        adapter
      )
    );
    expect(pack.generatedCount).toBe(6);
    expect(pack.averageScore).toBeGreaterThanOrEqual(80);

    // 5. Apply brand skin across all artboards
    const skinned = parseToolPayload(
      await handleKreathiefMcpRequest(
        {
          jsonrpc: '2.0',
          id: 27,
          method: 'tools/call',
          params: {
            name: 'apply_brand_skin',
            arguments: { applyToAllArtboards: true, backgroundColor: '#0A1026', headlineColor: '#F5C542' },
          },
        },
        adapter
      )
    );
    expect(skinned.skinnedCount).toBe(7);

    // 6. Reorder layers, align layers, open_in_studio, and import_project roundtrip
    const reordered = parseToolPayload(
      await handleKreathiefMcpRequest(
        {
          jsonrpc: '2.0',
          id: 28,
          method: 'tools/call',
          params: { name: 'reorder_layers', arguments: { layerId: 'tpl_headline', direction: 'front' } },
        },
        adapter
      )
    );
    expect(reordered.layerOrder[reordered.layerOrder.length - 1]).toBe('tpl_headline');

    const aligned = parseToolPayload(
      await handleKreathiefMcpRequest(
        {
          jsonrpc: '2.0',
          id: 29,
          method: 'tools/call',
          params: { name: 'align_layers', arguments: { alignment: 'center-x' } },
        },
        adapter
      )
    );
    expect(aligned.alignedCount).toBe(5);

    const handoff = parseToolPayload(
      await handleKreathiefMcpRequest(
        { jsonrpc: '2.0', id: 30, method: 'tools/call', params: { name: 'open_in_studio', arguments: {} } },
        adapter
      )
    );
    expect(handoff.studioUrl).toBe('https://www.kreathief.com/editor');

    const imported = parseToolPayload(
      await handleKreathiefMcpRequest(
        {
          jsonrpc: '2.0',
          id: 31,
          method: 'tools/call',
          params: { name: 'import_project', arguments: { project: handoff.projectJson } },
        },
        adapter
      )
    );
    expect(imported.artboardCount).toBe(7);

    // 7. v3.0: duplicate_layer, undo, redo, and atomic batch_operations
    const dup = parseToolPayload(
      await handleKreathiefMcpRequest(
        {
          jsonrpc: '2.0',
          id: 32,
          method: 'tools/call',
          params: {
            name: 'duplicate_layer',
            arguments: { layerId: 'tpl_headline', offsetY: 160, overrides: { text: 'CLONED SUBHEAD' } },
          },
        },
        adapter
      )
    );
    expect(dup.layerCount).toBe(6);

    const undone = parseToolPayload(
      await handleKreathiefMcpRequest(
        { jsonrpc: '2.0', id: 33, method: 'tools/call', params: { name: 'undo', arguments: {} } },
        adapter
      )
    );
    expect(undone.undoneOperation).toBe('duplicate_layer');

    const redone = parseToolPayload(
      await handleKreathiefMcpRequest(
        { jsonrpc: '2.0', id: 34, method: 'tools/call', params: { name: 'redo', arguments: {} } },
        adapter
      )
    );
    expect(redone.redoneOperation).toBe('duplicate_layer');

    const batch = parseToolPayload(
      await handleKreathiefMcpRequest(
        {
          jsonrpc: '2.0',
          id: 35,
          method: 'tools/call',
          params: {
            name: 'batch_operations',
            arguments: {
              operations: [
                { name: 'create_project', arguments: { templateId: 'jollof-food-promo' } },
                { name: 'align_layers', arguments: { alignment: 'center-x' } },
                { name: 'critique_design', arguments: {} },
              ],
            },
          },
        },
        adapter
      )
    );
    expect(batch.executedCount).toBe(3);
    expect(batch.failedCount).toBe(0);

    // 8. v3.5: extract_design_tokens for IDE / React / Tailwind handoff
    const tokens = parseToolPayload(
      await handleKreathiefMcpRequest(
        { jsonrpc: '2.0', id: 36, method: 'tools/call', params: { name: 'extract_design_tokens', arguments: {} } },
        adapter
      )
    );
    expect(tokens.colors.length).toBeGreaterThanOrEqual(2);
    expect(tokens.fonts.length).toBeGreaterThanOrEqual(1);
    expect(tokens.cssVariables).toContain(':root {');
    expect(tokens.cssVariables).toContain('--kt-bg:');

    // 9. v4.0: sync_to_live_canvas broadcast bridge
    let broadcastedRoom = '';
    const liveAdapter: McpRuntimeAdapter = {
      ...adapter,
      broadcastToLiveCanvas: async (roomCode) => {
        broadcastedRoom = roomCode;
        return { delivered: true, channel: `kreathief:mcp:${roomCode}` };
      },
    };
    const synced = parseToolPayload(
      await handleKreathiefMcpRequest(
        {
          jsonrpc: '2.0',
          id: 37,
          method: 'tools/call',
          params: { name: 'sync_to_live_canvas', arguments: { roomCode: 'kt-99ab22' } },
        },
        liveAdapter
      )
    );
    expect(synced.delivered).toBe(true);
    expect(broadcastedRoom).toBe('KT-99AB22');
  });

  it('runs a full end-to-end design flow: create_project -> search_3d_cutouts -> add_layer -> lint -> update_layers -> export', async () => {
    const { adapter } = createMemoryAdapter();

    // 1. Create a 4:5 church flyer
    const created = parseToolPayload(
      await handleKreathiefMcpRequest(
        {
          jsonrpc: '2.0',
          id: 10,
          method: 'tools/call',
          params: {
            name: 'create_project',
            arguments: { name: 'Night of Fire', preset: 'church-flyer', backgroundColor: '#0B0D14' },
          },
        },
        adapter
      )
    );
    expect(created.width).toBe(1080);
    expect(created.height).toBe(1350);

    // 2. Search 3D cutouts
    const found = parseToolPayload(
      await handleKreathiefMcpRequest(
        {
          jsonrpc: '2.0',
          id: 11,
          method: 'tools/call',
          params: { name: 'search_3d_cutouts', arguments: { query: 'gold cross', category: 'church' } },
        },
        adapter
      )
    );
    expect(found.count).toBe(1);
    const cutoutUrl = found.items[0].fullUrl;

    // 3. Add 3D cutout image layer
    const addedImg = parseToolPayload(
      await handleKreathiefMcpRequest(
        {
          jsonrpc: '2.0',
          id: 12,
          method: 'tools/call',
          params: {
            name: 'add_layer',
            arguments: {
              type: 'image',
              name: 'Gold Cross Hero',
              src: cutoutUrl,
              x: 340,
              y: 420,
              width: 400,
              height: 400,
            },
          },
        },
        adapter
      )
    );
    expect(addedImg.addedLayerId).toBeTruthy();

    // 4. Add a low-contrast headline -> automatic designLint flags HARD low_contrast
    const addedText = parseToolPayload(
      await handleKreathiefMcpRequest(
        {
          jsonrpc: '2.0',
          id: 13,
          method: 'tools/call',
          params: {
            name: 'add_layer',
            arguments: {
              type: 'text',
              name: 'Headline',
              text: 'NIGHT OF FIRE',
              x: 100,
              y: 140,
              width: 880,
              height: 90,
              fontSize: 72,
              color: '#11131A',
            },
          },
        },
        adapter
      )
    );
    expect(addedText.designLint.hardCount).toBeGreaterThanOrEqual(1);
    expect(addedText.designLint.violations.some((v: any) => v.code === 'low_contrast')).toBe(true);

    // 5. Fix contrast with update_layers -> lint passes cleanly
    const updated = parseToolPayload(
      await handleKreathiefMcpRequest(
        {
          jsonrpc: '2.0',
          id: 14,
          method: 'tools/call',
          params: {
            name: 'update_layers',
            arguments: {
              patches: [{ id: addedText.addedLayerId, updates: { color: '#FFD700' } }],
            },
          },
        },
        adapter
      )
    );
    expect(updated.designLint.hardCount).toBe(0);

    // 6. Inspect canvas confirms both layers exist
    const inspected = parseToolPayload(
      await handleKreathiefMcpRequest(
        { jsonrpc: '2.0', id: 15, method: 'tools/call', params: { name: 'inspect_canvas', arguments: {} } },
        adapter
      )
    );
    expect(inspected.artboard.layerCount).toBe(2);

    // 7. Export standalone SVG
    const exported = parseToolPayload(
      await handleKreathiefMcpRequest(
        { jsonrpc: '2.0', id: 16, method: 'tools/call', params: { name: 'export', arguments: { format: 'svg' } } },
        adapter
      )
    );
    expect(exported.format).toBe('svg');
    expect(exported.content).toContain('<svg');
    expect(exported.content).toContain('NIGHT OF FIRE');
    expect(exported.content).toContain(cutoutUrl);
  });

  it('renders gradient artboard backgrounds in deterministic SVG export', () => {
    const project = createDefaultMcpProject('Gradient', 800, 600, 'linear-gradient(135deg, #0B0D14, #2A1659)');
    const svg = renderArtboardToSvg(project.artboards[0]);
    expect(svg).toContain('<linearGradient id="ab-bg-grad"');
    expect(svg).toContain('url(#ab-bg-grad)');
  });
});

describe('Kreathief Edge HTTP /api/mcp endpoint', () => {
  it('supports GET discovery and stateful POST session via Mcp-Session-Id', async () => {
    const getRes = await mcpEdgeHandler(new Request('https://www.kreathief.com/api/mcp', { method: 'GET' }));
    expect(getRes.status).toBe(200);
    const meta = (await getRes.json()) as any;
    expect(meta.server.name).toBe('kreathief-mcp');
    expect(meta.tools.length).toBeGreaterThanOrEqual(5);

    const post1 = await mcpEdgeHandler(
      new Request('https://www.kreathief.com/api/mcp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'tools/call',
          params: {
            name: 'add_layer',
            arguments: { type: 'text', name: 'Hero', text: 'LAGOS RAVE', x: 100, y: 160, width: 800, height: 80 },
          },
        }),
      })
    );
    expect(post1.status).toBe(200);
    const sessionId = post1.headers.get('Mcp-Session-Id');
    expect(sessionId).toBeTruthy();

    const post2 = await mcpEdgeHandler(
      new Request('https://www.kreathief.com/api/mcp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Mcp-Session-Id': sessionId! },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 2,
          method: 'tools/call',
          params: { name: 'inspect_canvas', arguments: {} },
        }),
      })
    );
    expect(post2.status).toBe(200);
    const body2 = (await post2.json()) as any;
    const inspected = JSON.parse(body2.result.content[0].text);
    expect(inspected.artboard.layerCount).toBe(1);
    expect(inspected.artboard.layers[0].text).toBe('LAGOS RAVE');
  });
});
