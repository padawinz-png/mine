// Light and colour that every surface shares: drifting cloud shadows, the shadows of people and animals, the colour of the meadow, and the final look of the picture.
import * as THREE from 'three';
import { shared } from './material.js';
import { coarse } from './kit.js';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// How bright light becomes a colour on the screen: strong colours stay strong, bright parts fade softly, shadows lean to blue and light to gold.
export const GRADE = `vec3 farmLook(vec3 c){ float x=min(c.r,min(c.g,c.b)),o=x<.08?x-6.25*x*x:.04; c-=o*.45; float p=max(c.r,max(c.g,c.b)); const float s=.70; if(p>s){ float d=1.-s,n=1.-d*d/(p+d-s); c*=n/p; c=mix(c,vec3(n),1.-1./(.18*(p-n)+1.)); }
 float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,1.04); c*=mix(vec3(.93,.99,1.10),vec3(1.035,1.005,.95),smoothstep(.02,.45,l)); return clamp(c,0.,1.); }`;
export function setLook(renderer) { const k = 'tonemapping_pars_fragment', a = 'vec3 CustomToneMapping( vec3 color ) { return color; }', s = THREE.ShaderChunk[k]; if (s.includes(a)) THREE.ShaderChunk[k] = s.replace(a, GRADE + '\nvec3 CustomToneMapping( vec3 color ) { return farmLook( color * toneMappingExposure ); }'); renderer.toneMapping = THREE.CustomToneMapping; }

// a rough copy of a shape, made by joining all its corners within each small cube: enough for a shadow
const rough = new WeakMap(); function roughly(g, c = .035) {
  if (rough.has(g)) return rough.get(g); const p = g.attributes.position, n = g.index ? g.index.count : p.count, id = new Map(), P = [], ix = [], seen = new Set(); if (n < 900) { rough.set(g, g); return g; }
  const of = i => { if (g.index) i = g.index.getX(i); const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = Math.round(x / c) + ',' + Math.round(y / c) + ',' + Math.round(z / c); let v = id.get(k); if (v === undefined) { id.set(k, v = P.length / 3); P.push(x, y, z); } return v; };
  for (let i = 0; i < n; i += 3) { const a = of(i), b = of(i + 1), d = of(i + 2); if (a === b || b === d || a === d) continue; const k = [a, b, d].sort((x, y) => x - y).join(); if (seen.has(k)) continue; seen.add(k); ix.push(a, b, d); }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setIndex(ix); q.computeBoundingSphere(); rough.set(g, q); return q;
}
// The sharp, moving shadows of everything that walks, drawn into a small map of their own around the farmer, so that the big shadow map can rest.
export class Figures {
  constructor(renderer) {
    this.r = renderer; this.rt = new THREE.WebGLRenderTarget(768, 768, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.cam = new THREE.OrthographicCamera(-12, 12, 12, -12, 1, 60); this.cam.layers.set(1);
    this.mat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); shared.tFig.value = this.rt.texture;
  }
  draw(scene, groups, at, dir, on) {
    shared.uFig.value = on ? 1 : 0; if (!on) return; const { r, cam } = this, m = shared.mFig.value; const back = []; for (const g of groups) if (g) g.traverse(o => { if (o.isMesh) { o.layers.enable(1); if (o.isSkinnedMesh ? o.geometry.attributes.adat && !o.geometry.userData.simple : !o.isInstancedMesh) { back.push(o, o.geometry); o.geometry = o.isSkinnedMesh ? coarse(o.geometry) : roughly(o.geometry); } } });
    cam.position.set(at.x, at.y, at.z).addScaledVector(dir, 30); cam.lookAt(at.x, at.y, at.z); cam.updateMatrixWorld(); m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    const need = r.shadowMap.needsUpdate, c = r.getClearColor(new THREE.Color()), a = r.getClearAlpha(); r.shadowMap.needsUpdate = false; scene.overrideMaterial = this.mat; r.setRenderTarget(this.rt); r.setClearColor(0xffffff, 1); r.clear(); r.render(scene, cam); r.setRenderTarget(null); r.setClearColor(c, a); scene.overrideMaterial = null; for (let i = 0; i < back.length; i += 2) back[i].geometry = back[i + 1]; r.shadowMap.needsUpdate = need;
  }
}

// The picture is drawn aside first, so that bright things can glow and what is far behind can go soft.
export class Glow {
  constructor(renderer) {
    this.r = renderer; const T = { type: THREE.HalfFloatType, depthBuffer: false }; this.a = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) }); this.o = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false })); this.deep = true; this.b = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, T)); this.c = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, T));
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.quad);
    const V = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', M = (f, u) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, vertexShader: V, fragmentShader: f, uniforms: u });
    this.down = M('varying vec2 u; uniform sampler2D t; uniform vec2 p; void main(){ vec3 c=(texture2D(t,u+p*vec2(-1,-1)).rgb+texture2D(t,u+p*vec2(1,-1)).rgb+texture2D(t,u+p*vec2(-1,1)).rgb+texture2D(t,u+p).rgb)*.25; gl_FragColor=vec4(min(c,vec3(6.)),1.); }', { t: { value: null }, p: { value: new THREE.Vector2() } });
    this.blur = M('varying vec2 u; uniform sampler2D t; uniform vec2 p; void main(){ gl_FragColor=vec4(texture2D(t,u).rgb*.227+(texture2D(t,u+p*1.385).rgb+texture2D(t,u-p*1.385).rgb)*.316+(texture2D(t,u+p*3.231).rgb+texture2D(t,u-p*3.231).rgb)*.0703,1.); }', { t: { value: null }, p: { value: new THREE.Vector2() } });
    // soft shade where things meet: around every point, how much of what is near stands in front of it
    const DEEP = 'uniform highp sampler2D D; uniform vec4 z; float zed(vec2 u){ return z.x*z.y/(z.y-texture2D(D,u).r*(z.y-z.x)); }', Z = { value: new THREE.Vector4() }, D = { value: this.a.depthTexture }; this.z = Z.value;
    this.ao = M(`varying vec2 u; uniform vec2 p; ${DEEP}
vec3 at(vec2 u){ float d=zed(u); return vec3((u*2.-1.)*z.zw*d,-d); }
void main(){ vec3 P=at(u); float d=-P.z; if(d>85.){ gl_FragColor=vec4(1.); return; } vec3 x0=P-at(u-vec2(p.x,0.)),x1=at(u+vec2(p.x,0.))-P,y0=P-at(u-vec2(0.,p.y)),y1=at(u+vec2(0.,p.y))-P; vec3 n=normalize(cross(abs(x0.z)<abs(x1.z)?x0:x1,abs(y0.z)<abs(y1.z)?y0:y1));
 float a=fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))))*6.283,o=0.; float R=mix(.55,2.2,smoothstep(8.,60.,d)); vec2 r=min(vec2(.5*R/d)/z.zw,vec2(.12));
 for(int i=0;i<9;i++){ float k=(float(i)+.6)/9.,b=a+float(i)*2.4; vec3 v=at(u+vec2(cos(b),sin(b))*r*k)-P; float q=dot(v,v); o+=max(0.,dot(v,n)-.012*d*.35-.015)*smoothstep(R*R*1.6,R*R*.3,q)/(q+.02); }
 gl_FragColor=vec4(vec3(clamp(1.-o*R*.20,0.,1.)),1.); }`, { D, z: Z, p: { value: new THREE.Vector2() }, t: { value: null } });
    this.even = M(`varying vec2 u; uniform sampler2D t; uniform vec2 p; ${DEEP}
void main(){ float d=zed(u),s=0.,w=0.; for(int i=0;i<16;i++){ vec2 q=u+p*(vec2(mod(float(i),4.),floor(float(i)*.25))-1.5); float k=max(.001,1.-abs(zed(q)-d)*3./(.3+d*.06)); s+=texture2D(t,q).r*k; w+=k; } gl_FragColor=vec4(vec3(s/w),1.); }`, { D, z: Z, p: { value: new THREE.Vector2() }, t: { value: null } });
    this.last = M(`varying vec2 u; uniform sampler2D t,s,g,o; uniform float e,far,k,ao,foc; ${DEEP} ${GRADE}
float lin(vec3 c){ return dot(c,vec3(.3,.6,.1)); }
void main(){ vec3 c=texture2D(t,u).rgb,b=texture2D(s,u).rgb,w=texture2D(g,u).rgb; float d=zed(u),f=max(smoothstep(45.,260.,d)*.55*step(d,700.),smoothstep(.42,.18,d/foc)*.9),tk=(1.-smoothstep(3.,5.,foc))*smoothstep(1.6,6.,d/foc)*.92*step(d,900.); f=max(f*far,tk); c=mix(c,b,f); if(ao>0.){ float q=mix(1.,texture2D(o,u).r,ao); float l=lin(c); c*=mix(vec3(q),mix(vec3(q),vec3(1.),smoothstep(.5,1.6,l)),.6)*mix(vec3(.90,.95,1.10),vec3(1.),q); } c+=k*(w*smoothstep(.55,1.6,lin(w))*.40+b*smoothstep(1.1,2.4,lin(b))*.18); c=mix(c,w,.05*k);
 vec2 q=(u-.5)*vec2(1.05,.95); c*=1.-.42*smoothstep(.16,.66,dot(q,q)); gl_FragColor=vec4(farmLook(c*e),1.);
 #include <colorspace_fragment>
}`, { t: { value: this.a.texture }, s: { value: this.b[0].texture }, g: { value: this.c[0].texture }, e: { value: 1 }, far: { value: 1 }, k: { value: 1 }, o: { value: this.o[1].texture }, ao: { value: 1 }, foc: { value: 9 }, D, z: Z });
  }
  size(w, h) { const q = (t, k) => t.setSize(Math.max(2, Math.round(w / k)), Math.max(2, Math.round(h / k))); q(this.a, 1); this.o.forEach(t => q(t, 2)); this.b.forEach(t => q(t, 4)); this.c.forEach(t => q(t, 12)); }
  pass(m, from, to, px, py) { m.uniforms.t.value = from.texture; m.uniforms.p.value.set(px / from.width, py / from.height); this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }
  begin() { this.r.setRenderTarget(this.a); }
  // cam: whose picture it is. shade: whether to work out the soft shade
  end(exposure, far, cam, shade, focus = 9) {
    const r = this.r, need = r.shadowMap.needsUpdate, auto = r.autoClear; r.shadowMap.needsUpdate = false; r.autoClear = false; const { a, b, c } = this; const T = Math.tan(cam.fov * Math.PI / 360); this.z.set(cam.near, cam.far, T * cam.aspect, T); this.last.uniforms.foc.value = focus; this.last.uniforms.ao.value = shade ? 1 : 0; if (shade) { this.pass(this.ao, a, this.o[0], .5, .5); const n = this.o[0]; this.ao.uniforms.p.value.set(1 / n.width, 1 / n.height); this.pass(this.even, n, this.o[1], 1, 1); } this.pass(this.down, a, b[0], 1, 1); this.pass(this.blur, b[0], b[1], 1, 0); this.pass(this.blur, b[1], b[0], 0, 1); this.pass(this.down, b[0], c[0], 1, 1); for (let i = 0; i < 2; i++) { this.pass(this.blur, c[0], c[1], 1 + i, 0); this.pass(this.blur, c[1], c[0], 0, 1 + i); }
    const u = this.last.uniforms; u.e.value = exposure; u.far.value = far; this.quad.material = this.last; r.setRenderTarget(null); r.render(this.scene, this.cam); r.shadowMap.needsUpdate = need; r.autoClear = auto;
  }
}

// a small repeating picture of noise: two kinds of soft patches, a net of bright lines (light under water), and grain
export function noiseMap() {
  const n = 128, d = new Uint8Array(n * n * 4), h = (x, y, s) => { let q = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); q = Math.imul(q ^ (q >>> 13), 1103515245); return ((q ^ (q >>> 16)) >>> 0) / 4294967296; }, f = t => t * t * (3 - 2 * t);
  const val = (x, y, p, s) => { const X = Math.floor(x), Y = Math.floor(y), u = f(x - X), v = f(y - Y), g = (a, b) => h((X + a) % p, (Y + b) % p, s); return (g(0, 0) * (1 - u) + g(1, 0) * u) * (1 - v) + (g(0, 1) * (1 - u) + g(1, 1) * u) * v; }, fb = (i, k, p, s) => { let a = .5, t = 0; for (let o = 0; o < 4; o++) { t += a * val(i / n * p, k / n * p, p, s + o); a *= .5; p *= 2; } return t / .9375; };
  const net = (i, k, p) => { const x = i / n * p, y = k / n * p, X = Math.floor(x), Y = Math.floor(y); let a = 9, b = 9; for (let q = -1; q < 2; q++) for (let r = -1; r < 2; r++) { const cx = (X + q + p) % p, cy = (Y + r + p) % p, e = Math.hypot(X + q + h(cx, cy, 5) - x, Y + r + h(cx, cy, 9) - y); if (e < a) { b = a; a = e; } else if (e < b) b = e; } return Math.max(0, 1 - (b - a) * 2.6); };
  const st = v => Math.max(0, Math.min(1, (v - .5) * 1.7 + .5)); for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) d.set([st(fb(i, k, 4, 11)) * 255, st(fb(i, k, 5, 37)) * 255, net(i, k, 7) ** 2 * 255, h(i, k, 3) * 255], (k * n + i) * 4);
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

// ---------- pieces of shader
export const MEADOW = `uniform sampler2D tNoi; uniform vec3 uLo,uHi,uDry;
vec3 meadow(vec2 p){ vec4 a=texture2D(tNoi,p*.023),b=texture2D(tNoi,p*.11+.3); float k=a.r*.62+b.g*.38; vec3 c=mix(uLo,uHi,smoothstep(.28,.74,k)); return mix(c,uDry,smoothstep(.56,.86,a.g*.7+b.r*.3)*.55); }`;
const PARS = `uniform vec4 uLamp[4]; uniform float uTime,uCloud,uFig; uniform highp sampler2D tFig; uniform mat4 mFig; varying vec3 vWp;
vec3 lampLight(){ float s=0.; for(int i=0;i<4;i++){ vec3 d=uLamp[i].xyz-vWp; float q=dot(d,d); s+=uLamp[i].w*max(0.,1.-q/64.)/(1.+q*.38); } return vec3(1.,.60,.27)*s; }
float figLit(vec2 u,float z){ vec4 c=texture2D(tFig,u); return step(z,c.r>.999?1.:unpackRGBAToDepth(c)); }
float sunLeft(){ float k=1.-uCloud*smoothstep(.50,.68,texture2D(tNoi,vWp.xz*.0085+uTime*vec2(.0022,.0011)).r); if(uFig>.5){ vec3 q=(mFig*vec4(vWp,1.)).xyz*.5+.5; if(all(greaterThan(q.xy,vec2(.01)))&&all(lessThan(q.xy,vec2(.99)))){ q.z-=.0022; const float e=1.1/768.; float s=figLit(q.xy,q.z)*.28+(figLit(q.xy+vec2(e,e*.4),q.z)+figLit(q.xy+vec2(-e*.4,e),q.z)+figLit(q.xy+vec2(-e,-e*.4),q.z)+figLit(q.xy+vec2(e*.4,-e),q.z))*.18; vec2 f=smoothstep(.5,.42,abs(q.xy-.5)); k*=mix(1.,s,f.x*f.y); } } return k; }`;
// lets a lit material take part: call it from onBeforeCompile. noise: the material has not declared tNoi itself.
export function takeSun(s, noise = true, own = false) {
  for (const k of ['tNoi', 'uLo', 'uHi', 'uDry', 'uTime', 'uCloud', 'uFig', 'tFig', 'mFig', 'uLamp']) s.uniforms[k] = shared[k];
  const put = (t, a, b) => { if (!t.includes(a)) throw new Error('light: ' + a); return t.replace(a, () => b); };
  s.vertexShader = put(put(s.vertexShader, '#include <common>', '#include <common>\nvarying vec3 vWp;'), '#include <project_vertex>', `#include <project_vertex>
 vec4 wp4=vec4(transformed,1.);
#ifdef USE_INSTANCING
 wp4=instanceMatrix*wp4;
#endif
 vWp=(modelMatrix*wp4).xyz;`);
  const L = put(THREE.ShaderChunk.lights_fragment_begin, 'getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color*=sunK;');
  s.fragmentShader = put(put(s.fragmentShader, '#include <common>', '#include <common>\n#include <packing>\n' + (noise ? 'uniform sampler2D tNoi;\n' : '') + (own ? PARS.replace('if(uFig>.5)', 'if(false)') : PARS)), '#include <lights_fragment_begin>', 'float sunK=sunLeft();\n' + L + '\n reflectedLight.directDiffuse+=lampLight()*diffuseColor.rgb;');
  s.fragmentShader = s.fragmentShader.replace(/#include <packing>/g, (m => () => m++ ? '' : '#include <packing>')(0));
}
