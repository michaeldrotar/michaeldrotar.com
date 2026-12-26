import { TAU } from '../core/util';
import type { QuestType } from '../data/maps';
import type { Faction } from '../data/types';
import type { Spot } from './map';
import type { Unit } from './unit';
import type { World } from './world';

export interface Prop { id: 'supply' | 'uplink' | 'ritual' | 'chest'; x: number; z: number; done: boolean }
const TIME: Record<QuestType, number> = { defend: 75, supplies: 95, ritual: 80, stronghold: 120, hold: 110, runner: 75, champion: 95 };
const CHAMP: Record<Faction, string[]> = { brood: ['stalker', 'carapace'], husk: ['warden', 'lancer'], choir: ['blinkfiend', 'cantor'] }, SINGER: Record<Faction, string> = { brood: 'acolyte', husk: 'acolyte', choir: 'acolyte' };
/** One job on the map. Everything the screen needs is in the public fields. */
export class Quest {
  t = 0; dur: number; done = 0; need = 1; over = false; won = false; x: number; z: number; r = 0; props: Prop[] = []; units: Unit[] = []; building: Unit | null = null; private acc = 2; private main: Unit | null = null; inside = false;
  constructor(private w: World, public type: QuestType, at: Spot) {
    this.x = at.x; this.z = at.z; this.dur = TIME[type] * (type === 'defend' ? 1 : 1 + w.meta.questTime); const r = w.rng, f = Object.entries(w.def.factions).sort((a, b) => b[1]! - a[1]!)[0][0] as Faction;
    switch (type) {
      case 'defend': { const alive = w.map.barns.map((b) => w.map.solids.indexOf(b)).filter((i) => !w.obs.gone.has(i)); const i = alive.length ? r.pick(alive) : w.map.solids.indexOf(w.map.baseSolid); if (i === w.base.solid) this.building = w.base; else { this.building = w.building(i, 'Barn', 900 * w.hard.hp ** 0.8 * (1 + w.meta.baseHull)); w.dir.buildings.push(this.building); } this.x = this.building.x; this.z = this.building.z; this.need = this.dur; break; }
      case 'supplies': { const spots = [...w.map.sites, ...w.map.portals].filter((p) => !w.dir.targets.some((u) => Math.hypot(u.x - p.x, u.z - p.z) < 8)); const pool = r.shuffle(spots).sort((a, b) => Math.hypot(a.x - w.me.x, a.z - w.me.z) - Math.hypot(b.x - w.me.x, b.z - w.me.z)).slice(0, 7); for (const p of r.shuffle(pool).slice(0, 5)) { const q = w.spotNear(p.x, p.z, 0.9, 3); this.props.push({ id: 'supply', x: q.x, z: q.z, done: false }); } this.need = this.props.length; break; }
      case 'ritual': { this.props.push({ id: 'ritual', x: this.x, z: this.z, done: false }); this.need = 5; for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU, p = w.spotNear(this.x + Math.sin(a) * 4.5, this.z + Math.cos(a) * 4.5, 0.8); const u = w.foe(SINGER[f], p.x, p.z, { hp: 6 }); u.name = 'Singer'; u.tag = 'singer'; u.speed = 0; u.cd = 1e9; u.xp = 12; u.big = true; this.units.push(u); } this.guard2(6); break; }
      case 'stronghold': { this.main = w.dir.tower('nest', at, 1500); this.main.name = 'Nest'; this.units.push(this.main); this.need = 1; const n = 3; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + r.next(), p = w.spotNear(at.x + Math.sin(a) * 10, at.z + Math.cos(a) * 10, 1.5); const u = w.dir.tower('spire', p, 420); u.name = 'Tower'; this.units.push(u); } this.guard2(8); break; }
      case 'hold': this.r = 7; this.need = 30; this.props.push({ id: 'uplink', x: this.x, z: this.z, done: false }); break;
      case 'runner': { const p = w.spotNear(at.x, at.z, 1); this.main = w.foe('runner', p.x, p.z, { hp: 0.8 }); this.main.tag = 'runner'; this.main.big = true; this.units.push(this.main); break; }
      case 'champion': { const p = w.map.portals.reduce((a, b) => (Math.abs(Math.hypot(b.x - w.me.x, b.z - w.me.z) - 26) < Math.abs(Math.hypot(a.x - w.me.x, a.z - w.me.z) - 26) ? b : a)); const u = w.foe(r.pick(CHAMP[f]), p.x, p.z, { elite: true, hp: 1.6 }); u.max = u.hp = Math.max(u.hp, 1700 * w.hard.hp); u.tag = 'champion'; u.name = 'Champion'; u.scale = 1.8; u.r = Math.min(2.2, u.r * 1.25); this.main = u; this.units.push(u); w.fx.push({ k: 'spawn', x: p.x, z: p.z, r: 5 }); w.sfx('roar', p.x, p.z); break; }
    }
  }
  private guard2(n: number) { this.w.dir.pour({ x: this.x, z: this.z }, n, this.w.t / 60, null); }
  /** A nest shrugs off most damage until its towers are gone. */
  guard(u: Unit) { return u === this.main && this.type === 'stronghold' ? [1, 0.55, 0.35, 0.22][this.units.filter((q) => q.type === 'spire' && !q.dead).length] : 1; }
  /** Where to point the player next. */
  aim(): Spot { const me = this.w.me; if (this.type === 'supplies') { const p = this.props.filter((q) => !q.done).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0]; if (p) return p; } if (this.main && !this.main.dead) return this.main; const u = this.units.find((q) => !q.dead); return u ?? this; }
  slain(u: Unit) { if (this.type === 'ritual' && u.tag === 'singer') { this.done++; if (this.done >= this.need) this.end(true); } else if (u === this.main) this.end(true); }
  private end(won: boolean) { if (this.over) return; this.over = true; this.won = won; }
  step(dt: number) {
    const w = this.w, me = w.me; if (this.over) return; this.t += dt; const m = w.t / 60; this.acc -= dt; const push = this.acc <= 0; if (push) this.acc = 5; const at = push ? this.edge() : null;
    switch (this.type) {
      case 'defend': this.done = this.t; if (at) w.dir.pour(at, 5 + Math.round(m * 0.5), m, this.building); if (this.building!.dead) return this.end(false); if (this.t >= this.dur) return this.end(true); break;
      case 'supplies': for (const p of this.props) if (!p.done && Math.hypot(p.x - me.x, p.z - me.z) < me.r + 1.4) { p.done = true; this.done++; w.sfx('loot'); w.fx.push({ k: 'ring', x: p.x, z: p.z, r: 2.4, dt: 'gold' }); w.drop('xp', p.x, p.z, 8 + m * 3); } if (this.done >= this.need) return this.end(true); break;
      case 'hold': this.inside = Math.hypot(me.x - this.x, me.z - this.z) < this.r + me.r * 0.5; this.done = Math.max(0, Math.min(this.need, this.done + (this.inside ? dt : -dt * 0.35))); if (at && this.inside) w.dir.pour(at, 5 + Math.round(m * 0.5), m, null); if (this.done >= this.need) return this.end(true); break;
      case 'ritual': case 'stronghold': if (at && Math.hypot(me.x - this.x, me.z - this.z) < 22) w.dir.pour(at, 3 + Math.round(m * 0.3), m, null); break;
    }
    if (this.t >= this.dur) { this.end(false); if (this.type === 'ritual') { const u = w.foe(w.def.factions.choir ? 'cantor' : w.def.factions.husk ? 'warden' : 'broodmother', this.x, this.z, { elite: true, hp: 1.2 }); w.fx.push({ k: 'spawn', x: this.x, z: this.z, r: 6 }); w.sfx('roar', u.x, u.z); } }
  }
  /** Reinforcements come out of the nearest ground the mech cannot see, not on top of it. */
  private edge(): Spot { const w = this.w, all = [...w.map.portals, ...w.map.sites].filter((p) => Math.hypot(p.x - w.me.x, p.z - w.me.z) > 15); all.sort((a, b) => Math.hypot(a.x - this.x, a.z - this.z) - Math.hypot(b.x - this.x, b.z - this.z)); const p = all[Math.min(all.length - 1, w.rng.int(0, 2))] ?? w.map.portals[0]; w.fx.push({ k: 'spawn', x: p.x, z: p.z, r: 2.6 }); return p; }
  close() { const w = this.w; for (const u of this.units) if (!u.dead && (this.type === 'stronghold' || this.type === 'ritual' || this.type === 'runner')) { u.dead = true; w.fx.push({ k: 'die', x: u.x, z: u.z, y: 0, type: u.type, r: u.r, faction: 'choir' }); } w.dir.targets = w.dir.targets.filter((u) => !u.dead); if (this.building && this.building !== w.base && !this.building.dead) { this.building.dead = true; w.dir.buildings = w.dir.buildings.filter((b) => b !== this.building); for (const x of w.units) if (x.goal === this.building) x.goal = w.base; } }
}
