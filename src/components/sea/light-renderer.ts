import { BAKED_COUNT } from '@/lib/sea-depth';
import type { Picture } from './load-picture';
import type { SeaRenderer } from './renderer';
import { VERTEX } from './shader';

/**
 * 휴대폰용 바다 — PC 의 바다(shader.ts)를 깊이마다 미리 그려 둔 그림 두 장을 이어 붙이고 물결만 살짝 흔든다.
 * 같은 장면이면서 한 점을 그리는 계산이 수십 분의 일이라, 스크롤과 거북이 영상이 밀리지 않는다.
 */
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 q;out vec4 o;
uniform sampler2D A,C,B;uniform float asp,t,k,d,floorY,hasB,sway;
float hash(vec2 p){vec3 r=fract(vec3(p.xyx)*.1031);r+=dot(r,r.yzx+33.33);return fract((r.x+r.y)*r.z);}
void main(){
  const float b=540./1168.;
  vec2 u=q*.5*(asp<b?vec2(asp/b,1.):vec2(1.,b/asp));
  float near=1.-smoothstep(0.,.5,d);
  vec2 w=vec2(sin(u.y*23.+t*.9)+sin(u.y*9.-t*.55+u.x*8.),cos(u.x*19.+t*.7)+sin(u.y*14.+t*.6));
  u=clamp(.5+u*.985+w*vec2(.0042,.0034)*mix(.45,1.,near)*sway,.002,.998);
  vec2 p=vec2(u.x,1.-u.y); // 그림은 위아래를 뒤집지 않고 올린다(뒤집기는 화면을 멈추고 한다)
  vec3 c=mix(texture(A,p).rgb,texture(C,p).rgb,k);
  c*=1.+.06*sway*(1.-d)*sin(u.x*9.+u.y*3.+t*.4)*u.y;
  if(hasB>.5&&floorY>-1.25){
    vec2 s=q*vec2(asp,1.);float W=max(asp*1.04,1.40),v=.804+(s.y-floorY)*1.0909/W;
    if(v<.99&&v>0.){vec3 g=texture(B,vec2(clamp(.5+s.x/(2.*W),.002,.998),1.-v)).rgb;
      vec3 lit=(g*g*1.25+g*.42)*vec3(.27,.66,.92)+vec3(.0,.012,.026);
      c=mix(c,mix(c,lit,.30+.62*smoothstep(.786,.02,v)),1.-smoothstep(.687,.859,v));}
  }
  o=vec4(c+(hash(gl_FragCoord.xy)-.5)*.012,1.);
}`;

const UNIFORMS = ['A', 'C', 'B', 'asp', 't', 'k', 'd', 'floorY', 'hasB', 'sway'] as const;

export function createLightSea(canvas: HTMLCanvasElement, loadPicture: (src: string) => Promise<Picture>): SeaRenderer | null {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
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
  gl.uniform1i(u.A, 0);
  gl.uniform1i(u.C, 1);
  gl.uniform1i(u.B, 2);

  const texture = (source: TexImageSource) => {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE3); // 그리고 있는 그림 자리는 건드리지 않는다
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  };
  const frames: (WebGLTexture | null)[] = Array(BAKED_COUNT).fill(null);
  const asked = new Set<number>();
  const ask = (i: number) => {
    if (i < 0 || i >= BAKED_COUNT || asked.has(i)) return;
    asked.add(i);
    loadPicture(`/sea/depth/depth-${i}.webp`)
      .then((picture) => (frames[i] = texture(picture)))
      .catch(() => asked.delete(i));
  };
  /** 아직 안 온 그림은 가장 가까운 것으로 대신한다 */
  const nearest = (i: number) => {
    for (let n = 0; n < BAKED_COUNT; n++) for (const j of [i - n, i + n]) if (frames[j]) return frames[j];
    return null;
  };
  const bind = (unit: number, tex: WebGLTexture | null) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
  };
  let floor: WebGLTexture | null = null;

  return {
    setFloor(source) {
      floor = texture(source);
      bind(2, floor);
    },
    draw(f) {
      const lo = Math.min(BAKED_COUNT - 1, Math.floor(f.stop));
      for (let i = lo - 1; i <= lo + 3; i++) ask(i); // 지금 깊이와 바로 다음 깊이만 받는다
      const a = nearest(lo);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (!a || !w || !h) return false;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
      bind(0, a);
      bind(1, nearest(Math.min(BAKED_COUNT - 1, lo + 1)));
      gl.uniform1f(u.asp, w / h);
      gl.uniform1f(u.t, f.time % 628);
      gl.uniform1f(u.k, f.stop - lo);
      gl.uniform1f(u.d, f.depth);
      gl.uniform1f(u.floorY, f.floor);
      gl.uniform1f(u.hasB, floor ? 1 : 0);
      gl.uniform1f(u.sway, f.sway);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return true;
    }
  };
}
