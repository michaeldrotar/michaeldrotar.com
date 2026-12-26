import { TAU } from '../core/util';
import { MILESTONES } from '../data/upgrades';
import type { Card } from './draft';
import { terrainAt } from './map';
import { idle, type Input, type World } from './world';

export type Style = 'focus' | 'spread' | 'random';
/** A passable pilot for balance runs: keeps its distance, reads warnings, does quests, guards the base. */
export class Bot {
  private field: Uint16Array; private t = 0; private q = 0; private mv = { x: 0, z: 0 }; private o = { x: 0, z: 0 }; private near: number; favorite = '';
  constructor(private w: World, public style: Style = 'focus', private skill = 1) { this.field = new Uint16Array(w.toMe.length); const r = w.arms.map((a) => ['melee', 'orbit', 'nova', 'cone'].includes(a.def.kind) ? 3 : ['ward', 'mender', 'mines', 'drone', 'turret'].includes(a.def.kind) ? 7 : Math.min(9, a.def.range * 0.65)); this.near = r.length ? r.reduce((a, b) => a + b, 0) / r.length : 7; this.favorite = w.arms.length ? [...w.arms].sort((a, b) => b.def.dmg * b.def.rate - a.def.dmg * a.def.rate)[0].slot : ''; }
  think(): Input {
    const w = this.w, i = idle(), me = w.me; if (me.dead) return i; if ((this.t -= 1 / 60) <= 0) { this.t = 0.1 / this.skill; this.steer(); } i.mx = this.mv.x; i.mz = this.mv.z;
    if (w.draft.offer && w.t - w.draft.shown > 0.8) { const k = this.choose(w.draft.offer.cards); if (k < 0) i.reroll = true; else i.pick = k; }
    if ((this.q -= 1 / 60) <= 0) { this.q = 0.25; let crowd = 0; w.foes.each(me.x, me.z, 5, (u) => { if (!u.dead && Math.hypot(u.x - me.x, u.z - me.z) < 5) crowd += u.big ? 3 : 1; }); const danger = w.teles.some((t) => t.team === 1 && t.dur - t.t < 0.5 && this.inside(t, me.x, me.z, me.r)); w.abs.forEach((a, k) => { if (a.charges <= 0) return; const mob = a.def.kind === 'mobility'; const f = me.hp / me.max; if (mob ? danger || crowd > 9 : ['selfrepair', 'divineseal'].includes(a.id) ? f < 0.6 : a.def.kind === 'defense' ? f < 0.7 && crowd > 4 : crowd > 5 || !!w.dir.boss) i.ab[k] = true; }); } return i;
  }
  private inside(t: World['teles'][number], x: number, z: number, r: number) { const dx = x - t.x, dz = z - t.z, d = Math.hypot(dx, dz); if (t.shape === 'circle') return d < t.r + r; if (t.shape === 'ring') return d + r > t.inner && d - r < t.r; const s = Math.sin(t.ang), c = Math.cos(t.ang), f = dx * s + dz * c, g = Math.abs(dx * c - dz * s); if (t.shape === 'line') return f > -r && f < t.len + r && g < t.w / 2 + r; let e = Math.atan2(dx, dz) - t.ang; e = Math.atan2(Math.sin(e), Math.cos(e)); return d - r < t.len && Math.abs(e) < t.w / 2 + 0.15; }
  private steer() {
    const w = this.w, me = w.me, D = w.dir; let gx = w.base.x, gz = w.base.z, want = 6; const low = me.hp < me.max * 0.35 && w.base.invuln < 1; const b = D.boss;
    if (b && !b.dead) { gx = b.x; gz = b.z; want = this.near + b.r * 0.7; } else if (low) want = 1; else if (w.t - D.baseHitT < 6 && w.base.hp < w.base.max * 0.65 && w.base.invuln < 1) want = 7; else if (D.quest) { const p = D.quest.aim(); gx = p.x; gz = p.z; want = D.quest.type === 'supplies' ? 0 : D.quest.type === 'hold' ? 3 : D.quest.type === 'defend' ? 7 : this.near; } else { const k = w.drops.find((d) => d.kind === 'kit'); if (me.hp < me.max * 0.6 && k) { gx = k.x; gz = k.z; want = 0; } else if (w.t - D.baseHitT < 4 && w.base.invuln < 1) want = 7; else if (D.portals.length) { const p = [...D.portals].sort((p, q) => Math.hypot(p.x - me.x, p.z - me.z) - Math.hypot(q.x - me.x, q.z - me.z))[0]; gx = p.x; gz = p.z; want = this.near + 2.5; } }
    w.nav.flow(gx, gz, this.field, 2); const have = w.nav.dir(this.field, me.x, me.z, this.o); const dist = Math.hypot(gx - me.x, gz - me.z); if (!have || dist < 6) { const l = dist || 1; this.o.x = (gx - me.x) / l; this.o.z = (gz - me.z) / l; } const pull = dist > want + 1.5 ? 1 : dist < want - 1.5 ? -0.7 : 0; let drop = w.drops.filter((d) => d.kind === 'xp').reduce<[number, number, number]>((a, d) => { const q = Math.hypot(d.x - me.x, d.z - me.z), s = d.v / (4 + q); return q < 13 && s > a[2] ? [d.x, d.z, s] : a; }, [0, 0, 0]);
    const range = 1.7 + this.near * 0.22; let best = -1e9; for (let k = 0; k <= 16; k++) {
      const a = (k / 16) * TAU, dx = k === 16 ? 0 : Math.sin(a), dz = k === 16 ? 0 : Math.cos(a); let s = k === 16 ? 0.1 : 0; const X = me.x + dx * 2.6, Z = me.z + dz * 2.6; if (k < 16 && !w.obs.free(X, Z, me.r * 0.9)) s -= 4; if (k < 16 && !w.obs.free(me.x + dx * 1.3, me.z + dz * 1.3, me.r * 0.9)) s -= 4; s += (dx * this.o.x + dz * this.o.z) * pull * 1.7; if (drop[2]) { const l = Math.hypot(drop[0] - me.x, drop[1] - me.z) || 1; s += ((dx * (drop[0] - me.x) + dz * (drop[1] - me.z)) / l) * 0.8; }
      for (const t of w.teles) if (t.team === 1 && this.inside(t, X, Z, me.r + 0.3)) s -= t.dur - t.t < 0.9 ? 9 : 4; w.foes.each(X, Z, range + 1.6, (u) => { if (u.dead || u.def?.ai === 'runner') return; const d = Math.hypot(u.x - X, u.z - Z) - u.r - me.r; if (d < range) s -= ((range - d) / range) * (u.big ? 1.6 : 0.55); }); for (const p of w.shots) if (p.team === 1 && !p.lob) { const px = p.x + p.vx * 0.3, pz = p.z + p.vz * 0.3; if (Math.hypot(px - X, pz - Z) < me.r + 1) s -= 1.6; } const tr = terrainAt(w.map, X, Z); if (tr && !w.build.grip.includes(tr)) s -= tr === 'lava' ? 3 : 0.7; s += dx * this.mv.x * 0.25 + dz * this.mv.z * 0.25; if (s > best) { best = s; this.mv = { x: dx, z: dz }; }
    }
  }
  /** Puts bonuses where its style says. -1 asks for a reroll. */
  private choose(cards: Card[]): number {
    const w = this.w; if (this.style === 'random') return Math.floor(w.rng.next() * cards.length); const val = (c: Card) => { let v = c.rarity * 0.8; if (c.type === 'synergy') return 9; const arm = w.arms.find((a) => a.slot === c.slot); if (arm) { const stop = MILESTONES.find((m) => arm.n < m) ?? 1e9; v += (this.style === 'focus' ? (arm.slot === this.favorite ? 4 : arm.n > 0 ? 0.9 : 0.4) : 2) + (arm.n + (c.pips?.add ?? 1) >= stop ? 2.4 : 0) + (/w:.*:(dmg|rate|count|area)/.test(c.key) ? 0.6 : 0); } else if (c.type === 'ability' || c.slot) v += 0.4; else v += /dmg|rate/.test(c.key) ? 1.8 : /hull|armor|repair|shield|crit$/.test(c.key) ? 1.3 : 0.7; return v; };
    const s = cards.map(val), m = Math.max(...s); if (m < 2.4 && w.draft.rerolls > 0 && w.draft.offer!.kind === 'level') return -1; return s.indexOf(m);
  }
}
