# Kreathief MCP Server v2.0

Connect **Claude Code**, **Cursor**, **ChatGPT**, **Claude Desktop**, **Windsurf**, or **Antigravity** directly to Kreathief to design flyers, apply Studio Rules (`AGENTS.md`), search 1,300+ studio 3D cutouts, run 4-axis critique + 1-click auto-fix, generate multi-format campaign packs, and export SVG/PNG/JSON assets.

## Exposed Tools (13)

| Tool | Read-Only | Description |
|---|---|---|
| `list_templates` | Yes | Browse built-in starter templates (Nigerian Church Sunday, Night of Fire Vigil, Lagos Club, Jollof Promo, Fintech). |
| `create_project` | No | Create/reset a project from a `templateId`, format preset (`church-flyer`, `instagram-post`, `whatsapp-status`, `reel`, `youtube-thumbnail`, `a4-flyer`), or custom dimensions. |
| `inspect_canvas` | Yes | Read the active artboard, all artboard tabs, layers, active Studio Rules, and deterministic design-lint violations. |
| `add_layer` | No | Add a `text`, `image` (3D cutout URL), `rectangle`, or `circle` layer with immediate design-lint feedback. |
| `update_layers` | No | Atomically patch layers, delete layers, or change artboard `backgroundColor` with design-lint & Studio Rules checks. |
| `manage_artboards` | No | Add, duplicate, switch, proportionally resize (with 9:16 safe-zone clamping), or delete artboards. |
| `search_3d_cutouts` | Yes | Search Kreathief's 1,300+ transparent studio 3D cutouts (online Supabase + offline local catalog). |
| `apply_brand_skin` | No | Auto-skin the active artboard or all artboards with brand colors and heading/body fonts. |
| `generate_campaign_pack` | No | Generate a multi-format campaign or Weekly Church Pack across presets & scheduled events. |
| `set_studio_rules` | No | Set per-session Studio Rules (`AGENTS.md`): brand voice, Pidgin toggle, forbidden words/colors, preferred fonts. |
| `critique_design` | Yes | Run Kreathief's 4-axis Critic Panel (Hierarchy, Contrast, Whitespace, Brand) -> 0–100 score + verdict. |
| `auto_fix_layout` | No | Deterministically repair HARD contrast failures, text overlaps, font drift, and safe-zone clipping in one call. |
| `export` | Yes | Export the active artboard to `svg`, `png` (local stdio via `sharp`), or `json`, optionally writing to `outputPath`. |

## Exposed MCP Prompts (4)
- `design_nigerian_church_flyer`
- `design_lagos_club_poster`
- `create_weekly_church_pack`
- `audit_and_polish_design`

## Exposed MCP Resources (4)
- `kreathief://canvas/current` — Full JSON state of the active project.
- `kreathief://rules/current` — Active Studio Rules (`AGENTS.md`).
- `kreathief://templates` — Built-in starter templates.
- `kreathief://catalog/packs` — Available 3D cutout packs and counts.

---

## 1. Remote Streamable HTTP (ChatGPT, Claude Web/Desktop, Remote Cursor)

Endpoint: `https://www.kreathief.com/api/mcp`
- Transport: Streamable HTTP (MCP JSON-RPC 2.0, `protocolVersion: 2025-03-26`).
- Stateful sessions via `Mcp-Session-Id` header.
- `GET https://www.kreathief.com/api/mcp` returns discovery metadata (tools + prompts).

## 2. Local Stdio (Claude Code, Cursor, Windsurf, Antigravity)

Supports **both** newline-delimited JSON-RPC and `Content-Length:` LSP framing, runs on Node 18+ with zero build step, works offline (`KREATHIEF_OFFLINE=1`), and renders real PNGs via `sharp`.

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
