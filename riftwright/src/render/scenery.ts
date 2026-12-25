import * as THREE from 'three';
import { RNG, TAU } from '../core/util';
import { MATS } from '../data/materials';
import type { Region } from '../data/world';
import { HALF, type GameMap, type Ore } from '../sim/map';
import { Geo, NOISE } from './geo';
import { Batch, animDepth, creatureMaterial, uTime } from './units';

type V3 = [number, number, number];
const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), E = new THREE.Euler();
const place = (b: Batch, x: number, y: number, z: number, ry: number, sx: number, sy: number, sz: number, tilt = 0) => { P.set(x, y, z); E.set(tilt, ry, tilt * 0.6); Q.setFromEuler(E); S.set(sx, sy, sz); M.compose(P, Q, S); b.add(M, 0, 0, 0, 0, 0, 0, 0, 0, (x * 7.1 + z * 3.3) % 6.28); };
const DUST: V3 = [0, 0.95, 0];

/** Obstacle rocks: unit radius, unit height, four variants per biome. */
function rock(kind: Region['prop'], v: number, pal: Region['pal']): Geo {
  const g = new Geo(); const r = new RNG(v * 77 + kind.length * 13 + 5); const { rock: A, rock2: B, accent: C } = pal;
  const blob = (x: number, z: number, R: number, h: number, k: string, k2: string, layers = 4) => { let y = -0.1; for (let i = 0; i < layers; i++) { const t = i / layers, hh = h / layers; const rr = R * (1 - t * r.range(0.18, 0.42)) * r.range(0.92, 1.08); g.cyl(rr * 1.04, rr * r.range(0.86, 0.98), hh * 1.08, x + r.range(-0.05, 0.05), y + hh / 2, z + r.range(-0.05, 0.05), i % 2 ? k2 : k, { seg: 7 + (i % 2), ry: r.range(0, 3), m: DUST, sx: r.range(0.9, 1.1) }); y += hh; } };
  if (kind === 'spire') { blob(0, 0, 0.98, 1, A, B, 4 + (v % 2)); if (v > 0) blob(0.55 * (v % 2 ? 1 : -1), 0.45, 0.45, 0.55, B, A, 3); if (v === 3) g.cyl(0.05, 0.05, 1.1, -0.3, 1.1, 0.1, '#5a4a3c', { rz: 0.2, m: [0.6, 0.6, 0] }).box(0.6, 0.05, 0.05, -0.35, 1.5, 0.1, '#5a4a3c', { rz: 0.1, m: [0.6, 0.6, 0] }); }
  else if (kind === 'fungus') { blob(0, 0, 0.9, 0.4, A, '#4a6a50', 2); for (let i = 0; i < 2 + (v % 3); i++) { const a = i * 2.3 + v, d = i ? 0.45 : 0, h = i ? r.range(0.45, 0.7) : 1; g.seg(Math.cos(a) * d, 0.1, Math.sin(a) * d, Math.cos(a) * d * 1.15, h * 0.8, Math.sin(a) * d * 1.15, 0.16, 0.1, '#cfc8a0', { m: DUST, seg: 7 }).cyl(i ? 0.42 : 0.62, 0.12, 0.24, Math.cos(a) * d * 1.15, h * 0.88, Math.sin(a) * d * 1.15, v % 2 ? '#b5623a' : '#6a8a4a', { seg: 11, m: [0, 0.5, 0] }).cyl(i ? 0.36 : 0.55, i ? 0.4 : 0.6, 0.04, Math.cos(a) * d * 1.15, h * 0.75, Math.sin(a) * d * 1.15, C, { seg: 11, m: [0, 0.5, 0.45] }); } }
  else if (kind === 'crystal') { blob(0, 0, 0.85, 0.28, A, B, 2); for (let i = 0; i < 6; i++) { const a = i * 1.05 + v, d = i ? 0.42 : 0; const h = i ? r.range(0.4, 0.8) : 1.05; g.cone(i ? 0.22 : 0.36, h, Math.cos(a) * d, h * 0.45, Math.sin(a) * d, i % 3 ? '#b7a5ee' : '#e8dcff', { seg: 6, rz: -Math.cos(a) * d * 0.8, rx: Math.sin(a) * d * 0.8, m: [0.1, 0.12, i % 3 ? 0.12 : 0.3] }); } }
  else if (kind === 'ice') { blob(0, 0, 0.95, 0.75, A, '#86a8bf', 3); g.cyl(0.8, 0.5, 0.2, 0, 0.78, 0, '#c3d6e0', { seg: 8, m: DUST }); for (let i = 0; i < 3 + (v % 2); i++) { const a = i * 1.9 + v; g.cone(0.2, r.range(0.6, 1), Math.cos(a) * 0.55, 0.4, Math.sin(a) * 0.55, '#bfe9fa', { seg: 5, rz: -Math.cos(a) * 0.4, rx: Math.sin(a) * 0.4, m: [0.05, 0.08, 0.1] }); } }
  else if (kind === 'basalt') { for (let i = 0; i < 11; i++) { const a = i * 2.4 + v, d = Math.sqrt(i / 11) * 0.78, h = (1 - d * 0.65) * r.range(0.6, 1.05); g.cyl(0.27, 0.26, h, Math.cos(a) * d, h / 2 - 0.05, Math.sin(a) * d, i % 3 ? A : B, { seg: 6, ry: 0.3, m: [0.15, 0.6, 0] }); } g.cyl(0.95, 0.8, 0.07, 0, 0.02, 0, '#ff6a2a', { seg: 9, m: [0, 0.6, 0.9] }); }
  else { for (let i = 0; i < 4; i++) { const a = i * 1.7 + v, d = i ? 0.45 : 0, h = i ? r.range(0.5, 0.8) : 1.1; g.box(i ? 0.42 : 0.7, h, i ? 0.4 : 0.6, Math.cos(a) * d, h * 0.48 + (i ? r.range(0, 0.15) : 0), Math.sin(a) * d, i % 2 ? B : A, { tx: 0.35, tz: 0.25, rz: -Math.cos(a) * d * 0.6, rx: Math.sin(a) * d * 0.6, ry: a, m: [0.25, 0.25, 0] }); } g.box(0.06, 0.8, 0.5, 0.05, 0.5, 0, C, { m: [0, 0.3, 1.6], tx: 0.4, tz: 0.4, ry: v }); }
  return g;
}
/** Small ground clutter that nothing collides with. */
function clutter(kind: Region['prop'], v: number, pal: Region['pal']): Geo {
  const g = new Geo(); const r = new RNG(v * 31 + 9); const { rock: A, rock2: B, accent: C } = pal;
  if (v === 0) { for (let i = 0; i < 4; i++) g.sph(r.range(0.1, 0.26), r.range(-0.5, 0.5), 0.05, r.range(-0.5, 0.5), i % 2 ? A : B, { sy: 0.65, det: 0, m: DUST }); return g; }
  if (kind === 'spire') { if (v === 1) for (let i = 0; i < 7; i++) { const a = i * 0.9; g.seg(0, 0, 0, Math.cos(a) * 0.35, 0.5, Math.sin(a) * 0.35, 0.03, 0.005, '#c9a050', { m: DUST, seg: 3 }); } else if (v === 2) g.cyl(0.22, 0.22, 1.3, 0, 0.16, 0, '#7a4a34', { axis: 'x', m: [0.6, 0.7, 0], open: true }).ring(0.24, 0.04, 0.4, 0.16, 0, '#9a6a44', { axis: 'x', m: [0.6, 0.7, 0] }); else g.box(0.8, 0.1, 0.55, 0, 0.08, 0, '#8a8478', { rx: 0.2, rz: 0.1, m: [0.6, 0.6, 0] }).box(0.1, 0.5, 0.1, 0.3, 0.2, 0.1, '#6a4a3a', { rz: 0.5, m: [0.6, 0.6, 0] }); }
  else if (kind === 'fungus') { if (v === 1) for (let i = 0; i < 6; i++) { const a = i * 1.05; g.seg(Math.cos(a) * 0.05, 0, Math.sin(a) * 0.05, Math.cos(a) * 0.3, 0.75, Math.sin(a) * 0.3, 0.035, 0.005, '#7da850', { m: DUST, seg: 3, an: [0.4, a, 5] }); } else for (let i = 0; i < 4; i++) { const x = r.range(-0.4, 0.4), z = r.range(-0.4, 0.4), h = r.range(0.15, 0.4); g.cyl(0.04, 0.04, h, x, h / 2, z, '#cfc8a0', { seg: 5, m: DUST }).cone(0.14, 0.14, x, h + 0.05, z, v === 2 ? C : '#c0603a', { seg: 7, m: [0, 0.5, v === 2 ? 0.9 : 0] }); } }
  else if (kind === 'crystal' || kind === 'shard') for (let i = 0; i < 4; i++) g.cone(0.09, r.range(0.3, 0.7), r.range(-0.3, 0.3), 0.16, r.range(-0.3, 0.3), v === 3 ? C : B, { seg: 5, rz: r.range(-0.6, 0.6), rx: r.range(-0.6, 0.6), m: [0.1, 0.15, v === 3 ? 1.1 : 0.15] });
  else if (kind === 'ice') { if (v === 1) g.sph(0.5, 0, -0.05, 0, '#c3d6e0', { sy: 0.35, m: DUST }); else for (let i = 0; i < 3; i++) g.cone(0.1, r.range(0.3, 0.6), r.range(-0.3, 0.3), 0.15, r.range(-0.3, 0.3), '#bfe9fa', { seg: 4, rz: r.range(-0.5, 0.5), m: [0.05, 0.1, 0.1] }); }
  else { if (v === 1) for (let i = 0; i < 4; i++) g.cyl(0.14, 0.14, r.range(0.15, 0.4), r.range(-0.3, 0.3), 0.08, r.range(-0.3, 0.3), A, { seg: 6, m: [0.1, 0.6, 0] }); else if (v === 2) g.box(0.9, 0.12, 0.4, 0, 0.06, 0, '#5a4a44', { ry: 0.4, m: [0.7, 0.6, 0] }).cyl(0.08, 0.08, 0.7, 0.2, 0.2, 0.1, '#6a4a3a', { rz: 0.9, m: [0.7, 0.6, 0] }); else g.sph(0.2, 0, 0.02, 0, '#ff6a2a', { sy: 0.4, m: [0, 0.6, 1.6], det: 0 }); }
  return g;
}
export function oreGeo(kind: Ore['kind'], color: string, v: number): Geo {
  const g = new Geo(); const r = new RNG(v * 17 + 3);
  if (kind === 'ore') { g.cyl(1.35, 1.0, 0.35, 0, 0.1, 0, '#4a4038', { seg: 8, m: DUST }); for (let i = 0; i < 8; i++) { const a = i * 0.82 + v, d = i ? r.range(0.4, 0.95) : 0, h = i ? r.range(0.6, 1.2) : 1.9; g.box(i ? 0.42 : 0.62, h, i ? 0.42 : 0.62, Math.cos(a) * d, h * 0.42, Math.sin(a) * d, color, { tx: 0.45, tz: 0.45, ry: a, rz: -Math.cos(a) * d * 0.55, rx: Math.sin(a) * d * 0.55, m: [0.35, 0.28, 0.28] }); } }
  else if (kind === 'carcass') { g.sph(0.9, 0, 0.45, 0, '#6a3a34', { sz: 1.4, sy: 0.6, m: [0.05, 0.5, 0] }); for (let i = 0; i < 5; i++) for (const s of [1, -1]) g.seg(s * 0.1, 0.7, -0.8 + i * 0.4, s * 0.85, 1.15, -0.8 + i * 0.4, 0.1, 0.07, '#e6d3a8', { m: [0.05, 0.5, 0] }).seg(s * 0.85, 1.15, -0.8 + i * 0.4, s * 1.0, 0.1, -0.7 + i * 0.4, 0.07, 0.03, '#e6d3a8', { m: [0.05, 0.5, 0] }); g.sph(0.25, 0, 0.8, 0.2, '#7de06b', { m: [0, 0.3, 1.2], det: 0 }); }
  else { g.box(1.6, 1.0, 1.1, 0, 0.6, 0, '#2c4a4a', { m: [0.7, 0.35, 0] }).box(1.68, 0.14, 1.18, 0, 0.75, 0, '#5fe0c5', { m: [0, 0.3, 1.8] }).box(1.3, 0.2, 0.9, 0, 1.15, 0, '#3a6060', { m: [0.7, 0.35, 0] }); for (const s of [1, -1]) g.cone(0.14, 0.9, s * 0.95, 0.9, 0, '#8fd8cc', { rz: s * -0.5, m: [0.5, 0.2, 0.2] }); }
  return g;
}

const SHAPE: Record<Region['hazard'], number> = { dust: 0, acid: 1, crystal: 2, ice: 3, lava: 4, void: 5 };
function groundMaterial(reg: Region, detail: boolean) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0 }); const c = (h: string) => ({ value: new THREE.Color(h) });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { cA: c(reg.pal.ground), cB: c(reg.pal.ground2), cC: c(reg.pal.accent), cR: c(reg.pal.rock), uTime });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform vec3 cA,cB,cC,cR; uniform float uTime;${NOISE}
      float fb(vec3 p){return vn(p)*.55+vn(p*2.1+3.)*.28+vn(p*4.3+7.)*.17;}
      vec2 hh(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453);}
      float crack(vec2 x){vec2 n=floor(x),f=fract(x);float a=8.,b=8.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j);vec2 o=hh(n+g);float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return b-a;}
      float K=0.; float gBump(vec3 p){return fb(p*vec3(.9,.9,.9))*.6+vn(p*5.)*.25;}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 wp=vec3(vW.x,0.,vW.z); float big=fb(wp*.045+1.7), mid=fb(wp*.16+9.), fine=vn(wp*2.6), gr=vn(wp*9.);
        vec3 c=mix(cA,cB,smoothstep(.36,.66,big*.65+mid*.35)); c*=.82+.3*mid+.12*(fine-.5); c*=.93+.14*gr;
        float slope=smoothstep(.5,3.,vW.y); c=mix(c,cR*(.75+.5*fract(vW.y*.35+mid*.4)),slope*.85);
        float ck=crack(wp.xz*.24+mid*.9); float ck2=crack(wp.xz*.7+4.); float gl=0.;
        ${{ 0: 'c*=mix(1.,.72+.28*smoothstep(0.,.07,ck),.8); float rp=sin(vW.x*1.1+vW.z*.45+mid*9.); c+=cB*rp*.03*smoothstep(.45,.65,big);', 1: 'float wet=smoothstep(.56,.62,1.-big*.6-mid*.4); c=mix(c,vec3(.1,.2,.13),wet*.7); K=wet; c=mix(c,cC*.35,smoothstep(.7,.76,fb(wp*.5+20.))*.5);', 2: 'c*=.78+.22*smoothstep(0.,.05,ck2); c=mix(c,vec3(.62,.56,.85),smoothstep(.045,.0,ck)*.4); K=smoothstep(.4,.6,big);', 3: 'c=mix(c,vec3(.96,.98,1.),smoothstep(.45,.6,mid)*.55); c=mix(c,vec3(.45,.65,.8),smoothstep(.05,.0,ck)*.35);', 4: 'c*=.75+.25*smoothstep(0.,.08,ck2); gl=smoothstep(.055,.0,ck)*smoothstep(.5,.62,big);', 5: 'c*=.8+.2*smoothstep(0.,.06,ck2); gl=smoothstep(.045,.0,ck)*smoothstep(.48,.6,big)*.8;' }[SHAPE[reg.hazard]]}
        diffuseColor.rgb=(c*c*(3.-2.*c)*.25+c*.42)*${{ rust: '.82', mire: '.95', glass: '.95', frost: '.7', ember: '1.9', hollow: '1.7' }[reg.id] ?? '1.'};`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.96,.28,K);')
      .replace('#include <normal_fragment_maps>', detail ? '#include <normal_fragment_maps>\nvec3 q0=vec3(vW.x,0.,vW.z); float h0=gBump(q0),hx=gBump(q0+vec3(.12,0,0)),hz=gBump(q0+vec3(0,0,.12)); normal=normalize(normal+(viewMatrix*vec4(vec3(h0-hx,0.,h0-hz)*(1.6-K*1.2),0.)).xyz);' : '#include <normal_fragment_maps>')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=cC*gl*(1.0+.5*sin(uTime*1.3+vW.x*.3+vW.z*.2));');
  };
  m.customProgramCacheKey = () => 'ground' + reg.id + detail; return m;
}
export const hash2 = (x: number, z: number) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };
const noise2 = (x: number, z: number) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash2(i, j) * (1 - u) + hash2(i + 1, j) * u) * (1 - v) + (hash2(i, j + 1) * (1 - u) + hash2(i + 1, j + 1) * u) * v; };

/** Ground, cliffs, rocks, clutter and ore for one map. */
export class Scenery {
  group = new THREE.Group(); private mat = creatureMaterial(0.18); private depth = animDepth(); private batches: Batch[] = []; private ores = new Map<string, Batch>(); private gm: THREE.Material; private gg: THREE.BufferGeometry;
  constructor(public map: GameMap, public reg: Region, detail: boolean) {
    const r = new RNG(map.seed + 99); const size = 368, seg = 240; const g = new THREE.PlaneGeometry(size, size, seg, seg); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); const e = Math.max(Math.abs(x), Math.abs(z)) - (HALF + 1); let y = (noise2(x * 0.3, z * 0.3) - 0.5) * 0.06; if (e > 0) { const n = noise2(x * 0.09 + 5, z * 0.09) * 0.7 + noise2(x * 0.25, z * 0.25) * 0.3; const step = Math.min(1, e / 4); y += step * (3 + n * 9) + Math.min(12, e * 0.22) * n; y = Math.round(y / 1.6) * 1.6 * 0.7 + y * 0.3; } p.setY(i, y); } g.computeVertexNormals(); this.gg = g; this.gm = groundMaterial(reg, detail); const ground = new THREE.Mesh(g, this.gm); ground.receiveShadow = true; this.group.add(ground);
    const kinds = [0, 1, 2, 3].map((v) => new Batch(rock(reg.prop, v, reg.pal).build(), 80, this.mat, this.depth)); for (const o of map.obstacles) place(kinds[o.v], o.x, -0.05, o.z, o.rot, o.r * 1.02, o.h, o.r * 1.02);
    for (let i = 0; i < 90; i++) { const a = r.range(0, TAU), e = r.range(3, 20); const side = r.int(0, 3), t = r.range(-HALF, HALF); const x = side < 2 ? t : (side === 2 ? 1 : -1) * (HALF + e), z = side < 2 ? (side ? 1 : -1) * (HALF + e) : t; const s = r.range(2, 6); place(kinds[r.int(0, 3)], x, r.range(0, 4), z, a, s, s * r.range(1, 2.4), s); }
    const cl = [0, 1, 2, 3].map((v) => new Batch(clutter(reg.prop, v, reg.pal).build(), 260, this.mat, this.depth)); for (let i = 0; i < 620; i++) { const x = r.range(-HALF, HALF), z = r.range(-HALF, HALF); if (map.obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.r * 0.8)) continue; const s = r.range(0.6, 1.5); place(cl[noise2(x * 0.08, z * 0.08) > 0.5 ? r.int(1, 2) : r.pick([0, 0, 1, 3])], x, 0, z, r.range(0, TAU), s, s, s); }
    for (const b of cl) { b.mesh.castShadow = false; } this.batches.push(...kinds, ...cl); for (const b of this.batches) { b.flush(); this.group.add(b.mesh); }
  }
  /** Ore shrinks as it is mined, so this runs every frame. */
  update() { for (const o of this.map.ores) { if (o.amount <= 0) continue; const key = o.kind === 'ore' ? o.mat + o.v : o.kind; let b = this.ores.get(key); if (!b) { b = new Batch(oreGeo(o.kind, MATS[o.mat].color, o.v).build(), 40, this.mat, this.depth); this.ores.set(key, b); this.group.add(b.mesh); } const k = o.kind === 'ore' ? 0.55 + 0.5 * Math.sqrt(o.amount / o.max) : 1; P.set(o.x, 0, o.z); Q.setFromAxisAngle(up, o.id * 1.3); S.set(k, k * (1 - 0.06 * Math.sin(Math.min(1, o.prog) * 9)), k); M.compose(P, Q, S); b.add(M, 0, 0, o.prog > 0 && o.prog < 1 ? 0.06 : 0, 0, 0, 0, 0, 0, o.id); } for (const b of this.ores.values()) b.flush(); }
  dispose() { for (const b of [...this.batches, ...this.ores.values()]) b.dispose(); this.gg.dispose(); this.gm.dispose(); this.mat.dispose(); this.depth.dispose(); }
}
const up = new THREE.Vector3(0, 1, 0);
