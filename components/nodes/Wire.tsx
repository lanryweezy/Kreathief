import { memo, useState, useCallback } from 'react';

interface WireProps {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  color?: string;
  isActive: boolean;
  isSelected?: boolean;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  onClick: () => void;
  onDoubleClick?: () => void;
}

export function Wire({
  fromX,
  fromY,
  toX,
  toY,
  color = '#71717a',
  isActive,
  isSelected = false,
  onMouseEnter,
  onMouseLeave,
  onClick,
  onDoubleClick,
}: WireProps) {
  const [isHovered, setIsHovered] = useState(false);

  // Smooth studio bezier tension (handles short and loopback wires gracefully)
  const rawDx = toX - fromX;
  const curveOffset = Math.max(52, Math.abs(rawDx) * 0.52);
  const path = `M ${fromX},${fromY} C ${fromX + curveOffset},${fromY} ${toX - curveOffset},${toY} ${toX},${toY}`;
  const midX = (fromX + toX) / 2;
  const midY = (fromY + toY) / 2;
  const pathId = `wire-${Math.round(fromX)}-${Math.round(fromY)}-${Math.round(toX)}-${Math.round(toY)}`;

  const handleMouseEnter = useCallback(() => {
    setIsHovered(true);
    onMouseEnter();
  }, [onMouseEnter]);

  const handleMouseLeave = useCallback(() => {
    setIsHovered(false);
    onMouseLeave();
  }, [onMouseLeave]);

  const strokeColor = isHovered ? '#f87171' : isSelected ? '#ffffff' : isActive ? '#e4e4e7' : color;
  const baseOpacity = isHovered || isSelected ? 1 : isActive ? 0.95 : 0.55;

  return (
    <g>
      {/* Wide invisible hit target for easy hover/selection */}
      <path
        id={pathId}
        d={path}
        fill="none"
        stroke="transparent"
        strokeWidth={16}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onClick={(e) => {
          e.stopPropagation();
          onClick();
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          onDoubleClick?.();
        }}
        style={{ cursor: 'pointer', pointerEvents: 'stroke' }}
      />
      {/* Subtle outer halo on active, selected, or hovered wires */}
      {(isActive || isSelected || isHovered) && (
        <path
          d={path}
          fill="none"
          stroke={strokeColor}
          strokeWidth={isSelected || isHovered ? 7 : 5}
          strokeLinecap="round"
          style={{ pointerEvents: 'none', opacity: isHovered ? 0.22 : 0.16 }}
        />
      )}
      {/* Primary crisp bezier stroke */}
      <path
        d={path}
        fill="none"
        stroke={strokeColor}
        strokeWidth={isSelected || isHovered ? 2.5 : 2}
        strokeLinecap="round"
        className="transition-all duration-150"
        style={{ pointerEvents: 'none', opacity: baseOpacity }}
      />
      {/* Flowing dashed highlight during execution */}
      {isActive && (
        <path
          d={path}
          fill="none"
          stroke="#ffffff"
          strokeWidth={1.5}
          strokeDasharray="4 14"
          className="animate-[dash_1s_linear_infinite]"
          style={{ pointerEvents: 'none', opacity: 0.45 }}
        />
      )}
      {isActive && (
        <circle r="3" fill={color} style={{ filter: `drop-shadow(0 0 4px ${color})` }}>
          <animateMotion dur="1.6s" repeatCount="indefinite">
            <mpath href={`#${pathId}`} />
          </animateMotion>
        </circle>
      )}
      {/* Midpoint quick-disconnect control */}
      {(isHovered || isSelected) && (
        <g
          transform={`translate(${midX}, ${midY})`}
          onClick={(e) => {
            e.stopPropagation();
            onDoubleClick?.();
          }}
          style={{ cursor: 'pointer', pointerEvents: 'all' }}
        >
          <circle r={10} fill="#111113" stroke={isHovered ? '#f87171' : '#ffffff'} strokeWidth={1.5} />
          <line x1={-3} y1={-3} x2={3} y2={3} stroke="#ffffff" strokeWidth={1.5} strokeLinecap="round" />
          <line x1={3} y1={-3} x2={-3} y2={3} stroke="#ffffff" strokeWidth={1.5} strokeLinecap="round" />
        </g>
      )}
    </g>
  );
}

export default memo(Wire);
