import * as THREE from 'three';
import { angDiff, clamp, lerp, TAU } from '../core/util';
import { BIOMES } from '../data/maps';
import { MATS } from '../data/materials';
import type { Mat } from '../data/types';
import type { Drop, Fx, Shot } from '../sim/unit';
import { bladeR } from '../sim/weapons';
import type { World } from '../sim/world';
import { C, DCOL, Decals, Particles, SH, Strips, dcol } from './fx';
import { Geo } from './geo';
import type { Gfx } from './gfx';
import { MechView, lookOf } from './mech';
import { prop } from './props';
import { Scenery } from './scenery';
import { Batch, UnitView, creatureMaterial, uTime } from './units';

const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), E = new THREE.Euler(), ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), v2 = new THREE.Vector2(), tmp = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
const rnd = (k = 1) => (Math.random() - 0.5) * k, turnTo = (a: number, b: number, t: number) => a + angDiff(a, b) * t;
interface Timed { t: number; dur: number }
interface Beam extends Timed { ax: number; ay: number; az: number; bx: number; by: number; bz: number; w: number; c: THREE.Color; bolt?: boolean; pts?: number[] }
interface Dec extends Timed { s: number; x: number; z: number; sx: number; rot: number; c: THREE.Color; p1: number; p2: number; a: number }
interface Chunk { x: number; y: number; z: number; vx: number; vy: number; vz: number; rx: number; rz: number; s: number; t: number; r: number; g: number; b: number }

/** Camera distance, as a multiple of 31 m. */
export const ZOOM = { min: 0.62, start: 1.8, max: 2.7 };
const DARK = new Set(['foundry', 'station', 'hollow']);
/** Turns a running World into pixels. Holds no game rules. */
export class BattleView {
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(36, 1.7, 0.5, 520); mech: MechView; scenery: Scenery; focus = new THREE.Vector3(); private framed = ''; zoom = ZOOM.start; zoomT = ZOOM.start; shake = 0; shakeAmt = 1; intro = 1; onFx: (f: Fx) => void = () => { };
  private units = new UnitView(); private parts = new Particles(); private dec = new Decals(); private strips = new Strips(); private beams: Beam[] = []; private decs: Dec[] = []; private scorch: Dec[] = []; private chunks: Chunk[] = []; private later: { t: number; fn: () => void }[] = [];
  private sun: THREE.DirectionalLight; private lights: { l: THREE.PointLight; t: number; d: number; i: number }[] = []; private mat = creatureMaterial(0.35); private small = new Map<string, Batch>(); private chunkB: Batch; private blade: Batch; private gem: Batch; private fog: THREE.Fog; private env: THREE.Texture; private sunSpan = 0; private hurtFx = 0; private firing = 0; private amb = 0; private size: number; private pal; private dusk = false;
  constructor(public w: World, public gfx: Gfx) {
    const pal = (this.pal = BIOMES[w.def.biome].pal), s = this.scene, id = w.def.biome, hi = gfx.quality === 'high'; s.background = new THREE.Color(pal.fog).multiplyScalar(0.7); s.fog = this.fog = new THREE.Fog(new THREE.Color(pal.fog).multiplyScalar(0.85)); this.env = gfx.env(pal.sky, pal.ground, pal.sun); s.environment = this.env; s.environmentIntensity = DARK.has(id) ? 0.75 : 0.42;
    s.add(new THREE.HemisphereLight(pal.sky, pal.ground, 0.55)); this.sun = new THREE.DirectionalLight(pal.sun, DARK.has(id) ? 2.5 : 2.7); this.sun.castShadow = true; this.sun.shadow.mapSize.set(hi ? 3072 : 1536, hi ? 3072 : 1536); this.sun.shadow.bias = -0.0006; this.sun.shadow.radius = 3; s.add(this.sun, this.sun.target);
    this.scenery = new Scenery(w.map, gfx.quality !== 'low'); s.add(this.scenery.group, this.units.group, this.parts.mesh, this.dec.mesh, this.strips.mesh); this.parts.density = hi ? 1 : gfx.quality === 'medium' ? 0.7 : 0.4;
    this.mech = new MechView(lookOf(w.mech)); s.add(this.mech.root); this.size = this.mech.scale; for (let i = 0; i < 3; i++) { const l = new THREE.PointLight('#fff', 0, 22, 1.6); s.add(l); this.lights.push({ l, t: 1, d: 1, i: 0 }); }
    const batch = (g: Geo, cap: number, shadow = false) => { const b = new Batch(g.build(), cap, this.mat); b.mesh.castShadow = shadow; s.add(b.mesh); return b; };
    this.chunkB = batch(new Geo().box(0.5, 0.22, 0.38, 0, 0, 0, '#ffffff', { tx: 0.6, m: [0.2, 0.5, 0] }), 300, true); this.blade = batch(new Geo().box(0.16, 0.08, 1.5, 0, 0, 0, 'w', { tz: 0.6 }).cone(0.16, 0.5, 0, 0, 0.9, 'w', { axis: 'z' }).box(0.05, 0.1, 1.2, 0, 0.02, 0, '#8fd0ff', { m: [0, 0.3, 2.4] }), 24, true); this.gem = batch(new Geo().sph(0.2, 0, 0, 0, '#6ff0d0', { det: 0, sy: 1.5, m: [0.1, 0.2, 1.1] }), 260);
    this.focus.set(w.me.x, 0, w.me.z); this.update(0.016, 1);
  }

  /* ───────── screen and world ───────── */
  /** Ground point under a screen position. */
  /** Phones keep the mech clear of the upgrade cards: lower on tall screens, higher on short ones. */
  private frame() { const { w, h } = this.gfx, y = Math.round(h * (w < 700 ? -0.07 : h < 560 ? 0.07 : 0)), key = `${w},${h}`; if (key === this.framed) return; this.framed = key; this.cam.aspect = w / h; if (y) this.cam.setViewOffset(w, h, 0, y, w, h); else this.cam.clearViewOffset(); this.cam.updateProjectionMatrix(); }
  ground(sx: number, sy: number, out: THREE.Vector3) { v2.set((sx / this.gfx.w) * 2 - 1, -(sy / this.gfx.h) * 2 + 1); ray.setFromCamera(v2, this.cam); return ray.ray.intersectPlane(plane, out) ?? out.copy(this.focus); }
  project(x: number, y: number, z: number, out: { x: number; y: number }) { tmp.set(x, y, z).project(this.cam); out.x = (tmp.x * 0.5 + 0.5) * this.gfx.w; out.y = (-tmp.y * 0.5 + 0.5) * this.gfx.h; return tmp.z < 1; }
  /** How much further than 31 m the view reaches; fog, shadows, weather and sound stretch by it. */
  get span() { return Math.max(1, this.zoom * this.tall); }
  /** Tall screens see less to the sides, so the camera backs away. */
  private get tall() { return clamp(1.15 / (this.gfx.w / this.gfx.h), 1, 1.7); }
  private seen(x: number, z: number, r = 0) { const R = 34 * this.span + r; return Math.abs(x - this.focus.x) < R && Math.abs(z - this.focus.z) < R; }

  /* ───────── one-off effects ───────── */
  private light(x: number, y: number, z: number, c: THREE.Color, i: number, d: number) { const l = this.lights.reduce((a, b) => (a.i * (1 - a.t / a.d) < b.i * (1 - b.t / b.d) ? a : b)); l.l.color.copy(c); l.l.position.set(x, y, z); l.t = 0; l.d = d; l.i = i; }
  private mark(s: number, x: number, z: number, r: number, dur: number, c: THREE.Color, rot = 0, p1 = 0, p2 = 0, a = 1) { this.decs.push({ s, x, z, sx: r, rot, t: 0, dur, c, p1, p2, a }); }
  private burn(x: number, z: number, r: number, c: string, a: number, dur = 14) { this.scorch.push({ s: SH.scorch, x, z, sx: r, rot: Math.random() * 6, t: 0, dur, c: C(c), p1: 0, p2: 0, a }); if (this.scorch.length > 70) this.scorch.shift(); }
  private boom(x: number, z: number, r: number, dt: string, big = false, y = 0.6) {
    const c = dcol(dt), p = this.parts; p.burst(big ? 26 : 10, x, y, z, r * 4.2, 0.45, r * 0.16 + 0.1, c, { drag: 4, hot: 1.6, stretch: 0.05 }); p.burst(big ? 12 : 5, x, y, z, r * 1.3, 0.4, r * 0.42, c, { drag: 3, grow: 0.8, hot: 1.2 }); p.emit(x, y + 0.3, z, 0, 0.5, 0, 0.18, r * 1.35, C('#fff4e0'), { hot: 1.2 });
    const smoke = dt === 'cryo' ? '#cfeefa' : dt === 'void' ? '#3a2458' : dt === 'bio' ? '#5a7030' : '#3a322c'; p.burst(big ? 12 : 4, x, y, z, r * 1.3, 1.3, r * 0.4, C(smoke), { drag: 2.2, grow: 1.4, solid: 0.5, grav: 0.6 }); if (dt === 'kin' || dt === 'therm') p.burst(big ? 16 : 6, x, y, z, r * 3, 0.7, 0.09, c, { grav: -16, drag: 0.8, stretch: 0.06, hot: 2 });
    this.mark(SH.shock, x, z, r * 1.25, 0.4, c); if (r > 1.4) this.burn(x, z, r * 1.05, '#120c08', 0.5, 16); this.light(x, 2.2, z, c, 60 + r * 40, 0.35);
  }
  private spray(x: number, y: number, z: number, faction: string, k: number) {
    const c = faction === 'choir' ? C('#c77bff') : faction === 'husk' ? C('#ffb060') : C('#9ed83a'); this.parts.burst(5 + k * 6, x, y, z, 4 + k * 1.5, 0.6, 0.12 + k * 0.05, c, { grav: -14, drag: 1, hot: faction === 'brood' ? 0.8 : 1.6, stretch: 0.03 }); const h = faction === 'choir' ? [0.72, 0.62, 0.9] : faction === 'husk' ? [0.35, 0.3, 0.28] : [0.42, 0.16, 0.12]; const n = Math.min(12, 2 + Math.round(k * 3));
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = 2 + Math.random() * 4; this.chunks.push({ x, y, z, vx: Math.cos(a) * s, vy: 3 + Math.random() * 5, vz: Math.sin(a) * s, rx: a, rz: a * 2, s: (0.45 + Math.random() * 0.7) * Math.sqrt(k), t: 0, r: h[0], g: h[1], b: h[2] }); } if (this.chunks.length > 260) this.chunks.splice(0, this.chunks.length - 260); if (faction === 'brood') this.burn(x, z, 0.7 + k * 0.6, '#2c3a08', 0.4);
  }
  /** Where shots leave a mounted weapon. */
  private muzzleOf(slot?: string) { if (!slot || !this.mech.parts[slot]) return tmp.set(this.w.me.x, 1.6 * this.size + this.w.me.y, this.w.me.z); this.mech.slotPos(slot, tmp); if (slot.startsWith('arm')) { const a = this.w.me.aim, k = this.size; tmp.x += Math.sin(a) * 1.5 * k; tmp.z += Math.cos(a) * 1.5 * k; tmp.y -= 0.7 * k; } return tmp; }
  private kick(slot?: string) { const p = slot && this.mech.parts[slot]; if (p) { p.kick = 1; p.firing = 0.35; this.firing = 0.4; } }
  private show(f: Fx) {
    const p = this.parts; if ('x' in f && f.x !== undefined && !this.seen(f.x, f.z!, 6)) return;
    switch (f.k) {
      case 'boom': this.boom(f.x, f.z, f.r, f.dt, f.big); this.shake = Math.min(1, this.shake + (f.big ? 0.16 : 0.03)); break;
      case 'ring': this.mark(SH.shock, f.x, f.z, f.r * 1.1, 0.55, dcol(f.dt)); p.burst(8, f.x, 0.4, f.z, f.r * 1.8, 0.5, 0.16, dcol(f.dt), { flat: 0.85, drag: 2, hot: 1.4 }); break;
      case 'beam': {
        const c = dcol(f.dt), mine = !!f.slot; if (mine) this.kick(f.slot); if (f.sky) { this.beams.push({ ax: f.x, ay: 26, az: f.z, bx: f.x2, by: 0, bz: f.z2, w: f.w * 0.55, c, t: 0, dur: 0.24, bolt: f.dt === 'arc' }); this.light(f.x, 3, f.z, c, 90, 0.3); this.mark(SH.glow, f.x, f.z, 3.5, 0.3, c); p.burst(4, f.x, 0.4, f.z, 5, 0.3, 0.14, c, { hot: 2 }); break; }
        const q = mine ? this.muzzleOf(f.slot) : tmp.set(f.x, 1.5, f.z); this.beams.push({ ax: q.x, ay: q.y, az: q.z, bx: f.x2, by: 1.2, bz: f.z2, w: Math.max(0.05, f.w) * 0.55, c, t: 0, dur: f.t ?? 0.22, bolt: f.dt === 'arc' && f.w < 0.65 }); p.burst(2, f.x2, 1, f.z2, 4, 0.25, 0.14, c, { hot: 2 }); break;
      }
      case 'arc': this.beams.push({ ax: 0, ay: 0, az: 0, bx: 0, by: 0, bz: 0, w: 0.1, c: dcol(f.dt), t: 0, dur: 0.2, pts: f.pts }); for (let i = 2; i < f.pts.length; i += 2) p.burst(2, f.pts[i], 1.1, f.pts[i + 1], 5, 0.22, 0.13, dcol(f.dt), { hot: 2 }); break;
      case 'swing': this.mark(SH.swing, f.x, f.z, f.r * 1.08, 0.2, f.slot ? dcol(f.dt) : C(DCOL.foe), f.ang, f.arc / 2, f.slot?.includes('R') ? -1 : 1, f.slot ? 1.1 : 0.8); this.kick(f.slot); break;
      case 'cone': { const c = dcol(f.dt), n = 5 * p.density * (f.slot ? 1 : 3); this.kick(f.slot); for (let i = 0; i < n; i++) { const a = f.ang + rnd(f.arc * 0.9), s = f.r * (2.3 + Math.random()); p.emit(f.x + Math.sin(f.ang) * 1.6, 1.3, f.z + Math.cos(f.ang) * 1.6, Math.sin(a) * s, 0.4, Math.cos(a) * s, 0.42, 0.32, c, { drag: 2.4, grow: 2.2, hot: f.dt === 'therm' ? 1.3 : 0.9 }); } break; }
      case 'muzzle': { const c = dcol(f.dt); this.kick(f.slot); const { x, y, z } = this.muzzleOf(f.slot); p.emit(x, y, z, 0, 0, 0, 0.07, f.big ? 1.3 : 0.62, c, { hot: 2 }); for (let i = 0; i < 3 * p.density; i++) { const a = f.ang + rnd(0.5), s = 7 + Math.random() * 8; p.emit(x, y, z, Math.sin(a) * s, Math.random() * 1.5, Math.cos(a) * s, 0.13, 0.1, c, { stretch: 0.05, hot: 2, drag: 5 }); } if (f.big) this.light(x, y + 0.6, z, c, 50, 0.12); break; }
      case 'die': {
        const fac = f.faction ?? 'husk', big = f.r > 2.4; this.spray(f.x, Math.max(0.5, f.y + 0.6), f.z, fac, clamp(f.r * 1.1, 0.5, 5)); if (f.r > 1.05) { p.burst(6, f.x, 0.8, f.z, 2.5, 0.9, f.r * 0.5, fac === 'choir' ? C('#5a3a80') : C('#3a322c'), { solid: 0.5, grow: 1.4, drag: 2 }); this.shake = Math.min(1, this.shake + 0.07); } if (fac === 'choir') p.burst(6, f.x, f.y + 1, f.z, 2.5, 0.8, 0.3, C('#d79bff'), { grav: 3, hot: 1.5 });
        if (big) for (let i = 0; i < 9; i++) this.later.push({ t: i * 0.16, fn: () => { this.boom(f.x + rnd(f.r * 2), f.z + rnd(f.r * 2), 3, i % 2 ? 'therm' : fac === 'choir' ? 'void' : 'bio', true, 2); this.shake = Math.min(1.2, this.shake + 0.3); } }); break;
      }
      case 'spawn': this.mark(SH.rift, f.x, f.z, f.r, 1, C('#b65cff'), 0, 0, 0, 1.2); p.burst(5 + f.r * 2, f.x, 0.3, f.z, 3 + f.r, 0.7, 0.22, C('#b65cff'), { grav: 4, hot: 1.7 }); if (f.r > 2) this.light(f.x, 2, f.z, C('#b65cff'), 70, 0.7); break;
      case 'hit': p.burst(2, f.x, f.y, f.z, 6, 0.22, 0.11, dcol(f.dt), { hot: 2, stretch: 0.05, drag: 4 }); break;
      case 'block': { const m = this.w.me; this.mark(SH.dome, m.x, m.z, 2.1 * this.size, 0.25, C(DCOL.shield), 0, 0, 0, 2); break; }
      case 'hurt': this.hurtFx = Math.min(1, this.hurtFx + 0.25 + f.v * 4); this.shake = Math.min(1, this.shake + 0.12 + f.v * 2.5); p.burst(8, this.w.me.x, 1.5 * this.size, this.w.me.z, 7, 0.4, 0.12, C('#ffb05a'), { hot: 2, stretch: 0.05, grav: -12 }); break;
      case 'shake': this.shake = Math.min(1.2, this.shake + f.v); break;
      case 'blink': p.burst(18, f.x, 1.3, f.z, 6, 0.45, 0.24, C('#a779ff'), { hot: 1.8, drag: 4 }); this.mark(SH.rift, f.x, f.z, 2.2, 0.5, C('#a779ff')); this.light(f.x, 2, f.z, C('#a779ff'), 60, 0.25); break;
      case 'level': { const m = this.w.me; this.mark(SH.holy, m.x, m.z, 3.4, 0.7, C('#ffd878')); p.burst(16, m.x, 0.4, m.z, 3, 0.9, 0.18, C('#ffd878'), { grav: 6, hot: 1.6, flat: 0.8 }); break; }
      case 'milestone': { const m = this.w.me; this.mark(SH.shock, m.x, m.z, 7, 0.7, C('#ffb02e')); this.kick(f.slot); const q = this.muzzleOf(f.slot); p.burst(30, q.x, q.y, q.z, 7, 0.9, 0.2, C('#ffb02e'), { hot: 2, stretch: 0.04 }); this.light(q.x, 3, q.z, C('#ffb02e'), 120, 0.6); break; }
      case 'ruin': this.scenery.ruin(this.w.map.solids[f.solid]); { const s = this.w.map.solids[f.solid]; for (let i = 0; i < 6; i++) this.later.push({ t: i * 0.12, fn: () => this.boom(s.x + rnd((s.hw || s.r) * 2), s.z + rnd((s.hd || s.r) * 2), 3.4, 'therm', true, 1.5) }); } break;
      case 'down': { const m = this.w.me; for (let i = 0; i < 8; i++) this.later.push({ t: i * 0.11, fn: () => this.boom(m.x + rnd(3), m.z + rnd(3), 2.4, 'therm', true, 1 + Math.random() * 2) }); this.later.push({ t: 0.3, fn: () => { this.mech.root.visible = false; this.spray(m.x, 2, m.z, 'husk', 6); this.shake = 1.2; } }); break; }
    }
  }

  /* ───────── things that stay a while ───────── */
  private shot(q: Shot, al: number) {
    const x = lerp(q.px, q.x, al), z = lerp(q.pz, q.z, al), y = lerp(q.py, q.y, al); if (!this.seen(x, z, 4)) return; const foe = q.team === 1, c = foe ? C(DCOL.foe) : dcol(q.dt), s = q.size, sp = Math.hypot(q.vx, q.vz) || 1, nx = q.vx / sp, nz = q.vz / sp, st = this.strips, p = this.parts, inner = dcol(q.dt); if (q.lob && q.lob.t < 0) return;
    switch (q.style) {
      case 'shot': { const l = Math.min(1.7, q.age * sp); st.line(x - nx * l, y, z - nz * l, x + nx * 0.2, y, z + nz * 0.2, 0.03, 0.15 * s, c, 1, 2); break; }
      case 'rail': st.line(x - nx * 4, y, z - nz * 4, x + nx * 0.4, y, z + nz * 0.4, 0.05, 0.26 * s, c, 1, 2.4); st.glow(x, y, z, 0.9 * s, c); break;
      case 'missile': { let fx = nx, fz = nz, fy = 0; if (q.lob) { fx = q.x - q.px; fz = q.z - q.pz; fy = q.y - q.py; const l = Math.hypot(fx, fy, fz) || 1; fx /= l; fy /= l; fz /= l; } st.line(x - fx * 0.6, y - fy * 0.6, z - fz * 0.6, x + fx * 0.25, y + fy * 0.25, z + fz * 0.25, 0.09, 0.13, C('#ffe9d0'), 0.9, 0.7); st.glow(x - fx * 0.6, y - fy * 0.6, z - fz * 0.6, 0.55 * s, C('#ff8a3a')); if (Math.random() < 0.6 * p.density) p.emit(x - fx * 0.7, y - fy * 0.7, z - fz * 0.7, 0, 0.4, 0, 0.6, 0.2 * s, C('#8a8078'), { solid: 0.4, grow: 1.8 }); break; }
      case 'shell': st.glow(x, y, z, 0.55 * s, c); st.glow(x, y, z, 0.28 * s, C('#ffffff')); if (Math.random() < 0.6 * p.density) p.emit(x, y, z, 0, 0.2, 0, 0.6, 0.22, C('#5a5048'), { solid: 0.4, grow: 1.6 }); break;
      case 'glob': st.glow(x, y, z, 0.62 * s, foe ? C('#ff5a4a') : c, 1); st.glow(x, y, z, 0.34 * s, C('#c6f03c'), 1); if (Math.random() < 0.4 * p.density) p.emit(x, y, z, 0, 0, 0, 0.4, 0.16, C('#a8e04a'), { grav: -9 }); break;
      case 'meteor': st.glow(x, y, z, 2.4 * s, C('#ff6a1a'), 1, 1.8); st.glow(x, y, z, 1.1 * s, C('#ffe9b0'), 1); for (let i = 0; i < 2; i++) p.emit(x + rnd(), y, z + rnd(), 0, 2, 0, 0.7, 0.8, i ? C('#ff7a2a') : C('#3a2c26'), i ? { grow: 0.5, hot: 1.4 } : { solid: 0.5, grow: 1.4 }); break;
      case 'spark': st.line(x - nx * 0.8, y, z - nz * 0.8, x, y, z, 0.03, 0.16, foe ? c : inner, 1, 2); st.glow(x, y, z, (foe ? 0.6 : 0.4) * s, c); if (foe) st.glow(x, y, z, 0.26 * s, C('#fff0f0')); break;
      default: st.glow(x, y, z, (foe ? 0.9 : 0.75) * s, c, 1, 1.5); st.glow(x, y, z, 0.42 * s, foe ? C('#fff0f0') : inner, 1, 1.6); if (Math.random() < (q.style === 'plasma' ? 0.8 : 0.25) * p.density) p.emit(x, y, z, 0, 0, 0, 0.3, 0.26 * s, c, { hot: 1.2 });
    }
  }
  /** A batch made the first time it is needed. */
  private model(id: string, cap: number, make: () => THREE.BufferGeometry) { let b = this.small.get(id); if (!b) { b = new Batch(make(), cap, this.mat); this.small.set(id, b); this.scene.add(b.mesh); } return b; }
  private put(b: Batch, x: number, y: number, z: number, ry: number, k: number, tilt = 0) { P.set(x, y, z); E.set(tilt, ry, 0); Q.setFromEuler(E); S.setScalar(k); M.compose(P, Q, S); b.add(M); }
  private drop(d: Drop, al: number, T: number) {
    const x = lerp(d.px, d.x, al), z = lerp(d.pz, d.z, al); if (!this.seen(x, z)) return; const st = this.strips, y = 0.45 + Math.sin(T * 3 + d.x) * 0.06 + (d.pull ? 0.5 : 0);
    if (d.kind === 'xp') { const k = clamp(0.62 + Math.log2(1 + d.v) * 0.2, 0.7, 2); this.put(this.gem, x, y, z, T * 2 + d.x, k); st.glow(x, y, z, 0.42 * k, C(d.v > 12 ? '#ffd060' : '#4fe3c1'), 0.5); }
    else if (d.kind === 'mat') { const m = MATS[d.mat!], c = C(m.color); this.put(this.model('mat' + d.mat, 60, () => (d.mat !== 'scrap' ? new Geo().sph(0.24, 0, 0, 0, m.color, { det: 0, sy: 1.3, m: [0.1, 0.25, 0.35] }).cone(0.09, 0.3, 0.15, 0.2, 0, m.color, { m: [0.1, 0.3, 0.2] }) : new Geo().box(0.36, 0.26, 0.3, 0, 0, 0, m.color, { ch: 0.08, m: [0.5, 0.25, 0.3] })).build()), x, y, z, T * 2 + d.x, 1.35, 0.3); st.glow(x, y, z, 0.7, c, 0.35); st.line(x, 0, z, x, 2.6, z, 0.16, 0.03, c, 0.45); }
    else if (d.kind === 'kit') { this.put(this.model('kit', 24, () => prop(this.w.def.biome, 'medkit', 0)), x, 0.1, z, T, 1.2); st.glow(x, 0.8, z, 1.1, C(DCOL.heal), 0.4); st.line(x, 0, z, x, 5, z, 0.3, 0.05, C(DCOL.heal), 0.5); }
    else { this.put(this.model('magnet', 8, () => new Geo().box(0.18, 0.5, 0.2, -0.22, 0.1, 0, '#c8452d', { m: [0.4, 0.4, 0] }).box(0.18, 0.5, 0.2, 0.22, 0.1, 0, '#c8452d', { m: [0.4, 0.4, 0] }).box(0.62, 0.18, 0.2, 0, -0.2, 0, '#c8452d', { m: [0.4, 0.4, 0] }).box(0.18, 0.14, 0.21, -0.22, 0.42, 0, 'w').box(0.18, 0.14, 0.21, 0.22, 0.42, 0, 'w').build()), x, 0.8, z, T * 1.5, 1.7); st.line(x, 0, z, x, 5, z, 0.3, 0.05, C('#ffd060'), 0.5); }
  }
  private zones(x: number, z: number, T: number) {
    const w = this.w, dec = this.dec, p = this.parts, st = this.strips; for (const q of w.zones) {
      if (!q.style) continue; const mine = q.follow === w.me, zx = mine ? x : q.x, zz = mine ? z : q.z; if (!this.seen(zx, zz, q.r)) continue; const k = Math.min(1, q.t * 5, (q.dur - q.t) * 4);
      if (q.style === 'fire') { dec.add(SH.fire, zx, zz, q.r * 1.12, q.r * 1.12, 0, 0, C('#ff7a2a'), k * 0.8); if (Math.random() < 0.08 * q.r * p.density) p.emit(zx + rnd(q.r * 1.3), 0.2, zz + rnd(q.r * 1.3), 0, 3, 0, 0.6, 0.4, C('#ff7a2a'), { hot: 1.2 }); }
      else if (q.style === 'acid') dec.add(SH.acid, zx, zz, q.r * 1.1, q.r * 1.1, 0, 0, C(q.team ? '#e8a03a' : '#a8e04a'), k * 0.75); else if (q.style === 'nanite') dec.add(SH.nanite, zx, zz, q.r, q.r, 0, 0, C('#59f08a'), k);
      else if (q.style === 'gravity') { dec.add(SH.void, zx, zz, q.r, q.r, 0, 0, C('#b070ff'), k); st.glow(zx, 1.6, zz, 1.2, C('#b070ff'), k); } else if (q.style === 'storm') dec.add(SH.dome, zx, zz, q.r, q.r, 0, 0, C(DCOL.arc), k);
      else if (q.style === 'mine') { const b = 0.5 + 0.5 * Math.sin(T * 8 + zx); dec.add(SH.thin, zx, zz, 0.8, 0.8, 0, 0, C('#ffc83d'), 0.5 + 0.4 * b); P.set(zx, 0.15, zz); Q.identity(); S.set(1.3, 1, 1.6); M.compose(P, Q, S); this.chunkB.add(M, 0, 0, 0, 0, 0.3, 0.3, 0.32, 1); st.glow(zx, 0.35, zz, 0.35, C('#ffc83d'), b); }
    }
    for (const q of w.teles) { const k = clamp(q.t / q.dur), foe = q.team === 1, c = foe ? C('#ff4a26') : C('#7fd0ff'), a = foe ? 1 : 0.28, y = 0.12, hot = 1.2; if (q.shape === 'circle') dec.add(SH.circle, q.x, q.z, q.r, q.r, 0, k, c, a, 0, 0, y, hot); else if (q.shape === 'line') dec.add(SH.line, q.x + (Math.sin(q.ang) * q.len) / 2, q.z + (Math.cos(q.ang) * q.len) / 2, q.w / 2, q.len / 2, q.ang, k, c, a, 0, 0, y, hot); else if (q.shape === 'cone') dec.add(SH.cone, q.x, q.z, q.len, q.len, q.ang, k, c, a, q.w / 2, 0, y, hot); else dec.add(SH.ring, q.x, q.z, q.r, q.r, 0, k, c, a, q.inner / q.r, 0, y, hot); }
  }
  private places(T: number) {
    const w = this.w, dec = this.dec, st = this.strips, p = this.parts, biome = w.def.biome;
    for (const q of w.dir.portals) { const k = clamp(q.open, 0.02, 1); this.units.put('portal', q.x, 0, q.z, 0, 1.15, 1.15 * k); if (!this.seen(q.x, q.z, 6)) continue; for (let i = 0; i < 3; i++) st.glow(q.x, 3.4 * k, q.z, (2.6 - i * 0.7 + Math.sin(T * 3 + i) * 0.15) * k, i ? C('#ff9bf0') : C('#8a3cff'), 0.55); dec.add(SH.rift, q.x, q.z, 6 * k, 6 * k, 0, 0.4, C('#8a3cff'), 0.8); if (Math.random() < 0.6) p.emit(q.x + rnd(7), 0.2, q.z + rnd(7), 0, 2.5, 0, 1, 0.2, C('#c77bff'), { hot: 1.5 }); }
    const q = w.dir.quest; if (q) {
      const gold = C('#ffc83d'); for (const o of q.props) { if (o.done || !this.seen(o.x, o.z, 4)) continue; this.put(this.model(o.id, 8, () => prop(biome, o.id, 0)), o.x, 0, o.z, 0.4, 1); if (o.id === 'supply') { dec.add(SH.thin, o.x, o.z, 1.7, 1.7, 0, 0, gold, 1, 8, 0.2); st.line(o.x, 0, o.z, o.x, 9, o.z, 0.45, 0.08, gold, 0.5); } else if (o.id === 'ritual') { const k = q.t / q.dur; dec.add(SH.rune, o.x, o.z, 6.4, 6.4, 0, 0, C('#c77bff'), 0.5 + k * 0.7); dec.add(SH.circle, o.x, o.z, 6.4, 6.4, 0, k, C('#ff4a90'), 0.35); } }
      if (q.type === 'hold') { dec.add(SH.holy, q.x, q.z, q.r, q.r, 0, 0, gold, q.inside ? 0.7 : 0.4); dec.add(SH.circle, q.x, q.z, q.r, q.r, 0, q.done / q.need, gold, 0.6); } if (q.type === 'defend' && q.building) { const s = w.map.solids[q.building.solid], r = Math.hypot(s.hw, s.hd) + 1.2; dec.add(SH.thin, q.x, q.z, r, r, 0, 0, gold, 0.8, 24, 0.05); }
      if (q.type === 'stronghold') { const n = q.units.find((u) => u.type === 'nest'); if (n && !n.dead) for (const u of q.units) if (u.type === 'spire' && !u.dead) st.line(u.x, 2.6, u.z, n.x, 2.2, n.z, 0.12, 0.2, C('#c77bff'), 0.45 + 0.2 * Math.sin(T * 6 + u.id)); }
    }
    if (w.def.stance === 'defend' && !w.base.dead) { const s = w.map.solids[w.base.solid], hx = s.hw + 3.6, hz = s.hd + 3.6; dec.add(SH.pad, s.x, s.z, hx, hz, 0, 0, C('#8fe0a0'), w.onPad ? 0.75 : 0.3); }
  }
  private pilot(dt: number, al: number, T: number) {
    const w = this.w, me = w.me, mv = this.mech, p = this.parts, dec = this.dec, k = this.size; const x = lerp(me.px, me.x, al), y = lerp(me.py, me.y, al), z = lerp(me.pz, me.z, al), face = turnTo(me.pface, me.face, al); this.firing = Math.max(0, this.firing - dt);
    if (me.dead) { if (mv.root.visible) mv.update(dt, x, y, z, face, me.aim, 0, 0, { idle: true }); if (Math.random() < 0.4) p.emit(x + rnd(2), 0.5, z + rnd(2), 0.6, 2.5, 0.2, 1.8, 0.7, C('#1c1816'), { solid: 0.8, grow: 2 }); return { x, z }; }
    mv.update(dt, x, y, z, face, me.aim, me.vx, me.vz, { form: w.form, idle: this.firing <= 0 }); const hurt = 1 - me.hp / me.max; mv.hull.u.uFlash.value = me.flash * 0.7; mv.hull.u.uDmg.value = hurt; for (const q in mv.parts) { const u = mv.parts[q].mat.u; u.uFlash.value = me.flash * 0.4; u.uDmg.value = hurt * 0.9; } mv.setGhost(w.buff('cloak') || w.buff('phase') ? 0.8 : w.dash?.ghost ? 0.35 : 0); mv.setGlow(1 + (w.buff('overdrive') || w.buff('surge') || w.buff('rampage') || w.buff('overclock') ? 1.2 : 0));
    if (mv.stepped) { const c = w.terrain === 'ice' ? '#e8f6ff' : w.terrain === 'mud' ? '#3a3220' : this.pal.ground2; p.burst(w.terrain ? 6 : 3, x, 0.15, z, 2, 0.6, 0.35 * k, C(c), { solid: 0.3, grow: 1.4, flat: 0.8 }); if (k > 1.15) this.shake = Math.min(1, this.shake + 0.02 * k); this.onFx({ k: 'sfx', id: 'step', v: 0.12 * k }); }
    if (hurt > 0.6 && Math.random() < (hurt - 0.5) * 0.7) p.emit(x + rnd(), y + 2.2 * k, z + rnd(), 0.6, 2, 0.2, 1.3, 0.4, C('#2a2624'), { solid: 0.6, grow: 2 }); if (y > 0.3) dec.add(SH.shadow, x, z, 1.5 * k, 1.5 * k, 0, 0, C('#000000'), 0.8);
    if (w.form === 'sky' || w.dash) for (const s of [-1, 1]) p.emit(x + Math.cos(face) * 0.35 * s - Math.sin(face) * 0.6, y + 1.2 * k, z - Math.sin(face) * 0.35 * s - Math.cos(face) * 0.6, -me.vx * 0.2, w.form === 'sky' ? -4 : 0, -me.vz * 0.2, 0.28, 0.42, C(w.dash?.ghost ? '#8fd0ff' : '#ffb05a'), { hot: 1.6 });
    if (me.shield > 1) dec.add(SH.dome, x, z, 1.9 * k, 1.9 * k, 0, 0, C(DCOL.shield), 0.25 + 0.5 * clamp(me.shield / Math.max(1, me.maxShield || me.max * 0.3))); if (w.buff('seal')) dec.add(SH.holy, x, z, 3, 3, 0, 0, C('#ffd878'), 1); if (w.buff('brace')) dec.add(SH.dome, x, z, 2.4 * k, 2.4 * k, 0, 0, C('#ffc070'), 1.4); dec.add(SH.thin, x, z, 1.45 * k, 1.45 * k, 0, 0, C('#8fe0a0'), 0.75);
    for (const a of w.arms) if (a.cur.kind === 'orbit') { const n = a.cur.count!, c = dcol(a.cur.dt); for (let i = 0; i < n; i++) { const q = a.spin + (i / n) * TAU, R = bladeR(w, a, i), bx = x + Math.sin(q) * R, bz = z + Math.cos(q) * R; P.set(bx, 1.2 + y, bz); Q.setFromAxisAngle(up, q + 1.57); S.setScalar(1.25); M.compose(P, Q, S); this.blade.add(M, 0, 0, 0, 0, c.r, c.g, c.b, 0.4); const q2 = q - 0.4; this.strips.line(x + Math.sin(q2) * R, 1.2 + y, z + Math.cos(q2) * R, bx, 1.2 + y, bz, 0.05, 0.4, c, 0.5); } }
    return { x, z };
  }
  private adorn(al: number, T: number) {
    const w = this.w, dec = this.dec, st = this.strips, p = this.parts; for (const u of w.units) {
      if (u.dead || u.vis <= 0 || u.type === 'building') continue; const x = lerp(u.px, u.x, al), z = lerp(u.pz, u.z, al); if (!this.seen(x, z, 3)) continue; if (u.flying || u.y > 0.4) dec.add(SH.shadow, x, z, u.r * 1.1, u.r * 1.1, 0, 0, C('#000000'), 0.7); if (u.elite) dec.add(SH.thin, x, z, u.r * 1.5, u.r * 1.5, 0, 0, C(u.tag === 'champion' ? '#ff5a4a' : '#ffc83d'), 0.9, 6, 0.1); if (u.markT > 0) dec.add(SH.tick, x, z, u.r * 1.5, u.r * 1.5, T, 0, C('#ff5a4a'), 0.9);
      if (u.shield > 0 && u.team === 1) st.glow(x, u.y + u.r, z, u.r * 2.1, C(DCOL.shield), 0.22); if (u.burnT > 0 && Math.random() < 0.18 * p.density) p.emit(x + rnd(u.r), u.y + u.r, z + rnd(u.r), 0, 2.5, 0, 0.45, 0.28, C('#ff7a2a'), { hot: 1.4 }); if (u.kind === 'boss') dec.add(SH.thin, x, z, u.r * 1.6, u.r * 1.6, 0, 0, C(DCOL.foe), 0.8, 10, 0.06);
      if (u.tag === 'runner') { dec.add(SH.thin, x, z, 1.8, 1.8, 0, 0, C('#ffc83d'), 1, 8, 0.4); st.line(x, 0, z, x, 7, z, 0.35, 0.06, C('#ffc83d'), 0.5); } if (u.tag === 'singer') st.line(x, 1.6, z, w.dir.quest?.x ?? x, 3, w.dir.quest?.z ?? z, 0.05, 0.12, C('#c77bff'), 0.6); if (u.kind === 'ally' && u.type !== 'sentry' && !u.flying) dec.add(SH.thin, x, z, u.r * 1.4, u.r * 1.4, 0, 0, C('#8fe0a0'), 0.45);
      if (u.type === 'nest') { dec.add(SH.rift, x, z, u.r * 2, u.r * 2, 0, 0.4, C('#8a3cff'), 0.8); } else if (u.type === 'tower' || u.type === 'spire') st.glow(x, 3, z, 0.9 + 0.2 * Math.sin(T * 4 + u.id), C('#c77bff'), 0.6);
    }
  }

  /* ───────── every frame ───────── */
  update(dt: number, al: number) {
    const w = this.w, me = w.me, dec = this.dec, st = this.strips; uTime.value += dt; const T = uTime.value;
    for (const f of w.fx) { this.show(f); this.onFx(f); } w.fx.length = 0; if (this.later.length) { for (const l of this.later) { l.t -= dt; if (l.t <= 0) l.fn(); } this.later = this.later.filter((l) => l.t > 0); }
    const { x, z } = this.pilot(dt, al, T); if (w.over === 'won' && w.endT > 2.6) { const k = (w.endT - 2.6) * 5; this.mech.root.position.y += k * k * 0.7; st.line(x, 0, z, x, 30, z, 1.4, 2.2, C('#ffe9b0'), 0.3); }
    this.places(T); this.units.update(w.units, al, dt, this.focus.x, this.focus.z, 36 * this.span); this.scenery.update(dt, this.focus.x, this.focus.z); this.adorn(al, T);
    for (const o of this.scorch) { o.t += dt; dec.add(o.s, o.x, o.z, o.sx, o.sx, o.rot, 1, o.c, o.a * (1 - clamp((o.t - o.dur + 4) / 4))); } this.scorch = this.scorch.filter((o) => o.t < o.dur); this.zones(x, z, T); for (const d of w.drops) this.drop(d, al, T); for (const q of w.shots) this.shot(q, al);
    for (const b of this.beams) { b.t += dt; const k = 1 - clamp(b.t / b.dur); if (b.pts) for (let i = 2; i < b.pts.length; i += 2) st.bolt(b.pts[i - 2], 1.4, b.pts[i - 1], b.pts[i], 1.2, b.pts[i + 1], b.w, b.c, k); else if (b.bolt) st.bolt(b.ax, b.ay, b.az, b.bx, b.by, b.bz, b.w * 0.8 + 0.05, b.c, k); else { const q = b.w * 1.9 * (0.5 + k * 0.5); st.line(b.ax, b.ay, b.az, b.bx, b.by, b.bz, q, q, b.c, k, 1.4); st.line(b.ax, b.ay, b.az, b.bx, b.by, b.bz, b.w * 0.7, b.w * 0.7, b.c, k, 2.2); } } this.beams = this.beams.filter((b) => b.t < b.dur);
    for (const d of this.decs) { d.t += dt; dec.add(d.s, d.x, d.z, d.sx, d.sx, d.rot, clamp(d.t / d.dur), d.c, d.s === SH.shock || d.s === SH.swing || d.s === SH.rift ? d.a : d.a * (1 - d.t / d.dur), d.p1, d.p2, d.s === SH.swing ? 1 : 0.14, 1.5); } this.decs = this.decs.filter((d) => d.t < d.dur);
    for (const c of this.chunks) { c.t += dt; c.vy -= 20 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; if (c.y < 0.12) { c.y = 0.12; c.vy *= -0.35; c.vx *= 0.6; c.vz *= 0.6; } else { c.rx += dt * 7; c.rz += dt * 5; } P.set(c.x, c.y - Math.max(0, c.t - 3) * 0.2, c.z); E.set(c.rx, c.rz, 0); Q.setFromEuler(E); S.setScalar(c.s); M.compose(P, Q, S); this.chunkB.add(M, 0, 0, 0, 0, c.r, c.g, c.b, 1.6); } this.chunks = this.chunks.filter((c) => c.t < 4.5);
    this.weather(dt); for (const l of this.lights) { l.t += dt; l.l.intensity = l.i * Math.max(0, 1 - l.t / l.d); } for (const b of this.small.values()) b.flush(); this.chunkB.flush(); this.blade.flush(); this.gem.flush(); this.parts.flush(); dec.flush(); st.flush();
    this.camera(dt, x, z, T); this.hurtFx = Math.max(0, this.hurtFx - dt * 1.6); const low = me.dead ? 1 : clamp((0.32 - me.hp / me.max) * 3), g = this.gfx.grade.uniforms; g.uHurt.value = Math.max(this.hurtFx * 0.8, low * (0.6 + 0.2 * Math.sin(T * 4))); g.uSat.value = w.stop > 0 ? 0.35 : 1.08; g.uVig.value = 0.42 + (this.dusk ? 0.1 : 0);
  }
  private camera(dt: number, x: number, z: number, T: number) {
    const w = this.w, me = w.me, away = w.over === 'base' ? w.base : null; this.zoom += (this.zoomT - this.zoom) * Math.min(1, dt * 8); const k = 1 - Math.exp(-dt * (away ? 2.5 : 7)); const dash = w.dash ? 0 : 0.16; this.focus.x += ((away ? away.x : x + me.vx * dash) - this.focus.x) * k; this.focus.z += ((away ? away.z : z + me.vz * dash) - this.focus.z) * k; this.dusk = !!w.dir.boss;
    this.intro = Math.max(0, this.intro - dt * 0.55); const it = this.intro * this.intro, D = (31 + it * 26) * this.zoom * this.tall + (this.size - 1) * 6, pitch = 0.98 - it * 0.25; this.shake *= Math.exp(-dt * 6); const sh = this.shake * this.shake * 1.6 * this.shakeAmt, sx = Math.sin(T * 61) * sh, sz = Math.cos(T * 53) * sh; this.cam.position.set(this.focus.x + sx, Math.sin(pitch) * D + 1, this.focus.z + Math.cos(pitch) * D + sz); this.cam.lookAt(this.focus.x + sx * 0.6, 1, this.focus.z - 1.5 + sz * 0.6); this.cam.updateMatrixWorld(); this.frame();
    // Fog and shadows stretch with the view
    this.fog.near = 52 * this.span; this.fog.far = 130 * this.span; const q = Math.ceil(this.span * 5 - 0.01) / 5, t = this.sun.target.position, s = this.sun.shadow; t.set(Math.round(this.focus.x), 0, Math.round(this.focus.z)); this.sun.position.set(t.x + 24 * q, 52 * q, t.z + 16 * q); if (q === this.sunSpan) return; this.sunSpan = q; Object.assign(s.camera, { left: -42 * q, right: 42 * q, top: 38 * q, bottom: -38 * q, near: 1, far: 130 * q }); s.camera.updateProjectionMatrix(); s.normalBias = 0.04 * q;
  }
  private weather(dt: number) {
    const id = this.w.def.biome, p = this.parts, F = this.focus; this.amb += dt * { farm: 9, mesa: 14, jungle: 16, tundra: 60, foundry: 26, station: 4, glass: 12, hollow: 18 }[id] * p.density * this.span ** 2; this.amb = Math.min(this.amb, 40);
    while (this.amb > 1) { this.amb--; const x = F.x + rnd(56 * this.span), z = F.z + rnd(44 * this.span), h = Math.random(); if (id === 'tundra') p.emit(x, 11, z, 1.5, -3.2, 0.6, 4, 0.09, C('#ffffff'), { drag: 0.02, hot: 0.9 }); else if (id === 'foundry') p.emit(x, 0.2, z, 0.8, 1.6, 0.3, 4, 0.08, C('#ff8a3a'), { drag: 0.05, hot: 2 }); else if (id === 'jungle') p.emit(x, 1 + h * 3, z, 0.3, 0.2, 0.3, 4, 0.1, C('#c6e05a'), { drag: 0.05, hot: 0.9 }); else if (id === 'mesa') p.emit(x, 0.5 + h * 3, z, 2.4, 0.1, 0.4, 3.5, 0.9, C('#d9a066'), { solid: 0.06, drag: 0.05, grow: 0.8 }); else if (id === 'farm') p.emit(x, 0.6 + h * 3, z, 1.1, 0.12, 0.3, 4, 0.07, C('#ffe9a8'), { drag: 0.04, hot: 0.8 }); else p.emit(x, h * 4, z, 0.1, 0.7, 0.1, 4, 0.09, C(id === 'glass' ? '#ffe9b0' : id === 'station' ? '#9fd0ff' : '#c78bff'), { drag: 0.02, hot: 1.3 }); }
  }
  dispose() {
    this.scenery.dispose(); this.units.dispose(); this.mech.dispose(); this.env.dispose(); for (const o of [this.parts.mesh, this.dec.mesh, this.strips.mesh]) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } for (const b of [...this.small.values(), this.chunkB, this.blade, this.gem]) b.dispose(); this.mat.dispose(); this.sun.shadow.map?.dispose(); const g = this.gfx.grade.uniforms; g.uHurt.value = 0; g.uSat.value = 1.06; g.uVig.value = 0.42;
  }
}
