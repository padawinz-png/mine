// One physically based material for everything: 32 texture layers in a texture array.
// With gloss, layers from 32 up are plain surfaces without a texture: 32 paint, 33 glass, 34 chrome, 35 rubber, 36 lamp, 37 plastic.
// Per-vertex data: auv (texture coordinates), adat (layer, sky openness, tint)
import * as THREE from 'three';
export const shared = { tAlb: { value: null }, tNrm: { value: null }, uFull: { value: 0 }, uWind: { value: 0 }, uCave: { value: .06 }, uDay: { value: 0 } };
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Could not load ' + src.slice(0, 40))); i.src = src; });
export async function loadTextures(renderer, alb, nrm) {
  const mk = async (src, cs) => {
    const im = await load(src), S = im.width / 4, N = 4 * Math.round(im.height / S), c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true }), data = new Uint8Array(S * S * 4 * N);
    for (let i = 0; i < N; i++) { g.setTransform(1, 0, 0, -1, 0, S); g.drawImage(im, (i % 4) * S, (i >> 2) * S, S, S, 0, 0, S, S); data.set(g.getImageData(0, 0, S, S).data, i * S * S * 4); }
    const t = new THREE.DataArrayTexture(data, S, S, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy()); t.colorSpace = cs; t.needsUpdate = true; return t;
  };
  shared.tAlb.value = await mk(alb, THREE.SRGBColorSpace); shared.tNrm.value = await mk(nrm, THREE.NoColorSpace);
}
export function makeMaterial(opt = {}, { wind = false, gloss = false } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, ...opt });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec2 auv; attribute vec3 adat; varying vec2 vAuv; varying vec3 vDat; uniform float uWind;`).replace('#include <begin_vertex>', `#include <begin_vertex>
vAuv=auv; vDat=adat;` + (wind ? `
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
    if (gloss) for (const [a, b] of [
      [' diffuseColor.rgb*=tA*vDat.z;', ' if(lay>31.5){ tN=vec3(.5,.5,lay==32.?.30:lay==33.?.06:lay==34.?.10:lay==35.?.85:lay==36.?.12:.55); tA=lay==33.?vec3(3.6,4.2,4.8):vec3(1.); }\n diffuseColor.rgb*=tA*vDat.z;'],
      ['float roughnessFactor=', 'float roughnessFactor=lay>31.5?tN.b:'], ['float metalnessFactor=', 'float metalnessFactor=lay==34.?1.:lay==33.?.55:'],
      ['#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n if(lay==36.) totalEmissiveRadiance+=diffuseColor.rgb*.45;'],
      ['+=uDay*diffuseColor.rgb*', '+=(lay==34.?.12:1.)*uDay*diffuseColor.rgb*']]) { if (!s.fragmentShader.includes(a)) throw new Error('shader: ' + a); s.fragmentShader = s.fragmentShader.replace(a, b); }
  };
  m.customProgramCacheKey = () => 'mine' + wind + gloss; return m;
}
