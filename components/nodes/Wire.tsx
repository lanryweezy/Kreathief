import { memo, useState, useCallback } from 'react';

interface WireProps {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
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
  isActive,
  isSelected = false,
  onMouseEnter,
  onMouseLeave,
  onClick,
  onDoubleClick,
}: WireProps) {
  const [isHovered, setIsHovered] = useState(false);

  const dx = Math.abs(toX - fromX) * 0.5;
  const path = `M ${fromX},${fromY} C ${fromX + dx},${fromY} ${toX - dx},${toY} ${toX},${toY}`;
  const midX = (fromX + toX) / 2;
  const midY = (fromY + toY) / 2;
  const pathId = `${fromX}-${fromY}-${toX}-${toY}`.replace(/\./g, '-');

  const handleMouseEnter = useCallback(() => {
    setIsHovered(true);
    onMouseEnter();
  }, [onMouseEnter]);

  const handleMouseLeave = useCallback(() => {
    setIsHovered(false);
    onMouseLeave();
  }, [onMouseLeave]);

  const strokeColor = isHovered ? '#ef4444' : isSelected ? '#f59e0b' : isActive ? '#7D2AE8' : 'rgba(255,255,255,0.28)';

  return (
    <g>
      <path
        id={`path-${pathId}`}
        d={path}
        fill="none"
        stroke="transparent"
        strokeWidth={14}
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
      <path
        d={path}
        fill="none"
        stroke={strokeColor}
        strokeWidth={isSelected || isHovered ? 3 : 2}
        className="transition-all duration-200"
        style={{ pointerEvents: 'none' }}
      />
      {isActive && (
        <path
          d={path}
          fill="none"
          stroke="#7D2AE8"
          strokeWidth={2}
          strokeDasharray="4,12"
          className="animate-[dash_1s_linear_infinite]"
          style={{ pointerEvents: 'none', opacity: 0.5 }}
        />
      )}
      {/* Animated Flowing Neon Particle */}
      {isActive && (
        <circle r="3.5" fill="#00C4CC" style={{ filter: 'drop-shadow(0 0 3px #00C4CC)' }}>
          <animateMotion dur="1.8s" repeatCount="indefinite">
            <mpath href={`#path-${pathId}`} />
          </animateMotion>
        </circle>
      )}
      {(isHovered || isSelected) && (
        <g
          transform={`translate(${midX}, ${midY})`}
          onClick={(e) => {
            e.stopPropagation();
            onDoubleClick?.();
          }}
          style={{ cursor: 'pointer', pointerEvents: 'all' }}
        >
          <circle r={9} fill="#18181b" stroke={isHovered ? '#ef4444' : '#f59e0b'} strokeWidth={1.5} />
          <line x1={-3} y1={-3} x2={3} y2={3} stroke="#ffffff" strokeWidth={1.5} strokeLinecap="round" />
          <line x1={3} y1={-3} x2={-3} y2={3} stroke="#ffffff" strokeWidth={1.5} strokeLinecap="round" />
        </g>
      )}
    </g>
  );
}

export default memo(Wire);
