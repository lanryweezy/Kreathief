# Kreathief MCP Server

Connect **Claude Code**, **Cursor**, **ChatGPT**, **Claude Desktop**, or **Antigravity** directly to Kreathief to design flyers, search 1,300+ studio 3D cutouts, lint typography contrast/overlaps, and export SVG/PNG/JSON assets.

## Exposed Tools

| Tool | Description |
|---|---|
| `create_project` | Create a new canvas from a preset (`instagram-post`, `whatsapp-status`, `reel`, `youtube-thumbnail`, `a4-flyer`, `church-flyer`, `twitter-banner`) or custom dimensions & background. |
| `inspect_canvas` | Read the full artboard layer tree plus automatic design-lint audit (text overlaps, off-canvas clipping, safe zones, WCAG contrast). |
| `add_layer` | Add a `text`, `image` (3D cutout URL), `rectangle`, or `circle` layer and receive immediate design-lint feedback. |
| `update_layers` | Atomically patch layers, delete layers, or change artboard `backgroundColor` with automatic design-lint verification. |
| `search_3d_cutouts` | Search Kreathief's 1,300+ studio 3D transparent cutouts (Church/Faith, Club/DJ, Food, Streetwear, Landmarks, Future Tech, Sports). Works online + offline. |
| `export` | Export the active artboard to `svg`, `png` (local stdio with `sharp`), or `json` (Kreathief project file). |

## Exposed Resources
- `kreathief://canvas/current` — Live JSON state of the active Kreathief project.
- `kreathief://catalog/packs` — Available 3D cutout packs and asset counts.

---

## 1. Remote Streamable HTTP (ChatGPT, Claude Web/Desktop, Remote Cursor)

Endpoint:
```
https://www.kreathief.com/api/mcp
```

- Transport: **Streamable HTTP** (MCP JSON-RPC 2.0, `protocolVersion: 2025-03-26`).
- Session state is preserved automatically via the `Mcp-Session-Id` header.
- `GET https://www.kreathief.com/api/mcp` returns server discovery metadata.

## 2. Local Stdio (Claude Code, Cursor, Windsurf, Antigravity)

Runs directly on Node 18+ with zero build step, saves your canvas to a local `.kreathief.json` file, works offline against `public/data/nb3-studio-packs.json`, and exports real PNGs via `sharp`.

### Claude Code
```bash
claude mcp add kreathief -- node /path/to/kreathief/mcp/kreathief-mcp-server.mjs --project ./flyer.kreathief.json
```

### Cursor (`.cursor/mcp.json`)
```json
{
  "mcpServers": {
    "kreathief": {
      "command": "node",
      "args": ["mcp/kreathief-mcp-server.mjs", "--project", "./flyer.kreathief.json"],
      "env": {
        "KREATHIEF_API_URL": "https://www.kreathief.com"
      }
    }
  }
}
```

### Offline Mode
Set `KREATHIEF_OFFLINE=1` to skip live API requests and search only the bundled local 3D cutout catalog.
