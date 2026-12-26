import { TAU, angDiff, turn } from '../core/util';
import type { Unit } from './unit';
import type { World } from './world';

const o = { x: 0, z: 0 };
/** Can something walk there in a straight line? */
const straight = (w: World, u: Unit, t: Unit) => { const d = Math.hypot(t.x - u.x, t.z - u.z) - t.r; const n = Math.ceil(d / 1.4); for (let i = 1; i < n; i++) { const k = (i / n) * (d / (d + t.r)); if (!w.nav.open[w.nav.cell(u.x + (t.x - u.x) * k, u.z + (t.z - u.z) * k)]) return false; } return true; };
/** Decides what an alien is after: whatever provokes it, the mech if it is close, or the building it was sent for. */
function decide(w: World, u: Unit) {
  const me = w.me, d = Math.hypot(me.x - u.x, me.z - u.z), hidden = me.dead || !!w.buff('cloak'); let t: Unit | null = null, bd = 3.6; w.allies.each(u.x, u.z, 11, (a) => { if (a.dead || a.invuln > 0 || a.flying) return; const q = Math.hypot(a.x - u.x, a.z - u.z) - (a.type === 'decoy' ? 8 : a.type === 'golem' ? 4 : 0); if (q < bd && (q < d - 1 || a.type === 'decoy')) { bd = q; t = a; } });
  if (!t && !hidden && (!u.goal || d < 14 || u.hurtT < 2.5)) t = me; if (!t) t = u.goal && !u.goal.dead ? u.goal : hidden ? null : me; u.tgt = t; u.direct = !!t && (u.flying || (Math.hypot(t.x - u.x, t.z - u.z) < 18 && straight(w, u, t)));
}
function way(w: World, u: Unit, t: Unit) { if (!u.direct) { const f = t === w.me ? w.toMe : t.solid >= 0 ? w.dir.field(t) : null; if (f && w.nav.dir(f, u.x, u.z, o)) return; } const dx = t.x - u.x, dz = t.z - u.z, l = Math.hypot(dx, dz) || 1; o.x = dx / l; o.z = dz / l; }
const near: Unit[] = [];

export function stepFoes(w: World, dt: number) {
  const me = w.me;
  for (const u of w.units) {
    if (u.team !== 1 || u.dead) continue; u.flash = Math.max(0, u.flash - dt * 6); u.hurtT += dt; u.shockCd -= dt; if (u.shockT > 0) u.shockT -= dt; if (u.markT > 0) u.markT -= dt; if (u.buffed > 0) u.buffed -= dt; if (u.born > 0) u.born = Math.max(0, u.born - dt * 1.8);
    if (u.burnT > 0 || u.corrode > 0) { u.aux2 += dt; if (u.aux2 >= 0.5) { u.aux2 -= 0.5; if (u.burnT > 0) w.hit(u, u.burnD * 0.5, { dt: 'therm', arm: u.arm, quiet: true }); if (u.corrode > 0 && w.flag('plague') && !u.dead) w.hit(u, u.corrode * (2 + w.level()) * 0.5, { dt: 'bio', arm: u.arm, quiet: true }); if (u.dead) continue; } if (u.burnT > 0) u.burnT -= dt; else u.burnD = 0; if (u.corrode > 0 && (u.corrodeT -= dt) <= 0) u.corrode = 0; } if (u.chill > 0) u.chill = Math.max(0, u.chill - dt * 0.1);
    if (u.maxShield && u.hurtT > 3) u.shield = Math.min(u.maxShield, u.shield + u.maxShield * 0.2 * dt); if (u.kind !== 'foe') continue;
    const kb = Math.exp(-dt * 7); u.x += u.kx * dt; u.z += u.kz * dt; u.kx *= kb; u.kz *= kb; if (u.frozen > 0) { u.frozen -= dt; u.vx = u.vz = 0; settle(w, u); continue; } if (u.stun > 0) { u.stun -= dt; u.vx *= 0.8; u.vz *= 0.8; settle(w, u); continue; }
    const quick = u.affixes.includes('swift') ? 1.35 : 1; u.cd -= dt * quick * (1 - u.chill * 0.4); if (u.affixes.length) affix(w, u, dt); if (u.tag === 'champion') champion(w, u, dt);
    if ((u.think -= dt) <= 0) { u.think = 0.28 + w.rng.next() * 0.14; decide(w, u); } const t = u.tgt; let sp = u.speed * (1 - u.chill * 0.55) * (u.buffed > 0 ? 1.25 : 1); let gx = 0, gz = 0, look = u.face;
    if (u.fear > 0) { u.fear -= dt; const dx = u.x - me.x, dz = u.z - me.z, l = Math.hypot(dx, dz) || 1; gx = dx / l; gz = dz / l; look = Math.atan2(gx, gz); }
    else if (u.def!.ai === 'runner') { [gx, gz] = flee(w, u); look = Math.atan2(gx, gz); }
    else if (u.state === 1) { // lunging or charging: committed
      u.t -= dt; u.vx = u.tx; u.vz = u.tz; u.x += u.vx * dt; u.z += u.vz * dt; if (u.def!.ai === 'leap') u.y = Math.sin(Math.max(0, u.t / u.aux) * Math.PI) * 1.8; else { if (!u.hits!.has(me.id) && w.gap(u, me) < 0.25) { u.hits!.add(me.id); w.strike(u, me, u.dmg, u.dt); const l = Math.hypot(u.tx, u.tz); if (!w.dash) { me.vx += (u.tx / l) * 14; me.vz += (u.tz / l) * 14; } } w.allies.each(u.x, u.z, u.r + 1, (a) => { if (!u.hits!.has(a.id) && w.gap(u, a) < 0.2) { u.hits!.add(a.id); w.hurtAlly(a, u.dmg, u); } }); }
      if (u.t <= 0) { u.state = 0; u.y = 0; u.vx = u.vz = 0; if (u.def!.ai === 'leap') { w.enemyBlast(u.x, u.z, 1.7, u.dmg, u.dt, u, false); w.fx.push({ k: 'ring', x: u.x, z: u.z, r: 1.7, dt: 'kin' }); } } settle(w, u); continue;
    }
    else if (u.wind > 0) { u.wind -= dt * quick; const a = t ? Math.atan2(t.x - u.x, t.z - u.z) : u.face; u.face = turn(u.face, a, dt * (u.big ? 0.5 : 2.4)); u.vx *= 0.82; u.vz *= 0.82; if (!u.big && t && u.def!.ai === 'melee') { u.vx += Math.sin(a) * sp * 0.05; u.vz += Math.cos(a) * sp * 0.05; } u.x += u.vx * dt; u.z += u.vz * dt; if (u.wind <= 0 && !u.stomp) strike(w, u, t); settle(w, u); continue; }
    else if (t) { const d = w.gap(u, t); look = Math.atan2(t.x - u.x, t.z - u.z); [gx, gz] = plan(w, u, t, d); }
    const l = Math.hypot(gx, gz); if (l > 1) { gx /= l; gz /= l; } const k = Math.min(1, dt * (u.big ? 5 : 9)); u.vx += (gx * sp - u.vx) * k; u.vz += (gz * sp - u.vz) * k; u.x += u.vx * dt; u.z += u.vz * dt; if (l > 0.3 && !u.direct && u.def!.ai !== 'runner') look = Math.atan2(gx, gz); u.face = turn(u.face, look, dt * (u.big ? 3.5 : 9)); if (u.flying) u.y = 1.5 + Math.sin(w.t * 3 + u.id) * 0.2; settle(w, u);
  }
  crowd(w);
}
function settle(w: World, u: Unit) { if (!u.flying) w.obs.resolve(u, Math.min(u.r, 0.95)); else { const m = w.map.half - 0.5; u.x = Math.max(-m, Math.min(m, u.x)); u.z = Math.max(-m, Math.min(m, u.z)); } }
/** Bodies push each other apart. The mech shoves small aliens aside; big ones shove it. */
function crowd(w: World) {
  const me = w.me; for (const u of w.units) {
    if (u.team !== 1 || u.dead || u.kind === 'struct' || u.y > 0.5 && !u.flying) continue; near.length = 0; w.foes.each(u.x, u.z, u.r + 1.6, (q) => { if (q.id > u.id && !q.dead && q.flying === u.flying) near.push(q); });
    for (const q of near) { const dx = q.x - u.x, dz = q.z - u.z, R = (q.r + u.r) * 0.92, d2 = dx * dx + dz * dz; if (d2 >= R * R) continue; const d = Math.sqrt(d2) || 0.01, p = (R - d) * 0.45, mu = q.kind === 'struct' ? 1 : (q.r * q.r) / (q.r * q.r + u.r * u.r); u.x -= (dx / d) * p * mu; u.z -= (dz / d) * p * mu; if (q.kind !== 'struct') { q.x += (dx / d) * p * (1 - mu); q.z += (dz / d) * p * (1 - mu); } }
    if (u.flying || me.dead || me.y > 1 || w.dash?.ghost || w.dash?.hop || w.buff('skitter') || w.buff('phase') || u.vis <= 0) continue; const dx = u.x - me.x, dz = u.z - me.z, R = u.r + me.r, d2 = dx * dx + dz * dz; if (d2 >= R * R) continue; const d = Math.sqrt(d2) || 0.01, p = R - d, k = u.kind === 'boss' ? 0 : u.big ? 0.25 : w.dash ? 1 : 0.72; u.x += (dx / d) * p * k; u.z += (dz / d) * p * k; me.x -= (dx / d) * p * (1 - k); me.z -= (dz / d) * p * (1 - k);
  }
  for (const u of w.units) if (u.team === 1 && u.kind === 'struct' && !u.dead) { const dx = me.x - u.x, dz = me.z - u.z, R = u.r + me.r, d = Math.hypot(dx, dz) || 0.01; if (d < R && me.y < 1) { me.x = u.x + (dx / d) * R; me.z = u.z + (dz / d) * R; } } if (me.y < 1 && !w.buff('phase')) w.obs.resolve(me, me.r);
}
/** Where it walks, and whether it starts an attack. Nothing hurts by touch: every attack winds up first. */
function plan(w: World, u: Unit, t: Unit, d: number): [number, number] {
  const f = u.def!, R = f.range, see = () => t.solid >= 0 || w.obs.clear(u.x, u.z, t.x, t.z); const start = () => { u.wind = u.windMax = f.windup; };
  way(w, u, t); switch (f.ai) {
    case 'melee': case 'burst': if (d < R * (f.ai === 'burst' ? 0.9 : 0.75)) { if (u.cd <= 0) { start(); if (u.big && f.ai === 'melee') { const len = R + u.r * 2 + 1.1; const a = u.face; w.tele({ shape: 'cone', x: u.x, z: u.z, len, w: 1.9, ang: a, dur: f.windup, dt: u.dt, fn: () => { if (u.dead || u.stun > 0 || u.frozen > 0) return; w.sfx('slam', u.x, u.z, 0.7); w.fx.push({ k: 'swing', x: u.x, z: u.z, ang: a, arc: 1.9, r: len, dt: u.dt }); inCone(w, u, a, 1.9, len, u.dmg); } }); } } return d < 0.25 ? [0, 0] : [o.x * 0.5, o.z * 0.5]; } return [o.x, o.z];
    case 'blink': if (d > 4 && d < 13 && u.t <= 0 && see()) { u.t = 6; const a = t.face + Math.PI + w.rng.range(-0.6, 0.6), p = w.spotNear(t.x + Math.sin(a) * (t.r + u.r + 0.7), t.z + Math.cos(a) * (t.r + u.r + 0.7), u.r); w.fx.push({ k: 'blink', x: u.x, z: u.z }, { k: 'blink', x: p.x, z: p.z }); u.x = u.px = p.x; u.z = u.pz = p.z; u.wind = u.windMax = 0.62; w.sfx('blink', p.x, p.z, 0.5); return [0, 0]; } u.t -= 1 / 60; if (d < R * 0.75) { if (u.cd <= 0) start(); return [0, 0]; } return [o.x, o.z];
    case 'leap': if (d < R && d > 2.5 && u.cd <= 0 && see()) { start(); u.tx = t.x + t.vx * 0.35; u.tz = t.z + t.vz * 0.35; w.tele({ shape: 'circle', x: u.tx, z: u.tz, r: 1.7, dur: f.windup + 0.35, dt: u.dt, fn: () => { } }); return [0, 0]; } if (d < 6 && t.kind === 'mech') { const s = u.id % 2 ? 1 : -1, q = d < 3.5 ? -0.5 : 0.35; return [o.x * q + o.z * s, o.z * q - o.x * s]; } if (d < 1 && u.cd <= 0) { u.tx = t.x; u.tz = t.z; start(); } return [o.x, o.z];
    case 'charge': if (d < R && u.cd <= 0 && see()) { start(); const a = Math.atan2(t.x - u.x, t.z - u.z); u.face = a; u.tx = Math.sin(a); u.tz = Math.cos(a); w.tele({ shape: 'line', x: u.x, z: u.z, ang: a, len: 15, w: u.r * 2.1, dur: f.windup, dt: u.dt, fn: () => { } }); w.sfx('charge', u.x, u.z, 0.4); return [0, 0]; } return d < 4 ? [-o.x * 0.6, -o.z * 0.6] : [o.x, o.z];
    case 'ranged': case 'artillery': case 'summon': case 'static': case 'drain': { const ok = d < R * 0.95 && see(); if (ok && u.cd <= 0) { start(); if (f.ai === 'artillery') { const x = t.x + t.vx * 0.7, z = t.z + t.vz * 0.7, r = 3; w.tele({ shape: 'circle', x, z, r, dur: f.windup + 0.35, dt: u.dt, fn: () => w.enemyBlast(x, z, r, u.dmg, u.dt, u) }); } return [0, 0]; } if (f.ai === 'static') return ok ? [0, 0] : [o.x, o.z]; if (ok && d < R * 0.5 && t.kind === 'mech') return [-o.x * 0.7, -o.z * 0.7]; if (ok) { const s = u.id % 2 ? 0.35 : -0.35; return t.kind === 'mech' ? [o.z * s, -o.x * s] : [0, 0]; } return [o.x, o.z]; }
    case 'support': if (u.cd <= 0) start(); return d < 8 ? [-o.x, -o.z] : d < 12 ? [0, 0] : [o.x, o.z];
  } return [o.x, o.z];
}
function inCone(w: World, u: Unit, a: number, arc: number, len: number, dmg: number) { const ok = (t: Unit) => Math.hypot(t.x - u.x, t.z - u.z) - t.r < len && Math.abs(angDiff(a, Math.atan2(t.x - u.x, t.z - u.z))) < arc / 2 + Math.atan2(t.r, Math.hypot(t.x - u.x, t.z - u.z)); if (ok(w.me)) w.strike(u, w.me, dmg, u.dt); w.allies.each(u.x, u.z, len + 1, (q) => { if (ok(q)) w.hurtAlly(q, dmg, u); }); for (const b of w.dir.buildings) if (!b.dead && w.gap(u, b) < len - u.r) w.hurtAlly(b, dmg, u); }
/** The windup is over. It only connects if the target is still there. */
function strike(w: World, u: Unit, t: Unit | null) {
  const f = u.def!; u.cd = f.atkCd * w.rng.range(0.9, 1.15); if (!t || t.dead) return; const a = Math.atan2(t.x - u.x, t.z - u.z), S = Math.sin(a), C = Math.cos(a); const shot = (ang: number, sp: number, k = 1, x: object = {}) => w.shoot({ x: u.x + Math.sin(ang) * u.r, z: u.z + Math.cos(ang) * u.r, y: 1.3 + u.y * 0.5, vx: Math.sin(ang) * sp, vz: Math.cos(ang) * sp, dmg: u.dmg * k, dt: u.dt, life: (f.range + 9) / sp, style: u.dt === 'kin' ? 'spark' : 'orb', team: 1, o: { dt: u.dt }, from: u, ...x });
  switch (f.ai) {
    case 'melee': case 'blink': if (u.big && f.ai === 'melee') return; if (w.gap(u, t) < f.range + 0.3 && (t.solid >= 0 || Math.abs(angDiff(u.face, a)) < 1.2)) { w.strike(u, t, u.dmg, u.dt); w.sfx('slash', u.x, u.z, 0.25); } w.fx.push({ k: 'swing', x: u.x, z: u.z, ang: u.face, arc: 1.6, r: u.r + f.range + 0.3, dt: u.dt }); return;
    case 'burst': u.dead = true; w.fx.push({ k: 'die', x: u.x, z: u.z, y: 0, type: u.type, r: 1, faction: f.faction }); w.enemyBlast(u.x, u.z, 3, u.dmg, u.dt, u); return;
    case 'leap': { const dx = u.tx - u.x, dz = u.tz - u.z; u.aux = u.t = 0.35; u.tx = dx / 0.35; u.tz = dz / 0.35; u.state = 1; return; }
    case 'charge': u.state = 1; u.aux = u.t = 0.62; u.tx *= 23; u.tz *= 23; u.hits = new Set(); w.sfx('dash', u.x, u.z, 0.5); return;
    case 'ranged': if (u.type === 'spitter') { const d = Math.hypot(t.x - u.x, t.z - u.z), T = Math.max(0.6, d / 13), x = t.x + t.vx * T * 0.6, z = t.z + t.vz * T * 0.6; w.tele({ shape: 'circle', x, z, r: 1.9, dur: T, dt: u.dt, fn: () => { } }); w.shoot({ x: u.x, z: u.z, y: 1.4, vx: 0, vz: 0, dmg: u.dmg, dt: u.dt, life: 9, splash: 1.9, style: 'glob', team: 1, o: { dt: u.dt }, from: u, lob: { sx: u.x, sz: u.z, tx: x, tz: z, t: 0, T, h: 4 } }); w.sfx('spit', u.x, u.z, 0.4); } else if (u.type === 'acolyte') { shot(a, 9.5, 1, { homing: t, turn: 1.1, life: 3 }); w.sfx('pew', u.x, u.z, 0.3); } else if (u.type === 'gunner') { for (let i = -1; i < 2; i++) shot(a + i * 0.13, 15); w.sfx('gun', u.x, u.z, 0.3); } else { shot(a, 14); w.sfx('pew', u.x, u.z, 0.25); } return;
    case 'static': for (let i = -1; i < 2; i++) shot(a + i * 0.35, 9, 1, { size: 1.3 }); return;
    case 'summon': { const young = Math.min(4, 2 + Math.floor(w.t / 400)); for (let i = 0; i < young && w.alive < 320; i++) { const q = w.foe('skitter', u.x + S * 2 + w.rng.range(-1, 1), u.z + C * 2 + w.rng.range(-1, 1), { goal: u.goal }); q.xp = 0.4; q.kx = S * 8; q.kz = C * 8; } w.sfx('spit', u.x, u.z, 0.6); return; }
    case 'support': w.foes.each(u.x, u.z, 9, (q) => { if (q !== u && !q.dead && q.kind === 'foe') { q.maxShield = Math.max(q.maxShield, q.max * 0.25); q.shield = q.maxShield; } }); w.fx.push({ k: 'ring', x: u.x, z: u.z, r: 9, dt: 'shield' }); return;
    case 'drain': if (w.gap(u, t) < f.range + 1) { w.fx.push({ k: 'beam', x: u.x, z: u.z, x2: t.x, z2: t.z, dt: 'arc', w: 0.2, t: 0.3 }); w.strike(u, t, u.dmg, u.dt); if (t === w.me) for (const b of w.abs) if (b.cd > 0) b.cd += 0.25; } return;
  }
}
function affix(w: World, u: Unit, dt: number) { u.aux3 += dt; const me = w.me; if (u.affixes.includes('arcing') && u.aux3 > 3.2 && Math.hypot(me.x - u.x, me.z - u.z) < 14) { u.aux3 = 0; for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + w.rng.range(0, 1), x = (i ? u.x + Math.sin(a) * 4.5 : me.x), z = (i ? u.z + Math.cos(a) * 4.5 : me.z); w.tele({ shape: 'circle', x, z, r: 1.9, dur: 0.9, dt: 'arc', fn: () => { w.fx.push({ k: 'beam', x, z, x2: x, z2: z, dt: 'arc', w: 0.6, sky: true }); w.enemyBlast(x, z, 1.9, u.dmg * 0.8, 'arc', u, false); } }); } } else if (u.affixes.includes('herald') && u.aux3 > 9) { u.aux3 = 0; for (let i = 0; i < 5; i++) w.foe(u.def!.faction === 'choir' ? 'wisp' : u.def!.faction === 'husk' ? 'husk' : 'skitter', u.x + w.rng.range(-2, 2), u.z + w.rng.range(-2, 2)); w.fx.push({ k: 'spawn', x: u.x, z: u.z, r: 3 }); } }
/** The hunted kind: a wide stomp between its ordinary attacks. */
function champion(w: World, u: Unit, dt: number) { u.aux3 += dt; if (u.wind <= 0) u.stomp = false; const me = w.me; if (u.aux3 < 5.5 || u.wind > 0 || u.state || Math.hypot(me.x - u.x, me.z - u.z) > 8) return; u.aux3 = 0; u.stomp = true; u.wind = u.windMax = 1; u.cd = 2; w.sfx('roar', u.x, u.z, 0.5); w.tele({ shape: 'circle', x: u.x, z: u.z, r: 6, dur: 1, dt: u.dt, follow: u, fn: () => { if (!u.dead && u.stun <= 0 && u.frozen <= 0) w.enemyBlast(u.x, u.z, 6, u.dmg * 1.4, u.dt, u); } }); }
/** Runs for whichever corner is farthest from the mech, and never stops to fight. */
function flee(w: World, u: Unit): [number, number] {
  const me = w.me; u.t -= 1 / 60; if (u.t <= 0 || Math.hypot(u.tx - u.x, u.tz - u.z) < 5) { u.t = 7; let b = u, s = -1e9; const all = [...w.map.sites, ...w.map.portals]; for (const p of all) { const v = Math.hypot(p.x - me.x, p.z - me.z) - Math.hypot(p.x - u.x, p.z - u.z) * 0.45 + w.rng.range(0, 14); if (v > s && Math.hypot(p.x - u.x, p.z - u.z) > 8) { s = v; b = p as Unit; } } u.tx = b.x; u.tz = b.z; w.nav.flow(u.tx, u.tz, w.dir.runField); }
  const d = Math.hypot(me.x - u.x, me.z - u.z); if (d > 22) return [0, 0]; if (!w.nav.dir(w.dir.runField, u.x, u.z, o)) { u.t = 0; return [0, 0]; } let x = o.x, z = o.z; if (d < 6) { x += ((u.x - me.x) / d) * 0.7; z += ((u.z - me.z) / d) * 0.7; } return [x, z];
}
