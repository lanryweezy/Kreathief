---
name: kreathief-studio
description: Connect Claude Code, ChatGPT, Cursor, or any 6-Bot AI Marketing Team to Kreathief's live Streamable HTTP MCP server (/api/mcp) as Bot #5 (Creative Designer). Generate 12-angle editable Meta/IG static ad batches, 450GSM streetwear mockups, 200 studio 3D mascots, carousels, and WCAG-verified posters that open live in the browser.
---

# Kreathief Studio Skill (Bot #5: Editable Creative Designer)

Use this skill whenever the user wants real, **editable layered graphic design** (not flat uneditable AI JPEGs with mangled typography):

- 12-angle High-ROAS Meta/IG static ad batches (`4:5`, `1:1`, `9:16`) + Meta Ads CSV
- 10x headline-only static ad multiplier (`$0` image regen)
- 450GSM heavyweight streetwear hoodie/tee mockups + 10-piece Brand Kit blueprints
- 5–10 slide LinkedIn / Instagram carousels with locked margins
- Posters, church/club flyers, and event graphics grounded with 200 studio 3D mascots + 1,000+ transparent cutouts

## 10-Second MCP Setup

```bash
claude mcp add --transport http kreathief https://www.kreathief.com/api/mcp
```

Or add to `claude_desktop_config.json` / `.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "kreathief": {
      "url": "https://www.kreathief.com/api/mcp",
      "transport": "streamable-http"
    }
  }
}
```

## Core Workflows (30 Live MCP Tools)

1. **12-Angle Static Ad Batch (`generate_static_ad_batch`):**
   - Pass `brandName`, `productName`, `headline`, `offerPrice`, optional `compareAtPrice`, `benefits`, `customerQuote`, `productImageUrl`, and `styleId` (`obsidian-dtc` | `swiss-chalk` | `streetwear-drop` | `luxury-sand` | `cobalt-saas`).
   - Returns 12 editable artboards (`4:5`, `1:1`, `9:16`) + RFC-4180 `metaAdsCsv` ready for Meta Ads Manager, Postiz, Mixpost, or Buffer.
2. **Headline Multiplier (`generate_headline_variants`):**
   - Clones an existing artboard 2–12x mutating ONLY the headline layer (`$0` image regeneration).
3. **200 3D Mascots & Cutout Search (`search_3d_cutouts`):**
   - Query matte-vinyl 3D mascots (Tech, Lagos/Africa, Food, Holidays, Living Objects) and studio 3D props at `$0` image API cost.
4. **Automated Design QA (`critique_design` -> `auto_fix_layout`):**
   - Always run `critique_design` before final handoff. If score `< 85` or any contrast/overlap warning exists, call `auto_fix_layout`.
5. **Live Browser Handoff (`open_in_studio`):**
   - Always finish by calling `open_in_studio` so the user gets a direct clickable URL to edit every layer, export 4K PNG / SVG / PSD / 300 DPI CMYK PDF, or download a ZIP pack inside Kreathief.
