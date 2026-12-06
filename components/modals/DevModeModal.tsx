import React, { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icons } from '../../constants';
import { useStore } from '../../store/useStore';
import { Layer, ShapeLayer, TextLayer } from '../../types';
import { Button } from '../Button';
import { useDialogA11y } from './ModalWrapper';

interface DevModeModalProps {
  onClose: () => void;
}

type CodeTab = 'css' | 'tailwind' | 'jsx' | 'tokens';

function safeSlug(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'layer'
  );
}

function formatShadowCss(layer: Layer): string | null {
  const s = layer.shadow;
  if (!s) {
    return null;
  }
  const insetPrefix = s.inset ? 'inset ' : '';
  return `${insetPrefix}${Math.round(s.offsetX)}px ${Math.round(s.offsetY)}px ${Math.round(s.blur)}px ${s.color}`;
}

function generateLayerCss(layer: Layer): string {
  const lines: string[] = [
    `.${safeSlug(layer.name || layer.id)} {`,
    `  position: absolute;`,
    `  left: ${Math.round(layer.x)}px;`,
    `  top: ${Math.round(layer.y)}px;`,
    `  width: ${Math.round(layer.width)}px;`,
    `  height: ${Math.round(layer.height)}px;`,
  ];

  if (layer.rotation) {
    lines.push(`  transform: rotate(${Math.round(layer.rotation)}deg);`);
  }
  if (layer.opacity !== undefined && layer.opacity < 1) {
    lines.push(`  opacity: ${Number(layer.opacity.toFixed(2))};`);
  }
  if (layer.blendMode && layer.blendMode !== 'normal') {
    lines.push(`  mix-blend-mode: ${layer.blendMode};`);
  }

  if (layer.type === 'text') {
    const t = layer as TextLayer;
    lines.push(`  font-family: '${t.fontFamily}', sans-serif;`);
    lines.push(`  font-size: ${Math.round(t.fontSize)}px;`);
    lines.push(`  font-weight: ${t.fontWeight || '400'};`);
    if (t.fontStyle === 'italic') {
      lines.push(`  font-style: italic;`);
    }
    lines.push(`  line-height: ${t.lineHeight || 1.2};`);
    if (t.letterSpacing) {
      lines.push(`  letter-spacing: ${t.letterSpacing}px;`);
    }
    lines.push(`  text-align: ${t.textAlign || 'left'};`);
    if (t.textTransform && t.textTransform !== 'none') {
      lines.push(`  text-transform: ${t.textTransform};`);
    }
    lines.push(`  color: ${t.color};`);
  } else if (layer.type !== 'image' && layer.type !== 'group' && layer.type !== 'adjustment') {
    const s = layer as ShapeLayer;
    if (s.gradient?.enabled && s.gradient.colors?.length >= 2) {
      const stops = s.gradient.colors.map((st) => `${st.color} ${Math.round(st.position * 100)}%`).join(', ');
      lines.push(`  background: linear-gradient(${s.gradient.angle || 135}deg, ${stops});`);
    } else if (s.color && s.color !== 'transparent') {
      lines.push(`  background-color: ${s.color};`);
    }
    if (s.type === 'circle') {
      lines.push(`  border-radius: 9999px;`);
    } else if (s.cornerRadius) {
      lines.push(`  border-radius: ${Math.round(s.cornerRadius)}px;`);
    }
    if (s.stroke && s.stroke.width > 0) {
      lines.push(`  border: ${s.stroke.width}px solid ${s.stroke.color};`);
    }
  } else if (layer.type === 'image') {
    lines.push(`  object-fit: cover;`);
    if (layer.cornerRadius) {
      lines.push(`  border-radius: ${Math.round(layer.cornerRadius)}px;`);
    }
  }

  const shadowCss = formatShadowCss(layer);
  if (shadowCss) {
    lines.push(layer.type === 'text' ? `  text-shadow: ${shadowCss};` : `  box-shadow: ${shadowCss};`);
  }

  lines.push(`}`);
  return lines.join('\n');
}

function generateLayerTailwind(layer: Layer): string {
  const classes: string[] = [
    'absolute',
    `left-[${Math.round(layer.x)}px]`,
    `top-[${Math.round(layer.y)}px]`,
    `w-[${Math.round(layer.width)}px]`,
    `h-[${Math.round(layer.height)}px]`,
  ];

  if (layer.rotation) {
    classes.push('rotate-[' + Math.round(layer.rotation) + 'deg]');
  }
  if (layer.opacity !== undefined && layer.opacity < 1) {
    classes.push(`opacity-[${Number(layer.opacity.toFixed(2))}]`);
  }

  if (layer.type === 'text') {
    const t = layer as TextLayer;
    classes.push(`font-['${t.fontFamily.replace(/\s+/g, '_')}']`);
    classes.push(`text-[${Math.round(t.fontSize)}px]`);
    classes.push(`font-[${t.fontWeight || '400'}]`);
    classes.push(`leading-[${t.lineHeight || 1.2}]`);
    classes.push(`text-${t.textAlign || 'left'}`);
    classes.push(`text-[${t.color}]`);
    if (t.textTransform === 'uppercase') {
      classes.push('uppercase');
    }
  } else if (layer.type !== 'image' && layer.type !== 'group' && layer.type !== 'adjustment') {
    const s = layer as ShapeLayer;
    if (s.color && s.color.startsWith('#')) {
      classes.push(`bg-[${s.color}]`);
    }
    if (s.type === 'circle') {
      classes.push('rounded-full');
    } else if (s.cornerRadius) {
      classes.push(`rounded-[${Math.round(s.cornerRadius)}px]`);
    }
    if (s.stroke && s.stroke.width > 0) {
      classes.push(`border-[${s.stroke.width}px]`, `border-[${s.stroke.color}]`);
    }
  } else if (layer.type === 'image') {
    classes.push('object-cover');
    if (layer.cornerRadius) {
      classes.push(`rounded-[${Math.round(layer.cornerRadius)}px]`);
    }
  }

  return classes.join(' ');
}

function generateLayerJsx(layer: Layer): string {
  const cls = generateLayerTailwind(layer);
  if (layer.type === 'text') {
    const t = layer as TextLayer;
    return `<p className="${cls}">\n  ${JSON.stringify(t.text).slice(1, -1)}\n</p>`;
  }
  if (layer.type === 'image') {
    return `<img\n  src="/assets/${safeSlug(layer.name || 'image')}.png"\n  alt="${(layer.name || 'Layer').replace(/"/g, '')}"\n  className="${cls}"\n/>`;
  }
  return `<div className="${cls}" aria-label="${(layer.name || 'Shape').replace(/"/g, '')}" />`;
}

export const DevModeModal: React.FC<DevModeModalProps> = ({ onClose }) => {
  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogA11y(true, onClose, dialogRef);
  const artboards = useStore((s) => s.artboards);
  const activeArtboardId = useStore((s) => s.activeArtboardId);
  const selectedLayerIds = useStore((s) => s.selectedLayerIds);
  const addToast = useStore((s) => (s as any).addToast);

  const activeArtboard = useMemo(
    () => artboards.find((a) => a.id === activeArtboardId) || artboards[0],
    [artboards, activeArtboardId]
  );

  const layers = useMemo(() => activeArtboard?.layers || [], [activeArtboard]);
  const [inspectedLayerId, setInspectedLayerId] = useState<string>(
    () => selectedLayerIds[0] || layers[layers.length - 1]?.id || 'artboard'
  );
  const [codeTab, setCodeTab] = useState<CodeTab>('css');
  const [copied, setCopied] = useState(false);

  const inspectedLayer = useMemo(
    () => layers.find((l) => l.id === inspectedLayerId) || null,
    [layers, inspectedLayerId]
  );

  const designTokensJson = useMemo(() => {
    const colorSet = new Set<string>();
    const fontSet = new Set<string>();
    const fontSizeSet = new Set<number>();
    if (activeArtboard?.backgroundColor) {
      colorSet.add(activeArtboard.backgroundColor);
    }
    for (const l of layers) {
      if ('color' in l && typeof l.color === 'string' && l.color !== 'transparent') {
        colorSet.add(l.color);
      }
      if (l.type === 'text') {
        const t = l as TextLayer;
        if (t.fontFamily) {
          fontSet.add(t.fontFamily);
        }
        if (t.fontSize) {
          fontSizeSet.add(Math.round(t.fontSize));
        }
      }
    }
    return JSON.stringify(
      {
        artboard: {
          name: activeArtboard?.name || 'Canvas',
          width: activeArtboard?.width || 1080,
          height: activeArtboard?.height || 1080,
          backgroundColor: activeArtboard?.backgroundColor || '#ffffff',
        },
        colors: Object.fromEntries(Array.from(colorSet).map((hex, i) => [`color-${i + 1}`, { $value: hex }])),
        typography: {
          families: Array.from(fontSet),
          sizesPx: Array.from(fontSizeSet).sort((a, b) => b - a),
        },
      },
      null,
      2
    );
  }, [activeArtboard, layers]);

  const codeOutput = useMemo(() => {
    if (codeTab === 'tokens') {
      return designTokensJson;
    }
    if (!inspectedLayer) {
      const w = activeArtboard?.width || 1080;
      const h = activeArtboard?.height || 1080;
      const bg = activeArtboard?.backgroundColor || '#ffffff';
      if (codeTab === 'css') {
        return `.artboard-canvas {\n  position: relative;\n  width: ${w}px;\n  height: ${h}px;\n  background-color: ${bg};\n  overflow: hidden;\n}`;
      }
      if (codeTab === 'tailwind') {
        return `relative w-[${w}px] h-[${h}px] bg-[${bg}] overflow-hidden`;
      }
      const children = layers.map((l) => '  ' + generateLayerJsx(l).replace(/\n/g, '\n  ')).join('\n');
      return `<div className="relative w-[${w}px] h-[${h}px] bg-[${bg}] overflow-hidden">\n${children}\n</div>`;
    }
    if (codeTab === 'css') {
      return generateLayerCss(inspectedLayer);
    }
    if (codeTab === 'tailwind') {
      return generateLayerTailwind(inspectedLayer);
    }
    return generateLayerJsx(inspectedLayer);
  }, [codeTab, inspectedLayer, activeArtboard, layers, designTokensJson]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(codeOutput);
      setCopied(true);
      addToast?.(`Copied ${codeTab.toUpperCase()} snippet to clipboard.`, 'success');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      addToast?.('Clipboard copy failed.', 'error');
    }
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-modal flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="dev-mode-title"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="bg-surface-dark-1 border border-white/[0.08] rounded-2xl shadow-elevated-lg max-w-4xl w-full overflow-hidden flex flex-col max-h-[85vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 bg-surface-dark-1 border-b border-white/[0.06] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-white/[0.05] border border-white/[0.08] flex items-center justify-center">
              <Icons.Code className="w-4 h-4 text-zinc-200" />
            </div>
            <div>
              <h2 id="dev-mode-title" className="text-sm font-bold text-white">
                Dev Mode Handoff Inspector
              </h2>
              <p className="text-[11px] text-gray-400">
                Inspect exact box coordinates, typography, CSS, Tailwind, React JSX, and Design Tokens.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Dev Mode"
            className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/5 transition-colors"
          >
            <Icons.X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 flex flex-col md:flex-row overflow-hidden min-h-0">
          {/* Left: Layer Picker & Geometry Box */}
          <div className="w-full md:w-64 border-b md:border-b-0 md:border-r border-white/10 bg-surface-dark-1/60 p-4 flex flex-col gap-3 overflow-y-auto custom-scrollbar">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block mb-1.5">
                Inspect Target
              </label>
              <select
                value={inspectedLayerId}
                onChange={(e) => setInspectedLayerId(e.target.value)}
                aria-label="Select layer to inspect"
                className="w-full bg-surface-dark-3 border border-white/10 rounded-lg px-2.5 py-2 text-xs text-white outline-none focus:border-brand-500"
              >
                <option value="artboard">Full Artboard ({activeArtboard?.name || 'Canvas'})</option>
                {layers.map((l) => (
                  <option key={l.id} value={l.id}>
                    [{l.type.toUpperCase()}] {l.name || l.id.slice(0, 8)}
                  </option>
                ))}
              </select>
            </div>

            {inspectedLayer ? (
              <div className="space-y-2.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Box Geometry</div>
                <div className="grid grid-cols-2 gap-1.5 text-[11px] font-mono">
                  <div className="px-2.5 py-1.5 rounded bg-surface-dark-3 border border-white/5 text-gray-300">
                    X: <span className="text-white">{Math.round(inspectedLayer.x)}</span>
                  </div>
                  <div className="px-2.5 py-1.5 rounded bg-surface-dark-3 border border-white/5 text-gray-300">
                    Y: <span className="text-white">{Math.round(inspectedLayer.y)}</span>
                  </div>
                  <div className="px-2.5 py-1.5 rounded bg-surface-dark-3 border border-white/5 text-gray-300">
                    W: <span className="text-white">{Math.round(inspectedLayer.width)}</span>
                  </div>
                  <div className="px-2.5 py-1.5 rounded bg-surface-dark-3 border border-white/5 text-gray-300">
                    H: <span className="text-white">{Math.round(inspectedLayer.height)}</span>
                  </div>
                  <div className="px-2.5 py-1.5 rounded bg-surface-dark-3 border border-white/5 text-gray-300">
                    Rot: <span className="text-white">{Math.round(inspectedLayer.rotation || 0)}deg</span>
                  </div>
                  <div className="px-2.5 py-1.5 rounded bg-surface-dark-3 border border-white/5 text-gray-300">
                    Alpha: <span className="text-white">{Math.round((inspectedLayer.opacity ?? 1) * 100)}%</span>
                  </div>
                </div>

                {'color' in inspectedLayer && typeof (inspectedLayer as any).color === 'string' && (
                  <div className="p-2.5 rounded-lg bg-surface-dark-3 border border-white/5 flex items-center gap-2.5">
                    <span
                      className="w-5 h-5 rounded border border-white/20 shrink-0"
                      style={{ backgroundColor: (inspectedLayer as any).color }}
                    />
                    <div className="min-w-0">
                      <span className="text-[10px] text-gray-400 block">Primary Color</span>
                      <span className="text-xs font-mono text-white truncate block">
                        {(inspectedLayer as any).color}
                      </span>
                    </div>
                  </div>
                )}

                {inspectedLayer.type === 'text' && (
                  <div className="p-2.5 rounded-lg bg-surface-dark-3 border border-white/5 space-y-1 text-[11px]">
                    <span className="text-[10px] text-gray-400 block">Typography Spec</span>
                    <div className="text-white font-semibold truncate">{(inspectedLayer as TextLayer).fontFamily}</div>
                    <div className="text-gray-300 font-mono">
                      {Math.round((inspectedLayer as TextLayer).fontSize)}px / weight{' '}
                      {(inspectedLayer as TextLayer).fontWeight || '400'}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-3 rounded-lg bg-surface-dark-3 border border-white/5 text-[11px] text-gray-300 space-y-1">
                <div className="font-bold text-white">{activeArtboard?.name || 'Canvas'}</div>
                <div className="font-mono text-gray-400">
                  {activeArtboard?.width || 1080} x {activeArtboard?.height || 1080} px
                </div>
                <div className="text-gray-400">{layers.length} layer(s) on artboard</div>
              </div>
            )}
          </div>

          {/* Right: Code Output */}
          <div className="flex-1 flex flex-col min-w-0 p-4 gap-3 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 bg-surface-dark-3 p-1 rounded-lg border border-white/10">
                {(
                  [
                    { id: 'css', label: 'CSS' },
                    { id: 'tailwind', label: 'Tailwind' },
                    { id: 'jsx', label: 'React JSX' },
                    { id: 'tokens', label: 'Tokens JSON' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCodeTab(tab.id)}
                    className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
                      codeTab === tab.id ? 'bg-brand-600 text-white' : 'text-gray-400 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <Button variant="primary" size="sm" onClick={handleCopy} className="flex items-center gap-1.5">
                {copied ? <Icons.Check className="w-3.5 h-3.5" /> : <Icons.Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy Code'}</span>
              </Button>
            </div>

            <pre className="flex-1 overflow-auto custom-scrollbar p-4 rounded-xl bg-[#0a0b10] border border-white/10 text-xs font-mono text-emerald-300 leading-relaxed whitespace-pre-wrap select-all">
              {codeOutput}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' && document.body ? createPortal(modalContent, document.body) : modalContent;
};
