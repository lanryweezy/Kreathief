import React from 'react';

export type BrandLoaderSize = 'xs' | 'sm' | 'md' | 'lg';

interface BrandLoaderProps {
  size?: BrandLoaderSize;
  /** Optional caption rendered under the mark (e.g. "Loading workspace..."). */
  label?: string;
  /** Fill the viewport and center the mark (route-level / Suspense fallbacks). */
  fullScreen?: boolean;
  className?: string;
}

const SIZE_PX: Record<BrandLoaderSize, number> = { xs: 16, sm: 28, md: 48, lg: 72 };

/**
 * Animated Kreathief mark used in place of generic spinners.
 *
 * The geometry mirrors public/logo.svg: a vertical stem, a chevron, and a dot. The stem and
 * chevron stroke-draw in sequence and the dot pulses, then the cycle repeats. Motion is
 * disabled under prefers-reduced-motion (see .kt-loader rules in index.css), where the mark
 * renders static with a gentle opacity breathe so the user still sees activity.
 */
export const BrandLoader: React.FC<BrandLoaderProps> = ({ size = 'md', label, fullScreen = false, className = '' }) => {
  const px = SIZE_PX[size];
  const mark = (
    <svg
      className="kt-loader"
      width={px}
      height={px}
      viewBox="0 0 512 512"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      <rect
        className="kt-loader__tile"
        x="4"
        y="4"
        width="504"
        height="504"
        rx="120"
        fill="#09090B"
        stroke="#FFFFFF"
        strokeOpacity="0.14"
        strokeWidth="8"
      />
      <path className="kt-loader__stem" d="M150 120V392" stroke="#FFFFFF" strokeWidth="60" strokeLinecap="butt" />
      <path
        className="kt-loader__chevron"
        d="M340 150L205 256L340 362"
        stroke="#FFFFFF"
        strokeWidth="56"
        strokeLinejoin="miter"
        strokeLinecap="butt"
      />
      <circle className="kt-loader__dot" cx="340" cy="256" r="38" fill="#E4E4E7" />
    </svg>
  );

  const content = (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center gap-3 ${className}`}
      data-testid="brand-loader"
    >
      {mark}
      {label ? (
        <span className="text-xs text-zinc-400 font-medium tracking-wide">{label}</span>
      ) : (
        <span className="sr-only">Loading</span>
      )}
    </div>
  );

  if (!fullScreen) {
    return content;
  }

  return <div className="flex h-dvh w-full items-center justify-center bg-surface-dark-0">{content}</div>;
};

export default BrandLoader;
