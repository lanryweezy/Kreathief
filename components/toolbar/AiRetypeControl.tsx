import React, { useRef, useState } from 'react';
import { Icons } from '../../constants';
import { Dropdown } from '../Dropdown';
import { useStore } from '../../store/useStore';
import type { ImageLayer } from '../../types';
import {
  buildEditableTextLayersFromRetype,
  eraseRasterTextWithNB3,
  identifyFontsAndTextInImage,
  type RetypeDetectedBlock,
} from '../../services/aiRetypeService';

interface AiRetypeControlProps {
  layer: ImageLayer;
  onUpdateImageSrc: (newSrc: string) => void;
  iconOnly?: boolean;
}

export const AiRetypeControl: React.FC<AiRetypeControlProps> = ({ layer, onUpdateImageSrc, iconOnly = false }) => {
  const [open, setOpen] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [isReplacing, setIsReplacing] = useState(false);
  const [blocks, setBlocks] = useState<RetypeDetectedBlock[]>([]);
  const [hasScanned, setHasScanned] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const handleScanFonts = async () => {
    if (!layer.src || isScanning) {
      return;
    }
    setIsScanning(true);
    try {
      const detected = await identifyFontsAndTextInImage(layer.src);
      setBlocks(detected);
      setHasScanned(true);
      if (detected.length === 0) {
        useStore.getState().addToast?.('No readable typography detected in this image.', 'info');
      } else {
        useStore
          .getState()
          .addToast?.(
            `Detected ${detected.length} text block${detected.length === 1 ? '' : 's'} and matched Google Fonts.`,
            'success'
          );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI Retype scan failed.';
      useStore.getState().addToast?.(msg, 'error');
    } finally {
      setIsScanning(false);
    }
  };

  const handleApplyRetype = async (eraseOriginalRasterText: boolean) => {
    if (blocks.length === 0 || isReplacing) {
      return;
    }
    setIsReplacing(true);
    const store = useStore.getState();
    try {
      store.saveToHistory?.();

      if (eraseOriginalRasterText && layer.src) {
        const cleanedSrc = await eraseRasterTextWithNB3(layer.src);
        onUpdateImageSrc(cleanedSrc);
      }

      const newTextLayers = buildEditableTextLayersFromRetype(layer, blocks);
      const activeBoardId = store.activeArtboardId;
      const updatedArtboards = store.artboards.map((board) => {
        if (board.id !== activeBoardId) {
          return board;
        }
        const origIdx = board.layers.findIndex((l) => l.id === layer.id);
        const nextLayers = [...board.layers];
        if (origIdx === -1) {
          nextLayers.push(...newTextLayers);
        } else {
          nextLayers.splice(origIdx + 1, 0, ...newTextLayers);
        }
        return { ...board, layers: nextLayers };
      });

      useStore.setState({
        artboards: updatedArtboards,
        ...(newTextLayers[0] ? { selectedLayerIds: [newTextLayers[0].id] } : {}),
      });

      store.addToast?.(
        eraseOriginalRasterText
          ? `Replaced raster lettering with ${newTextLayers.length} live editable text layers.`
          : `Created ${newTextLayers.length} editable text layers matched to Google Fonts.`,
        'success'
      );
      setOpen(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to apply AI Retype.';
      store.addToast?.(msg, 'error');
    } finally {
      setIsReplacing(false);
    }
  };

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        type="button"
        data-testid="image-retype-btn"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next && !hasScanned && !isScanning) {
            void handleScanFonts();
          }
        }}
        disabled={isScanning || isReplacing}
        className={`${iconOnly ? 'w-8 h-8 justify-center p-0' : 'px-2 py-1.5'} rounded-lg text-[11px] font-semibold border transition-all flex items-center gap-1.5 whitespace-nowrap ${
          open
            ? 'bg-[#FAFAFA] text-[#0A0A0C] border-white'
            : 'bg-black/25 hover:bg-white/[0.06] text-zinc-300 hover:text-white border-white/10 hover:border-white/25'
        } disabled:opacity-50`}
        aria-label="AI Retype — Identify fonts and convert raster text to editable layers"
        title="AI Retype — Identify fonts & convert raster text into live editable text layers"
      >
        <Icons.Type className={`w-3.5 h-3.5 shrink-0 ${isScanning || isReplacing ? 'animate-pulse' : ''}`} />
        {!iconOnly && <span>{isScanning ? 'Scanning...' : isReplacing ? 'Retyping...' : 'Retype'}</span>}
      </button>

      <Dropdown
        anchorRef={buttonRef}
        isOpen={open}
        onClose={() => setOpen(false)}
        className="w-80 p-3 bg-[#101013] border border-white/15 rounded-xl shadow-2xl space-y-2.5"
      >
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[11px] font-bold text-white">AI Retype (Font Finder)</div>
            <div className="text-[9px] text-zinc-400">
              Match Google Fonts from raster images &amp; convert to live text
            </div>
          </div>
          <button
            type="button"
            disabled={isScanning}
            onClick={() => void handleScanFonts()}
            className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[9px] font-bold text-zinc-200 disabled:opacity-40"
          >
            {isScanning ? 'Scanning...' : 'Rescan'}
          </button>
        </div>

        {isScanning && (
          <div className="py-5 text-center text-[11px] text-zinc-400">
            Inspecting typography, font families, weights, and bounding boxes...
          </div>
        )}

        {!isScanning && hasScanned && blocks.length === 0 && (
          <div className="py-4 text-center text-[11px] text-zinc-500">
            No typography found in this image. Try a flyer, poster, or logo with visible text.
          </div>
        )}

        {!isScanning && blocks.length > 0 && (
          <>
            <div className="space-y-1.5 max-h-48 overflow-y-auto custom-scrollbar pr-0.5">
              {blocks.map((block, idx) => (
                <div
                  key={`${block.text.slice(0, 12)}-${idx}`}
                  className="p-2 rounded-lg bg-white/[0.04] border border-white/10 flex items-start justify-between gap-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-semibold text-white truncate">{block.text}</div>
                    <div className="text-[9px] text-sky-300 font-medium truncate">
                      Matched: {block.fontFamily} ({block.fontWeight})
                    </div>
                  </div>
                  <span
                    className="w-4 h-4 rounded-full border border-white/25 shrink-0 mt-0.5"
                    style={{ backgroundColor: block.color }}
                    title={block.color}
                  />
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-white/10">
              <button
                type="button"
                disabled={isReplacing}
                onClick={() => void handleApplyRetype(false)}
                className="px-2.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-[10px] font-bold text-white transition-colors disabled:opacity-40"
              >
                Overlay Live Text
              </button>
              <button
                type="button"
                disabled={isReplacing}
                onClick={() => void handleApplyRetype(true)}
                className="px-2.5 py-2 rounded-lg bg-brand-600 hover:bg-brand-500 text-[10px] font-bold text-white transition-colors disabled:opacity-40"
              >
                {isReplacing ? 'Replacing...' : 'Erase + Replace'}
              </button>
            </div>
          </>
        )}
      </Dropdown>
    </div>
  );
};
