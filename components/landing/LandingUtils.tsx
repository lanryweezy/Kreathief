import React, { useState, useRef } from 'react';
import { motion, useSpring, useMotionValue, useTransform, type MotionValue } from 'framer-motion';

/**
 * Magnetic Button component for premium feel
 */
export const MagneticButton: React.FC<{
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  strength?: number;
}> = ({ children, className = '', onClick, strength = 40 }) => {
  const ref = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);

  const springX = useSpring(x, { stiffness: 150, damping: 15 });
  const springY = useSpring(y, { stiffness: 150, damping: 15 });

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!ref.current) {
      return;
    }
    const { clientX, clientY } = e;
    const { left, top, width, height } = ref.current.getBoundingClientRect();
    const centerX = left + width / 2;
    const centerY = top + height / 2;

    const distanceX = clientX - centerX;
    const distanceY = clientY - centerY;

    x.set(distanceX * (strength / 100));
    y.set(distanceY * (strength / 100));
  };

  const handleMouseLeave = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <motion.div
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{ x: springX, y: springY }}
      className={`relative ${className}`}
      onClick={onClick}
    >
      {children}
    </motion.div>
  );
};

/**
 * Mouse Spotlight effect for containers
 */
export const MouseSpotlight: React.FC<{
  children: React.ReactNode;
  className?: string;
  color?: string;
  opacity?: number;
  radius?: number;
}> = ({ children, className = '', color = 'rgba(255, 255, 255, 0.07)', opacity = 1, radius = 400 }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [isHovered, setIsHovered] = useState(false);

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!containerRef.current) {
      return;
    }
    const rect = containerRef.current.getBoundingClientRect();
    setMousePos({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });
  };

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={`relative overflow-hidden [&>*:not([data-spotlight-bg])]:relative [&>*:not([data-spotlight-bg])]:z-10 ${className}`}
    >
      <div
        data-spotlight-bg="true"
        className="pointer-events-none absolute inset-0 z-0 transition-opacity duration-500"
        style={{
          opacity: isHovered ? opacity : 0,
          background: `radial-gradient(${radius}px circle at ${mousePos.x}px ${mousePos.y}px, ${color}, transparent 80%)`,
        }}
      />
      {children}
    </div>
  );
};

/**
 * Super Label for section headers
 */
export const SuperLabel: React.FC<{ text: string; className?: string }> = ({ text, className = '' }) => (
  <div className={`flex items-center gap-2 mb-6 ${className}`}>
    <span className="w-1.5 h-1.5 rounded-full bg-neutral-400 shadow-[0_0_8px_rgba(163,163,163,0.8)]" />
    <span className="text-[10px] font-black uppercase tracking-[0.3em] text-neutral-400/80">{text}</span>
  </div>
);

/**
 * Laser Separator component
 */
export const LaserSeparator: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`relative h-px w-full bg-white/5 overflow-hidden ${className}`}>
    <motion.div
      animate={{
        x: ['-100%', '200%'],
      }}
      transition={{
        duration: 3,
        repeat: Infinity,
        ease: 'linear',
      }}
      className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-neutral-500/20 to-transparent"
    />
  </div>
);

interface ScrollBoldCharProps {
  char: string;
  progress: MotionValue<number>;
  range: [number, number];
}

const ScrollBoldChar: React.FC<ScrollBoldCharProps> = ({ char, progress, range }) => {
  const fontWeight = useTransform(progress, range, [300, 900]);
  const color = useTransform(progress, range, ['#52525b', '#ffffff']);

  return (
    <motion.span style={{ fontWeight, color }} className="inline-block">
      {char}
    </motion.span>
  );
};

export interface ScrollBoldLineProps {
  text: string;
  progress: MotionValue<number>;
  start: number;
  end: number;
  trailing?: React.ReactNode;
}

export const ScrollBoldLine: React.FC<ScrollBoldLineProps> = ({ text, progress, start, end, trailing }) => {
  const words = text.split(' ');
  const totalChars = text.length;
  let runningIndex = 0;

  return (
    <span className="block">
      {words.map((word, wordIdx) => {
        const wordStartIndex = runningIndex;
        runningIndex += word.length + 1;
        const isLastWord = wordIdx === words.length - 1;
        const wordSpan = (
          <span className="inline-block whitespace-nowrap">
            {word.split('').map((char, charIdx) => {
              const idx = wordStartIndex + charIdx;
              const charStart = start + (idx / Math.max(1, totalChars)) * (end - start);
              const charEnd = Math.min(end, charStart + (end - start) * 0.25);
              return (
                <ScrollBoldChar
                  key={`${wordIdx}-${charIdx}`}
                  char={char}
                  progress={progress}
                  range={[charStart, charEnd]}
                />
              );
            })}
          </span>
        );

        return (
          <React.Fragment key={`${word}-${wordIdx}`}>
            {isLastWord && trailing ? (
              <span className="inline-flex items-baseline whitespace-nowrap">
                {wordSpan}
                {trailing}
              </span>
            ) : (
              wordSpan
            )}
            {!isLastWord ? ' ' : null}
          </React.Fragment>
        );
      })}
    </span>
  );
};
