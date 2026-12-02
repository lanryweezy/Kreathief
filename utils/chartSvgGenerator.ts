export type ChartType = 'bar' | 'horizontal-bar' | 'donut' | 'line' | 'kpi-ring';

export interface ChartDataPoint {
  label: string;
  value: number;
}

function escapeXml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function parseChartDataInput(raw: string): ChartDataPoint[] {
  const lines = (raw || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const parsed: ChartDataPoint[] = [];
  for (const line of lines) {
    const match = line.match(/^([^:,]+)[:,\t]+(-?\d+(?:\.\d+)?)/);
    if (match) {
      const value = parseFloat(match[2]);
      if (Number.isFinite(value)) {
        parsed.push({ label: match[1].trim(), value: Math.max(0, value) });
      }
    }
  }

  return parsed.length > 0
    ? parsed.slice(0, 10)
    : [
        { label: 'Q1', value: 42 },
        { label: 'Q2', value: 68 },
        { label: 'Q3', value: 84 },
        { label: 'Q4', value: 112 },
      ];
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number): string {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 0 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

export function buildChartSvg(options: {
  type: ChartType;
  title: string;
  subtitle?: string;
  data: ChartDataPoint[];
  colors: string[];
  theme: 'dark' | 'light';
}): string {
  const width = 600;
  const height = 400;
  const isDark = options.theme === 'dark';
  const cardBg = isDark ? '#11131B' : '#FFFFFF';
  const titleColor = isDark ? '#F9FAFB' : '#0F172A';
  const mutedColor = isDark ? '#9CA3AF' : '#64748B';
  const gridColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)';
  const defaultPalette = ['#7C3AED', '#06B6D4', '#10B981', '#F59E0B', '#EC4899', '#6366F1'];
  const palette = options.colors.length >= 2 ? options.colors : defaultPalette;
  const getColor = (idx: number) => palette[idx % palette.length] || defaultPalette[idx % defaultPalette.length];

  const data = options.data.length > 0 ? options.data : [{ label: 'Item', value: 100 }];
  const maxVal = Math.max(...data.map((d) => d.value), 1);

  let bodySvg = '';

  if (options.type === 'bar') {
    const plotX = 48;
    const plotY = 92;
    const plotW = 504;
    const plotH = 240;
    const step = plotW / data.length;
    const barW = Math.min(54, step * 0.56);

    const gridLines = [0, 0.25, 0.5, 0.75, 1]
      .map((ratio) => {
        const y = plotY + plotH - ratio * plotH;
        return `<line x1="${plotX}" y1="${y.toFixed(1)}" x2="${plotX + plotW}" y2="${y.toFixed(1)}" stroke="${gridColor}" stroke-width="1"/>`;
      })
      .join('');

    const bars = data
      .map((pt, i) => {
        const barH = Math.max(4, (pt.value / maxVal) * (plotH - 18));
        const x = plotX + i * step + (step - barW) / 2;
        const y = plotY + plotH - barH;
        const fill = escapeXml(getColor(i));
        return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${barH.toFixed(1)}" rx="8" fill="${fill}"/>
        <text x="${(x + barW / 2).toFixed(1)}" y="${(y - 8).toFixed(1)}" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-weight="700" font-size="13" fill="${titleColor}">${pt.value}</text>
        <text x="${(x + barW / 2).toFixed(1)}" y="${plotY + plotH + 24}" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-weight="600" font-size="12" fill="${mutedColor}">${escapeXml(pt.label.slice(0, 10))}</text>`;
      })
      .join('');

    bodySvg = `${gridLines}${bars}`;
  } else if (options.type === 'horizontal-bar') {
    const startY = 96;
    const rowH = Math.min(44, 260 / data.length);
    const barMaxW = 330;
    bodySvg = data
      .map((pt, i) => {
        const y = startY + i * rowH;
        const w = Math.max(8, (pt.value / maxVal) * barMaxW);
        const fill = escapeXml(getColor(i));
        return `<text x="42" y="${(y + 18).toFixed(1)}" font-family="Inter, system-ui, sans-serif" font-weight="600" font-size="13" fill="${titleColor}">${escapeXml(pt.label.slice(0, 14))}</text>
        <rect x="170" y="${(y + 4).toFixed(1)}" width="${barMaxW}" height="18" rx="9" fill="${gridColor}"/>
        <rect x="170" y="${(y + 4).toFixed(1)}" width="${w.toFixed(1)}" height="18" rx="9" fill="${fill}"/>
        <text x="${(182 + w).toFixed(1)}" y="${(y + 18).toFixed(1)}" font-family="Inter, system-ui, sans-serif" font-weight="700" font-size="13" fill="${titleColor}">${pt.value}</text>`;
      })
      .join('');
  } else if (options.type === 'donut') {
    const total = data.reduce((sum, d) => sum + d.value, 0) || 1;
    const cx = 195;
    const cy = 228;
    const r = 98;
    let angle = 0;

    const segments = data
      .map((pt, i) => {
        const slice = (pt.value / total) * 359.2;
        const start = angle;
        const end = angle + Math.max(2, slice);
        angle = start + (pt.value / total) * 360;
        const path = describeArc(cx, cy, r, start, Math.min(start + 359.5, end));
        return `<path d="${path}" fill="none" stroke="${escapeXml(getColor(i))}" stroke-width="34" stroke-linecap="butt"/>`;
      })
      .join('');

    const legend = data
      .slice(0, 6)
      .map((pt, i) => {
        const ly = 134 + i * 34;
        const pct = Math.round((pt.value / total) * 100);
        return `<circle cx="364" cy="${ly}" r="6" fill="${escapeXml(getColor(i))}"/>
        <text x="380" y="${ly + 4}" font-family="Inter, system-ui, sans-serif" font-weight="600" font-size="13" fill="${titleColor}">${escapeXml(pt.label.slice(0, 14))}</text>
        <text x="556" y="${ly + 4}" text-anchor="end" font-family="Inter, system-ui, sans-serif" font-weight="700" font-size="13" fill="${mutedColor}">${pct}%</text>`;
      })
      .join('');

    bodySvg = `${segments}
      <text x="${cx}" y="${cy - 4}" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-weight="800" font-size="28" fill="${titleColor}">${Math.round(total)}</text>
      <text x="${cx}" y="${cy + 18}" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-weight="600" font-size="11" letter-spacing="1.5" fill="${mutedColor}">TOTAL</text>
      ${legend}`;
  } else if (options.type === 'line') {
    const plotX = 52;
    const plotY = 100;
    const plotW = 496;
    const plotH = 225;
    const accent = escapeXml(getColor(0));

    const coords = data.map((pt, i) => {
      const x = data.length === 1 ? plotX + plotW / 2 : plotX + (i / (data.length - 1)) * plotW;
      const y = plotY + plotH - (pt.value / maxVal) * (plotH - 22);
      return { x, y, pt };
    });

    const linePoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
    const areaPoints = `${plotX},${plotY + plotH} ${linePoints} ${coords[coords.length - 1].x.toFixed(1)},${plotY + plotH}`;

    const dotsAndLabels = coords
      .map(
        (c) =>
          `<circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="6" fill="${cardBg}" stroke="${accent}" stroke-width="3.5"/>
           <text x="${c.x.toFixed(1)}" y="${(c.y - 13).toFixed(1)}" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-weight="700" font-size="12" fill="${titleColor}">${c.pt.value}</text>
           <text x="${c.x.toFixed(1)}" y="${plotY + plotH + 26}" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-weight="600" font-size="12" fill="${mutedColor}">${escapeXml(c.pt.label.slice(0, 10))}</text>`
      )
      .join('');

    bodySvg = `
      <defs>
        <linearGradient id="areaGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="${accent}" stop-opacity="0.35"/>
          <stop offset="100%" stop-color="${accent}" stop-opacity="0.0"/>
        </linearGradient>
      </defs>
      <polygon points="${areaPoints}" fill="url(#areaGrad)"/>
      <polyline fill="none" stroke="${accent}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" points="${linePoints}"/>
      ${dotsAndLabels}`;
  } else {
    // KPI Progress Ring
    const primary = data[0];
    const pct = Math.max(0, Math.min(100, primary.value));
    const cx = 300;
    const cy = 228;
    const r = 104;
    const accent = escapeXml(getColor(0));
    const endAngle = (pct / 100) * 359.5;
    const arcPath = pct > 0 ? describeArc(cx, cy, r, 0, endAngle) : '';

    bodySvg = `
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${gridColor}" stroke-width="24"/>
      ${arcPath ? `<path d="${arcPath}" fill="none" stroke="${accent}" stroke-width="24" stroke-linecap="round"/>` : ''}
      <text x="${cx}" y="${cy + 6}" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-weight="900" font-size="44" fill="${titleColor}">${Math.round(primary.value)}%</text>
      <text x="${cx}" y="${cy + 34}" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-weight="700" font-size="13" letter-spacing="2" fill="${mutedColor}">${escapeXml(primary.label.toUpperCase())}</text>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  <rect width="${width}" height="${height}" rx="24" fill="${cardBg}"/>
  <text x="42" y="48" font-family="Inter, system-ui, sans-serif" font-weight="800" font-size="22" fill="${titleColor}">${escapeXml(options.title || 'Performance Metrics')}</text>
  <text x="42" y="70" font-family="Inter, system-ui, sans-serif" font-weight="500" font-size="13" fill="${mutedColor}">${escapeXml(options.subtitle || 'Editable vector data graphic')}</text>
  ${bodySvg}
</svg>`;
}
