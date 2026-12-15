function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to load image'));
    };
    img.src = url;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('Canvas toBlob failed'));
        }
      },
      type,
      quality
    );
  });
}

export async function compressImage(file: File, maxWidth: number = 1920, quality: number = 0.8): Promise<Blob> {
  if (file.type === 'image/svg+xml' || file.type === 'image/gif') {
    return file;
  }

  const img = await loadImage(file);
  let { width, height } = img;

  if (!width || !height) {
    return file;
  }

  if (width > maxWidth) {
    height = Math.round((height * maxWidth) / width);
    width = maxWidth;
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return file;
  }
  ctx.drawImage(img, 0, 0, width, height);

  // Only opaque source formats can be safely re-encoded as JPEG; anything that
  // may carry alpha (png/webp/gif/avif/svg) goes to webp, which preserves
  // transparency — browsers that can't encode webp fall back to PNG per spec.
  const opaqueTypes = ['image/jpeg', 'image/jpg', 'image/bmp'];
  const outputType = opaqueTypes.includes(file.type) ? 'image/jpeg' : 'image/webp';
  return canvasToBlob(canvas, outputType, quality);
}

export async function resizeImage(file: File, width: number, height: number): Promise<Blob> {
  const img = await loadImage(file);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0, width, height);

  return canvasToBlob(canvas, 'image/jpeg', 0.85);
}

export async function generateThumbnail(file: File, size: number = 200): Promise<string> {
  const img = await loadImage(file);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const scale = Math.max(size / img.width, size / img.height);
  const x = (size - img.width * scale) / 2;
  const y = (size - img.height * scale) / 2;
  ctx.drawImage(img, x, y, img.width * scale, img.height * scale);

  return canvas.toDataURL('image/jpeg', 0.7);
}
