// The meadow: grass and wild flowers around the farmer. They stand on fixed places, but only those near the camera exist: whoever walks away finds them again on the other side.
import * as THREE from 'three';
import { shared } from './material.js';
import { takeSun, MEADOW } from './light.js';
import { MAP, HALF } from './world.js';
import { rng } from './noise.js';
const PI = Math.PI;

const PLACE = `attribute vec4 at; uniform vec2 uC; uniform vec3 uMe; uniform float uW,uTime; uniform sampler2D tMap,tHgt; varying vec3 vCol;
vec2 spot(){ return mod(at.xy*uW-uC+uW*.5,uW)-uW*.5+uC; }
float edge(vec2 w){ vec2 e=abs(w-uC)/uW; return smoothstep(.5,.40,max(e.x,e.y)); }
float grassy(vec2 w){ vec3 m=texture2D(tMap,w/${MAP}.+.5).rgb; return max(abs(w.x),abs(w.y))>${HALF - 2}.?0.:1.-m.r-m.g-m.b; }
float high(vec2 w){ return texture2D(tHgt,(w+${HALF}.)/${MAP + 1}.+.5/${MAP + 1}.).r; }
vec2 gust(vec2 w){ float g=texture2D(tNoi,w*.020-uTime*vec2(.030,.018)).r; return vec2(1.,.55)*(smoothstep(.35,.85,g)*.55+.06*sin(uTime*2.3+w.x*1.7+w.y*1.1)); }
vec2 part(vec2 w){ vec2 d=w-uMe.xz; float l=length(d)+.001; return d/l*smoothstep(.62,.12,l)*step(abs(high(w)-uMe.y),.6); }`;

function lit(body, u, key) {      // a simple lit material whose vertices place themselves
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }); m.onBeforeCompile = s => { Object.assign(s.uniforms, u); takeSun(s, true, false);
    s.vertexShader = s.vertexShader.replace('#include <common>', () => '#include <common>\n' + MEADOW + PLACE + body.pars).replace('#include <beginnormal_vertex>', () => body.main + '\n vec3 objectNormal=nor;').replace('#include <begin_vertex>', 'vec3 transformed=pos;').replace('#include <project_vertex>', () => '#include <project_vertex>');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCol; uniform float uDay;').replace('#include <map_fragment>', 'diffuseColor.rgb=vCol;').replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal),nonPerturbedNormal=normal;').replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse+=uDay*diffuseColor.rgb*.11;'); };
  m.customProgramCacheKey = () => key; return m;
}
export class Meadow {
  constructor(map, heights) {
    this.group = new THREE.Group(); this.u = { tMap: { value: map }, tHgt: { value: heights }, uMe: { value: new THREE.Vector3() }, uDay: shared.uDay, uSnow: shared.uSnow, uSeason: shared.uSeason, uBloom: { value: 1 } }; this.parts = [];
    const field = (geo, n, W, body, key, seed) => { const R = rng(seed), g = new THREE.InstancedBufferGeometry(), a = new Float32Array(n * 4); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3)); g.setIndex(geo.index); const s = Math.ceil(Math.sqrt(n)), all = [...Array(s * s)].map((_, i) => i); for (let i = all.length - 1; i > 0; i--) { const k = Math.floor(R() * (i + 1)); [all[i], all[k]] = [all[k], all[i]]; }
      for (let i = 0; i < n; i++) { const q = all[i]; a.set([(q % s + R()) / s, (Math.floor(q / s) + R()) / s, R(), R()], i * 4); } g.setAttribute('at', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n; const u = { ...this.u, uC: { value: new THREE.Vector2() }, uW: { value: W } }, m = new THREE.Mesh(g, lit(body, u, key)); m.frustumCulled = false; m.receiveShadow = true; this.group.add(m); const p = { m, g, n, u, W }; this.parts.push(p); return p; };
    // a tuft: each blade is a thin leaf with a bend, or a single triangle further away (thin). blade: where it stands, which way it leans, how high; position: side and height along it
    const tuft = (n, seed, thin) => { const R = rng(seed), p = [], b = [], ix = []; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + R(), r = .03 + R() * .10, o = p.length / 3; for (const [s, t] of thin ? [[-1.25, 0], [1.25, 0], [0, 1]] : [[-1, 0], [1, 0], [-.8, .5], [.8, .5], [0, 1]]) { p.push(s, t, 0); b.push(Math.cos(a) * r, Math.sin(a) * r, a + R() * .8, .62 + R() * .6); } ix.push(...(thin ? [o, o + 1, o + 2] : [o, o + 1, o + 3, o, o + 3, o + 2, o + 2, o + 3, o + 4])); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('blade', new THREE.Float32BufferAttribute(b, 4)); g.setIndex(ix); return g; };
    const blades = { pars: 'attribute vec4 blade; uniform float uSnow;', main: `
 vec2 w=spot(); float an=at.z*6.283,ca=cos(an),sa=sin(an); vec2 ro=w+mat2(ca,sa,-sa,ca)*blade.xy*uW/22.; float gr=grassy(ro),far=smoothstep(8.,20.,length(w-uMe.xz));
 float tall=texture2D(tNoi,ro*.031+.5).g, H=blade.w*mix(.14,.42,smoothstep(.25,.8,tall))*edge(w)*smoothstep(.45+at.w*.3,.85+at.w*.12,gr)*(1.-.55*uSnow)*mix(1.,1.15,far), t=position.y,a2=blade.z+an; vec2 le=vec2(cos(a2),sin(a2)),pu=part(ro),gu=gust(ro); 
 vec2 be=le*.42+gu*1.0+pu*1.8; float fl=1.-.6*clamp(length(pu),0.,1.); vec3 pos=vec3(ro.x,high(ro)-.015,ro.y); pos.xz+=be*H*t*t; pos.y+=H*t*fl*(1.-.12*t); vec2 sd=vec2(-le.y,le.x); pos.xz+=sd*position.x*(1.-t*.5)*.0165*uW/22.*(H>.02?1.:0.);
 vec3 nor=normalize(vec3(le.x*.22*t+gu.x*.25,1.,le.y*.22*t+gu.y*.25)); vec3 mc=meadow(ro); vCol=mc*mix(.50,1.42,t)*(.86+.3*at.w); vCol=mix(vCol,vCol*vec3(1.22,1.12,.78),t*smoothstep(.3,.9,at.z)); vCol=mix(vCol,vec3(.42,.47,.55),uSnow*(.35+.5*t));` };
    this.near = field(tuft(5, 3), 5000, 22, blades, 'blades', 5); this.wide = field(tuft(7, 8, true), 5200, 42, blades, 'blades', 9);
    // a flower: stem, six petals and a heart
    const p = [], k = [], ix = [], quad = (P, kind) => { const o = p.length / 3; for (const q of P) { p.push(...q); k.push(kind); } for (let i = 1; i < P.length - 1; i++) ix.push(o, o + i, o + i + 1); };
    quad([[-.012, 0, 0], [.012, 0, 0], [.009, 1, 0], [-.009, 1, 0]], 0); quad([[0, .25, 0], [.10, .42, .05], [.17, .52, .02], [.06, .36, -.03]], 0); quad([[0, .18, 0], [-.09, .33, -.05], [-.16, .42, -.03], [-.05, .27, .04]], 0);
    for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI, c = Math.cos(a), s = Math.sin(a), q = (r, w, y) => [c * r - s * w, y, s * r + c * w]; quad([q(.01, 0, 1.0), q(.075, -.042, 1.035), q(.125, 0, 1.03), q(.075, .042, 1.035)], 1); } quad([...Array(6)].map((_, i) => [Math.cos(-i * 1.047) * .032, 1.05, Math.sin(-i * 1.047) * .032]), 2);
    const F = new THREE.BufferGeometry(); F.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); F.setAttribute('kind', new THREE.Float32BufferAttribute(k, 1)); F.setIndex(ix);
    this.flowers = field(F, 1500, 27, { pars: 'attribute float kind; uniform float uSeason,uBloom;', main: `
 vec2 w=spot(); vec4 z1=texture2D(tNoi,w*.017+.13),z2=texture2D(tNoi,w*.045); float dn=smoothstep(.52,.74,z1.g*.6+z2.r*.4)*.95+.05,on=step(at.z,dn*uBloom)*smoothstep(.80,.92,grassy(w))*edge(w),big=(.75+.5*at.w)*on; float pick=fract(z1.r*3.7+floor(at.w*2.2)*.21);
 vec3 pc=pick<.22?vec3(.95,.93,.86):pick<.42?vec3(.93,.60,.06):pick<.60?vec3(.86,.16,.24):pick<.80?vec3(.36,.30,.88):vec3(.90,.36,.62); if(uSeason>1.5) pc=pick<.5?vec3(.85,.36,.06):vec3(.55,.18,.52);
 float an=at.z*97.,ca=cos(an),sa=sin(an),fl=smoothstep(.3,1.,position.y); vec3 q=position; float tilt=.35+.3*at.w; q.xz=mat2(ca,sa,-sa,ca)*q.xz; float hd=step(.5,kind); vec3 o3=vec3(q.x,(position.y-1.)*1.,q.z); q.y-=hd*q.z*tilt*-.0; if(hd>.5){ o3.y=(position.y-1.)-q.z*tilt; q=vec3(o3.x*big*.92,big*.27+o3.y*big*.92,o3.z*big*.92); } else q=vec3(q.x*big*.6,q.y*big*.27,q.z*big*.6);
 vec2 be=(gust(w)*.30+part(w)*.30)*big*position.y*position.y; vec3 pos=vec3(w.x+q.x+be.x,high(w)-.01+q.y,w.y+q.z+be.y); vec3 nor=normalize(vec3(0.,1.,.25)); vCol=kind<.5?meadow(w)*.95:kind<1.5?pc*(.72+.4*smoothstep(.02,.12,length(position.xz))):(pick<.22||pick>.6?vec3(.92,.62,.08):vec3(.30,.16,.04));` }, 'flowers', 21);
  }
  // how full: 0 to 1. Fewer plants when the phone needs it
  fill(k, season) { const g = [1, 1, .9, .45][season]; this.near.g.instanceCount = Math.round(this.near.n * k * g); this.wide.g.instanceCount = Math.round(this.wide.n * k * g); this.flowers.g.instanceCount = Math.round(this.flowers.n * Math.min(1, k * 1.3)); this.u.uBloom.value = [1, .85, .45, 0][season]; this.flowers.m.visible = season < 3 && k > 0; this.near.m.visible = this.wide.m.visible = k > 0; }
  update(P, at, yaw) { const s = Math.sin(yaw), c = Math.cos(yaw), go = (p, f) => p.u.uC.value.set(at.x - s * f, at.z - c * f); go(this.near, 1.5); go(this.wide, 9); go(this.flowers, 4); this.u.uMe.value.set(P.x, P.y, P.z); }
}

// ---------- small life in the air: butterflies by day, fireflies at night, petals in spring and leaves in autumn
export class Air {
  constructor() {
    this.group = new THREE.Group(); const R = rng(4), many = (g, n) => { const q = new THREE.InstancedBufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(g.index); q.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(n * 4).map(() => R()), 4)); q.instanceCount = n; return q; };
    this.u = { uTime: shared.uTime, uC: { value: new THREE.Vector3() }, uSeason: shared.uSeason, k: { value: 1 }, light: { value: new THREE.Color(1, 1, 1) } }; const add = (g, o) => { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...o })); m.frustumCulled = false; m.renderOrder = 1003; this.group.add(m); return m; };
    const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}', W = 'attribute vec4 at; uniform vec3 uC; uniform float uTime,k; varying vec2 u; varying vec4 q; vec3 wrap(vec3 p,vec3 s){ return mod(p-uC+s*.5,s)-s*.5+uC; }';
    const wing = new THREE.BufferGeometry(); wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -1, 1, 0, -1.3, 1, 0, 1, 0, 0, .9, 0, 0, -1, -1, 0, -1.3, -1, 0, 1, 0, 0, .9], 3)); wing.setIndex([0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6]);
    this.fly = add(many(wing, 12), { vertexShader: W + `void main(){ q=at; u=position.xz; float t=uTime*(.35+.25*at.w)+at.x*40.; vec3 p=wrap(vec3(at.x*26.,0.,at.y*26.),vec3(26.,99.,26.)); p.y=uC.y+.55+.35*sin(t*2.1+at.y*9.)+.5*at.z; vec2 v=vec2(cos(t)+.6*cos(t*2.3),sin(t*1.3)+.5*sin(t*2.9)); p.xz+=v*1.3; vec2 d=normalize(vec2(-sin(t)-1.38*sin(t*2.3),1.3*cos(t*1.3)+1.45*cos(t*2.9))+.001); float f=sin(uTime*17.+at.x*50.)*1.05,c=cos(f)*.085; vec3 o=vec3(d.y*position.x*c+d.x*position.z*-.06,abs(position.x)*sin(f)*.085,-d.x*position.x*c+d.y*position.z*-.06); gl_Position=projectionMatrix*viewMatrix*vec4(p+o,1.); }`, fragmentShader: 'varying vec2 u; varying vec4 q; uniform vec3 light; void main(){ vec2 a=vec2(abs(u.x),u.y); float r=min(length(a-vec2(.55,-.62))/.62,length(a-vec2(.45,.42))/.46); if(r>1.) discard; vec3 c=q.z<.35?vec3(.95,.62,.12):q.z<.65?vec3(.96,.95,.88):vec3(.32,.55,.95); c=mix(c,vec3(.06,.05,.05),smoothstep(.72,.86,r)); gl_FragColor=vec4(c*light,1.);' + END });
    const card = new THREE.BufferGeometry(); card.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); card.setIndex([0, 1, 2, 0, 2, 3]);
    this.fall = add(many(card, 70), { vertexShader: W + 'void main(){ q=at; u=position.xy; float t=uTime*(.5+.3*at.w); vec3 p=wrap(vec3(at.x*24.+uTime*.55+sin(t+at.y*30.)*.7,at.z*9.-uTime*(.40+.2*at.w),at.y*24.+cos(t*1.2+at.x*30.)*.6),vec3(24.,9.,24.)); p.y+=3.6; float a=t*2.+at.x*20.,b=t*1.4+at.y*20.; vec3 X=vec3(cos(a),0.,sin(a)),Y=vec3(sin(a)*sin(b),cos(b),-cos(a)*sin(b)); gl_Position=projectionMatrix*viewMatrix*vec4(p+(X*position.x*.6+Y*position.y)*(.034+.016*at.w)*smoothstep(1.5,4.5,distance(p,cameraPosition)),1.); }', fragmentShader: 'varying vec2 u; varying vec4 q; uniform vec3 light; uniform float uSeason; void main(){ if(length(u)>1.||abs(u.x)>1.15-abs(u.y)*.8) discard; vec3 c=uSeason<.5?mix(vec3(.98,.72,.80),vec3(1.,.90,.92),q.w):mix(vec3(.80,.30,.05),vec3(.85,.58,.10),q.w); gl_FragColor=vec4(c*light,.95);' + END });
    this.spark = add(many(card, 60), { blending: THREE.AdditiveBlending, vertexShader: W + 'void main(){ u=position.xy; float t=uTime*(.25+.2*at.w)+at.x*60.; vec3 p=wrap(vec3(at.x*28.,0.,at.y*28.),vec3(28.,99.,28.)); p.y=uC.y+.35+1.3*at.z+.3*sin(t*2.); p.xz+=vec2(sin(t)+.5*sin(t*2.7),cos(t*1.2))*1.2; q=vec4(smoothstep(.1,.9,sin(uTime*(1.1+at.w)+at.y*50.))*k); vec4 v=viewMatrix*vec4(p,1.); v.xy+=position.xy*.13; gl_Position=projectionMatrix*v; }', fragmentShader: 'varying vec2 u; varying vec4 q; void main(){ float r=length(u); if(r>1.) discard; gl_FragColor=vec4(vec3(1.6,1.9,.5)*(exp(-r*r*7.)-.001+3.*smoothstep(.16,.05,r))*q.x,1.);' + END });
  }
  update(at, day, dark, season, calm, inside) { this.u.uC.value.copy(at); this.u.light.value.setRGB(1, .97, .9).multiplyScalar(.12 + 1.05 * day); this.u.k.value = dark; const out = calm && !inside; this.fly.visible = out && season < 2 && day > .5; this.fall.visible = out && (season === 0 || season === 2) && day > .1; this.spark.visible = out && dark > .5 && season < 3; }
}
