// Flat-shaded textured geometry, and the sky.
import * as THREE from 'three';
export const M4 = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));

export class Geo {              // accumulates flat triangles in the shared vertex format
  constructor() { this.p = []; this.n = []; this.u = []; this.d = []; }
  tri(P, lay, U, ao = 1, t = 1) {
    const [a, b, c] = P, n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)); if (n.lengthSq() < 1e-12) return; n.normalize();
    P.forEach((v, i) => { this.p.push(v.x, v.y, v.z); this.n.push(n.x, n.y, n.z); this.u.push(U[i][0], U[i][1]); this.d.push(lay, Array.isArray(ao) ? ao[i] : ao, Array.isArray(t) ? t[i] : t); });
  }
  add(g, m, lay, scale = 1, { grain = '', tint = 1, vary = 0, R = Math.random, jit = 0 } = {}) {
    g = g.index ? g.toNonIndexed() : g; const q = g.attributes.position, J = new Map();
    const jv = v => { if (!jit) return v; const k = v.toArray().map(e => e.toFixed(3)).join(); if (!J.has(k)) J.set(k, v.clone().multiplyScalar(1 + (R() - .5) * jit)); return J.get(k).clone(); };
    for (let i = 0; i < q.count; i += 3) {
      const l = [0, 1, 2].map(k => jv(new THREE.Vector3().fromBufferAttribute(q, i + k))), n = l[1].clone().sub(l[0]).cross(l[2].clone().sub(l[0])), a = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)]; let U;
      const s = new THREE.Vector3().setFromMatrixScale(m), w = l.map(v => v.clone().multiply(s));
      if (grain === 'cyl' && a[1] < Math.max(a[0], a[2])) { const t0 = Math.atan2(w[0].z, w[0].x); U = w.map(v => { let t = Math.atan2(v.z, v.x); if (Math.hypot(v.x, v.z) < 1e-4) t = t0; while (t - t0 > 3.2) t -= 2 * Math.PI; while (t0 - t > 3.2) t += 2 * Math.PI; return [t / Math.PI * scale, v.y * scale * .6]; }); }
      else if (grain === 'x') U = w.map(v => [(a[1] > a[2] ? v.z : v.y) * scale, v.x * scale]);
      else if (grain === 'z') U = w.map(v => [(a[1] > a[0] ? v.x : v.y) * scale, v.z * scale]);
      else U = w.map(v => a[0] >= a[1] && a[0] >= a[2] ? [v.z * scale, v.y * scale] : a[1] >= a[2] ? [v.x * scale, v.z * scale] : [v.x * scale, v.y * scale]);
      this.tri(l.map(v => v.applyMatrix4(m)), lay, U, 1, tint * (1 + (R() - .5) * vary));
    }
  }
  strip(pts, w, lay, side, tint = 1) {     // a grass blade: tapering ribbon
    for (let i = 0; i < pts.length - 1; i++) { const a = w * (1 - i / (pts.length - 1)), b = w * (1 - (i + 1) / (pts.length - 1)), A = pts[i], B = pts[i + 1], s = side, q = [A.clone().addScaledVector(s, -a), A.clone().addScaledVector(s, a), B.clone().addScaledVector(s, b), B.clone().addScaledVector(s, -b)], u = [[.1, i * .3], [.2, i * .3], [.2, i * .3 + .3], [.1, i * .3 + .3]], t = tint * (.62 + .38 * (i + 1) / (pts.length - 1)); this.tri([q[0], q[1], q[2]], lay, [u[0], u[1], u[2]], 1, t); if (b > 1e-4) this.tri([q[0], q[2], q[3]], lay, [u[0], u[2], u[3]], 1, t); }
  }
  build() { return buildGeo(this.p, this.n, this.u, this.d); }
}
export function buildGeo(p, n, u, d) { const g = new THREE.BufferGeometry(), F = a => a instanceof Float32Array ? a : new Float32Array(a); g.setAttribute('position', new THREE.BufferAttribute(F(p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(F(n), 3)); g.setAttribute('auv', new THREE.BufferAttribute(F(u), 2)); g.setAttribute('adat', new THREE.BufferAttribute(F(d), 3)); g.computeBoundingSphere(); return g; }

export function buildSky() {
  const u = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, cloud: { value: new THREE.Color() }, sunC: { value: new THREE.Color() }, sun: { value: new THREE.Vector3(0, 1, 0) }, t: { value: 0 }, star: { value: 0 } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `
varying vec3 d; uniform vec3 top,hor,cloud,sunC,sun; uniform float t,star;
float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y);} 
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);} 
float fb(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*vn(p); p=p*2.03+17.; a*=.5; } return s; }
void main(){ vec3 n=normalize(d); float y=max(n.y,0.); vec3 c=mix(hor,top,1.-exp(-y*4.2)); float s=max(dot(n,sun),0.);
 c+=sunC*(pow(s,900.)*6.+pow(s,40.)*.22+pow(s,6.)*.07); if(star>0.){ vec2 q=n.xz/(n.y+.35)*70.; float r=h2(floor(q)); c+=star*step(.992,r)*(1.-smoothstep(.0,.35,length(fract(q)-.5)))*step(0.,n.y); }
 vec2 p=n.xz/(y+.14)*.75+t*.004; float k=smoothstep(.52,.80,fb(p+fb(p*1.7)*.5))*smoothstep(0.,.12,n.y)*.85; c=mix(c,cloud*(1.+.35*pow(s,3.)),k);
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}` })); m.frustumCulled = false; m.renderOrder = -10; return m;
}
