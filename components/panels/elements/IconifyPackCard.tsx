import React, { useEffect, useRef, useState } from 'react';
import { fetchIconifyPackBatch } from '../../../services/scalableAssetsService';

interface IconifyPackInfo {
  prefix: string;
  name: string;
  accentColor: string;
  isMultiColor?: boolean;
  sampleIcons: string[];
}

interface IconifyPackCardProps {
  pack: IconifyPackInfo;
  onSelectIcon: (inlineDataUrl: string | null, iconName: string) => void;
}

export const IconifyPackCard: React.FC<IconifyPackCardProps> = React.memo(({ pack, onSelectIcon }) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [iconUrls, setIconUrls] = useState<Record<string, string>>({});
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const node = cardRef.current;
    if (!node) {
      return;
    }
    if (typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '120px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isVisible) {
      return;
    }
    let cancelled = false;
    const color = pack.isMultiColor ? undefined : '#ffffff';
    void fetchIconifyPackBatch(pack.prefix, pack.sampleIcons, color).then((map) => {
      if (!cancelled) {
        setIconUrls(map);
        setLoaded(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isVisible, pack.prefix, pack.sampleIcons, pack.isMultiColor]);

  return (
    <div ref={cardRef} className="p-2.5 rounded-xl bg-surface-dark-3 border border-white/10">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[10px] font-bold" style={{ color: pack.accentColor }}>
          {pack.name}
        </span>
        <span className="text-[8px] font-mono text-gray-500 uppercase">{pack.prefix}</span>
      </div>
      <div className="grid grid-cols-4 gap-1.5">
        {pack.sampleIcons.map((iconName) => {
          const dataUrl = iconUrls[iconName];
          return (
            <button
              key={`${pack.prefix}:${iconName}`}
              type="button"
              onClick={() => onSelectIcon(dataUrl || null, iconName)}
              className="aspect-square rounded-lg bg-black/30 hover:bg-white/10 border border-white/5 hover:border-accent flex items-center justify-center p-2 transition-all hover:scale-105 cursor-pointer"
              title={`${pack.prefix}:${iconName}`}
              aria-label={`Add ${pack.name} ${iconName} icon`}
            >
              {dataUrl ? (
                <img src={dataUrl} alt={iconName} className="w-6 h-6 object-contain" />
              ) : (
                <span
                  className={`w-5 h-5 rounded-md ${loaded ? 'bg-white/5 text-[8px] text-gray-500 flex items-center justify-center font-mono' : 'bg-white/5 animate-pulse'}`}
                >
                  {loaded ? iconName.slice(0, 2).toUpperCase() : ''}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
});

IconifyPackCard.displayName = 'IconifyPackCard';
