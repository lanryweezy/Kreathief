import React, { useState, useCallback } from 'react';
import { Icons } from '../../constants';
import { TextLayer } from '../../types';

export interface TextStyle {
  id: string;
  name: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: string;
  fontStyle: 'normal' | 'italic';
  textDecoration: string;
  color: string;
  textAlign: 'left' | 'center' | 'right' | 'justify';
  letterSpacing: number;
  lineHeight: number;
  textTransform: 'none' | 'uppercase' | 'lowercase';
}

interface TextStylesPanelProps {
  currentStyle?: Partial<TextLayer>;
  onApplyStyle: (style: TextStyle) => void;
  onSaveStyle: (name: string, style: TextStyle) => void;
}

const DEFAULT_STYLES: TextStyle[] = [
  {
    id: 'heading-masthead',
    name: 'Studio Masthead',
    fontFamily: 'Space Grotesk',
    fontSize: 96,
    fontWeight: '900',
    fontStyle: 'normal',
    textDecoration: 'none',
    color: '#FFFFFF',
    textAlign: 'left',
    letterSpacing: -3,
    lineHeight: 0.96,
    textTransform: 'uppercase',
  },
  {
    id: 'heading-luxury',
    name: 'Luxury Gold Serif',
    fontFamily: 'Playfair Display',
    fontSize: 76,
    fontWeight: '700',
    fontStyle: 'normal',
    textDecoration: 'none',
    color: '#D4AF37',
    textAlign: 'center',
    letterSpacing: 4,
    lineHeight: 1.05,
    textTransform: 'uppercase',
  },
  {
    id: 'heading-neon',
    name: 'Cyber Neon Display',
    fontFamily: 'Space Grotesk',
    fontSize: 84,
    fontWeight: '900',
    fontStyle: 'normal',
    textDecoration: 'none',
    color: '#00FF88',
    textAlign: 'left',
    letterSpacing: -2,
    lineHeight: 0.98,
    textTransform: 'uppercase',
  },
  {
    id: 'heading-promo',
    name: 'Flash Sale Impact',
    fontFamily: 'Space Grotesk',
    fontSize: 88,
    fontWeight: '900',
    fontStyle: 'normal',
    textDecoration: 'none',
    color: '#ED017F',
    textAlign: 'left',
    letterSpacing: -2,
    lineHeight: 1.0,
    textTransform: 'uppercase',
  },
  {
    id: 'heading-fintech',
    name: 'Fintech Executive',
    fontFamily: 'Plus Jakarta Sans',
    fontSize: 64,
    fontWeight: '800',
    fontStyle: 'normal',
    textDecoration: 'none',
    color: '#34D399',
    textAlign: 'left',
    letterSpacing: -1.5,
    lineHeight: 1.08,
    textTransform: 'none',
  },
  {
    id: 'heading-condensed',
    name: 'Poster Condensed',
    fontFamily: 'Oswald',
    fontSize: 82,
    fontWeight: '700',
    fontStyle: 'normal',
    textDecoration: 'none',
    color: '#F8FAFC',
    textAlign: 'center',
    letterSpacing: 3,
    lineHeight: 1.0,
    textTransform: 'uppercase',
  },
  {
    id: 'body-eyebrow',
    name: 'Micro Eyebrow',
    fontFamily: 'Inter',
    fontSize: 18,
    fontWeight: '700',
    fontStyle: 'normal',
    textDecoration: 'none',
    color: '#FACC15',
    textAlign: 'left',
    letterSpacing: 5,
    lineHeight: 1.2,
    textTransform: 'uppercase',
  },
  {
    id: 'body-lg',
    name: 'Editorial Body',
    fontFamily: 'Inter',
    fontSize: 24,
    fontWeight: '500',
    fontStyle: 'normal',
    textDecoration: 'none',
    color: '#E2E8F0',
    textAlign: 'left',
    letterSpacing: 0,
    lineHeight: 1.5,
    textTransform: 'none',
  },
  {
    id: 'button-cta',
    name: 'CTA Pill Label',
    fontFamily: 'Space Grotesk',
    fontSize: 22,
    fontWeight: '900',
    fontStyle: 'normal',
    textDecoration: 'none',
    color: '#FFFFFF',
    textAlign: 'center',
    letterSpacing: 2.5,
    lineHeight: 1,
    textTransform: 'uppercase',
  },
  {
    id: 'quote-italic',
    name: 'Vogue Pull Quote',
    fontFamily: 'Playfair Display',
    fontSize: 36,
    fontWeight: '600',
    fontStyle: 'italic',
    textDecoration: 'none',
    color: '#FAF7F0',
    textAlign: 'left',
    letterSpacing: 0.5,
    lineHeight: 1.35,
    textTransform: 'none',
  },
];

export const TextStylesPanel = React.memo(({ currentStyle, onApplyStyle, onSaveStyle }: TextStylesPanelProps) => {
  const [styles, setStyles] = useState<TextStyle[]>(() => {
    const saved = localStorage.getItem('kreathief_text_styles');
    return saved ? JSON.parse(saved) : DEFAULT_STYLES;
  });
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [styleName, setStyleName] = useState('');

  const handleSaveStyle = useCallback(() => {
    if (!styleName.trim() || !currentStyle) {
      return;
    }

    const newStyle: TextStyle = {
      id: `custom-${Date.now()}`,
      name: styleName.trim(),
      fontFamily: currentStyle.fontFamily || 'Inter',
      fontSize: currentStyle.fontSize || 16,
      fontWeight: currentStyle.fontWeight || '400',
      fontStyle: currentStyle.fontStyle || 'normal',
      textDecoration: currentStyle.textDecoration || 'none',
      color: currentStyle.color || '#000000',
      textAlign: currentStyle.textAlign || 'left',
      letterSpacing: currentStyle.letterSpacing || 0,
      lineHeight: currentStyle.lineHeight || 1.5,
      textTransform: currentStyle.textTransform || 'none',
    };

    const updated = [...styles, newStyle];
    setStyles(updated);
    localStorage.setItem('kreathief_text_styles', JSON.stringify(updated));
    onSaveStyle(styleName, newStyle);
    setShowSaveModal(false);
    setStyleName('');
  }, [styleName, currentStyle, styles, onSaveStyle]);

  const handleDeleteStyle = useCallback(
    (id: string) => {
      if (
        id.startsWith('heading-') ||
        id.startsWith('body-') ||
        id.startsWith('caption') ||
        id.startsWith('button') ||
        id.startsWith('quote')
      ) {
        return; // Don't delete defaults
      }
      const updated = styles.filter((s) => s.id !== id);
      setStyles(updated);
      localStorage.setItem('kreathief_text_styles', JSON.stringify(updated));
    },
    [styles]
  );

  const handleApplyStyle = useCallback(
    (style: TextStyle) => {
      onApplyStyle(style);
    },
    [onApplyStyle]
  );

  return (
    <div className="bg-surface-dark-3 rounded-xl border border-gray-700 p-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Text Styles</h3>
        <button
          onClick={() => setShowSaveModal(true)}
          disabled={!currentStyle}
          className="text-[10px] text-brand-600 hover:text-[#9d4edd] disabled:opacity-50 flex items-center gap-1"
        >
          <Icons.Plus className="w-3 h-3" /> Save Style
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {styles.map((style) => (
          <button
            key={style.id}
            onClick={() => handleApplyStyle(style)}
            className="p-3 bg-[#0e0f16] hover:bg-[#171926] border border-white/10 hover:border-brand-500 rounded-xl text-left transition-all group relative cursor-pointer"
          >
            <div className="text-[9px] font-bold uppercase tracking-wider text-gray-400 mb-1 truncate">
              {style.name}
            </div>
            <div
              className="truncate"
              style={{
                fontFamily: style.fontFamily,
                fontSize: Math.max(12, Math.min(style.fontSize / 4, 18)),
                fontWeight: style.fontWeight,
                fontStyle: style.fontStyle,
                color: style.color === '#000000' || style.color === '#333333' ? '#FFFFFF' : style.color,
                letterSpacing: `${Math.min(2, style.letterSpacing * 0.25)}px`,
                textTransform: style.textTransform,
              }}
            >
              Aa Bb Cc
            </div>
            <div className="text-[8px] font-mono text-gray-500 mt-1 truncate">
              {style.fontFamily} · {style.fontSize}px
            </div>
            {!style.id.startsWith('heading-') &&
              !style.id.startsWith('body-') &&
              !style.id.startsWith('caption') &&
              !style.id.startsWith('button') &&
              !style.id.startsWith('quote') && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteStyle(style.id);
                  }}
                  className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 text-gray-500 hover:text-red-400 transition-opacity"
                >
                  <Icons.Trash className="w-3 h-3" />
                </button>
              )}
          </button>
        ))}
      </div>

      {/* Save Style Modal */}
      {showSaveModal && (
        <div className="fixed inset-0 z-overlay flex items-center justify-center bg-black/50">
          <div className="bg-surface-dark-3 border border-gray-700 rounded-xl p-4 w-80">
            <h4 className="text-sm font-bold text-white mb-4">Save Text Style</h4>
            <input
              type="text"
              value={styleName}
              onChange={(e) => setStyleName(e.target.value)}
              placeholder="Style name (e.g., My Heading)"
              className="w-full bg-surface-dark-4 border border-gray-600 rounded px-3 py-2 text-sm text-white mb-4"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  handleSaveStyle();
                }
                if (e.key === 'Escape') {
                  setShowSaveModal(false);
                }
              }}
            />
            <div className="flex gap-2">
              <button
                onClick={handleSaveStyle}
                disabled={!styleName.trim()}
                className="flex-1 py-2 px-3 bg-brand-600 hover:bg-[#9d4edd] rounded-lg text-sm font-medium text-white disabled:opacity-50"
              >
                Save
              </button>
              <button
                onClick={() => setShowSaveModal(false)}
                className="flex-1 py-2 px-3 bg-surface-dark-4 hover:bg-gray-700 rounded-lg text-sm font-medium text-gray-300"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
TextStylesPanel.displayName = 'TextStylesPanel';
