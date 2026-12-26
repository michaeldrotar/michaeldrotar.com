import { ABILITIES } from '../data/abilities';
import { SYNERGIES, SYNERGY_NEED, type Trait } from '../data/synergies';
import { ABILITY_UPS, CORE_BONUS, CORE_COLOR, KIND_UPS, MILESTONES, RARITY, STAT_UPS, SYNERGY_COLOR, WEAPON_UPS, abilityUpValue, statValue, weaponUpValue, type AbilityUpKey, type Rarity, type WeaponUpKey } from '../data/upgrades';
import { describe, statText } from '../data/flags';
import type { Flags, StatKey } from '../data/types';
import type { Slotted } from './abilities';
import type { Input, World } from './world';
import type { Arm } from './weapons';

/** An upgrade on offer. `icon` is the part or stat it improves, `mark` the kind of improvement. */
export interface Card {
  key: string; type: 'stat' | 'weapon' | 'ability' | 'synergy' | 'core'; rarity: Rarity; color: string; tag: string; title: string; line: string; icon: string; mark?: string; slot?: string;
  /** Progress toward the next milestone of the part: bonuses it has, how many this adds, and where the milestones are. */
  pips?: { have: number; add: number; stops: number[] }; next?: string; apply: (w: World) => void;
}
export interface Offer { kind: 'level' | 'core'; cards: Card[] }
const pc = (v: number) => `${Math.round(v * 100)}%`;
const PLURAL: Record<string, string> = { gun: 'shot', lob: 'shell', homing: 'missile', drone: 'drone', turret: 'turret', mines: 'mine', orbit: 'blade', beam: 'beam', strike: 'strike' };
export const xpNeed = (lv: number) => 3 + lv * 8 + lv * lv * 1.15;
/** Turns kills into choices. Offers wait in a queue; nothing pauses. */
export class Draft {
  level = 1; xp = 0; need = xpNeed(1); queue: Offer['kind'][] = []; offer: Offer | null = null; rerolls: number; banishes: number; banishing = false; private banned = new Set<string>(); active: string[] = []; picks = new Map<string, { name: string; icon: string; color: string; n: number }>(); lastPick = -9; shown = 0;
  constructor(private w: World) { this.rerolls = 3 + w.meta.rerolls; this.banishes = w.meta.banishes; for (let i = 0; i < w.meta.startPicks; i++) this.queue.push('level'); }
  gain(v: number) { const w = this.w; this.xp += v; while (this.xp >= this.need) { this.xp -= this.need; this.level++; this.need = xpNeed(this.level); this.queue.push('level'); w.fx.push({ k: 'level', n: this.level }); w.sfx('levelup'); } }
  core() { this.banishing = false; this.queue.unshift('core'); if (this.offer?.kind === 'level') { this.queue.splice(1, 0, 'level'); this.offer = null; } }
  input(i: Input) {
    const w = this.w; if (!this.offer && this.queue.length && w.t - this.lastPick > 0.25) { const kind = this.queue.shift()!; const cards = this.deal(kind); if (cards.length) { this.offer = { kind, cards }; this.shown = w.t; } } if (!this.offer) { this.banishing = false; return; }
    if (i.banish && this.offer.kind === 'level') this.banishing = this.banishes > 0 && !this.banishing; if (i.reroll && this.canReroll) { this.rerolls--; this.offer = { kind: this.offer.kind, cards: this.deal(this.offer.kind, this.offer.cards.map((c) => c.key)) }; w.sfx('reroll'); this.shown = w.t; return; }
    const c = this.offer.cards[i.pick]; if (!c || w.t - this.shown < 0.15) return; if (this.banishing) { this.banishing = false; this.banishes--; this.banned.add(c.key); const [n] = this.deal('level', this.offer.cards.map((x) => x.key), 1); this.offer.cards = n ? this.offer.cards.map((x) => (x === c ? n : x)) : this.offer.cards.filter((x) => x !== c); w.sfx('detach'); if (!this.offer.cards.length) this.offer = null; return; } this.take(c);
  }
  take(c: Card) { const w = this.w; this.offer = null; this.lastPick = w.t; c.apply(w); const name = c.type === 'core' || c.type === 'weapon' || c.type === 'ability' ? c.tag : c.title; const p = this.picks.get(name); if (p) p.n++; else this.picks.set(name, { name, icon: c.icon, color: c.type === 'synergy' ? c.color : '#e9e0c9', n: 1 }); w.sfx(c.rarity >= 2 || c.type === 'synergy' ? 'boon' : 'attach'); w.fx.push({ k: 'ring', x: w.me.x, z: w.me.z, r: 2.6, dt: 'gold' }); }
  /** A quest reward offers parts, so a mech with only a few of them has nothing else to show. */
  get canReroll() { return this.rerolls > 0 && (this.offer?.kind !== 'core' || this.w.arms.length + this.w.abs.length > 3); }
  /** Common more often than rare, rare more often than epic; a good eye and a long run both help. */
  private rarity(): Rarity { const w = this.w, k = 1 + w.meta.luck + w.t / 2400; const r = w.rng.next() * (62 + (26 + 9 + 2.6) * k); return r < 62 ? 0 : r < 62 + 26 * k ? 1 : r < 62 + 35 * k ? 2 : 3; }
  private deal(kind: Offer['kind'], avoid: string[] = [], n = 3): Card[] {
    const w = this.w; if (kind === 'core') { const parts: (Arm | Slotted)[] = w.rng.shuffle([...w.arms, ...w.abs]); const inv = [...parts].sort((a, b) => b.n - a.n); const all = [...new Set([inv[0], ...parts])].filter(Boolean), stale = (p: Arm | Slotted) => avoid.includes('core:' + p.slot); const pick = [...all.filter((p) => !stale(p)), ...all.filter(stale)].slice(0, 3); const out = pick.map((p) => coreCard(p, CORE_BONUS + w.meta.coreBonus)); if (out.length < 3) out.push(...this.level3(3 - out.length, [], 2)); return w.rng.shuffle(out); }
    const syn = this.synergies(); const out: Card[] = []; if (syn.length && n === 3 && w.rng.chance(0.5)) out.push(synergyCard(w.rng.pick(syn), w)); out.push(...this.level3(n - out.length, avoid)); return w.rng.shuffle(out);
  }
  private level3(n: number, avoid: string[], floor: Rarity = 0): Card[] {
    const w = this.w, out: Card[] = []; const seen = new Set<string>(); for (let i = 0; i < 60 && out.length < n; i++) {
      const src: { w: number; make: (r: Rarity) => Card | null }[] = [{ w: 3.4, make: (r) => { const u = w.rng.pick(STAT_UPS); return statCard(u.k, r); } }]; for (const a of w.arms) src.push({ w: 1.5 * (a.n ? 1.25 : 1), make: (r) => weaponCard(a, w.rng.pick(KIND_UPS[a.def.kind]), r) }); for (const a of w.abs) src.push({ w: 0.55 * (a.n ? 1.25 : 1), make: (r) => abilityCard(a, w.rng.chance(0.5) ? 'haste' : 'power', r) });
      let r = Math.max(floor, this.rarity()) as Rarity; const c = w.rng.weighted(src, (s) => s.w).make(r); if (!c || seen.has(c.key) || this.banned.has(c.key) || (i < 40 && avoid.includes(c.key))) continue; seen.add(c.key); out.push(c);
    } return out;
  }
  /** Synergies the builder knows, whose two parts have both had enough put into them. */
  private synergies() { const w = this.w, have = new Map<Trait, Set<string>>(); const put = (t: Trait, id: string) => { let s = have.get(t); if (!s) have.set(t, (s = new Set())); s.add(id); }; for (const a of w.arms) if (a.n >= SYNERGY_NEED) for (const t of armTraits(a)) put(t, a.slot); for (const a of w.abs) if (a.n >= SYNERGY_NEED) for (const t of abilityTraits(a)) put(t, a.slot); return SYNERGIES.filter((s) => { if (this.active.includes(s.id) || this.banned.has('s:' + s.id) || !w.pilot.synergies.includes(s.id)) return false; const A = have.get(s.a), B = have.get(s.b); return !!A && !!B && [...A].some((x) => [...B].some((y) => x !== y)); }); }
}
export const armTraits = (a: Pick<Arm, 'cur' | 'def'>): Trait[] => { const c = a.cur, t: Trait[] = []; if (c.dt === 'therm' || c.status === 'burn') t.push('burn'); if (c.dt === 'cryo' || c.status === 'chill') t.push('chill'); if (c.dt === 'arc' || c.status === 'shock') t.push('arc'); if (c.dt === 'bio' || c.status === 'corrode') t.push('corrode'); if (c.dt === 'void') t.push('void'); if (c.splash || c.kind === 'nova' || c.boom) t.push('blast'); if (c.kind === 'gun') t.push('gun'); if (c.kind === 'melee' || c.kind === 'orbit') t.push('melee'); if (c.kind === 'beam') t.push('beam'); if (c.kind === 'drone' || c.kind === 'turret') t.push('drones'); if (c.raise) t.push('raise'); if (c.kind === 'ward' || c.shield) t.push('shield'); if (c.kind === 'mender' || c.heal) t.push('heal'); if (c.kind === 'mines') t.push('mines'); return t; };
const HEAL = ['selfrepair', 'nanitecloud', 'divineseal', 'siphon'], RAISE = ['armydead', 'dominate'], BOOM = ['barrage', 'novaburst', 'leap', 'quake'];
export const abilityTraits = (a: Pick<Slotted, 'def' | 'id'>): Trait[] => { const t: Trait[] = []; if (a.def.kind === 'mobility') t.push('dash'); if (a.def.kind === 'form') t.push('form'); if (HEAL.includes(a.id)) t.push('heal'); if (RAISE.includes(a.id)) t.push('raise'); if (a.id === 'golem' || a.id === 'rally') t.push('drones'); if (BOOM.includes(a.id)) t.push('blast'); if (a.def.dt === 'therm') t.push('burn'); if (a.def.dt === 'arc') t.push('arc'); if (a.def.dt === 'void') t.push('void'); if (a.id === 'divineseal') t.push('shield'); return t; };

function statCard(k: StatKey, r: Rarity): Card { const u = STAT_UPS.find((x) => x.k === k)!, v = statValue(u, r); return { key: 'stat:' + k, type: 'stat', rarity: r, color: RARITY[r].color, tag: 'Whole mech', title: u.name, line: statText(k, v), icon: u.icon, apply: (w) => { const me = w.me, before = w.hullMax(); w.st[k] += v; if (k === 'hullPct') { me.max = w.hullMax(); me.hp += me.max - before; } } }; }
const nextStone = (a: Arm, add: number) => { const i = MILESTONES.findIndex((m) => a.n < m); if (i < 0) { const to = 4 - ((a.n - MILESTONES[2]) % 4); return add >= to ? '+25% damage' : `+25% damage in ${to}`; } const m = a.stones[i]; return m ? (a.n + add >= MILESTONES[i] ? `${m.name}: ${m.text}` : m.name) : ''; };
const grow = (a: Arm, w: World, before: number) => { MILESTONES.forEach((m, i) => { if (before < m && a.n >= m && a.stones[i]) { w.inc('milestone'); if (i === 2) w.inc('mastered'); w.fx.push({ k: 'milestone', slot: a.slot, name: a.stones[i].name, text: a.stones[i].text }); w.sfx('milestone'); } }); };
function weaponCard(a: Arm, k: WeaponUpKey, r0: Rarity): Card | null {
  const u = WEAPON_UPS[k], r = Math.max(r0, u.min ?? 0) as Rarity; if (u.min && r0 < u.min) return null; const v = weaponUpValue(k, r), one = PLURAL[a.def.kind]; const line = k === 'count' ? `+${v} ${one}${v > 1 ? 's' : ''}` : u.whole ? `+${v} ${u.name}` : `+${pc(v)} ${u.name}`;
  return { key: `w:${a.slot}:${k}`, type: 'weapon', rarity: r, color: RARITY[r].color, tag: a.name, title: a.name, line, icon: a.icon, mark: u.icon, slot: a.slot, pips: { have: a.n, add: 1, stops: [...MILESTONES] }, next: nextStone(a, 1), apply: (w) => { const b = a.n; a.add(k, v); grow(a, w, b); } };
}
const partName = (a: Slotted) => a.def.name;
function abilityCard(a: Slotted, k: AbilityUpKey, r: Rarity): Card | null { if (k === 'power' && !a.def.scaled.some(Boolean)) k = 'haste'; const v = abilityUpValue(k, r); const need = a.n < 4 ? 4 : a.n < 8 ? 8 : 0; return { key: `a:${a.slot}:${k}`, type: 'ability', rarity: r, color: RARITY[r].color, tag: partName(a), title: partName(a), line: `+${pc(v)} ${ABILITY_UPS[k].name}`, icon: ABILITIES[a.id].icon, mark: ABILITY_UPS[k].icon, slot: a.slot, pips: { have: a.n, add: 1, stops: [4, 8] }, next: need ? (a.n + 1 >= need ? 'One more charge' : 'Extra charge') : '', apply: () => { a[k] += v; charge(a, 1); } }; }
const charge = (a: Slotted, n: number) => { const b = a.n; a.n += n; for (const m of [4, 8]) if (b < m && a.n >= m) a.charges++; };
function coreCard(p: Arm | Slotted, n: number): Card {
  if ('def' in p && 'cur' in p) { const a = p as Arm; const heal = a.def.kind === 'mender' ? 'heal' : a.def.kind === 'ward' ? 'shield' : 'dmg'; return { key: 'core:' + a.slot, type: 'core', rarity: 3, color: CORE_COLOR, tag: a.name, title: a.name, line: `${n} bonuses at once, +${pc(0.15 * n)} ${WEAPON_UPS[heal].name}`, icon: a.icon, slot: a.slot, pips: { have: a.n, add: n, stops: [...MILESTONES] }, next: nextStone(a, n), apply: (w) => { const b = a.n; a.add(heal, 0.15 * n, n); grow(a, w, b); } }; }
  const a = p as Slotted; return { key: 'core:' + a.slot, type: 'core', rarity: 3, color: CORE_COLOR, tag: partName(a), title: partName(a), line: `${n} bonuses at once, +${pc(0.15 * n)} recharge`, icon: ABILITIES[a.id].icon, slot: a.slot, pips: { have: a.n, add: n, stops: [4, 8] }, next: a.n < 8 ? 'Extra charge' : '', apply: () => { a.haste += 0.15 * n; charge(a, n); } };
}
function synergyCard(s: (typeof SYNERGIES)[number], w: World): Card { return { key: 's:' + s.id, type: 'synergy', rarity: 3, color: SYNERGY_COLOR, tag: 'Synergy', title: s.name, line: describe(undefined, s.flags as Flags).join('. '), icon: s.icon, apply: () => { for (const f in s.flags) w.addFlag(f as keyof Flags, s.flags[f as keyof Flags]!); w.draft.active.push(s.id); w.inc('synergy'); } }; }
