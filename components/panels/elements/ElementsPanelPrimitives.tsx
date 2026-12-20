import React from 'react';
import DOMPurify from 'dompurify';
import type { FramePreset } from '../../../constants/frameLibrary';
import { CHRISTMAS_ASSETS } from '../../../constants/christmasAssetsPack';
import { NB3_CHRISTMAS_3D_ASSETS } from '../../../constants/nb3Studio2026Packs';
import type { PackCategory } from '../../../constants/massiveAssetCatalog';

const SVG_DATA_URL_CACHE = new Map<string, string>();
const MAX_SVG_CACHE_SIZE = 1500;
const UNSAFE_SVG_PATTERN = /<(?:script|iframe|object|embed|foreignObject)\b|javascript:|\bon[a-z]+\s*=/i;

export const svgToDataUrl = (svg: string): string => {
  if (!svg) {
    return '';
  }
  const cached = SVG_DATA_URL_CACHE.get(svg);
  if (cached) {
    return cached;
  }
  const clean = UNSAFE_SVG_PATTERN.test(svg) ? DOMPurify.sanitize(svg) : svg;
  let url: string;
  try {
    url = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(clean)))}`;
  } catch {
    url = `data:image/svg+xml;utf8,${encodeURIComponent(clean)}`;
  }
  if (SVG_DATA_URL_CACHE.size >= MAX_SVG_CACHE_SIZE) {
    const firstKey = SVG_DATA_URL_CACHE.keys().next().value;
    if (firstKey !== undefined) {
      SVG_DATA_URL_CACHE.delete(firstKey);
    }
  }
  SVG_DATA_URL_CACHE.set(svg, url);
  return url;
};

export const ALL_CHRISTMAS_COLLECTION = [...NB3_CHRISTMAS_3D_ASSETS, ...CHRISTMAS_ASSETS];

export const PACK_CATEGORY_TABS: Array<{ id: 'all' | PackCategory; label: string }> = [
  { id: 'all', label: 'All Packs' },
  { id: 'vector-people', label: 'Vector & People' },
  { id: 'nb3-3d', label: 'Studio 3D' },
  { id: 'seasonal', label: 'Christmas & NYE 2027' },
  { id: 'commerce-lifestyle', label: 'Streetwear, Music & Shop' },
  { id: 'finance-crypto', label: 'Crypto, Fintech & Prop' },
  { id: 'tech-creator', label: 'AI, SaaS & Creator' },
  { id: 'trends-2027', label: '2026/27 Aesthetics' },
];

export interface ShapePreset<TShapeCategory extends string = string> {
  name: string;
  type: string;
  props: any;
  category: TShapeCategory;
  keywords: string[];
}

export interface RemoteAsset {
  id: string;
  name: string;
  thumbnailUrl: string;
  source: string;
  assetType: 'shape' | '3d' | 'lottie' | 'svg' | 'gif' | 'icon' | 'logo';
  svgData?: string;
  width?: number;
  height?: number;
  url?: string;
}

export const FramePreviewThumb: React.FC<{ frame: FramePreset }> = React.memo(({ frame }) => {
  const clipId = `thumb-clip-${frame.id}`;
  const gradId = `thumb-sky-${frame.id}`;
  return (
    <svg viewBox={frame.viewBox || '0 0 100 100'} className="w-full h-full">
      <defs>
        <clipPath id={clipId}>
          <path d={frame.pathData} />
        </clipPath>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#bfe6ff" />
          <stop offset="65%" stopColor="#e8f6ff" />
          <stop offset="100%" stopColor="#ffffff" />
        </linearGradient>
      </defs>
      <path d={frame.pathData} fill={`url(#${gradId})`} />
      <g clipPath={`url(#${clipId})`}>
        <circle cx="52" cy="28" r="14" fill="#ffffff" fillOpacity="0.92" />
        <circle cx="38" cy="32" r="10" fill="#ffffff" fillOpacity="0.92" />
        <circle cx="65" cy="33" r="10" fill="#ffffff" fillOpacity="0.92" />
        <path d="M -5,82 Q 25,62 58,76 T 105,72 L 105,105 L -5,105 Z" fill="#84b819" />
        <path d="M -5,92 Q 40,74 82,86 T 105,84 L 105,105 L -5,105 Z" fill="#63960d" />
      </g>
      <path d={frame.pathData} fill="none" stroke="rgba(148,163,184,0.45)" strokeWidth="1.5" />
    </svg>
  );
});
FramePreviewThumb.displayName = 'FramePreviewThumb';
