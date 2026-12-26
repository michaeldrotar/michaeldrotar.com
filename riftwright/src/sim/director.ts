import { TAU, clamp, lerp } from '../core/util';
import { BOSSES } from '../data/enemies';
import type { QuestType } from '../data/maps';
import { BOSS_NAMES, FRONTS } from '../data/story';
import type { Faction } from '../data/types';
import type { Spot } from './map';
import { Quest } from './quests';
import { Unit } from './unit';
import type { World } from './world';

export const RUN = 1200, QUEST_AT = [120, 300, 600, 900], SURGE_AT = [440, 750, 1050];
export interface Portal { x: number; z: number; t: number; life: number; acc: number; open: number }
interface Wave { id: string; from: number; w: number; big?: boolean }
const WAVES: Record<Faction, Wave[]> = {
  brood: [{ id: 'skitter', from: 0, w: 10 }, { id: 'spitter', from: 1.5, w: 2 }, { id: 'burster', from: 3, w: 1.6 }, { id: 'needler', from: 4.5, w: 1.8 }, { id: 'stalker', from: 5.5, w: 1.5 }, { id: 'carapace', from: 3.5, w: 1, big: true }, { id: 'broodmother', from: 10, w: 0.6, big: true }],
  husk: [{ id: 'husk', from: 0, w: 9 }, { id: 'gunner', from: 1.5, w: 2.2 }, { id: 'siphon', from: 6, w: 0.9 }, { id: 'lancer', from: 3.5, w: 1, big: true }, { id: 'warden', from: 6, w: 1, big: true }, { id: 'bombard', from: 8, w: 0.8, big: true }],
  choir: [{ id: 'wisp', from: 0, w: 10 }, { id: 'acolyte', from: 1, w: 2.4 }, { id: 'weaver', from: 5, w: 0.7 }, { id: 'blinkfiend', from: 3, w: 1.6 }, { id: 'cantor', from: 4, w: 1, big: true }, { id: 'obelisk', from: 7, w: 0.8, big: true }],
};
/** Hull of a boss before the run's scaling. */
const BOSS_HULL = 6200;
/** Runs the clock: portals, waves, quests, towers and the boss. */
export class Director {
  portals: Portal[] = []; next: Spot | null = null; private portalCd = 3; quest: Quest | null = null; quests: { type: QuestType; won: boolean }[] = []; private plan: QuestType[]; private planned: Spot[] = []; boss: Unit | null = null; bossAt = RUN; warned = false; buildings: Unit[] = []; targets: Unit[] = []; anchors = 0; anchorsDown = 0; surge = 0; eliteCd = 260; bigCd = 200; heat = 0;
  private fields = new Map<number, Uint16Array>(); runField: Uint16Array; private sayT = { base: -99, low: -99, portal: -99 }; private text; baseHitT = -99; private sentries = 0;
  constructor(private w: World) {
    const { rng: r, def, map } = w; this.text = FRONTS[def.id]; this.runField = new Uint16Array(w.toMe.length); this.buildings.push(w.base); const pool = r.shuffle([...def.quests]); if (def.id === 'farm') { pool.splice(pool.indexOf('defend'), 1); pool.unshift('defend'); } this.plan = pool.slice(0, 4); while (this.plan.length < 4) this.plan.push(r.pick(def.quests)); const sites = r.shuffle([...map.sites]);
    if (def.stance === 'assault') { const s: Spot[] = []; while (s.length < 4 && sites.length > 2) { sites.sort((a, b) => far(b, [...s, map.base]) - far(a, [...s, map.base])); s.push(sites.shift()!); } this.anchors = s.length; for (const p of s) { const u = this.tower('tower', p, 5200); u.name = 'Anchor'; } } this.planned = this.plan.map((_, i) => sites[i % Math.max(1, sites.length)] ?? map.portals[0]);
    if (def.stance === 'defend') { this.sentries = 2 + w.meta.sentries; const s = map.baseSolid; for (let i = 0; i < this.sentries; i++) { const a = (i / this.sentries) * TAU + 0.6, u = w.ally('sentry', s.x + Math.sin(a) * (s.hw + 2.6), s.z + Math.cos(a) * (s.hd + 2.6), null); u.invuln = 1e9; u.reach = 12; u.rate = 1.6; u.r = 0.6; u.born = 0; w.obs.resolve(u, 0.6); } }
  }
  /** Flow field toward a building, made the first time something heads for it. */
  field(b: Unit) { if (b === this.w.base) return this.w.toBase; let f = this.fields.get(b.id); if (!f) { const s = this.w.map.solids[b.solid]; f = this.w.nav.flow(b.x, b.z, new Uint16Array(this.w.toMe.length), Math.max(s.hw, s.hd, s.r) + 1); this.fields.set(b.id, f); } return f; }
  atPortal(x: number, z: number) { return this.portals.some((p) => p.open >= 1 && Math.hypot(p.x - x, p.z - z) < 11); }
  /** A hostile building: an anchor, a nest or one of its towers. */
  tower(type: string, p: Spot, hp: number) { const u = new Unit('struct', p.x, p.z); u.type = type; u.hp = u.max = hp * this.w.hard.hp * (type === 'tower' && this.w.t < 1 ? 2.2 : 1); u.r = type === 'nest' ? 2 : 1.4; u.dmg = 13; u.dt = 'void'; u.armor = 12; u.cd = 2; u.big = true; this.w.units.push(u); this.targets.push(u); return u; }
  /** How far along each line of attack is, for the camera of the bot and the map. */
  step(dt: number) {
    const w = this.w, t = w.t, m = t / 60; for (const u of w.units) if (u.type === 'sentry') u.dmg = 7 * w.hard.hp ** 0.72; if (t - dt < 1.5 && t >= 1.5) w.say(this.text.open); if (w.over) return; const base = w.base; if (t - this.baseHitT > 9 && base.hp < base.max) base.hp = Math.min(base.max, base.hp + base.max * 0.004 * dt); base.flash = Math.max(0, base.flash - dt * 4);
    if (w.me.hp < w.me.max * 0.28 && t - this.sayT.low > 45) { this.sayT.low = t; w.say({ who: 'oda', text: w.rng.pick(this.text.low) }); w.sfx('alarm', undefined, undefined, 0.6); }
    this.shoot(dt); if (!this.boss) this.gates(dt, m); QUEST_AT.forEach((q, i) => { if (t >= q && t - dt < q) this.begin(this.plan[i], this.planned[i]); }); if (this.quest) { this.quest.step(dt); if (this.quest.over) this.finish(this.quest); } for (const s of SURGE_AT) if (t >= s && t - dt < s) { this.surge = 24; w.banner('Surge', 'They are all coming at once', 'bad'); w.sfx('alarm'); } if (this.surge > 0) this.surge -= dt;
    if (!this.warned && t >= this.bossAt - 25) { this.warned = true; w.say(this.text.boss.warn, true); w.sfx('elite'); } if (!this.boss && t >= this.bossAt) this.summonBoss(); const b = this.boss; if (b && !b.dead) this.boss = b;
  }
  private gates(dt: number, m: number) {
    const w = this.w, map = w.map; const want = Math.round(lerp(w.def.portals[0], w.def.portals[1], clamp(w.t / 1000))); this.portalCd -= dt; const closing = w.t > this.bossAt - 6; if (!this.next || this.portals.some((p) => p.x === this.next!.x && p.z === this.next!.z)) { const free = map.portals.filter((p) => !this.portals.some((q) => q.x === p.x && q.z === p.z) && !this.targets.some((u) => !u.dead && Math.hypot(u.x - p.x, u.z - p.z) < 6)); const early = free.filter((p) => Math.hypot(p.x - map.base.x, p.z - map.base.z) < 48); this.next = w.rng.pick(m < 1 && early.length ? early : free.length ? free : map.portals); }
    if (this.portals.length < want && this.portalCd <= 0 && !closing) { const p = this.next!; this.next = null; this.portals.push({ x: p.x, z: p.z, t: 0, life: w.rng.range(75, 100), acc: 1.2, open: 0 }); this.portalCd = 2.5; w.fx.push({ k: 'spawn', x: p.x, z: p.z, r: 5 }); w.sfx('rift', p.x, p.z); if (w.t - this.sayT.portal > 100 && w.t > 5) { this.sayT.portal = w.t; w.say({ who: 'oda', text: w.rng.pick(this.text.portal) }); } }
    for (const p of this.portals) { p.t += dt; p.open = closing ? p.open - dt / 2 : Math.min(1, p.t / 2.4); if (p.t < 2.4 || closing) continue; p.acc -= dt; if (p.acc > 0) continue; const gap = w.rng.range(1.5, 2.4); p.acc = gap; const cap = this.cap(m); if (w.alive >= cap) continue; const n = Math.round(((this.flow(m) * (this.surge > 0 ? 2.3 : 1)) / Math.max(1, this.portals.length)) * gap + w.rng.next()); this.pour(p, Math.min(n, cap - w.alive), m); }
    this.bigCd -= dt; this.eliteCd -= dt; const p = this.portals.find((q) => q.open >= 1); if (p && this.bigCd <= 0) { this.bigCd = Math.max(9, 40 - m * 1.6) * w.rng.range(0.8, 1.2); const k = this.kind(m, true); if (k) { const u = w.foe(k, p.x, p.z, { goal: this.goal() }); w.fx.push({ k: 'spawn', x: p.x, z: p.z, r: 3.2 }, { k: 'shake', v: 0.12 }); w.sfx('roar', p.x, p.z, 0.5); u.born = 1; } }
    if (p && this.eliteCd <= 0) { this.eliteCd = Math.max(38, 85 - m * 2.4) * w.rng.range(0.85, 1.15); const k = this.kind(m, w.rng.chance(0.35)) ?? this.kind(m)!; w.foe(k, p.x, p.z, { elite: true }); w.fx.push({ k: 'spawn', x: p.x, z: p.z, r: 3.6 }); w.sfx('elite', p.x, p.z, 0.8); }
    for (const q of this.portals) if (q.t >= q.life || (closing && q.open <= 0)) { q.open = -1; w.fx.push({ k: 'ring', x: q.x, z: q.z, r: 5, dt: 'void' }); } this.portals = this.portals.filter((q) => q.open >= 0);
  }
  cap(m: number) { return Math.min(330, 55 + m * 17) * (0.92 + this.w.def.difficulty * 0.02); }
  /** Aliens per second, from every portal together. */
  flow(m: number) { return (2.4 + m * 0.72) * (0.94 + this.w.def.difficulty * 0.03) * (1 - this.anchorsDown * 0.05); }
  private goal(): Unit | null { return this.w.def.stance === 'defend' && this.w.rng.chance(0.55) ? this.w.base : null; }
  private kind(m: number, big = false): string | null { const f = this.w.def.factions, pool: { id: string; w: number }[] = []; for (const k in f) for (const q of WAVES[k as Faction]) if (!!q.big === big && m >= q.from * (this.w.def.difficulty > 2 ? 0.6 : 1)) pool.push({ id: q.id, w: q.w * f[k as Faction]! }); return pool.length ? this.w.rng.weighted(pool, (x) => x.w).id : null; }
  pour(p: Spot, n: number, m: number, goal?: Unit | null) { const w = this.w; let id = this.kind(m)!; const g = goal === undefined ? this.goal() : goal; for (let i = 0; i < n; i++) { if (i % 4 === 3) id = this.kind(m)!; const a = w.rng.range(0, TAU), d = w.rng.range(0.4, 2.2); const u = w.foe(id, p.x + Math.sin(a) * d, p.z + Math.cos(a) * d, { goal: g }); u.kx = Math.sin(a) * 5; u.kz = Math.cos(a) * 5; } }
  /** Hostile buildings take slow shots at whoever comes close. */
  private shoot(dt: number) { const w = this.w, me = w.me; for (const u of this.targets) { if (u.dead || (u.cd -= dt) > 0) continue; const d = Math.hypot(me.x - u.x, me.z - u.z); if (d > 17 || me.dead || w.buff('cloak')) continue; u.cd = u.type === 'nest' ? 2.6 : 2.1; const n = u.type === 'nest' ? 10 : 3, a0 = Math.atan2(me.x - u.x, me.z - u.z); for (let i = 0; i < n; i++) { const a = u.type === 'nest' ? (i / n) * TAU + w.t : a0 + (i - 1) * 0.28; w.shoot({ x: u.x + Math.sin(a) * u.r, z: u.z + Math.cos(a) * u.r, y: 1.4, vx: Math.sin(a) * 9, vz: Math.cos(a) * 9, dmg: u.dmg * w.hard.dmg, dt: 'void', size: 1.3, life: 2.3, style: 'orb', team: 1, o: { dt: 'void' }, from: u }); } w.sfx('plasma', u.x, u.z, 0.4); } }

  /* ───────── quests ───────── */
  begin(type: QuestType, at: Spot) { if (this.quest) this.finish(this.quest); const q = new Quest(this.w, type, at); this.quest = q; const x = this.questText(type); this.w.banner(x?.name ?? 'Orders', x?.goal, 'info'); if (x) this.w.say(x.start, true); this.w.sfx('quest'); }
  questText(type: QuestType) { return this.text.quests[type]; }
  private finish(q: Quest) { const w = this.w; this.quest = null; q.close(); this.quests.push({ type: q.type, won: q.won }); const x = this.questText(q.type); if (x) w.say(q.won ? x.win : x.fail, true); w.banner(q.won ? 'Quest complete' : 'Quest failed', q.won ? 'Pick a core' : undefined, q.won ? 'good' : 'bad'); w.sfx(q.won ? 'victory' : 'defeat', undefined, undefined, 0.7); if (q.won) w.draft.core(); }
  /** The next quest on the clock, if any is left. `at` is where it will be. */
  upcoming(): { type: QuestType; at: Spot; time: number } | null { const i = QUEST_AT.findIndex((q) => q > this.w.t); return i < 0 ? null : { type: this.plan[i], at: this.planned[i], time: QUEST_AT[i] }; }
  slain(u: Unit) { this.quest?.slain(u); }
  fell(u: Unit) { const w = this.w; this.targets = this.targets.filter((x) => x !== u); w.fx.push({ k: 'boom', x: u.x, z: u.z, r: 5, dt: 'void', big: true }, { k: 'shake', v: 0.4 }); w.sfx('bigboom', u.x, u.z); for (let i = 0; i < 6; i++) w.drop('xp', u.x + w.rng.range(-2, 2), u.z + w.rng.range(-2, 2), 6 + w.t / 60); w.drop('kit', u.x, u.z, 20); if (u.name === 'Anchor') { this.anchorsDown++; w.inc('anchor'); w.banner('Anchor destroyed', `${this.anchors - this.anchorsDown} left. ${BOSS_NAMES[w.def.boss]} is weaker.`, 'good'); } this.quest?.slain(u); }
  baseHit() { const w = this.w; this.baseHitT = w.t; if (w.t - this.sayT.base > 24) { this.sayT.base = w.t; w.say({ who: 'oda', text: w.rng.pick(this.text.baseHurt) }); w.sfx('alarm', undefined, undefined, 0.5); } }
  lostBuilding(u: Unit) { const w = this.w; w.fx.push({ k: 'ruin', solid: u.solid }, { k: 'boom', x: u.x, z: u.z, r: 6, dt: 'therm', big: true }, { k: 'shake', v: 0.6 }); w.sfx('bigboom', u.x, u.z); this.buildings = this.buildings.filter((b) => b !== u); if (u === w.base) { w.over ||= 'base'; return; } w.obs.remove(u.solid); w.nav.scan(); w.nav.flow(w.base.x, w.base.z, w.toBase, 6); this.fields.clear(); for (const x of w.units) if (x.goal === u) x.goal = w.base.invuln > 0 ? null : w.base; }

  /* ───────── the boss ───────── */
  private summonBoss() {
    const w = this.w, d = BOSSES[w.def.boss]; if (this.quest) this.finish(this.quest); const me = w.me; const p = [...w.map.portals].sort((a, b) => Math.abs(Math.hypot(a.x - me.x, a.z - me.z) - 24) - Math.abs(Math.hypot(b.x - me.x, b.z - me.z) - 24))[0]; const u = new Unit('boss', p.x, p.z); u.type = d.id; u.boss = d; u.name = BOSS_NAMES[d.id]; u.max = BOSS_HULL * w.hard.hp; u.hp = u.max * (1 - 0.1 * this.anchorsDown); u.dmg = d.dmg * w.hard.dmg; u.speed = d.speed; u.r = d.r; u.armor = d.armor; u.dt = d.dt; u.big = true; u.cd = 2.6; u.invuln = 2; u.born = 1; u.face = Math.atan2(me.x - p.x, me.z - p.z); w.units.push(u); this.boss = u; this.portals = [];
    w.fx.push({ k: 'spawn', x: p.x, z: p.z, r: 8 }, { k: 'shake', v: 0.8 }); w.sfx('roar', p.x, p.z); w.banner(u.name, this.text.boss.title, 'boss'); w.say(this.text.boss.intro, true); if (u.hp < u.max * 0.667) u.hp = u.max * 0.667; for (const q of w.units) if (q.team === 1 && q.kind === 'foe') q.goal = null;
  }
  bossPhase(p: number) { const x = this.text.boss; this.w.say(p === 1 ? x.phase2 : x.phase3, true); this.w.banner(p === 1 ? 'Phase 2' : 'Phase 3', undefined, 'boss'); }
  bossDown(u: Unit) { const w = this.w; if (w.over) return; w.over = 'won'; w.say(this.text.boss.down, true); w.teles = []; w.shots = w.shots.filter((s) => s.team === 0); w.sfx('bossdie', u.x, u.z); w.fx.push({ k: 'shake', v: 1 }); for (const q of w.units) if (q.team === 1 && !q.dead && q !== u) { q.dead = true; w.fx.push({ k: 'die', x: q.x, z: q.z, y: q.y, type: q.type, r: q.r, faction: q.def?.faction }); } for (const d of w.drops) if (d.kind !== 'kit') d.pull = 10; }
}
const far = (p: Spot, all: Spot[]) => Math.min(...all.map((q) => Math.hypot(p.x - q.x, p.z - q.z)));
