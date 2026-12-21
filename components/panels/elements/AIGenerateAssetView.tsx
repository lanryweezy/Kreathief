import React from 'react';
import { Icons } from '../../../constants';

export type AIAssetStyle = '3d-object' | 'vector-sticker' | '3d-letter' | 'sketch';

export interface GeneratedSessionAsset {
  id: string;
  name: string;
  src: string;
}

interface AIGenerateAssetViewProps {
  prompt: string;
  onPromptChange: (value: string) => void;
  style: AIAssetStyle;
  onStyleChange: (style: AIAssetStyle) => void;
  isGenerating: boolean;
  error: string | null;
  onGenerate: () => void;
  generatedAssets: GeneratedSessionAsset[];
  onAddAsset: (src: string, name: string) => void;
}

const STYLE_OPTIONS: Array<{ id: AIAssetStyle; label: string }> = [
  { id: '3d-object', label: '3D Object' },
  { id: 'vector-sticker', label: 'Vector Sticker' },
  { id: '3d-letter', label: '3D Letter' },
  { id: 'sketch', label: 'Sketch Art' },
];

export const AIGenerateAssetView: React.FC<AIGenerateAssetViewProps> = React.memo(
  ({ prompt, onPromptChange, style, onStyleChange, isGenerating, error, onGenerate, generatedAssets, onAddAsset }) => {
    return (
      <div className="flex flex-col gap-3">
        <div className="p-3.5 rounded-xl bg-surface-dark-3 border border-white/10 flex flex-col gap-2.5">
          <span className="text-[10px] font-black uppercase tracking-wider text-zinc-200 flex items-center gap-1.5">
            <Icons.Magic className="w-3.5 h-3.5" />
            AI Isolated Asset Generator
          </span>
          <p className="text-[10px] text-gray-400 leading-relaxed">
            Generate a transparent 3D object, sticker, or sketch cutout and drop it directly onto your canvas.
          </p>
          <textarea
            rows={2}
            value={prompt}
            onChange={(e) => onPromptChange(e.target.value)}
            placeholder="e.g. 3D holographic boombox, stippled palm tree..."
            className="w-full px-2.5 py-2 rounded-lg bg-black/40 border border-white/15 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-white/40 resize-none"
          />
          <div className="grid grid-cols-2 gap-1.5">
            {STYLE_OPTIONS.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => onStyleChange(st.id)}
                className={`py-1.5 px-2 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                  style === st.id ? 'bg-[#FAFAFA] text-[#0A0A0C]' : 'bg-white/5 text-gray-400 hover:text-white'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onGenerate}
            disabled={isGenerating || !prompt.trim()}
            className="w-full py-2 px-3 rounded-lg bg-[#FAFAFA] hover:bg-white disabled:opacity-50 text-[#0A0A0C] text-xs font-bold transition-all cursor-pointer"
          >
            {isGenerating ? 'Generating & Cutting Out...' : 'Generate Transparent Asset'}
          </button>
          {error && <span className="text-[10px] text-rose-400">{error}</span>}
        </div>

        {generatedAssets.length > 0 && (
          <div className="flex flex-col gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Generated This Session</span>
            <div className="grid grid-cols-3 gap-2">
              {generatedAssets.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onAddAsset(item.src, item.name)}
                  className="aspect-square rounded-xl bg-surface-dark-3 border border-gray-800 hover:border-white/40 p-1.5 flex items-center justify-center overflow-hidden cursor-pointer"
                  title={item.name}
                >
                  <img src={item.src} alt={item.name} className="w-full h-full object-contain" />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }
);

AIGenerateAssetView.displayName = 'AIGenerateAssetView';
