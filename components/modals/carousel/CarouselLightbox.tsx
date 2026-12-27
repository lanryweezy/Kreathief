import React, { useEffect } from 'react';
import { Icons } from '../../../constants';
import type { CarouselStoryboard } from '../../../services/carouselStudioService';
import { CarouselSlidePreview } from './CarouselSlidePreview';

interface CarouselLightboxProps {
  storyboard: CarouselStoryboard;
  activeIndex: number;
  onChangeIndex: (nextIndex: number) => void;
  onClose: () => void;
}

/**
 * Full-screen padded interactive Carousel Swipe Lightbox.
 * Supports Left/Right keyboard arrows and Escape dismissal with clean breathing
 * room around the slide so creators inspect contrast, margins, and swipe cadence.
 */
export const CarouselLightbox: React.FC<CarouselLightboxProps> = ({
  storyboard,
  activeIndex,
  onChangeIndex,
  onClose,
}) => {
  const total = storyboard.slides.length;
  const safeIndex = Math.max(0, Math.min(total - 1, activeIndex));
  const activeSlide = storyboard.slides[safeIndex];

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        onChangeIndex((safeIndex + 1) % total);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onChangeIndex((safeIndex - 1 + total) % total);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [safeIndex, total, onChangeIndex, onClose]);

  if (!activeSlide) {
    return null;
  }

  return (
    <div
      data-testid="carousel-lightbox"
      role="dialog"
      aria-modal="true"
      aria-label={`Full-screen carousel preview slide ${safeIndex + 1} of ${total}`}
      className="fixed inset-0 z-[10100] bg-black/92 backdrop-blur-xl flex flex-col items-center justify-between p-6 md:p-10"
      onClick={onClose}
    >
      {/* Top Bar */}
      <div
        className="w-full max-w-4xl flex items-center justify-between gap-4 text-zinc-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 font-mono text-xs font-bold">
            SLIDE {String(safeIndex + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
          </span>
          <span className="text-xs text-zinc-400 truncate">
            {storyboard.format.label} ({storyboard.format.width} x {storyboard.format.height}) — Use Left / Right Arrow
            keys to swipe
          </span>
        </div>
        <button
          type="button"
          data-testid="carousel-lightbox-close"
          onClick={onClose}
          className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white flex items-center gap-1.5 transition-colors"
        >
          <Icons.X className="w-3.5 h-3.5" />
          <span>Close (Esc)</span>
        </button>
      </div>

      {/* Center Padded Frame with Prev / Next Controls */}
      <div
        className="flex-1 w-full max-w-4xl flex items-center justify-center gap-4 md:gap-8 py-6 min-h-0"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          data-testid="carousel-lightbox-prev"
          onClick={() => onChangeIndex((safeIndex - 1 + total) % total)}
          aria-label="Previous slide"
          className="w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-white shrink-0 transition-colors"
        >
          <Icons.ChevronLeft className="w-5 h-5" />
        </button>

        <div className="w-full max-w-[440px] px-2">
          <CarouselSlidePreview storyboard={storyboard} slide={activeSlide} compact={false} showModelLabel />
        </div>

        <button
          type="button"
          data-testid="carousel-lightbox-next"
          onClick={() => onChangeIndex((safeIndex + 1) % total)}
          aria-label="Next slide"
          className="w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-white shrink-0 transition-colors"
        >
          <Icons.ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {/* Bottom Slide Dot Strip */}
      <div className="flex items-center gap-2 overflow-x-auto max-w-full py-1" onClick={(e) => e.stopPropagation()}>
        {storyboard.slides.map((s, idx) => (
          <button
            key={s.id}
            type="button"
            onClick={() => onChangeIndex(idx)}
            className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold transition-all ${
              idx === safeIndex ? 'bg-white text-zinc-950' : 'bg-white/10 text-zinc-300 hover:bg-white/20'
            }`}
          >
            {String(idx + 1).padStart(2, '0')}
          </button>
        ))}
      </div>
    </div>
  );
};
