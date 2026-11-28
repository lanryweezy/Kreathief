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

## 2. Color & Accent Discipline

- **Primary Accent**: `brand-500` / `brand-600` (`#8b5cf6` / `#7c3aed`) is reserved for primary CTAs, active selections, and keyboard focus rings.
- **Semantic Colors**: `success` (`#22c55e`), `warning` (`#f59e0b`), `error` (`#ef4444`), and `info` (`#3b82f6`) are reserved strictly for system feedback and state, never decorative tags.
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
