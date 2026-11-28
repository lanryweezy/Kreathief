import React from 'react';

export interface OptimizedPictureProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src: string;
  avifSrc?: string;
  alt: string;
  width: number | string;
  height: number | string;
  pictureClassName?: string;
  fetchPriority?: 'high' | 'low' | 'auto';
}

function resolveAvifPath(src: string, explicitAvif?: string): string {
  if (explicitAvif) {
    return explicitAvif;
  }
  return src.replace(/\.(webp|png|jpe?g)(\?.*)?$/i, '.avif$2');
}

export const OptimizedPicture: React.FC<OptimizedPictureProps> = ({
  src,
  avifSrc,
  alt,
  width,
  height,
  className,
  pictureClassName = 'contents',
  loading = 'lazy',
  decoding = 'async',
  fetchPriority,
  ...imgProps
}) => {
  const resolvedAvif = resolveAvifPath(src, avifSrc);
  const webpType = /\.webp(\?.*)?$/i.test(src) ? 'image/webp' : undefined;

  return (
    <picture className={pictureClassName}>
      {resolvedAvif !== src && <source srcSet={resolvedAvif} type="image/avif" />}
      {webpType && <source srcSet={src} type={webpType} />}
      <img
        src={src}
        alt={alt}
        width={width}
        height={height}
        loading={loading}
        decoding={decoding}
        {...(fetchPriority ? ({ fetchpriority: fetchPriority } as Record<string, string>) : {})}
        className={className}
        {...imgProps}
      />
    </picture>
  );
};
