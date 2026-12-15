import React, { useEffect, useRef, useState } from 'react';

interface AssetThumbnailProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src: string;
  alt?: string;
  className?: string;
  containerClassName?: string;
  skeleton?: boolean;
}

export const AssetThumbnail: React.FC<AssetThumbnailProps> = ({
  src,
  alt = '',
  className = '',
  containerClassName = 'w-full h-full',
  skeleton = true,
  onLoad,
  onError,
  ...props
}) => {
  const imgRef = useRef<HTMLImageElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [src]);

  return (
    <div className={`relative overflow-hidden ${containerClassName}`}>
      {!loaded && !failed && skeleton && (
        <div className="absolute inset-0 bg-surface-dark-3 animate-pulse pointer-events-none" />
      )}
      {failed ? (
        <div className="w-full h-full flex items-center justify-center bg-surface-dark-3 text-[10px] text-gray-500 select-none px-1 text-center truncate">
          {alt || 'Asset'}
        </div>
      ) : (
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          loading="lazy"
          onLoad={(e) => {
            setLoaded(true);
            setFailed(false);
            onLoad?.(e);
          }}
          onError={(e) => {
            setLoaded(true);
            setFailed(true);
            onError?.(e);
          }}
          className={`transition-opacity duration-200 ease-out animate-fade-in-tile ${
            loaded ? 'opacity-100' : 'opacity-0'
          } ${className}`}
          {...props}
        />
      )}
    </div>
  );
};
