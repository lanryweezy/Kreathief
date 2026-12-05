import type * as OrtNamespace from 'onnxruntime-web';

let ortModule: typeof OrtNamespace | null = null;
let session: OrtNamespace.InferenceSession | null = null;
let isReady = false;
let initPromise: Promise<boolean> | null = null;

// We will use Carve/LaMa-ONNX fp32 model
const MODEL_URL = 'https://huggingface.co/Carve/LaMa-ONNX/resolve/main/lama_fp32.onnx';
const MODEL_CACHE_DB = 'kreathief-ml-models';
const MODEL_CACHE_STORE = 'models';
const MODEL_CACHE_KEY = 'lama_fp32.onnx';

async function getCachedModelBytes(): Promise<ArrayBuffer | null> {
  if (typeof indexedDB === 'undefined') {
    return null;
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(MODEL_CACHE_DB, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(MODEL_CACHE_STORE)) {
          db.createObjectStore(MODEL_CACHE_STORE);
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        try {
          const tx = db.transaction(MODEL_CACHE_STORE, 'readonly');
          const store = tx.objectStore(MODEL_CACHE_STORE);
          const getReq = store.get(MODEL_CACHE_KEY);
          getReq.onsuccess = () => {
            const val = getReq.result;
            db.close();
            resolve(val instanceof ArrayBuffer ? val : null);
          };
          getReq.onerror = () => {
            db.close();
            resolve(null);
          };
        } catch {
          db.close();
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function saveCachedModelBytes(buffer: ArrayBuffer): Promise<void> {
  if (typeof indexedDB === 'undefined') {
    return;
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(MODEL_CACHE_DB, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(MODEL_CACHE_STORE)) {
          db.createObjectStore(MODEL_CACHE_STORE);
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        try {
          const tx = db.transaction(MODEL_CACHE_STORE, 'readwrite');
          const store = tx.objectStore(MODEL_CACHE_STORE);
          store.put(buffer, MODEL_CACHE_KEY);
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => {
            db.close();
            resolve();
          };
        } catch {
          db.close();
          resolve();
        }
      };
      req.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function loadModelWithProgress(): Promise<ArrayBuffer> {
  const cached = await getCachedModelBytes();
  if (cached && cached.byteLength > 0) {
    postMessage({ type: 'PROGRESS', progress: 100, status: 'Loaded local inpainting model from IndexedDB cache' });
    return cached;
  }

  postMessage({ type: 'PROGRESS', progress: 5, status: 'Downloading on-device AI inpainting model...' });
  const response = await fetch(MODEL_URL);
  if (!response.ok) {
    throw new Error(`Model download failed with HTTP ${response.status}`);
  }

  const totalBytes = Number(response.headers.get('content-length') || '0');
  if (!response.body) {
    const buffer = await response.arrayBuffer();
    await saveCachedModelBytes(buffer);
    postMessage({ type: 'PROGRESS', progress: 100, status: 'Model cached for offline use' });
    return buffer;
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let loadedBytes = 0;
  let lastReportedPct = 5;

  let reading = true;
  while (reading) {
    const { done, value } = await reader.read();
    if (done) {
      reading = false;
      continue;
    }
    if (value) {
      chunks.push(value);
      loadedBytes += value.byteLength;
      if (totalBytes > 0) {
        const pct = Math.min(98, Math.max(5, Math.round((loadedBytes / totalBytes) * 100)));
        if (pct - lastReportedPct >= 3) {
          lastReportedPct = pct;
          const loadedMb = (loadedBytes / 1048576).toFixed(1);
          const totalMb = (totalBytes / 1048576).toFixed(1);
          postMessage({
            type: 'PROGRESS',
            progress: pct,
            loadedBytes,
            totalBytes,
            status: `Downloading LaMa ONNX (${loadedMb}/${totalMb} MB)...`,
          });
        }
      }
    }
  }

  const combined = new Uint8Array(loadedBytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }

  await saveCachedModelBytes(combined.buffer);
  postMessage({ type: 'PROGRESS', progress: 99, status: 'Initializing ONNX WASM session...' });
  return combined.buffer;
}

async function initSession(): Promise<boolean> {
  if (isReady && session && ortModule) {
    return true;
  }
  if (initPromise) {
    return initPromise;
  }

  initPromise = (async () => {
    try {
      postMessage({ type: 'PROGRESS', progress: 2, status: 'Loading ONNX WASM runtime...' });
      const ort = await import('onnxruntime-web');
      ort.env.wasm.wasmPaths = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.21.0/dist/';
      ort.env.wasm.numThreads = 1;
      ort.env.wasm.proxy = false;
      ortModule = ort;

      const modelBytes = await loadModelWithProgress();
      session = await ort.InferenceSession.create(new Uint8Array(modelBytes), {
        executionProviders: ['wasm'],
      });

      isReady = true;
      postMessage({ type: 'READY' });
      return true;
    } catch (error: any) {
      console.warn('[lamaWorker] Local ONNX WASM session init deferred:', error?.message);
      postMessage({ type: 'ERROR', error: error?.message || 'WASM runtime initialization failed' });
      return false;
    } finally {
      initPromise = null;
    }
  })();

  return initPromise;
}

/**
 * Preprocess image and mask to [1, 3, 512, 512] and [1, 1, 512, 512] tensors.
 * We expect the ImageData and MaskData to already be exactly 512x512.
 */
function preprocess(ort: typeof OrtNamespace, imageData: ImageData, maskData: ImageData) {
  const width = 512;
  const height = 512;

  const imageFloat32 = new Float32Array(1 * 3 * width * height);
  const maskFloat32 = new Float32Array(1 * 1 * width * height);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      imageFloat32[y * width + x] = imageData.data[idx] / 255.0;
      imageFloat32[width * height + y * width + x] = imageData.data[idx + 1] / 255.0;
      imageFloat32[2 * width * height + y * width + x] = imageData.data[idx + 2] / 255.0;
      maskFloat32[y * width + x] = maskData.data[idx] > 127 ? 1.0 : 0.0;
    }
  }

  const imageTensor = new ort.Tensor('float32', imageFloat32, [1, 3, height, width]);
  const maskTensor = new ort.Tensor('float32', maskFloat32, [1, 1, height, width]);
  return { imageTensor, maskTensor };
}

/**
 * Postprocess the [1, 3, 512, 512] tensor back into ImageData
 */
function postprocess(outputTensor: OrtNamespace.Tensor): ImageData {
  const width = 512;
  const height = 512;
  const data = outputTensor.data as Float32Array;
  const outputClamped = new Uint8ClampedArray(width * height * 4);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const r = data[y * width + x] * 255.0;
      const g = data[width * height + y * width + x] * 255.0;
      const b = data[2 * width * height + y * width + x] * 255.0;
      const idx = (y * width + x) * 4;
      outputClamped[idx] = Math.max(0, Math.min(255, Math.round(r)));
      outputClamped[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
      outputClamped[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
      outputClamped[idx + 3] = 255;
    }
  }

  return new ImageData(outputClamped, width, height);
}

function disposeTensorSafely(tensor: unknown): void {
  if (tensor && typeof (tensor as { dispose?: () => void }).dispose === 'function') {
    try {
      (tensor as { dispose: () => void }).dispose();
    } catch {
      // Ignore already-disposed ONNX tensor handles
    }
  }
}

/**
 * Executes a single ONNX inpainting pass and guarantees every input and output tensor is disposed.
 */
export async function executeInpaintSession(
  ort: typeof OrtNamespace,
  activeSession: Pick<OrtNamespace.InferenceSession, 'inputNames' | 'outputNames' | 'run'>,
  imageData: ImageData,
  maskData: ImageData
): Promise<ImageData> {
  let imageTensor: OrtNamespace.Tensor | null = null;
  let maskTensor: OrtNamespace.Tensor | null = null;
  let results: Record<string, OrtNamespace.Tensor> | null = null;

  try {
    const prepared = preprocess(ort, imageData, maskData);
    imageTensor = prepared.imageTensor;
    maskTensor = prepared.maskTensor;

    const inputNames = activeSession.inputNames;
    const inputs: Record<string, OrtNamespace.Tensor> = {};
    if (inputNames.includes('image')) {
      inputs['image'] = imageTensor;
    } else if (inputNames[0]) {
      inputs[inputNames[0]] = imageTensor;
    }
    if (inputNames.includes('mask')) {
      inputs['mask'] = maskTensor;
    } else if (inputNames[1]) {
      inputs[inputNames[1]] = maskTensor;
    }

    results = await activeSession.run(inputs);
    const outputName = activeSession.outputNames[0];
    const outputTensor = results[outputName];
    return postprocess(outputTensor);
  } finally {
    disposeTensorSafely(imageTensor);
    disposeTensorSafely(maskTensor);
    if (results) {
      for (const tensor of Object.values(results)) {
        disposeTensorSafely(tensor);
      }
    }
  }
}

if (typeof self !== 'undefined' && typeof (self as any).postMessage === 'function') {
  self.onmessage = async (e: MessageEvent) => {
    const { type, data } = e.data || {};

    if (type === 'INIT') {
      await initSession();
    } else if (type === 'INPAINT') {
      const initialized = await initSession();
      if (!initialized || !isReady || !session || !ortModule) {
        postMessage({ type: 'ERROR', error: 'Model not initialized' });
        return;
      }

      try {
        postMessage({ type: 'STATUS', status: 'Running on-device AI inpainting...' });
        const payload = data || e.data;
        const { imageData, maskData } = payload;
        const resultImageData = await executeInpaintSession(ortModule, session, imageData, maskData);

        postMessage({ type: 'INPAINT_RESULT', data: resultImageData });
      } catch (err: any) {
        postMessage({ type: 'ERROR', error: err.message });
      }
    }
  };
}
