import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Icons } from '../../constants';
import { searchAllProviders } from '../../services/assetSearch';
import { useStore } from '../../store/useStore';
import { generateLayerId } from '../../utils/layers/layerUtils';
import { PanelHeader } from './PanelHeader';
import { SearchInput } from '../SearchInput';
import { AssetThumbnail } from '../AssetThumbnail';
import { log } from '../../utils/log';

interface PhotoItem {
  id: string;
  url: string;
  thumbnail: string;
  alt: string;
  author: string;
  authorLink?: string;
  source: string;
  type?: string;
}

interface AssetsPanelProps {
  provider?: 'all' | 'unsplash' | 'freepik' | 'iconscout' | string;
}

export const AssetsPanel: React.FC<AssetsPanelProps> = ({ provider }) => {
  const addLayer = useStore((state) => state.addLayer);
  const canvasSize = useStore((state) => state.canvasSize);

  const onAddImageLayer = (src: string, type: string = 'image') => {
    const cw = canvasSize?.width || 1080;
    const ch = canvasSize?.height || 1080;
    addLayer({
      id: generateLayerId(type),
      type: type as any,
      name: type === 'lottie' ? 'Animation' : 'Asset',
      src,
      x: cw / 2 - 150,
      y: ch / 2 - 150,
      width: 300,
      height: 300,
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
      blendMode: 'normal',
    } as any);
  };

  const [query, setQuery] = useState('');
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [activeSource, setActiveSource] = useState<string>(provider || 'unsplash');
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchRequestIdRef = useRef<number>(0);
  const queryRef = useRef<string>('');
  const tabCacheRef = useRef<Record<string, { photos: PhotoItem[]; query: string }>>({});

  queryRef.current = query;

  useEffect(() => {
    if (provider) {
      setActiveSource(provider);
    }
  }, [provider]);

  useEffect(() => {
    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
      searchRequestIdRef.current += 1;
    };
  }, []);

  const handleSearch = useCallback(
    async (searchQuery: string, sourceOverride?: string) => {
      const source = sourceOverride || activeSource;
      const q = searchQuery.trim() || 'abstract';
      const cached = tabCacheRef.current[source];
      if (cached && cached.query === q && cached.photos.length > 0) {
        searchRequestIdRef.current += 1;
        setPhotos(cached.photos);
        setHasSearched(true);
        setIsLoading(false);
        return;
      }
      const requestId = ++searchRequestIdRef.current;
      setIsLoading(true);
      setHasSearched(true);
      try {
        const results = (await searchAllProviders(q, source)) || [];
        if (requestId !== searchRequestIdRef.current) {
          return;
        }

        const combined: PhotoItem[] = results
          .filter((p) => p && (p.url || p.thumbnail))
          .map((p, idx) => ({
            id: p.id || `asset-${source}-${idx}`,
            url: p.url || p.thumbnail,
            thumbnail: p.thumbnail || p.url,
            alt: p.alt || 'Stock photo',
            author: p.author || 'Creator',
            authorLink: p.authorUrl,
            source: p.provider || source || 'stock',
          }));

        let finalPhotos = combined;
        if (source === 'all' && combined.length > 0) {
          const groups: Record<string, PhotoItem[]> = {};
          combined.forEach((p) => {
            const src = p.source || 'stock';
            if (!groups[src]) {
              groups[src] = [];
            }
            groups[src].push(p);
          });
          // Single-pass max length calculation to avoid intermediate array allocations
          let maxLen = 0;
          for (const g of Object.values(groups)) {
            if (g.length > maxLen) {
              maxLen = g.length;
            }
          }
          const interleaved: PhotoItem[] = [];
          for (let i = 0; i < maxLen; i++) {
            for (const srcKey of Object.keys(groups)) {
              if (i < groups[srcKey].length) {
                interleaved.push(groups[srcKey][i]);
              }
            }
          }
          finalPhotos = interleaved;
        }
        setPhotos(finalPhotos);
        tabCacheRef.current[source] = { photos: finalPhotos, query: q };
      } catch (e) {
        if (requestId === searchRequestIdRef.current) {
          log.error('[AssetsPanel] Search error', e);
        }
      } finally {
        if (requestId === searchRequestIdRef.current) {
          setIsLoading(false);
        }
      }
    },
    [activeSource]
  );

  const handleQueryChange = (val: string) => {
    setQuery(val);
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
    searchTimeoutRef.current = setTimeout(() => {
      void handleSearch(val);
    }, 500);
  };

  useEffect(() => {
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
      searchTimeoutRef.current = null;
    }
    void handleSearch(queryRef.current || 'abstract', activeSource);
  }, [activeSource, handleSearch]);

  const sourceColors: Record<string, string> = {
    iconscout: 'bg-blue-500/30 text-blue-300',
    unsplash: 'bg-white/20 text-white',
    pixabay: 'bg-cyan-500/30 text-cyan-300',
    pexels: 'bg-teal-500/30 text-teal-300',
    freepik: 'bg-emerald-500/30 text-emerald-300',
    vecteezy: 'bg-orange-500/30 text-orange-300',
  };

  const sourceLabels: Record<string, string> = {
    iconscout: 'IS',
    unsplash: 'U',
    pixabay: 'PB',
    pexels: 'PX',
    freepik: 'F',
    vecteezy: 'V',
  };

  return (
    <div className="flex flex-col h-full bg-surface-dark-2 overflow-hidden">
      {!provider && <PanelHeader title="Pro Photos" icon={<Icons.Image className="w-5 h-5 text-accent" />} />}
      <div className="flex-1 overflow-y-auto p-4 custom-scrollbar flex flex-col">
        <div className="mb-4">
          <SearchInput
            placeholder="Search millions of photos..."
            value={query}
            onChange={(val) => handleQueryChange(val)}
            onClear={() => handleQueryChange('')}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch(query)}
            className="py-2.5 text-sm"
          />
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center h-40 gap-3">
              <div className="animate-spin w-8 h-8 border-4 border-accent border-t-transparent rounded-full"></div>
              <p className="text-xs text-gray-500">Searching photos...</p>
            </div>
          ) : photos.length > 0 ? (
            <div className="grid grid-cols-2 gap-4 pb-12 content-start">
              {photos.map((photo) => (
                <div
                  key={photo.id}
                  className="aspect-square rounded-lg overflow-hidden relative group cursor-pointer bg-surface-dark-3 border border-gray-700 hover:border-accent transition-all"
                  onClick={() => onAddImageLayer(photo.url)}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/plain', photo.url);
                    e.dataTransfer.effectAllowed = 'copy';
                  }}
                >
                  <AssetThumbnail
                    src={photo.thumbnail}
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                    alt={photo.alt}
                  />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-2">
                    <div className="flex items-center justify-between w-full">
                      <div className="text-[9px] text-white truncate max-w-[70%]">
                        by{' '}
                        {photo.authorLink ? (
                          <a
                            href={photo.authorLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="underline hover:text-accent"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {photo.author}
                          </a>
                        ) : (
                          <span>{photo.author}</span>
                        )}
                      </div>
                      <span
                        className={`text-[8px] font-bold px-1.5 py-0.5 rounded-full ${sourceColors[photo.source] || 'bg-gray-500/30 text-gray-300'}`}
                      >
                        {sourceLabels[photo.source] || (photo.source ? photo.source.slice(0, 2).toUpperCase() : 'ST')}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            hasSearched && (
              <div className="text-center text-gray-500 mt-10">
                <p className="text-sm">No photos found for &quot;{query}&quot;</p>
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
};

export default AssetsPanel;
