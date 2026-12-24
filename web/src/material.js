// One physically based material for everything: 32 texture layers in a texture array.
// With gloss, layers from 32 up are plain surfaces without a texture: 32 paint, 33 glass, 34 chrome, 35 rubber, 36 lamp, 37 plastic.
// With leafy, layers from 40 up are painted branches with transparency (tools/foliage.py), which sway in the wind.
// Per-vertex data: auv (texture coordinates), adat (layer, sky openness, tint)
import * as THREE from 'three';
export const shared = { tAlb: { value: null }, tNrm: { value: null }, tFol: { value: null }, uFull: { value: 0 }, uWind: { value: 0 }, uCave: { value: .06 }, uDay: { value: 0 } };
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
export function makeMaterial(opt = {}, { wind = false, gloss = false, leafy = false } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, ...opt });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared);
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
uniform sampler2DArray tAlb,tNrm; uniform float uFull,uCave,uDay; varying vec2 vAuv; varying vec3 vDat;`)
      .replace('#include <map_fragment>', `
 float lay=floor(vDat.x+.5); vec3 tA=texture(tAlb,vec3(vAuv,lay)).rgb; vec3 tN=texture(tNrm,vec3(vAuv,lay)).rgb;
 if(lay==0.||lay==17.||(lay>3.5&&lay<6.5)){ vec3 big=texture(tAlb,vec3(vAuv*.21+.37,lay)).rgb; tA=mix(tA,big,lay==6.?.2:.4); }
 if(lay==10.) tA=mix(tA,vec3(dot(tA,vec3(.33)))*vec3(1.04,1.,.95),.5);
 diffuseColor.rgb*=tA*vDat.z;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(tN.b,lay==10.?.6:.2,1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=(lay==10.)?.45*(1.-smoothstep(.55,.75,tN.b)):((lay==19.||lay==30.)?.4:0.);')
      .replace('#include <normal_fragment_maps>', `{
 vec3 mN; mN.xy=(tN.xy*2.-1.)*((lay>9.5&&lay<15.5)||lay==19.?.4:1.); mN.z=sqrt(max(.05,1.-dot(mN.xy,mN.xy)));
 vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition); vec2 s0=dFdx(vAuv),s1=dFdy(vAuv);
 vec3 q1p=cross(q1,normal),q0p=cross(normal,q0); vec3 T=q1p*s0.x+q0p*s1.x,B=q1p*s0.y+q0p*s1.y; float dt=max(dot(T,T),dot(B,B)); float sc=dt==0.?0.:inversesqrt(dt);
 normal=normalize(T*sc*mN.x+B*sc*mN.y+normal*mN.z); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>`)
      .replace('#include <aomap_fragment>', `float occ=mix(uCave+(1.-uCave)*vDat.y*vDat.y*(1.6-.6*vDat.y),1.,uFull);
 reflectedLight.indirectDiffuse*=occ; reflectedLight.indirectSpecular*=occ; reflectedLight.indirectDiffuse+=uDay*diffuseColor.rgb*((lay==13.||lay==16.||lay==28.||lay==29.)?.26:.11); reflectedLight.indirectDiffuse+=uFull*diffuseColor.rgb*.35;`);
    if (leafy) s.fragmentShader = [
      ['uniform sampler2DArray tAlb,tNrm;', 'uniform sampler2DArray tAlb,tNrm,tFol; bool fol;'], ['vec3 tA=texture(tAlb,vec3(vAuv,lay)).rgb; vec3 tN=texture(tNrm,vec3(vAuv,lay)).rgb;', 'vec3 tA,tN;'],
      [' if(lay==0.||', ` fol=lay>39.5; if(fol){ vec2 px=vec2(length(dFdx(vAuv)),length(dFdy(vAuv)))*512.; float ml=max(0.,log2(max(px.x,px.y)+1e-6)); vec4 F=texture(tFol,vec3(vAuv,lay-40.));
 vec3 gn=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition))); float fa=F.a*(1.+.28*ml)*smoothstep(.04,.30,abs(dot(gn,normalize(vViewPosition)))); fa=(fa-.45)/max(fwidth(fa),1e-3)+.5; if(fa<.5) discard; tA=F.rgb; tN=vec3(.5,.5,.72); }
 else { tA=texture(tAlb,vec3(vAuv,lay)).rgb; tN=texture(tNrm,vec3(vAuv,lay)).rgb; }\n if(lay==0.||`],
      ['#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n if(fol) normal=normalize(vNormal);'],      // lit as part of a round crown, whichever side is seen
      ['{\n vec3 mN;', 'if(!fol){\n vec3 mN;'],
      ['#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
void leafLight(const in IncidentLight l,const in vec3 p,const in vec3 n,const in vec3 v,const in vec3 c,const in PhysicalMaterial m,inout ReflectedLight r){ if(fol) r.directDiffuse+=saturate(dot(n,l.direction))*l.color*BRDF_Lambert(m.diffuseColor); else RE_Direct_Physical(l,p,n,v,c,m,r); }
#undef RE_Direct
#define RE_Direct leafLight`],      // leaves do not shine
      ['#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n if(fol){ material.specularColor*=.2; material.specularF90=.08; }'], ['((lay==13.||', '((fol||lay==13.||']].reduce(swap, s.fragmentShader);
    if (gloss) for (const [a, b] of [
      [' diffuseColor.rgb*=tA*vDat.z;', ' if(lay>31.5){ tN=vec3(.5,.5,lay==32.?.30:lay==33.?.06:lay==34.?.10:lay==35.?.85:lay==36.?.12:.55); tA=lay==33.?vec3(3.6,4.2,4.8):vec3(1.); }\n diffuseColor.rgb*=tA*vDat.z;'],
      ['float roughnessFactor=', 'float roughnessFactor=lay>31.5?tN.b:'], ['float metalnessFactor=', 'float metalnessFactor=lay==34.?1.:lay==33.?.55:'],
      ['#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n if(lay==36.) totalEmissiveRadiance+=diffuseColor.rgb*.45;'],
      ['+=uDay*diffuseColor.rgb*', '+=(lay==34.?.12:1.)*uDay*diffuseColor.rgb*']]) s.fragmentShader = swap(s.fragmentShader, [a, b]);
  };
  m.customProgramCacheKey = () => 'mine' + wind + gloss + leafy; return m;
}
// draws the shadows of painted branches in the shape of their leaves
export function leafDepth() {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  m.onBeforeCompile = s => { s.uniforms.tFol = shared.tFol; s.vertexShader = [['#include <common>', '#include <common>\nattribute vec2 auv; attribute vec3 adat; varying vec2 vAuv; varying float vLay;'], ['#include <begin_vertex>', '#include <begin_vertex>\nvAuv=auv; vLay=adat.x;']].reduce(swap, s.vertexShader); s.fragmentShader = [['#include <common>', '#include <common>\nprecision highp sampler2DArray; uniform sampler2DArray tFol; varying vec2 vAuv; varying float vLay;'], ['void main() {', 'void main() {\n if(vLay>39.5&&texture(tFol,vec3(vAuv,vLay-40.)).a<.4) discard;']].reduce(swap, s.fragmentShader); };
  return m;
}
