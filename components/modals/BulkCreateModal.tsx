import React, { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { v4 as uuidv4 } from 'uuid';
import { Icons } from '../../constants';
import { useStore } from '../../store/useStore';
import { Artboard, TextLayer } from '../../types';
import { Button } from '../Button';
import { useDialogA11y } from './ModalWrapper';

interface BulkCreateModalProps {
  onClose: () => void;
}

const SAMPLE_CSV = `name,role,badge
Amara Okafor,Principal Product Designer,SPEAKER
Tunde Bakare,Head of Engineering,KEYNOTE
Ngozi Eze,Brand Strategist,PANELIST
Chidi Nwosu,Founding Partner,VIP HOST`;

const MAX_BATCH_ROWS = 50;

function parseCsvRows(input: string): { headers: string[]; rows: Record<string, string>[] } {
  const clean = input.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!clean) {
    return { headers: [], rows: [] };
  }

  const parsedLines: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];
    if (ch === '"') {
      if (inQuotes && next === '"') {
        cell += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if ((ch === ',' || ch === '\t') && !inQuotes) {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\n' && !inQuotes) {
      row.push(cell.trim());
      if (row.some((v) => v.length > 0)) {
        parsedLines.push(row);
      }
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some((v) => v.length > 0)) {
    parsedLines.push(row);
  }

  if (parsedLines.length < 2) {
    return { headers: parsedLines[0] || [], rows: [] };
  }

  const headers = parsedLines[0].map((h, idx) => h || `column_${idx + 1}`);
  const rows = parsedLines.slice(1, MAX_BATCH_ROWS + 1).map((vals) => {
    const record: Record<string, string> = {};
    headers.forEach((h, idx) => {
      record[h] = vals[idx] ?? '';
    });
    return record;
  });

  return { headers, rows };
}

export const BulkCreateModal: React.FC<BulkCreateModalProps> = ({ onClose }) => {
  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogA11y(true, onClose, dialogRef);
  const artboards = useStore((s) => s.artboards);
  const activeArtboardId = useStore((s) => s.activeArtboardId);
  const setArtboards = useStore((s) => s.setArtboards);
  const setActiveArtboardId = useStore((s) => s.setActiveArtboardId);
  const saveToHistory = useStore((s) => s.saveToHistory);
  const addToast = useStore((s) => (s as any).addToast);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [csvText, setCsvText] = useState(SAMPLE_CSV);
  const [columnMapping, setColumnMapping] = useState<Record<string, string>>({});

  const activeArtboard = useMemo(
    () => artboards.find((a) => a.id === activeArtboardId) || artboards[0],
    [artboards, activeArtboardId]
  );

  const textLayers = useMemo(
    () => (activeArtboard?.layers || []).filter((l): l is TextLayer => l.type === 'text'),
    [activeArtboard]
  );

  const { headers, rows } = useMemo(() => parseCsvRows(csvText), [csvText]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = typeof ev.target?.result === 'string' ? ev.target.result : '';
      if (text) {
        setCsvText(text);
        addToast?.(`Loaded ${file.name}`, 'success');
      }
    };
    reader.readAsText(file);
  };

  const handleGenerateBatch = () => {
    if (!activeArtboard || rows.length === 0) {
      addToast?.('Add at least 1 header row and 1 data row in CSV first.', 'warning');
      return;
    }

    saveToHistory?.();

    const lastArtboard = artboards[artboards.length - 1];
    let nextX = lastArtboard ? lastArtboard.x + lastArtboard.width + 100 : 0;

    const generated: Artboard[] = rows.map((rowData, rowIndex) => {
      const clonedLayers = activeArtboard.layers.map((layer) => {
        const copy = { ...layer, id: uuidv4() };
        if (copy.type === 'text') {
          let nextText = (copy as TextLayer).text;
          const mappedCol = columnMapping[layer.id];
          if (mappedCol && rowData[mappedCol] !== undefined) {
            nextText = rowData[mappedCol];
          } else {
            for (const header of headers) {
              const token = new RegExp(`\\{\\{\\s*${header.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\}\\}`, 'gi');
              if (token.test(nextText)) {
                nextText = nextText.replace(token, rowData[header] ?? '');
              }
            }
          }
          (copy as TextLayer).text = nextText;
        }
        return copy;
      });

      const firstValue = headers.length > 0 ? rowData[headers[0]] : '';
      const ab: Artboard = {
        ...activeArtboard,
        id: uuidv4(),
        name: firstValue ? `${activeArtboard.name} - ${firstValue}` : `${activeArtboard.name} #${rowIndex + 1}`,
        x: nextX,
        y: 0,
        layers: clonedLayers,
      };
      nextX += activeArtboard.width + 100;
      return ab;
    });

    setArtboards([...artboards, ...generated]);
    setActiveArtboardId(generated[0].id);
    addToast?.(
      `Generated ${generated.length} artboard(s) from CSV. Open Export -> Batch Export to download all as ZIP.`,
      'success'
    );
    onClose();
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-modal flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="bulk-create-title"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="bg-surface-dark-1 border border-white/[0.08] rounded-2xl shadow-elevated-lg max-w-4xl w-full overflow-hidden flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-surface-dark-1 border-b border-white/[0.06] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-white/[0.05] border border-white/[0.08] flex items-center justify-center">
              <Icons.Layers className="w-4 h-4 text-zinc-200" />
            </div>
            <div>
              <h2 id="bulk-create-title" className="text-sm font-bold text-white">
                Bulk Create / CSV Data Merge
              </h2>
              <p className="text-[11px] text-gray-400">
                Turn 1 template into up to 50 personalized artboards using CSV rows or {'{{column}}'} placeholders.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Bulk Create"
            className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/5 transition-colors"
          >
            <Icons.X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar p-6 grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Left: CSV Input & Upload */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-bold uppercase tracking-wider text-gray-300">
                1. CSV Data ({rows.length} row{rows.length === 1 ? '' : 's'})
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCsvText(SAMPLE_CSV)}
                  className="text-[11px] font-semibold text-brand-400 hover:text-brand-300"
                >
                  Load Sample CSV
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-2.5 py-1 rounded bg-surface-dark-3 border border-white/10 text-[11px] font-semibold text-white hover:border-brand-500 flex items-center gap-1"
                >
                  <Icons.Upload className="w-3 h-3" />
                  <span>Upload .CSV</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.tsv,text/csv"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </div>
            </div>
            <textarea
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              rows={8}
              placeholder="name,role,badge"
              className="w-full bg-[#0a0b10] border border-white/10 rounded-xl p-3 text-xs font-mono text-gray-200 focus:border-brand-500 outline-none resize-none"
            />
            {headers.length > 0 && rows.length > 0 && (
              <div className="rounded-xl border border-white/10 overflow-hidden bg-surface-dark-1">
                <div className="max-h-36 overflow-auto custom-scrollbar">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-surface-dark-3 text-gray-400 uppercase text-[10px]">
                      <tr>
                        {headers.map((h) => (
                          <th key={h} className="px-2.5 py-1.5 font-bold">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5 text-gray-300">
                      {rows.slice(0, 6).map((r, idx) => (
                        <tr key={idx}>
                          {headers.map((h) => (
                            <td key={h} className="px-2.5 py-1.5 truncate max-w-[140px]">
                              {r[h]}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {/* Right: Connect Columns to Text Layers */}
          <div className="space-y-3">
            <label className="text-[11px] font-bold uppercase tracking-wider text-gray-300 block">
              2. Map CSV Columns to Text Layers
            </label>
            {textLayers.length === 0 ? (
              <div className="p-4 rounded-xl bg-surface-dark-3 border border-white/10 text-xs text-gray-400">
                Your active artboard has no text layers yet. Add text layers first, or use{' '}
                <span className="font-mono text-white">{'{{column}}'}</span> syntax inside any text layer.
              </div>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto custom-scrollbar pr-1">
                {textLayers.map((tl) => (
                  <div
                    key={tl.id}
                    className="p-3 rounded-xl bg-surface-dark-3 border border-white/10 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <span className="text-xs font-bold text-white truncate block">{tl.name || 'Text Layer'}</span>
                      <span className="text-[10px] text-gray-400 truncate block">Current: &ldquo;{tl.text}&rdquo;</span>
                    </div>
                    <select
                      value={columnMapping[tl.id] || ''}
                      onChange={(e) => setColumnMapping((prev) => ({ ...prev, [tl.id]: e.target.value }))}
                      aria-label={`Map CSV column for ${tl.name || 'text layer'}`}
                      className="w-40 bg-surface-dark-1 border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-brand-500"
                    >
                      <option value="">Auto {'{{token}}'}</option>
                      {headers.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="px-6 py-4 bg-surface-dark-1 border-t border-white/10 flex items-center justify-between gap-3">
          <span className="text-xs text-gray-400">
            Ready to generate <strong className="text-white">{rows.length}</strong> artboard(s) (max {MAX_BATCH_ROWS}{' '}
            per batch).
          </span>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleGenerateBatch}
              disabled={rows.length === 0}
              className="flex items-center gap-1.5"
            >
              <Icons.Zap className="w-3.5 h-3.5" />
              <span>Generate {rows.length} Artboards</span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' && document.body ? createPortal(modalContent, document.body) : modalContent;
};
