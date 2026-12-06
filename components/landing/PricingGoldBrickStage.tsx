import React, { useEffect, useRef, useState } from 'react';

export interface GoldBurstSignal {
  seq: number;
  xRatio: number;
  count?: number;
}

interface PricingGoldBrickStageProps {
  burst?: GoldBurstSignal | null;
}

interface FallingBar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  angle: number;
  vAngle: number;
  depth: number;
  bounces: number;
  settled: boolean;
  fadeAlpha: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
}

const BRICK_TONES = ['#1b1210', '#251714', '#17100f', '#2c1b16', '#201412'];

function deterministicNoise(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/** Builds a tileable dark New York loft exposed-brick texture using an offscreen canvas. */
function buildNycBrickPatternUrl(): string | null {
  if (typeof document === 'undefined') {
    return null;
  }
  const tileW = 240;
  const tileH = 128;
  const canvas = document.createElement('canvas');
  canvas.width = tileW;
  canvas.height = tileH;

  let ctx: CanvasRenderingContext2D | null = null;
  try {
    ctx = canvas.getContext('2d');
  } catch {
    return null;
  }
  if (!ctx) {
    return null;
  }

  // Deep recessed mortar bed
  ctx.fillStyle = '#090809';
  ctx.fillRect(0, 0, tileW, tileH);

  const courses = 4;
  const cols = 3;
  const mortar = 3;
  const rowH = tileH / courses;
  const colW = tileW / cols;

  for (let row = 0; row < courses; row++) {
    const xShift = row % 2 === 1 ? colW * 0.5 : 0;
    for (let col = -1; col <= cols; col++) {
      const bx = col * colW + xShift + mortar * 0.5;
      const by = row * rowH + mortar * 0.5;
      const bw = colW - mortar;
      const bh = rowH - mortar;

      const wrappedCol = ((col % cols) + cols) % cols;
      const seed = row * 17 + wrappedCol * 31;
      const toneIdx = Math.floor(deterministicNoise(seed) * BRICK_TONES.length);
      const baseColor = BRICK_TONES[toneIdx] || BRICK_TONES[0];

      // Brick face
      ctx.fillStyle = baseColor;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 2);
      ctx.fill();

      // Top highlight catch from overhead studio spotlight
      ctx.fillStyle = 'rgba(255, 224, 180, 0.06)';
      ctx.fillRect(bx + 1, by, Math.max(0, bw - 2), 1.5);

      // Subtle bottom edge shadow in mortar joint
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.fillRect(bx + 1, by + bh - 2, Math.max(0, bw - 2), 2);

      // Deterministic weathered brick speckles
      for (let s = 0; s < 14; s++) {
        const rx = deterministicNoise(seed + s * 3.1) * (bw - 4) + bx + 2;
        const ry = deterministicNoise(seed + s * 7.7) * (bh - 4) + by + 2;
        const isDark = deterministicNoise(seed + s * 11.3) > 0.35;
        ctx.fillStyle = isDark ? 'rgba(0, 0, 0, 0.28)' : 'rgba(255, 210, 170, 0.04)';
        ctx.fillRect(rx, ry, 2, 1.5);
      }
    }
  }

  try {
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

/** Draws a single beveled 24K gold ingot with dynamic specular shine. */
function drawGoldBar(ctx: CanvasRenderingContext2D, bar: FallingBar) {
  const { x, y, w, h, angle, depth, fadeAlpha } = bar;
  const bevel = Math.max(2, Math.round(3.5 * depth));
  const isForeground = depth >= 0.82;
  const baseOpacity = (isForeground ? 0.92 : 0.44) * fadeAlpha;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = baseOpacity;

  // Soft cast shadow onto brick wall behind ingot
  ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
  ctx.beginPath();
  ctx.roundRect(-w * 0.5 + 3, -h * 0.5 + 4, w, h + bevel, 3);
  ctx.fill();

  // Extruded dark-bronze 3D bottom/side skirt
  const skirtGrad = ctx.createLinearGradient(0, -h * 0.5, 0, h * 0.5 + bevel);
  skirtGrad.addColorStop(0, '#8f610d');
  skirtGrad.addColorStop(1, '#5a3b06');
  ctx.fillStyle = skirtGrad;
  ctx.beginPath();
  ctx.roundRect(-w * 0.5, -h * 0.5 + bevel * 0.5, w, h + bevel * 0.65, 3);
  ctx.fill();

  // Angle-reactive 5-stop 24K gold top face
  const shimmerShift = 0.5 + Math.sin(angle * 2 + x * 0.01) * 0.25;
  const clampedShift = Math.max(0.2, Math.min(0.8, shimmerShift));
  const faceGrad = ctx.createLinearGradient(-w * 0.5, -h * 0.5, w * 0.5, h * 0.5);
  faceGrad.addColorStop(0, '#9c6608');
  faceGrad.addColorStop(Math.max(0.05, clampedShift - 0.18), '#d99617');
  faceGrad.addColorStop(clampedShift, '#fff6c2');
  faceGrad.addColorStop(Math.min(0.95, clampedShift + 0.18), '#f7c948');
  faceGrad.addColorStop(1, '#9c6608');

  ctx.fillStyle = faceGrad;
  ctx.beginPath();
  ctx.roundRect(-w * 0.5, -h * 0.5, w, h, 2.5);
  ctx.fill();

  // Crisp top specular rim highlight
  ctx.strokeStyle = 'rgba(255, 251, 225, 0.8)';
  ctx.lineWidth = isForeground ? 1 : 0.7;
  ctx.beginPath();
  ctx.roundRect(-w * 0.5 + 0.5, -h * 0.5 + 0.5, w - 1, h - 1, 2.5);
  ctx.stroke();

  // Stamped inner bullion inset on foreground bars
  if (isForeground) {
    ctx.strokeStyle = 'rgba(120, 74, 8, 0.45)';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.roundRect(-w * 0.5 + 4, -h * 0.5 + 3, Math.max(4, w - 8), Math.max(3, h - 6), 1.5);
    ctx.stroke();

    // Fine gleam dot along top edge
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fillRect(-w * 0.2, -h * 0.5 + 1.2, w * 0.18, 1);
  }

  ctx.restore();
}

export const PricingGoldBrickStage: React.FC<PricingGoldBrickStageProps> = ({ burst }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [brickTileUrl, setBrickTileUrl] = useState<string | null>(null);
  const spawnBurstRef = useRef<((xRatio: number, count: number) => void) | null>(null);
  const lastBurstSeqRef = useRef<number>(0);

  // Build tileable NYC brick wall offscreen once on mount
  useEffect(() => {
    const url = buildNycBrickPatternUrl();
    if (url) {
      setBrickTileUrl(url);
    }
  }, []);

  // Trigger burst whenever Pricing card or billing toggle increments burst.seq
  useEffect(() => {
    if (!burst || burst.seq === lastBurstSeqRef.current) {
      return;
    }
    lastBurstSeqRef.current = burst.seq;
    spawnBurstRef.current?.(burst.xRatio, burst.count ?? 14);
  }, [burst]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) {
      return;
    }

    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext('2d');
    } catch {
      ctx = null;
    }
    if (!ctx) {
      return;
    }

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = container.clientWidth || 1200;
    let height = container.clientHeight || 860;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const COL_WIDTH = 22;
    const MAX_PILE_HEIGHT = 92;
    const MAX_SETTLED = 86;
    const MAX_ACTIVE_FALLING = 46;

    let colHeights: number[] = [];
    const fallingBars: FallingBar[] = [];
    const settledBars: FallingBar[] = [];
    const sparks: Spark[] = [];

    const resetFloorColumns = () => {
      const colCount = Math.max(8, Math.ceil(width / COL_WIDTH));
      colHeights = new Array(colCount).fill(0);
    };

    const resizeCanvas = () => {
      const nextW = container.clientWidth || 1200;
      const nextH = container.clientHeight || 860;
      width = nextW;
      height = nextH;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      resetFloorColumns();
      // Keep any settled bars anchored properly inside updated height
      for (const sBar of settledBars) {
        sBar.y = Math.min(height - 10, sBar.y);
      }
    };

    const createGoldBar = (startX?: number, startY?: number, forceForeground = false): FallingBar => {
      const isForeground = forceForeground || Math.random() > 0.38;
      const depth = isForeground ? 0.85 + Math.random() * 0.3 : 0.6 + Math.random() * 0.18;
      const w = (28 + Math.random() * 14) * depth;
      const h = (12 + Math.random() * 5) * depth;
      return {
        x: startX !== undefined ? startX : Math.random() * width,
        y: startY !== undefined ? startY : -30 - Math.random() * 120,
        vx: (Math.random() - 0.5) * 42,
        vy: 120 + Math.random() * 110,
        w,
        h,
        angle: (Math.random() - 0.5) * 0.9,
        vAngle: (Math.random() - 0.5) * 2.4,
        depth,
        bounces: 0,
        settled: false,
        fadeAlpha: 1,
      };
    };

    // Seed initial rain and a base shimmer floor pile on load
    resizeCanvas();
    for (let i = 0; i < 20; i++) {
      fallingBars.push(createGoldBar(Math.random() * width, Math.random() * (height * 0.72)));
    }
    for (let i = 0; i < 26; i++) {
      const sx = (0.04 + Math.random() * 0.92) * width;
      const col = Math.max(0, Math.min(colHeights.length - 1, Math.floor(sx / COL_WIDTH)));
      const bar = createGoldBar(sx, 0, i % 3 === 0);
      const pileH = Math.min(MAX_PILE_HEIGHT, colHeights[col] || 0);
      bar.y = height - 10 - pileH;
      bar.angle = (Math.random() - 0.5) * 0.18;
      bar.settled = true;
      colHeights[col] = Math.min(MAX_PILE_HEIGHT, pileH + bar.h * 0.45);
      settledBars.push(bar);
    }

    spawnBurstRef.current = (xRatio: number, count: number) => {
      if (prefersReducedMotion) {
        return;
      }
      const centerX = Math.max(40, Math.min(width - 40, xRatio * width));
      for (let i = 0; i < count; i++) {
        if (fallingBars.length >= MAX_ACTIVE_FALLING + 18) {
          fallingBars.shift();
        }
        const b = createGoldBar(centerX + (Math.random() - 0.5) * 220, -20 + Math.random() * 110, true);
        b.vx = (Math.random() - 0.5) * 140;
        b.vy = 180 + Math.random() * 160;
        fallingBars.push(b);
      }
    };

    const emitSparks = (x: number, y: number, count: number) => {
      for (let i = 0; i < count; i++) {
        sparks.push({
          x,
          y,
          vx: (Math.random() - 0.5) * 110,
          vy: -40 - Math.random() * 90,
          life: 0,
          maxLife: 0.28 + Math.random() * 0.22,
          size: 1.5 + Math.random() * 1.6,
        });
      }
    };

    const drawFrame = () => {
      ctx!.clearRect(0, 0, width, height);

      // Draw settled floor pile first (background depth then foreground)
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < settledBars.length; i++) {
          const bar = settledBars[i]!;
          const isFg = bar.depth >= 0.82;
          if ((pass === 0 && !isFg) || (pass === 1 && isFg)) {
            drawGoldBar(ctx!, bar);
          }
        }
      }

      // Draw active falling bars
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < fallingBars.length; i++) {
          const bar = fallingBars[i]!;
          const isFg = bar.depth >= 0.82;
          if ((pass === 0 && !isFg) || (pass === 1 && isFg)) {
            drawGoldBar(ctx!, bar);
          }
        }
      }

      // Draw impact micro-sparks
      for (let i = 0; i < sparks.length; i++) {
        const sp = sparks[i]!;
        const alpha = Math.max(0, 1 - sp.life / sp.maxLife);
        ctx!.save();
        ctx!.globalAlpha = alpha;
        ctx!.fillStyle = '#fde68a';
        ctx!.beginPath();
        ctx!.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
        ctx!.fill();
        ctx!.restore();
      }
    };

    if (prefersReducedMotion) {
      drawFrame();
      return;
    }

    let rafId = 0;
    let isVisible = true;
    let lastTime = performance.now();
    let spawnAccumulator = 0;

    const step = (now: number) => {
      rafId = 0;
      if (!isVisible || document.hidden) {
        return;
      }

      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(rawDt, 0.04);

      spawnAccumulator += dt;
      if (spawnAccumulator >= 0.16 && fallingBars.length < MAX_ACTIVE_FALLING) {
        spawnAccumulator = 0;
        fallingBars.push(createGoldBar());
      }

      for (let i = fallingBars.length - 1; i >= 0; i--) {
        const bar = fallingBars[i]!;
        bar.vy += 620 * dt;
        bar.x += bar.vx * dt;
        bar.y += bar.vy * dt;
        bar.angle += bar.vAngle * dt;

        // Horizontal wrap safeguard
        if (bar.x < -bar.w) {
          bar.x = width + bar.w * 0.5;
        }
        if (bar.x > width + bar.w) {
          bar.x = -bar.w * 0.5;
        }

        const colIdx = Math.max(0, Math.min(colHeights.length - 1, Math.floor(bar.x / COL_WIDTH)));
        const pileH = Math.min(MAX_PILE_HEIGHT, colHeights[colIdx] || 0);
        const groundY = height - 8 - pileH;

        if (bar.y + bar.h * 0.48 >= groundY) {
          bar.y = groundY - bar.h * 0.48;
          if (bar.bounces < 2 && bar.vy > 115) {
            if (bar.depth >= 0.82) {
              emitSparks(bar.x, groundY, 2);
            }
            bar.vy = -bar.vy * 0.28;
            bar.vx *= 0.55;
            bar.vAngle *= 0.35;
            bar.angle *= 0.45;
            bar.bounces += 1;
          } else {
            // Settle onto the floor pile
            bar.settled = true;
            bar.vx = 0;
            bar.vy = 0;
            bar.vAngle = 0;
            bar.angle = Math.max(-0.22, Math.min(0.22, bar.angle * 0.3));
            fallingBars.splice(i, 1);

            colHeights[colIdx] = Math.min(MAX_PILE_HEIGHT, pileH + bar.h * 0.42);
            if (colIdx > 0) {
              colHeights[colIdx - 1] = Math.min(MAX_PILE_HEIGHT, (colHeights[colIdx - 1] || 0) + bar.h * 0.14);
            }
            if (colIdx < colHeights.length - 1) {
              colHeights[colIdx + 1] = Math.min(MAX_PILE_HEIGHT, (colHeights[colIdx + 1] || 0) + bar.h * 0.14);
            }

            settledBars.push(bar);
            if (settledBars.length > MAX_SETTLED) {
              const evicted = settledBars.shift();
              if (evicted) {
                const evCol = Math.max(0, Math.min(colHeights.length - 1, Math.floor(evicted.x / COL_WIDTH)));
                colHeights[evCol] = Math.max(0, (colHeights[evCol] || 0) - evicted.h * 0.35);
              }
            }
          }
        }
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i]!;
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        sp.vy += 420 * dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
      }

      drawFrame();
      rafId = requestAnimationFrame(step);
    };

    const startLoop = () => {
      if (!rafId && isVisible && !document.hidden) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(step);
      }
    };

    const stopLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    let io: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(
        (entries) => {
          isVisible = entries.some((entry) => entry.isIntersecting);
          if (isVisible) {
            startLoop();
          } else {
            stopLoop();
          }
        },
        { threshold: 0.02 }
      );
      io.observe(container);
    }

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => resizeCanvas());
      ro.observe(container);
    }

    const handleVisibility = () => {
      if (document.hidden) {
        stopLoop();
      } else {
        startLoop();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    startLoop();

    return () => {
      stopLoop();
      io?.disconnect();
      ro?.disconnect();
      document.removeEventListener('visibilitychange', handleVisibility);
      spawnBurstRef.current = null;
    };
  }, []);

  return (
    <div
      ref={containerRef}
      data-testid="pricing-gold-brick-stage"
      aria-hidden="true"
      className="absolute inset-0 pointer-events-none overflow-hidden select-none"
    >
      {/* New York Loft Exposed Brick Wall Layer */}
      <div
        className="absolute inset-0 opacity-95"
        style={
          brickTileUrl
            ? {
                backgroundImage: `url(${brickTileUrl})`,
                backgroundRepeat: 'repeat',
                backgroundSize: '240px 128px',
              }
            : {
                backgroundColor: '#120d0c',
              }
        }
      />

      {/* Overhead Chiaroscuro Gallery Spotlight on Brick Wall */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 82% 58% at 50% 18%, rgba(255, 200, 96, 0.12) 0%, rgba(10, 9, 12, 0.62) 68%, #08080d 100%)',
        }}
      />

      {/* Smooth top blend from previous section */}
      <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-surface-dark-0 to-transparent" />

      {/* Warm floor reflection pool where gold ingots stack */}
      <div className="absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-amber-500/15 via-[#0b0907]/45 to-transparent" />

      {/* Physics-simulated 3D Gold Bar Rain & Floor Pile */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
    </div>
  );
};
