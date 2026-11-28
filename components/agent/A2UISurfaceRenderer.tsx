/**
 * Kreathief A2UI Surface Renderer
 *
 * Renders declarative v0.9 A2UI surfaces from the strict trusted catalog inside
 * AssistantPanel, supporting instant optimistic controls (sliders, copy inputs,
 * swatches, choice pills) and async studio actions (translate, .PSD, video, Fix All).
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Icons } from '../../constants';
import { formatCreditCost } from '../../config/creditCosts';
import {
  A2UIComponentNode,
  A2UISurface,
  A2UIUserAction,
  GuardrailChecklistItem,
  PaletteOption,
  getDataAtPath,
  setDataAtPath,
  validateA2UISurface,
} from '../../services/a2uiProtocol';

export interface A2UISurfaceRendererProps {
  surface: A2UISurface;
  onAction: (action: A2UIUserAction) => Promise<void> | void;
  onDismiss?: (surfaceId: string) => void;
  onRevertSurface?: (surfaceId: string) => void;
}

const TONE_BADGE_MAP: Record<string, string> = {
  brand: 'bg-brand-500/20 border-brand-400/40 text-brand-200',
  cyan: 'bg-cyan-500/20 border-cyan-400/40 text-cyan-200',
  amber: 'bg-amber-500/20 border-amber-400/40 text-amber-200',
  emerald: 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200',
  red: 'bg-red-500/20 border-red-400/40 text-red-200',
};

const ACTION_BUTTON_MAP: Record<string, string> = {
  primary: 'bg-brand-600 hover:bg-brand-500 border-brand-400/50 text-white shadow-lg shadow-brand-600/20',
  secondary: 'bg-white/10 hover:bg-white/15 border-white/15 text-gray-100',
  amber: 'bg-amber-500/20 hover:bg-amber-500/30 border-amber-400/40 text-amber-100',
  ghost: 'bg-white/5 hover:bg-white/10 border-white/10 text-gray-300 hover:text-white',
};

export const A2UISurfaceRenderer: React.FC<A2UISurfaceRendererProps> = ({
  surface,
  onAction,
  onDismiss,
  onRevertSurface,
}) => {
  const [model, setModel] = useState<Record<string, unknown>>(() => surface.dataModel || {});
  const [busyAction, setBusyAction] = useState<string | null>(null);

  useEffect(() => {
    setModel(surface.dataModel || {});
  }, [surface.surfaceId, surface.dataModel]);

  const validation = useMemo(() => validateA2UISurface(surface), [surface]);

  const dispatchAction = useCallback(
    async (actionName: string, payload: Record<string, unknown> = {}, bindPath?: string, nextValue?: unknown) => {
      let nextModel = model;
      if (bindPath) {
        nextModel = setDataAtPath(model, bindPath, nextValue);
        setModel(nextModel);
      }
      const userAction: A2UIUserAction = {
        surfaceId: surface.surfaceId,
        surfaceKind: surface.kind,
        action: actionName,
        payload,
        dataModel: nextModel,
      };
      const maybePromise = onAction(userAction);
      if (maybePromise && typeof (maybePromise as Promise<void>).then === 'function') {
        setBusyAction(actionName);
        try {
          await maybePromise;
        } finally {
          setBusyAction((cur) => (cur === actionName ? null : cur));
        }
      }
    },
    [model, onAction, surface.kind, surface.surfaceId]
  );

  if (!validation.valid || surface.dismissed) {
    return null;
  }

  const renderNode = (nodeId: string, depth = 0): React.ReactNode => {
    if (depth > 8) {
      return null;
    }
    const node: A2UIComponentNode | undefined = surface.components[nodeId];
    if (!node) {
      return null;
    }
    const p = node.props || {};

    switch (node.type) {
      case 'Column': {
        const children = Array.isArray(p.children) ? (p.children as string[]) : [];
        const gapClass = p.gap === 'sm' ? 'space-y-2' : 'space-y-2.5';
        return (
          <div key={node.id} className={gapClass}>
            {children.map((cid) => renderNode(cid, depth + 1))}
          </div>
        );
      }

      case 'Row': {
        const children = Array.isArray(p.children) ? (p.children as string[]) : [];
        return (
          <div key={node.id} className="flex items-center gap-2 flex-wrap">
            {children.map((cid) => renderNode(cid, depth + 1))}
          </div>
        );
      }

      case 'SectionHeader': {
        const title = String(p.title || surface.title || 'Studio Control');
        const subtitle = typeof p.subtitle === 'string' ? p.subtitle : undefined;
        const badge = typeof p.badge === 'string' ? p.badge : undefined;
        const tone = typeof p.tone === 'string' ? p.tone : 'brand';
        return (
          <div key={node.id} className="flex items-start justify-between gap-2 pb-2 border-b border-white/10">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] font-bold text-white tracking-wide">{title}</span>
                {badge && (
                  <span
                    className={`px-1.5 py-0.5 rounded border text-[9px] font-semibold ${
                      TONE_BADGE_MAP[tone] || TONE_BADGE_MAP.brand
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </div>
              {subtitle && <p className="text-[10px] text-gray-400 mt-0.5 leading-snug">{subtitle}</p>}
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {surface.hasMutations && onRevertSurface && (
                <button
                  type="button"
                  data-testid="a2ui-revert-surface"
                  aria-label="Revert Surface"
                  onClick={() => onRevertSurface(surface.surfaceId)}
                  className="px-2 py-0.5 rounded-md bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-[9px] font-semibold text-amber-200 hover:text-white transition-colors"
                  title="Undo all changes applied by this A2UI card"
                >
                  Revert Surface
                </button>
              )}
              {onDismiss && (
                <button
                  type="button"
                  aria-label="Dismiss A2UI card"
                  onClick={() => onDismiss(surface.surfaceId)}
                  className="p-1 rounded-md text-gray-500 hover:text-white hover:bg-white/10 transition-colors shrink-0"
                >
                  <Icons.Close className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        );
      }

      case 'ColorSwatchPicker': {
        const label = String(p.label || 'Colors');
        const mode = p.mode === 'palette' ? 'palette' : 'single';
        const bindPath = String(p.bindPath || 'color');
        const action = String(p.action || 'layer.update_prop');
        const propKey = typeof p.propKey === 'string' ? p.propKey : 'color';
        const selected = String(getDataAtPath(model, bindPath) ?? '');

        if (mode === 'palette') {
          const palettes = Array.isArray(p.palettes) ? (p.palettes as PaletteOption[]) : [];
          return (
            <div key={node.id} className="space-y-1.5">
              <span className="text-[9px] font-semibold uppercase tracking-wider text-gray-400 block">{label}</span>
              <div className="grid grid-cols-1 gap-1.5">
                {palettes.map((pal) => {
                  const isActive = selected === pal.id;
                  return (
                    <button
                      key={pal.id}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() =>
                        void dispatchAction(
                          action,
                          { paletteId: pal.id, colors: pal.colors, label: pal.label },
                          bindPath,
                          pal.id
                        )
                      }
                      className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-left transition-colors ${
                        isActive
                          ? 'bg-brand-500/20 border-brand-400/60 text-white'
                          : 'bg-white/5 hover:bg-white/10 border-white/10 text-gray-300'
                      }`}
                    >
                      <span className="text-[10px] font-semibold truncate">{pal.label}</span>
                      <span className="flex items-center -space-x-1 shrink-0">
                        {pal.colors.slice(0, 4).map((hex, i) => (
                          <span
                            key={i}
                            className="w-3.5 h-3.5 rounded-full border border-white/25"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        }

        const swatches = Array.isArray(p.swatches) ? (p.swatches as string[]) : [];
        return (
          <div key={node.id} className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[9px] font-semibold uppercase tracking-wider text-gray-400">{label}</span>
              <span className="text-[10px] font-mono text-gray-300">{selected}</span>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {swatches.map((hex) => {
                const isActive = selected.toLowerCase() === hex.toLowerCase();
                return (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Select color ${hex}`}
                    aria-pressed={isActive}
                    onClick={() => void dispatchAction(action, { propKey, value: hex }, bindPath, hex)}
                    className={`w-5 h-5 rounded-full border transition-transform ${
                      isActive ? 'border-white scale-110 ring-2 ring-brand-400/50' : 'border-white/20 hover:scale-105'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                );
              })}
            </div>
          </div>
        );
      }

      case 'ChoicePills': {
        const label = String(p.label || 'Options');
        const bindPath = String(p.bindPath || 'choice');
        const action = String(p.action || 'choice.select');
        const fieldKey = typeof p.fieldKey === 'string' ? p.fieldKey : undefined;
        const options = Array.isArray(p.options)
          ? (p.options as Array<{ id: string; label: string; hint?: string }>)
          : [];
        const selected = String(getDataAtPath(model, bindPath) ?? '');
        return (
          <div key={node.id} className="space-y-1.5">
            <span className="text-[9px] font-semibold uppercase tracking-wider text-gray-400 block">{label}</span>
            <div className="flex flex-wrap gap-1.5">
              {options.map((opt) => {
                const isActive = selected === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() =>
                      void dispatchAction(
                        action,
                        { value: opt.id, option: opt, ...(fieldKey ? { fieldKey } : {}) },
                        bindPath,
                        opt.id
                      )
                    }
                    className={`px-2 py-1 rounded-lg border text-[10px] font-semibold transition-colors ${
                      isActive
                        ? 'bg-brand-500/25 border-brand-400/60 text-white'
                        : 'bg-white/5 hover:bg-white/10 border-white/10 text-gray-300 hover:text-white'
                    }`}
                    title={opt.hint || opt.label}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        );
      }

      case 'TextInput': {
        const label = String(p.label || 'Details');
        const placeholder = typeof p.placeholder === 'string' ? p.placeholder : 'Type your answer...';
        const bindPath = String(p.bindPath || 'textValue');
        const fieldKey = typeof p.fieldKey === 'string' ? p.fieldKey : bindPath;
        const action = String(p.action || 'art_direction.answer_field');
        const currentValue = String(getDataAtPath(model, bindPath) ?? '');
        return (
          <div key={node.id} className="space-y-1">
            <label htmlFor={`a2ui_input_${node.id}`} className="text-[10px] font-semibold text-gray-300 block">
              {label}
            </label>
            <input
              id={`a2ui_input_${node.id}`}
              type="text"
              aria-label={label}
              value={currentValue}
              placeholder={placeholder}
              onChange={(e) => {
                const nextText = e.target.value;
                void dispatchAction(action, { fieldKey, value: nextText }, bindPath, nextText);
              }}
              className="w-full px-2.5 py-1.5 rounded-lg bg-black/35 border border-white/10 focus:border-brand-400 text-[11px] text-white placeholder-gray-500 outline-none"
            />
          </div>
        );
      }

      case 'FontSelector': {
        const label = String(p.label || 'Font');
        const bindPath = String(p.bindPath || 'fontFamily');
        const propKey = typeof p.propKey === 'string' ? p.propKey : 'fontFamily';
        const action = String(p.action || 'layer.update_prop');
        const fonts = Array.isArray(p.fonts) ? (p.fonts as string[]) : [];
        const selected = String(getDataAtPath(model, bindPath) ?? fonts[0] ?? 'Inter');
        return (
          <div key={node.id} className="flex items-center justify-between gap-2">
            <label htmlFor={`a2ui_font_${node.id}`} className="text-[10px] font-semibold text-gray-300 shrink-0">
              {label}
            </label>
            <select
              id={`a2ui_font_${node.id}`}
              aria-label={label}
              value={selected}
              onChange={(e) => {
                const val = e.target.value;
                void dispatchAction(action, { propKey, value: val }, bindPath, val);
              }}
              className="flex-1 min-w-0 bg-black/40 border border-white/15 focus:border-brand-400 rounded-lg px-2 py-1 text-[10px] text-white outline-none"
            >
              {fonts.map((f) => (
                <option key={f} value={f} className="bg-[#11111a] text-white">
                  {f}
                </option>
              ))}
            </select>
          </div>
        );
      }

      case 'SliderControl': {
        const label = String(p.label || 'Value');
        const bindPath = String(p.bindPath || 'value');
        const propKey = typeof p.propKey === 'string' ? p.propKey : bindPath;
        const action = String(p.action || 'layer.update_prop');
        const min = Number(p.min ?? 0);
        const max = Number(p.max ?? 100);
        const step = Number(p.step ?? 1);
        const unit = typeof p.unit === 'string' ? p.unit : '';
        const rawVal = getDataAtPath(model, bindPath);
        const val = typeof rawVal === 'number' ? rawVal : Number(rawVal ?? min);
        return (
          <div key={node.id} className="space-y-1">
            <div className="flex items-center justify-between text-[10px]">
              <label htmlFor={`a2ui_slider_${node.id}`} className="font-semibold text-gray-300">
                {label}
              </label>
              <span className="font-mono font-bold text-white">
                {val}
                {unit}
              </span>
            </div>
            <input
              id={`a2ui_slider_${node.id}`}
              aria-label={label}
              type="range"
              min={min}
              max={max}
              step={step}
              value={val}
              onChange={(e) => {
                const nextNum = Number(e.target.value);
                void dispatchAction(action, { propKey, value: nextNum }, bindPath, nextNum);
              }}
              className="w-full h-2 accent-brand-500 cursor-pointer"
            />
          </div>
        );
      }

      case 'CopyEditorList': {
        const label = String(p.label || 'Extracted Copy');
        const editAction = String(p.editAction || 'post_explode.edit_copy');
        const translateAction = String(p.translateAction || 'post_explode.translate_copy');
        const items = Array.isArray(p.items)
          ? (p.items as Array<{ layerId: string; label: string; bindPath: string; text: string }>)
          : [];
        const languages = Array.isArray(p.languages) ? (p.languages as string[]) : [];
        const isTranslating = busyAction === translateAction;

        return (
          <div key={node.id} className="space-y-2">
            <span className="text-[9px] font-semibold uppercase tracking-wider text-gray-400 block">{label}</span>
            <div className="space-y-2 sm:space-y-1.5">
              {items.map((item) => {
                const currentText = String(getDataAtPath(model, item.bindPath) ?? item.text ?? '');
                return (
                  <div key={item.layerId} className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
                    <span
                      className="text-[9px] font-medium text-gray-400 w-full sm:w-16 truncate shrink-0"
                      title={item.label}
                    >
                      {item.label}
                    </span>
                    <input
                      type="text"
                      aria-label={`Edit ${item.label}`}
                      value={currentText}
                      onChange={(e) => {
                        const text = e.target.value;
                        void dispatchAction(editAction, { layerId: item.layerId, text }, item.bindPath, text);
                      }}
                      className="w-full sm:flex-1 min-w-0 px-2 py-1.5 sm:py-1 rounded-lg bg-black/35 border border-white/10 focus:border-cyan-400 text-[11px] text-white outline-none"
                    />
                  </div>
                );
              })}
            </div>
            {languages.length > 0 && (
              <div className="pt-1 flex items-center gap-1.5 flex-wrap">
                <span className="text-[9px] font-semibold text-gray-400">Translate:</span>
                {languages.map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    disabled={isTranslating}
                    onClick={() => void dispatchAction(translateAction, { language: lang })}
                    className="px-2 py-0.5 rounded-full bg-cyan-500/15 hover:bg-cyan-500/30 border border-cyan-400/35 text-[9px] font-semibold text-cyan-100 disabled:opacity-40 transition-colors"
                  >
                    {isTranslating ? 'Translating...' : lang}
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      }

      case 'ContrastBadge': {
        const ratio = typeof p.ratio === 'number' ? p.ratio : null;
        const passesAA = Boolean(p.passesAA);
        const passesAAA = Boolean(p.passesAAA);
        const fixAction = typeof p.fixAction === 'string' ? p.fixAction : undefined;
        const fixLabel = String(p.fixLabel || 'Auto-Fix Contrast');
        return (
          <div
            key={node.id}
            className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-[10px] ${
              passesAA
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                : 'bg-amber-500/15 border-amber-400/40 text-amber-100'
            }`}
          >
            <div className="flex items-center gap-1.5">
              <Icons.Check className="w-3 h-3 shrink-0" />
              <span className="font-semibold">
                Contrast: {ratio !== null ? `${ratio}:1` : 'OK'}{' '}
                {passesAAA ? '(WCAG AAA)' : passesAA ? '(WCAG AA)' : '(Low Contrast)'}
              </span>
            </div>
            {fixAction && !passesAA && (
              <button
                type="button"
                onClick={() => void dispatchAction(fixAction, {})}
                className="px-2 py-0.5 rounded bg-amber-500 hover:bg-amber-400 text-[9px] font-bold text-black transition-colors"
              >
                {fixLabel}
              </button>
            )}
          </div>
        );
      }

      case 'ExportCard': {
        const label = String(p.label || 'Export');
        const items = Array.isArray(p.items)
          ? (p.items as Array<{ id: string; label: string; description?: string; action: string; creditCost?: number }>)
          : [];
        return (
          <div key={node.id} className="space-y-1.5 pt-1 border-t border-white/10">
            <span className="text-[9px] font-semibold uppercase tracking-wider text-gray-400 block">{label}</span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
              {items.map((item) => {
                const isBusy = busyAction === item.action;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-label={item.label}
                    disabled={Boolean(busyAction)}
                    onClick={() => void dispatchAction(item.action, { itemId: item.id })}
                    className="p-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 hover:border-brand-400/40 text-left transition-colors disabled:opacity-40"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10px] font-bold text-white">{isBusy ? 'Working...' : item.label}</span>
                      {typeof item.creditCost === 'number' && (
                        <span
                          data-testid="a2ui-credit-badge"
                          aria-hidden="true"
                          className="px-1.5 py-0.5 rounded bg-black/40 border border-white/10 text-[8px] font-mono text-gray-300 shrink-0"
                        >
                          {formatCreditCost(item.creditCost)}
                        </span>
                      )}
                    </div>
                    {item.description && (
                      <div className="text-[9px] text-gray-400 mt-0.5 leading-tight">{item.description}</div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        );
      }

      case 'GuardrailChecklist': {
        const items = Array.isArray(p.items) ? (p.items as GuardrailChecklistItem[]) : [];
        const selectLayerAction = typeof p.selectLayerAction === 'string' ? p.selectLayerAction : undefined;
        return (
          <div key={node.id} className="space-y-1.5">
            {items.map((item) => {
              const badgeCls =
                item.severity === 'error'
                  ? 'bg-red-500/15 border-red-500/35 text-red-200'
                  : item.severity === 'warning'
                    ? 'bg-amber-500/15 border-amber-500/35 text-amber-100'
                    : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200';
              return (
                <div
                  key={item.id}
                  className={`flex items-start justify-between gap-2 p-2 rounded-lg border ${badgeCls}`}
                >
                  <p className="text-[10px] leading-snug font-medium flex-1">{item.detail}</p>
                  {item.layerId && selectLayerAction && (
                    <button
                      type="button"
                      onClick={() => void dispatchAction(selectLayerAction, { layerId: item.layerId })}
                      className="px-1.5 py-0.5 rounded bg-black/30 hover:bg-black/50 text-[9px] font-semibold text-white shrink-0"
                    >
                      Select
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        );
      }

      case 'ActionBar': {
        const buttons = Array.isArray(p.buttons)
          ? (p.buttons as Array<{ id: string; label: string; action: string; variant?: string; creditCost?: number }>)
          : [];
        return (
          <div key={node.id} className="flex items-center gap-2 flex-wrap pt-1">
            {buttons.map((btn) => {
              const cls = ACTION_BUTTON_MAP[btn.variant || 'secondary'] || ACTION_BUTTON_MAP.secondary;
              const isBusy = busyAction === btn.action;
              return (
                <button
                  key={btn.id}
                  type="button"
                  aria-label={btn.label}
                  disabled={Boolean(busyAction)}
                  onClick={() => void dispatchAction(btn.action, { buttonId: btn.id })}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg border text-[10px] font-bold transition-all disabled:opacity-50 ${cls}`}
                >
                  <span>{isBusy ? 'Working...' : btn.label}</span>
                  {typeof btn.creditCost === 'number' && (
                    <span
                      data-testid="a2ui-credit-badge"
                      aria-hidden="true"
                      className="px-1.5 py-0.5 rounded bg-black/35 border border-white/15 text-[8px] font-mono text-gray-200"
                    >
                      {formatCreditCost(btn.creditCost)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        );
      }

      default:
        return null;
    }
  };

  return (
    <section
      role="region"
      aria-label={surface.title}
      data-testid={`a2ui-surface-${surface.kind}`}
      className="rounded-2xl border border-white/15 bg-[#151521]/95 p-3 shadow-xl backdrop-blur-md space-y-2.5"
    >
      {renderNode(surface.rootId)}
    </section>
  );
};
