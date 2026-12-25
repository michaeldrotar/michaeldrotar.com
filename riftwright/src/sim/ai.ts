import { TAU, turn } from '../core/util';
import { Unit, type SummonType } from './unit';
import { SUMMON_DEF, type World } from './world';
import { cell, lineClear } from './map';

const V = { x: 0, z: 0 };
/** Head for a point using the cheapest route available. */
function steer(w: World, u: Unit, x: number, z: number, speed: number, field?: { dir: (m: World['map'], x: number, z: number, o: { x: number; z: number }) => boolean }) {
  const dx = x - u.x, dz = z - u.z, d = Math.hypot(dx, dz) || 1; let vx = dx / d, vz = dz / d;
  if (!u.flying && d > 3 && !((u.id + Math.floor(w.t * 4)) % 3 === 0 && lineClear(w.map, u.x, u.z, x, z) && ((u.state |= 16), true))) {
    if (!(u.state & 16) || !lineClear(w.map, u.x, u.z, x, z)) { u.state &= ~16; if (field?.dir(w.map, u.x, u.z, V) || (w.map.blocked[cell(u.x, u.z)] && w.playerField.escape(w.map, u.x, u.z, V))) { vx = V.x; vz = V.z; } }
  }
  u.vx += (vx * speed - u.vx) * 0.16; u.vz += (vz * speed - u.vz) * 0.16; u.face = turn(u.face, Math.atan2(u.vx, u.vz), 0.16);
}
const halt = (u: Unit) => { u.vx *= 0.75; u.vz *= 0.75; };
const faceTo = (u: Unit, t: Unit, k = 0.14) => { u.face = turn(u.face, Math.atan2(t.x - u.x, t.z - u.z), k); };

function chooseTarget(w: World, u: Unit): Unit | null {
  if (u.taunt && !u.taunt.dead) return u.taunt;
  const foe = u.team === 1 ? 0 : 1; const cloaked = w.hasBuff('cloak') || w.hasBuff('phase'); const sight = u.team === 0 ? 14 : u.lane >= 0 ? 11 : 13;
  let best: Unit | null = null, bs = 1e9;
  w.near(u.x, u.z, sight, foe, (e, d) => { if (e === w.me && cloaked || e.vis <= 0 || e.asleep && u.team === 0) return; const sc = d + (e.kind === 'summon' && e.flying && !u.flying ? 4 : 0) + (e.kind === 'struct' && w.mission.structPull ? -w.mission.structPull : 0) + (e === w.me ? -1.5 : 0) + (e.kind === 'portal' ? 5 : 0); if (sc < bs) { bs = sc; best = e; } });
  if (best) return best;
  if (u.team === 0) return null;
  if (u.lane >= 0) return null;
  const obj = w.mission.objective; if (obj && !obj.dead && (u.id % 5 < w.mission.objShare * 5 || cloaked)) return obj;
  return w.me.dead || cloaked ? obj ?? null : w.me;
}

export function updateEnemy(w: World, u: Unit, dt: number) {
  const d = u.def!; if (u.asleep) { if (Math.hypot(w.me.x - u.x, w.me.z - u.z) < 15) { u.asleep = false; for (const v of w.units) if (v.asleep && Math.hypot(v.x - u.x, v.z - u.z) < 14) v.asleep = false; } u.vx = u.vz = 0; return; }
  if (u.fear > 0) { const a = Math.atan2(u.x - w.me.x, u.z - w.me.z); steer(w, u, u.x + Math.sin(a) * 6, u.z + Math.cos(a) * 6, u.speed); return; }
  u.retarget -= dt; if (u.retarget <= 0 || u.target?.dead) { u.retarget = 0.4 + Math.random() * 0.3; u.target = chooseTarget(w, u); }
  const t = u.target; u.cd -= dt * (u.affixes.includes('swift') ? 1.4 : 1) * (w.mut.has('frenzy') && u.team ? 1.2 : 1) * (u.buffed > 0 ? 1.4 : 1); const sp = u.speed;
  if (u.flying) u.y = 2.2 + Math.sin(w.t * 3 + u.phase) * 0.3;
  if (!t) { if (u.lane >= 0) followLane(w, u, sp); else if (u.team === 0) follow(w, u, 5); else halt(u); return; }
  const dist = Math.hypot(t.x - u.x, t.z - u.z) - t.r - u.r; const field = t === w.me ? w.playerField : t === w.mission.objective ? w.objField : t.kind === 'crawler' ? w.objField : w.playerField; const dmg = (m = 1) => u.dmg * m * (u.buffed > 0 ? 1.2 : 1);
  const strike = (e: Unit, n: number, melee = false) => { if (u.team === 1) w.hurt(e, n, u.dt, u, { melee }); else w.hit(e, n, u.dt, 'summon', { proc: 0 }); };
  const bolt = (ang: number, speed: number, n: number, o: object = {}) => w.shoot({ x: u.x + Math.sin(ang) * u.r, z: u.z + Math.cos(ang) * u.r, y: u.flying ? 2 : 1.2 * u.scale, ang, speed, dmg: n, dt: u.dt, team: u.team, src: u.team ? 'enemy' : 'summon', life: 14 / speed + 0.4, style: u.dt === 'bio' ? 'glob' : u.dt === 'void' ? 'orb' : 'spark', status: u.affixes.includes('frigid') ? 'chill' : undefined, proc: 0, ...o });
  if (u.wind > 0) { u.wind -= dt; halt(u); if (u.wind <= 0) release(); return; }
  function release() {
    const e = u.target; if (!e || e.dead) return; const a = Math.atan2(e.x - u.x, e.z - u.z);
    switch (d.ai) {
      case 'melee': case 'blink': if (Math.hypot(e.x - u.x, e.z - u.z) - e.r - u.r < d.range + 0.9) strike(e, dmg(), true); w.fx.push({ k: 'swing', x: u.x, z: u.z, ang: a, arc: 1.4, r: d.range + u.r + 0.4, dt: u.dt }); break;
      case 'ranged': { if (d.id === 'gunner') { for (let i = 0; i < 3; i++) w.after(i * 0.12, () => { if (!u.dead && !e.dead) bolt(Math.atan2(e.x - u.x, e.z - u.z) + (Math.random() - 0.5) * 0.08, 19, dmg()); }); w.sfx('gun', u.x, u.z, 0.25); } else if (d.id === 'acolyte') { bolt(a, 9.5, dmg(), { homing: e, turn: 1.5, size: 1.5 }); w.sfx('pew', u.x, u.z, 0.25); } else if (d.id === 'spitter') { const T = 0.6 + dist / 18; w.lob(u.x, u.z, e.x + e.vx * T * 0.5, e.z + e.vz * T * 0.5, T, 4, { team: u.team, dmg: dmg(), dt: u.dt, splash: 1.7, style: 'glob', src: u.team ? 'enemy' : 'summon', proc: 0 }); w.sfx('spit', u.x, u.z, 0.3); } else { bolt(a, 15, dmg()); w.sfx('pew', u.x, u.z, 0.2); } break; }
      case 'burst': u.hp = 0; w.kill(u, 'none'); if (u.team === 1) w.enemyBlast(u.x, u.z, 3.2 * u.scale, dmg(), 'bio', u); else w.blast(u.x, u.z, 3.2, dmg(2), 'bio', 'summon'); break;
      default: break;
    }
  }
  const begin = (t2 = d.windup) => { u.wind = u.windMax = t2 * (u.buffed > 0 ? 0.8 : 1); u.cd = d.atkCd; faceTo(u, t, 1); };
  switch (d.ai) {
    case 'melee': if (dist > d.range * 0.85) steer(w, u, t.x, t.z, sp, field); else { halt(u); faceTo(u, t, u.frontShield ? 0.035 : 0.14); if (u.cd <= 0) begin(); } break;
    case 'burst': if (dist > d.range * 0.7) steer(w, u, t.x, t.z, sp, field); else begin(); break;
    case 'ranged': if (dist > d.range * 0.9) steer(w, u, t.x, t.z, sp, field); else { if (dist < d.range * 0.4 && u.cd > 0.5) { const a = Math.atan2(u.x - t.x, u.z - t.z); steer(w, u, u.x + Math.sin(a) * 5, u.z + Math.cos(a) * 5, sp * 0.7); } else if (u.flying) { const a = Math.atan2(u.x - t.x, u.z - t.z) + 0.5 * (u.id % 2 ? 1 : -1); steer(w, u, t.x + Math.sin(a) * d.range * 0.75, t.z + Math.cos(a) * d.range * 0.75, sp * 0.6); } else halt(u); faceTo(u, t); if (u.cd <= 0) begin(); } break;
    case 'leap': if (u.aux > 0 && u.act === 9) { u.aux -= dt; u.x += u.tx * dt; u.z += u.tz * dt; u.y = Math.sin(Math.max(0, u.aux) / 0.45 * Math.PI) * 2.4; if (u.aux <= 0) { u.act = 0; u.y = 0; if (u.team) w.enemyBlast(u.x, u.z, 1.9 * u.scale, dmg(), 'kin', u, false); else if (!t.dead && dist < 2) strike(t, dmg(1.5)); w.fx.push({ k: 'swing', x: u.x, z: u.z, ang: u.face, arc: 3, r: 2.2, dt: 'kin' }); } return; }
      if (dist > d.range) steer(w, u, t.x, t.z, sp, field); else if (u.cd <= 0) { u.cd = d.atkCd; faceTo(u, t, 1); const tx = t.x + t.vx * 0.3, tz = t.z + t.vz * 0.3; w.telegraph({ shape: 'circle', x: tx, z: tz, r: 1.9 * u.scale, dur: d.windup + 0.45, dt: 'kin', team: u.team, fn: () => { } }); u.stun = Math.max(u.stun, 0); w.after(d.windup, () => { if (u.dead || u.stun > 0 || u.frozen > 0) return; u.act = 9; u.aux = 0.45; u.tx = (tx - u.x) / 0.45; u.tz = (tz - u.z) / 0.45; w.sfx('screech', u.x, u.z, 0.3); }); u.wind = d.windup; }
      else { const a = Math.atan2(u.x - t.x, u.z - t.z) + 0.7 * (u.id % 2 ? 1 : -1); steer(w, u, t.x + Math.sin(a) * 7, t.z + Math.cos(a) * 7, sp * 0.8, field); } break;
    case 'charge': if (u.act === 8) { u.aux -= dt; const s = 24; u.vx = u.tx * s; u.vz = u.tz * s; const foes = u.team ? 0 : 1; w.near(u.x, u.z, 0.6, foes, (e) => { if (!u.hitSet!.has(e.id)) { u.hitSet!.add(e.id); strike(e, dmg()); if (e === w.me && !w.flag('slowImmune')) { w.me.stun = Math.max(w.me.stun, 0.35); } } }); if (u.aux <= 0) { u.act = 0; u.vx = u.vz = 0; u.stun = 0.9; } return; }
      if (dist > d.range) steer(w, u, t.x, t.z, sp, field); else if (u.cd <= 0) { u.cd = d.atkCd; const a = Math.atan2(t.x - u.x, t.z - u.z); u.face = a; const len = 15; w.telegraph({ shape: 'line', x: u.x, z: u.z, ang: a, len, w: 2.4 * u.scale, dur: d.windup, dt: 'kin', team: u.team, fn: () => { if (u.dead || u.stun > 0 || u.frozen > 0) return; u.act = 8; u.aux = len / 24; u.tx = Math.sin(a); u.tz = Math.cos(a); u.hitSet = new Set(); w.sfx('charge', u.x, u.z, 0.5); } }); u.wind = d.windup; } else { halt(u); faceTo(u, t); } break;
    case 'artillery': if (dist > d.range * 0.9) steer(w, u, t.x, t.z, sp, field); else { halt(u); faceTo(u, t); if (u.cd <= 0) { u.cd = d.atkCd; u.wind = 0.4; const n = d.id === 'cantor' ? 3 : 1; for (let i = 0; i < n; i++) { const r = d.id === 'cantor' ? 2.4 : 3.6; const x = t.x + t.vx * 0.5 + (i ? (Math.random() - 0.5) * 9 : 0), z = t.z + t.vz * 0.5 + (i ? (Math.random() - 0.5) * 9 : 0); w.telegraph({ shape: 'circle', x, z, r, dur: d.windup + i * 0.15, dt: u.dt, team: u.team, fn: () => { if (u.team) w.enemyBlast(x, z, r, dmg(), u.dt, u); else w.blast(x, z, r, dmg(), u.dt, 'summon'); } }); w.lob(u.x, u.z, x, z, d.windup + i * 0.15, 9, { team: 2, dmg: 0, dt: u.dt, style: d.id === 'cantor' ? 'orb' : 'shell' }); } w.sfx('mortar', u.x, u.z, 0.4); } } if (d.id === 'cantor') { u.aura -= dt; if (u.aura <= 0) { u.aura = 1; w.near(u.x, u.z, 10, u.team, (e) => { if (e !== u && e.kind === 'enemy') e.buffed = 1.4; }); w.fx.push({ k: 'ring', x: u.x, z: u.z, r: 10, dt: 'void' }); } } break;
    case 'support': { let ally: Unit | null = null, bd = 1e9; w.near(u.x, u.z, 14, u.team, (e, q) => { if (e !== u && e.kind === 'enemy' && e.def!.ai !== 'support') { const s = q - e.maxHp * 0.01; if (s < bd) { bd = s; ally = e; } } }); const a2 = ally as Unit | null; if (a2) { const a = Math.atan2(a2.x - t.x, a2.z - t.z); steer(w, u, a2.x + Math.sin(a) * 3.5, a2.z + Math.cos(a) * 3.5, sp, field); } else if (dist < 9) { const a = Math.atan2(u.x - t.x, u.z - t.z); steer(w, u, u.x + Math.sin(a) * 5, u.z + Math.cos(a) * 5, sp); } else if (dist > 11) steer(w, u, t.x, t.z, sp, field); else halt(u); if (u.cd <= 0) { u.cd = d.atkCd; let n = 0; w.near(u.x, u.z, 9, u.team, (e) => { if (n < 5 && e !== u && e.kind === 'enemy') { n++; e.shield = Math.max(e.shield, Math.min(e.maxHp * 0.5, 40 * w.hpMul)); w.fx.push({ k: 'arc', pts: [u.x, u.z, e.x, e.z], dt: 'void' }); } }); if (n) w.sfx('shield', u.x, u.z, 0.25); } break; }
    case 'summon': if (dist > d.range) steer(w, u, t.x, t.z, sp, field); else { halt(u); faceTo(u, t); if (u.cd <= 0) { u.cd = d.atkCd; if (w.count((e) => e.team === 1) < 100) for (let i = 0; i < 4; i++) { const e = w.spawnEnemy('skitter', u.x + Math.sin(u.face) * 2 + (Math.random() - 0.5) * 2, u.z + Math.cos(u.face) * 2 + (Math.random() - 0.5) * 2); e.team = u.team; } w.lob(u.x, u.z, t.x, t.z, 0.9, 5, { team: u.team, dmg: dmg(), dt: 'bio', splash: 2.4, style: 'glob', size: 1.6, src: u.team ? 'enemy' : 'summon', proc: 0 }); w.sfx('screech', u.x, u.z, 0.4); } } break;
    case 'drain': if (dist > d.range * 0.85) steer(w, u, t.x, t.z, sp, field); else { const a = Math.atan2(u.x - t.x, u.z - t.z) + 0.3; steer(w, u, t.x + Math.sin(a) * d.range * 0.7, t.z + Math.cos(a) * d.range * 0.7, sp * 0.5); faceTo(u, t, 1); if (u.cd <= 0) { u.cd = d.atkCd; strike(t, dmg()); if (t === w.me) w.energy = Math.max(0, w.energy - 4); w.fx.push({ k: 'beam', x: t.x, z: t.z, x2: u.x, z2: u.z, dt: 'arc', w: 0.1, t: 0.3 }); } } break;
    case 'static': if (u.act !== 7 && dist > d.range * 0.75) steer(w, u, t.x, t.z, sp * 1.8, field); else { u.act = 7; halt(u); u.aux += dt; if (u.cd <= 0 && dist < d.range * 1.3) { u.cd = d.atkCd; const a0 = u.aux * 0.7; for (let i = 0; i < 4; i++) bolt(a0 + (i / 4) * TAU, 8.5, dmg(0.8), { life: 2.2, size: 1.4 }); bolt(Math.atan2(t.x - u.x, t.z - u.z), 11, dmg(), { life: 1.8, size: 1.4 }); w.sfx('pew', u.x, u.z, 0.2); } } break;
  }
  if (d.ai === 'blink') { if (u.aux <= 0 && dist > 4 && dist < 16) { u.aux = 4 + Math.random() * 2; const a = t.aim + Math.PI + (Math.random() - 0.5); const x = t.x + Math.sin(a) * 2.6, z = t.z + Math.cos(a) * 2.6; w.fx.push({ k: 'blink', x: u.x, z: u.z }, { k: 'blink', x, z }); u.x = u.px = x; u.z = u.pz = z; u.cd = Math.max(u.cd, 0.45); w.sfx('blink', x, z, 0.3); } else { u.aux -= dt; if (dist > d.range * 0.85) steer(w, u, t.x, t.z, sp, field); else { halt(u); faceTo(u, t); if (u.cd <= 0) begin(); } } }
}
function followLane(w: World, u: Unit, sp: number) { const L = w.map.lanes[u.lane]; if (!L) return; const p = L[u.wp]; if (!p) { const e = w.mission.laneEnd?.(u.team); if (e) steer(w, u, e.x, e.z, sp); else halt(u); return; } const ox = ((u.id % 5) - 2) * 0.9; steer(w, u, p.x + ox, p.z, sp, undefined); if (Math.hypot(p.x + ox - u.x, p.z - u.z) < 3) u.wp += u.team === 1 ? -1 : 1; }
function follow(w: World, u: Unit, r: number) { const me = w.me; const a = u.phase + w.t * 0.25; const x = me.x + Math.sin(a) * r, z = me.z + Math.cos(a) * r; const d = Math.hypot(x - u.x, z - u.z); if (d > 1.5) steer(w, u, x, z, Math.min(u.speed * 1.2, d * 2.5), w.playerField); else halt(u); if (Math.hypot(me.x - u.x, me.z - u.z) > 34) { u.x = u.px = me.x + (Math.random() - 0.5) * 5; u.z = u.pz = me.z + (Math.random() - 0.5) * 5; } }

export function updateSummon(w: World, u: Unit, dt: number) {
  const d = SUMMON_DEF[u.type as SummonType]; const me = w.me; const haste = (1 + w.flag('dronePack')) * (u.buffed > 0 && w.hasBuff('rally') ? 1.6 : 1); u.cd -= dt * haste; u.retarget -= dt; if (u.flying) u.y = (u.type === 'locust' ? 1.8 : 3) + Math.sin(w.t * 3 + u.phase) * 0.35;
  switch (u.type) {
    case 'mender': { orbit(w, u, 2.6, d.speed); if (u.cd <= 0) { u.cd = 0.5; if (me.hp < me.maxHp || Object.values(w.parts).some((p) => !p.broken && p.hp < p.max)) { w.heal(me.maxHp * 0.007 * (1 + (u.pow - 1) * 0.15) * (1 + w.build.stats.summon * 0.5)); w.repairParts(2.2 * u.pow); w.fx.push({ k: 'beam', x: u.x, z: u.z, x2: me.x, z2: me.z, dt: 'bio', w: 0.06, y: 3, t: 0.3 }); } } return; }
    case 'decoy': return;
    case 'harvester': { const o = w.map.ores.filter((q) => q.kind === 'ore' && Math.hypot(q.x - me.x, q.z - me.z) < 20).sort((a, b) => Math.hypot(a.x - u.x, a.z - u.z) - Math.hypot(b.x - u.x, b.z - u.z))[0]; if (!o || Math.hypot(me.x - u.x, me.z - u.z) > 24) { orbit(w, u, 3, d.speed); return; } if (Math.hypot(o.x - u.x, o.z - u.z) > 2.4) steer(w, u, o.x, o.z, d.speed); else { halt(u); if (u.cd <= 0) { u.cd = 0.4; o.prog += 0.75; w.takeOre(o, 1 + w.build.stats.harvest); w.fx.push({ k: 'mine', x: o.x, z: o.z, mat: o.mat }); } } return; }
  }
  if (u.retarget <= 0 || u.target?.dead) { u.retarget = 0.35 + Math.random() * 0.2; const leash = u.type === 'turret' ? d.range : 14; const cx = u.type === 'turret' || u.type === 'militia' ? u.x : me.x, cz = u.type === 'turret' || u.type === 'militia' ? u.z : me.z; const pref = w.attackTarget && !w.attackTarget.dead && Math.hypot(w.attackTarget.x - cx, w.attackTarget.z - cz) < leash + 5 ? w.attackTarget : null; let best: Unit | null = pref && u.type !== 'militia' ? pref : null; if (!best) { let bs = 1e9; w.near(cx, cz, leash, 1, (e) => { if (e.asleep || e.vis <= 0) return; const s = Math.hypot(e.x - u.x, e.z - u.z) + (e.kind === 'portal' || e.kind === 'struct' ? 4 : 0); if (s < bs) { bs = s; best = e; } }); } u.target = best; }
  const t = u.target; if (!t) { if (u.type === 'militia') followLane(w, u, u.speed); else if (u.type !== 'turret') { if (u.flying) orbit(w, u, 3.4, d.speed); else follow(w, u, 4); } return; }
  const dist = Math.hypot(t.x - u.x, t.z - u.z) - t.r - u.r;
  if (dist > d.range * 0.9) { if (u.type === 'turret') { faceTo(u, t); return; } steer(w, u, t.x, t.z, d.speed * (u.buffed > 0 ? 1.2 : 1), undefined); return; }
  if (u.type === 'drone') { const a = Math.atan2(u.x - t.x, u.z - t.z) + 0.35; steer(w, u, t.x + Math.sin(a) * d.range * 0.7, t.z + Math.cos(a) * d.range * 0.7, d.speed * 0.5); } else halt(u); faceTo(u, t, 0.3);
  if (u.cd > 0) return; u.cd = 1 / d.rate;
  if (d.range > 4) { w.shoot({ x: u.x, z: u.z, y: u.flying ? 2.8 : 1.6, ang: Math.atan2(t.x - u.x, t.z - u.z), speed: 30, dmg: u.dmg, dt: d.dt, team: 0, src: 'summon', homing: t, turn: 12, life: 0.7, size: 0.7, proc: 0, style: 'shot' }); w.sfx('dronegun', u.x, u.z, 0.18); }
  else if (u.type === 'golem') { w.fx.push({ k: 'swing', x: u.x, z: u.z, ang: u.face, arc: 2.6, r: 4.4, dt: 'kin' }); w.sfx('slam', u.x, u.z, 0.5); for (const e of w.coneHits(u.x, u.z, u.face, 2.6, 4)) w.hit(e, u.dmg, 'kin', 'summon', { proc: 0, knock: 3, kx: e.x - u.x, kz: e.z - u.z }); }
  else { w.hit(t, u.dmg, d.dt, 'summon', { proc: 0 }); w.fx.push({ k: 'swing', x: u.x, z: u.z, ang: u.face, arc: 1.4, r: 1.6, dt: d.dt }); }
}
function orbit(w: World, u: Unit, r: number, sp: number) { const a = u.phase + w.t * 0.9; const x = w.me.x + Math.sin(a) * r, z = w.me.z + Math.cos(a) * r; const d = Math.hypot(x - u.x, z - u.z); const k = Math.min(sp * 1.4, d * 5) / (d || 1); u.vx += ((x - u.x) * k - u.vx) * 0.2; u.vz += ((z - u.z) * k - u.vz) * 0.2; u.face = turn(u.face, w.me.aim, 0.1); if (d > 30) { u.x = u.px = w.me.x; u.z = u.pz = w.me.z; } }
declare module './unit' { interface Unit { hitSet?: Set<number> } }
