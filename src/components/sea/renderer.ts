import { FRAGMENT, VERTEX } from './shader';

export type SeaFrame = {
  time: number;
  depth: number;
  height: number;
  pitch: number;
  floor: number;
  sway: number;
};

export type SeaRenderer = {
  draw(frame: SeaFrame): void;
  /** 수면 그림 바꾸기 — own: 어드민이 올린 첫 화면 사진·영상 */
  setSurface(source: TexImageSource, own: boolean): void;
  setFloor(source: TexImageSource): void;
};

const UNIFORMS = ['R', 't', 'd', 'h', 'pitch', 'floorY', 'hasB', 'rot', 'own', 'still', 'sway', 'T', 'P', 'B'] as const;

/** 화면에 그릴 점의 수 상한 — 물은 부드러워서 이 정도면 충분하고 휴대폰이 뜨거워지지 않는다. */
const MAX_PIXELS = 1.3e6;

/** WebGL2 를 못 쓰면 null — 뒤에 깔린 CSS 바다가 그대로 보인다. */
export function createSeaRenderer(canvas: HTMLCanvasElement, poster: TexImageSource): SeaRenderer | null {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) return null;

  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  };
  const program = gl.createProgram()!;
  gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    if (process.env.NODE_ENV !== 'production') console.warn(gl.getProgramInfoLog(program));
    return null;
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const attr = gl.getAttribLocation(program, 'a');
  gl.enableVertexAttribArray(attr);
  gl.vertexAttribPointer(attr, 2, gl.FLOAT, false, 0, 0);
  const u = Object.fromEntries(UNIFORMS.map((n) => [n, gl.getUniformLocation(program, n)])) as Record<
    (typeof UNIFORMS)[number],
    WebGLUniformLocation | null
  >;

  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  const upload = (unit: number, source: TexImageSource) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
  };
  for (let unit = 0; unit < 3; unit++) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([20, 90, 130]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
  }
  gl.uniform1i(u.T, 0);
  gl.uniform1i(u.P, 1);
  gl.uniform1i(u.B, 2);
  upload(0, poster);
  upload(1, poster);

  let own = 0;
  let still = 1;
  let hasFloor = 0;

  return {
    setSurface(source, isOwn) {
      own = isOwn ? 1 : 0;
      still = isOwn || !(source instanceof HTMLVideoElement) ? 1 : 0;
      upload(0, source);
    },
    setFloor(source) {
      hasFloor = 1;
      upload(2, source);
    },
    draw(f) {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (!w || !h) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(MAX_PIXELS / (w * h)));
      const pw = Math.round(w * ratio);
      const ph = Math.round(h * ratio);
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw;
        canvas.height = ph;
      }
      gl.viewport(0, 0, pw, ph);
      gl.uniform2f(u.R, pw, ph);
      gl.uniform1f(u.t, f.time);
      gl.uniform1f(u.d, f.depth);
      gl.uniform1f(u.h, f.height);
      gl.uniform1f(u.pitch, f.pitch);
      gl.uniform1f(u.floorY, f.floor);
      gl.uniform1f(u.hasB, hasFloor);
      gl.uniform1f(u.own, own);
      gl.uniform1f(u.still, still);
      gl.uniform1f(u.sway, f.sway);
      // 세로 화면(휴대폰)은 수면 영상을 옆으로 돌려 화면 가득 또렷하게 쓴다(올려다볼 때는 위아래가 없다).
      // 어드민이 올린 사진·영상은 위아래가 있으니 돌리지 않는다.
      gl.uniform1f(u.rot, w < h && !own ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  };
}
