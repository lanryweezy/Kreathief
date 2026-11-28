import { useEffect, useRef, useCallback, useState } from 'react';

function emitLamaToast(active: boolean, status?: string, progress?: number): void {
  if (typeof window === 'undefined' || typeof CustomEvent === 'undefined') {
    return;
  }
  window.dispatchEvent(
    new CustomEvent('kreathief:ml-progress', {
      detail: { active, engine: 'LaMa Inpainting', status, progress },
    })
  );
}

export function useLamaWorker() {
  const workerRef = useRef<Worker | null>(null);
  const resolveRef = useRef<((value: string | null) => void) | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');

  // Strict lazy initialization: instantiate worker and download ONNX/WASM only when invoked
  const getOrCreateWorker = useCallback(() => {
    if (!workerRef.current) {
      workerRef.current = new Worker(new URL('../../workers/lamaWorker.ts', import.meta.url), { type: 'module' });

      workerRef.current.onmessage = (e) => {
        const { type, data, error, progress: pct, status: msg } = e.data || {};

        if (type === 'PROGRESS' || type === 'STATUS') {
          const nextPct = typeof pct === 'number' ? pct : undefined;
          const nextMsg = msg || 'Preparing on-device AI...';
          setIsLoading(true);
          if (nextPct !== undefined) {
            setProgress(nextPct);
          }
          setStatus(nextMsg);
          emitLamaToast(true, nextMsg, nextPct);
        } else if (type === 'ERROR') {
          console.warn('[useLamaWorker] Background inpainting engine notice:', error);
          setIsLoading(false);
          emitLamaToast(false);
          if (resolveRef.current) {
            resolveRef.current(null);
            resolveRef.current = null;
          }
        } else if (type === 'INPAINT_RESULT') {
          setIsLoading(false);
          setProgress(100);
          emitLamaToast(false);
          const resultImageData = data as ImageData;
          const canvas = document.createElement('canvas');
          canvas.width = 512;
          canvas.height = 512;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.putImageData(resultImageData, 0, 0);
            const dataUrl = canvas.toDataURL('image/png');
            if (resolveRef.current) {
              resolveRef.current(dataUrl);
              resolveRef.current = null;
            }
          } else if (resolveRef.current) {
            resolveRef.current(null);
            resolveRef.current = null;
          }
        }
      };
    }
    return workerRef.current;
  }, []);

  useEffect(() => {
    return () => {
      workerRef.current?.terminate();
      workerRef.current = null;
      emitLamaToast(false);
    };
  }, []);

  const inpaint = useCallback(
    (imageCanvas: HTMLCanvasElement, maskCanvas: HTMLCanvasElement): Promise<string | null> => {
      return new Promise((resolve) => {
        const worker = getOrCreateWorker();
        if (!worker) {
          resolve(null);
          return;
        }

        setIsLoading(true);
        resolveRef.current = resolve;

        const resizeCanvas = document.createElement('canvas');
        resizeCanvas.width = 512;
        resizeCanvas.height = 512;
        const ctx = resizeCanvas.getContext('2d')!;

        ctx.drawImage(imageCanvas, 0, 0, 512, 512);
        const imageData = ctx.getImageData(0, 0, 512, 512);

        ctx.clearRect(0, 0, 512, 512);
        ctx.drawImage(maskCanvas, 0, 0, 512, 512);
        const maskData = ctx.getImageData(0, 0, 512, 512);

        worker.postMessage({
          type: 'INPAINT',
          data: { imageData, maskData },
        });
      });
    },
    [getOrCreateWorker]
  );

  return { inpaint, isLoading, progress, status };
}
