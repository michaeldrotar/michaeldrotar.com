import { turn } from '../core/util';
import { pick } from './weapons';
import type { Unit } from './unit';
import type { World } from './world';

const NEAR = { cur: { kind: 'gun', aim: 'near', dt: 'kin', dmg: 0, rate: 1, range: 0 } } as Parameters<typeof pick>[1];
const push = (w: World, u: Unit) => { const v = u.arm; return (v ? w.dmgOf(v, u.dmg) : u.dmg * (1 + w.st.dmg)) * (1 + w.st.summon); };
/** Drones, turrets, thralls and the old guns at the base. */
export function stepAllies(w: World, dt: number) {
  const me = w.me, rally = w.buff('rally') ? 1.8 : 1;
  for (const u of w.units) {
    if (u.kind !== 'ally' || u.dead) continue; u.life -= dt; u.flash = Math.max(0, u.flash - dt * 6); u.born = Math.max(0, u.born - dt * 3); if (u.life <= 0) { u.dead = true; if (u.type !== 'sentry') w.endAlly(u); continue; } u.cd -= dt * rally * (w.rate() * 0.5 + 0.5);
    if (u.type === 'decoy') { u.vx = u.vz = 0; continue; }
    if (u.type === 'drone' || u.type === 'turret' || u.type === 'sentry') {
      if (u.type === 'drone') { const a = w.t * 1.3 + u.id * 2.4, R = 2.6 + (u.id % 3) * 0.7; const dx = me.x + Math.sin(a) * R - u.x, dz = me.z + Math.cos(a) * R - u.z; const q = Math.min(1, dt * 5); u.vx = (dx * q) / dt; u.vz = (dz * q) / dt; u.x += dx * q; u.z += dz * q; u.y = 2.4 + Math.sin(w.t * 3 + u.id) * 0.2; }
      const t = u.cd <= 0 || !u.tgt || u.tgt.dead ? (u.tgt = pick(w, NEAR, u.x, u.z, u.reach, u.type !== 'drone')) : u.tgt; if (!t) { if (u.type === 'drone') u.face = turn(u.face, me.face, dt * 5); continue; } const ang = Math.atan2(t.x - u.x, t.z - u.z); u.face = turn(u.face, ang, dt * 14); if (u.cd > 0 || !u.rate) continue; u.cd = 1 / u.rate; const a = u.arm, c = a?.cur;
      const sp = 34; w.shoot({ x: u.x + Math.sin(ang) * 0.7, z: u.z + Math.cos(ang) * 0.7, y: u.y + 0.9, vx: Math.sin(ang) * sp, vz: Math.cos(ang) * sp, dmg: push(w, u), dt: c?.dt ?? 'kin', size: u.type === 'drone' ? 0.6 : 0.85, life: (u.reach + 2) / sp, style: 'shot', o: { dt: c?.dt ?? 'kin', arm: a, crit: a?.crit, ally: u } }); w.sfx('dronegun', u.x, u.z, 0.25); continue;
    }
    // Things that walk (or swarm) up and bite
    if ((u.think -= dt) <= 0 || !u.tgt || u.tgt.dead) { u.think = 0.35; const far = Math.hypot(u.x - me.x, u.z - me.z) > 17; u.tgt = far ? null : pick(w, NEAR, u.x, u.z, u.flying ? u.reach : 10, false); }
    const t = u.tgt, gx = t ? t.x : me.x + Math.sin(u.id * 2.4) * 2.6, gz = t ? t.z : me.z + Math.cos(u.id * 2.4) * 2.6; let dx = gx - u.x, dz = gz - u.z; const d = Math.hypot(dx, dz) || 1, stop = t ? t.r + u.r + (u.flying ? 0.2 : u.reach * 0.6) : 1; dx /= d; dz /= d; if (!u.flying && d > 6) { const o = { x: 0, z: 0 }; if (!t && w.nav.dir(w.toMe, u.x, u.z, o)) { dx = o.x; dz = o.z; } }
    const sp = (u.speed || 10) * (t ? 1 : d > 8 ? 1.5 : 1); const go = d > stop ? 1 : 0; u.vx += (dx * sp * go - u.vx) * Math.min(1, dt * 9); u.vz += (dz * sp * go - u.vz) * Math.min(1, dt * 9); u.x += u.vx * dt; u.z += u.vz * dt; u.face = turn(u.face, Math.atan2(gx - u.x, gz - u.z), dt * 10); if (u.flying) u.y = 1.6 + Math.sin(w.t * 5 + u.id) * 0.3; else w.obs.resolve(u, Math.min(u.r, 0.9)); if (u.wind > 0) u.wind -= dt;
    if (t && u.cd <= 0 && w.gap(u, t) < (u.flying ? 0.8 : u.reach)) { u.cd = 1 / u.rate; u.wind = u.windMax = 0.2; const c = u.arm?.cur; const dmg = push(w, u); const o = { dt: c?.dt ?? ('kin' as const), arm: u.arm, crit: u.arm?.crit, ally: u, status: u.flying ? c?.status : undefined, amt: c?.amt }; if (u.type === 'golem') { w.blast(t.x, t.z, 3, dmg, { ...o, knock: 2, stun: 0.3 }); } else if (u.r > 0.75) w.inCone(u.x, u.z, u.face, 2.2, u.reach + u.r + 0.6, (q) => w.hit(q, dmg, o)); else w.hit(t, dmg, o); }
  }
}
