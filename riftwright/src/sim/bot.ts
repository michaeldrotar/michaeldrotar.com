import { ABILITIES } from '../data/abilities';
import type { World } from './world';
import type { Unit } from './unit';

/** A mediocre but honest pilot, used for balance runs and tests. */
export function botStep(w: World, s: { t: number; mineAfter: boolean }) {
  if (w.over) return; s.t -= 1 / 60; if (s.t > 0) return; s.t = 0.2; const me = w.me; const melee = w.engageRange() < 5;
  const foes: Unit[] = []; w.near(me.x, me.z, 16, 1, (u) => { if (!u.asleep && u.vis > 0) foes.push(u); }); foes.sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z));
  const hpf = me.hp / me.maxHp; const near = foes[0]; const cluster = foes.reduce<{ u: Unit | null; n: number }>((b, u) => { const n = foes.filter((v) => Math.hypot(v.x - u.x, v.z - u.z) < 4).length; return n > b.n ? { u, n } : b; }, { u: null, n: 0 });
  for (const t of w.teles) if (t.team === 1) { const dx = me.x - t.x, dz = me.z - t.z, d = Math.hypot(dx, dz); const inside = t.shape === 'circle' ? d < t.r + 1 : t.shape === 'ring' ? d < t.r + 0.5 && d > (t.inner ?? 0) - 0.5 : t.shape === 'line' ? Math.abs(dx * Math.cos(t.ang) - dz * Math.sin(t.ang)) < t.w / 2 + 1 && dx * Math.sin(t.ang) + dz * Math.cos(t.ang) < t.len : d < t.len; if (inside && Math.random() < 0.6) { let ax = dx / (d || 1), az = dz / (d || 1); if (t.shape === 'line') { const side = Math.sign(dx * Math.cos(t.ang) - dz * Math.sin(t.ang)) || 1; ax = Math.cos(t.ang) * side; az = -Math.sin(t.ang) * side; } w.issue({ t: 'move', x: me.x + ax * 6, z: me.z + az * 6 }); const mi = w.bar.findIndex((b) => ABILITIES[b.id].kind === 'mobility' && b.cd <= 0 && !b.broken); if (mi >= 0 && t.dur - t.t < 0.5) w.cast(mi, me.x + ax * 8, me.z + az * 8); s.t = 0.35; return; } }
  if (foes.length) for (let i = 0; i < w.bar.length; i++) { const b = w.bar[i], a = ABILITIES[b.id]; if (b.cd > 0 || b.broken) continue; if (a.kind === 'mobility' && !melee) { if (hpf < 0.5 && near && Math.hypot(near.x - me.x, near.z - me.z) < 4) { w.cast(i, me.x * 2 - near.x, me.z * 2 - near.z); break; } continue; } if (a.kind === 'defense' && hpf > 0.75 && a.id !== 'barrier') continue; if (a.kind === 'offense' && cluster.n < 2 && !foes.some((f) => f.elite || f.kind === 'boss')) continue; const t = cluster.u ?? near; if (a.radius && a.aim === 'self' && Math.hypot(near.x - me.x, near.z - me.z) > a.radius) continue; if (w.cast(i, t.x, t.z) === 'ok') break; }
  const pads = w.mission.markers().filter((m) => m.kind === 'pad'); if (w.node.type === 'harvest' && w.mission.done) { w.issue({ t: 'move', x: pads[0].x, z: pads[0].z }); return; }
  if (near && !melee && Math.hypot(near.x - me.x, near.z - me.z) < 4.5 && w.build.stats.mobile + w.mods.mobile > 0.4 && near.kind !== 'portal') { const a = Math.atan2(me.x - near.x, me.z - near.z) + 0.6; w.issue({ t: 'move', x: me.x + Math.sin(a) * 6, z: me.z + Math.cos(a) * 6 }); return; }
  if (near) { w.issue({ t: 'amove', x: near.x, z: near.z }); return; }
  const loot = w.pickups.filter((p) => Math.hypot(p.x - me.x, p.z - me.z) < 14)[0]; if (loot) { w.issue({ t: 'move', x: loot.x, z: loot.z }); return; }
  const guard = w.mission.objective; if (guard && !guard.dead && w.node.type !== 'frontline' && (w.nearest(guard.x, guard.z, 14, 1) || Math.hypot(guard.x - me.x, guard.z - me.z) > 26)) { w.issue({ t: 'amove', x: guard.x + 3, z: guard.z + 3 }); return; }
  const ores = w.map.ores.filter((o) => o.kind !== 'cache' || w.node.type !== 'escort').sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z)); const mark = w.mission.markers()[0];
  if (ores[0] && (w.node.type === 'harvest' || Math.hypot(ores[0].x - me.x, ores[0].z - me.z) < 22) && w.node.type !== 'escort') { if (w.order.t !== 'mine' || w.order.o.amount <= 0) w.issue({ t: 'mine', o: ores[0] }); return; }
  if (mark) w.issue({ t: 'amove', x: mark.x, z: mark.z + 3 }); else if (w.order.t === 'none') w.issue({ t: 'amove', x: 0, z: 0 });
}
