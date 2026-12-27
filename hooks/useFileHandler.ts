import { useStore } from '../store/useStore';
import { ImageLayer } from '../types';
import { useShallow } from 'zustand/react/shallow';
import type { PDFExportOptions } from '../services/exportService';
import { storageService } from '../services/storageService';
import { generateLayerId } from '../utils/layers/layerUtils';
import { validatePrepress } from '../utils/prepress';
import { log } from '../utils/log';
import { haptics } from '../utils/haptics';

const loadExportService = () => import('../services/exportService');

export interface ExportOptions {
  format: 'png' | 'jpeg' | 'webp' | 'svg' | 'pdf' | 'psd';
  quality: number;
  size?: { width: number; height: number };
  transparentBg?: boolean;
  customFilename?: string;
  onComplete?: () => void;
  overrideLayers?: any[];
  printOptions?: PDFExportOptions;
}

export interface ExportStrategyContext {
  exportWidth: number;
  exportHeight: number;
  scaledLayers: any[];
  originalLayers?: any[];
  sourceWidth?: number;
  sourceHeight?: number;
  artboardId?: string;
  fileName: string;
  bgColor: string;
  textureOverlay?: any;
  canvasFilters?: any;
  format: ExportOptions['format'];
  quality: number;
  printOptions?: PDFExportOptions;
  addToast?: (msg: string, type: 'success' | 'error' | 'warning' | 'info') => void;
}

export interface ExportStrategy {
  canHandle(format: string, printOptions?: any): boolean;
  export(context: ExportStrategyContext): Promise<void>;
}

const exportStrategies: ExportStrategy[] = [
  {
    canHandle: (format) => format === 'psd',
    export: async (ctx) => {
      const exportService = await loadExportService();
      await exportService.exportToLayeredPSD(ctx.exportWidth, ctx.exportHeight, ctx.scaledLayers, ctx.fileName, {
        backgroundColor: ctx.bgColor,
        textureOverlay: ctx.textureOverlay,
        artboardId: ctx.artboardId,
        originalLayers: ctx.originalLayers,
        baseWidth: ctx.sourceWidth,
        baseHeight: ctx.sourceHeight,
      });
    },
  },
  {
    canHandle: (format, printOptions) => format === 'pdf' && !!printOptions,
    export: async (ctx) => {
      const exportService = await loadExportService();
      const warnings = validatePrepress(ctx.scaledLayers, (ctx.printOptions as any).targetDPI || 300);
      if (warnings.length > 0 && ctx.addToast) {
        ctx.addToast(`Prepress Warning: ${warnings.map((w: any) => w.message).join(' | ')}`, 'warning');
      }
      await exportService.exportToPrintPDF(
        ctx.exportWidth,
        ctx.exportHeight,
        ctx.originalLayers || ctx.scaledLayers,
        ctx.fileName,
        {
          ...ctx.printOptions,
          backgroundColor: ctx.bgColor,
          textureOverlay: ctx.textureOverlay,
          artboardId: ctx.artboardId,
          baseWidth: ctx.sourceWidth,
          baseHeight: ctx.sourceHeight,
        } as any
      );
    },
  },
  {
    canHandle: (format) => format === 'svg',
    export: async (ctx) => {
      const exportService = await loadExportService();
      const svgString = await exportService.exportToSVG(
        ctx.exportWidth,
        ctx.exportHeight,
        ctx.bgColor,
        ctx.scaledLayers
      );
      const blob = new Blob([svgString], { type: 'image/svg+xml' });
      exportService.downloadBlob(blob, `${ctx.fileName}.svg`);
    },
  },
  {
    canHandle: (format, printOptions) => format === 'pdf' && !printOptions,
    export: async (ctx) => {
      const exportService = await loadExportService();
      await exportService.exportToPrintPDF(
        ctx.exportWidth,
        ctx.exportHeight,
        ctx.originalLayers || ctx.scaledLayers,
        ctx.fileName,
        {
          colorProfile: 'srgb',
          bleed: 0,
          cropMarks: false,
          backgroundColor: ctx.bgColor,
          textureOverlay: ctx.textureOverlay,
          artboardId: ctx.artboardId,
          baseWidth: ctx.sourceWidth,
          baseHeight: ctx.sourceHeight,
        } as any
      );
    },
  },
];

const fallbackExportStrategy: ExportStrategy = {
  canHandle: () => true,
  export: async (ctx) => {
    const exportService = await loadExportService();
    // Determine mime type and whether background should be rendered
    const mimeType = ctx.format === 'jpeg' ? 'jpeg' : ctx.format;
    const includeBg = ctx.bgColor !== 'transparent';
    const fillBg = includeBg ? ctx.bgColor : 'transparent';

    try {
      // 1. Primary path: Use DOM-based exporter which preserves custom web fonts (Inter, Outfit, etc.)
      // and awaits document.fonts.ready before capturing.
      const blob = await exportService.exportDesignToImage(ctx.originalLayers || ctx.scaledLayers, {
        width: ctx.exportWidth,
        height: ctx.exportHeight,
        format: ctx.format,
        quality: ctx.quality,
        background: includeBg,
        backgroundColor: ctx.bgColor,
        textureOverlay: ctx.textureOverlay,
        filters: ctx.canvasFilters,
        artboardId: ctx.artboardId,
        baseWidth: ctx.sourceWidth,
        baseHeight: ctx.sourceHeight,
      });

      if (blob && blob.size > 0) {
        exportService.downloadBlob(blob, `${ctx.fileName}.${ctx.format}`);
        return;
      }
      throw new Error('DOM-based export returned an empty blob');
    } catch (e) {
      log.warn(
        '[ExportStrategy] DOM-based font export failed or was unavailable, falling back to SVG rasterization:',
        e
      );
      // Secondary fallback: draw SVG to Canvas for headless or fallback rasterization
      const layersToExport = ctx.scaledLayers;
      const svgString = await exportService.exportToSVG(ctx.exportWidth, ctx.exportHeight, fillBg, layersToExport);

      const canvas = document.createElement('canvas');
      canvas.width = ctx.exportWidth;
      canvas.height = ctx.exportHeight;
      const canvasCtx = canvas.getContext('2d');
      if (!canvasCtx) {
        throw new Error('Could not get 2D canvas context');
      }

      if (mimeType === 'jpeg' && !includeBg) {
        canvasCtx.fillStyle = '#ffffff';
        canvasCtx.fillRect(0, 0, ctx.exportWidth, ctx.exportHeight);
      }

      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgString);

      await new Promise<void>((resolve, reject) => {
        img.onload = () => {
          canvasCtx.drawImage(img, 0, 0);
          resolve();
        };
        img.onerror = () => reject(new Error('Failed to rasterize SVG to Canvas'));
      });

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => {
            if (b) {
              resolve(b);
            } else {
              reject(new Error('Canvas toBlob conversion failed'));
            }
          },
          `image/${mimeType}`,
          ctx.quality || 0.95
        );
      });

      exportService.downloadBlob(blob, `${ctx.fileName}.${ctx.format}`);
    }
  },
};

export const registerExportStrategy = (strategy: ExportStrategy) => {
  exportStrategies.unshift(strategy);
};

export const useFileHandler = () => {
  // Consolidating multiple useStore hooks into a single useShallow call
  // reduces store subscriptions from 10 to 1, minimizing CPU overhead during drag/nudge events
  const {
    uploads = [],
    artboards = [],
    activeArtboardId,
    canvasSize = { width: 1080, height: 1080, name: 'Square' },
    canvasBackgroundColor = '#ffffff',
    addLayers,
    setIsExporting,
    addToast,
  } = useStore(
    useShallow((state) => ({
      uploads: state.uploads,
      artboards: state.artboards,
      activeArtboardId: state.activeArtboardId,
      canvasSize: state.canvasSize,
      canvasBackgroundColor: state.canvasBackgroundColor,
      addLayers: state.addLayers,
      setIsExporting: state.setIsExporting,
      addToast: state.addToast,
    }))
  );

  const activeArtboard = artboards.find((a) => a.id === activeArtboardId) || artboards[0];
  const uploadedImage = uploads.length > 0 ? uploads[uploads.length - 1] || null : null;

  const handleFileUploads = async (files: File[]) => {
    const { validateUploadFile } = await import('../utils/uploadValidation');
    const acceptedFiles: File[] = [];
    for (const file of files) {
      const check = await validateUploadFile(file, 'image');
      if (!check.valid) {
        addToast?.(check.error || `Rejected unsafe or invalid upload: ${file.name}`, 'error');
        continue;
      }
      acceptedFiles.push(file);
    }
    if (acceptedFiles.length === 0) {
      return;
    }

    const [{ compressImage }, { sanitizeImportedSvg }] = await Promise.all([
      import('../utils/imageOptimizer'),
      import('../utils/svgSanitize'),
    ]);
    const compressedFiles = await Promise.all(
      acceptedFiles.map(async (file) => {
        if (file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg')) {
          const rawSvg = await file.text();
          const safeSvg = sanitizeImportedSvg(rawSvg);
          return new File([safeSvg], file.name, { type: 'image/svg+xml' });
        }
        if (!file.type.startsWith('image/') || file.type === 'image/gif') {
          return file;
        }
        try {
          const blob = await compressImage(file, 1920, 0.8);
          return new File([blob], file.name, { type: blob.type || file.type });
        } catch {
          return file;
        }
      })
    );

    const readers: Promise<string>[] = compressedFiles.map(
      (file) =>
        new Promise((resolve) => {
          const reader = new FileReader();
          reader.onload = (e) => resolve((e.target?.result as string) || '');
          reader.readAsDataURL(file);
        })
    );

    Promise.all(readers).then(async (urls: string[]) => {
      const validUrls = urls.filter((u) => u);
      if (validUrls.length > 0) {
        // Local-First: Cache assets in IndexedDB
        const cachedUrls = await Promise.all(validUrls.map((url) => storageService.cacheAsset(url)));

        // Cascade placement based on existing layer count so consecutive uploads
        // don't stack pixel-perfect on top of each other (idx resets per batch)
        const storeState = useStore.getState();
        const targetArtboard =
          storeState.artboards.find((a) => a.id === storeState.activeArtboardId) || storeState.artboards[0];
        const cascade = ((targetArtboard?.layers.length || 0) % 8) * 24;

        const boardWidth = targetArtboard?.width || canvasSize.width || 1080;
        const boardHeight = targetArtboard?.height || canvasSize.height || 1080;
        const maxInitialDim = Math.max(240, Math.min(boardWidth, boardHeight) * 0.65);

        const measuredImages = await Promise.all(
          cachedUrls.map(
            (url: string) =>
              new Promise<{ url: string; naturalWidth: number; naturalHeight: number; width: number; height: number }>(
                (resolve) => {
                  const img = new Image();
                  img.onload = () => {
                    const natW = img.naturalWidth || 400;
                    const natH = img.naturalHeight || 400;
                    const scale = Math.min(1, maxInitialDim / Math.max(natW, natH));
                    resolve({
                      url,
                      naturalWidth: natW,
                      naturalHeight: natH,
                      width: Math.max(40, Math.round(natW * scale)),
                      height: Math.max(40, Math.round(natH * scale)),
                    });
                  };
                  img.onerror = () => {
                    resolve({ url, naturalWidth: 400, naturalHeight: 400, width: 320, height: 320 });
                  };
                  img.src = url;
                }
              )
          )
        );

        addLayers(
          measuredImages.map(
            (item, idx: number) =>
              ({
                id: generateLayerId('image'),
                type: 'image',
                name: `Image ${idx + 1}`,
                src: item.url,
                x: Math.round(boardWidth / 2 - item.width / 2 + cascade + idx * 20),
                y: Math.round(boardHeight / 2 - item.height / 2 + cascade + idx * 20),
                width: item.width,
                height: item.height,
                naturalWidth: item.naturalWidth,
                naturalHeight: item.naturalHeight,
                rotation: 0,
                opacity: 1,
                locked: false,
                visible: true,
                filters: {
                  brightness: 100,
                  contrast: 100,
                  saturation: 100,
                  sepia: 0,
                  grayscale: 0,
                  blur: 0,
                  blurType: 'gaussian',
                  blurAngle: 0,
                  blurCenterX: 50,
                  blurCenterY: 50,
                  opacity: 1,
                  vignette: 0,
                  hueRotate: 0,
                },
                blendMode: 'normal',
                skewX: 0,
                skewY: 0,
                perspective: 0,
                rotateX: 0,
                rotateY: 0,
              }) as ImageLayer
          )
        );

        // Also add the files to the uploads list so they appear in the UI
        const handleFileUpload = useStore.getState().handleFileUpload;
        if (handleFileUpload) {
          handleFileUpload(compressedFiles);
        }
      }
    });
  };

  const handleExportDataUrl = async (options?: { transparentForMockup?: boolean }): Promise<string> => {
    const store = useStore.getState();
    const artboards = store.artboards || [];
    const activeArtboard = artboards.find((a: any) => a.id === store.activeArtboardId) || artboards[0];
    const layers = activeArtboard ? activeArtboard.layers || [] : [];
    const canvasSize = store.canvasSize || { width: 1080, height: 1080 };
    const canvasBackgroundColor = store.canvasBackgroundColor || '#ffffff';
    const canvasFilters = store.canvasFilters;

    const rawBg = (activeArtboard?.backgroundColor || canvasBackgroundColor || '#ffffff').trim().toLowerCase();
    const isDefaultWhiteBg =
      rawBg === '#ffffff' || rawBg === '#fff' || rawBg === 'white' || rawBg === 'rgb(255, 255, 255)';
    const hasVisibleLayers = layers.some((l: any) => l && l.visible !== false);
    const useTransparentBg = Boolean(options?.transparentForMockup && isDefaultWhiteBg && hasVisibleLayers);

    const exportService = await loadExportService();
    const blob = await exportService.exportDesignToImage(layers as any, {
      width: activeArtboard?.width || canvasSize.width,
      height: activeArtboard?.height || canvasSize.height,
      backgroundColor: useTransparentBg ? 'transparent' : activeArtboard?.backgroundColor || canvasBackgroundColor,
      textureOverlay: useTransparentBg ? undefined : activeArtboard?.textureOverlay,
      filters: canvasFilters,
      background: !useTransparentBg,
      artboardId: activeArtboard?.id,
      baseWidth: activeArtboard?.width || canvasSize.width,
      baseHeight: activeArtboard?.height || canvasSize.height,
    });
    return new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.readAsDataURL(blob);
    });
  };

  const handleExportBlob = async (): Promise<Blob | null> => {
    const store = useStore.getState();
    const artboards = store.artboards || [];
    const activeArtboard = artboards.find((a: any) => a.id === store.activeArtboardId) || artboards[0];
    const layers = activeArtboard ? activeArtboard.layers || [] : [];
    const canvasSize = store.canvasSize || { width: 1080, height: 1080 };
    const canvasBackgroundColor = store.canvasBackgroundColor || '#ffffff';
    const canvasFilters = store.canvasFilters;
    const history = store.history || [];
    const uploads = store.uploads || [];
    const activeImage = history.length > 0 ? history[history.length - 1] || null : null;
    const uploadedImage = uploads.length > 0 ? uploads[uploads.length - 1] || null : null;
    const backgroundImageUrl = activeImage?.url || uploadedImage || null;

    const exportService = await loadExportService();
    return await exportService.exportDesignToImage(layers as any, {
      width: activeArtboard?.width || canvasSize.width,
      height: activeArtboard?.height || canvasSize.height,
      backgroundColor: activeArtboard?.backgroundColor || canvasBackgroundColor,
      textureOverlay: activeArtboard?.textureOverlay,
      filters: canvasFilters,
      background: true,
      artboardId: activeArtboard?.id,
      baseWidth: activeArtboard?.width || canvasSize.width,
      baseHeight: activeArtboard?.height || canvasSize.height,
    });
  };

  const handleConfirmExport = async (options: ExportOptions) => {
    const { format, quality, size, transparentBg, customFilename, onComplete, overrideLayers, printOptions } = options;

    setIsExporting(true);
    try {
      const store = useStore.getState();
      const exportWidth = size?.width || canvasSize.width;
      const exportHeight = size?.height || canvasSize.height;
      const fileName = customFilename ? customFilename : `design-${Date.now()}`;
      const activeArtboard = store.artboards.find((a: any) => a.id === store.activeArtboardId) || store.artboards[0];
      const targetLayers = overrideLayers || (activeArtboard ? activeArtboard.layers || [] : []);
      const sourceWidth = activeArtboard?.width || canvasSize.width;
      const sourceHeight = activeArtboard?.height || canvasSize.height;

      const scaleX = exportWidth / sourceWidth;
      const scaleY = exportHeight / sourceHeight;

      const scaledLayers = targetLayers.map((l) => ({
        ...l,
        x: l.x * scaleX,
        y: l.y * scaleY,
        width: l.width * scaleX,
        height: l.height ? l.height * scaleY : l.type === 'text' ? (l as any).fontSize * 1.2 : l.width * scaleX,
        ...(l.type === 'text' ? { fontSize: (l as any).fontSize * scaleY } : {}),
      })) as any[];

      const resolvedArtboardBg = activeArtboard?.backgroundColor || canvasBackgroundColor || '#ffffff';
      const bgColor = transparentBg && format === 'png' ? 'transparent' : resolvedArtboardBg;

      const context: ExportStrategyContext = {
        exportWidth,
        exportHeight,
        scaledLayers,
        originalLayers: targetLayers,
        sourceWidth,
        sourceHeight,
        artboardId: overrideLayers ? undefined : activeArtboard?.id,
        fileName,
        bgColor,
        textureOverlay: activeArtboard?.textureOverlay,
        canvasFilters: store.canvasFilters,
        format,
        quality,
        printOptions,
        addToast,
      };

      const strategy = exportStrategies.find((s) => s.canHandle(format, printOptions)) || fallbackExportStrategy;
      await strategy.export(context);

      if (onComplete) {
        onComplete();
      }
      haptics.success();
    } catch (error) {
      log.error('[FileHandler] Export failed', error, { format, quality });
      // Re-throw so ExportModal shows the single error toast and never fires a false "Exported as ..." success toast
      throw error;
    } finally {
      setIsExporting(false);
    }
  };

  return {
    handleFileUploads,
    handleExportDataUrl,
    handleExportBlob,
    handleConfirmExport,
    uploadedImage,
  };
};
