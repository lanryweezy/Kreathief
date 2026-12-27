import React, { useState } from 'react';
import { SnapLine } from '../../utils/snappingOracle';
import { DistanceGuide } from '../../utils/distanceGuides';
import { GuideLine } from '../../types';

interface CanvasGuidesProps {
  snapLines: SnapLine[];
  distanceGuides?: DistanceGuide[];
  artboardOffset?: { x: number; y: number };
  zoom?: number;
  guides?: GuideLine[];
  artboardWidth?: number;
  artboardHeight?: number;
  onUpdateGuide?: (id: string, position: number) => void;
  onRemoveGuide?: (id: string) => void;
}

export const CanvasGuides: React.FC<CanvasGuidesProps> = React.memo(
  ({
    snapLines,
    distanceGuides = [],
    artboardOffset = { x: 0, y: 0 },
    zoom = 1,
    guides = [],
    artboardWidth = 2000,
    artboardHeight = 2000,
    onUpdateGuide,
    onRemoveGuide,
  }) => {
    const [hoveredGuideId, setHoveredGuideId] = useState<string | null>(null);
    const [activeDraggingGuideId, setActiveDraggingGuideId] = useState<string | null>(null);
    const badgeScale = 1 / Math.max(zoom, 0.2);

    const handleGuidePointerDown = (e: React.PointerEvent, guide: GuideLine) => {
      e.stopPropagation();
      e.preventDefault();
      setActiveDraggingGuideId(guide.id);

      const isHorizontal = guide.type === 'horizontal';
      const startClient = isHorizontal ? e.clientY : e.clientX;
      const startPos = guide.position;

      const handlePointerMove = (ev: PointerEvent) => {
        const currentClient = isHorizontal ? ev.clientY : ev.clientX;
        const delta = currentClient - startClient;
        onUpdateGuide?.(guide.id, startPos + delta);
      };

      const handlePointerUp = () => {
        window.removeEventListener('pointermove', handlePointerMove);
        window.removeEventListener('pointerup', handlePointerUp);
        setActiveDraggingGuideId(null);
      };

      window.addEventListener('pointermove', handlePointerMove);
      window.addEventListener('pointerup', handlePointerUp);
    };

    return (
      <div
        className="absolute pointer-events-none"
        style={{
          left: artboardOffset.x,
          top: artboardOffset.y,
          width: artboardWidth,
          height: artboardHeight,
          zIndex: 9990,
        }}
      >
        {/* Persistent User Guides (Precision Cobalt Signal) */}
        {guides.map((guide) => {
          const isHorizontal = guide.type === 'horizontal';
          const isHovered = hoveredGuideId === guide.id || activeDraggingGuideId === guide.id;

          return (
            <div
              key={guide.id}
              onPointerEnter={() => setHoveredGuideId(guide.id)}
              onPointerLeave={() => setHoveredGuideId(null)}
              onPointerDown={(e) => handleGuidePointerDown(e, guide)}
              onDoubleClick={(e) => {
                e.stopPropagation();
                onRemoveGuide?.(guide.id);
              }}
              className={`group absolute pointer-events-auto transition-colors ${
                isHorizontal ? 'cursor-row-resize' : 'cursor-col-resize'
              }`}
              style={{
                ...(isHorizontal
                  ? {
                      left: -2000,
                      top: guide.position - 4,
                      width: artboardWidth + 4000,
                      height: 9,
                    }
                  : {
                      top: -2000,
                      left: guide.position - 4,
                      height: artboardHeight + 4000,
                      width: 9,
                    }),
                zIndex: 90,
              }}
              title={`${isHorizontal ? 'Horizontal' : 'Vertical'} Guide: ${guide.position}px (Drag to move, Double-click to delete)`}
            >
              <div
                className={`absolute transition-all ${
                  isHovered
                    ? 'bg-[#3b82f6] shadow-[0_0_8px_rgba(37,99,235,0.8)]'
                    : 'bg-[#2563eb]/85 shadow-[0_0_4px_rgba(37,99,235,0.4)]'
                }`}
                style={{
                  ...(isHorizontal
                    ? {
                        top: 4,
                        left: 0,
                        right: 0,
                        height: isHovered ? '2px' : '1px',
                      }
                    : {
                        left: 4,
                        top: 0,
                        bottom: 0,
                        width: isHovered ? '2px' : '1px',
                      }),
                }}
              />

              {isHovered && (
                <div
                  className="absolute bg-[#2563eb] text-white text-[9px] font-mono font-black px-1.5 py-0.5 rounded shadow-lg pointer-events-none select-none whitespace-nowrap z-50"
                  style={{
                    ...(isHorizontal
                      ? {
                          left: 2020,
                          top: 6,
                        }
                      : {
                          top: 2020,
                          left: 6,
                        }),
                  }}
                >
                  {guide.position}px
                </div>
              )}
            </div>
          );
        })}

        {/* Dynamic Smart Alignment Guides (Precision Cobalt) */}
        {snapLines &&
          snapLines.map((line, i) => {
            const isVertical = line.type === 'vertical';

            return (
              <React.Fragment key={i}>
                <div
                  className="absolute pointer-events-none transition-opacity duration-75"
                  style={{
                    left: isVertical ? `${line.value}px` : `${line.origin}px`,
                    top: isVertical ? `${line.origin}px` : `${line.value}px`,
                    width: isVertical ? '1.5px' : `${line.extent}px`,
                    height: isVertical ? `${line.extent}px` : '1.5px',
                    backgroundColor: '#2563eb',
                    boxShadow: '0 0 6px rgba(37, 99, 235, 0.85), 0 0 12px rgba(59, 130, 246, 0.45)',
                    zIndex: 9999,
                  }}
                />
                <div
                  className="absolute pointer-events-none"
                  style={{
                    left: isVertical ? `${line.value - 2}px` : `${line.origin}px`,
                    top: isVertical ? `${line.origin}px` : `${line.value - 2}px`,
                    width: isVertical ? '5px' : '1px',
                    height: isVertical ? '1px' : '5px',
                    backgroundColor: '#2563eb',
                    zIndex: 9999,
                  }}
                />
                <div
                  className="absolute pointer-events-none"
                  style={{
                    left: isVertical ? `${line.value - 2}px` : `${line.origin + line.extent}px`,
                    top: isVertical ? `${line.origin + line.extent}px` : `${line.value - 2}px`,
                    width: isVertical ? '5px' : '1px',
                    height: isVertical ? '1px' : '5px',
                    backgroundColor: '#2563eb',
                    zIndex: 9999,
                  }}
                />
              </React.Fragment>
            );
          })}

        {/* Interactive Pixel-Distance Spacing Guides (Figma Vermilion-Red Signal) */}
        {distanceGuides.map((dg) => {
          const isHorizontal = dg.orientation === 'horizontal';
          const len = isHorizontal ? Math.max(0, dg.x2 - dg.x1) : Math.max(0, dg.y2 - dg.y1);
          const midX = (dg.x1 + dg.x2) / 2;
          const midY = (dg.y1 + dg.y2) / 2;

          return (
            <React.Fragment key={dg.id}>
              <div
                className="absolute pointer-events-none"
                style={{
                  left: dg.x1,
                  top: dg.y1,
                  width: isHorizontal ? len : 1.5,
                  height: isHorizontal ? 1.5 : len,
                  backgroundColor: '#f43f5e',
                  boxShadow: '0 0 6px rgba(244, 63, 94, 0.75)',
                  zIndex: 9999,
                }}
              />
              {/* End ticks */}
              <div
                className="absolute pointer-events-none"
                style={{
                  left: isHorizontal ? dg.x1 : dg.x1 - 3,
                  top: isHorizontal ? dg.y1 - 3 : dg.y1,
                  width: isHorizontal ? 1.5 : 7,
                  height: isHorizontal ? 7 : 1.5,
                  backgroundColor: '#f43f5e',
                  zIndex: 9999,
                }}
              />
              <div
                className="absolute pointer-events-none"
                style={{
                  left: isHorizontal ? dg.x2 : dg.x2 - 3,
                  top: isHorizontal ? dg.y2 - 3 : dg.y2,
                  width: isHorizontal ? 1.5 : 7,
                  height: isHorizontal ? 7 : 1.5,
                  backgroundColor: '#f43f5e',
                  zIndex: 9999,
                }}
              />
              {/* Distance badge */}
              <div
                data-testid="distance-guide-badge"
                className="absolute pointer-events-none bg-[#e11d48] text-white text-[10px] font-mono font-bold px-1.5 py-0.5 rounded shadow-lg whitespace-nowrap"
                style={{
                  left: isHorizontal ? midX : midX + 8 * badgeScale,
                  top: isHorizontal ? midY - 10 * badgeScale : midY,
                  transform: `translate(-50%, -50%) scale(${badgeScale})`,
                  zIndex: 10000,
                }}
              >
                {dg.distance}px
              </div>
            </React.Fragment>
          );
        })}
      </div>
    );
  }
);

CanvasGuides.displayName = 'CanvasGuides';
export default CanvasGuides;
