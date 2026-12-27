import React, { useEffect, useRef, useState } from 'react';
import { Icons } from '../../constants';
import { buildOrbitMvpMatrices, parseGlbBinary, type ParsedGlbMesh } from '../../utils/glbMeshViewer';
import { downloadGlbFile } from '../../services/fal3dMeshService';

interface GlbMeshViewerProps {
  glbUrl: string;
  posterUrl?: string;
  productName?: string;
  onCaptureToCanvas?: (pngDataUrl: string) => void;
  className?: string;
}

const VERT_SHADER = `
  attribute vec3 aPosition;
  attribute vec3 aNormal;
  attribute vec2 aUv;
  uniform mat4 uMvp;
  uniform mat4 uModel;
  varying vec3 vNormal;
  varying vec2 vUv;
  void main() {
    gl_Position = uMvp * vec4(aPosition, 1.0);
    vNormal = normalize(mat3(uModel) * aNormal);
    vUv = aUv;
  }
`;

const FRAG_SHADER = `
  precision mediump float;
  varying vec3 vNormal;
  varying vec2 vUv;
  uniform vec4 uBaseColor;
  uniform sampler2D uTexture;
  uniform float uHasTexture;
  void main() {
    vec3 n = normalize(vNormal);
    vec3 keyDir = normalize(vec3(0.55, 0.78, 0.72));
    vec3 rimDir = normalize(vec3(-0.7, 0.35, -0.5));
    vec3 viewDir = vec3(0.0, 0.0, 1.0);

    float diff = max(dot(n, keyDir), 0.0);
    float fill = max(dot(n, normalize(vec3(-0.4, -0.2, 0.6))), 0.0) * 0.28;
    float rim = pow(1.0 - max(dot(n, viewDir), 0.0), 2.5) * max(dot(n, rimDir) * 0.5 + 0.5, 0.0) * 0.42;
    vec3 halfVec = normalize(keyDir + viewDir);
    float spec = pow(max(dot(n, halfVec), 0.0), 36.0) * 0.32;

    vec4 texCol = uHasTexture > 0.5 ? texture2D(uTexture, vUv) : vec4(1.0);
    vec3 albedo = texCol.rgb * uBaseColor.rgb;
    vec3 lit = albedo * (0.34 + diff * 0.72 + fill) + vec3(spec) + vec3(0.85, 0.92, 1.0) * rim;
    gl_FragColor = vec4(clamp(lit, 0.0, 1.0), texCol.a * uBaseColor.a);
  }
`;

function compileShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) {
    return null;
  }
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export const GlbMeshViewer: React.FC<GlbMeshViewerProps> = ({
  glbUrl,
  posterUrl,
  productName = 'kreathief-3d-product',
  onCaptureToCanvas,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [mesh, setMesh] = useState<ParsedGlbMesh | null>(null);
  const [loadError, setLoadError] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [webglReady, setWebglReady] = useState<boolean>(true);
  const [autoSpin, setAutoSpin] = useState<boolean>(true);
  const [backdrop, setBackdrop] = useState<'dark' | 'light' | 'grid'>('dark');
  const [isRecording360, setIsRecording360] = useState<boolean>(false);

  const orbitRef = useRef({ yaw: 0.45, pitch: 0.18, distance: 3.1 });
  const dragRef = useRef<{ active: boolean; x: number; y: number; yaw: number; pitch: number }>({
    active: false,
    x: 0,
    y: 0,
    yaw: 0.45,
    pitch: 0.18,
  });
  const autoSpinRef = useRef<boolean>(autoSpin);
  autoSpinRef.current = autoSpin;

  // Fetch & parse binary .glb mesh
  useEffect(() => {
    let cancelled = false;
    if (!glbUrl?.trim()) {
      setMesh(null);
      return;
    }

    setIsLoading(true);
    setLoadError('');
    (async () => {
      try {
        const res = await fetch(glbUrl);
        if (!res.ok) {
          throw new Error(`Could not load 3D mesh (${res.status}).`);
        }
        const buf = await res.arrayBuffer();
        if (cancelled) {
          return;
        }
        const parsed = parseGlbBinary(buf);
        if (!cancelled) {
          setMesh(parsed);
        }
      } catch (err) {
        if (!cancelled) {
          setMesh(null);
          setLoadError(err instanceof Error ? err.message : 'Preview unavailable — download .glb to open locally.');
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [glbUrl]);

  // Mount WebGL studio orbit renderer for parsed mesh
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !mesh) {
      return;
    }

    let gl: WebGLRenderingContext | null = null;
    try {
      gl = canvas.getContext('webgl', {
        alpha: true,
        antialias: true,
        premultipliedAlpha: false,
        preserveDrawingBuffer: true,
      });
    } catch {
      gl = null;
    }

    if (!gl) {
      setWebglReady(false);
      return;
    }
    setWebglReady(true);

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SHADER);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SHADER);
    if (!vs || !fs) {
      setWebglReady(false);
      return;
    }

    const program = gl.createProgram();
    if (!program) {
      setWebglReady(false);
      return;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      setWebglReady(false);
      return;
    }

    // Enable 32-bit indices extension when available for dense Trellis/Hunyuan meshes (>65k verts)
    const uintExt = gl.getExtension('OES_element_index_uint');
    const useUint32 = Boolean(uintExt);
    const indexArray = useUint32 ? mesh.indices : new Uint16Array(mesh.indices.map((i) => Math.min(65535, i)));

    const posBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.positions, gl.STATIC_DRAW);

    const normBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.normals, gl.STATIC_DRAW);

    const uvBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.uvs || new Float32Array(mesh.vertexCount * 2), gl.STATIC_DRAW);

    const idxBuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indexArray, gl.STATIC_DRAW);

    const tex = gl.createTexture();
    let hasTexture = 0;
    let texObjectUrl: string | null = null;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));

    if (mesh.baseColorTextureBlob && mesh.uvs && typeof URL !== 'undefined') {
      texObjectUrl = URL.createObjectURL(mesh.baseColorTextureBlob);
      const img = new Image();
      img.onload = () => {
        if (!gl || !tex) {
          return;
        }
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        hasTexture = 1;
      };
      img.src = texObjectUrl;
    }

    const aPos = gl.getAttribLocation(program, 'aPosition');
    const aNorm = gl.getAttribLocation(program, 'aNormal');
    const aUv = gl.getAttribLocation(program, 'aUv');
    const uMvp = gl.getUniformLocation(program, 'uMvp');
    const uModel = gl.getUniformLocation(program, 'uModel');
    const uBaseColor = gl.getUniformLocation(program, 'uBaseColor');
    const uHasTexture = gl.getUniformLocation(program, 'uHasTexture');

    let rafId = 0;
    let lastTs = performance.now();

    const draw = (now: number) => {
      if (!gl || !canvas) {
        return;
      }
      const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;

      if (autoSpinRef.current && !dragRef.current.active) {
        orbitRef.current.yaw += dt * 0.72;
      }

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const rect = canvas.getBoundingClientRect();
      const targetW = Math.max(120, Math.round((rect.width || 320) * dpr));
      const targetH = Math.max(120, Math.round((rect.height || 240) * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);

      gl.useProgram(program);

      const { mvp, model } = buildOrbitMvpMatrices({
        yawRad: orbitRef.current.yaw,
        pitchRad: orbitRef.current.pitch,
        distance: orbitRef.current.distance,
        aspect: canvas.width / Math.max(1, canvas.height),
      });

      gl.uniformMatrix4fv(uMvp, false, mvp);
      gl.uniformMatrix4fv(uModel, false, model);
      gl.uniform4fv(uBaseColor, mesh.baseColorFactor);
      gl.uniform1f(uHasTexture, hasTexture);

      gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
      gl.enableVertexAttribArray(aNorm);
      gl.vertexAttribPointer(aNorm, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
      gl.enableVertexAttribArray(aUv);
      gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 0, 0);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
      gl.drawElements(gl.TRIANGLES, indexArray.length, useUint32 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, 0);

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafId);
      if (texObjectUrl) {
        URL.revokeObjectURL(texObjectUrl);
      }
      try {
        gl?.deleteBuffer(posBuf);
        gl?.deleteBuffer(normBuf);
        gl?.deleteBuffer(uvBuf);
        gl?.deleteBuffer(idxBuf);
        gl?.deleteTexture(tex);
        gl?.deleteProgram(program);
        gl?.deleteShader(vs);
        gl?.deleteShader(fs);
      } catch {
        // Ignore teardown errors
      }
    };
  }, [mesh]);

  const handleCaptureAngle = () => {
    if (!onCaptureToCanvas) {
      return;
    }
    const canvas = canvasRef.current;
    if (canvas && webglReady && mesh) {
      try {
        const pngUrl = canvas.toDataURL('image/png');
        if (pngUrl && pngUrl.startsWith('data:image/png')) {
          onCaptureToCanvas(pngUrl);
          return;
        }
      } catch {
        // Fallback to poster image if WebGL canvas readback blocked
      }
    }
    if (posterUrl) {
      onCaptureToCanvas(posterUrl);
    }
  };

  const backdropCls =
    backdrop === 'light'
      ? 'bg-gradient-to-b from-zinc-100 to-zinc-300'
      : backdrop === 'grid'
        ? 'bg-[radial-gradient(#ffffff14_1px,transparent_1px)] [background-size:14px_14px] bg-[#111113]'
        : 'bg-gradient-to-b from-[#17171a] via-[#111113] to-[#09090b]';

  const safeSlug = productName.replace(/[^a-z0-9-_]/gi, '-').toLowerCase() || 'kreathief-product-3d';

  return (
    <div
      data-testid="glb-mesh-viewer"
      className={`rounded-xl border border-white/[0.1] overflow-hidden bg-black/50 ${className}`}
    >
      {/* Interactive 3D Viewport */}
      <div className={`relative w-full h-56 select-none overflow-hidden ${backdropCls}`}>
        {isLoading ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-zinc-300 text-[10px] font-medium">
            <div className="w-5 h-5 border-2 border-zinc-200 border-t-transparent rounded-full animate-spin" />
            <span>Loading rotatable .glb mesh...</span>
          </div>
        ) : mesh && webglReady ? (
          <canvas
            ref={canvasRef}
            data-testid="glb-webgl-canvas"
            className="w-full h-full cursor-grab active:cursor-grabbing block"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              dragRef.current = {
                active: true,
                x: e.clientX,
                y: e.clientY,
                yaw: orbitRef.current.yaw,
                pitch: orbitRef.current.pitch,
              };
            }}
            onPointerMove={(e) => {
              if (!dragRef.current.active) {
                return;
              }
              const dx = e.clientX - dragRef.current.x;
              const dy = e.clientY - dragRef.current.y;
              orbitRef.current.yaw = dragRef.current.yaw + dx * 0.012;
              orbitRef.current.pitch = Math.max(-1.35, Math.min(1.35, dragRef.current.pitch + dy * 0.01));
            }}
            onPointerUp={() => {
              dragRef.current.active = false;
            }}
            onWheel={(e) => {
              e.preventDefault();
              orbitRef.current.distance = Math.max(1.7, Math.min(6.0, orbitRef.current.distance + e.deltaY * 0.002));
            }}
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center gap-2">
            {posterUrl && (
              <img src={posterUrl} alt="3D product preview" className="h-28 object-contain rounded shadow-lg" />
            )}
            <span className="text-[10px] font-medium text-zinc-300">
              {loadError || '3D .glb Mesh Ready for Download'}
            </span>
          </div>
        )}

        {/* Top-left telemetry pill */}
        <div className="absolute top-2 left-2 flex items-center gap-1.5 pointer-events-none">
          <span className="px-2 py-0.5 rounded bg-black/75 border border-white/[0.12] text-[9px] font-semibold text-zinc-200 uppercase tracking-wide">
            3D GLB
          </span>
          {mesh && (
            <span className="px-1.5 py-0.5 rounded bg-black/70 border border-white/10 text-[8px] font-mono text-zinc-400">
              {mesh.triangleCount.toLocaleString()} tris
            </span>
          )}
        </div>

        {/* Top-right viewport controls */}
        <div className="absolute top-2 right-2 flex items-center gap-1">
          <button
            type="button"
            onClick={() => setAutoSpin((s) => !s)}
            className={`px-1.5 py-0.5 rounded text-[8.5px] font-medium border cursor-pointer ${
              autoSpin ? 'bg-white text-zinc-950 border-white' : 'bg-black/70 border-white/15 text-zinc-300'
            }`}
            title="Toggle 360-degree auto-spin"
          >
            {autoSpin ? 'Spin On' : 'Paused'}
          </button>
          <button
            type="button"
            onClick={() => {
              orbitRef.current = { yaw: 0.45, pitch: 0.18, distance: 3.1 };
            }}
            className="px-1.5 py-0.5 rounded bg-black/70 hover:bg-black/90 border border-white/15 text-[8.5px] font-medium text-zinc-200 cursor-pointer"
            title="Reset 3D camera angle"
          >
            Reset
          </button>
          <button
            type="button"
            onClick={() => setBackdrop((b) => (b === 'dark' ? 'light' : b === 'light' ? 'grid' : 'dark'))}
            className="px-1.5 py-0.5 rounded bg-black/70 hover:bg-black/90 border border-white/15 text-[8.5px] font-medium text-zinc-200 capitalize cursor-pointer"
            title="Cycle studio backdrop"
          >
            {backdrop}
          </button>
        </div>

        {/* Bottom hint */}
        {mesh && webglReady && (
          <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between pointer-events-none">
            <span className="px-2 py-0.5 rounded bg-black/70 text-[8px] text-zinc-300">
              Drag to orbit 360 deg · Scroll to zoom
            </span>
            <div className="flex items-center gap-1 pointer-events-auto">
              <button
                type="button"
                aria-label="Zoom out 3D mesh"
                onClick={() => {
                  orbitRef.current.distance = Math.min(6, orbitRef.current.distance + 0.35);
                }}
                className="w-5 h-5 rounded bg-black/75 border border-white/15 text-white text-[10px] font-bold cursor-pointer"
              >
                -
              </button>
              <button
                type="button"
                aria-label="Zoom in 3D mesh"
                onClick={() => {
                  orbitRef.current.distance = Math.max(1.7, orbitRef.current.distance - 0.35);
                }}
                className="w-5 h-5 rounded bg-black/75 border border-white/15 text-white text-[10px] font-bold cursor-pointer"
              >
                +
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Action Footer: Download .glb + 5s 360 Video + Capture Current Angle to Canvas */}
      <div className="p-2 bg-black/60 border-t border-white/[0.08] grid grid-cols-3 gap-1.5">
        <button
          type="button"
          data-testid="download-glb-btn"
          onClick={() => downloadGlbFile(glbUrl, `${safeSlug}.glb`)}
          className="py-1.5 px-2 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-[10px] font-semibold flex items-center justify-center gap-1 cursor-pointer transition-colors"
        >
          <Icons.Download className="w-3 h-3" />
          <span>.GLB</span>
        </button>

        <button
          type="button"
          data-testid="export-glb-360-video-btn"
          disabled={!mesh || !webglReady || isRecording360}
          onClick={() => {
            const canvas = canvasRef.current;
            if (!canvas || !mesh || isRecording360 || typeof MediaRecorder === 'undefined') {
              return;
            }
            setIsRecording360(true);
            setAutoSpin(false);
            const stream = canvas.captureStream(30);
            const mime = MediaRecorder.isTypeSupported('video/mp4')
              ? 'video/mp4'
              : MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
                ? 'video/webm;codecs=vp9'
                : 'video/webm';
            const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 5_000_000 });
            const chunks: BlobPart[] = [];
            recorder.ondataavailable = (ev) => {
              if (ev.data.size > 0) {
                chunks.push(ev.data);
              }
            };
            const startYaw = orbitRef.current.yaw;
            const durationMs = 5000;
            const startTs = performance.now();
            recorder.onstop = () => {
              stream.getTracks().forEach((t) => t.stop());
              const blob = new Blob(chunks, { type: mime.split(';')[0] || 'video/webm' });
              const ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `${safeSlug}-360-turntable.${ext}`;
              a.click();
              window.setTimeout(() => URL.revokeObjectURL(url), 4000);
              setIsRecording360(false);
              setAutoSpin(true);
            };
            recorder.start();
            const tick = () => {
              const elapsed = performance.now() - startTs;
              const progress = Math.min(1, elapsed / durationMs);
              orbitRef.current.yaw = startYaw + progress * Math.PI * 2;
              if (progress < 1) {
                requestAnimationFrame(tick);
              } else if (recorder.state !== 'inactive') {
                recorder.stop();
              }
            };
            requestAnimationFrame(tick);
          }}
          className="py-1.5 px-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/35 text-emerald-200 text-[10px] font-semibold flex items-center justify-center gap-1 cursor-pointer transition-colors disabled:opacity-35"
          title="Record 5-second 360-degree spinning showcase video"
        >
          <Icons.Film className="w-3 h-3" />
          <span>{isRecording360 ? 'Rec 5s...' : '360° Vid'}</span>
        </button>

        {onCaptureToCanvas && (
          <button
            type="button"
            data-testid="capture-3d-angle-btn"
            onClick={handleCaptureAngle}
            className="py-1.5 px-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-zinc-100 text-[10px] font-medium flex items-center justify-center gap-1 cursor-pointer transition-colors"
          >
            <Icons.Image className="w-3 h-3" />
            <span>Stamp</span>
          </button>
        )}
      </div>
    </div>
  );
};
