import React, { useMemo } from 'react';
import {
  clampCarouselBodyCopy,
  resolveMixedCover,
  type CarouselCoverOption,
  type CarouselSlidePlan,
  type CarouselStoryboard,
  type CarouselSwipeCue,
} from '../../../services/carouselStudioService';
import { createTextureOverlayConfig } from '../../../services/textureOverlayEngine';

interface CarouselSlidePreviewProps {
  storyboard: CarouselStoryboard;
  slide: CarouselSlidePlan;
  overrideCover?: CarouselCoverOption;
  compact?: boolean;
  onClick?: () => void;
  showModelLabel?: boolean;
}

function formatSwipePreview(cue: CarouselSwipeCue, index: number, total: number): string {
  if (cue === 'none' || index >= total) {
    return '';
  }
  switch (cue) {
    case 'airplane':
      return 'SWIPE [JET] ->';
    case 'chevron':
      return 'SWIPE >>>';
    case 'dots':
      return Array.from({ length: Math.min(total, 7) }, (_, i) => (i === index - 1 ? '●' : '○')).join(' ');
    case 'pill':
      return 'NEXT ->';
    case 'arrow':
    default:
      return 'SWIPE ->';
  }
}

export const CarouselSlidePreview: React.FC<CarouselSlidePreviewProps> = React.memo(
  ({ storyboard, slide, overrideCover, compact = false, onClick, showModelLabel = true }) => {
    const isCover = slide.role === 'cover' || Boolean(overrideCover);
    const isCta = slide.role === 'cta' && !overrideCover;
    const mixedCover = useMemo(
      () => overrideCover || resolveMixedCover(storyboard.coverOptions, storyboard.coverMix),
      [overrideCover, storyboard.coverOptions, storyboard.coverMix]
    );

    const textureConfig = useMemo(() => {
      if (storyboard.texturePreset === 'none' || storyboard.textureOpacity <= 0) {
        return null;
      }
      return createTextureOverlayConfig(storyboard.texturePreset);
    }, [storyboard.texturePreset, storyboard.textureOpacity]);

    const aspectPercent = (storyboard.format.height / storyboard.format.width) * 100;
    const imageUrl = isCover ? mixedCover.imageUrl || slide.imageUrl : slide.imageUrl;
    const hasPhoto = Boolean(imageUrl);
    const isLight = storyboard.theme.isLightTheme;
    const fullBleedPhoto = hasPhoto && !isLight;
    const inkColor = fullBleedPhoto ? '#FFFFFF' : storyboard.theme.textColor;
    const mutedColor = fullBleedPhoto ? '#E5E7EB' : storyboard.theme.mutedTextColor;
    const total = storyboard.slides.length;
    const swipeLabel = formatSwipePreview(storyboard.swipeCue, slide.index, total);

    const headline = isCover ? mixedCover.headline : slide.headline;
    const kicker = isCover ? mixedCover.eyebrow : slide.kicker;
    const body = clampCarouselBodyCopy(isCover ? mixedCover.subheadline : slide.body, 24);
    const isTopZone = !isCover && !isCta && slide.textZone.startsWith('top');
    const isCentered =
      isCta || (isCover && mixedCover.archetype !== 'editorial-hero') || slide.textZone.endsWith('center');
    const innerThumbSlides = storyboard.slides.filter((s) => s.role === 'content').slice(0, 4);

    const modelBadge = isCover
      ? mixedCover.generatedModelLabel || slide.generatedModelLabel
      : slide.isUserPhoto
        ? 'Your Photo'
        : slide.generatedModelLabel;

    return (
      <div className="flex flex-col gap-1.5">
        <div
          role={onClick ? 'button' : undefined}
          tabIndex={onClick ? 0 : undefined}
          onClick={onClick}
          onKeyDown={(e) => {
            if (onClick && (e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault();
              onClick();
            }
          }}
          style={{
            paddingBottom: `${aspectPercent}%`,
            backgroundColor: storyboard.theme.backgroundColor,
          }}
          className={`relative w-full overflow-hidden rounded-xl border border-white/15 select-none shadow-lg ${
            onClick ? 'cursor-pointer hover:border-white/40 transition-all' : ''
          }`}
        >
          {/* Full-bleed photo or atmospheric surface */}
          {fullBleedPhoto && imageUrl ? (
            <img
              src={imageUrl}
              alt={headline}
              className="absolute inset-0 w-full h-full object-cover"
              draggable={false}
            />
          ) : !isLight ? (
            <div
              className="absolute inset-0 opacity-40"
              style={{
                background: `linear-gradient(${slide.index % 2 === 0 ? 145 : 215}deg, ${storyboard.theme.backgroundColor} 0%, ${storyboard.theme.surfaceColor} 60%, ${storyboard.theme.accentColor} 100%)`,
              }}
            />
          ) : null}

          {/* Inset editorial photo frame for Light Paper / Grain aesthetics */}
          {hasPhoto && isLight && imageUrl && (
            <div
              className={`absolute left-[7.5%] right-[7.5%] overflow-hidden rounded-lg border border-black/10 shadow-sm ${
                isTopZone ? 'top-[44%] h-[44%]' : 'top-[14%] h-[45%]'
              }`}
            >
              <img src={imageUrl} alt={headline} className="w-full h-full object-cover" draggable={false} />
            </div>
          )}

          {/* Natural Feathered Edge Gradient Scrim */}
          {fullBleedPhoto && storyboard.scrimOpacity > 0.02 && (
            <div
              className="absolute inset-x-0 pointer-events-none"
              style={{
                height: '65%',
                top: isTopZone ? 0 : 'auto',
                bottom: isTopZone ? 'auto' : 0,
                opacity: storyboard.scrimOpacity,
                background: isTopZone
                  ? 'linear-gradient(180deg, rgba(5,7,11,0.95) 0%, rgba(5,7,11,0.5) 55%, rgba(5,7,11,0) 100%)'
                  : 'linear-gradient(0deg, rgba(5,7,11,0.95) 0%, rgba(5,7,11,0.5) 55%, rgba(5,7,11,0) 100%)',
              }}
            />
          )}

          {/* Tactile Grain / Paper Overlay */}
          {textureConfig && (
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                backgroundImage: `url("${textureConfig.svgDataUri}")`,
                backgroundRepeat: 'repeat',
                backgroundSize: '220px 220px',
                opacity: storyboard.textureOpacity,
                mixBlendMode: isLight ? 'multiply' : 'overlay',
              }}
            />
          )}

          {/* Optional Hemisphere Mini-Cards Collage on Cover */}
          {isCover && mixedCover.includeMiniCards && (
            <div className="absolute inset-x-[6%] top-[20%] h-[30%] flex items-center justify-center pointer-events-none">
              {(innerThumbSlides.length >= 3 ? innerThumbSlides : [0, 1, 2, 3]).map((item, idx, arr) => {
                const t = arr.length === 1 ? 0 : (idx / (arr.length - 1)) * 2 - 1;
                const deg = Math.round(t * 16);
                const lift = Math.round((1 - t * t) * 14);
                const thumbUrl = typeof item === 'object' ? item.imageUrl : undefined;
                return (
                  <div
                    key={idx}
                    style={{
                      transform: `translateY(${-lift}px) rotate(${deg}deg)`,
                      marginLeft: idx === 0 ? 0 : '-10px',
                      backgroundColor: idx % 2 === 0 ? storyboard.theme.accentColor : storyboard.theme.surfaceColor,
                    }}
                    className="w-[21%] aspect-[3/4] rounded-md border-2 border-white/90 shadow-md overflow-hidden shrink-0"
                  >
                    {thumbUrl && <img src={thumbUrl} alt="" className="w-full h-full object-cover" />}
                  </div>
                );
              })}
            </div>
          )}

          {/* Slide Counter & Locked Brand Logo */}
          <div className="absolute inset-x-[7.5%] top-[5.5%] flex items-center justify-between gap-2 pointer-events-none">
            <span
              className="font-mono font-bold tracking-widest opacity-80"
              style={{
                color: mutedColor,
                fontSize: compact ? '7px' : '10px',
                order: storyboard.logoCorner === 'top-left' ? 2 : 1,
              }}
            >
              {String(slide.index).padStart(2, '0')} / {String(total).padStart(2, '0')}
            </span>

            {(storyboard.logoCorner === 'top-right' || storyboard.logoCorner === 'top-left') && (
              <div style={{ order: storyboard.logoCorner === 'top-left' ? 1 : 2 }}>
                {storyboard.theme.brandLogoUrl ? (
                  <img
                    src={storyboard.theme.brandLogoUrl}
                    alt={storyboard.theme.brandName}
                    className={compact ? 'h-3 object-contain' : 'h-4 object-contain'}
                  />
                ) : (
                  <span
                    className="font-bold uppercase tracking-[0.18em] opacity-90"
                    style={{
                      color: inkColor,
                      fontFamily: storyboard.theme.bodyFont,
                      fontSize: compact ? '6.5px' : '9px',
                    }}
                  >
                    {storyboard.theme.brandName}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Primary Typography Block */}
          <div
            className={`absolute inset-x-[7.5%] flex flex-col gap-1 pointer-events-none ${
              isCta ? 'top-1/2 -translate-y-1/2 items-center text-center' : isTopZone ? 'top-[13%]' : 'bottom-[11%]'
            } ${isCentered ? 'items-center text-center' : 'items-start text-left'}`}
          >
            {isCover && storyboard.coverMix.emphasizeHeroNumber && mixedCover.heroNumber && (
              <div
                className="font-black leading-none"
                style={{
                  color: storyboard.theme.accentColor,
                  fontFamily: storyboard.theme.headingFont,
                  fontSize: compact ? '24px' : '42px',
                }}
              >
                {mixedCover.heroNumber}
              </div>
            )}

            <div
              className="font-bold uppercase tracking-[0.2em]"
              style={{
                color: storyboard.theme.accentColor,
                fontFamily: storyboard.theme.bodyFont,
                fontSize: compact ? '6.5px' : '9px',
              }}
            >
              {kicker}
            </div>

            <div
              className="font-extrabold leading-[1.08]"
              style={{
                color: inkColor,
                fontFamily: storyboard.theme.headingFont,
                fontSize: compact ? (isCover ? '13px' : '11.5px') : isCover ? '22px' : '18px',
              }}
            >
              {headline}
            </div>

            {body && (
              <div
                className="leading-[1.35] line-clamp-3"
                style={{
                  color: mutedColor,
                  fontFamily: storyboard.theme.bodyFont,
                  fontSize: compact ? '7.5px' : '11px',
                }}
              >
                {body}
              </div>
            )}

            {isCta && (
              <div
                className="mt-2 px-3 py-1 rounded-full font-extrabold uppercase tracking-wider"
                style={{
                  backgroundColor: storyboard.theme.accentColor,
                  color: '#0B0B0D',
                  fontSize: compact ? '7px' : '10px',
                }}
              >
                {slide.ctaLabel || 'SAVE & SHARE'}
              </div>
            )}
          </div>

          {/* Bottom Locked Logo (if bottom corner) + Custom Swipe Cue */}
          <div className="absolute inset-x-[7.5%] bottom-[4.5%] flex items-center justify-between gap-2 pointer-events-none">
            <div className="min-w-0">
              {(storyboard.logoCorner === 'bottom-left' || storyboard.logoCorner === 'bottom-center') && (
                <span
                  className="font-bold uppercase tracking-[0.16em] opacity-85 truncate block"
                  style={{
                    color: inkColor,
                    fontSize: compact ? '6px' : '8.5px',
                  }}
                >
                  {storyboard.theme.brandName}
                </span>
              )}
            </div>
            {swipeLabel && (
              <span
                className="font-mono font-bold tracking-widest shrink-0"
                style={{
                  color: storyboard.theme.accentColor,
                  fontSize: compact ? '6.5px' : '9px',
                }}
              >
                {swipeLabel}
              </span>
            )}
          </div>
        </div>

        {/* Non-Slide Model Attribution Tag (outside the artboard, purely informational) */}
        {showModelLabel && (
          <div className="flex items-center justify-between px-1 text-[10px] text-zinc-400">
            <span className="truncate font-medium">{slide.environmentTag}</span>
            <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-zinc-300 shrink-0">
              {modelBadge || 'Typography Draft'}
            </span>
          </div>
        )}
      </div>
    );
  }
);

CarouselSlidePreview.displayName = 'CarouselSlidePreview';
