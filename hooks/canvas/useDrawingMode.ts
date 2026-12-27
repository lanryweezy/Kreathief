import { useRef, useCallback, useEffect } from 'react';
import { useStore } from '../../store/useStore';
import { generateLayerId } from '../../utils/layers/layerUtils';
import { StrokeSmoother } from '../../utils/variableStroke';
import { recognizeShape } from '../../utils/shapeRecognition';
import { clientToArtboardCanvasPoint, getLiveBrushStrokeStyle } from '../../utils/drawingGeometry';
import { computeStrokeErasePlan, doesStrokeHitEraserTrails, expandSymmetryTrail } from '../../utils/eraserEngine';

// Ramer-Douglas-Peucker path simplification
function rdpSimplify(points: { x: number; y: number }[], epsilon: number): { x: number; y: number }[] {
  if (points.length <= 2) {
    return points;
  }

  let maxDist = 0;
  let maxIdx = 0;
  const first = points[0];
  const last = points[points.length - 1];

  for (let i = 1; i < points.length - 1; i++) {
    const dist = perpendicularDistance(points[i], first, last);
    if (dist > maxDist) {
      maxDist = dist;
      maxIdx = i;
    }
  }

  if (maxDist > epsilon) {
    const left = rdpSimplify(points.slice(0, maxIdx + 1), epsilon);
    const right = rdpSimplify(points.slice(maxIdx), epsilon);
    return [...left.slice(0, -1), ...right];
  }

  return [first, last];
}

function perpendicularDistance(
  point: { x: number; y: number },
  lineStart: { x: number; y: number },
  lineEnd: { x: number; y: number }
): number {
  const dx = lineEnd.x - lineStart.x;
  const dy = lineEnd.y - lineStart.y;
  const lineLenSq = dx * dx + dy * dy;
  if (lineLenSq === 0) {
    return Math.hypot(point.x - lineStart.x, point.y - lineStart.y);
  }
  let t = ((point.x - lineStart.x) * dx + (point.y - lineStart.y) * dy) / lineLenSq;
  t = Math.max(0, Math.min(1, t));
  const projX = lineStart.x + t * dx;
  const projY = lineStart.y + t * dy;
  return Math.hypot(point.x - projX, point.y - projY);
}

interface UseDrawingModeProps {
  zoom: number;
  isDrawing: boolean;
  panOffset: { x: number; y: number };
}

export const useDrawingMode = ({ zoom, isDrawing, panOffset }: UseDrawingModeProps) => {
  const isDrawingInternalRef = useRef(false);
  const currentPathRef = useRef<{ x: number; y: number }[]>([]);
  const splatterDotsRef = useRef<Array<{ x: number; y: number; r: number }>>([]);
  const zoomRef = useRef(zoom);
  const panOffsetRef = useRef(panOffset);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const altHeldRef = useRef(false);
  const smootherRef = useRef<StrokeSmoother | null>(null);

  useEffect(() => {
    zoomRef.current = zoom;
    panOffsetRef.current = panOffset;
  }, [zoom, panOffset]);

  // Eyedropper: track Alt key state while drawing
  useEffect(() => {
    if (!isDrawing) {
      return;
    }
    const handleAltDown = (e: KeyboardEvent) => {
      if (e.key === 'Alt') {
        e.preventDefault();
        altHeldRef.current = true;
      }
    };
    const handleAltUp = (e: KeyboardEvent) => {
      if (e.key === 'Alt') {
        altHeldRef.current = false;
      }
    };
    const handleBlur = () => {
      altHeldRef.current = false;
    };
    window.addEventListener('keydown', handleAltDown);
    window.addEventListener('keyup', handleAltUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleAltDown);
      window.removeEventListener('keyup', handleAltUp);
      window.removeEventListener('blur', handleBlur);
      altHeldRef.current = false;
    };
  }, [isDrawing]);

  const clearCanvasSurface = useCallback((canvas: HTMLCanvasElement | null) => {
    if (!canvas) {
      return;
    }
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }, []);

  /**
   * Renders the full in-progress stroke on the artboard-local `<canvas>` using the
   * identity transform (never double-applying panOffset or zoom), exact BrushRegistry
   * caps/opacity/dash/glow fidelity, smooth quadratic midpoint curves, and live symmetry.
   */
  const redrawCanvas = useCallback((ctx: CanvasRenderingContext2D, previewX?: number, previewY?: number) => {
    const { brushColor, brushSize, brushOpacity, brushType, symmetryMode, symmetryCount } = useStore.getState();
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const pts = currentPathRef.current;
    if (pts.length === 0) {
      return;
    }

    const style = getLiveBrushStrokeStyle({
      brushType,
      brushColor,
      brushSize,
      brushOpacity,
    });

    // Artboard-local symmetry center (canvas covers 0..artboard.width x 0..artboard.height)
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const iterations = symmetryMode === 'radial' ? symmetryCount : symmetryMode !== 'none' ? 2 : 1;

    for (let s = 0; s < iterations; s++) {
      ctx.save();

      if (symmetryMode === 'radial') {
        ctx.translate(centerX, centerY);
        ctx.rotate((((s * 360) / symmetryCount) * Math.PI) / 180);
        ctx.translate(-centerX, -centerY);
      } else if (symmetryMode === 'horizontal' && s === 1) {
        ctx.translate(centerX * 2, 0);
        ctx.scale(-1, 1);
      } else if (symmetryMode === 'vertical' && s === 1) {
        ctx.translate(0, centerY * 2);
        ctx.scale(1, -1);
      }

      ctx.strokeStyle = style.strokeStyle;
      ctx.fillStyle = style.strokeStyle;
      ctx.lineWidth = style.lineWidth;
      ctx.lineCap = style.lineCap;
      ctx.lineJoin = style.lineJoin;
      ctx.globalAlpha = style.globalAlpha;
      ctx.shadowBlur = style.shadowBlur;
      ctx.shadowColor = style.shadowColor;
      ctx.setLineDash(style.lineDash);

      if (brushType === 'splatter' && splatterDotsRef.current.length > 0) {
        for (const dot of splatterDotsRef.current) {
          ctx.beginPath();
          ctx.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (pts.length === 1 && previewX === undefined) {
        ctx.beginPath();
        ctx.arc(pts[0].x, pts[0].y, Math.max(1, style.lineWidth / 2), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        if (pts.length === 2) {
          ctx.lineTo(pts[1].x, pts[1].y);
        } else {
          for (let i = 1; i < pts.length - 1; i++) {
            const midX = (pts[i].x + pts[i + 1].x) / 2;
            const midY = (pts[i].y + pts[i + 1].y) / 2;
            ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
          }
          const last = pts[pts.length - 1];
          ctx.lineTo(last.x, last.y);
        }
        if (previewX !== undefined && previewY !== undefined) {
          ctx.lineTo(previewX, previewY);
        }
        ctx.stroke();
      }

      ctx.restore();
    }

    // Real-time live carve preview when swiping with the Canvas Stroke Eraser
    if (brushType === 'eraser' && pts.length > 0) {
      const { artboards, activeArtboardId, eraserMode } = useStore.getState();
      const activeBoard = artboards.find((a) => a.id === activeArtboardId);
      if (activeBoard && Array.isArray(activeBoard.layers)) {
        const mode = eraserMode || 'partial';
        const trails = expandSymmetryTrail(pts, symmetryMode, symmetryCount, centerX, centerY);
        const eraserRadius = Math.max(2, (brushSize || 20) / 2);

        ctx.save();
        if (mode === 'partial') {
          const livePlan = computeStrokeErasePlan(
            activeBoard.layers,
            trails,
            brushSize || 20,
            'partial',
            generateLayerId
          );

          // Softly dim hit stroke regions and render live split surviving stroke segments
          const deleteSet = new Set(livePlan.deleteIds);
          ctx.fillStyle = 'rgba(10, 10, 12, 0.42)';
          for (const l of activeBoard.layers as any[]) {
            if (deleteSet.has(l.id)) {
              ctx.fillRect(l.x, l.y, l.width, l.height);
            }
          }

          if (typeof Path2D !== 'undefined' && livePlan.replacementLayers.length > 0) {
            ctx.setLineDash([]);
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            for (const seg of livePlan.replacementLayers) {
              if (!seg.pathData) {
                continue;
              }
              ctx.save();
              ctx.translate(seg.x, seg.y);
              ctx.strokeStyle = seg.stroke?.color || seg.color || '#FAFAFA';
              ctx.lineWidth = Math.max(2, seg.stroke?.width || 4);
              ctx.globalAlpha = 0.92;
              try {
                ctx.stroke(new Path2D(seg.pathData));
              } catch {
                // Fallback if Path2D syntax unsupported
              }
              ctx.restore();
            }
          }

          // Render translucent carve tunnel along active eraser drag path
          ctx.strokeStyle = 'rgba(244, 63, 94, 0.55)';
          ctx.lineWidth = Math.max(4, eraserRadius * 2);
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.setLineDash([6, 6]);
          for (const trail of trails) {
            if (trail.length < 2) {
              continue;
            }
            ctx.beginPath();
            ctx.moveTo(trail[0].x, trail[0].y);
            for (let k = 1; k < trail.length; k++) {
              ctx.lineTo(trail[k].x, trail[k].y);
            }
            ctx.stroke();
          }
        } else {
          // Whole-stroke erase mode: crisp dashed delete highlight on hit strokes
          ctx.strokeStyle = 'rgba(244, 63, 94, 0.85)';
          ctx.fillStyle = 'rgba(244, 63, 94, 0.12)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([5, 4]);
          for (const l of activeBoard.layers as any[]) {
            if (doesStrokeHitEraserTrails(l, trails, eraserRadius)) {
              ctx.strokeRect(l.x, l.y, l.width, l.height);
              ctx.fillRect(l.x, l.y, l.width, l.height);
            }
          }
        }
        ctx.restore();
      }
    }

    // Draw anchor points for vector pencil (only on main stroke for clarity)
    if (brushType === 'vector_pencil') {
      ctx.save();
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
      ctx.setLineDash([]);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = brushColor;
      ctx.lineWidth = 1.5;
      pts.forEach((p) => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
      ctx.restore();
    }
  }, []);

  const handleDrawingMouseDown = useCallback(
    (e: React.PointerEvent | React.MouseEvent) => {
      if (!isDrawing) {
        return;
      }
      // Allow middle-mouse pan or right-click to bypass drawing
      if ('button' in e && e.button !== 0) {
        return;
      }
      // Defensive check for canvas element to prevent "canvas.getContext is not a function"
      const canvas = e.target as HTMLCanvasElement;
      if (!canvas || typeof canvas.getContext !== 'function') {
        return;
      }

      e.stopPropagation();

      if ((e as React.PointerEvent).pointerId !== undefined) {
        try {
          canvas.setPointerCapture((e as React.PointerEvent).pointerId);
        } catch {
          // Ignore if pointer capture fails
        }
      }

      // Eyedropper: Alt+click uses native browser EyeDropper API to pick color from any screen element
      if (altHeldRef.current || e.altKey) {
        if (typeof window !== 'undefined' && 'EyeDropper' in (window as any)) {
          try {
            const eyeDropper = new (window as any).EyeDropper();
            eyeDropper.open().then((result: any) => {
              if (result?.sRGBHex) {
                useStore.getState().setBrushColor(result.sRGBHex);
              }
            });
          } catch {
            // User cancelled or EyeDropper failed
          }
        }
        return;
      }

      const { brushType, brushSmoothing, brushSize } = useStore.getState();
      if (brushType === 'vector_pencil') {
        return; // Handled by PathEditorOverlay
      }

      const rect = canvas.getBoundingClientRect();
      const { x, y } = clientToArtboardCanvasPoint(
        e.clientX,
        e.clientY,
        rect,
        canvas.width,
        canvas.height,
        zoomRef.current
      );

      isDrawingInternalRef.current = true;
      canvasRef.current = canvas;
      smootherRef.current = new StrokeSmoother(brushSmoothing);
      const pressure = (e as any).pressure && (e as any).pressure > 0 ? (e as any).pressure : 0.5;
      const smoothed = smootherRef.current.addPoint(x, y, pressure);
      const startPt = smoothed ? { x: smoothed.x, y: smoothed.y } : { x, y };
      currentPathRef.current = [startPt];
      splatterDotsRef.current =
        brushType === 'splatter' ? [{ x: startPt.x, y: startPt.y, r: Math.max(1, brushSize * 0.6) }] : [];

      const ctx = canvas.getContext('2d');
      if (ctx) {
        redrawCanvas(ctx);
      }
    },
    [isDrawing, redrawCanvas]
  );

  const handleDrawingMouseMove = useCallback(
    (e: React.PointerEvent | React.MouseEvent) => {
      if (!isDrawingInternalRef.current || !canvasRef.current) {
        return;
      }
      if (typeof (e as any).stopPropagation === 'function') {
        (e as any).stopPropagation();
      }
      const canvas = canvasRef.current;
      const rect = canvas.getBoundingClientRect();
      const { x, y } = clientToArtboardCanvasPoint(
        e.clientX,
        e.clientY,
        rect,
        canvas.width,
        canvas.height,
        zoomRef.current
      );

      const pressure = (e as any).pressure && (e as any).pressure > 0 ? (e as any).pressure : 0.5;
      const { brushSize, brushType, brushJitter } = useStore.getState();

      if (brushType === 'vector_pencil') {
        return; // Handled by PathEditorOverlay
      }

      const smoothedPoints = smootherRef.current
        ? smootherRef.current.addPointWithCatmullRom(x, y, pressure, 2.0)
        : [{ x, y, pressure }];

      const jitterAmount = (brushJitter / 100) * brushSize;
      let addedPoint = false;

      for (const pt of smoothedPoints) {
        const drawX = pt.x + (jitterAmount > 0 ? (Math.random() - 0.5) * jitterAmount : 0);
        const drawY = pt.y + (jitterAmount > 0 ? (Math.random() - 0.5) * jitterAmount : 0);

        const lastPoint = currentPathRef.current[currentPathRef.current.length - 1];
        if (lastPoint) {
          const dist = Math.hypot(drawX - lastPoint.x, drawY - lastPoint.y);
          if (dist < 1.0) {
            continue;
          }
        }

        currentPathRef.current.push({ x: drawX, y: drawY });
        addedPoint = true;

        if (brushType === 'splatter') {
          const ptPressure = pt.pressure ?? pressure;
          const pressureWidth = brushSize * (0.3 + ptPressure * 0.7);
          splatterDotsRef.current.push({
            x: drawX,
            y: drawY,
            r: Math.max(1, pressureWidth * (0.4 + Math.random() * 0.8)),
          });
        }
      }

      if (addedPoint) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          redrawCanvas(ctx);
        }
      }
    },
    [redrawCanvas]
  );

  const cancelDrawing = useCallback(() => {
    if (!isDrawingInternalRef.current) {
      return;
    }
    isDrawingInternalRef.current = false;
    clearCanvasSurface(canvasRef.current);
    currentPathRef.current = [];
    splatterDotsRef.current = [];
    canvasRef.current = null;
    if (smootherRef.current) {
      smootherRef.current.reset();
      smootherRef.current = null;
    }
  }, [clearCanvasSurface]);

  const handleDrawingMouseUp = useCallback(
    (e?: React.MouseEvent | React.PointerEvent, _forceFinish: boolean = false) => {
      if (!isDrawingInternalRef.current) {
        return;
      }
      if (e && typeof e.stopPropagation === 'function') {
        e.stopPropagation();
      }

      const { brushType, brushColor, brushSize, brushOpacity, addLayer } = useStore.getState();

      if (brushType === 'vector_pencil') {
        return; // Handled by PathEditorOverlay
      }

      isDrawingInternalRef.current = false;

      // Eraser: precision carve or whole-stroke erase with symmetry, exact z-order, and single atomic undo step
      if (brushType === 'eraser' || currentPathRef.current.length < 2) {
        if (brushType === 'eraser' && currentPathRef.current.length > 0) {
          const erasePoints = currentPathRef.current;
          const st = useStore.getState();
          const artboard = st.artboards.find((a) => a.id === st.activeArtboardId);
          if (artboard) {
            const centerX = artboard.width / 2;
            const centerY = artboard.height / 2;
            const trails = expandSymmetryTrail(
              erasePoints,
              st.symmetryMode || 'none',
              st.symmetryCount || 8,
              centerX,
              centerY
            );
            const plan = computeStrokeErasePlan(
              artboard.layers || [],
              trails,
              brushSize,
              st.eraserMode || 'partial',
              generateLayerId
            );
            if (plan.deleteIds.length > 0) {
              const deleteSet = new Set(plan.deleteIds);
              st.saveToHistory?.();
              useStore.setState((prev) => ({
                artboards: prev.artboards.map((ab) => {
                  if (ab.id !== artboard.id) {
                    return ab;
                  }
                  const nextLayers = ab.layers.flatMap((layer) => {
                    if (!deleteSet.has(layer.id)) {
                      return [layer];
                    }
                    return plan.replacementsById[layer.id] || [];
                  });
                  return { ...ab, layers: nextLayers };
                }),
              }));
            }
          }
        }

        clearCanvasSurface(canvasRef.current);
        currentPathRef.current = [];
        splatterDotsRef.current = [];
        canvasRef.current = null;
        if (smootherRef.current) {
          smootherRef.current.reset();
          smootherRef.current = null;
        }
        return;
      }

      const { symmetryMode, symmetryCount, activeArtboardId, artboards } = useStore.getState();
      const activeArtboard = artboards.find((a) => a.id === activeArtboardId);

      // Artboard-local symmetry center (never add artboard.x / artboard.y)
      const centerX = activeArtboard ? activeArtboard.width / 2 : canvasRef.current ? canvasRef.current.width / 2 : 0;
      const centerY = activeArtboard ? activeArtboard.height / 2 : canvasRef.current ? canvasRef.current.height / 2 : 0;

      const iterations = symmetryMode === 'radial' ? symmetryCount : symmetryMode !== 'none' ? 2 : 1;
      const allPaths: { x: number; y: number }[][] = [currentPathRef.current];

      if (iterations > 1) {
        for (let s = 1; s < iterations; s++) {
          const mirroredPath = currentPathRef.current.map((p) => {
            if (symmetryMode === 'radial') {
              const angle = (((s * 360) / symmetryCount) * Math.PI) / 180;
              const dx = p.x - centerX;
              const dy = p.y - centerY;
              return {
                x: centerX + dx * Math.cos(angle) - dy * Math.sin(angle),
                y: centerY + dx * Math.sin(angle) + dy * Math.cos(angle),
              };
            } else if (symmetryMode === 'horizontal') {
              return { x: centerX * 2 - p.x, y: p.y };
            } else if (symmetryMode === 'vertical') {
              return { x: p.x, y: centerY * 2 - p.y };
            }
            return p;
          });
          allPaths.push(mirroredPath);
        }
      }

      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;

      const hasSplatterDots = brushType === 'splatter' && splatterDotsRef.current.length > 0;
      if (hasSplatterDots) {
        for (const dot of splatterDotsRef.current) {
          minX = Math.min(minX, dot.x - dot.r);
          minY = Math.min(minY, dot.y - dot.r);
          maxX = Math.max(maxX, dot.x + dot.r);
          maxY = Math.max(maxY, dot.y + dot.r);
        }
      } else {
        allPaths.forEach((path) => {
          path.forEach((p) => {
            minX = Math.min(minX, p.x);
            minY = Math.min(minY, p.y);
            maxX = Math.max(maxX, p.x);
            maxY = Math.max(maxY, p.y);
          });
        });
      }

      // Pad bounds by rendered stroke half-width so purely horizontal/vertical brush strokes
      // never have 0px width/height (which clips SVG objectBoundingBox filters to invisible!).
      const brushWidthPad = hasSplatterDots ? 2 : Math.max(8, Math.ceil(brushSize * 0.9));
      minX -= brushWidthPad;
      minY -= brushWidthPad;
      maxX += brushWidthPad;
      maxY += brushWidthPad;

      const width = Math.max(1, maxX - minX);
      const height = Math.max(1, maxY - minY);

      const simplifyAndSmoothPath = (points: { x: number; y: number }[]) => {
        if (points.length < 2) {
          return '';
        }
        if (points.length === 2) {
          return `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)} L ${points[1].x.toFixed(2)} ${points[1].y.toFixed(2)}`;
        }

        if ((brushType as any) === 'vector_pencil') {
          let d = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
          for (let i = 1; i < points.length; i++) {
            d += ` L ${points[i].x.toFixed(2)} ${points[i].y.toFixed(2)}`;
          }
          return d;
        }

        let d = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
        for (let i = 0; i < points.length - 1; i++) {
          const p0 =
            i > 0 ? points[i - 1] : { x: 2 * points[i].x - points[i + 1].x, y: 2 * points[i].y - points[i + 1].y };
          const p1 = points[i];
          const p2 = points[i + 1];
          const p3 = i + 2 < points.length ? points[i + 2] : { x: 2 * p2.x - p1.x, y: 2 * p2.y - p1.y };

          const c1x = p1.x + (p2.x - p0.x) / 6;
          const c1y = p1.y + (p2.y - p0.y) / 6;
          const c2x = p2.x - (p3.x - p1.x) / 6;
          const c2y = p2.y - (p3.y - p1.y) / 6;

          d += ` C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
        }
        return d;
      };

      const formattedBrushLabel = String(brushType || 'brush')
        .split(/[_-]/)
        .map((part) => (part ? part.charAt(0).toUpperCase() + part.slice(1) : ''))
        .join(' ');
      let pathData = '';
      let layerName = `${formattedBrushLabel} Stroke`;
      const allowShapeSnap = brushType === 'basic' || brushType === 'pencil';

      if (hasSplatterDots) {
        // Persist the actual live scattered spray droplets (1:1 WYSIWYG parity with preview canvas)
        const parts: string[] = [];
        for (const dot of splatterDotsRef.current) {
          const cx = dot.x - minX;
          const cy = dot.y - minY;
          const r = Math.max(0.8, dot.r);
          parts.push(
            `M ${(cx - r).toFixed(2)} ${cy.toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(cx + r).toFixed(2)} ${cy.toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(cx - r).toFixed(2)} ${cy.toFixed(2)} Z`
          );
        }
        pathData = parts.join(' ');
        layerName = 'Splatter Stroke';
      } else {
        allPaths.forEach((pathSegment, index) => {
          const relativePath = pathSegment.map((p) => ({
            x: p.x - minX,
            y: p.y - minY,
          }));

          const simplified = rdpSimplify(relativePath, 1.5);

          if (index === 0 && allowShapeSnap) {
            const shapeResult = recognizeShape(relativePath, Math.max(width, height) * 0.15);
            if (shapeResult.type !== 'none' && shapeResult.confidence >= 0.65) {
              pathData += shapeResult.pathData + ' ';
              const shapeNames: Record<string, string> = {
                circle: 'Circle',
                rectangle: 'Rectangle',
                triangle: 'Triangle',
                line: 'Line',
              };
              layerName = shapeNames[shapeResult.type] || `${formattedBrushLabel} Stroke`;
              return;
            }
          }

          pathData += simplifyAndSmoothPath(simplified) + ' ';
        });
      }

      pathData = pathData.trim();

      addLayer({
        id: generateLayerId('draw'),
        type: 'path',
        name: layerName,
        x: minX,
        y: minY,
        width,
        height,
        viewBox: `0 0 ${width} ${height}`,
        rotation: 0,
        opacity: brushOpacity,
        locked: false,
        visible: true,
        pathData,
        color: brushColor,
        brushType: brushType,
        stroke: { color: brushColor, width: brushSize },
      } as any);

      clearCanvasSurface(canvasRef.current);
      currentPathRef.current = [];
      splatterDotsRef.current = [];
      canvasRef.current = null;
      if (smootherRef.current) {
        smootherRef.current.reset();
        smootherRef.current = null;
      }
    },
    [clearCanvasSurface]
  );

  useEffect(() => {
    if (!isDrawing && isDrawingInternalRef.current) {
      handleDrawingMouseUp(undefined, true);
    }
  }, [isDrawing, handleDrawingMouseUp]);

  return {
    handleDrawingMouseDown,
    handleDrawingMouseMove,
    handleDrawingMouseUp,
    cancelDrawing,
    isDrawingInternalRef,
  };
};
