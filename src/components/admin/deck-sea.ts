/**
 * 어드민 위쪽 바다 — 실제 배에서 찍은 치비시 앞바다 사진(2026-08-16 투어 영상)을 물결만 살아 움직이게 그린다.
 * 난간 아래로는 물에 비친 햇빛이 갑판에 어른거린다(글씨 뒤, 위쪽에만).
 */
const VERTEX = `#version 300 es
in vec2 a;out vec2 q;void main(){q=a*.5+.5;gl_Position=vec4(a,0.,1.);}`;

// pic: 사진 · hy: 사진 속 수평선(위에서 0~1) · box: 화면 바다 칸에 보이는 사진 범위(x0,y0,x1,y1) · rail: 바다 칸이 끝나는 높이(위에서 0~1)
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 q;out vec4 o;
uniform sampler2D pic;uniform vec4 box;uniform vec2 px;uniform float hy,rail,t;
float hash(vec2 p){vec3 r=fract(vec3(p.xyx)*.1031);r+=dot(r,r.yzx+33.33);return fract((r.x+r.y)*r.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
// 물에 비친 햇빛 그물 — 두 겹을 겹쳐 가는 줄만 남긴다
float net(vec2 p){float s=0.,k=1.;
  for(int i=0;i<2;i++){vec2 w=vec2(noise(p*1.3+t*.16+float(i)*7.),noise(p*1.3-t*.13+31.));
    float n=noise(p*2.1+w*2.2+t*.1);s+=k*pow(1.-abs(n*2.-1.),7.);p=p*1.55+4.;k*=.6;}
  return s;}
void main(){
  float y=1.-q.y;
  if(y>rail){
    float d=(y-rail)*px.y;                       // 난간에서 내려온 거리(화면 점)
    vec2 p=vec2(q.x*px.x,d*1.7)/150.;
    float fade=exp(-d/70.)*smoothstep(0.,10.,d);
    float l=net(p)*fade*.85;
    o=vec4(vec3(1.)*l,l);return;
  }
  vec2 u=vec2(mix(box.x,box.z,q.x),mix(box.y,box.w,y/rail));
  float d=max(0.,(u.y-hy)/(1.-hy));             // 수평선 0 → 발밑 1
  float glint=0.;
  if(d>0.){
    float far=1./(d+.05);
    vec2 w=vec2((u.x-.5)*far*7.,far*5.);         // 멀수록 촘촘한 물결
    float a=noise(w*vec2(1.,1.6)+vec2(t*.22,t*.75)),b=noise(w*vec2(2.3,3.1)-vec2(t*.3,-t*1.1));
    float amp=smoothstep(.02,.2,d)*(.0035+.010*d);
    u+=vec2(a-.5,(b-.5)*.8+(a-.5)*.7)*amp*vec2(1.,1.5);
    float s=noise(w*vec2(9.,13.)+vec2(t*1.3,-t*1.9))*noise(w*vec2(5.,17.)-vec2(t*.9,t*1.4));
    float path=exp(-pow((u.x-.60)*3.4,2.));      // 해가 비치는 길
    glint=smoothstep(.62,.86,s)*smoothstep(.015,.16,d)*(.25+.75*path);
  }
  vec3 c=texture(pic,u).rgb;
  c=mix(vec3(dot(c,vec3(.299,.587,.114))),c,1.22); // 한낮의 물빛 — 뒤에 깔린 그림의 saturate(1.22)와 같은 값
  c+=glint*vec3(1.,.98,.92)*.9;
  o=vec4(min(c,1.),1.);
}`;

export type DeckSea = { size(w: number, h: number, railPx: number, sea: HTMLElement): void; draw(seconds: number): void; end(): void };

/** 사진에서 수평선이 놓인 높이(위에서) */
const HORIZON = 0.324;

export function createDeckSea(canvas: HTMLCanvasElement, picture: ImageBitmap): DeckSea | null {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'low-power' });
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
  const at = (name: string) => gl.getUniformLocation(program, name);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const)
    gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.uniform1f(at('hy'), HORIZON);
  const [box, px, rail, t] = ['box', 'px', 'rail', 't'].map(at);

  return {
    /** 사진 자르는 법은 뒤에 깔린 그림(object-fit: cover, object-position)과 똑같이 — 그림에서 바다로 바뀔 때 튀지 않게 */
    size(w, h, railPx, sea) {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
      const [ox, oy] = getComputedStyle(sea).objectPosition.split(' ').map((v) => parseFloat(v) / 100);
      const scale = Math.max(w / picture.width, railPx / picture.height);
      const vw = w / scale / picture.width;
      const vh = railPx / scale / picture.height;
      gl.uniform4f(box, (1 - vw) * ox, (1 - vh) * oy, (1 - vw) * ox + vw, (1 - vh) * oy + vh);
      gl.uniform2f(px, w, h);
      gl.uniform1f(rail, railPx / h);
    },
    draw(seconds) {
      gl.uniform1f(t, seconds);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    end() {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  };
}
