import type { ArtboardMotionOverlayPreset } from '../../types';

/**
 * Deterministic Procedural Animated FX Overlay Renderer (Canvas 2D).
 * Shared by BOTH live 60fps canvas timeline preview AND MP4/WebM video export
 * so gold dust, confetti, club lasers, and light leaks match 1:1 with zero flicker when scrubbing.
 */

function seededRand(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

export function renderMotionOverlayToCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  overlay: ArtboardMotionOverlayPreset | undefined,
  timeSec: number,
  intensity = 1,
  bpm = 124
): void {
  if (!overlay || overlay === 'none' || width <= 0 || height <= 0) {
    return;
  }

  const amp = Math.max(0.25, Math.min(2.2, intensity));
  ctx.save();

  if (overlay === 'gold-dust') {
    // Rising 24k gold dust particles + soft Shekinah bokeh orbs (Church & Luxury flyers)
    const count = Math.round(52 * Math.min(1.5, amp));
    ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < count; i++) {
      const baseX = seededRand(i * 3 + 1) * width;
      const baseY = seededRand(i * 3 + 2) * height;
      const speedY = 24 + seededRand(i * 3 + 3) * 52;
      const swayFreq = 0.8 + seededRand(i * 5 + 4) * 1.4;
      const swayAmp = 10 + seededRand(i * 5 + 5) * 24;
      const radius = (i % 7 === 0 ? 14 + seededRand(i * 7) * 20 : 2 + seededRand(i * 7) * 4.5) * (width / 1080);
      const twinkle = 0.45 + 0.55 * Math.sin(timeSec * (2.2 + seededRand(i * 11) * 3.5) + i * 1.7);

      const x = (baseX + Math.sin(timeSec * swayFreq + i) * swayAmp + width) % width;
      const y = (((baseY - timeSec * speedY) % height) + height) % height;

      const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
      if (i % 7 === 0) {
        grad.addColorStop(0, `rgba(254, 249, 195, ${(0.45 * twinkle * amp).toFixed(3)})`);
        grad.addColorStop(0.5, `rgba(250, 204, 21, ${(0.18 * twinkle * amp).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(217, 119, 6, 0)');
      } else {
        grad.addColorStop(0, `rgba(255, 255, 255, ${(0.9 * twinkle).toFixed(3)})`);
        grad.addColorStop(0.45, `rgba(253, 224, 71, ${(0.65 * twinkle).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
      }

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (overlay === 'confetti') {
    // Tumbling metallic party confetti ribbons (Club, Detty December, Crossover & Birthdays)
    const palette = ['#FACC15', '#EC4899', '#38BDF8', '#A855F7', '#34D399', '#FFFFFF'];
    const count = Math.round(64 * Math.min(1.5, amp));
    const scaleUnit = width / 1080;

    for (let i = 0; i < count; i++) {
      const baseX = seededRand(i * 4 + 10) * width;
      const baseY = seededRand(i * 4 + 11) * height;
      const fallSpeed = 95 + seededRand(i * 4 + 12) * 145;
      const sway = Math.sin(timeSec * (1.8 + seededRand(i * 6) * 2.2) + i) * 32 * scaleUnit;
      const x = (baseX + sway + width) % width;
      const y = ((baseY + timeSec * fallSpeed) % (height + 40)) - 20;
      const spin = timeSec * (2.5 + seededRand(i * 9) * 4.5) + i;
      const tilt = Math.cos(timeSec * 3.8 + i * 1.3);
      const cw = (10 + seededRand(i * 13) * 10) * scaleUnit;
      const ch = (5 + seededRand(i * 17) * 6) * scaleUnit;

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(spin);
      ctx.scale(1, Math.max(0.22, Math.abs(tilt)));
      ctx.fillStyle = palette[i % palette.length];
      ctx.globalAlpha = Math.min(1, 0.85 * amp);
      ctx.fillRect(-cw / 2, -ch / 2, cw, ch);
      ctx.restore();
    }
  } else if (overlay === 'laser-sweep') {
    // Rhythmic Club / Concert RGB laser beams pulsing on BPM beats
    const beatPeriod = 60 / Math.max(60, Math.min(200, bpm || 124));
    const beatPulse = 0.55 + 0.45 * Math.exp(-5.5 * ((timeSec % beatPeriod) / beatPeriod));
    const colors = [
      { core: 'rgba(56, 189, 248, ', edge: 'rgba(14, 165, 233, 0)' },
      { core: 'rgba(236, 72, 153, ', edge: 'rgba(219, 39, 119, 0)' },
      { core: 'rgba(250, 204, 21, ', edge: 'rgba(217, 119, 6, 0)' },
      { core: 'rgba(168, 85, 247, ', edge: 'rgba(124, 58, 237, 0)' },
    ];
    ctx.globalCompositeOperation = 'screen';

    for (let i = 0; i < 4; i++) {
      const originX = (i + 0.5) * (width / 4);
      const originY = -height * 0.05;
      const sweepAngle = Math.sin(timeSec * (1.2 + i * 0.35) + i * 1.4) * 0.58;
      const spread = 0.12 + 0.05 * beatPulse;
      const len = Math.hypot(width, height) * 1.2;

      const x1 = originX + Math.sin(sweepAngle - spread) * len;
      const y1 = originY + Math.cos(sweepAngle - spread) * len;
      const x2 = originX + Math.sin(sweepAngle + spread) * len;
      const y2 = originY + Math.cos(sweepAngle + spread) * len;

      const grad = ctx.createLinearGradient(originX, originY, (x1 + x2) / 2, (y1 + y2) / 2);
      const alpha = Math.min(0.65, 0.34 * beatPulse * amp);
      grad.addColorStop(0, `${colors[i].core}${alpha.toFixed(3)})`);
      grad.addColorStop(0.65, `${colors[i].core}${(alpha * 0.3).toFixed(3)})`);
      grad.addColorStop(1, colors[i].edge);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(originX, originY);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.closePath();
      ctx.fill();
    }
  } else if (overlay === 'light-leak') {
    // Cinematic warm amber/rose/gold editorial prism light-leak sweep
    ctx.globalCompositeOperation = 'screen';
    const sweep = (Math.sin(timeSec * 0.9) + 1) / 2;
    const cx1 = width * (0.15 + sweep * 0.7);
    const cy1 = height * (0.2 + Math.cos(timeSec * 0.7) * 0.15);
    const r1 = Math.max(width, height) * 0.65;

    const g1 = ctx.createRadialGradient(cx1, cy1, 0, cx1, cy1, r1);
    g1.addColorStop(0, `rgba(254, 240, 138, ${(0.34 * amp).toFixed(3)})`);
    g1.addColorStop(0.4, `rgba(249, 115, 22, ${(0.18 * amp).toFixed(3)})`);
    g1.addColorStop(0.75, `rgba(236, 72, 153, ${(0.08 * amp).toFixed(3)})`);
    g1.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, width, height);
  }

  ctx.restore();
}
