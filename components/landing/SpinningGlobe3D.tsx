import React, { useEffect, useRef } from 'react';

interface GlobePoint {
  lat: number;
  lon: number;
  weight: number;
}

// Curated continental coordinates (lat, lon in degrees) for crisp recognizable landmasses
const CONTINENT_CLUSTERS: Array<[number, number, number, number, number]> = [
  // North America
  [60, -110, 14, 24, 34],
  [45, -100, 12, 22, 42],
  [38, -95, 10, 18, 34],
  [24, -102, 8, 8, 16],
  // South America
  [4, -66, 9, 10, 20],
  [-8, -58, 11, 14, 30],
  [-22, -62, 11, 9, 22],
  [-38, -68, 10, 5, 12],
  // Europe
  [54, 15, 10, 18, 30],
  [46, 8, 6, 12, 20],
  [62, 18, 6, 10, 16],
  // Africa
  [22, 12, 12, 22, 40],
  [6, 18, 10, 18, 34],
  [-8, 24, 10, 12, 24],
  [-24, 24, 9, 9, 18],
  // Asia & Middle East
  [58, 85, 12, 45, 58],
  [44, 90, 11, 32, 46],
  [28, 102, 10, 22, 36],
  [22, 78, 9, 10, 22],
  [26, 46, 8, 11, 18],
  [36, 138, 6, 5, 12],
  [12, 106, 8, 9, 16],
  // Australia / Oceania
  [-25, 134, 9, 15, 28],
];

const LANDMASS_POINTS: GlobePoint[] = (() => {
  const pts: GlobePoint[] = [];
  // Deterministic golden-angle lattice inside each continental envelope
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (const [cLat, cLon, rLat, rLon, count] of CONTINENT_CLUSTERS) {
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const rad = Math.sqrt(t);
      const ang = i * goldenAngle;
      const lat = cLat + rad * Math.sin(ang) * rLat;
      const lon = cLon + rad * Math.cos(ang) * rLon;
      if (lat > -75 && lat < 78) {
        pts.push({
          lat: (lat * Math.PI) / 180,
          lon: (lon * Math.PI) / 180,
          weight: 0.75 + 0.25 * (1 - rad),
        });
      }
    }
  }
  return pts;
})();

const LAT_PARALLELS = [-60, -30, 0, 30, 60].map((d) => (d * Math.PI) / 180);
const LON_MERIDIANS = Array.from({ length: 12 }, (_, i) => (i * Math.PI) / 6);
const AXIAL_TILT = (23.4 * Math.PI) / 180;
const COS_TILT = Math.cos(AXIAL_TILT);
const SIN_TILT = Math.sin(AXIAL_TILT);

// Normalized top-left studio key light direction
const LIGHT_X = -0.45;
const LIGHT_Y = -0.52;
const LIGHT_Z = 0.726;

interface ProjectedPoint {
  x: number;
  y: number;
  z: number;
}

function projectSpherical(lat: number, lon: number, rotationY: number): ProjectedPoint {
  const cosLat = Math.cos(lat);
  const sinLat = Math.sin(lat);
  const theta = lon + rotationY;
  const x0 = cosLat * Math.sin(theta);
  const z0 = cosLat * Math.cos(theta);
  const y0 = -sinLat;

  // Apply axial tilt around X axis
  const y = y0 * COS_TILT - z0 * SIN_TILT;
  const z = y0 * SIN_TILT + z0 * COS_TILT;
  return { x: x0, y, z };
}

export const SpinningGlobe3D: React.FC<{ className?: string }> = ({ className = '' }) => {
  const wrapperRef = useRef<HTMLSpanElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sizeRef = useRef<{ css: number; dpr: number }>({ css: 72, dpr: 1 });
  const visibleRef = useRef<boolean>(true);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    if (!wrapper || !canvas) {
      return;
    }

    const updateCanvasSize = () => {
      const rect = wrapper.getBoundingClientRect();
      const css = Math.max(36, Math.round(rect.width || rect.height || 72));
      const rawDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
      const dpr = Math.min(2.5, Math.max(1, rawDpr));
      sizeRef.current = { css, dpr };
      const px = Math.round(css * dpr);
      if (canvas.width !== px || canvas.height !== px) {
        canvas.width = px;
        canvas.height = px;
      }
    };

    updateCanvasSize();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(updateCanvasSize);
      ro.observe(wrapper);
    }

    let io: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(
        (entries) => {
          visibleRef.current = entries.some((e) => e.isIntersecting);
        },
        { rootMargin: '120px' }
      );
      io.observe(wrapper);
    }

    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext('2d');
    } catch {
      ctx = null;
    }

    let rafId = 0;
    let rotationY = 0.4;
    let lastTime = typeof performance !== 'undefined' ? performance.now() : Date.now();

    const drawFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (visibleRef.current) {
        rotationY += dt * 0.65;
        if (ctx) {
          const { css, dpr } = sizeRef.current;
          const R = css * 0.45;
          const cx = css * 0.5;
          const cy = css * 0.5;

          ctx.save();
          if (typeof ctx.setTransform === 'function') {
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          }
          ctx.clearRect(0, 0, css, css);

          // 1. Deep obsidian studio sphere with off-center specular core
          if (typeof ctx.createRadialGradient === 'function') {
            const sphereGrad = ctx.createRadialGradient(cx - R * 0.34, cy - R * 0.34, R * 0.08, cx, cy, R);
            sphereGrad.addColorStop(0, '#3f3f46');
            sphereGrad.addColorStop(0.35, '#18181b');
            sphereGrad.addColorStop(0.85, '#09090b');
            sphereGrad.addColorStop(1, '#050507');
            ctx.fillStyle = sphereGrad;
          } else {
            ctx.fillStyle = '#09090b';
          }
          ctx.beginPath();
          ctx.arc(cx, cy, R, 0, Math.PI * 2);
          ctx.fill();

          // Clip interior details strictly inside sphere silhouette
          ctx.save();
          ctx.beginPath();
          ctx.arc(cx, cy, R, 0, Math.PI * 2);
          ctx.clip();

          // 2. Back-hemisphere faint wireframe meridians & parallels
          ctx.lineWidth = Math.max(0.6, css * 0.011);
          const drawLatCircle = (lat: number, frontPass: boolean) => {
            ctx!.beginPath();
            let drawing = false;
            const steps = 36;
            for (let s = 0; s <= steps; s++) {
              const lon = (s / steps) * Math.PI * 2 - Math.PI;
              const p = projectSpherical(lat, lon, rotationY);
              const isFront = p.z >= 0;
              if (isFront === frontPass) {
                const px = cx + p.x * R;
                const py = cy + p.y * R;
                if (!drawing) {
                  ctx!.moveTo(px, py);
                  drawing = true;
                } else {
                  ctx!.lineTo(px, py);
                }
              } else {
                drawing = false;
              }
            }
            ctx!.stroke();
          };

          const drawLonArc = (lon: number, frontPass: boolean) => {
            ctx!.beginPath();
            let drawing = false;
            const steps = 28;
            for (let s = 0; s <= steps; s++) {
              const lat = -Math.PI / 2 + (s / steps) * Math.PI;
              const p = projectSpherical(lat, lon, rotationY);
              const isFront = p.z >= 0;
              if (isFront === frontPass) {
                const px = cx + p.x * R;
                const py = cy + p.y * R;
                if (!drawing) {
                  ctx!.moveTo(px, py);
                  drawing = true;
                } else {
                  ctx!.lineTo(px, py);
                }
              } else {
                drawing = false;
              }
            }
            ctx!.stroke();
          };

          ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
          for (const lat of LAT_PARALLELS) {
            drawLatCircle(lat, false);
          }
          for (const lon of LON_MERIDIANS) {
            drawLonArc(lon, false);
          }

          // 3. Front-hemisphere crisp meridian & parallel wireframe
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
          for (const lat of LAT_PARALLELS) {
            drawLatCircle(lat, true);
          }
          for (const lon of LON_MERIDIANS) {
            drawLonArc(lon, true);
          }

          // 4. Back-hemisphere silhouette dots for transparent 3D parallax
          const dotRadiusBase = Math.max(0.75, css * 0.015);
          for (let i = 0; i < LANDMASS_POINTS.length; i++) {
            const pt = LANDMASS_POINTS[i];
            const p = projectSpherical(pt.lat, pt.lon, rotationY);
            if (p.z < 0) {
              ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
              ctx.beginPath();
              ctx.arc(cx + p.x * R, cy + p.y * R, dotRadiusBase * 0.72, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // 5. Front-hemisphere illuminated continental point-cloud
          for (let i = 0; i < LANDMASS_POINTS.length; i++) {
            const pt = LANDMASS_POINTS[i];
            const p = projectSpherical(pt.lat, pt.lon, rotationY);
            if (p.z >= 0) {
              const ndotl = Math.max(0, p.x * LIGHT_X + p.y * LIGHT_Y + p.z * LIGHT_Z);
              const depthFade = 0.35 + 0.65 * Math.pow(p.z, 0.6);
              const alpha = Math.min(0.98, depthFade * (0.45 + 0.55 * ndotl) * pt.weight);
              const radius = dotRadiusBase * (0.85 + 0.38 * p.z);
              ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
              ctx.beginPath();
              ctx.arc(cx + p.x * R, cy + p.y * R, radius, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // 6. Specular studio rim highlight arc inside edge
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
          ctx.lineWidth = Math.max(1, css * 0.018);
          ctx.beginPath();
          ctx.arc(cx, cy, R - Math.max(0.8, css * 0.014), Math.PI * 1.05, Math.PI * 1.55);
          ctx.stroke();

          ctx.restore();

          // 7. Outer crisp Fresnel silver border ring
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
          ctx.lineWidth = Math.max(1, css * 0.016);
          ctx.beginPath();
          ctx.arc(cx, cy, R, 0, Math.PI * 2);
          ctx.stroke();

          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);

    return () => {
      cancelAnimationFrame(rafId);
      ro?.disconnect();
      io?.disconnect();
    };
  }, []);

  return (
    <span
      ref={wrapperRef}
      data-testid="spinning-globe-3d"
      aria-hidden="true"
      className={`inline-flex items-center justify-center align-baseline translate-y-[0.06em] ml-2.5 sm:ml-3.5 w-[0.76em] h-[0.76em] rounded-full relative select-none shrink-0 shadow-[0_0_28px_rgba(255,255,255,0.14)] ${className}`}
    >
      <canvas ref={canvasRef} className="w-full h-full block rounded-full" />
    </span>
  );
};
