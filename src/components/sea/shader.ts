/**
 * 바다 한 장면을 그리는 셰이더(WebGL2).
 *  - 수면(T): 포뇨강사가 물속에서 올려다보고 찍은 실제 영상. 머리 위에 펼친 넓은 천장으로 두고,
 *    카메라가 내려가면 원근으로 멀어지며 물이 빛을 먹는 만큼 푸르고 어두워진다.
 *  - 바닥(B): 같은 바다의 실제 바닥 사진. 마지막 구역에서 아래로부터 떠오른다.
 * 영상을 갈아 끼우는 곳이 없다. 바뀌는 것은 카메라 자리(d·h·pitch)뿐이다.
 */
export const VERTEX = `#version 300 es
in vec2 a;out vec2 q;void main(){q=a;gl_Position=vec4(a,0.,1.);}`;

export const FRAGMENT = `#version 300 es
precision highp float;
in vec2 q;out vec4 o;
uniform sampler2D T,P,B;uniform vec2 R;uniform float t,d,h,pitch,floorY,hasB,rot,own,still,sway;
const float F=1.7320508;
// 물이 빛을 먹는 정도 — 붉은빛부터 사라진다
const vec3 K=vec3(.30,.098,.070);
float hash(vec2 p){vec3 r=fract(vec3(p.xyx)*.1031);r+=dot(r,r.yzx+33.33);return fract((r.x+r.y)*r.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
vec3 water(float d,float up){
  vec3 a=vec3(.10,.38,.52),b=vec3(.020,.245,.42),c=vec3(.012,.140,.32),e=vec3(.008,.085,.225),g=vec3(.006,.060,.165);
  vec3 m=d<.14?mix(a,b,d/.14):d<.42?mix(b,c,(d-.14)/.28):d<.74?mix(c,e,(d-.42)/.32):mix(e,g,(d-.74)/.26);
  return m*mix(.36,1.5,smoothstep(-.9,1.,up));
}
// still: 영상 없이 사진 한 장일 때 — 조각을 천천히 흔들어 물결이 살아 있게 한다
// 수면의 잔물결을 조각마다 다른 자리·방향에서 가져와 되풀이가 안 보이게 잇는다
vec3 ripple(vec2 p,float lod){
  vec2 g=p*.62,i=floor(g),f=fract(g);vec2 w=smoothstep(.12,.88,f);vec3 s=vec3(0);
  for(int k=0;k<4;k++){vec2 c=vec2(k&1,k>>1),id=i+c;float r=hash(id),a=r*6.2832,cs=cos(a),sn=sin(a);
    vec2 z=(f-c)*.118;z=mat2(cs,-sn,sn,cs)*z;vec2 u=vec2(.80,.30)+(vec2(hash(id+7.7),hash(id+3.1))-.5)*vec2(.12,.20)+z*vec2(1.,1.6);
    float m=(c.x>.5?w.x:1.-w.x)*(c.y>.5?w.y:1.-w.y);vec3 a0,b0;if(still>.5){u+=vec2(sin(t*.11+r*6.),cos(t*.09+r*4.))*.012;a0=textureLod(P,u,lod).rgb;b0=textureLod(P,u,6.).rgb;}else{a0=textureLod(T,u,lod).rgb;b0=textureLod(T,u,6.).rgb;}s+=(a0-b0)*m;}
  return s*1.5;
}
vec3 surf(vec2 p,float lod,float asp){
  // 첫 화면 구도: 수영하는 사람이 제목에 가리지 않게 넓은 화면은 좌우를 뒤집고, 조금 당겨 위로 올린다.
  // 바다가 그려지기 전에 보이는 사진(site.css .sea-top::before)도 같은 구도로 맞춰 둔다
  float sc=max(1.,rot>.5?asp/.5625:asp/1.7778)*(own>.5?1.02:1.14);
  vec2 x=vec2(p.x,-p.y-(own>.5?0.:.11))/sc;
  if(rot>.5)x=vec2(-x.y,x.x);else if(own<.5)x.x=-x.x+.30;
  vec2 u=.5+x/vec2(3.5556,2.),v=clamp(u,.10,.90);
  vec2 e=smoothstep(vec2(-.02),vec2(.16),min(u,1.-u));float in_=e.x*e.y;
  float far=smoothstep(.02,.42,length(u-v));
  vec3 lo=mix(textureLod(T,v,5.5).rgb,textureLod(T,vec2(.5),9.).rgb*vec3(.8,1.02,1.1),far);
  vec3 f=in_<.999?lo+ripple(p,lod):lo;
  return mix(f,textureLod(T,clamp(u,.002,.998),lod).rgb,in_);
}
void main(){
  float asp=R.x/R.y;vec2 s=q*vec2(asp,1.);float in_=smoothstep(0.,.1,d);
  float ro=sin(t*.23)*.014*in_*sway,pi=pitch+sin(t*.31)*.014*in_*sway;
  s=mat2(cos(ro),-sin(ro),sin(ro),cos(ro))*s;
  float sp=sin(pi),cp=cos(pi),j=hash(gl_FragCoord.xy);
  vec3 r=normalize(vec3(s.x,F*sp+s.y*cp,F*cp-s.y*sp));
  vec3 fog=water(d,r.y),c=fog;
  // 해가 있는 쪽 — 내려갈수록 작고 흐려진다
  vec3 sun=normalize(vec3(.34,1.,.62));float sd=max(dot(r,sun),0.);
  if(r.y>.02){
    float L=h/r.y;vec2 p=r.xz*L;
    float lod=clamp(log2(L/F)-.2,0.,5.);
    vec3 w=surf(p,lod,asp);
    float g=smoothstep(2.2,7.,L);
    // 멀어질수록 잔물결의 밝은 곳만 빛으로 남는다
    float lum=dot(w,vec3(.25,.5,.25));
    vec3 at=exp(-K*max(L-F,0.)*mix(1.,.55,d));
    vec3 lit=fog+vec3(.46,.86,.98)*smoothstep(.30,.92,lum)*at*mix(.55,1.25,pow(sd,6.));
    c=mix(w,lit,g);
    c=mix(c,fog,(1.-smoothstep(.02,.16,r.y))*g);
  }
  float glow=exp(-d*3.1);
  c+=(pow(sd,18.)*vec3(.42,.50,.46)+pow(sd,5.)*vec3(.03,.09,.10))*glow*smoothstep(.02,.16,d);
  // 빛줄기 — 물결 사이로 떨어져 흔들린다
  float sh=0.,wt=0.;
  for(int i=0;i<8;i++){float z=(float(i)+.2+j*.6)*1.1+1.;vec3 pos=r*z;float up=h*.6+3.-pos.y;vec2 p=pos.xz-sun.xz*up*.9;
    float l=noise(p*.85+vec2(t*.05,0.))*.65+noise(p*2.3-vec2(0.,t*.09))*.35,a=exp(-z*.18);sh+=smoothstep(.50,.80,l)*a;wt+=a;}
  c+=sh/wt*vec3(.06,.20,.25)*smoothstep(.04,.18,d)*(1.-smoothstep(.45,1.,d)*.82)*smoothstep(-.7,.55,r.y);
  // 바닥 — 끝에 닿으면 아래에서 떠오른다
  if(hasB>.5&&floorY>-1.25){
    float W=max(asp*1.04,1.40),v=.804+(s.y-floorY)*1.0909/W;
    if(v<.99&&v>0.){vec3 b=texture(B,vec2(clamp(.5+s.x/(2.*W),.002,.998),v)).rgb;
      float near=smoothstep(.786,.02,v);vec3 lit=(b*b*1.25+b*.42)*vec3(.27,.66,.92)+vec3(.0,.012,.026);
      c=mix(c,mix(fog,lit,.30+.62*near),1.-smoothstep(.687,.859,v));}
  }
  c=max(c,0.);c=mix(c,c/(1.+max(c-.70,0.)*.55),smoothstep(0.,.12,d));c+=(j-.5)*.012;o=vec4(max(c,0.),1.);
}`;
