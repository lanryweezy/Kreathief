import React from 'react';

interface SelectionMarqueeProps {
  box: {
    start: { x: number; y: number };
    end: { x: number; y: number };
    isShift?: boolean;
  };
  zoom?: number;
  selectedCount?: number;
}

export const SelectionMarquee: React.FC<SelectionMarqueeProps> = React.memo(({ box, zoom = 1, selectedCount = 0 }) => {
  const x = Math.min(box.start.x, box.end.x);
  const y = Math.min(box.start.y, box.end.y);
  const width = Math.abs(box.start.x - box.end.x);
  const height = Math.abs(box.start.y - box.end.y);
  const safeZoom = Math.max(zoom, 0.1);

  if (width * safeZoom < 3 && height * safeZoom < 3) {
    return null;
  }

  const badgeScale = 1 / Math.max(zoom, 0.25);

  return (
    <div
      data-testid="selection-marquee"
      className="absolute border-dashed border-brand-600 bg-brand-600/10 pointer-events-none z-[100]"
      style={{
        left: x,
        top: y,
        width,
        height,
        borderWidth: `${Math.max(1, 1.5 / safeZoom)}px`,
        borderStyle: 'dashed',
        boxShadow: '0 0 10px rgba(125, 42, 232, 0.2)',
      }}
    >
      {selectedCount > 0 && (
        <div
          data-testid="selection-marquee-count"
          className="absolute bottom-0 right-0 bg-brand-600 text-white text-[10px] font-mono font-bold px-1.5 py-0.5 rounded shadow-md whitespace-nowrap"
          style={{
            transform: `translate(4px, calc(100% + 4px)) scale(${badgeScale})`,
            transformOrigin: 'top left',
          }}
        >
          {box.isShift ? `+/- ${selectedCount}` : `${selectedCount} selected`}
        </div>
      )}
    </div>
  );
});
SelectionMarquee.displayName = 'SelectionMarquee';
