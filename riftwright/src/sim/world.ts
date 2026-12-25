import { RNG, TAU, angDiff, clamp, turn } from '../core/util';
import { AFFIX, ELITE_AFFIXES, ENEMIES, type BossDef } from '../data/enemies';
import { MATS } from '../data/materials';
import { CHASSIS, PARTS } from '../data/parts';
import type { Cost, DmgType, Flag, Mat, WeaponDef } from '../data/types';
import { REGION, type MissionType, type Region } from '../data/world';
import { computeBuild, skillMeta, type Build } from '../game/build';
import { blueprintPool, makePart, rollLootQuality } from '../game/economy';
import type { Mech, OpNode, Operation, PartInst, Save } from '../game/model';
import { enemyLevel, opXpNeed, rewardMult } from '../game/operation';
import { topTier, type MissionReport } from '../game/progress';
import { castAbility } from './abilities';
import { updateBoss } from './boss';
import { updateEnemy, updateSummon } from './ai';
import { FlowField, GRID, HALF, cell, lineClear, makeMap, type GameMap, type Ore } from './map';
import { makeMission, type Mission } from './missions';
import { Unit, type Buff, type Fx, type Mods, type Pickup, type Projectile, type Rune, type SummonType, type Tele, type Zone } from './unit';
import { ABILITIES } from '../data/abilities';

export const DT = 1 / 60;
export const HP_GROWTH = 1.13;
export const DMG_GROWTH = 1.092;
/** Armor needed for 50% reduction rises with enemy level, so old plating stops being enough. */
export const armorScale = (level: number) => 100 + 5 * Math.max(0, level - 1);
const CORE_WEIGHT = 42;
const PART_WEIGHT: Record<string, number> = { arm: 13, shoulder: 9, back: 8, head: 6, legs: 13 };

export interface BarSlot { slot: string; id: string; pow: number; cd: number; cdMax: number; broken: boolean; flash: number }
export interface WeaponState { slot: string; def: WeaponDef; pow: number; cd: number; count: number; spin: number; beam: number; kick: number; tid: number }
export type Order = { t: 'none' } | { t: 'move'; x: number; z: number } | { t: 'attack'; u: Unit } | { t: 'amove'; x: number; z: number } | { t: 'mine'; o: Ore } | { t: 'hold' } | { t: 'cast'; i: number; x: number; z: number };
type Src = 'weapon' | 'abil' | 'summon' | 'dot' | 'env';
export interface HitOpts { crit?: boolean; knock?: number; kx?: number; kz?: number; proc?: number; melee?: boolean; raise?: number; mult?: number; quiet?: boolean; slot?: string }

const SUMMON: Record<SummonType, { hp: number; dmg: number; rate: number; range: number; speed: number; r: number; fly?: boolean; dt: DmgType; life?: number; free?: boolean }> = {
  drone: { hp: 42, dmg: 5, rate: 1.5, range: 7.5, speed: 11, r: 0.5, fly: true, dt: 'kin' },
  turret: { hp: 140, dmg: 8, rate: 2.4, range: 11.5, speed: 0, r: 0.9, dt: 'kin', free: true },
  mender: { hp: 60, dmg: 0, rate: 1, range: 6, speed: 9, r: 0.5, fly: true, dt: 'arc', free: true },
  thrall: { hp: 60, dmg: 9, rate: 1.1, range: 1.6, speed: 7, r: 0.7, dt: 'bio', life: 26 },
  golem: { hp: 620, dmg: 44, rate: 0.75, range: 3, speed: 5.6, r: 1.6, dt: 'kin', free: true },
  locust: { hp: 14, dmg: 5, rate: 2, range: 1.4, speed: 10, r: 0.35, fly: true, dt: 'bio', free: true },
  decoy: { hp: 260, dmg: 0, rate: 0, range: 0, speed: 0, r: 1.1, dt: 'kin', free: true },
  harvester: { hp: 60, dmg: 0, rate: 1, range: 2, speed: 8, r: 0.5, fly: true, dt: 'kin', free: true },
  militia: { hp: 70, dmg: 6, rate: 0.9, range: 8, speed: 4.4, r: 0.6, dt: 'kin', free: true },
};
export const SUMMON_DEF = SUMMON;
export type Save4Sim = Save;

export class World {
  t = 0; rng: RNG; map: GameMap; region: Region; level: number; hpMul = 1; dmgMul = 1; mult: number;
  units: Unit[] = []; projs: Projectile[] = []; teles: Tele[] = []; zones: Zone[] = []; pickups: Pickup[] = []; runes: Rune[] = []; fx: Fx[] = []; tasks: { t: number; fn: () => void }[] = [];
  me: Unit; mech: Mech; build: Build; flags: Partial<Record<Flag, number>> = {}; bar: BarSlot[] = []; weapons: WeaponState[] = []; buffs: Buff[] = []; mods!: Mods;
  parts: Record<string, { hp: number; max: number; broken: boolean; flash: number }> = {};
  energy = 0; order: Order = { t: 'none' }; queue: Order[] = []; wasd = { x: 0, z: 0 }; wasdMode = false; aimX = 0; aimZ = 1; fireHeld = false; attackTarget: Unit | null = null;
  dash: { x: number; z: number; speed: number; t: number; T: number; arc: number; hit: Set<number>; onHit?: (u: Unit) => void; onEnd?: () => void; onTick?: () => void; ghost: boolean } | null = null;
  form: '' | 'siege' | 'beast' | 'sky' = ''; formPow = 1; still = 0; mom = 0; frenzyN = 0; casts = 0; nextCrit = false; cloakHit = 0; surgeNext = 0; halfCost = 0; sealed = false; phoenixLeft = 0; spareLeft = 0; stormT = 0; meteorT = 5; novaT = 8; retalT = 0; teslaT = 0; flakT = 0; trailT = 0; orbitA = 0; whirl = 0; halo = 0; haloDmg = 0; shieldT = 0; channel = 0; chanMax = 0; chanName = ''; mineBuff = 0; timestop = 0; castLock = 0; hoardN = 0; taken = 0;
  mission: Mission; over: '' | 'won' | 'lost' | 'left' | 'dead' = ''; endT = 0; paused = false; vision = 1;
  cargo: Cost = {}; loot: PartInst[] = []; bps: string[] = []; scrip = 0; xp = 0; kills: Record<string, number> = {}; elites = 0; raised = 0; partsBroken = 0; dealt = 0; dealtBy: Record<string, number> = {}; corpses: { x: number; z: number; hp: number; dmg: number; t: number; type: string; scale: number }[] = [];
  playerField = new FlowField(); moveField = new FlowField(); objField = new FlowField(); private fieldT = 0; private goalX = 1e9; private goalZ = 0; objPos: { x: number; z: number } | null = null;
  private hash = new Map<number, Unit[]>(); private zid = 1; mut: Set<string>; night = 0;
  constructor(public save: Save, public op: Operation, public node: OpNode) {
    this.rng = new RNG(node.seed); this.region = REGION[op.region]; this.level = enemyLevel(op, node.layer) + (node.elite ? 1 : 0); this.mut = new Set(op.mutators);
    this.scaleTo(this.level); this.mult = rewardMult(op) * (node.elite ? 1.5 : 1);
    const src = save.mechs.find((m) => m.uid === op.mech)!; this.mech = structuredClone(src);
    this.map = makeMap(node.seed, node.type as MissionType, this.region, node.mat, (1 + this.level * 0.05) * (this.mut.has('lean') ? 0.5 : 1));
    this.me = new Unit('mech', this.map.start.x, this.map.start.z); this.me.team = 0; this.me.face = this.me.pface = this.me.aim = Math.PI; this.units.push(this.me);
    this.build = computeBuild(this.mech, save, op.boons);
    const brittle = this.mut.has('brittle') ? 0.7 : 1;
    for (const k in this.build.integrity) { const max = this.build.integrity[k] * brittle * (1 + CHASSIS[this.mech.chassis].tier * 0.25); this.parts[k] = { hp: max * this.mech.parts[k]!.dura, max, broken: false, flash: 0 }; }
    this.bar = this.build.abilities.slice(0, 7).map((a) => ({ slot: a.slot, id: a.id, pow: a.pow, cd: 0, cdMax: 1, broken: false, flash: 0 }));
    this.phoenixLeft = (this.build.flags.phoenix ?? 0) && !op.phoenixUsed ? 1 : 0; this.spareLeft = this.build.flags.spareParts ? 1 : 0;
    this.applyBuild(true); this.recalcMods();
    this.me.hp = Math.max(1, this.me.maxHp * this.mech.hull); this.me.shield = this.me.maxShield; this.energy = this.build.maxEnergy; this.hoardN = op.hoard;
    this.me.r = 0.85 + CHASSIS[this.mech.chassis].scale * 0.3; this.me.scale = CHASSIS[this.mech.chassis].scale;
    this.mission = makeMission(this); if (this.objPos) this.objField.compute(this.map, this.objPos.x, this.objPos.z);
    if (this.build.flags.harvestDrone) this.summon('harvester', this.me.x, this.me.z, 1);
    for (const e of this.map.hazards) if (e.kind === 'crystal') { const c = new Unit('crystal', e.x, e.z); c.team = 2; c.hp = c.maxHp = 40 * this.hpMul; c.r = 1; this.units.push(c); }
  }

  /* ───────── helpers ───────── */
  flag(f: Flag) { return this.flags[f] ?? 0; }
  sfx(id: string, x?: number, z?: number, v = 1) { this.fx.push({ k: 'sfx', id, x, z, v }); }
  say(text: string, sub?: string, tone: 'warn' | 'good' | 'info' | 'boss' = 'info') { this.fx.push({ k: 'say', text, sub, tone }); }
  after(t: number, fn: () => void) { this.tasks.push({ t, fn }); }
  applyBuild(first = false) {
    const b = this.build; const ratio = first ? 1 : this.me.hp / this.me.maxHp; const old = this.me.maxHp;
    this.flags = b.flags; this.me.maxHp = b.maxHull; this.me.hp = first ? b.maxHull : Math.min(b.maxHull, Math.max(this.me.hp + Math.max(0, b.maxHull - old), ratio * b.maxHull)); this.me.maxShield = b.maxShield; this.me.armor = b.armor;
    const prev = this.weapons; this.weapons = b.weapons.map((w) => { const p = prev.find((x) => x.slot === w.slot); return { slot: w.slot, def: w.def, pow: w.pow, cd: p?.cd ?? 0.3, count: p?.count ?? 0, spin: 0, beam: 0, kick: 0, tid: 0 }; });
    for (const s of this.bar) { const a = b.abilities.find((x) => x.id === s.id); s.broken = !a; if (a) s.pow = a.pow; }
  }
  rebuild() { for (const k in this.parts) if (this.mech.parts[k]) this.mech.parts[k]!.dura = this.parts[k].broken ? 0 : Math.max(0.001, this.parts[k].hp / this.parts[k].max); this.build = computeBuild(this.mech, this.save, this.op.boons); this.applyBuild(); this.recalcMods(); }
  recalcMods() {
    const m: Mods = { dmg: 0, atkSpd: 0, speed: 0, range: 0, dr: 0, leech: 0, dodge: 0, mobile: 0, area: 0, crit: 0 };
    for (const b of this.buffs) for (const k in b.mods) m[k as keyof Mods] += b.mods[k as keyof Mods]! * b.stacks;
    if (this.form === 'siege') { m.dmg += 0.45 * this.formPow; m.range += 0.5; m.dr += 0.3; m.speed -= 0.75; m.mobile += 0.5; }
    if (this.form === 'beast') { m.atkSpd += 0.45 * this.formPow; m.speed += 0.3; m.leech += 0.06; m.mobile += 1; }
    if (this.form === 'sky') { m.speed += 0.6; m.dodge += 0.25; m.mobile += 1; m.dmg += 0.1 * this.formPow; }
    if (this.flag('stationary') && this.still > 1) { m.dmg += 0.25 * Math.min(2, this.flag('stationary')); m.range += 0.15; }
    if (this.flag('lastStand') && this.me.hp < this.me.maxHp * 0.35) { m.dmg += 0.4; m.dr += 0.3; }
    if (this.flag('hoard')) m.dmg += Math.min(0.6, Math.floor(this.hoardN / 60) * 0.01 * this.flag('hoard'));
    if (this.build.draw > this.build.powerCap) m.atkSpd -= 0.25;
    this.mods = m;
  }
  buff(id: string, name: string, icon: string, t: number, mods: Partial<Mods>, opt: { stack?: number; bad?: boolean; noDur?: boolean } = {}) {
    if (!opt.bad && !opt.noDur) t *= 1 + this.build.stats.dur;
    const b = this.buffs.find((x) => x.id === id);
    if (b) { b.t = b.max = t; b.mods = mods; if (opt.stack) b.stacks = Math.min(opt.stack, b.stacks + 1); } else this.buffs.push({ id, name, icon, t, max: t, stacks: 1, mods, bad: opt.bad });
    this.recalcMods();
  }
  hasBuff(id: string) { return this.buffs.some((b) => b.id === id); }
  dropBuff(id: string) { this.buffs = this.buffs.filter((b) => b.id !== id); this.recalcMods(); }

  near(x: number, z: number, r: number, team: number | null, fn: (u: Unit, d: number) => void) {
    const c0 = Math.floor((x - r - 2) / 6), c1 = Math.floor((x + r + 2) / 6), d0 = Math.floor((z - r - 2) / 6), d1 = Math.floor((z + r + 2) / 6);
    for (let a = c0; a <= c1; a++) for (let b = d0; b <= d1; b++) { const l = this.hash.get(a * 1000 + b); if (l) for (const u of l) if (!u.dead && (team === null || u.team === team)) { const d = Math.hypot(u.x - x, u.z - z) - u.r; if (d <= r) fn(u, d); } }
  }
  nearest(x: number, z: number, r: number, team: number, ok?: (u: Unit) => boolean): Unit | null { let best: Unit | null = null, bd = 1e9; this.near(x, z, r, team, (u, d) => { if (d < bd && (!ok || ok(u))) { bd = d; best = u; } }); return best; }
  enemiesOf(team: number) { return team === 0 ? 1 : 0; }
  count(pred: (u: Unit) => boolean) { let n = 0; for (const u of this.units) if (!u.dead && pred(u)) n++; return n; }
  area(r: number) { return r * (1 + this.build.stats.area + this.mods.area); }

  /* ───────── player damage maths ───────── */
  out(base: number, dt: DmgType, src: Src, melee = false) {
    const s = this.build.stats; let m = 1 + s.dmg + s[dt] + this.mods.dmg; if (src === 'abil') m += s.abil; if (melee) m += s.melee; return base * Math.max(0.1, m);
  }
  hit(u: Unit, amount: number, dt: DmgType, src: Src, o: HitOpts = {}) {
    if (u.dead || u.invuln > 0) return 0;
    const s = this.build.stats; const wep = src === 'weapon'; const proc = o.proc ?? 1; const big = u.elite || u.kind === 'boss' || u.kind === 'portal';
    let crit = o.crit ?? false; if (!crit && (wep || src === 'abil')) crit = Math.random() < 0.05 + s.crit + this.mods.crit;
    if (wep && this.nextCrit) { crit = true; this.nextCrit = false; }
    let d = amount * (o.mult ?? 1);
    if (wep && this.cloakHit > 0) { d *= 1 + this.cloakHit; this.cloakHit = 0; this.dropBuff('cloak'); }
    if (wep && this.mom > 0.15 && this.flag('momentum')) { d *= 1 + 1.2 * this.mom * this.flag('momentum'); this.mom = 0; }
    if (crit) d *= 1.6 + s.critDmg;
    if (this.flag('ambush') && u.hp > u.maxHp * 0.85) d *= 1 + this.flag('ambush');
    if (big) d *= 1 + this.flag('giantSlayer');
    if (u.markT > 0) d *= 1 + u.markA; if (this.flag('conduct') && (u.shock > 0 || u.chill > 0.05)) d *= 1 + this.flag('conduct');
    if (u.focus && src === 'summon') d *= 1.5;
    if (u.def) { if (u.def.weak === dt) d *= 1.35; if (u.def.tough === dt) d *= 0.6; } if (u.boss?.weak === dt) d *= 1.25;
    d *= 1 + u.corrode * 0.03; const arm = Math.max(0, u.armor - u.corrode * 8); d *= 100 / (100 + arm);
    if (u.frontShield && src !== 'dot' && !u.stun && !u.frozen) { const a = Math.atan2(this.me.x - u.x, this.me.z - u.z); if (Math.abs(angDiff(u.face, a)) < 1.1 && src !== 'summon') { d *= 1 - u.frontShield; } }
    if (u.shield > 0) { const a = Math.min(u.shield, d); u.shield -= a; d -= a; if (d <= 0) { this.num(u, a, 'shield'); u.flash = 0.6; return a; } }
    d = Math.max(0.5, d); u.hp -= d; u.flash = 1; u.hurtT = 0; u.asleep = false; this.dealt += d; this.dealtBy[src === 'summon' ? 'Summons' : src === 'dot' ? 'Status' : src === 'env' ? 'Other' : o.slot ?? 'Abilities'] = (this.dealtBy[src === 'summon' ? 'Summons' : src === 'dot' ? 'Status' : src === 'env' ? 'Other' : o.slot ?? 'Abilities'] ?? 0) + d;
    if (!o.quiet) this.fx.push({ k: 'num', x: u.x, z: u.z, y: u.y + u.r * 2 + 0.6, v: d, dt, crit, small: src === 'dot' || src === 'summon' });
    // knockback
    if (o.knock && u.kind === 'enemy') { const dx = o.kx ?? u.x - this.me.x, dz = o.kz ?? u.z - this.me.z, l = Math.hypot(dx, dz) || 1, f = (o.knock * 3.2) / Math.max(0.6, u.r * u.r * 1.4) / (big ? 3 : 1); u.kx += (dx / l) * f; u.kz += (dz / l) * f; }
    const leech = s.leech + this.mods.leech; if (leech > 0 && (wep || src === 'abil')) this.heal(d * leech, true); if (src === 'summon' && this.flag('droneLeech')) this.heal(d * this.flag('droneLeech'), true);
    if ((wep || src === 'abil') && proc > 0) {
      if (this.flag('burnHit') && Math.random() < this.flag('burnHit') * proc) this.status(u, 'burn', amount * 0.22 + 1.5); if (this.flag('chillHit')) this.status(u, 'chill', this.flag('chillHit') * proc); if (this.flag('corrodeHit') && Math.random() < this.flag('corrodeHit') * proc) this.status(u, 'corrode', 1);
      if (this.flag('shockHit') && Math.random() < this.flag('shockHit') * proc) this.chain(u, 3, amount * 0.5, 'arc', 'abil', 0); if (crit && this.flag('critChain')) this.chain(u, this.flag('critChain'), amount * 0.5, dt, 'abil', 0);
    }
    if (this.flag('execute') && u.kind === 'enemy' && u.hp < u.maxHp * this.flag('execute') && u.hp > 0) { u.hp = 0; this.fx.push({ k: 'text', x: u.x, z: u.z, text: 'FINISHED', color: '#ff4d6d' }); }
    if (o.raise) u.aux = Math.max(u.aux, o.raise); if (u.hp <= 0) this.kill(u, src);
    return d;
  }
  num(u: Unit, v: number, dt: any) { this.fx.push({ k: 'num', x: u.x, z: u.z, y: u.y + u.r * 2 + 0.6, v, dt, small: true }); }
  status(u: Unit, k: string, amt: number) {
    if (u.dead || u.kind === 'struct' || u.kind === 'portal' || u.kind === 'crystal') return; const res = u.kind === 'boss' ? 0.3 : u.elite ? 0.6 : 1;
    if (k === 'burn') { u.burnT = 4; u.burnD = Math.min(Math.max(u.burnD, amt) + amt * 0.25, amt * 5); }
    if (k === 'chill') { u.chill = Math.min(1, u.chill + amt * res); if (u.chill >= 1 && u.frozen <= 0) { this.freeze(u, 1.4); } }
    if (k === 'shock') { u.shock = 3; u.stun = Math.max(u.stun, amt * res); } if (k === 'stun') { u.stun = Math.max(u.stun, amt * res); u.wind = 0; } if (k === 'corrode') { u.corrode = Math.min(u.kind === 'boss' ? 4 : 8, u.corrode + amt); u.corrodeT = 6; }
  }
  freeze(u: Unit, t: number) { if (u.kind === 'struct' || u.kind === 'portal' || u.kind === 'crystal') return; const res = u.kind === 'boss' ? 0.15 : u.elite ? 0.5 : 1; u.frozen = Math.max(u.frozen, t * res); u.chill = 0.6; u.wind = 0; }
  chain(from: Unit, n: number, dmg: number, dt: DmgType, src: Src, proc = 0.4, startX?: number, startZ?: number, first = false, slot?: string) {
    const seen = new Set<number>(first ? [] : [from.id]); let cur = from; const pts = first ? [startX!, startZ!] : [from.x, from.z];
    if (first) { pts.push(from.x, from.z); seen.add(from.id); this.hit(from, dmg, dt, src, { proc, slot }); this.status(from, 'shock', 0.1); }
    for (let i = 0; i < n; i++) { const nx = this.nearest(cur.x, cur.z, 6.5, 1, (u) => !seen.has(u.id) && u.kind !== 'crystal'); if (!nx) break; seen.add(nx.id); pts.push(nx.x, nx.z); this.hit(nx, dmg * Math.pow(0.88, i + 1), dt, src, { proc: 0, slot }); if (dt === 'arc') this.status(nx, 'shock', 0.05); cur = nx; }
    if (pts.length > 2) this.fx.push({ k: 'arc', pts, dt });
  }
  blast(x: number, z: number, r: number, dmg: number, dt: DmgType, src: Src, o: HitOpts & { status?: string; amt?: number; big?: boolean } = {}) {
    this.fx.push({ k: 'boom', x, z, r, dt, big: o.big }); const hits: Unit[] = [];
    this.near(x, z, r, 1, (u) => { hits.push(u); }); this.near(x, z, r, 2, (u) => { hits.push(u); });
    for (const u of hits) { if (o.status) this.status(u, o.status, o.amt ?? 1); this.hit(u, dmg, dt, src, { ...o, kx: u.x - x, kz: u.z - z, proc: o.proc ?? 0.5 }); } return hits;
  }

  /* ───────── damage to our side ───────── */
  hurt(u: Unit, amount: number, dt: DmgType, from?: Unit | null, o: { x?: number; z?: number; melee?: boolean; dot?: boolean } = {}) {
    if (u.dead || this.over) return; if (u !== this.me) return this.hurtAlly(u, amount, dt, from);
    const s = this.build.stats, m = this.mods; if (this.me.invuln > 0 || this.hasBuff('phase')) return; if (this.hasBuff('cloak') && !o.dot) amount *= 0.6;
    if (!o.dot && Math.random() < Math.min(0.6, s.dodge + m.dodge)) { this.fx.push({ k: 'text', x: u.x, z: u.z, text: 'DODGE', color: '#c7bda8' }); return; }
    let d = amount; const fx = from?.x ?? o.x, fz = from?.z ?? o.z; const back = fx !== undefined && Math.abs(angDiff(u.aim, Math.atan2(fx - u.x, fz! - u.z)));
    if (back !== false && back < 1.2) { if (this.flag('frontGuard')) d *= 1 - Math.min(0.6, this.flag('frontGuard')); if (this.hasBuff('shieldwall')) d *= 0.3; }
    d *= 1 - Math.min(0.8, s.resist + m.dr); { const k = armorScale(this.level); d *= k / (k + Math.max(0, u.armor * (dt === 'void' ? 0.5 : 1))); }
    if (from && !from.dead && o.melee && s.thorns) this.hit(from, amount * s.thorns, 'kin', 'env', { proc: 0 });
    if (from?.affixes.includes('vampiric') || this.mut.has('leeching')) if (from && !from.dead) from.hp = Math.min(from.maxHp, from.hp + d * (from.affixes.includes('vampiric') ? 2 : 0.5) * 2);
    if (from?.affixes.includes('frigid')) this.buff('chilled', 'Chilled', 'frozen-block', 2, { speed: -0.35, atkSpd: -0.15 }, { bad: true });
    this.shieldT = 0; if (this.flag('retaliate') && this.t > this.retalT) { this.retalT = this.t + 0.7; const n = this.nearest(u.x, u.z, 8, 1); if (n) this.chain(n, 3, this.out(14 * this.flag('retaliate') * this.pwr(), 'arc', 'abil'), 'arc', 'abil', 0, u.x, u.z, true); }
    if (this.channel > 0 && !o.dot && d > u.maxHp * 0.03) { this.channel = Math.max(0, this.channel - 0.35); }
    if (u.shield > 0) { const a = Math.min(u.shield, d); u.shield -= a; d -= a; u.flash = Math.max(u.flash, 0.4); if (u.shield <= 0) { this.sfx('shieldbreak', u.x, u.z); if (this.flag('shieldBurst')) this.blast(u.x, u.z, this.area(6), this.out(70 * this.flag('shieldBurst') * this.pwr(), 'arc', 'abil'), 'arc', 'abil', { knock: 2 }); } if (d <= 0) return; }
    u.flash = 1; this.taken += d; if (!o.dot || Math.random() < 0.2) this.fx.push({ k: 'num', x: u.x, z: u.z, y: 4.4, v: d, dt: 'player' }); if (d > u.maxHp * 0.06) this.fx.push({ k: 'shake', v: clamp(d / u.maxHp, 0, 0.35) });
    // Pick a hit location: the core, or one of the parts bolted to it.
    let hull = d; const live = Object.keys(this.parts).filter((k) => !this.parts[k].broken);
    if (live.length && !o.dot) {
      let tot = CORE_WEIGHT; const w = live.map((k) => { const sl = PARTS[this.mech.parts[k]!.def].slot; let x = PART_WEIGHT[sl] ?? 0; if (sl === 'back' && back !== false && back > 1.9) x *= 3; if (sl === 'arm' && this.mech.parts[k]!.def === 'scrapshield' && back !== false && back < 1.2) x *= 3; tot += x; return x; });
      let r = Math.random() * tot; for (let i = 0; i < live.length; i++) { r -= w[i]; if (r <= 0) { hull = d * 0.45; this.hurtPart(live[i], d * 0.75); break; } }
    }
    this.loseHull(hull);
  }
  hurtPart(k: string, d: number) {
    const p = this.parts[k]; if (!p || p.broken) return; p.hp -= d; p.flash = 1; if (p.hp > 0) return;
    p.hp = 0; p.broken = true; this.partsBroken++; this.fx.push({ k: 'break', slot: k }); this.sfx('partbreak', this.me.x, this.me.z); this.say(`${PARTS[this.mech.parts[k]!.def].name} destroyed`, undefined, 'warn'); this.fx.push({ k: 'shake', v: 0.4 }); this.rebuild();
    if (this.spareLeft > 0) { this.spareLeft--; this.after(8, () => { if (this.over) return; p.broken = false; p.hp = p.max * 0.4; this.rebuild(); this.partsBroken--; this.say('Spare parts fitted', PARTS[this.mech.parts[k]!.def].name, 'good'); this.sfx('repair'); }); }
  }
  loseHull(d: number) {
    const u = this.me; u.hp -= d;
    if (u.hp < u.maxHp * 0.25 && this.flag('autoSeal') && !this.sealed) { this.sealed = true; u.hp = Math.max(u.hp, u.maxHp * 0.12); u.invuln = 4; this.buff('seal', 'Seal of Light', 'winged-shield', 4, {}, { noDur: true }); this.say('Emergency seal', undefined, 'good'); this.sfx('holy'); }
    if (u.hp <= 0) {
      if (this.phoenixLeft > 0) { this.phoenixLeft--; if (this.op.boons.b_phoenix) this.op.phoenixUsed = true; u.hp = u.maxHp * 0.35; u.invuln = 2.5; this.blast(u.x, u.z, 9, this.out(160 * this.pwr(), 'therm', 'abil'), 'therm', 'abil', { status: 'burn', amt: 12 * this.pwr(), big: true, knock: 4 }); this.say('Second wind', 'Reactor restarted', 'good'); return; }
      u.hp = 0; u.dead = true; this.finish('dead'); this.fx.push({ k: 'die', x: u.x, z: u.z, y: 1, type: 'mech', r: 2, scale: 1 }, { k: 'shake', v: 1 }); this.sfx('mechdown');
    }
  }
  hurtAlly(u: Unit, amount: number, dt: DmgType, from?: Unit | null) {
    let d = amount * (100 / (100 + u.armor)); if (u.invuln > 0) return; if (u.shield > 0) { const a = Math.min(u.shield, d); u.shield -= a; d -= a; } u.hp -= d; u.flash = 1; u.hurtT = 0; if (this.mut.has('leeching') && from) from.hp = Math.min(from.maxHp, from.hp + d * 0.5);
    if (u.hp <= 0) { u.dead = true; this.fx.push({ k: 'die', x: u.x, z: u.z, y: u.y, type: u.type, r: u.r, scale: u.scale }); if (u.kind === 'summon' && u.owner === 'me' && this.flag('droneExplode')) this.blast(u.x, u.z, 3, this.out(26 * this.flag('droneExplode') * this.pwr() * (1 + this.build.stats.summon), 'therm', 'abil'), 'therm', 'summon'); this.mission.onDeath?.(u); }
  }
  heal(n: number, quiet = false) {
    const u = this.me; if (u.dead || n <= 0) return; n *= 1 + this.build.stats.healing; const a = Math.min(n, u.maxHp - u.hp); u.hp += a; if (!quiet && a > 2) this.fx.push({ k: 'num', x: u.x, z: u.z, y: 4.4, v: a, dt: 'heal' });
    if (this.flag('retribution') && n > 0) { this.retribPool += n * this.flag('retribution'); }
  }
  retribPool = 0;
  repairParts(n: number, worst = false) { const l = Object.values(this.parts).filter((p) => !p.broken && p.hp < p.max); if (!l.length) return; if (worst) { const p = l.sort((a, b) => a.hp / a.max - b.hp / b.max)[0]; p.hp = Math.min(p.max, p.hp + n); } else for (const p of l) p.hp = Math.min(p.max, p.hp + n / l.length); }
  addShield(n: number) { this.me.shield = Math.min(this.me.maxShield + this.me.maxHp * 0.8, this.me.shield + n * (1 + this.build.stats.shieldPct)); }
  /** Rough gear level used for flag-driven effects that have no part of their own. */
  pwr() { const t = CHASSIS[this.mech.chassis].tier; return [0.8, 1, 1.7, 2.7, 4][t] * (1 + 0.12 * (this.mech.mark - 1)); }

  /* ───────── death and drops ───────── */
  kill(u: Unit, src: Src | 'none') {
    if (u.dead) return; u.dead = true; u.hp = 0;
    if (u.kind === 'crystal') { this.fx.push({ k: 'die', x: u.x, z: u.z, y: 1, type: 'crystal', r: 1, scale: 1 }); this.blast(u.x, u.z, 6, 90 * this.hpMul * 0.8, 'void', 'env', { knock: 3, status: 'shock', amt: 1, big: true }); if (Math.hypot(this.me.x - u.x, this.me.z - u.z) < 5) this.hurt(this.me, 14 * this.dmgMul, 'void', null, { x: u.x, z: u.z }); if (Math.random() < 0.7) this.drop(u.x, u.z, 'lum', 2); this.sfx('crystal', u.x, u.z); return; }
    this.fx.push({ k: 'die', x: u.x, z: u.z, y: u.y, type: u.type, r: u.r, faction: u.def?.faction ?? u.boss?.faction, scale: u.scale });
    if (u.kind === 'portal') { this.mission.onDeath?.(u); return; }
    if (u.kind === 'struct') { this.mission.onDeath?.(u); return; }
    const st = this.build.stats; if (u.team !== 1) return;
    this.sfx(u.r > 1.1 ? 'diebig' : 'die', u.x, u.z, 0.7); this.kills[u.type] = (this.kills[u.type] ?? 0) + 1; this.gainXp(u.xp);
    // salvage
    const lean = this.mut.has('lean') ? 2 : 1; const rareUp = 1 + skillMeta(this.save).levelTech; const qty = (0.72 + this.level * 0.035) * this.mult * lean * (u.elite ? 2.6 : 1);
    if (u.def?.carcass && Math.random() < 0.6 || u.elite && u.def) { const loot: Partial<Record<Mat, number>> = {}; for (const m in u.def!.drops) loot[m as Mat] = u.def!.drops[m as Mat]! * qty * 1.7 * (MATS[m as Mat].tier >= 3 ? rareUp : 1); const main = Object.keys(loot)[0] as Mat; this.map.ores.push({ id: 10000 + u.id, x: u.x, z: u.z, mat: main, amount: 1, max: 1, kind: 'carcass', r: Math.max(1, u.r), life: 45, loot, prog: 0, v: 0 }); }
    else if (u.def) for (const m in u.def.drops) { const e = u.def.drops[m as Mat]! * qty * 0.62 * (MATS[m as Mat].tier >= 3 ? rareUp : 1); const n = Math.floor(e) + (Math.random() < e % 1 ? 1 : 0); if (n) this.drop(u.x, u.z, m as Mat, n); }
    if (u.elite) { this.elites++; this.say('Champion down', u.name, 'good'); this.sfx('elite'); this.rollLoot(u.x, u.z, 0.34, 0.12); this.scrip += Math.round(9 * this.mult); if (this.level >= 5) this.drop(u.x, u.z, 'sin', 1 + Math.round(this.level * 0.12)); }
    if (this.mut.has('volatile')) { const lvl = this.dmgMul; this.telegraph({ shape: 'circle', x: u.x, z: u.z, r: 2.4, dur: 1.1, dt: 'therm', team: 1, fn: () => this.enemyBlast(u.x, u.z, 2.4, 13 * lvl, 'therm') }); }
    if (u.affixes.includes('volatile')) this.telegraph({ shape: 'circle', x: u.x, z: u.z, r: 5, dur: 1.3, dt: 'therm', team: 1, fn: () => this.enemyBlast(u.x, u.z, 5, 34 * this.dmgMul, 'therm') });
    if (u.affixes.includes('splitting')) for (let i = 0; i < 5; i++) this.spawnEnemy(this.region.factions.husk ? 'husk' : this.region.factions.choir && this.level >= 6 ? 'wisp' : 'skitter', u.x + Math.random() * 2 - 1, u.z + Math.random() * 2 - 1);
    this.mission.onDeath?.(u);
    if (u.kind === 'boss') { this.bossDown(u); return; }
    if (src === 'none') return;
    this.corpses.push({ x: u.x, z: u.z, hp: u.maxHp, dmg: u.dmg, t: 20, type: u.type, scale: u.scale }); if (this.corpses.length > 40) this.corpses.shift();
    // on-kill effects
    if (this.flag('corpseBoom')) this.blast(u.x, u.z, this.area(2.6 + u.r), u.maxHp * this.flag('corpseBoom'), 'bio', 'dot', { proc: 0 });
    const rc = this.flag('raise') * (0.7 + (u.elite ? 1 : 0)) + u.aux + (u.infest > 0 ? 1 : 0); if (rc && Math.random() < rc) this.raise(this.corpses.pop()!);
    if (u.burnT > 0 && this.flag('wildfire')) { this.near(u.x, u.z, this.area(4), 1, (v) => this.status(v, 'burn', u.burnD * 0.9)); this.fx.push({ k: 'ring', x: u.x, z: u.z, r: 4, dt: 'therm' }); }
    if (u.corrode > 0 && this.flag('plague')) this.near(u.x, u.z, this.area(4.5), 1, (v) => this.status(v, 'corrode', Math.ceil(u.corrode / 2)));
    if (u.chill > 0.05 && this.flag('shatter')) this.blast(u.x, u.z, this.area(3.4), u.maxHp * 0.14 + this.out(10 * this.pwr(), 'cryo', 'abil'), 'cryo', 'dot', { status: 'chill', amt: 0.3, proc: 0 });
    if (this.flag('killRefund')) for (const s of this.bar) s.cd = Math.max(0, s.cd - this.flag('killRefund')); if (this.flag('frenzy')) this.buff('frenzy', 'Frenzy', 'enrage', 5, { atkSpd: 0.04 * this.flag('frenzy'), dmg: 0.04 * this.flag('frenzy') }, { stack: 10 });
    if (this.flag('dashReset') && Math.random() < this.flag('dashReset')) for (const s of this.bar) if (ABILITIES[s.id].kind === 'mobility') s.cd = 0; if (this.flag('freeDrone') && src === 'summon' && Math.random() < this.flag('freeDrone')) this.summon('drone', u.x, u.z, 1);
    const ramp = this.buffs.find((b) => b.id === 'rampage'); if (ramp) ramp.t = Math.min(ramp.max, ramp.t + 0.5); if (this.flag('regenHull') && u.elite) this.heal(this.me.maxHp * 0.04);
  }
  bossDown(u: Unit) {
    const q = 1 + (this.op.threat - 1) * 0.22; for (const m in u.boss!.drops) { let n = Math.round(u.boss!.drops[m as Mat]! * q); while (n > 0) { const k = Math.min(n, Math.ceil(n / 6)); this.drop(u.x + (Math.random() - 0.5) * 7, u.z + (Math.random() - 0.5) * 7, m as Mat, k); n -= k; } }
    this.drop(u.x, u.z, 'apx', 1 + Math.floor((this.op.threat - 1) / 4) + (this.level >= 18 ? 1 : 0)); this.rollLoot(u.x, u.z, 1, 0, 0.8); this.rollLoot(u.x, u.z, 0.6, 0, 0.5); this.scrip += Math.round(70 * this.mult); this.fx.push({ k: 'shake', v: 1 }); this.sfx('bossdie');
    for (const e of this.units) if (e.team === 1 && e.kind === 'enemy' && !e.dead) this.after(Math.random() * 0.8, () => this.kill(e, 'none'));
  }
  rollLoot(x: number, z: number, pPart: number, pBp: number, bonus = 0) {
    const luck = this.build.stats.luck; const tt = Math.min(4, topTier(this.save)); const r = this.rng;
    if (Math.random() < pPart * (1 + luck * 0.5)) {
      const tier = clamp(Math.round(1 + this.level / 8 + (Math.random() - 0.65) * 1.6), 1, tt); const t4 = tier === 4 && Math.random() < 0.3; const pool = Object.values(PARTS).filter((p) => (t4 ? p.tier === 4 : p.tier === Math.min(3, tier) && p.bp !== 'boss' && p.bp !== 'mastery'));
      const p = makePart(pool[Math.floor(Math.random() * pool.length)].id, rollLootQuality(new RNG(Math.random() * 2 ** 31), luck, bonus), 1 + Math.floor(Math.random() * Math.min(5, 1 + this.op.threat * 0.5)), undefined, 0.35 + Math.random() * 0.65);
      this.loot.push(p); this.fx.push({ k: 'text', x, z, text: PARTS[p.def].name, color: ['#9a9284', '#e9e0c9', '#6db7ff', '#c18bff', '#ffb347'][p.q] }); this.sfx('loot');
    }
    if (Math.random() < pBp * (1 + skillMeta(this.save).bpLuck + luck * 0.3)) { const pool = blueprintPool(this.save, tt).filter((b) => !this.bps.includes(b)); if (pool.length) { const b = r.pick(pool); this.bps.push(b); this.fx.push({ k: 'text', x, z: z - 1, text: 'BLUEPRINT', color: '#6db7ff' }); this.sfx('loot'); } }
  }
  drop(x: number, z: number, mat: Mat, n: number) {
    // Flyers die over rock; keep their salvage reachable.
    for (const o of this.map.obstacles) { const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz) || 0.01; if (d < o.r + 1.8) { x = o.x + (dx / d) * (o.r + 1.8); z = o.z + (dz / d) * (o.r + 1.8); } } x = clamp(x, -HALF + 4, HALF - 4); z = clamp(z, -HALF + 4, HALF - 4);
    for (const p of this.pickups) if (p.mat === mat && !p.pull && Math.hypot(p.x - x, p.z - z) < 1.6) { p.n += n; return; }
    this.pickups.push({ x: x + (Math.random() - 0.5) * 1.4, z: z + (Math.random() - 0.5) * 1.4, y: 1, vy: 5, mat, n, t: 0, pull: false, vx: (Math.random() - 0.5) * 3, vz: (Math.random() - 0.5) * 3 });
  }
  gainXp(n: number) { this.xp += n * (0.32 + this.level * 0.012); this.op.xp += n; while (this.op.xp >= opXpNeed(this.op.level)) { this.op.xp -= opXpNeed(this.op.level); this.op.level++; this.op.pending++; this.heal(this.me.maxHp * 0.06); this.sfx('levelup'); this.fx.push({ k: 'ring', x: this.me.x, z: this.me.z, r: 6, dt: 'gold' }); } }

  /* ───────── spawning ───────── */
  spawnEnemy(id: string, x: number, z: number, o: { elite?: boolean; affixes?: number; asleep?: boolean } = {}) {
    const d = ENEMIES[id]; const u = new Unit('enemy', x, z); const small = d.cost < 3 ? 1 : 0.94; u.def = d; u.type = id; u.level = this.level; u.r = d.r; u.maxHp = u.hp = d.hp * this.hpMul * small; u.dmg = d.dmg * this.dmgMul; u.armor = (d.armor ?? 0) * (1 + this.level * 0.02); u.speed = d.speed * (0.92 + Math.random() * 0.16) * (this.mut.has('frenzy') ? 1.2 : 1); u.flying = !!d.flying; u.y = d.flying ? 2.2 : 0; u.frontShield = d.frontShield ?? 0; u.dt = d.dt; u.xp = d.xp; u.cost = d.cost; u.cd = 0.4 + Math.random() * d.atkCd; u.phase = Math.random() * TAU; u.name = d.name;
    if (o.elite) { u.elite = true; const n = o.affixes ?? 1 + (this.level > 6 ? 1 : 0) + (this.level > 18 ? 1 : 0); u.affixes = this.rng.sample(ELITE_AFFIXES, n).map((a) => a.id); u.maxHp *= 4 + (d.cost < 3 ? 5 : 0); u.dmg *= 1.45; u.scale = d.cost < 3 ? 1.8 : 1.4; u.xp = d.xp * 4 + 8;
      if (u.affixes.includes('swift')) u.speed *= 1.4; if (u.affixes.includes('plated')) u.armor += 60; if (u.affixes.includes('colossal')) { u.maxHp *= 1.7; u.scale *= 1.3; u.speed *= 0.75; u.dmg *= 1.2; } if (u.affixes.includes('shielded')) u.maxShield = u.shield = u.maxHp * 0.3; u.r *= u.scale; u.hp = u.maxHp; u.name = u.affixes.map((a) => AFFIX[a].name).join(' ') + ' ' + d.name; }
    u.asleep = !!o.asleep; u.born = 0.5; u.face = Math.atan2(this.me.x - x, this.me.z - z); this.units.push(u); return u;
  }
  spawnBoss(def: BossDef, x: number, z: number, hpScale = 1) {
    const u = new Unit('boss', x, z); u.boss = def; u.type = def.id; u.name = def.name; u.r = def.r; u.level = this.level; u.maxHp = u.hp = def.hp * 2.3 * this.hpMul * hpScale; u.dmg = def.dmg * this.dmgMul; u.armor = def.armor; u.speed = def.speed * (this.mut.has('frenzy') ? 1.15 : 1); u.dt = def.dt; u.xp = 60; u.cd = 2.5; u.cost = 100; u.born = 1.5; if (this.op.threat >= 4) u.affixes = this.rng.sample(['swift', 'plated', 'vampiric', 'frigid', 'arcing', 'shielded'], Math.min(3, Math.floor(this.op.threat / 4))).slice(); if (u.affixes.includes('plated')) u.armor += 40; if (u.affixes.includes('swift')) u.speed *= 1.25; if (u.affixes.includes('shielded')) u.maxShield = u.shield = u.maxHp * 0.15; this.units.push(u); return u;
  }
  summonCap() { return Math.round(3 + this.build.stats.summonCap); }
  tierOf(slot: string) { const p = this.mech.parts[slot]; const t = p ? PARTS[p.def].tier : CHASSIS[this.mech.chassis].tier; return Math.max([1, 1, 1.7, 2.8, 4.2][t], [1, 1, 1.4, 2.1, 3][CHASSIS[this.mech.chassis].tier]); }
  summon(type: SummonType, x: number, z: number, pow: number, life?: number, over = false): Unit | null {
    const d = SUMMON[type]; if (!d.free && !over) { const own = this.units.filter((u) => !u.dead && u.kind === 'summon' && u.owner === 'me' && !SUMMON[u.type as SummonType].free); if (own.length >= this.summonCap()) { const old = own.sort((a, b) => (a.type === 'thrall' ? 0 : 1) - (b.type === 'thrall' ? 0 : 1) || a.hp / a.maxHp - b.hp / b.maxHp)[0]; if (old.type === 'thrall' || type !== 'thrall') old.dead = true; else return null; } }
    const s = this.build.stats, k = pow * (1 + s.summon); const u = new Unit('summon', x, z); u.team = 0; u.type = type; u.owner = 'me'; u.r = d.r; u.maxHp = u.hp = d.hp * k * 1.15; u.dmg = d.dmg * k * (1 + s.dmg * 0.6); u.speed = d.speed; u.flying = !!d.fly; u.y = d.fly ? 3 : 0; u.dt = d.dt; u.life = life ?? (d.life ? d.life * (this.flag('thrallForever') ? 1e6 : 1) : Infinity); u.phase = Math.random() * TAU; u.pow = pow; u.born = 0.4; u.armor = this.build.armor * 0.4; this.units.push(u); return u;
  }
  raise(c: { x: number; z: number; hp: number; dmg: number; type: string; scale: number }, over = false, life?: number) {
    const p = 1 + this.flag('thrallPower'); const u = this.summon('thrall', c.x, c.z, 1, life, over); if (!u) return null; const s = 1 + this.build.stats.summon; const base = this.pwr(); u.maxHp = u.hp = Math.max(50 * base, Math.min(c.hp * 0.5, 170 * base * 1.6)) * s * p; u.dmg = Math.max(8 * base, Math.min(c.dmg * 1.2, 24 * base)) * s * p; u.name = c.type; this.raised++; this.fx.push({ k: 'ring', x: c.x, z: c.z, r: 2, dt: 'bio' }); this.sfx('raise', c.x, c.z, 0.6); return u;
  }

  /* ───────── projectiles and areas ───────── */
  shoot(o: Partial<Projectile> & { x: number; z: number; ang?: number; speed?: number; dmg: number; dt: DmgType; team: number }): Projectile {
    const sp = o.speed ?? 20, a = o.ang ?? 0; const p: Projectile = { y: 1.7, px: o.x, pz: o.z, py: o.y ?? 1.7, vx: Math.sin(a) * sp, vz: Math.cos(a) * sp, size: 1, life: 2, pierce: 0, hit: [], splash: 0, homing: null, turn: 5, bounce: 0, style: 'shot', src: o.team === 0 ? 'weapon' : 'enemy', statusAmt: 1, knock: 0, crit: false, raise: 0, proc: 1, seek: false, age: 0, ...o };
    this.projs.push(p); return p;
  }
  lob(x: number, z: number, tx: number, tz: number, T: number, h: number, o: Partial<Projectile> & { dmg: number; dt: DmgType; team: number }) { return this.shoot({ ...o, x, z, lob: { sx: x, sz: z, tx, tz, t: 0, T, h }, life: T + 1 }); }
  telegraph(o: Partial<Tele> & { shape: Tele['shape']; x: number; z: number; dur: number; fn: () => void }) { const t: Tele = { r: 3, ang: 0, len: 10, w: 2, t: 0, team: 1, dt: 'kin', ...o }; this.teles.push(t); return t; }
  zone(o: Partial<Zone> & { x: number; z: number; r: number; dur: number; style: string; fn: (z: Zone) => void }) { const z: Zone = { t: 0, every: 0.5, acc: 0, team: 0, id: this.zid++, dt: 'kin', ...o }; this.zones.push(z); return z; }
  /** Enemy area damage: hits the mech and every ally in range. */
  enemyBlast(x: number, z: number, r: number, dmg: number, dt: DmgType, from?: Unit | null, boom = true) { if (boom) { this.fx.push({ k: 'boom', x, z, r, dt }); this.sfx('boom', x, z, 0.7); } this.near(x, z, r, 0, (u) => this.hurt(u, u.kind === 'struct' ? dmg * 0.6 : dmg, dt, from, { x, z })); }
  enemyLine(x: number, z: number, ang: number, len: number, w: number, dmg: number, dt: DmgType, from?: Unit) { const sx = Math.sin(ang), sz = Math.cos(ang); for (const u of this.units) if (u.team === 0 && !u.dead) { const dx = u.x - x, dz = u.z - z, f = dx * sx + dz * sz, s = Math.abs(dx * sz - dz * sx); if (f > -1 && f < len + u.r && s < w / 2 + u.r * 0.7) this.hurt(u, dmg, dt, from, { x, z }); } }
  enemyCone(x: number, z: number, ang: number, arc: number, len: number, dmg: number, dt: DmgType, from?: Unit) { for (const u of this.units) if (u.team === 0 && !u.dead) { const d = Math.hypot(u.x - x, u.z - z); if (d < len + u.r && Math.abs(angDiff(ang, Math.atan2(u.x - x, u.z - z))) < arc / 2 + u.r / Math.max(1, d)) this.hurt(u, dmg, dt, from, { x, z }); } }
  coneHits(x: number, z: number, ang: number, arc: number, len: number) { const o: Unit[] = []; for (const t of [1, 2]) this.near(x, z, len, t, (u, d) => { if (d < 0.4 || Math.abs(angDiff(ang, Math.atan2(u.x - x, u.z - z))) < arc / 2 + u.r / Math.max(1, d + u.r)) o.push(u); }); return o; }
  lineHits(x: number, z: number, ang: number, len: number, w: number) { const sx = Math.sin(ang), sz = Math.cos(ang), o: Unit[] = []; for (const u of this.units) if (u.team !== 0 && !u.dead) { const dx = u.x - x, dz = u.z - z, f = dx * sx + dz * sz, s = Math.abs(dx * sz - dz * sx); if (f > -0.5 && f < len + u.r && s < w / 2 + u.r) o.push(u); } return o; }

  /* ───────── orders ───────── */
  issue(o: Order, queue = false) { if (queue && this.order.t !== 'none') { this.queue.push(o); return; } this.queue = []; this.setOrder(o); }
  private setOrder(o: Order) { this.order = o; if (this.channel) this.cancelChannel(); if (o.t === 'move' || o.t === 'amove') { this.goalX = 1e9; } if (o.t === 'attack') this.attackTarget = o.u; if (o.t === 'move' || o.t === 'none') this.attackTarget = null; if (this.hasBuff('brace') && (o.t === 'move' || o.t === 'amove')) this.dropBuff('brace'); }
  private next() { const n = this.queue.shift(); this.setOrder(n ?? { t: 'none' }); }
  cancelChannel() { this.channel = 0; this.chanMax = 0; }
  cast(i: number, x: number, z: number) { const s = this.bar[i]; if (!s || this.over || this.me.stun > 0) return 'no'; const a = ABILITIES[s.id]; if (s.broken) return 'broken'; if (s.cd > 0) return 'cooldown'; let c = a.cost * (this.halfCost > 0 ? 0.5 : 1); if (this.energy < c && !this.flag('bloodPrice')) return 'energy'; if (this.castLock > 0) return 'no';
    this.energy = Math.max(0, this.energy - c); s.cdMax = s.cd = a.cd / (1 + this.build.stats.haste); s.flash = 1; if (this.flag('castShield')) this.addShield(c * this.flag('castShield') * this.pwr());
    this.casts++; let m = 1; if (this.flag('thirdCast') && this.casts % 3 === 0) m += this.flag('thirdCast'); if (this.surgeNext > 0 && s.id !== 'surge') { m += this.surgeNext; this.surgeNext = 0; this.dropBuff('surge'); }
    if (a.kind === 'mobility') { this.nextCrit = this.nextCrit || !!this.flag('critReset'); } if (this.hasBuff('brace') && a.kind === 'mobility') this.dropBuff('brace');
    this.fx.push({ k: 'cast', id: s.id }); castAbility(this, s, x, z, m); if (this.flag('echo') && a.kind !== 'form' && a.kind !== 'mobility' && a.id !== 'surge' && a.id !== 'overclock' && Math.random() < this.flag('echo')) this.after(0.35, () => { if (!this.over) { this.fx.push({ k: 'text', x: this.me.x, z: this.me.z, text: 'ECHO', color: '#8fa8ff' }); castAbility(this, s, x, z, m); } });
    if (this.flag('castStorm')) { let n = this.flag('castStorm'); const list: Unit[] = []; this.near(this.me.x, this.me.z, 13, 1, (u) => { if (u.kind !== 'crystal') list.push(u); }); for (const u of this.rng.shuffle(list).slice(0, n)) { this.fx.push({ k: 'beam', x: u.x, z: u.z, x2: u.x, z2: u.z, dt: 'arc', w: 0.5, y: 14 }); this.hit(u, this.out(16 * this.pwr(), 'arc', 'abil'), 'arc', 'abil', { proc: 0 }); } }
    return 'ok'; }

  /* ───────── main step ───────── */
  step() {
    const dt = DT; if (this.paused) return; this.t += dt;
    for (const u of this.units) { u.px = u.x; u.pz = u.z; u.py = u.y; u.pface = u.face; } for (const p of this.projs) { p.px = p.x; p.pz = p.z; p.py = p.y; }
    this.hash.clear(); for (const u of this.units) if (!u.dead) { const k = Math.floor(u.x / 6) * 1000 + Math.floor(u.z / 6); const l = this.hash.get(k); if (l) l.push(u); else this.hash.set(k, [u]); }
    if (this.tasks.length) { const run: (() => void)[] = []; this.tasks = this.tasks.filter((k) => { k.t -= dt; if (k.t <= 0) { run.push(k.fn); return false; } return true; }); for (const f of run) f(); }
    if (!this.me.dead) this.stepMech(dt);
    this.fieldT -= dt; if (this.fieldT <= 0) { this.fieldT = 0.3; this.playerField.compute(this.map, this.me.x, this.me.z); }
    if (this.timestop > 0) this.timestop -= dt;
    for (const u of this.units) if (!u.dead && u !== this.me) this.stepUnit(u, dt);
    this.stepProjectiles(dt); this.stepTeles(dt); this.stepZones(dt); this.stepPickups(dt); this.stepHazards(dt);
    for (const c of this.corpses) c.t -= dt; this.corpses = this.corpses.filter((c) => c.t > 0);
    if (!this.over) this.mission.update(dt); else this.endT += dt;
    if (this.units.some((u) => u.dead)) this.units = this.units.filter((u) => !u.dead || u === this.me);
  }
  finish(r: 'won' | 'lost' | 'left' | 'dead') { if (this.over) return; this.over = r; this.endT = 0; if (r !== 'dead') { this.me.invuln = 1e9; for (const p of this.pickups) p.pull = true; } if (r === 'won') { this.say('Area secure', undefined, 'good'); this.sfx('victory'); for (const u of this.units) if (u.team === 1 && u.kind === 'enemy') this.after(Math.random(), () => this.kill(u, 'none')); } if (r === 'lost') { this.say('Objective lost', 'Falling back', 'warn'); this.sfx('defeat'); } }

  private stepMech(dt: number) {
    const u = this.me, b = this.build, s = b.stats, m = this.mods; u.flash = Math.max(0, u.flash - dt * 6); u.invuln = Math.max(0, u.invuln - dt); for (const k in this.parts) this.parts[k].flash = Math.max(0, this.parts[k].flash - dt * 4);
    let ch = false; for (const x of this.buffs) { x.t -= dt; if (x.t <= 0) ch = true; } if (ch) { const gone = this.buffs.filter((x) => x.t <= 0); this.buffs = this.buffs.filter((x) => x.t > 0); for (const g of gone) if (g.id === 'form') { this.form = ''; this.sfx('morph'); } } this.recalcMods();
    for (const x of this.bar) { x.cd = Math.max(0, x.cd - dt); x.flash = Math.max(0, x.flash - dt * 3); } this.castLock = Math.max(0, this.castLock - dt); this.halfCost = Math.max(0, this.halfCost - dt); this.mineBuff = Math.max(0, this.mineBuff - dt);
    this.energy = Math.min(b.maxEnergy, this.energy + b.regen * dt * (this.mut.has('brownout') ? 0.65 : 1)); this.shieldT += dt; if (this.shieldT > 4 && u.shield < u.maxShield) u.shield = Math.min(u.maxShield, u.shield + u.maxShield * (0.16 + s.shieldRegen) * dt); if (u.shield > u.maxShield) u.shield = Math.max(u.maxShield, u.shield - (u.shield - u.maxShield) * 0.12 * dt - 1.5 * dt);
    if (this.flag('regenHull')) this.heal(u.maxHp * this.flag('regenHull') * dt, true); if (s.repair) for (const k in this.parts) { const p = this.parts[k]; if (!p.broken && p.hp < p.max) p.hp = Math.min(p.max, p.hp + s.repair * dt * (1 + s.healing)); } if (this.mut.has('corrosive')) for (const k in this.parts) { const p = this.parts[k]; if (!p.broken && p.hp > p.max * 0.12) p.hp -= p.max * 0.0018 * dt; }
    if (this.retribPool > 6 * this.pwr() && !this.over) { const d = this.retribPool; this.retribPool = 0; this.fx.push({ k: 'ring', x: u.x, z: u.z, r: 5.5, dt: 'gold' }); this.near(u.x, u.z, 5.5, 1, (e) => { this.hit(e, d * 1.5, 'therm', 'dot', { proc: 0 }); }); }
    this.passives(dt);
    if (this.dash) { this.stepDash(dt); this.stepWeapons(dt, true, null); return; }
    if (u.stun > 0) { u.stun -= dt; u.moving = 0; return; }
    // Movement intent
    let mx = 0, mz = 0, moving = false; const o = this.order; let tgt: Unit | null = null; const speed = b.speed * (1 + Math.max(-0.85, m.speed)) * (this.hasBuff('ice') ? 1 : 1);
    const goto = (x: number, z: number) => { const d = Math.hypot(x - u.x, z - u.z); if (d < 0.25) return true; const v = { x: 0, z: 0 }; if (this.flies() || lineClear(this.map, u.x, u.z, x, z)) { mx = (x - u.x) / d; mz = (z - u.z) / d; } else { if (Math.hypot(x - this.goalX, z - this.goalZ) > 1.2) { this.goalX = x; this.goalZ = z; this.moveField.compute(this.map, x, z); } if (this.moveField.dir(this.map, u.x, u.z, v)) { mx = v.x; mz = v.z; } else if (this.map.blocked[cell(u.x, u.z)] && this.moveField.escape(this.map, u.x, u.z, v)) { mx = v.x; mz = v.z; } else return true; } moving = true; return false; };
    if (this.wasdMode) { const l = Math.hypot(this.wasd.x, this.wasd.z); if (l > 0.1) { mx = this.wasd.x / l; mz = this.wasd.z / l; moving = true; if (o.t !== 'none') this.setOrder({ t: 'none' }); if (this.channel) this.cancelChannel(); if (this.hasBuff('brace')) this.dropBuff('brace'); } }
    const rng = this.engageRange();
    if (!moving) switch (o.t) {
      case 'move': if (goto(o.x, o.z)) this.next(); break;
      case 'attack': if (o.u.dead || o.u.vis <= 0) { this.next(); break; } tgt = o.u; { const d = Math.hypot(tgt.x - u.x, tgt.z - u.z) - tgt.r; if (d > rng) goto(tgt.x, tgt.z); } break;
      case 'amove': { const e = this.pickTarget(Math.max(rng + 3, 10)); if (e) { tgt = e; const d = Math.hypot(e.x - u.x, e.z - u.z) - e.r; if (d > rng) goto(e.x, e.z); } else if (goto(o.x, o.z)) this.next(); break; }
      case 'mine': { const n = o.o; if (n.amount <= 0 || !this.map.ores.includes(n)) { this.next(); break; } const d = Math.hypot(n.x - u.x, n.z - u.z); if (d > n.r + u.r + 0.9) goto(n.x, n.z); else this.mine(n, dt); break; }
      case 'none': { if (this.hasMelee() && !this.wasdMode) { const e = this.nearest(u.x, u.z, 5.5, 1, (x) => !x.asleep && x.vis > 0); if (e) { const d = Math.hypot(e.x - u.x, e.z - u.z) - e.r; tgt = e; if (d > rng) goto(e.x, e.z); } } break; }
    }
    if (o.t !== 'mine' && this.wasdMode && !moving) { const n = this.map.ores.find((q) => q.amount > 0 && Math.hypot(q.x - u.x, q.z - u.z) < q.r + u.r + 1.4); if (n) this.mine(n, dt); }
    if (moving) { u.moving = 1; this.still = 0; if (this.flag('momentum')) this.mom = Math.min(1, this.mom + dt * 0.5); const a = Math.atan2(mx, mz); u.face = turn(u.face, a, dt * 11); const sl = this.onIce() && !this.flag('hover') ? 1.6 : 12; u.vx += (mx * speed - u.vx) * Math.min(1, dt * sl); u.vz += (mz * speed - u.vz) * Math.min(1, dt * sl); }
    else { u.moving = 0; this.still += dt; const sl = this.onIce() && !this.flag('hover') ? 1.2 : 16; u.vx -= u.vx * Math.min(1, dt * sl); u.vz -= u.vz * Math.min(1, dt * sl); }
    u.x += u.vx * dt; u.z += u.vz * dt; if (!this.flies()) this.collide(u); else this.bounds(u); const ty = this.form === 'sky' ? 2.4 : 0; u.y += (ty - u.y) * Math.min(1, dt * 6);
    this.stepWeapons(dt, moving, tgt);
  }
  flies() { return this.form === 'sky' || this.hasBuff('phase'); }
  onIce() { return this.region.hazard === 'ice' && this.map.hazards.some((h) => Math.hypot(h.x - this.me.x, h.z - this.me.z) < h.r); }
  hasMelee() { return this.form === 'beast' || this.weapons.some((w) => w.def.kind === 'melee' || w.def.kind === 'cone'); }
  weaponRange(w: WeaponDef) { const st = this.build.stats; let r = w.kind === 'melee' ? w.range * (1 + st.area * 0.5 + st.range * 0.3) + this.me.r * 0.6 : w.range * (1 + st.range + this.mods.range) * (this.mut.has('fog') ? 0.8 : 1) * this.vision; if (this.form === 'beast' && w.kind !== 'melee') r = Math.min(r, 5); return r; }
  engageRange() { let r = 1e9; for (const w of this.weapons) r = Math.min(r, this.weaponRange(w.def)); return r > 1e8 ? 6 : r * 0.92; }
  maxRange() { let r = 0; for (const w of this.weapons) r = Math.max(r, this.weaponRange(w.def)); return r; }
  pickTarget(r: number) { const u = this.me; let best: Unit | null = null, bs = 1e9; this.near(u.x, u.z, r, 1, (e, d) => { if (e.asleep && d > 6 || e.vis <= 0) return; const sc = d + (e.kind === 'portal' || e.kind === 'struct' ? 6 : 0) - (e === this.attackTarget ? 8 : 0) - (e.def?.ai === 'support' ? 1.5 : 0); if (sc < bs) { bs = sc; best = e; } }); return best as Unit | null; }

  private stepWeapons(dt: number, moving: boolean, focus: Unit | null) {
    const u = this.me, st = this.build.stats, m = this.mods; const mob = moving ? clamp(st.mobile + m.mobile, 0.25, 1) : 1; const spd = Math.max(0.2, (1 + st.atkSpd + m.atkSpd + (this.mineBuff > 0 ? 0.15 * this.flag('mineRage') : 0)));
    if (this.attackTarget?.dead) this.attackTarget = null; const want = focus ?? this.attackTarget; let look: Unit | null = null; const holdFire = this.over !== '' || this.channel > 0 || (this.hasBuff('cloak') && !focus && this.order.t !== 'amove');
    for (const w of this.weapons) {
      w.kick = Math.max(0, w.kick - dt * 5); w.cd -= dt * spd * mob * (1 + w.spin); w.beam = Math.max(0, w.beam - dt); if (holdFire) { w.spin = Math.max(0, w.spin - dt); continue; }
      const R = this.weaponRange(w.def); let t: Unit | null = want && Math.hypot(want.x - u.x, want.z - u.z) - want.r <= R ? want : null;
      if (!t && this.wasdMode && this.fireHeld) { let bs = 0.6; this.near(u.x, u.z, R, 1, (e) => { const a = Math.abs(angDiff(Math.atan2(this.aimX - u.x, this.aimZ - u.z), Math.atan2(e.x - u.x, e.z - u.z))); if (a < bs) { bs = a; t = e; } }); }
      if (!t) t = this.pickTarget(R); if (!t) { w.spin = Math.max(0, w.spin - dt * 0.8); w.tid = 0; continue; } look ??= t; if (w.def.ramp) w.spin = w.tid === t.id || w.def.kind === 'gun' ? Math.min(w.def.ramp, w.spin + dt * 0.45) : 0; w.tid = t.id;
      if (w.cd <= 0 && Math.abs(angDiff(u.aim, Math.atan2(t.x - u.x, t.z - u.z))) < 0.8) { w.cd = Math.max(w.cd + 1 / w.def.rate, -0.05); this.fire(w, t); }
    }
    const want2 = look ?? want; const a = want2 ? Math.atan2(want2.x - u.x, want2.z - u.z) : this.wasdMode ? Math.atan2(this.aimX - u.x, this.aimZ - u.z) : this.order.t === 'mine' ? Math.atan2(this.order.o.x - u.x, this.order.o.z - u.z) : u.face; u.aim = turn(u.aim, a, dt * 13); if (!moving && want2) u.face = turn(u.face, a, dt * 4);
  }
  muzzle(slot: string) { const u = this.me, side = slot.includes('L') ? 1 : -1, f = 1.5 * u.scale, w = 1.2 * u.scale; return { x: u.x + Math.sin(u.aim) * f + Math.cos(u.aim) * side * w, z: u.z + Math.cos(u.aim) * f - Math.sin(u.aim) * side * w }; }
  private fire(w: WeaponState, t: Unit) {
    const d = w.def, u = this.me, ang = Math.atan2(t.x - u.x, t.z - u.z); w.count++; w.kick = 1; const proc = Math.min(1, 1.2 / d.rate); const slot = w.slot; let mult = 1; if (this.flag('fourthShot') && w.count % 4 === 0) mult = 2 + this.flag('fourthShot'); const base = this.out(d.dmg * w.pow, d.dt, 'weapon', d.kind === 'melee') * mult; const big = mult > 1 || d.dmg > 30;
    const splash = (d.splash ?? 0) + (this.flag('splashAll') ? 1.3 : 0) + (this.form === 'siege' ? 1.6 : 0); const onhit = (e: Unit, k = 1) => { if (d.status) this.status(e, d.status, d.status === 'burn' ? base * (d.statusAmt ?? 0.3) * 1.2 : d.statusAmt ?? 1); if (d.leech) this.heal(base * d.leech * k, true); if (d.heal) this.heal(u.maxHp * d.heal, true); };
    if (d.kind === 'melee') { const R = this.weaponRange(d); this.fx.push({ k: 'swing', x: u.x, z: u.z, ang, arc: d.arc!, r: R, dt: d.dt, slot }); this.sfx(d.rate > 2 ? 'saw' : d.dmg > 35 ? 'slam' : 'punch', u.x, u.z, 0.6); for (const e of this.coneHits(u.x, u.z, ang, d.arc! * (1 + this.build.stats.area * 0.6), R)) { this.hit(e, base, d.dt, 'weapon', { proc, knock: d.knock, melee: true, slot }); onhit(e); } if (d.splash) this.blast(t.x, t.z, this.area(d.splash), base * 0.5, d.dt, 'weapon', { proc: 0, slot }); else if (splash) this.blast(t.x, t.z, splash, base * 0.35, d.dt, 'weapon', { proc: 0, slot }); return; }
    if (d.kind === 'cone') { const R = this.weaponRange(d); this.fx.push({ k: 'cone', x: u.x, z: u.z, ang, arc: d.arc!, r: R, dt: d.dt }); if (w.count % 3 === 0) this.sfx(d.dt === 'cryo' ? 'spray' : 'flame', u.x, u.z, 0.5); for (const e of this.coneHits(u.x, u.z, ang, d.arc! * (1 + this.build.stats.area), R)) { this.hit(e, base, d.dt, 'weapon', { proc, slot }); onhit(e); } return; }
    const mz = this.muzzle(slot);
    if (d.kind === 'beam') { const n = 1 + this.flag('multishot') + this.flag('ricochet'); w.beam = 0.16; this.fx.push({ k: 'beam', x: mz.x, z: mz.z, x2: t.x, z2: t.z, dt: d.dt, w: 0.1 + w.spin * 0.12, t: 0.14 }); if (w.count % 4 === 0) this.sfx('laser', u.x, u.z, 0.35); this.hit(t, base * (1 + w.spin), d.dt, 'weapon', { proc, slot }); onhit(t); if (n > 1) this.chain(t, n - 1, base * 0.55 * (1 + w.spin), d.dt, 'weapon', 0, undefined, undefined, false, slot); if (splash > 1) this.blast(t.x, t.z, splash, base * 0.3, d.dt, 'weapon', { proc: 0, quiet: true, slot }); return; }
    if (d.kind === 'chain') { this.sfx('zap', u.x, u.z, 0.5); this.chain(t, d.chain! + this.flag('ricochet') + this.flag('multishot'), base, d.dt, 'weapon', proc, mz.x, mz.z, true, slot); this.near(u.x, u.z, 9, 0, (a) => { if (a.kind === 'summon') a.hp = Math.min(a.maxHp, a.hp + base * 0.25); }); return; }
    this.fx.push({ k: 'muzzle', x: mz.x, z: mz.z, ang, dt: d.dt, slot, big }); this.sfx(d.kind === 'lob' ? 'spit' : d.dmg > 50 ? 'rail' : d.splash ? 'plasma' : d.pellets ? 'shotgun' : d.kind === 'homing' ? 'pew' : d.dmg > 12 ? 'cannon' : 'gun', u.x, u.z, d.rate > 3 ? 0.35 : 0.5);
    const tl = clamp(Math.hypot(t.x - mz.x, t.z - mz.z) / (d.speed ?? 30), 0, 0.6), ax = t.x + t.vx * tl, az = t.z + t.vz * tl; const n = 1 + this.flag('multishot');
    if (d.kind === 'lob') { for (let i = 0; i < n; i++) { const off = i ? 1.8 : 0, oa = Math.random() * TAU; this.lob(mz.x, mz.z, ax + Math.cos(oa) * off, az + Math.sin(oa) * off, 0.35 + Math.hypot(ax - mz.x, az - mz.z) / 26, 3, { team: 0, dmg: base * (i ? 0.55 : 1), dt: d.dt, splash: this.area(d.splash! + (this.form === 'siege' ? 1.2 : 0)), status: d.status, statusAmt: d.statusAmt, proc, slot, style: 'glob', src: 'weapon' }); } return; }
    const pel = d.pellets ?? 1; const a0 = Math.atan2(ax - mz.x, az - mz.z);
    for (let k = 0; k < n; k++) for (let i = 0; i < pel; i++) { const sp = pel > 1 ? (i / (pel - 1) - 0.5) * d.spread! * 2 + (Math.random() - 0.5) * 0.05 : (Math.random() - 0.5) * (d.spread ?? 0); const fan = k ? (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.16 : 0; const sv = d.speed! * (pel > 1 ? 0.9 + Math.random() * 0.2 : 1);
      this.shoot({ x: mz.x, z: mz.z, ang: a0 + sp + fan, speed: sv, dmg: base * (k ? 0.55 : 1), dt: d.dt, team: 0, src: 'weapon', slot, life: (this.weaponRange(d) * 1.25 + 1.5) / sv + (d.kind === 'homing' ? 0.6 : 0), pierce: (d.pierce ?? 0) + this.flag('pierce'), bounce: this.flag('ricochet'), splash: splash ? this.area(splash) : 0, homing: d.kind === 'homing' ? t : null, turn: 7, size: (d.size ?? 1) * (big ? 1.3 : 1), knock: d.knock ?? 0, status: d.status, statusAmt: d.statusAmt ?? 1, raise: d.raise ?? 0, proc: proc / Math.sqrt(pel), style: d.kind === 'homing' ? 'orb' : d.splash ? 'plasma' : d.pierce! >= 5 ? 'rail' : 'shot' }); }
  }

  private passives(dt: number) {
    const u = this.me; if (this.over) return; const P = this.pwr();
    const n = this.flag('orbitals') + (this.halo > 0 ? 6 : 0); if (n > 0) { this.orbitA += dt * 3.4; this.halo = Math.max(0, this.halo - dt); const R = this.area(3.2); this.bladeAcc += dt; if (this.bladeAcc > 0.22) { this.bladeAcc = 0; const d = this.halo > 0 ? Math.max(this.haloDmg, this.out(9 * P, 'kin', 'abil', true)) : this.out(9 * P, 'kin', 'abil', true); this.near(u.x, u.z, R + 0.8, 1, (e, dd) => { if (dd + e.r < R - 1.6 && e.r < 1.2) return; const a = Math.atan2(e.x - u.x, e.z - u.z); for (let i = 0; i < n; i++) if (Math.abs(angDiff(a, this.orbitA + (i / n) * TAU)) < 0.42 + e.r * 0.15) { this.hit(e, d * (this.halo > 0 ? 0.5 : 1), 'kin', 'abil', { proc: 0.1 }); break; } }); } }
    if (this.flag('teslaAura')) { this.teslaT -= dt; if (this.teslaT <= 0) { this.teslaT = 1.1; const t = this.nearest(u.x, u.z, 7, 1); if (t) this.chain(t, 1 + Math.round(this.flag('teslaAura')), this.out(12 * P, 'arc', 'abil'), 'arc', 'abil', 0, u.x, u.z, true); } }
    if (this.flag('autoNova')) { this.novaT -= dt; if (this.novaT <= 0) { this.novaT = 8 / Math.max(1, this.flag('autoNova')); const R = this.area(6); this.fx.push({ k: 'ring', x: u.x, z: u.z, r: R, dt: 'cryo' }); this.near(u.x, u.z, R, 1, (e) => { this.status(e, 'chill', 0.6); this.hit(e, this.out(26 * P, 'cryo', 'abil'), 'cryo', 'abil', { proc: 0 }); }); this.sfx('frost', u.x, u.z, 0.5); } }
    if (this.flag('meteor')) { this.meteorT -= dt; if (this.meteorT <= 0) { this.meteorT = 9 / this.flag('meteor'); const l = this.units.filter((e) => e.team === 1 && !e.dead && Math.hypot(e.x - u.x, e.z - u.z) < 22); const t = l[Math.floor(Math.random() * l.length)]; if (t) this.meteor(t.x, t.z, this.out(100 * P, 'therm', 'abil'), 4); } }
    if (this.flag('trail') && u.moving) { this.trailT -= dt; if (this.trailT <= 0) { this.trailT = 0.35; const d = this.out(8 * P * this.flag('trail'), 'therm', 'abil'); this.zone({ x: u.x, z: u.z, r: 1.5, dur: 2.6, every: 0.5, style: 'fire', dt: 'therm', fn: (z) => this.near(z.x, z.z, z.r, 1, (e) => { this.hit(e, d * 0.5, 'therm', 'dot', { proc: 0 }); this.status(e, 'burn', d * 0.3); }) }); } }
    if (this.flag('flak')) { this.flakT -= dt; if (this.flakT <= 0) { const p = this.projs.find((q) => q.team === 1 && !q.dead && Math.hypot(q.x - u.x, q.z - u.z) < 6.5); if (p) { p.dead = true; this.flakT = 1.4; this.fx.push({ k: 'beam', x: u.x, z: u.z, x2: p.x, z2: p.z, dt: 'kin', w: 0.08 }, { k: 'hit', x: p.x, z: p.z, y: 1.6, dt: 'kin' }); } } }
    if (this.whirl > 0) { this.whirl -= dt; this.whirlAcc += dt; if (this.whirlAcc > 0.25) { this.whirlAcc = 0; const R = this.area(5); this.fx.push({ k: 'swing', x: u.x, z: u.z, ang: this.t * 9, arc: TAU, r: R, dt: 'kin' }); this.sfx('saw', u.x, u.z, 0.7); this.near(u.x, u.z, R, 1, (e) => this.hit(e, this.whirlDmg, 'kin', 'abil', { proc: 0.3, melee: true, knock: 0.4 })); } }
    if (this.stormT > 0) { this.stormT -= dt; this.stormAcc += dt; if (this.stormAcc > 0.2) { this.stormAcc = 0; const l: Unit[] = []; this.near(u.x, u.z, this.area(12), 1, (e) => l.push(e)); const t = l[Math.floor(Math.random() * l.length)]; if (t) { this.fx.push({ k: 'beam', x: t.x, z: t.z, x2: t.x, z2: t.z, dt: 'arc', w: 0.6, y: 16 }); this.hit(t, this.stormDmg, 'arc', 'abil', { proc: 0.2 }); this.status(t, 'shock', 0.15); this.sfx('zap', t.x, t.z, 0.5); } } }
  }
  bladeAcc = 0; whirlAcc = 0; whirlDmg = 0; stormAcc = 0; stormDmg = 0;
  meteor(x: number, z: number, dmg: number, r: number, delay = 0.9) { r = this.area(r); this.telegraph({ shape: 'circle', x, z, r, dur: delay, team: 0, dt: 'therm', fn: () => { this.blast(x, z, r, dmg, 'therm', 'abil', { status: 'burn', amt: dmg * 0.08, big: true, knock: 2 }); this.sfx('bigboom', x, z); this.fx.push({ k: 'shake', v: 0.18 }); } }); this.lob(x + 8, z - 14, x, z, delay, 16, { team: 2, dmg: 0, dt: 'therm', style: 'meteor' }); }

  startDash(dx: number, dz: number, distance: number, speed: number, o: Partial<NonNullable<World['dash']>> = {}) {
    const l = Math.hypot(dx, dz) || 1; const T = distance / speed; if (this.channel) this.cancelChannel(); this.dash = { x: dx / l, z: dz / l, speed, t: 0, T, arc: 0, hit: new Set(), ghost: false, ...o }; this.me.face = Math.atan2(dx, dz); const dd = this.flag('dashDamage'); this.fx.push({ k: 'ring', x: this.me.x, z: this.me.z, r: 2, dt: 'kin' });
    if (dd) { const orig = this.dash.onEnd; this.dash.onEnd = () => { orig?.(); this.blast(this.me.x, this.me.z, this.area(4), this.out(34 * this.pwr() * dd, 'therm', 'abil'), 'therm', 'abil', { knock: 1.5 }); }; this.blast(this.me.x, this.me.z, this.area(3), this.out(20 * this.pwr() * dd, 'therm', 'abil'), 'therm', 'abil'); }
  }
  private stepDash(dt: number) { const d = this.dash!, u = this.me; d.t += dt; u.x += d.x * d.speed * dt; u.z += d.z * d.speed * dt; u.moving = 1; if (d.arc) u.y = Math.sin(Math.min(1, d.t / d.T) * Math.PI) * d.arc; if (!d.ghost && !d.arc && !this.flies()) this.collide(u); else this.bounds(u); d.onTick?.(); if (d.onHit) this.near(u.x, u.z, 1.6, 1, (e) => { if (!d.hit.has(e.id)) { d.hit.add(e.id); d.onHit!(e); } }); if (d.t >= d.T) { this.dash = null; u.y = 0; if (!this.flies()) this.collide(u, true); u.vx = d.x * 3; u.vz = d.z * 3; d.onEnd?.(); } }
  bounds(u: Unit) { const m = HALF - 3; u.x = clamp(u.x, -m, m); u.z = clamp(u.z, -m, m); }
  collide(u: Unit, eject = false) { if (this.map.pocket[cell(u.x, u.z)]) { this.bounds(u); return; } for (let i = 0; i < (eject ? 6 : 1); i++) for (const o of this.map.obstacles) { const dx = u.x - o.x, dz = u.z - o.z, d = Math.hypot(dx, dz), m = o.r + Math.min(1, u.r * 0.75); if (d < m) { const k = d || 0.01; u.x = o.x + (dx / k) * m; u.z = o.z + (dz / k) * m; } } this.bounds(u); }

  mine(n: Ore, dt: number) {
    const u = this.me; u.aim = turn(u.aim, Math.atan2(n.x - u.x, n.z - u.z), dt * 8); const h = 1 + this.build.stats.harvest; const drill = this.weapons.reduce((s, w) => s + (w.def.mine ?? 0), 0);
    if (n.kind !== 'ore') { const need = n.kind === 'cache' ? 2.6 : 1.5; n.prog += (dt * (1 + drill * 0.4) * (1 + (h - 1) * 0.5)) / need; this.mineAcc += dt; if (this.mineAcc > 0.35) { this.mineAcc = 0; this.fx.push({ k: 'mine', x: n.x, z: n.z, mat: n.mat }); this.sfx('mine', n.x, n.z, 0.4); } if (n.prog >= 1) this.openNode(n, h); return; }
    n.prog += dt * 1.7 * (1 + drill * 0.7) * (0.7 + h * 0.3); this.mineAcc += dt; if (this.mineAcc > 0.3) { this.mineAcc = 0; this.fx.push({ k: 'mine', x: n.x, z: n.z, mat: n.mat }); this.sfx('mine', n.x, n.z, 0.5); if (this.flag('mineRage')) { this.mineBuff = 6; this.buff('digfever', 'Dig Fever', 'war-pick', 7, { dmg: 0.03 * this.flag('mineRage') }, { stack: 10 }); } }
    this.takeOre(n, h);
  }
  takeOre(n: Ore, h: number) { while (n.prog >= 1 && n.amount > 0) { n.prog--; n.amount--; const e = 1.5 * h * (1 + (this.mult - 1) * 0.6); const c = Math.floor(e) + (Math.random() < e % 1 ? 1 : 0); this.drop(n.x + (Math.random() - 0.5) * 3, n.z + (Math.random() - 0.5) * 3, n.mat, c); this.gainXp(0.35); if (n.amount <= 0) { this.sfx('orebreak', n.x, n.z); this.map.ores = this.map.ores.filter((o) => o !== n); if (this.flag('mineDrone')) this.summon('turret', n.x, n.z, this.pwr(), 40); } } }
  mineAcc = 0;
  openNode(n: Ore, h: number) {
    this.map.ores = this.map.ores.filter((o) => o !== n); this.sfx('loot', n.x, n.z); if (n.loot) for (const m in n.loot) { const e = n.loot[m as Mat]! * (0.6 + 0.4 * h); const c = Math.floor(e) + (Math.random() < e % 1 ? 1 : 0); if (c) this.drop(n.x + (Math.random() - 0.5) * 2, n.z + (Math.random() - 0.5) * 2, m as Mat, c); }
    if (n.kind === 'cache') { this.rollLoot(n.x, n.z, 0.5, 0.2, 0.2); this.scrip += Math.round(16 * this.mult); if (this.level >= 4) this.drop(n.x, n.z, 'xen', 1 + Math.round(this.level * 0.16 * this.mult)); else this.drop(n.x, n.z, 'cop', 8); this.fx.push({ k: 'text', x: n.x, z: n.z, text: `+${Math.round(16 * this.mult)} SCRIP`, color: '#f2b622' }); }
  }

  private stepUnit(u: Unit, dt: number) {
    u.flash = Math.max(0, u.flash - dt * 6); u.born = Math.max(0, u.born - dt); u.life -= dt; u.hurtT += dt; u.invuln = Math.max(0, u.invuln - dt); if (u.life <= 0) { u.dead = true; this.fx.push({ k: 'die', x: u.x, z: u.z, y: u.y, type: u.type, r: u.r, scale: u.scale }); return; }
    if (u.team === 1 && this.timestop > 0) return;
    if (u.burnT > 0) { u.burnT -= dt; u.phaseDot = (u.phaseDot ?? 0) + dt; if (u.phaseDot > 0.5) { u.phaseDot = 0; this.dot(u, u.burnD * 0.5, 'therm'); if (u.dead) return; } if (u.burnT <= 0) u.burnD = 0; }
    if (u.corrode > 0) { u.corrodeT -= dt; if (this.flag('plague') && Math.random() < dt * 2) this.dot(u, u.corrode * 2.2 * this.pwr() * this.flag('plague'), 'bio'); if (u.corrodeT <= 0) u.corrode = 0; if (u.dead) return; } if (u.infest > 0) u.infest -= dt; if (u.markT > 0) u.markT -= dt; if (u.shock > 0) u.shock -= dt; if (u.tauntT > 0) { u.tauntT -= dt; if (u.tauntT <= 0 || u.taunt?.dead) u.taunt = null; } if (u.fear > 0) u.fear -= dt; if (u.buffed > 0) u.buffed -= dt;
    if (u.kx || u.kz) { u.x += u.kx * dt; u.z += u.kz * dt; const f = Math.exp(-dt * 7); u.kx *= f; u.kz *= f; if (Math.abs(u.kx) + Math.abs(u.kz) < 0.05) u.kx = u.kz = 0; }
    if (u.kind === 'portal' || u.kind === 'crystal') { u.vx = u.vz = 0; return; }
    if (u.frozen > 0) { u.frozen -= dt; u.vx = u.vz = 0; return; } if (u.chill > 0) u.chill = Math.max(0, u.chill - dt * 0.12); if (u.stun > 0) { u.stun -= dt; u.vx = u.vz = 0; return; } if (u.born > 0 && u.kind !== 'summon') return;
    if (u.affixes.length) this.affixTick(u, dt);
    if (u.kind === 'boss') updateBoss(this, u, dt); else if (u.kind === 'enemy') updateEnemy(this, u, dt); else if (u.kind === 'summon') updateSummon(this, u, dt); else if (u.kind === 'struct') this.stepStruct(u, dt);
    const sl = (1 - u.chill * 0.6) * (u.buffed > 0 ? 1.25 : 1); u.x += u.vx * dt * sl; u.z += u.vz * dt * sl; u.moving = Math.hypot(u.vx, u.vz) * sl;
    // separation
    if (u.kind !== 'struct' && u.kind !== 'boss' && u.kind !== 'crawler') { let n = 0; this.near(u.x, u.z, 0.2 + u.r, u.team, (v) => { if (v === u || n > 5 || v.flying !== u.flying) return; const dx = u.x - v.x, dz = u.z - v.z, d = Math.hypot(dx, dz), mn = (u.r + v.r) * 0.92; if (d < mn) { n++; const k = d < 0.01 ? 1 : (mn - d) / d; const w = v.kind === 'mech' || v.kind === 'struct' ? 0.5 : 0.24 * Math.min(2, v.r / u.r); u.x += (d < 0.01 ? Math.random() - 0.5 : dx * k) * w; u.z += (d < 0.01 ? Math.random() - 0.5 : dz * k) * w; } }); if (u.team === 1 && !this.me.dead && !this.hasBuff('skitter') && !u.flying) { const dx = u.x - this.me.x, dz = u.z - this.me.z, d = Math.hypot(dx, dz), mn = u.r + this.me.r * 0.8; if (d < mn && d > 0.01 && this.me.y < 1) { u.x += (dx / d) * (mn - d) * 0.6; u.z += (dz / d) * (mn - d) * 0.6; } } }
    if (!u.flying && u.kind !== 'boss' && u.kind !== 'struct') this.collide(u); else this.bounds(u);
  }
  private dot(u: Unit, d: number, dt: DmgType) { if (u.team === 0) this.hurt(u, d, dt, null, { dot: true }); else this.hit(u, d, dt, 'dot', { proc: 0 }); }
  private affixTick(u: Unit, dt: number) { u.act += dt; if (u.affixes.includes('shielded') && u.hurtT > 4) u.shield = Math.min(u.maxShield, u.shield + u.maxShield * 0.25 * dt); if (u.affixes.includes('arcing') && u.act % 4 < dt && !u.asleep) { const a = Math.random() * TAU; for (let i = 0; i < 6; i++) this.shoot({ x: u.x, z: u.z, ang: a + (i / 6) * TAU, speed: 9, dmg: u.dmg * 0.45, dt: 'arc', team: 1, style: 'spark', life: 2.2, y: 1.2 }); } if (u.affixes.includes('herald') && u.act % 9 < dt && !u.asleep && u.act > 3) { for (let i = 0; i < 4; i++) this.spawnEnemy(this.mission.fodder(), u.x + (Math.random() - 0.5) * 4, u.z + (Math.random() - 0.5) * 4); this.fx.push({ k: 'spawn', x: u.x, z: u.z, r: 2.5 }); } }
  private stepStruct(u: Unit, dt: number) { u.cd -= dt; if (!u.dmg || u.cd > 0) return; const R = u.type === 'tower' || u.type === 'spire' ? 12 : 10; const t = this.nearest(u.x, u.z, R, this.enemiesOf(u.team), (e) => e.kind !== 'mech') ?? this.nearest(u.x, u.z, R, this.enemiesOf(u.team)); if (!t) return; u.cd = 0.95; u.face = Math.atan2(t.x - u.x, t.z - u.z); this.shoot({ x: u.x, z: u.z, y: 4.5, ang: u.face, speed: 22, dmg: u.dmg, dt: u.team ? 'void' : 'arc', team: u.team, homing: t, turn: 20, life: 2, style: u.team ? 'orb' : 'plasma', src: u.team ? 'enemy' : 'summon', size: 1.6, proc: 0 }); this.sfx('pew', u.x, u.z, 0.3); }

  private stepProjectiles(dt: number) {
    for (const p of this.projs) {
      p.age += dt; p.life -= dt; if (this.timestop > 0 && p.team === 1) { p.life += dt; continue; }
      if (p.lob) { const l = p.lob; l.t += dt; const k = Math.min(1, l.t / l.T); p.x = l.sx + (l.tx - l.sx) * k; p.z = l.sz + (l.tz - l.sz) * k; p.y = p.style === 'meteor' ? (1 - k) * 26 : 1.4 * (1 - k) + Math.sin(k * Math.PI) * l.h; if (k >= 1) { p.dead = true; if (p.team === 0) { if (p.splash) this.blast(p.x, p.z, p.splash, p.dmg, p.dt, p.src as Src, { proc: p.proc, status: p.status, amt: p.status === 'burn' ? p.dmg * p.statusAmt : p.statusAmt, slot: p.slot, knock: p.knock }); this.sfx(p.splash > 3 ? 'bigboom' : 'boom', p.x, p.z, 0.5); } else if (p.team === 1) this.enemyBlast(p.x, p.z, p.splash || 1.5, p.dmg, p.dt); p.onEnd?.(p.x, p.z); } continue; }
      if (p.homing) { if (p.homing.dead) p.homing = p.team === 0 ? this.nearest(p.x, p.z, 9, 1) : null; if (p.homing) { const a = turn(Math.atan2(p.vx, p.vz), Math.atan2(p.homing.x - p.x, p.homing.z - p.z), p.turn * dt), s = Math.hypot(p.vx, p.vz); p.vx = Math.sin(a) * s; p.vz = Math.cos(a) * s; } }
      p.x += p.vx * dt; p.z += p.vz * dt; if (p.life <= 0 || Math.abs(p.x) > HALF + 6 || Math.abs(p.z) > HALF + 6) { p.dead = true; p.onEnd?.(p.x, p.z); continue; }
      const step = Math.hypot(p.vx, p.vz) * dt; const teams = p.team === 0 ? [1, 2] : [0];
      for (const tm of teams) { if (p.dead) break; this.near(p.x - p.vx * dt * 0.5, p.z - p.vz * dt * 0.5, 0.25 * p.size + step * 0.5, tm, (u) => {
        if (p.dead || p.hit.includes(u.id) || (tm === 2 && u.kind !== 'crystal') || u.vis <= 0) return; p.hit.push(u.id);
        if (p.team === 0) { this.fx.push({ k: 'hit', x: p.x, z: p.z, y: p.y, dt: p.dt }); if (p.status) this.status(u, p.status, p.status === 'burn' ? p.dmg * p.statusAmt : p.statusAmt); if (p.splash) this.blast(p.x, p.z, p.splash, p.dmg * 0.6, p.dt, p.src as Src, { proc: 0, slot: p.slot }); this.hit(u, p.dmg * (p.splash ? 0.6 : 1), p.dt, p.src as Src, { proc: p.proc, crit: p.crit || undefined, knock: p.knock, kx: p.vx, kz: p.vz, raise: p.raise, slot: p.slot }); if (p.pierce-- <= 0) { if (p.bounce > 0) { const nx = this.nearest(p.x, p.z, 8, 1, (e) => !p.hit.includes(e.id)); if (nx) { p.bounce--; p.pierce = 0; const s = Math.hypot(p.vx, p.vz), a = Math.atan2(nx.x - p.x, nx.z - p.z); p.vx = Math.sin(a) * s; p.vz = Math.cos(a) * s; p.life = 0.5; p.dmg *= 0.8; return; } } p.dead = true; p.onEnd?.(p.x, p.z); } }
        else { if (u === this.me && this.hasBuff('shieldwall') && Math.abs(angDiff(u.aim, Math.atan2(-p.vx, -p.vz))) < 1.2) { p.team = 0; p.vx *= -1.3; p.vz *= -1.3; p.hit = []; p.src = 'abil'; p.dmg = this.out(p.dmg * 1.5, p.dt, 'abil'); p.life = 1.5; p.homing = null; this.sfx('clang', u.x, u.z, 0.6); return; } p.dead = true; this.fx.push({ k: 'hit', x: p.x, z: p.z, y: p.y, dt: p.dt }); if (p.splash) this.enemyBlast(p.x, p.z, p.splash, p.dmg, p.dt); else this.hurt(u, p.dmg, p.dt, null, { x: p.x - p.vx, z: p.z - p.vz }); if (p.status === 'chill' && u === this.me && !this.flag('slowImmune')) this.buff('chilled', 'Chilled', 'frozen-block', 1.6, { speed: -0.3 }, { bad: true }); }
      }); }
    }
    this.projs = this.projs.filter((p) => !p.dead); if (this.projs.length > 420) this.projs.splice(0, this.projs.length - 420);
  }
  private stepTeles(dt: number) { for (const t of this.teles) { if (this.timestop > 0 && t.team === 1) continue; t.t += dt; if (t.follow && !t.follow.dead && t.t < t.dur * 0.7) { t.x = t.follow.x; t.z = t.follow.z; } if (t.t >= t.dur) t.fn(); } this.teles = this.teles.filter((t) => t.t < t.dur); }
  private stepZones(dt: number) { for (const z of this.zones) { z.t += dt; if (z.follow) { z.x = z.follow.x; z.z = z.follow.z; } z.acc += dt; if (z.acc >= z.every) { z.acc -= z.every; z.fn(z); } if (z.t >= z.dur) z.end?.(z); } this.zones = this.zones.filter((z) => z.t < z.dur); }
  private stepPickups(dt: number) {
    const u = this.me, R = 2.6 + this.build.stats.magnet; let got = false; for (const p of this.pickups) { p.t += dt; if (p.y > 0.35 || p.vy > 0) { p.vy -= 18 * dt; p.y = Math.max(0.35, p.y + p.vy * dt); p.x += p.vx * dt; p.z += p.vz * dt; if (p.y <= 0.35) { p.vx = p.vz = p.vy = 0; } } if (u.dead) continue; const d = Math.hypot(p.x - u.x, p.z - u.z); if (p.t > 0.35 && d < R) p.pull = true; if (p.pull) { const s = 14 + p.t * 3 + (this.over ? 25 : 0); p.x += ((u.x - p.x) / (d || 1)) * Math.min(d, s * dt); p.z += ((u.z - p.z) / (d || 1)) * Math.min(d, s * dt); p.y = Math.min(1.4, p.y + dt * 3); if (d < 1.1) { p.n > 0 && this.collect(p); p.n = 0; got = true; } } } if (got) this.pickups = this.pickups.filter((p) => p.n > 0);
    this.runeT -= dt; if (this.runeT <= 0 && this.runes.length < 2 && this.node.type !== 'boss') { this.runeT = 42; const a = Math.random() * TAU, d = 16 + Math.random() * 30; let x = Math.cos(a) * d, z = Math.sin(a) * d; if (!this.map.blocked[cell(x, z)]) this.runes.push({ x, z, kind: (['haste', 'might', 'ward', 'surge'] as const)[Math.floor(Math.random() * 4)], t: 0 }); } for (const r of this.runes) { r.t += dt; if (!u.dead && Math.hypot(r.x - u.x, r.z - u.z) < 2.2) { r.t = 1e9; this.takeRune(r.kind); } } this.runes = this.runes.filter((r) => r.t < 90);
    for (const o of this.map.ores) if (o.life !== undefined) o.life -= dt; if (this.map.ores.some((o) => o.life !== undefined && o.life <= 0)) this.map.ores = this.map.ores.filter((o) => o.life === undefined || o.life > 0);
  }
  runeT = 14;
  collect(p: Pickup) { this.cargo[p.mat] = (this.cargo[p.mat] ?? 0) + p.n; this.hoardN += p.n; this.op.hoard = this.hoardN; this.fx.push({ k: 'pickup', mat: p.mat, n: p.n }); this.sfx('pickup', undefined, undefined, 0.35); if (this.flag('magnetHeal')) this.heal(this.flag('magnetHeal') * this.pwr(), true); this.mission.onCollect?.(p.mat, p.n); }
  takeRune(k: Rune['kind']) { this.sfx('rune'); const M = { haste: ['Haste', 'sprint', { speed: 0.4, atkSpd: 0.2 }], might: ['Might', 'bullet-impacts', { dmg: 0.5 }], ward: ['Ward', 'shield', { dr: 0.25 }], surge: ['Surge', 'electric', { crit: 0.1 }] } as const; const [n, i, mods] = M[k]; this.buff('rune_' + k, n, i, 16, mods as Partial<Mods>, { noDur: true }); if (k === 'ward') this.addShield(this.me.maxHp * 0.35); if (k === 'surge') { this.energy = this.build.maxEnergy; for (const s of this.bar) s.cd *= 0.3; } this.say(`${n} rune`, undefined, 'good'); this.fx.push({ k: 'ring', x: this.me.x, z: this.me.z, r: 5, dt: 'gold' }); }

  private hazT = 18; stormy = 0;
  private stepHazards(dt: number) {
    const L = this.dmgMul; const me = this.me; const hover = this.flag('hover') || this.form === 'sky' || me.y > 1; this.hazT -= dt; const kind = this.region.hazard;
    if (kind === 'dust' || kind === 'ice') { if (this.stormy > 0) { this.stormy -= dt; this.vision = 1 - 0.3 * Math.min(1, this.stormy); } else this.vision = 1; if (this.hazT <= 0) { this.hazT = 48 + Math.random() * 20; this.stormy = 9; this.say(kind === 'dust' ? 'Dust storm' : 'Whiteout', 'Weapon range reduced', 'warn'); } }
    for (const h of this.map.hazards) { h.t += dt; if (kind === 'acid') { if (h.t > 0.5) { h.t = 0; if (!hover && Math.hypot(me.x - h.x, me.z - h.z) < h.r) this.hurt(me, 5 * L, 'bio', null, { dot: true }); this.near(h.x, h.z, h.r - 0.5, 1, (u) => { if (!u.flying && u.def?.faction !== 'brood' && u.kind === 'enemy') this.hit(u, 5 * this.hpMul, 'bio', 'env', { proc: 0 }); }); } } else if (kind === 'lava') { if (h.t > 9 + h.phase * 5) { h.t = 0; this.telegraph({ shape: 'circle', x: h.x, z: h.z, r: h.r, dur: 1.6, dt: 'therm', team: 1, fn: () => { this.enemyBlast(h.x, h.z, h.r, 26 * L, 'therm'); this.near(h.x, h.z, h.r, 1, (u) => { if (u.kind === 'enemy') { this.hit(u, 70 * this.hpMul, 'therm', 'env', { proc: 0 }); this.status(u, 'burn', 5 * this.hpMul); } }); } }); } } else if (kind === 'void') { if (!hover) { const d = Math.hypot(me.x - h.x, me.z - h.z); if (d < h.r * 2 && d > 0.5) { const f = (1 - d / (h.r * 2)) * 4.2 * dt; me.x -= ((me.x - h.x) / d) * f; me.z -= ((me.z - h.z) / d) * f; if (d < 1.6 && h.t > 0.5) { h.t = 0; this.hurt(me, 9 * L, 'void', null, { dot: true }); } } } } }
    if (this.mut.has('meteors')) { this.skyT -= dt; if (this.skyT <= 0) { this.skyT = 3 + Math.random() * 3; const x = me.x + (Math.random() - 0.5) * 26, z = me.z + (Math.random() - 0.5) * 26; this.lob(x + 8, z - 14, x, z, 1.5, 16, { team: 2, dmg: 0, dt: 'therm', style: 'meteor' }); this.telegraph({ shape: 'circle', x, z, r: 3.6, dur: 1.5, dt: 'therm', fn: () => { this.enemyBlast(x, z, 3.6, 22 * L, 'therm'); this.near(x, z, 3.6, 1, (u) => { if (u.kind === 'enemy') this.hit(u, 60 * this.hpMul, 'therm', 'env', { proc: 0 }); }); } }); } }
  }
  private skyT = 6;

  /** Enemy strength for a level. The first regions hit softer while a builder finds their feet. */
  scaleTo(level: number) {
    this.level = level; this.hpMul = Math.pow(HP_GROWTH, level - 1) * (this.mut.has('thick') ? 1.35 : 1);
    this.dmgMul = Math.pow(DMG_GROWTH, level - 1) * clamp(0.76 + level * 0.02, 0.7, 1) * (this.mut.has('sharp') ? 1.3 : 1);
  }
  /** Hull multiplier for things the player protects. Later waves are denser, so it outgrows alien damage a little. */
  get allyMul() { return this.dmgMul * (1 + Math.max(0, this.level) * 0.035); }

  report(): MissionReport {
    const won = this.over === 'won' || (this.over === 'left' && this.mission.done); const downed = this.over === 'dead'; const boss = this.node.type === 'boss' && won; const f = won ? 1 : 0.35;
    const mats: Cost = {}; for (const k in this.cargo) mats[k as Mat] = Math.round(this.cargo[k as Mat]!); if (won) { const m = this.node.mat; const n = Math.round((24 / MATS[m].value) * (1 + this.level * 0.07) * this.mult); mats[m] = (mats[m] ?? 0) + n; }
    const parts: Record<string, number> = {}; for (const k in this.parts) parts[k] = this.parts[k].broken ? 0 : clamp(this.parts[k].hp / this.parts[k].max);
    return { type: this.node.type as MissionType, won, elite: this.node.elite, time: this.t, kills: this.kills, elites: this.elites, mats, loot: this.loot, bps: this.bps, scrip: Math.round(this.scrip + (won ? (26 + this.level * 2.4) * this.mult : 0)), xp: Math.round((this.xp + (won ? 34 + this.level * 5 : 8)) * (boss ? 2.2 : 1) * (0.6 + 0.4 * f)), hull: downed ? 0 : this.me.hp / this.me.maxHp, parts, partsBroken: Math.max(0, this.partsBroken), downed, wave: this.mission.wave, boss, raised: this.raised };
  }
}
declare module './unit' { interface Unit { phaseDot?: number } }
export { GRID };
