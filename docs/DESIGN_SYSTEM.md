# Kreathief Design System Standard

This document is the engineering standard for all UI components, pages, and AI-generated surfaces in Kreathief.

## 1. Single Source of Truth

All visual tokens originate from three synchronized layers:
1. CSS custom properties in [index.css](../index.css) (`:root` dark studio default, opt-in `.theme-light`).
2. Tailwind theme extensions in [tailwind.config.js](../tailwind.config.js) (`surface-dark-*`, `content-*`, `border-hairline*`, `text-micro`, `shadow-*`, `z-*`).
3. JS/Canvas tokens in [lib/tokens.ts](../lib/tokens.ts).

### Rules
- Never hardcode arbitrary hex backgrounds (`bg-[#12131a]`, `bg-[#14161f]`) in components. Use `bg-surface-dark-0` through `bg-surface-dark-5`.
- Never use `prefers-color-scheme: light` to override dark studio tokens while components use dark Tailwind classes; `.theme-light` is strictly opt-in.

## 2. Color & Accent Discipline (Kreathief Creative Intelligence)

Kreathief uses a strict **4-tier colour taxonomy**:
- **Neutral Obsidian Surfaces** (`#090A0F` deep -> `#111218` primary -> `#191B25` secondary -> `#222431` floating): 90%+ of studio UI, keeping photo assets and CMYK proofing colour-accurate.
- **Primary Brand**: `brand-600` (`#7C3AED` for filled primary buttons, `5.70:1` WCAG AA with `#FFFFFF`), `brand-500` (`#8B5CF6` for active borders/focus rings), and `brand-400` / `brand-highlight` (`#B49AFF` for active text/icon highlights at `7.35:1`).
- **Creative-Tool Accents**: `creative-cyan` (`#22D3EE`, `9.49:1`) and `creative-pink` (`#F08AA8`, `7.27:1`) are **strictly scoped** to Vector/Mask/Geometry overlays and AI Director/Motion surfaces — never generic buttons or status pills.
- **Semantic Colors**: `success` (`#22C55E`), `warning` (`#F59E0B`), `error` (`#EF4444`), and `info` (`#3B82F6`) are reserved strictly for system feedback and state, never decorative tags.
- **Containment**: Prefer `1px` hairline borders (`border-hairline`, `border-hairline-strong`) over heavy drop shadows or decorative gradients.

## 3. Typography Floor

- **Minimum UI font size**: `11px` (`text-micro`). Avoid `text-[8px]`, `text-[9px]`, and `text-[10px]`.
- **Standard hierarchy**: `text-micro` (`11px`), `text-xs` (`12px`), `text-sm` (`14px`), `text-base` (`16px`).

## 4. Required Shared Primitives

Use the canonical primitives instead of raw HTML elements or custom overlays:
- Actions: [Button.tsx](../components/Button.tsx)
- Text inputs: [Input.tsx](../components/Input.tsx) and [SearchInput.tsx](../components/SearchInput.tsx)
- Switches: [Toggle.tsx](../components/Toggle.tsx)
- Panel headers: [PanelHeader.tsx](../components/panels/PanelHeader.tsx) (`56px` fixed height)
- Modals & dialogs: [ModalWrapper.tsx](../components/modals/ModalWrapper.tsx) (focus-trapping, Escape handling, `z-modal`)
- Cards, badges & labels: [DesignPrimitives.tsx](../components/ui/DesignPrimitives.tsx) (`StudioCard`, `StudioBadge`, `StudioSectionLabel`)

## 5. Z-Index & Elevation

Always use named z-index tokens (`z-base`, `z-raised`, `z-floating`, `z-dropdown`, `z-sticky`, `z-modal-backdrop`, `z-modal`, `z-popover`, `z-tooltip`, `z-overlay`, `z-toast`) and the 3 elevation levels (`shadow-surface`, `shadow-elevated`, `shadow-elevated-lg`).
