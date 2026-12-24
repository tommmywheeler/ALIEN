// Shared look: palette, GLSL helpers, shadow maps and the ink-line pass.
import * as T from 'three';
T.ColorManagement.enabled = false;           // colours below are written exactly as they appear on screen

export const hex = h => new T.Vector3((h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255);
export const SUN = new T.Vector3(.80, .40, -.42).normalize();

export const U = {                            // uniforms every material shares
  uTime: { value: 0 }, uSun: { value: SUN }, uPx: { value: 1 },
  uS0: { value: null }, uS1: { value: null }, uM0: { value: new T.Matrix4() }, uM1: { value: new T.Matrix4() },
  uDune: { value: null },
};

// ---- dune height: the same formula runs in JS (walking) and GLSL (drawing); change both or neither ----
// duneG in the GLSL is the same thing with its slope worked out by hand, so the sand shader needs one call, not four.
const W = [-.95, .3122], P = [.3122, .95], S = Math.sin;
const REPOSE = 1.7;                           // a slip face is this many times wider than it is tall
const prof = (f, w) => { if (f <= 1 - w) { const x = f / (1 - w); return x * x * (1.5 - .5 * x); } const x = (1 - f) / w; return 1.15 * x * x / (x + .15); };
const ease = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
function local(x, z) {                        // hand-placed ground round the crash site
  let h = 0;
  let k = Math.max(0, 1 - ((x - 3) / 42) ** 2);          // the rise the player starts on
  if (z > -4 && z < 52) h += 3.8 * k * k * ease((z + 4) / 10) * (1 - ease((z - 14) / 38));
  const t = (z + 135) / 118;                              // the big S-shaped dune
  if (t > 0 && t < 1) {
    const B = 4 * t * (1 - t), H = 8.4 * B * (.4 + .6 * B), u = x - (38 - 20 * Math.cos((z + 36) * .0628)), q = u < 0 ? 1 + u / (.3 + 1.85 * H) : 1 - u / (7 + 3.6 * H);
    if (q > 0) h += H * (u < 0 ? 1.15 * q * q / (q + .15) : q * q * (1.5 - .5 * q));
  }
  return h;
}
export function height(x, z) {
  const a = x * W[0] + z * W[1], b = x * P[0] + z * P[1];
  const R = S(x * .008 + .1) * S(z * .006 + 2.71);                                          // hills and basins
  const vx = (x - 15) / 90, vz = (z + 95) / 100, e = vx * vx + vz * vz, v = 1 / (1 + e * e);          // calm valley ahead of the start
  const sx = (x - 4) / 20, sz = (z + 7) / 20, g = sx * sx + sz * sz, m = 1 / (1 + g * g);             // level ground where animals are inspected
  const tx = (x - 42) / 60, tz = (z + 78) / 62, k = tx * tx + tz * tz, M = (1 - m) * (1 - .92 / (1 + k * k));         // smooth flanks for the big dune
  let q = (a + 26 * S(b * .0125 + 1.3) + 17 * S(b * .031 + a * .006) + 4 * S(b * .067 + 2)) / 112 + .12, i = Math.floor(q);
  let s = .5 + .5 * S(b * .016 + i * 2.4 + .6), A = Math.max(0, (1.5 + 15 * s * s) * (1 - .93 * v) * M - .4);
  let h = A * prof(q - i, A * REPOSE / 112);
  const c = a * .9 + b * .43, d = b * .9 - a * .43;
  q = (c + 9 * S(d * .037 + .4) + 4 * S(d * .09)) / 41; i = Math.floor(q); s = .5 + .5 * S(d * .043 + i * 1.9); A = Math.max(0, (.25 + 3.2 * s * s) * M - .4);
  h += A * prof(q - i, A * REPOSE / 41);
  return h + 9 * R - 10 * v + local(x, z);
}
export function normalAt(x, z, e = .6, out = new T.Vector3()) {
  return out.set(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize();
}

export const COMMON = /* glsl */`
precision highp float; precision highp sampler2D;
uniform float uTime, uPx; uniform vec3 uSun; uniform sampler2D uS0, uS1, uDune; uniform mat4 uM0, uM1;
float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float h3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec2 e=vec2(0,1);
  return mix(mix(mix(h3(i),h3(i+e.yxx),f.x),mix(h3(i+e.xyx),h3(i+e.yyx),f.x),f.y),
             mix(mix(h3(i+e.xxy),h3(i+e.yxy),f.x),mix(h3(i+e.xyy),h3(i+1.),f.x),f.y),f.z); }
float fb2(vec2 p){ return n2(p)*.55+n2(p*2.1+7.)*.3+n2(p*4.3+3.)*.15; }
const float REPOSE=1.7;
float prof(float f,float w){ if(f<=1.-w){ float x=f/(1.-w); return x*x*(1.5-.5*x); } float x=(1.-f)/w; return 1.15*x*x/(x+.15); }
float ease(float t){ t=clamp(t,0.,1.); return t*t*(3.-2.*t); }
const vec2 WD=vec2(-.95,.3122), PD=vec2(.3122,.95);
float local(vec2 p){
  float h=0., k=(p.x-3.)/42.; k=max(0.,1.-k*k);
  if(p.y>-4.&&p.y<52.) h+=3.8*k*k*ease((p.y+4.)/10.)*(1.-ease((p.y-14.)/38.));
  float t=(p.y+135.)/118.;
  if(t>0.&&t<1.){
    float B=4.*t*(1.-t), H=8.4*B*(.4+.6*B), u=p.x-(38.-20.*cos((p.y+36.)*.0628)), q=u<0.?1.+u/(.3+1.85*H):1.-u/(7.+3.6*H);
    if(q>0.) h+=H*(u<0.?1.15*q*q/(q+.15):q*q*(1.5-.5*q));
  }
  return h;
}
float dune(vec2 p){
  float a=dot(p,WD), b=dot(p,PD);
  float R=sin(p.x*.008+.1)*sin(p.y*.006+2.71);
  float vx=(p.x-15.)/90., vz=(p.y+95.)/100., e=vx*vx+vz*vz, v=1./(1.+e*e);
  float sx=(p.x-4.)/20., sz=(p.y+7.)/20., g=sx*sx+sz*sz, m=1./(1.+g*g);
  float tx=(p.x-42.)/60., tz=(p.y+78.)/62., k=tx*tx+tz*tz, M=(1.-m)*(1.-.92/(1.+k*k));
  float q=(a+26.*sin(b*.0125+1.3)+17.*sin(b*.031+a*.006)+4.*sin(b*.067+2.))/112.+.12, i=floor(q);
  float s=.5+.5*sin(b*.016+i*2.4+.6), A=max(0.,(1.5+15.*s*s)*(1.-.93*v)*M-.4);
  float h=A*prof(q-i,A*REPOSE/112.);
  float c=a*.9+b*.43, d=b*.9-a*.43;
  q=(c+9.*sin(d*.037+.4)+4.*sin(d*.09))/41.; i=floor(q); s=.5+.5*sin(d*.043+i*1.9); A=max(0.,(.25+3.2*s*s)*M-.4);
  h+=A*prof(q-i,A*REPOSE/41.);
  return h+9.*R-10.*v+local(p);
}
#ifdef VS
// slide a grid point onto a crest when one passes within half a cell, so the mesh keeps the edge sharp; must use dune()'s numbers
vec2 snap(vec2 p,float s){
  float a=dot(p,WD), b=dot(p,PD), r=s*.56;
  float t=(p.y+135.)/118.; if(t>.02&&t<.98){ float u=p.x-(38.-20.*cos((p.y+36.)*.0628)); if(abs(u)<r) return p-vec2(u,0.); }
  float vx=(p.x-15.)/90., vz=(p.y+95.)/100., e=vx*vx+vz*vz, v=1./(1.+e*e), sx=(p.x-4.)/20., sz=(p.y+7.)/20., g=sx*sx+sz*sz;
  float tx=(p.x-42.)/60., tz=(p.y+78.)/62., k=tx*tx+tz*tz, M=(1.-1./(1.+g*g))*(1.-.92/(1.+k*k));
  float q=(a+26.*sin(b*.0125+1.3)+17.*sin(b*.031+a*.006)+4.*sin(b*.067+2.))/112.+.12, i=floor(q);
  float n=.5+.5*sin(b*.016+i*2.4+.6), A=max(0.,(1.5+15.*n*n)*(1.-.93*v)*M-.4), d=(1.-A*REPOSE/112.-q+i)*112./(1.+.102*cos(b*.031+a*.006));
  if(A>.7&&abs(d)<r) return p+WD*d;
  float c=a*.9+b*.43, h=b*.9-a*.43; q=(c+9.*sin(h*.037+.4)+4.*sin(h*.09))/41.; i=floor(q); n=.5+.5*sin(h*.043+i*1.9); A=max(0.,(.25+3.2*n*n)*M-.4); d=(1.-A*REPOSE/41.-q+i)*41.;
  if(A>.4&&abs(d)<r) return p+(.9*WD+.43*PD)*d;
  return p; }
#endif
#ifndef VS
// prof with its slopes: value, d/df, d/dw, and how close to the crest on the sunny side; o softens the crest at a distance
vec4 profG(float f,float w,float o){
  w=max(w,1e-5);
  float x=f/(1.-w), y=clamp((1.-f)/w,0.,1.), d=y+.15, k=smoothstep(-o,o,f-1.+w); x=min(x,1.);
  float gx=x*(3.-1.5*x), gy=1.15*y*(y+.3)/(d*d);
  return mix(vec4(x*x*(1.5-.5*x),gx/(1.-w),gx*x/(1.-w),x),vec4(1.15*y*y/d,-gy/w,-gy*y/w,0.),k);
}
// height, slope in x, slope in z, crest light; o = size of a pixel on the ground
vec4 duneG(vec2 p,float o){
  float a=dot(p,WD), b=dot(p,PD);
  float r1=p.x*.008+.1, r2=p.y*.006+2.71, R1=sin(r1), R2=sin(r2);
  vec2 dR=vec2(.008*cos(r1)*R2,.006*R1*cos(r2));
  vec2 V=(p-vec2(15.,-95.))/vec2(90.,100.); float e=dot(V,V), v=1./(1.+e*e); vec2 dv=-4.*e*v*v*V/vec2(90.,100.);
  vec2 G=(p-vec2(4.,-7.))/20.; float g=dot(G,G), m=1./(1.+g*g);
  vec2 Q=(p-vec2(42.,-78.))/vec2(60.,62.); float k=dot(Q,Q), z=1./(1.+k*k), M=(1.-m)*(1.-.92*z); vec2 dM=(1.-.92*z)*4.*g*m*m*G/20.+(1.-m)*3.68*k*z*z*Q/vec2(60.,62.);
  float s2=b*.031+a*.006, c2=17.*cos(s2);
  float q=(a+26.*sin(b*.0125+1.3)+17.*sin(s2)+4.*sin(b*.067+2.))/112.+.12, i=floor(q);
  vec2 dq=((1.+.006*c2)*WD+(.325*cos(b*.0125+1.3)+.031*c2+.268*cos(b*.067+2.))*PD)/112.;
  float t=b*.016+i*2.4+.6, s=.5+.5*sin(t), B=1.5+15.*s*s, K=1.-.93*v, A=B*K*M-.4;
  vec2 dA=30.*s*.008*cos(t)*K*M*PD+B*(K*dM-.93*M*dv); if(A<0.){ A=0.; dA=vec2(0.); }
  vec4 r=profG(q-i,A*REPOSE/112.,o/112.);
  float h=A*r.x, cr=clamp(1.-(1.-r.w)*112./(1.5*A+1.),0.,1.)*smoothstep(.6,3.,A); vec2 D=r.x*dA+A*(r.y*dq+r.z*REPOSE/112.*dA);
  float c=a*.9+b*.43, d=b*.9-a*.43; const vec2 CD=.9*WD+.43*PD, DD=.9*PD-.43*WD;
  q=(c+9.*sin(d*.037+.4)+4.*sin(d*.09))/41.; i=floor(q); dq=(CD+(.333*cos(d*.037+.4)+.36*cos(d*.09))*DD)/41.;
  t=d*.043+i*1.9; s=.5+.5*sin(t); B=.25+3.2*s*s; A=B*M-.4; dA=6.4*s*.0215*cos(t)*M*DD+B*dM; if(A<0.){ A=0.; dA=vec2(0.); }
  r=profG(q-i,A*REPOSE/41.,o/41.);
  h+=A*r.x; D+=r.x*dA+A*(r.y*dq+r.z*REPOSE/41.*dA); cr=max(cr,(1.-(1.-r.w)*41./(1.5*A+.6))*smoothstep(.5,2.,A));
  h+=9.*R1*R2-10.*v; D+=9.*dR-10.*dv;
  if(p.y>-137.&&p.y<54.&&p.x>-46.&&p.x<110.){ float u=max(o,.05), l0=local(p); h+=l0; D+=vec2(local(p+vec2(u,0))-l0,local(p+vec2(0,u))-l0)/u;
    float tt=(p.y+135.)/118., H=tt<0.||tt>1.?0.:33.6*tt*(1.-tt)*(.4+2.4*tt*(1.-tt)); u=p.x-(38.-20.*cos((p.y+36.)*.0628)); if(H>0.&&u>0.) cr=max(cr,(1.-u/(3.+2.4*H))*smoothstep(0.,1.2,H)); }
  return vec4(h,D,cr);
}
#endif
#ifndef VS
// pen strokes that keep the same spacing on screen at any distance
float ln(float c,float w){ float d=abs(fract(c+.5)-.5), f=fwidth(c)+1e-5; return 1.-smoothstep(w*.5-f,w*.5+f,d); }
float pen(float c,float w,float px){ float f=max(fwidth(c),1e-6), l=log2(1./(f*px*uPx)), i=floor(l);
  float s=exp2(i); return max(ln(c*s,w),ln(c*s*2.,w)*(l-i)); }
float tap(sampler2D s,vec3 c,float b){ float r=0.; vec2 t=1./vec2(textureSize(s,0));
  for(int i=0;i<4;i++){ vec2 o=vec2(i&1,i>>1)-.5; r+=step(c.z-b,texture(s,c.xy+o*t).r); } return r*.25; }
float shadow(vec3 w){
  vec3 c=(uM0*vec4(w,1.)).xyz; if(all(lessThan(abs(c-.5),vec3(.49)))) return tap(uS0,c,.0012);
  c=(uM1*vec4(w,1.)).xyz; if(all(lessThan(abs(c-.5),vec3(.495)))) return tap(uS1,c,.0016); return 1.; }
#endif
`;
export const OUT = /* glsl */`
layout(location=0) out vec4 oCol; layout(location=1) out vec4 oGeo;
void put(vec3 c,vec3 vn,float vz,float id,float haze){ oCol=vec4(c,1.-haze); oGeo=vec4(vn.xy,8./max(vz,.05),id); }
`;
export const VERT = /* glsl */`
#include <common>
#include <skinning_pars_vertex>
attribute vec4 aP; attribute float aId;
varying vec4 vP; varying float vId, vZ; varying vec3 vR, vW, vN;
void main(){
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vec4 q=vec4(transformed,1.); vec3 n=objectNormal; vP=aP; vId=aId; vR=position;
  #ifdef USE_INSTANCING
    q=instanceMatrix*q; n=mat3(instanceMatrix)*n; vId+=float(gl_InstanceID)*.13;
  #endif
  vec4 w=modelMatrix*q; vW=w.xyz; vN=mat3(modelMatrix)*n;
  vec4 v=viewMatrix*w; vZ=-v.z; gl_Position=projectionMatrix*v;
}`;
export const mat = (frag, extra = {}, o = {}) => new T.ShaderMaterial({
  glslVersion: T.GLSL3, side: T.DoubleSide, uniforms: { ...U, ...extra }, vertexShader: VERT,
  fragmentShader: COMMON + OUT + `in vec4 vP; in float vId, vZ; in vec3 vR, vW, vN;\n` + frag, ...o });

// ---- shadow maps: one that follows the player, one big static one for the ruins ----
export class Shadows {
  constructor(r) {
    this.r = r;
    this.m = new T.ShaderMaterial({ side: T.DoubleSide, vertexShader: VERT, fragmentShader: 'void main(){gl_FragColor=vec4(1.);}' });
    this.near = this.make(3072, 36); this.far = this.make(2048, 420);
    U.uS0.value = this.near.rt.depthTexture; U.uS1.value = this.far.rt.depthTexture;
  }
  make(n, half) {
    const rt = new T.WebGLRenderTarget(n, n, { depthTexture: new T.DepthTexture(n, n, T.UnsignedIntType) });
    const cam = new T.OrthographicCamera(-half, half, half, -half, 1, 900); cam.layers.set(1);
    return { rt, cam, half, n };
  }
  draw(scene, s, c, M) {
    const st = 2 * s.half / s.n;
    c = new T.Vector3(Math.round(c.x / st / 8) * st * 8, c.y, Math.round(c.z / st / 8) * st * 8);
    s.cam.position.copy(c).addScaledVector(SUN, 450); s.cam.lookAt(c); s.cam.updateMatrixWorld();
    M.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(s.cam.projectionMatrix).multiply(s.cam.matrixWorldInverse);
    scene.overrideMaterial = this.m; this.r.setRenderTarget(s.rt); this.r.clear(); this.r.render(scene, s.cam);
    scene.overrideMaterial = null; this.r.setRenderTarget(null);
  }
}

// ---- full-screen passes ----
const tri = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const cam0 = new T.Camera();
export function pass(r, m, rt) { const s = new T.Scene(), q = new T.Mesh(tri, m); q.frustumCulled = false; s.add(q); r.setRenderTarget(rt); r.render(s, cam0); r.setRenderTarget(null); }
const FV = 'varying vec2 vU; void main(){ vU=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';

export function bakeDuneShadow(r) {           // where one dune throws a shadow over the next
  const rt = new T.WebGLRenderTarget(1024, 1024, { generateMipmaps: false });
  pass(r, new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: U, vertexShader: FV, fragmentShader: COMMON + `in vec2 vU; out vec4 o;
    void main(){ vec2 p=(vU-.5)*1600.; float y=dune(p)+.25, m=1.; for(int i=1;i<34;i++){ float t=float(i*i)*.075+float(i)*1.1; vec3 q=vec3(p.x,y,p.y)+uSun*t; m=min(m,.5+(q.y-dune(q.xz))*.25); } o=vec4(clamp(m,0.,1.)); }` }), rt);
  U.uDune.value = rt.texture;
}

export class Ink {
  constructor(r) {
    this.r = r;
    this.rt = new T.WebGLRenderTarget(4, 4, { count: 2, samples: 4, type: T.HalfFloatType, minFilter: T.LinearFilter });
    this.rt.textures[0].type = T.UnsignedByteType; this.rt.textures[1].minFilter = this.rt.textures[1].magFilter = T.LinearFilter;
    this.m = new T.ShaderMaterial({ glslVersion: T.GLSL3, depthTest: false, vertexShader: FV,
      uniforms: { a: { value: this.rt.textures[0] }, g: { value: this.rt.textures[1] }, uPx: U.uPx, res: { value: new T.Vector2() } },
      fragmentShader: `precision highp float; in vec2 vU; out vec4 o; uniform sampler2D a,g; uniform vec2 res; uniform float uPx;
      float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
      float edge(vec2 u,vec2 d,vec4 c){ vec4 p=texture(g,u+d),q=texture(g,u-d); if(min(c.w,min(p.w,q.w))<-.2) return .10;   // loose sand gets no outline
        float z=abs(p.z+q.z-2.*c.z)/max(max(c.z,max(p.z,q.z)),1e-5);
        float n=length(p.xy-c.xy)+length(q.xy-c.xy);
        float i=step(.02,abs(p.w-c.w))+step(.02,abs(q.w-c.w));
        return max(smoothstep(.06,.16,z),max(smoothstep(.55,1.1,n)*.85,min(i,1.)*.9)*mix(.22,1.,smoothstep(.14,.55,c.z))); }
      void main(){
        vec2 px=1./res; vec2 wob=(vec2(n2(vU*res/uPx*.09),n2(vU*res/uPx*.09+40.))-.5)*1.6*uPx*px;   // hand-drawn wobble
        vec2 u=vU+wob*.6; vec4 c=texture(g,u); vec4 col=texture(a,vU);
        float w=mix(.55,1.25,smoothstep(.12,1.1,c.z))*uPx;
        w=max(w*(.75+.5*n2(vU*res/uPx*.03)),1.);
        float e=max(max(edge(u,vec2(w,0.)*px,c),edge(u,vec2(0.,w)*px,c)),max(edge(u,vec2(w,w)*.7*px,c),edge(u,vec2(w,-w)*.7*px,c)));
        float keep=max(col.a,max(texture(a,u+vec2(w,0)*px).a,texture(a,u-vec2(w,0)*px).a));
        vec3 ink=vec3(.10,.055,.15);
        vec3 k=mix(col.rgb,mix(col.rgb*vec3(.72,.66,.86),ink,keep),e*(.25+.75*keep));
        vec2 s=vU*res/uPx; float gr=h1(floor(s))*.6+n2(s*.45)*.4-.5;         // paper grain
        k+=gr*.05; k=mix(k,k*k*(3.-2.*k),.10);
        vec2 v=vU-.5; k*=1.-dot(v,v)*.22;
        o=vec4(k,1.); }` });
  }
  size(w, h, px) { this.rt.setSize(w, h); this.m.uniforms.res.value.set(w, h); U.uPx.value = px; }
  render(scene, cam) { this.r.setRenderTarget(this.rt); this.r.clear(); this.r.render(scene, cam); pass(this.r, this.m, null); }
}
