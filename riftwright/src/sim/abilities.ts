import { TAU } from '../core/util';
import { ABILITIES } from '../data/abilities';
import type { AbilityDef, Tag } from '../data/types';
import type { BuiltAbility } from '../game/build';
import type { Unit } from './unit';
import type { World } from './world';

export interface Slotted { id: string; def: AbilityDef; slot: string; tags: Tag[]; pow: number; fam: number; n: number; haste: number; power: number; cd: number; charges: number; queued: number; used: number }
export const makeSlotted = (b: BuiltAbility, fam: number): Slotted => ({ id: b.id, def: ABILITIES[b.id], slot: b.slot, tags: b.tags, pow: b.pow, fam, n: 0, haste: 0, power: 0, cd: 0, charges: 1, queued: 0, used: 9 });
export const maxCharges = (a: Slotted) => 1 + (a.n >= 4 ? 1 : 0) + (a.n >= 8 ? 1 : 0);
export const cooldown = (w: World, a: Slotted) => a.def.cd / (1 + w.st.haste + a.haste);
const FORMS = ['siege', 'beast', 'sky'];

export function stepAbilities(w: World) {
  for (const a of w.abs) { a.used += 1 / 60; const m = maxCharges(a); if (a.charges < m) { a.cd -= 1 / 60; if (a.cd <= 0) { a.charges++; a.cd = a.charges < m ? cooldown(w, a) : 0; if (a.charges === 1) w.sfx('ready', undefined, undefined, 0.35); } } if (a.queued > 0 && (a.queued -= 1 / 60) <= 0 && !w.silent()) run(w, a); }
}
export function useAbility(w: World, k: number): boolean {
  const a = w.abs[k]; if (!a || w.silent()) return false; if (a.charges <= 0) { w.sfx('error', undefined, undefined, 0.4); return false; } if (a.def.kind === 'mobility' && w.dash) return false;
  const m = maxCharges(a); if (a.charges === m) a.cd = cooldown(w, a); a.charges--; a.used = 0; w.inc('abilities'); if (a.def.kind === 'mobility') w.inc('dash'); run(w, a); if (a.def.kind === 'mobility' && w.flag('dashBlast')) afterburn(w); if (w.rng.next() < w.flag('echo')) a.queued = 0.45; return true;
}
/** Dashes along the ground already hit what they pass; everything else blasts where it lands or starts. */
function afterburn(w: World) { const me = w.me, d = w.dash, go = () => w.blast(me.x, me.z, 3.2 * w.area(), 30 + w.level() * 12, { dt: 'therm', knock: 1.5 }); if (!d) go(); else if (d.hop) { const land = d.land; d.land = () => { land?.(); go(); }; } }
function shape(w: World, form: string, t: number) { w.form = form; w.addBuff('form', t * (1 + w.st.dur)); w.buff('form')!.t = t * (1 + w.st.dur); w.inc('forms'); w.sfx('morph', w.me.x, w.me.z); if (w.flag('formSurge')) { w.addBuff('surgeform', 5); w.blast(w.me.x, w.me.z, 6, 40 + w.level() * 14, { dt: 'arc', knock: 2 }); } }
/** Everything here either goes the way you are moving, happens around you, or finds its own target. */
function run(w: World, a: Slotted) {
  const me = w.me, v = a.def.v, d = w.st.dur + 1; const pw = a.pow * (1 + w.st.power + a.power + a.fam); const dt = a.def.dt ?? 'kin'; const hurt = (x: number) => x * pw * (1 + w.st.dmg + w.st[dt]) * (0.8 + 0.2 * w.level()); const ar = w.area(); const s = (id: string, vol = 0.8) => w.sfx(id, me.x, me.z, vol);
  switch (a.id) {
    case 'sidestep': s('dash'); w.startDash(v[0], 32, { ghost: true }); break;
    case 'bulldoze': s('charge'); w.startDash(v[0], 21, { dmg: hurt(v[1]), r: 1.1, stun: 0.3 }); break;
    case 'brace': s('deploy'); w.addBuff('brace', v[0] * d); break;
    case 'pounce': case 'leap': s('jump'); w.startDash(v[0], a.id === 'leap' ? 15 : 18, { hop: a.id === 'leap' ? 4.6 : 2.6, ghost: true, land: () => w.blast(me.x, me.z, (a.id === 'leap' ? 4.4 : 3.4) * ar, hurt(v[1]), { dt, stun: 0.8, knock: 2, status: a.id === 'leap' ? 'burn' : undefined, amt: 0.2 }) }); break;
    case 'boost': s('dash'); w.startDash(v[0], 26, { ghost: true, land: () => w.addBuff('boost', 2 * d) }); break;
    case 'skitter': s('dash'); w.addBuff('skitter', v[0] * d); break;
    case 'drift': s('charge'); w.startDash(v[0], 25, { trail: hurt(v[1]) }); break;
    case 'quake': s('slam'); w.blast(me.x, me.z, v[1] * ar, hurt(v[0]), { dt, stun: 1, knock: 1.5 }); w.fx.push({ k: 'shake', v: 0.4 }); break;
    case 'phasewalk': s('cloak'); w.addBuff('phase', v[0] * d); break;
    case 'mark': { const u = biggest(w, 18, true); if (u) { u.markT = v[1] * d; u.markA = v[0] / 100; s('alarm', 0.4); w.fx.push({ k: 'ring', x: u.x, z: u.z, r: u.r * 2.4, dt: 'gold' }); } break; }
    case 'rally': s('horn', 0.7); for (const u of w.units) if (u.kind === 'ally' && !u.dead) { u.hp = u.max; u.life += 5; } w.addBuff('rally', v[0] * d); w.fx.push({ k: 'ring', x: me.x, z: me.z, r: 9, dt: 'gold' }); break;
    case 'rampage': s('roar', 0.6); w.addBuff('rampage', v[0] * d); break;
    case 'ramcharge': s('charge'); w.startDash(v[0], 24, { dmg: hurt(v[1]), r: 1, stun: 1 }); break;
    case 'fear': s('screech'); w.foes.each(me.x, me.z, 9 * ar, (u) => { if (u.kind === 'foe' && Math.hypot(u.x - me.x, u.z - me.z) < 9 * ar) { u.fear = v[0] * d * (u.big ? 0.5 : 1); u.wind = 0; } }); w.blast(me.x, me.z, 9 * ar, hurt(v[1]), { dt }, true); w.fx.push({ k: 'ring', x: me.x, z: me.z, r: 9 * ar, dt }); break;
    case 'overclock': s('charge'); for (const b of w.abs) if (b !== a) { b.charges = maxCharges(b); b.cd = 0; } w.addBuff('overclock', v[0] * d); break;
    case 'dominate': { const u = biggest(w, 16, false); if (u) { u.dead = true; w.dir.slain(u); const t = w.ally(u.type, u.x, u.z, null); t.tag = 'charmed'; t.hp = t.max = u.max * 2; t.dmg = u.dmg * 3 * w.hard.hp ** 0.55; t.r = u.r; t.speed = Math.max(5.5, u.speed); t.reach = 1.8; t.rate = 0.9; t.life = v[0] * d; t.scale = u.scale; w.fx.push({ k: 'ring', x: u.x, z: u.z, r: 3, dt: 'void' }); s('raise'); } break; }
    case 'divineseal': s('holy'); w.addBuff('seal', v[0] * d); w.heal(me.max * (v[1] / 100)); w.fx.push({ k: 'ring', x: me.x, z: me.z, r: 5, dt: 'gold' }); break;
    case 'morphBeast': shape(w, 'beast', v[0]); break; case 'morphSiege': shape(w, 'siege', v[0]); break; case 'morphSky': shape(w, 'sky', v[0]); break; case 'proteus': shape(w, FORMS[w.formN++ % 3], v[0]); break;
    case 'timestop': s('cloak'); w.stop = v[0] * d; w.fx.push({ k: 'ring', x: me.x, z: me.z, r: 16, dt: 'void' }); break;
    case 'selfrepair': s('repair'); w.heal((me.max * v[0]) / 100); w.fx.push({ k: 'ring', x: me.x, z: me.z, r: 3, dt: 'heal' }); break;
    case 'nanitecloud': s('swarm'); w.zone({ style: 'nanite', x: me.x, z: me.z, r: 5.5 * ar, dur: v[1] * d, every: 0.25, team: 0, follow: me, fn: (q) => { w.blastQuiet(q.x, q.z, q.r, hurt(v[0]) * 0.25, { dt }); w.heal(me.max * 0.0025, true); } }); break;
    case 'cloak': s('cloak'); w.addBuff('cloak', v[0] * d); break; case 'surge': s('charge'); w.addBuff('surge', v[0] * d); break; case 'overdrive': s('dash'); w.addBuff('overdrive', v[0] * d); break;
    case 'blink': { const x = me.x, z = me.z; s('blink'); w.blast(x, z, 3.6 * ar, hurt(v[1]), { dt, knock: 1 }); let q = v[0]; while (q > 1 && !w.obs.free(x + w.lastMove.x * q, z + w.lastMove.z * q, me.r)) q -= 0.4; me.x = x + w.lastMove.x * q; me.z = z + w.lastMove.z * q; me.px = me.x; me.pz = me.z; w.fx.push({ k: 'blink', x, z }, { k: 'blink', x: me.x, z: me.z }); w.blast(me.x, me.z, 3.6 * ar, hurt(v[1]), { dt, knock: 1 }); break; }
    case 'barrage': s('missile'); for (let i = 0; i < v[1]; i++) { const t = w.randomFoe(me.x, me.z, 17); const x = (t?.x ?? me.x) + w.rng.range(-2.5, 2.5), z = (t?.z ?? me.z) + w.rng.range(-2.5, 2.5); w.shoot({ x: me.x, z: me.z, y: 3, vx: 0, vz: 0, dmg: hurt(v[0]), dt, size: 1.5, life: 9, splash: 3 * ar, style: 'missile', o: { dt, status: 'burn', amt: 0.15 }, lob: { sx: me.x, sz: me.z, tx: x, tz: z, t: -i * 0.06, T: 0.9, h: 9 } }); } break;
    case 'golem': { const t = w.ally('golem', me.x + w.lastMove.x * 3, me.z + w.lastMove.z * 3, null); t.hp = t.max = me.max * 3 * pw; t.dmg = hurt(60); t.rate = 0.8; t.reach = 2.4; t.r = 1.3; t.speed = 6.2; t.life = v[0] * d; t.scale = 1.1; s('deploy'); w.fx.push({ k: 'spawn', x: t.x, z: t.z, r: 2.4 }); break; }
    case 'siphon': { s('void'); const r = 9 * ar; let n = 0; w.foes.each(me.x, me.z, r, (u) => { if (u.dead || Math.hypot(u.x - me.x, u.z - me.z) > r) return; if (n++ < 24) w.fx.push({ k: 'beam', x: u.x, z: u.z, x2: me.x, z2: me.z, dt, w: 0.16 }); w.hit(u, hurt(v[0]), { dt }); }); w.heal((me.max * Math.min(20, n) * v[1]) / 100); break; }
    case 'novaburst': s('bigboom'); w.blast(me.x, me.z, v[1] * ar, hurt(v[0]), { dt, status: 'burn', amt: 0.5, knock: 2 }); w.fx.push({ k: 'shake', v: 0.4 }); break;
    case 'storm': s('bigzap'); w.zone({ style: 'storm', x: me.x, z: me.z, r: 10 * ar, dur: v[1] * d, every: 1 / 6, team: 0, follow: me, fn: (q) => { const u = w.randomFoe(me.x, me.z, q.r); if (!u) return; w.fx.push({ k: 'beam', x: u.x, z: u.z, x2: u.x, z2: u.z, dt: 'arc', w: 0.5, sky: true }); w.sfx('zap', u.x, u.z, 0.3); w.blast(u.x, u.z, 1.6, hurt(v[0]), { dt: 'arc' }, true); } }); break;
    case 'armydead': s('raise'); for (let i = 0; i < v[0]; i++) { const q = (i / v[0]) * TAU, p = w.spotNear(me.x + Math.sin(q) * 3.4, me.z + Math.cos(q) * 3.4, 0.6); const t = w.ally('thrall', p.x, p.z, null); const k = pw * (1 + w.flag('thrallPower')); t.hp = t.max = 90 * w.hard.hp * k; t.dmg = 11 * w.hard.hp ** 0.7 * k; t.rate = 1; t.reach = 1.4; t.speed = 7; t.r = 0.65; t.life = v[1] * d; t.tag = 'army'; w.fx.push({ k: 'spawn', x: p.x, z: p.z, r: 1 }); } break;
  }
}
function biggest(w: World, r: number, bosses: boolean): Unit | null { let b: Unit | null = null, s = 0; w.foes.each(w.me.x, w.me.z, r + 3, (u) => { if (u.dead || u.vis <= 0 || (!bosses && (u.kind !== 'foe' || u.elite || u.type === 'runner')) || Math.hypot(u.x - w.me.x, u.z - w.me.z) - u.r > r) return; const v = u.hp * (u.kind === 'boss' ? 1e6 : 1); if (v > s) { s = v; b = u; } }); return b; }
