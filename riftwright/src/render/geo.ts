import * as THREE from 'three';

/** Palette keys resolved when a model is built, so paint schemes recolor geometry directly. */
export type Pal = Record<string, string>;
const MATS: Record<string, [number, number, number]> = {
  // metalness, roughness, emissive
  a: [0.25, 0.52, 0], b: [0.3, 0.5, 0], s: [0.85, 0.36, 0], d: [0.6, 0.55, 0], k: [0.05, 0.85, 0], c: [0, 0.4, 2.6], w: [0.9, 0.25, 0], o: [0.8, 0.4, 0],
};
export const basePal: Pal = { s: '#8d9196', d: '#34363a', k: '#1a1a1c', w: '#d4d6d8', o: '#b98a4a', a: '#d99a1e', b: '#3a3d42', c: '#ffb347' };
export interface Opt { rx?: number; ry?: number; rz?: number; tx?: number; tz?: number; ch?: number; seg?: number; axis?: 'x' | 'y' | 'z'; m?: [number, number, number]; an?: [number, number, number]; sx?: number; sy?: number; sz?: number; det?: number; smooth?: boolean; open?: boolean; anY?: number; skew?: number }

const col = new THREE.Color(), v3 = new THREE.Vector3(), n3 = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), eul = new THREE.Euler(), quat = new THREE.Quaternion();
export class Geo {
  p: number[] = []; n: number[] = []; c: number[] = []; mt: number[] = []; an: number[] = [];
  spins: { geo: Geo; x: number; y: number; z: number; axis: 'x' | 'y' | 'z'; speed: number; kind: 'spin' | 'fire' }[] = [];
  private ox = 0; private oy = 0; private oz = 0; mir = 1; private stackv: [number, number, number, number][] = [];
  constructor(public pal: Pal = basePal) { }
  push(x: number, y: number, z: number, mir = this.mir) { this.stackv.push([this.ox, this.oy, this.oz, this.mir]); this.ox += x * this.mir; this.oy += y; this.oz += z; this.mir = mir; return this; }
  pop() { [this.ox, this.oy, this.oz, this.mir] = this.stackv.pop()!; return this; }
  spin(x: number, y: number, z: number, axis: 'x' | 'y' | 'z', speed: number, kind: 'spin' | 'fire' = 'spin') { const g = new Geo(this.pal); this.spins.push({ geo: g, x: this.ox + x * this.mir, y: this.oy + y, z: this.oz + z, axis, speed, kind }); return g; }
  private color(k: string, l = 1) { col.set(this.pal[k] ?? k); if (l !== 1) { col.r = Math.min(1, col.r * l + (l > 1 ? 0.05 : 0)); col.g = Math.min(1, col.g * l + (l > 1 ? 0.05 : 0)); col.b = Math.min(1, col.b * l + (l > 1 ? 0.05 : 0)); } return [col.r, col.g, col.b]; }
  /** Adds triangles from local points, applying rotation, offset, mirroring and flat normals. */
  private tris(pts: THREE.Vector3[], idx: number[], k: string, o: Opt, x: number, y: number, z: number, light?: (tri: number) => number, mat?: (tri: number) => [number, number, number] | undefined) {
    eul.set(o.rx ?? 0, (o.ry ?? 0) * this.mir, (o.rz ?? 0) * this.mir); quat.setFromEuler(eul); const q = pts.map((p) => { const r = p.clone(); if (o.skew) r.z += r.y * o.skew; r.applyQuaternion(quat); r.x = r.x + x * this.mir + this.ox; r.y += y + this.oy; r.z += z + this.oz; return r; });
    const base = o.m ?? MATS[k] ?? [0.1, 0.7, 0];
    for (let i = 0; i < idx.length; i += 3) {
      const A = q[idx[i]], B = q[idx[i + 1]], C = q[idx[i + 2]]; n3.crossVectors(e1.subVectors(B, A), e2.subVectors(C, A)).normalize(); if (!isFinite(n3.x)) continue; const cc = this.color(k, light?.(i / 3) ?? 1); const m = mat?.(i / 3) ?? base;
      for (const P of [A, B, C]) { this.p.push(P.x, P.y, P.z); this.n.push(n3.x, n3.y, n3.z); this.c.push(...cc); this.mt.push(...m); const a = o.an; if (a) { const w = o.anY !== undefined ? THREE.MathUtils.clamp((o.anY - P.y) / Math.max(0.01, o.anY), 0, 1.5) : a[0]; this.an.push(a[2] === 0 && o.anY !== undefined ? w * a[0] : a[0], a[1], a[2]); } else this.an.push(0, 0, 0); }
    }
  }
  /** Chamfered box. tx/tz scale the top face; edges are lighter and shinier, like worn paint. */
  box(w: number, h: number, d: number, x: number, y: number, z: number, k = 'a', o: Opt = {}) {
    const c = Math.min(o.ch ?? Math.min(w, h, d) * 0.16, Math.min(w, h, d) * 0.45); const X = w / 2, Y = h / 2, Z = d / 2; const pts: THREE.Vector3[] = []; const id: Record<string, number> = {};
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) { const add = (f: string, px: number, py: number, pz: number) => { const t = (py + Y) / h; const kx = 1 + ((o.tx ?? 1) - 1) * t, kz = 1 + ((o.tz ?? 1) - 1) * t; id[`${sx}${sy}${sz}${f}`] = pts.length; pts.push(new THREE.Vector3(px * kx, py, pz * kz)); }; add('x', sx * X, sy * (Y - c), sz * (Z - c)); add('y', sx * (X - c), sy * Y, sz * (Z - c)); add('z', sx * (X - c), sy * (Y - c), sz * Z); }
    const idx: number[] = []; const kind: number[] = []; const g = (a: number, b: number, e: number, s: string) => id[`${a}${b}${e}${s}`];
    const quad = (a: number, b: number, cc: number, dd: number, t: number, out: THREE.Vector3) => { n3.crossVectors(e1.subVectors(pts[b], pts[a]), e2.subVectors(pts[cc], pts[a])); if (n3.dot(out) < 0) idx.push(a, cc, b, a, dd, cc); else idx.push(a, b, cc, a, cc, dd); kind.push(t, t); };
    for (const s of [-1, 1]) { quad(g(s, -1, -1, 'x'), g(s, 1, -1, 'x'), g(s, 1, 1, 'x'), g(s, -1, 1, 'x'), 0, v3.set(s, 0, 0)); quad(g(-1, s, -1, 'y'), g(1, s, -1, 'y'), g(1, s, 1, 'y'), g(-1, s, 1, 'y'), 0, v3.set(0, s, 0)); quad(g(-1, -1, s, 'z'), g(1, -1, s, 'z'), g(1, 1, s, 'z'), g(-1, 1, s, 'z'), 0, v3.set(0, 0, s)); }
    if (c > 0.004) for (const a of [-1, 1]) for (const b of [-1, 1]) { quad(g(a, b, -1, 'x'), g(a, b, 1, 'x'), g(a, b, 1, 'y'), g(a, b, -1, 'y'), 1, v3.set(a, b, 0)); quad(g(a, -1, b, 'x'), g(a, 1, b, 'x'), g(a, 1, b, 'z'), g(a, -1, b, 'z'), 1, v3.set(a, 0, b)); quad(g(-1, a, b, 'y'), g(1, a, b, 'y'), g(1, a, b, 'z'), g(-1, a, b, 'z'), 1, v3.set(0, a, b)); for (const e of [-1, 1]) { const A = g(a, b, e, 'x'), B = g(a, b, e, 'y'), C = g(a, b, e, 'z'); n3.crossVectors(e1.subVectors(pts[B], pts[A]), e2.subVectors(pts[C], pts[A])); if (n3.dot(v3.set(a, b, e)) < 0) idx.push(A, C, B); else idx.push(A, B, C); kind.push(1); } }
    const glow = (o.m ?? MATS[k])?.[2]; const paint = k === 'a' || k === 'b'; this.tris(pts, idx, k, o, x, y, z, (t) => (kind[t] && !glow ? (paint ? 1.45 : 1.25) : 1), (t) => (kind[t] && paint ? [0.6, 0.36, 0] : undefined)); return this;
  }
  cyl(r1: number, r2: number, h: number, x: number, y: number, z: number, k = 's', o: Opt = {}) {
    const s = o.seg ?? 12; const pts: THREE.Vector3[] = []; const idx: number[] = []; const put = (r: number, yy: number) => { for (let i = 0; i < s; i++) { const a = (i / s) * Math.PI * 2; const p = new THREE.Vector3(Math.cos(a) * r * (o.sx ?? 1), yy, Math.sin(a) * r * (o.sz ?? 1)); if (o.axis === 'z') p.set(p.x, p.z, p.y); else if (o.axis === 'x') p.set(p.y, p.x, p.z); pts.push(p); } };
    const b = Math.min(h * 0.12, Math.max(r1, r2) * 0.14); const rows: [number, number][] = [[r1 - b, -h / 2], [r1, -h / 2 + b], [r2, h / 2 - b], [r2 - b, h / 2]]; for (const [r, yy] of rows) put(Math.max(0.001, r), yy); const flip = o.axis === 'z' || o.axis === 'x';
    const kind: number[] = []; const T = (a: number, B: number, c: number, t: number) => { if (flip) idx.push(a, B, c); else idx.push(a, c, B); kind.push(t); };
    for (let j = 0; j < 3; j++) for (let i = 0; i < s; i++) { const a = j * s + i, B = j * s + ((i + 1) % s), c = a + s, d = B + s; T(a, B, d, j === 1 ? 0 : 1); T(a, d, c, j === 1 ? 0 : 1); }
    for (let i = 1; i < s - 1; i++) { T(0, i + 1, i, 0); T(3 * s, 3 * s + i, 3 * s + i + 1, 0); } const glow = (o.m ?? MATS[k])?.[2]; this.tris(pts, idx, k, o, x, y, z, (t) => (kind[t] && !glow ? 1.25 : 1)); return this;
  }
  /** Low-poly ellipsoid. */
  sph(r: number, x: number, y: number, z: number, k = 'a', o: Opt = {}) { const g = new THREE.IcosahedronGeometry(r, o.det ?? 1); const a = g.attributes.position; const pts: THREE.Vector3[] = []; const idx: number[] = []; for (let i = 0; i < a.count; i++) { pts.push(new THREE.Vector3(a.getX(i) * (o.sx ?? 1), a.getY(i) * (o.sy ?? 1), a.getZ(i) * (o.sz ?? 1))); idx.push(i); } this.tris(pts, idx, k, o, x, y, z); return this; }
  cone(r: number, h: number, x: number, y: number, z: number, k = 's', o: Opt = {}) { return this.cyl(r, 0.012, h, x, y, z, k, { seg: 6, ...o }); }
  /** Ring standing in the given axis plane. */
  ring(R: number, t: number, x: number, y: number, z: number, k = 's', o: Opt = {}) { const g = new THREE.TorusGeometry(R, t, 5, o.seg ?? 20); const a = g.attributes.position, ix = g.index!; const pts: THREE.Vector3[] = []; for (let i = 0; i < a.count; i++) { const p = new THREE.Vector3(a.getX(i), a.getY(i), a.getZ(i)); if (o.axis === 'y') p.set(p.x, p.z, -p.y); else if (o.axis === 'x') p.set(p.z, p.y, -p.x); p.x *= o.sx ?? 1; p.y *= o.sy ?? 1; p.z *= o.sz ?? 1; pts.push(p); } this.tris(pts, Array.from(ix.array), k, o, x, y, z); return this; }
  /** Tapered limb between two points. */
  seg(ax: number, ay: number, az: number, bx: number, by: number, bz: number, r1: number, r2: number, k = 'a', o: Opt = {}) { const n = o.seg ?? 5; const d = new THREE.Vector3(bx - ax, by - ay, bz - az).normalize(); const u = new THREE.Vector3(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize(), v = new THREE.Vector3().crossVectors(d, u); const pts: THREE.Vector3[] = [], idx: number[] = []; for (let j = 0; j < 2; j++) for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, r = j ? r2 : r1; pts.push(new THREE.Vector3(j ? bx : ax, j ? by : ay, j ? bz : az).addScaledVector(u, Math.cos(a) * r).addScaledVector(v, Math.sin(a) * r)); } for (let i = 0; i < n; i++) { const q = (i + 1) % n; idx.push(i, q, n + q, i, n + q, n + i); } for (let i = 1; i < n - 1; i++) { idx.push(0, i + 1, i); idx.push(n, n + i, n + i + 1); } if (this.mir < 0) { /* mirrored copies flip winding; handled in tris */ } this.tris(pts, idx, k, o, 0, 0, 0); return this; }
  /** Row of rivets or bolts for scale. */
  bolts(n: number, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, r = 0.03, k = 'w') { for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 0.5; this.box(r * 2, r * 2, r * 2, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z0 + (z1 - z0) * t, k, { ch: r * 0.6 }); } return this; }
  build(): THREE.BufferGeometry { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aMat', new THREE.Float32BufferAttribute(this.mt, 3)); g.setAttribute('aAnim', new THREE.Float32BufferAttribute(this.an, 3)); g.computeBoundingSphere(); return g; }
  get empty() { return !this.p.length; }
}

const NOISE = /* glsl */`
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
export { NOISE };
export interface HullUniforms { uFlash: { value: number }; uDmg: { value: number }; uGlow: { value: number }; uGhost: { value: number }; uTint: { value: THREE.Color } }
/** Painted metal with grime, scorch damage and hit flash. One program shared by every part. */
export function hullMaterial(): THREE.MeshStandardMaterial & { u: HullUniforms } {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 }) as THREE.MeshStandardMaterial & { u: HullUniforms };
  m.u = { uFlash: { value: 0 }, uDmg: { value: 0 }, uGlow: { value: 1 }, uGhost: { value: 0 }, uTint: { value: new THREE.Color(1, 1, 1) } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, m.u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aMat; varying vec3 vMt; varying vec3 vOb;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMt=aMat; vOb=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vMt; varying vec3 vOb; uniform float uFlash,uDmg,uGlow,uGhost; uniform vec3 uTint;${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float g1=vn(vOb*3.1), g2=vn(vOb*vec3(11.,3.,11.)), g3=vn(vOb*23.);
        float em=step(.01,vMt.z);
        diffuseColor.rgb*=mix(mix(.72,1.06,smoothstep(.15,.7,g1*.6+g2*.4)),1.,em);
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.55,(1.-em)*smoothstep(.74,.82,g3*.6+g2*.4)*.5);
        float sc=smoothstep(1.05-uDmg*.95,1.25-uDmg*.95,g1*.7+g2*.45+.12); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.035,.03,.028),sc*(1.-em));
        diffuseColor.rgb*=uTint;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(vMt.y+(g2-.5)*.25+sc*.3,.12,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vMt.x*(1.-sc*.6);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance+=vColor.rgb*vMt.z*.6*uGlow*(1.-uDmg*.75);
        float rim=smoothstep(.62,1.25,uDmg)*smoothstep(.0,.25,sc)*(1.-smoothstep(.25,.7,sc)); totalEmissiveRadiance+=vec3(1.,.28,.05)*rim*1.1;
        totalEmissiveRadiance+=vec3(1.,.93,.85)*uFlash*.85;`)
      .replace('#include <opaque_fragment>', 'if(uGhost>.01){float fr=pow(1.-abs(dot(normalize(vNormal),vec3(0.,0.,1.))),1.6); if(vn(vOb*9.)<uGhost*.75-fr*.6)discard;}\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'hull'; return m;
}
