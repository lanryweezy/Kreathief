/**
 * WebGL2/WebGL1 Cinema Post-Processing Shader Engine
 * Real-time GPU kernels (backwards-compatible with WebGL1 + Canvas2D fallback):
 *   - RGB Chromatic Aberration
 *   - VHS / CRT Tracking & Scanlines
 *   - ACES RRT/ODT Filmic Tone Mapping (Narkowicz fitted curve)
 *   - Animated Hash Film Grain
 *   - Sobel Pseudo-Normal Directional Relighting
 */

export interface ShaderPostProcessOptions {
  aberrationIntensity?: number; // 0.0 to 1.0
  vhsIntensity?: number; // 0.0 to 1.0
  acesIntensity?: number; // 0.0 to 1.0
  grainIntensity?: number; // 0.0 to 1.0
  relightIntensity?: number; // 0.0 to 1.0
  lightDir?: [number, number, number]; // Normalized XYZ directional light
}

/** Pure CPU ACES RRT/ODT filmic tone-mapping curve (Canvas2D fallback & unit testing). */
export function applyAcesFilmicChannel(x: number): number {
  const clamped = Math.max(0, x);
  const num = clamped * (2.51 * clamped + 0.03);
  const den = clamped * (2.43 * clamped + 0.59) + 0.14;
  return Math.max(0, Math.min(1, num / den));
}

const VERTEX_SHADER = `
  attribute vec2 a_position;
  attribute vec2 a_texCoord;
  varying vec2 v_texCoord;
  
  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
    v_texCoord = a_texCoord;
  }
`;

const FRAGMENT_SHADER = `
  precision mediump float;

  varying vec2 v_texCoord;
  uniform sampler2D u_image;
  uniform float u_time;
  uniform vec2 u_texelSize;
  uniform float u_aberrationIntensity; // 0.0 to 1.0
  uniform float u_vhsIntensity;        // 0.0 to 1.0
  uniform float u_acesIntensity;       // 0.0 to 1.0
  uniform float u_grainIntensity;      // 0.0 to 1.0
  uniform float u_relightIntensity;    // 0.0 to 1.0
  uniform vec3 u_lightDir;

  float rand(vec2 co) {
    return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
  }

  float luma709(vec3 c) {
    return dot(c, vec3(0.2126, 0.7152, 0.0722));
  }

  vec3 acesFilm(vec3 x) {
    const float a = 2.51;
    const float b = 0.03;
    const float c = 2.43;
    const float d = 0.59;
    const float e = 0.14;
    return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
  }

  void main() {
    vec2 uv = v_texCoord;

    // --- VHS / CRT Distortion ---
    if (u_vhsIntensity > 0.0) {
      float trackingY = mod(u_time * 0.5, 1.0);
      if (abs(uv.y - trackingY) < 0.05) {
        uv.x += sin(uv.y * 100.0 + u_time * 10.0) * 0.02 * u_vhsIntensity;
      }

      vec2 crtUV = uv * 2.0 - 1.0;
      crtUV *= 1.0 + crtUV.x * crtUV.x * crtUV.y * crtUV.y * 0.15 * u_vhsIntensity;
      uv = crtUV * 0.5 + 0.5;
    }

    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
      gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
      return;
    }

    // --- Chromatic Aberration (RGB Split) ---
    float aberrationOffset = u_aberrationIntensity * 0.05;
    vec4 colorRed = texture2D(u_image, vec2(uv.x + aberrationOffset, uv.y));
    vec4 colorGreen = texture2D(u_image, uv);
    vec4 colorBlue = texture2D(u_image, vec2(uv.x - aberrationOffset, uv.y));
    vec4 baseColor = vec4(colorRed.r, colorGreen.g, colorBlue.b, colorGreen.a);

    // --- Sobel Pseudo-Normal Directional Relighting ---
    if (u_relightIntensity > 0.0) {
      float lTL = luma709(texture2D(u_image, uv + vec2(-u_texelSize.x, -u_texelSize.y)).rgb);
      float lTC = luma709(texture2D(u_image, uv + vec2(0.0, -u_texelSize.y)).rgb);
      float lTR = luma709(texture2D(u_image, uv + vec2(u_texelSize.x, -u_texelSize.y)).rgb);
      float lML = luma709(texture2D(u_image, uv + vec2(-u_texelSize.x, 0.0)).rgb);
      float lMR = luma709(texture2D(u_image, uv + vec2(u_texelSize.x, 0.0)).rgb);
      float lBL = luma709(texture2D(u_image, uv + vec2(-u_texelSize.x, u_texelSize.y)).rgb);
      float lBC = luma709(texture2D(u_image, uv + vec2(0.0, u_texelSize.y)).rgb);
      float lBR = luma709(texture2D(u_image, uv + vec2(u_texelSize.x, u_texelSize.y)).rgb);

      float gx = (lTR + 2.0 * lMR + lBR) - (lTL + 2.0 * lML + lBL);
      float gy = (lBL + 2.0 * lBC + lBR) - (lTL + 2.0 * lTC + lTR);
      vec3 normal = normalize(vec3(-gx * 2.5, -gy * 2.5, 1.0));
      float ndl = max(dot(normal, normalize(u_lightDir)), 0.0);
      vec3 lit = baseColor.rgb * (0.65 + 0.7 * ndl);
      baseColor.rgb = mix(baseColor.rgb, lit, u_relightIntensity);
    }

    // --- ACES Filmic Tone Mapping ---
    if (u_acesIntensity > 0.0) {
      baseColor.rgb = mix(baseColor.rgb, acesFilm(baseColor.rgb * 1.15), u_acesIntensity);
    }

    // --- Scanlines & VHS Noise ---
    if (u_vhsIntensity > 0.0) {
      float scanline = sin(uv.y * 800.0) * 0.04 * u_vhsIntensity;
      baseColor.rgb -= scanline;
      float noise = (rand(uv * u_time) - 0.5) * 0.1 * u_vhsIntensity;
      baseColor.rgb += noise;
    }

    // --- Animated Hash Film Grain ---
    if (u_grainIntensity > 0.0) {
      float grain = (rand(uv * (1.0 + fract(u_time) * 97.3)) - 0.5) * 0.16 * u_grainIntensity;
      baseColor.rgb = clamp(baseColor.rgb + grain, 0.0, 1.0);
    }

    gl_FragColor = baseColor;
  }
`;

export class ShaderPostProcessor {
  private canvas: HTMLCanvasElement;
  private gl: WebGLRenderingContext;
  private program: WebGLProgram;

  private positionBuffer: WebGLBuffer;
  private texCoordBuffer: WebGLBuffer;
  private texture: WebGLTexture;

  // Uniform locations
  private timeLocation: WebGLUniformLocation | null;
  private texelSizeLocation: WebGLUniformLocation | null;
  private aberrationLocation: WebGLUniformLocation | null;
  private vhsLocation: WebGLUniformLocation | null;
  private acesLocation: WebGLUniformLocation | null;
  private grainLocation: WebGLUniformLocation | null;
  private relightLocation: WebGLUniformLocation | null;
  private lightDirLocation: WebGLUniformLocation | null;

  constructor(width: number, height: number) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = width;
    this.canvas.height = height;

    const gl = this.canvas.getContext('webgl2') || this.canvas.getContext('webgl');
    if (!gl) {
      throw new Error('WebGL not supported');
    }
    this.gl = gl;

    this.program = this.createProgram(VERTEX_SHADER, FRAGMENT_SHADER);
    this.gl.useProgram(this.program);

    // Setup Geometry (Full-screen quad)
    const positions = new Float32Array([-1.0, -1.0, 1.0, -1.0, -1.0, 1.0, -1.0, 1.0, 1.0, -1.0, 1.0, 1.0]);
    this.positionBuffer = this.gl.createBuffer()!;
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.positionBuffer);
    this.gl.bufferData(this.gl.ARRAY_BUFFER, positions, this.gl.STATIC_DRAW);

    // Setup Texture Coordinates (Flipped Y for WebGL vs Canvas2D mismatch)
    const texCoords = new Float32Array([0.0, 1.0, 1.0, 1.0, 0.0, 0.0, 0.0, 0.0, 1.0, 1.0, 1.0, 0.0]);
    this.texCoordBuffer = this.gl.createBuffer()!;
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.texCoordBuffer);
    this.gl.bufferData(this.gl.ARRAY_BUFFER, texCoords, this.gl.STATIC_DRAW);

    // Setup Texture
    this.texture = this.gl.createTexture()!;
    this.gl.bindTexture(this.gl.TEXTURE_2D, this.texture);
    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_WRAP_S, this.gl.CLAMP_TO_EDGE);
    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_WRAP_T, this.gl.CLAMP_TO_EDGE);
    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_MIN_FILTER, this.gl.LINEAR);
    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_MAG_FILTER, this.gl.LINEAR);

    // Uniform mapping
    this.timeLocation = this.gl.getUniformLocation(this.program, 'u_time');
    this.texelSizeLocation = this.gl.getUniformLocation(this.program, 'u_texelSize');
    this.aberrationLocation = this.gl.getUniformLocation(this.program, 'u_aberrationIntensity');
    this.vhsLocation = this.gl.getUniformLocation(this.program, 'u_vhsIntensity');
    this.acesLocation = this.gl.getUniformLocation(this.program, 'u_acesIntensity');
    this.grainLocation = this.gl.getUniformLocation(this.program, 'u_grainIntensity');
    this.relightLocation = this.gl.getUniformLocation(this.program, 'u_relightIntensity');
    this.lightDirLocation = this.gl.getUniformLocation(this.program, 'u_lightDir');
  }

  public getOutputCanvas(): HTMLCanvasElement {
    return this.canvas;
  }

  /**
   * Reads the 2D canvas frame, applies cinema GPU kernels, and renders to the WebGL canvas.
   */
  public renderFrame(
    sourceCanvas: HTMLCanvasElement | HTMLImageElement,
    time: number,
    aberrationIntensity: number,
    vhsIntensity: number,
    extras: ShaderPostProcessOptions = {}
  ) {
    const gl = this.gl;

    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sourceCanvas);

    gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.useProgram(this.program);

    const lightDir = extras.lightDir || [-0.45, 0.35, 0.82];
    gl.uniform1f(this.timeLocation, time);
    gl.uniform2f(this.texelSizeLocation, 1 / Math.max(1, gl.canvas.width), 1 / Math.max(1, gl.canvas.height));
    gl.uniform1f(this.aberrationLocation, extras.aberrationIntensity ?? aberrationIntensity);
    gl.uniform1f(this.vhsLocation, extras.vhsIntensity ?? vhsIntensity);
    gl.uniform1f(this.acesLocation, extras.acesIntensity ?? 0);
    gl.uniform1f(this.grainLocation, extras.grainIntensity ?? 0);
    gl.uniform1f(this.relightLocation, extras.relightIntensity ?? 0);
    gl.uniform3f(this.lightDirLocation, lightDir[0], lightDir[1], lightDir[2]);

    // Bind Vertices
    const positionLocation = gl.getAttribLocation(this.program, 'a_position');
    gl.enableVertexAttribArray(positionLocation);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.positionBuffer);
    gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0);

    // Bind Texture Coords
    const texCoordLocation = gl.getAttribLocation(this.program, 'a_texCoord');
    gl.enableVertexAttribArray(texCoordLocation);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.texCoordBuffer);
    gl.vertexAttribPointer(texCoordLocation, 2, gl.FLOAT, false, 0, 0);

    // Draw Quad
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  private createShader(type: number, source: string): WebGLShader {
    const shader = this.gl.createShader(type);
    if (!shader) {
      throw new Error('Shader creation failed');
    }
    this.gl.shaderSource(shader, source);
    this.gl.compileShader(shader);
    if (!this.gl.getShaderParameter(shader, this.gl.COMPILE_STATUS)) {
      console.error(this.gl.getShaderInfoLog(shader));
      this.gl.deleteShader(shader);
      throw new Error('Shader compilation error');
    }
    return shader;
  }

  private createProgram(vsSource: string, fsSource: string): WebGLProgram {
    const vertexShader = this.createShader(this.gl.VERTEX_SHADER, vsSource);
    const fragmentShader = this.createShader(this.gl.FRAGMENT_SHADER, fsSource);

    const program = this.gl.createProgram();
    if (!program) {
      throw new Error('Program creation failed');
    }

    this.gl.attachShader(program, vertexShader);
    this.gl.attachShader(program, fragmentShader);
    this.gl.linkProgram(program);

    if (!this.gl.getProgramParameter(program, this.gl.LINK_STATUS)) {
      console.error(this.gl.getProgramInfoLog(program));
      throw new Error('Program link error');
    }
    return program;
  }
}
