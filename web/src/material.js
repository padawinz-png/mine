// One physically based material for everything: 32 texture layers in a texture array.
// With gloss, layers from 32 up are plain surfaces without a texture: 32 paint, 33 glass, 34 chrome, 35 rubber, 36 lamp, 37 plastic, 38 worked metal.
// With leafy, layers from 40 up are painted branches with transparency (tools/foliage.py), which sway in the wind.
// Per-vertex data: auv (texture coordinates), adat (layer, sky openness, tint)
import * as THREE from 'three';
import { takeSun, MEADOW } from './light.js';
import { FIELD, PLAZA } from './world.js';
export const shared = { tAlb: { value: null }, tNrm: { value: null }, tFol: { value: null }, uFull: { value: 0 }, uWind: { value: 0 }, uCave: { value: .06 }, uDay: { value: 0 },
  uSeason: { value: 0 }, uSnow: { value: 0 }, uSee: { value: new THREE.Vector4(0, 0, 0, 0) },
  tNoi: { value: null }, uTime: { value: 0 }, uCloud: { value: 0 }, uFig: { value: 0 }, tFig: { value: null }, mFig: { value: new THREE.Matrix4() }, uLamp: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uDark: { value: 0 }, uAir: { value: new THREE.Color() }, uFar: { value: new THREE.Color() }, uLo: { value: new THREE.Color() }, uHi: { value: new THREE.Color() }, uDry: { value: new THREE.Color() } };      // season 0 to 3; how much snow lies; where the farmer is, so that trees in front of the camera give way (w: on)
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Could not load ' + src.slice(0, 40))); i.src = src; });
// the painted branches: 8 tiles of 512 px. Clear pixels get the colour of the leaves, so that no dark edge shows from far away.
async function loadFoliage(renderer, src) {
  const im = await load(src), S = im.width / 4, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true }), data = new Uint8Array(S * S * 32);
  for (let i = 0; i < 8; i++) { g.setTransform(1, 0, 0, -1, 0, S); g.clearRect(0, 0, S, S); g.drawImage(im, (i % 4) * S, (i >> 2) * S, S, S, 0, 0, S, S); const d = g.getImageData(0, 0, S, S).data, m = [0, 0, 0]; let n = 0; for (let k = 0; k < d.length; k += 4) if (d[k + 3] > 200) { n++; for (let q = 0; q < 3; q++) m[q] += d[k + q]; } for (let k = 0; k < d.length; k += 4) if (d[k + 3] < 24) for (let q = 0; q < 3; q++) d[k + q] = m[q] / n; data.set(d, i * S * S * 4); }
  const t = new THREE.DataArrayTexture(data, S, S, 8); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy()); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
// a picture with four square tiles in each row becomes a stack of repeating textures
export async function arrayTexture(renderer, src, cs) {
    const im = await load(src), S = im.width / 4, N = 4 * Math.round(im.height / S), c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true }), data = new Uint8Array(S * S * 4 * N);
    for (let i = 0; i < N; i++) { g.setTransform(1, 0, 0, -1, 0, S); g.drawImage(im, (i % 4) * S, (i >> 2) * S, S, S, 0, 0, S, S); data.set(g.getImageData(0, 0, S, S).data, i * S * S * 4); }
    const t = new THREE.DataArrayTexture(data, S, S, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy()); t.colorSpace = cs; t.needsUpdate = true; return t;
}
export async function loadTextures(renderer, alb, nrm, fol) {
  shared.tAlb.value = await arrayTexture(renderer, alb, THREE.SRGBColorSpace); shared.tNrm.value = await arrayTexture(renderer, nrm, THREE.NoColorSpace); shared.tFol.value = await loadFoliage(renderer, fol);
}
const swap = (s, [a, b]) => { if (!s.includes(a)) throw new Error('shader: ' + a); return s.replace(a, b); };
// the square: stones laid in rings. Gives the colour, and in n how the surface leans
const PAVE = `float hs(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5); }
vec3 pave(vec2 p,out vec3 n){ float r=length(p),w=.44,k=floor(r/w),c=max(5.,floor((k+.5)*w*6.283/.60)),a=atan(p.y,p.x)/6.28318+.5,u=a*c+hs(vec2(k,3.)),id=floor(u); float big=mod(k,5.)<.5?1.:0.;
 vec2 hf=vec2((k+.5)*w*3.14159/c,w*.5),f=vec2((fract(u)-.5)*2.*hf.x,(fract(r/w)-.5)*w),q=abs(f)-hf+.095+.03*hs(vec2(id,k)); float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.07,px=max(length(dFdx(p)),length(dFdy(p))); float m=smoothstep(px*.7+.008,-px*.7-.008,d),h=smoothstep(.0,-.07,d);
 vec2 e=r>.01?p/r:vec2(1.,0.),s=(q.x>q.y?vec2(sign(f.x),0.):vec2(0.,sign(f.y)))*(1.-h)*m*.55+(vec2(hs(vec2(id,k+7.)),hs(vec2(id,k+9.)))-.5)*.16*m; n=vec3(e*s.y+vec2(-e.y,e.x)*s.x,0.);
 float t=hs(vec2(id*1.7,k)); vec3 st=mix(mix(vec3(.40,.37,.34),vec3(.62,.55,.46),t),vec3(.50,.33,.25),step(.86,hs(vec2(id,k*3.)))*.6); st=mix(st,vec3(.36,.37,.40)*(.85+.4*t),big); vec4 z=texture2D(tNoi,p*.55); st*=.80+.42*z.r+.10*(z.a-.5); vec3 gap=mix(vec3(.17,.14,.10),vec3(.17,.25,.07),smoothstep(.5,.72,texture2D(tNoi,p*.13).g)); return mix(gap,st*(.82+.18*h),m); }`;
export function makeMaterial(opt = {}, { wind = false, gloss = false, leafy = false, ground = null, body = false } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, ...opt });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared); takeSun(s, !ground, body); if (ground) s.fragmentShader = s.fragmentShader.replace('#include <common>', () => '#include <common>\n' + MEADOW);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec2 auv; attribute vec3 adat; varying vec2 vAuv; varying vec3 vDat; uniform float uWind;`).replace('#include <begin_vertex>', `#include <begin_vertex>
vAuv=auv; vDat=adat;` + (leafy ? `
#ifdef USE_INSTANCING
 vec2 wq=instanceMatrix[3].xz;
#else
 vec2 wq=modelMatrix[3].xz;
#endif
 if(adat.x>39.5){ float wp=wq.x*.7+wq.y*.5+position.y*.9; transformed.x+=sin(uWind*1.5+wp+position.z)*.045*auv.y; transformed.y+=sin(uWind*2.1+wp*1.7+position.x)*.03*auv.y; }` : '') + (wind ? `
#ifdef USE_INSTANCING
 float wp=instanceMatrix[3].x*.7+instanceMatrix[3].z*.5; float wh=position.y*position.y;
 transformed.x+=sin(uWind*1.7+wp)*wh*.10; transformed.z+=cos(uWind*1.3+wp*1.3)*wh*.07;
#endif` : ''));
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
precision highp sampler2DArray;
uniform sampler2DArray tAlb,tNrm; uniform float uFull,uCave,uDay,uDark,uSeason,uSnow; uniform vec4 uSee; varying vec2 vAuv; varying vec3 vDat;`)
      .replace('#include <map_fragment>', `
 float lay=floor(vDat.x+.5); vec3 tA=texture(tAlb,vec3(vAuv,lay)).rgb; vec3 tN=texture(tNrm,vec3(vAuv,lay)).rgb;
 if(lay==0.||lay==17.||(lay>3.5&&lay<6.5)){ vec3 big=texture(tAlb,vec3(vAuv*.21+.37,lay)).rgb; tA=mix(tA,big,lay==6.?.2:.4); }
 if(lay==10.) tA=mix(tA,vec3(dot(tA,vec3(.33)))*vec3(1.04,1.,.95),.5);
 if(lay==4.||lay==13.){ float g=dot(tA,vec3(.33)); if(uSeason==2.) tA=mix(tA,g*vec3(1.75,1.25,.42),.55); else if(uSeason==3.) tA=mix(tA,g*vec3(1.3,1.15,.75),.6); else if(uSeason==0.) tA*=vec3(1.0,1.12,.95); }
 diffuseColor.rgb*=tA*vDat.z;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(tN.b,lay==10.?.6:.2,1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=(lay==10.)?.45*(1.-smoothstep(.55,.75,tN.b)):(lay==19.?.4:0.);')
      .replace('#include <normal_fragment_maps>', `{
 vec3 mN; mN.xy=(tN.xy*2.-1.)*((lay>9.5&&lay<15.5)||lay==19.?.4:1.); mN.z=sqrt(max(.05,1.-dot(mN.xy,mN.xy)));
 vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition); vec2 s0=dFdx(vAuv),s1=dFdy(vAuv);
 vec3 q1p=cross(q1,normal),q0p=cross(normal,q0); vec3 T=q1p*s0.x+q0p*s1.x,B=q1p*s0.y+q0p*s1.y; float dt=max(dot(T,T),dot(B,B)); float sc=dt==0.?0.:inversesqrt(dt);
 normal=normalize(T*sc*mN.x+B*sc*mN.y+normal*mN.z); }
 if(uSnow>0.&&lay!=36.&&(lay<31.5||lay>39.5)){ float up=(normalize(vNormal)*mat3(viewMatrix)).y; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.40,.455,.56)*(.72+.45*texture(tAlb,vec3(vAuv,5.)).g),uSnow*smoothstep(.35,.75,up)*smoothstep(.62,.85,vDat.y)); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>`)
      .replace('#include <aomap_fragment>', `float occ=mix(uCave+(1.-uCave)*vDat.y*vDat.y*(1.6-.6*vDat.y),1.,uFull);
 reflectedLight.indirectDiffuse*=occ; reflectedLight.indirectSpecular*=occ; reflectedLight.indirectDiffuse+=uDay*diffuseColor.rgb*((lay==13.||lay==16.||lay==28.)?.26:.11); reflectedLight.indirectDiffuse+=uFull*diffuseColor.rgb*.35;`);
    if (ground) {      // the surface comes from a map (see groundMap), so that paths and shores have soft, natural edges
      s.uniforms.tMap = { value: ground.map }; const G = (n, l) => ` if(gw.${n}>.004){ vec3 a=textureGrad(tAlb,vec3(vAuv,${l}.),gx,gy).rgb; float h=gw.${n}*(.55+dot(a,vec3(.6))); gs+=h; tA+=a*h; tN+=textureGrad(tNrm,vec3(vAuv,${l}.),gx,gy).rgb*h; if(h>gb){ gb=h; lay=${l}.; } }`;
      s.vertexShader = swap(swap(s.vertexShader, ['varying vec2 vAuv;', 'varying vec2 vAuv,vGr;']), ['vAuv=auv;', `vAuv=auv; vGr=position.xz/${ground.size.toFixed(1)}+.5;`]);
      s.fragmentShader = [['varying vec2 vAuv;', 'varying vec2 vAuv,vGr; uniform sampler2D tMap;'], ['void main() {', PAVE + '\nvoid main() {'], ['vec3 tA=texture(tAlb,vec3(vAuv,lay)).rgb; vec3 tN=texture(tNrm,vec3(vAuv,lay)).rgb;', `vec3 tA=vec3(0.),tN=vec3(0.); float gd=.3,lip=1.; vec2 gx=dFdx(vAuv),gy=dFdy(vAuv);
 if(max(abs(vGr.x-.5),abs(vGr.y-.5))>.498){ tA=texture(tAlb,vec3(vAuv,lay)).rgb; tN=texture(tNrm,vec3(vAuv,lay)).rgb; } else { vec3 m=texture2D(tMap,vGr).rgb; float gn=texture2D(tNoi,vWp.xz*.41).g*.9+texture2D(tNoi,vWp.xz*1.3).r*.35-.60; m=m+gn*.27*step(.02,m)*step(m,vec3(.98)); { float b=max(m.r,max(m.g,m.b)); lip=mix(1.,.52+.48*smoothstep(.50,.86,b),step(.44,b)*step(m.b,.4)); } m=smoothstep(.44,.56,m); vec4 gw=vec4(m,max(0.,1.-m.r-m.g-m.b)); float gs=0.,gb=0.;
${G('r', 31)}
${G('g', 6)}
${G('b', 17)}
 if(gw.a>.004){ float h=gw.a*.95; gd=textureGrad(tAlb,vec3(vAuv,4.),gx,gy).g; gs+=h; tA+=vec3(.2)*h; tN+=vec3(.5,.5,.85)*h; if(h>gb){ gb=h; lay=4.; } }
 tA/=gs; tN/=gs; }
 tA*=lay==4.?1.:lip; { vec2 P=vWp.xz; vec4 z=texture2D(tNoi,P*.05); if(lay==4.){ float d=gd,near=smoothstep(26.,12.,length(vViewPosition)); tA=meadow(P)*(.70+.95*d)*mix(1.,.80,near); } else if(lay==6.&&length(P-vec2(${PLAZA.x.toFixed(1)},${PLAZA.z.toFixed(1)}))<${(PLAZA.r + 1.2).toFixed(1)}){ vec3 pn; tA=pave(P-vec2(${PLAZA.x.toFixed(1)},${PLAZA.z.toFixed(1)}),pn)*1.12*lip; tN=vec3(.5+pn.x*.5,.5+pn.y*.5,.82); } else if(lay==6.&&(normalize(vNormal)*mat3(viewMatrix)).y<.86){ vec3 un=normalize(vNormal)*mat3(viewMatrix); vec2 q=(abs(un.x)>abs(un.z)?vWp.zy:vWp.xy)*vec2(.20,.26); q.y+=.10*z.r; vec3 a=texture(tAlb,vec3(q,0.)).rgb,b=texture(tAlb,vec3(q*.31+.4,0.)).rgb; float ly=vWp.y*1.15+z.r*1.4+z.g*.7+.5*texture2D(tNoi,P*.23).r,bd=smoothstep(.0,.10,abs(fract(ly)-.5)); tA=mix(a,b,.35)*vec3(1.62,1.45,1.24)*(.62+.38*bd)*(.86+.28*fract(floor(ly)*.618)); tA=mix(tA,meadow(P)*.55,smoothstep(.60,.84,un.y+.12*(z.r-.5))*.85); tN=texture(tNrm,vec3(q,0.)).rgb; } else if(lay==6.||lay==31.){ vec3 av=textureGrad(tAlb,vec3(vAuv,lay),gx*40.,gy*40.).rgb; tA=mix(av*lip,tA,.82); tA*=mix(vec3(1.02,.96,.88),vec3(1.24,1.16,1.02),z.r)*(lay==31.?vec3(1.62,1.45,1.22):vec3(1.66,1.48,1.26)); } else if(lay==17.){ vec2 q=abs(P-vec2(${(FIELD.x + FIELD.w / 2).toFixed(1)},${(FIELD.z + FIELD.h / 2).toFixed(1)}))-vec2(${(FIELD.w / 2).toFixed(1)},${(FIELD.h / 2).toFixed(1)}); if(max(q.x,q.y)<.1){ gx*=1.3; gy*=1.3; float d=textureGrad(tAlb,vec3(vAuv*1.3,30.),gx,gy).g; float fu=abs(fract(P.y+.06*sin(P.x*2.1)+.05*z.r)-.5)*2.,lp=texture2D(tNoi,P*.62).g; vec3 so=mix(vec3(.23,.125,.062),vec3(.56,.345,.19),smoothstep(.02,.36,d+z.g*.12+(lp-.5)*.16))*mix(.70,1.14,smoothstep(.05,.75,fu)); tN.y=clamp(tN.y+(fract(P.y+.06*sin(P.x*2.1)+.05*z.r)>.5?.13:-.13)*(1.-fu*.6),0.,1.); float g=smoothstep(.60,.80,texture2D(tNoi,P*.09).r*.6+texture2D(tNoi,P*.31).g*.4+.10*d); tA=mix(so,meadow(P)*(.6+.9*d),g*.8); } } }`]].reduce(swap, s.fragmentShader);
    }
    if (ground) { s.fragmentShader = [[' if(lay==0.||lay==17.', ' if(false&&lay==17.'], ['#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
void earthLight(const in IncidentLight l,const in vec3 p,const in vec3 n,const in vec3 v,const in vec3 c,const in PhysicalMaterial m,inout ReflectedLight r){ r.directDiffuse+=saturate(dot(n,l.direction))*l.color*BRDF_Lambert(m.diffuseColor); }
#undef RE_Direct
#define RE_Direct earthLight`]].reduce(swap, s.fragmentShader); }      // the ground does not shine
    if (body) s.fragmentShader = s.fragmentShader.replace('if(uSnow>0.&&', 'if(false&&');      // people and animals shake the snow off
    if (body) s.fragmentShader = swap(s.fragmentShader, ['#include <opaque_fragment>', `{ float up=dot(normal,normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz))*.5+.5,ed=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.2); outgoingLight+=uDay*up*ed*mix(vec3(.30,.36,.46),diffuseColor.rgb*1.5,.55)*(lay==32.||lay==36.?0.:.50);      // the sky on their edges
 if(lay==37.){ outgoingLight+=diffuseColor.rgb*uDay*vec3(.17,.075,.05)*(1.-.5*up); } }      // skin lets some light through
#include <opaque_fragment>`]);
    if (leafy) s.fragmentShader = [
      ['uniform sampler2DArray tAlb,tNrm;', 'uniform sampler2DArray tAlb,tNrm,tFol; bool fol;'], ['vec3 tA=texture(tAlb,vec3(vAuv,lay)).rgb; vec3 tN=texture(tNrm,vec3(vAuv,lay)).rgb;', 'if(uSee.w>0.){ vec3 e=(viewMatrix*vec4(uSee.xyz,1.)).xyz,v=-vViewPosition; float k=dot(v,e)/dot(e,e); if(k<.93){ float r=length(v-e*max(k,0.)); float R=mix(1.6,3.8,clamp(k,0.,1.)); if(r<R&&fract(dot(floor(gl_FragCoord.xy),vec2(.7549,.5698)))>=smoothstep(.72,1.,r/R)) discard; } } vec3 tA,tN;'],
      [' if(lay==0.||', ` fol=lay>39.5; if(fol){ vec2 px=vec2(length(dFdx(vAuv)),length(dFdy(vAuv)))*512.; float ml=max(0.,log2(max(px.x,px.y)+1e-6)); vec4 F=texture(tFol,vec3(vAuv,lay-40.));
 vec3 gn=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition))); float fa=F.a*(1.+.28*ml)*smoothstep(.04,.30,abs(dot(gn,normalize(vViewPosition)))); fa=(fa-.45)/max(fwidth(fa),1e-3)+.5; if(fa<.5) discard; tA=F.rgb; float sp=floor((lay-40.)*.5),g=dot(tA,vec3(.33));
 if(sp==3.) tA=uSeason<1.5?g*vec3(.72,1.35,.42):tA; else if(sp>0.5&&uSeason==2.) tA=g*(sp<1.5?vec3(2.1,1.45,.32):vec3(2.1,.86,.30)); else if(sp>1.5&&uSeason==0.) tA=mix(tA,g*vec3(1.1,1.5,.5),.4);
 if(sp>.5&&uSeason==3.&&fract(sin(dot(floor(vAuv*9.)+lay,vec2(12.98,78.2)))*43758.5)>.16) discard; tN=vec3(.5,.5,.72); }
 else { tA=texture(tAlb,vec3(vAuv,lay)).rgb; tN=texture(tNrm,vec3(vAuv,lay)).rgb; }\n if(lay==0.||`],
      ['#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n if(fol) normal=normalize(vNormal);'],      // lit as part of a round crown, whichever side is seen
      ['{\n vec3 mN;', 'if(!fol){\n vec3 mN;'],
      ['#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
void leafLight(const in IncidentLight l,const in vec3 p,const in vec3 n,const in vec3 v,const in vec3 c,const in PhysicalMaterial m,inout ReflectedLight r){ if(fol) r.directDiffuse+=saturate(dot(n,l.direction))*l.color*BRDF_Lambert(m.diffuseColor); else RE_Direct_Physical(l,p,n,v,c,m,r); }
#undef RE_Direct
#define RE_Direct leafLight`],      // leaves do not shine
      ['#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n if(fol){ material.specularColor*=.2; material.specularF90=.08; }'], ['((lay==13.||', '((fol||lay==13.||']].reduce(swap, s.fragmentShader);
    if (gloss) for (const [a, b] of [
      [' diffuseColor.rgb*=tA*vDat.z;', ' if(lay>31.5){ tN=vec3(.5,.5,lay==32.?.30:lay==33.?.06:lay==34.?.10:lay==35.?.85:lay==36.?.12:lay==38.?.36:.55); tA=lay==33.?vec3(3.6,4.2,4.8):lay==38.?vec3(mix(1.,dot(texture(tAlb,vec3(vAuv*1.3,10.)).rgb,vec3(1.))/max(.06,dot(textureLod(tAlb,vec3(.5,.5,10.),9.).rgb,vec3(1.))),.50)):vec3(1.); }\n diffuseColor.rgb*=tA*vDat.z;'],
      ['float roughnessFactor=', 'float roughnessFactor=lay>31.5?tN.b:'], ['float metalnessFactor=', 'float metalnessFactor=lay==34.?1.:lay==38.?.28:lay==33.?.55:'],
      ['#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n if(lay==36.) totalEmissiveRadiance+=diffuseColor.rgb*mix(vec3(.30),vec3(3.4,2.3,1.1),uDark);'],
      ['+=uDay*diffuseColor.rgb*', '+=(lay==34.?.12:1.)*uDay*diffuseColor.rgb*']]) s.fragmentShader = swap(s.fragmentShader, [a, b]);
  };
  m.customProgramCacheKey = () => 'mine' + wind + gloss + leafy + !!ground + body; return m;
}
// draws the shadows of painted branches in the shape of their leaves
export function leafDepth() {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  m.onBeforeCompile = s => { s.uniforms.tFol = shared.tFol; s.vertexShader = [['#include <common>', '#include <common>\nattribute vec2 auv; attribute vec3 adat; varying vec2 vAuv; varying float vLay;'], ['#include <begin_vertex>', '#include <begin_vertex>\nvAuv=auv; vLay=adat.x;']].reduce(swap, s.vertexShader); s.fragmentShader = [['#include <common>', '#include <common>\nprecision highp sampler2DArray; uniform sampler2DArray tFol; varying vec2 vAuv; varying float vLay;'], ['void main() {', 'void main() {\n if(vLay>39.5&&texture(tFol,vec3(vAuv,vLay-40.)).a<.4) discard;']].reduce(swap, s.fragmentShader); };
  return m;
}
// far mountains: woods at the foot, then rock, and snow where it can lie
export function mountainMaterial() {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, fog: false });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, { tAlb: shared.tAlb, uSeason: shared.uSeason, uSnow: shared.uSnow, uDay: shared.uDay, uAir: shared.uAir, uFar: shared.uFar });
    s.vertexShader = [['#include <common>', '#include <common>\nvarying vec3 vW,vN;'], ['#include <begin_vertex>', '#include <begin_vertex>\nvW=position; vN=normal;']].reduce(swap, s.vertexShader);
    s.fragmentShader = [['#include <common>', '#include <common>\nprecision highp sampler2DArray; uniform sampler2DArray tAlb; uniform float uSeason,uSnow,uDay; uniform vec3 uAir,uFar; varying vec3 vW,vN;'], ['#include <map_fragment>', `
 vec3 n=normalize(vN),w=abs(n); w=w*w; w/=w.x+w.y+w.z; vec3 q=vW*.020; q.y*=1.1; float far=smoothstep(290.,430.,length(vW.xz));
 float g=dot(texture(tAlb,vec3(q.zy,0.)).rgb*w.x+texture(tAlb,vec3(q.xz,0.)).rgb*w.y+texture(tAlb,vec3(q.xy,0.)).rgb*w.z,vec3(.33)), b=dot(texture(tAlb,vec3(q.zy*.27,0.)).rgb*w.x+texture(tAlb,vec3(q.xz*.27,0.)).rgb*w.y+texture(tAlb,vec3(q.xy*.27,0.)).rgb*w.z,vec3(.33)),e=(g-.45)*.9+(b-.45)*1.3;
 vec3 c=mix(vec3(.20,.21,.26),vec3(.50,.47,.47),smoothstep(-.35,.35,e));
 float t=texture(tAlb,vec3(vW.xz*.09,13.)).g+.6*texture(tAlb,vec3(vW.zy*.07,13.)).g,big=texture(tAlb,vec3(vW.xz*.006,5.)).g; vec3 f=mix(vec3(.030,.085,.045),vec3(.16,.30,.10),smoothstep(.10,.60,t)*(.5+.6*big)); f=mix(f,vec3(.24,.36,.13),smoothstep(.55,.85,n.y*big*1.35)*.5*(1.-far)); if(uSeason==2.) f=mix(f,mix(vec3(.42,.17,.04),vec3(.46,.33,.07),t),.62*step(.30,t)); f=mix(f,vec3(.62,.67,.74),uSnow*.6*smoothstep(.2,.5,t));
 float wood=max(1.-far*1.6,smoothstep(8.,-8.,vW.y-52.-e*44.)*smoothstep(.20,.45,n.y)); c=mix(c,f,clamp(wood,0.,1.));
 float snow=far*smoothstep(-.07,.07,(n.y-.52)*.75+(vW.y-mix(84.,34.,uSnow))*.011+e*.42); c=mix(c,vec3(.80,.86,.97)*(.92+.16*g),snow); diffuseColor.rgb=c;`], ['#include <aomap_fragment>', 'reflectedLight.indirectDiffuse+=uDay*diffuseColor.rgb*.10;'],
      ['#include <opaque_fragment>', `{ float r=length(vViewPosition),a=1.-exp(-max(0.,r-110.)/430.); a=clamp(a*mix(1.12,.62,smoothstep(20.,120.,vW.y)),0.,1.); outgoingLight=mix(outgoingLight,mix(uAir,uFar,smoothstep(0.,120.,vW.y)*.75),a); }      // the air between makes far things pale and blue
#include <opaque_fragment>`]].reduce(swap, s.fragmentShader); };
  return m;
}
