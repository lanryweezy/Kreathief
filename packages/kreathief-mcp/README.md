# kreathief-mcp

Official **Kreathief Design Studio MCP Server** for **Claude Code**, **Cursor**, **ChatGPT**, **Claude Desktop**, and **Antigravity**.

## Quick Start

### Claude Code

```bash
claude mcp add kreathief -- npx -y kreathief-mcp
```

### Cursor (`.cursor/mcp.json`)

```json
{
  "mcpServers": {
    "kreathief": {
      "command": "npx",
      "args": ["-y", "kreathief-mcp"]
    }
  }
}
```

### Remote Streamable HTTP (ChatGPT / Claude Web)

```
https://www.kreathief.com/api/mcp
```

## Capabilities (v4.0)

- **25 Design Tools:** `list_templates`, `create_project`, `import_project`, `inspect_canvas`, `add_layer`, `update_layers`, `duplicate_layer`, `reorder_layers`, `align_layers`, `manage_artboards`, `search_3d_cutouts`, `apply_brand_skin`, `generate_campaign_pack`, `set_studio_rules`, `critique_design`, `auto_fix_layout`, `undo`, `redo`, `batch_operations`, `extract_design_tokens`, `open_in_studio`, `save_to_cloud`, `load_from_cloud`, `sync_to_live_canvas`, `export`.
- **Live Canvas Bridge:** Open Kreathief Studio -> click **MCP** -> enable **Live Canvas Sync** -> pass the room code to `sync_to_live_canvas` to watch designs appear live in the browser.
