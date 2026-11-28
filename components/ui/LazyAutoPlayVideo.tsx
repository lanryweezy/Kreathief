import React, { useEffect, useRef, useState } from 'react';

export interface LazyAutoPlayVideoProps {
  mp4Src: string;
  webmSrc?: string;
  poster?: string;
  className?: string;
  onReady?: () => void;
  rootMargin?: string;
}

export const LazyAutoPlayVideo: React.FC<LazyAutoPlayVideoProps> = ({
  mp4Src,
  webmSrc,
  poster,
  className,
  onReady,
  rootMargin = '200px',
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [hasEnteredViewport, setHasEnteredViewport] = useState(false);

  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl || typeof IntersectionObserver === 'undefined') {
      setHasEnteredViewport(true);
      return;
    }

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) {
          return;
        }
        if (entry.isIntersecting) {
          setHasEnteredViewport(true);
          if (!prefersReducedMotion) {
            videoEl.play().catch(() => {});
          }
        } else {
          videoEl.pause();
        }
      },
      { rootMargin, threshold: 0.05 }
    );

    observer.observe(videoEl);
    return () => observer.disconnect();
  }, [rootMargin]);

  return (
    <video
      ref={videoRef}
      poster={poster}
      autoPlay={hasEnteredViewport}
      loop
      muted
      playsInline
      preload={hasEnteredViewport ? 'metadata' : 'none'}
      onPlaying={onReady}
      onLoadedData={onReady}
      aria-hidden="true"
      className={className}
    >
      {hasEnteredViewport && webmSrc && <source src={webmSrc} type="video/webm" />}
      {hasEnteredViewport && <source src={mp4Src} type="video/mp4" />}
    </video>
  );
};
