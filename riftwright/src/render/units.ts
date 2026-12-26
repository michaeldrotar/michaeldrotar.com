import * as THREE from 'three';
import { AFFIX } from '../data/enemies';
import { angDiff, clamp, lerp } from '../core/util';
import type { Unit } from '../sim/unit';
import { CREATURES } from './creatures';
import { Geo, NOISE } from './geo';

export const uTime = { value: 0 };
const ANIM = /* glsl */`
  { float k=aAnim.z, w=aAnim.x, ph=aAnim.y;
    if(k<.5){ float s=sin(aI.x+ph)*w; transformed.z+=s*.42*aI.w; transformed.y+=max(0.,cos(aI.x+ph))*w*.34*aI.w; }
    else if(k<1.5){ transformed.y+=sin(uTime*34.+aSeed)*abs(position.x)*.55*w; }
    else if(k<2.5){ float q=aI.y; transformed.z+=(-q*.45+step(1.5,q)*0.)*w; transformed.y+=q*.4*w; }
    else if(k<3.5){ transformed+=normal*sin(uTime*3.4+ph+aSeed)*.05*w*(1.+aI.y*2.); }
    else if(k<4.5){ float a=uTime*w+ph+aSeed; float c=cos(a),s=sin(a); transformed.xz=mat2(c,-s,s,c)*transformed.xz; }
    else { transformed.x+=sin(uTime*2.1+ph+aSeed+transformed.y*.9)*.13*w; transformed.z+=cos(uTime*1.7+ph+aSeed+transformed.y*.7)*.1*w; }
    transformed.y+=abs(sin(aI.x))*.07*aI.w; }`;
const inject = (s: any, time = uTime) => { s.uniforms.uTime = time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aAnim; attribute vec4 aI; attribute float aSeed; uniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\n' + ANIM); };

/** Shared lit material for every instanced model. */
export function creatureMaterial(rim = 0.5) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 });
  m.onBeforeCompile = (s) => {
    inject(s); s.uniforms.uRim = { value: rim };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aMat; attribute vec4 aT; varying vec3 vMt; varying vec3 vOb; varying vec4 vT; varying vec4 vI;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMt=aMat; vOb=position; vT=aT; vI=aI;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vMt; varying vec3 vOb; varying vec4 vT; varying vec4 vI; uniform float uRim;${NOISE}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat g1=vn(vOb*2.6), g2=vn(vOb*9.); diffuseColor.rgb*=mix(.7,1.15,g1*.6+g2*.4); diffuseColor.rgb=mix(diffuseColor.rgb,vT.rgb,vT.a*.55);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(vMt.y+(g2-.5)*.25,.1,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vMt.x;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat fr=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.5);\ntotalEmissiveRadiance+=vColor.rgb*vMt.z*.55*(1.+vI.y*1.2); totalEmissiveRadiance+=mix(vec3(.55,.5,.6),vT.rgb*2.,vT.a)*fr*uRim*(.35+vT.a); totalEmissiveRadiance+=vec3(1.,.92,.85)*vI.z*.9;');
  };
  m.customProgramCacheKey = () => 'creature'; return m;
}
export const animDepth = () => { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); m.onBeforeCompile = (s) => inject(s); return m; };

const geoCache = new Map<string, THREE.BufferGeometry>();
export const creatureGeo = (id: string) => { let g = geoCache.get(id); if (!g) { const b = new Geo(); (CREATURES[id] ?? CREATURES.skitter)(b); g = b.build(); geoCache.set(id, g); } return g; };

export class Batch {
  mesh: THREE.InstancedMesh; n = 0; private aI: THREE.InstancedBufferAttribute; private aT: THREE.InstancedBufferAttribute; private aS: THREE.InstancedBufferAttribute;
  constructor(src: THREE.BufferGeometry, public cap: number, mat: THREE.Material, depth?: THREE.Material) {
    const g = new THREE.BufferGeometry(); for (const k in src.attributes) g.setAttribute(k, src.attributes[k]); g.setAttribute('aI', (this.aI = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4))); g.setAttribute('aT', (this.aT = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4))); g.setAttribute('aSeed', (this.aS = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1)));
    this.mesh = new THREE.InstancedMesh(g, mat, cap); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; if (depth) this.mesh.customDepthMaterial = depth; for (const a of [this.aI, this.aT, this.aS, this.mesh.instanceMatrix]) a.setUsage(THREE.DynamicDrawUsage);
  }
  add(m: THREE.Matrix4, ph = 0, wind = 0, flash = 0, move = 0, r = 0, g = 0, b = 0, a = 0, seed = 0) { const i = this.n; if (i >= this.cap) return; this.n++; this.mesh.setMatrixAt(i, m); this.aI.setXYZW(i, ph, wind, flash, move); this.aT.setXYZW(i, r, g, b, a); this.aS.setX(i, seed); }
  flush() { this.mesh.count = this.n; this.mesh.visible = this.n > 0; if (this.n) { this.mesh.instanceMatrix.needsUpdate = this.aI.needsUpdate = this.aT.needsUpdate = this.aS.needsUpdate = true; } this.n = 0; }
  dispose() { this.mesh.geometry.dispose(); this.mesh.dispose(); }
}
const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
const CAP: Record<string, number> = { skitter: 340, husk: 340, wisp: 340, locust: 120, burster: 160, spitter: 160, gunner: 160, acolyte: 160, needler: 160, stalker: 160, blinkfiend: 160 };
/** Units that wear a model made for something else. */
const MODEL: Record<string, string> = { nest: 'heart', golem: 'forgolem' };
/** Draws every unit except the player, one instanced batch per model. */
export class UnitView {
  group = new THREE.Group(); private b = new Map<string, Batch>(); private phase = new Map<number, number>(); private mat = creatureMaterial(); private depth = animDepth();
  private batch(id: string) { let b = this.b.get(id); if (!b) { b = new Batch(creatureGeo(id), CAP[id] ?? 60, this.mat, this.depth); this.b.set(id, b); this.group.add(b.mesh); } return b; }
  /** Something that is not a unit but shares their models, such as a portal. Call before update. */
  put(id: string, x: number, y: number, z: number, face: number, k: number, sy = k) { P.set(x, y, z); Q.setFromAxisAngle(Y, face); S.set(k, sy, k); M.compose(P, Q, S); this.batch(id).add(M); }
  update(units: Unit[], alpha: number, dt: number, fx: number, fz: number, reach: number) {
    for (const u of units) {
      if (u.dead || u.vis <= 0 || u.type === 'mech' || u.type === 'building' || Math.abs(u.x - fx) > reach || Math.abs(u.z - fz) > reach) continue;
      const x = lerp(u.px, u.x, alpha), z = lerp(u.pz, u.z, alpha), y = lerp(u.py, u.y, alpha), face = u.pface + angDiff(u.pface, u.face) * alpha;
      const sp = Math.hypot(u.vx, u.vz); let ph = this.phase.get(u.id) ?? u.id * 1.7; ph += (dt * sp * 2.6) / Math.max(0.6, u.r) * (u.frozen > 0 ? 0 : 1); this.phase.set(u.id, ph);
      const grow = clamp(1 - u.born * 0.9, 0.05, 1), wind = u.windMax > 0 && u.wind > 0 ? 1 - u.wind / u.windMax : 0, shiver = u.stun > 0 ? Math.sin(uTime.value * 40) * 0.05 : 0;
      const k = u.scale * grow * (u.kind === 'foe' && !u.elite ? 1.12 : 1); P.set(x + shiver, y, z); Q.setFromAxisAngle(Y, face); S.set(k, k * (1 + wind * 0.1), k); M.compose(P, Q, S);
      let a = 0; if (u.frozen > 0) { col.set('#a8e8ff'); a = 1; } else if (u.elite) { col.set(AFFIX[u.affixes[0]]?.color ?? '#ffd060'); a = 0.5; } else if (u.kind === 'ally' && u.type !== 'sentry' && u.type !== 'golem') { col.set(u.tag === 'charmed' ? '#ff9bf0' : '#7de06b'); a = 0.3; } else if (u.chill > 0.15) { col.set('#8fd8ff'); a = u.chill * 0.8; } else if (u.burnT > 0) { col.set('#ff7a2a'); a = 0.35; } else if (u.corrode > 0.1) { col.set('#a8d040'); a = 0.4; }
      this.batch(MODEL[u.type] ?? u.type).add(M, ph, wind, u.flash * (u.kind === 'boss' ? 0.16 : u.big ? 0.4 : 1), Math.min(1, sp / 2), col.r, col.g, col.b, a, (u.id * 0.77) % 6.28);
    }
    for (const b of this.b.values()) b.flush(); if (this.phase.size > 1500) this.phase.clear();
  }
  dispose() { for (const b of this.b.values()) b.dispose(); this.mat.dispose(); this.depth.dispose(); }
}
