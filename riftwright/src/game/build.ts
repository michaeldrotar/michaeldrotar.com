import { ABILITIES } from '../data/abilities';
import { FAMILIES, TAGS, masteryLevel } from '../data/families';
import { CHASSIS, PARTS, isWeaponSlot } from '../data/parts';
import { SKILLS, type Meta } from '../data/skills';
import type { Flags, PStats, StatKey, Stats, Tag, Terrain, WeaponDef } from '../data/types';
import { STAT_TEXT } from '../data/flags';
import type { Mech, Save } from './model';

const KEYS = Object.keys(STAT_TEXT) as StatKey[];
export const zeroStats = (): Stats => Object.fromEntries(KEYS.map((k) => [k, 0])) as Stats;
/** Every mark makes a design 20% stronger. */
export const markPower = (mark: number) => 1 + 0.2 * (mark - 1);
const FLAT = new Set<StatKey>(['speed', 'radar', 'speedPct', 'dodge', 'resist', 'magnet']);
export const markStat = (k: StatKey, v: number, mark: number) => (FLAT.has(k) || v < 0 ? v : k === 'carry' ? v * (1 + 0.08 * (mark - 1)) : v * (1 + 0.12 * (mark - 1)));
/** Extra weapon damage for each weapon mount left empty, so a single gun can carry a build. */
export const FOCUS = 0.2;
export const TOP_SPEED = 13;

export interface BuiltWeapon { slot: string; part: string; def: WeaponDef; pow: number; tags: Tag[] }
export interface BuiltAbility { slot: string; id: string; pow: number; tags: Tag[]; icon: string }
export interface Build {
  stats: Stats; flags: Flags; weapons: BuiltWeapon[]; abilities: BuiltAbility[]; tags: Record<Tag, number>; sets: { id: Tag; count: number; tier: number }[]; family: Record<Tag, number>;
  weight: number; carry: number; speed: number; hull: number; shield: number; radar: number; grip: Terrain[]; emptyMounts: number; issues: string[]; title: string; dps: number; rating: number;
}
type Known = Pick<Save, 'skills' | 'mastery' | 'marks'>;

export const skillMeta = (s: Pick<Save, 'skills'>): Meta => {
  const o: Meta = { startPicks: 0, luck: 0, coreBonus: 0, rerolls: 0, banishes: 0, frames: 0, salvage: 0, wear: 0, questTime: 0, scout: 0, baseHull: 0, pad: 0, kits: 0, sentries: 0, baseRadar: 0 };
  for (const n of SKILLS) if (n.meta) for (const k in n.meta) o[k as keyof Meta] += n.meta[k as keyof Meta]! * (s.skills[n.id] ?? 0);
  return o;
};
export const markOf = (s: Pick<Save, 'marks'>, id: string) => s.marks[id] ?? 1;
/** Light mechs are quicker; an overloaded one crawls. */
export const weightFactor = (weight: number, carry: number) => { const r = weight / Math.max(1, carry); return r <= 1 ? 1.14 - 0.2 * r : Math.max(0.5, 0.94 - (r - 1) * 1.2); };

/** The same sums drive the hangar and the battle, so what you read is what you pilot. */
export function computeBuild(m: Pick<Mech, 'chassis' | 'parts'>, s: Known): Build {
  const ch = CHASSIS[m.chassis], st = zeroStats(), flags: Flags = {};
  const add = (p?: PStats, mark = 1, r = 1) => { if (p) for (const k in p) st[k as StatKey] += markStat(k as StatKey, p[k as StatKey]!, mark) * r; };
  const addF = (f?: Flags) => { if (f) for (const k in f) flags[k as keyof Flags] = (flags[k as keyof Flags] ?? 0) + f[k as keyof Flags]!; };
  add(ch.stats, markOf(s, 'c:' + ch.id)); addF(ch.flags); for (const n of SKILLS) add(n.stats, 1, s.skills[n.id] ?? 0);
  const tags = Object.fromEntries(TAGS.map((t) => [t, 0])) as Record<Tag, number>, family = { ...tags }; tags[ch.tag]++;
  const weapons: BuiltWeapon[] = [], abilities: BuiltAbility[] = []; let weight = 0, legs = false, emptyMounts = 0; const grip: Terrain[] = [];
  for (const slot of ch.slots) {
    const i = m.parts[slot.key]; if (!i || i.dura <= 0 || !PARTS[i.def]) { if (isWeaponSlot(slot.type)) emptyMounts++; continue; }
    const d = PARTS[i.def], mark = markOf(s, d.id), pow = markPower(mark); weight += d.weight; for (const t of d.tags) tags[t]++; add(d.stats, mark); addF(d.flags);
    if (d.slot === 'legs') { legs = true; grip.push(...(d.grip ?? [])); } if (d.weapon) weapons.push({ slot: slot.key, part: d.id, def: d.weapon, pow, tags: d.tags }); if (d.ability) abilities.push({ slot: slot.key, id: d.ability, pow, tags: d.tags, icon: ABILITIES[d.ability].icon });
  }
  if (ch.ability) abilities.push({ slot: 'chassis', id: ch.ability, pow: markPower(markOf(s, 'c:' + ch.id)), tags: [ch.tag], icon: ABILITIES[ch.ability].icon });
  // Fixed button order: legs, back, head, then whatever else.
  const order = ['legs', 'back', 'head', 'back2', 'chassis']; abilities.sort((a, b) => order.indexOf(a.slot) - order.indexOf(b.slot)); abilities.length = Math.min(4, abilities.length);
  for (const t of TAGS) { const lv = masteryLevel(s.mastery[t] ?? 0).level; FAMILIES[t].mastery.slice(0, lv).forEach((x) => { add(x.stats); family[t] += x.family ?? 0; }); }
  const sets = TAGS.filter((t) => tags[t]).map((id) => { let tier = 0; FAMILIES[id].sets.forEach((x, i) => { if (tags[id] >= x.need) { tier = i + 1; add(x.stats); addF(x.flags); } }); return { id, count: tags[id], tier }; }).sort((a, b) => b.tier - a.tier || b.count - a.count);
  if (weapons.length) st.dmg += FOCUS * emptyMounts;
  const speed = legs ? Math.min(TOP_SPEED, st.speed * (1 + st.speedPct) * weightFactor(weight, st.carry)) : 2.5, hull = st.hull * Math.max(0.2, 1 + st.hullPct), shield = st.shield * (1 + st.shieldPct);
  const issues: string[] = []; if (!legs) issues.push('No legs. It will crawl.'); if (!weapons.length) issues.push('No weapon. Mount an arm.'); if (weight > st.carry) issues.push('Too heavy for these legs. It will be slow.');
  const dps = weapons.reduce((a, w) => a + weaponDps(w.def) * w.pow * (1 + st.dmg + st[w.def.dt] + (w.def.kind === 'melee' ? st.melee : 0)) * (1 + st.rate), 0) * (1 + (0.05 + st.crit) * (0.8 + st.critDmg));
  const tough = ((hull + shield * 3) * (1 + st.armor / 60)) / Math.max(0.3, 1 - st.dodge - st.resist);
  return { stats: st, flags, weapons, abilities, tags, sets, family, weight, carry: st.carry, speed, hull, shield, radar: st.radar, grip, emptyMounts, issues, title: buildTitle(sets, ch.name), dps, rating: Math.round(Math.sqrt(dps * tough)) };
}
/** Rough damage per second against a small crowd; only used for comparisons. */
export const weaponDps = (d: WeaponDef): number => {
  const n = d.count ?? 1;
  switch (d.kind) {
    case 'mender': return (d.heal ?? 0) * d.rate * 8; case 'ward': return (d.shield ?? 0) * d.rate * 5; case 'drone': return d.dmg * d.rate * n; case 'turret': return d.dmg ? d.dmg * 2.2 * n * Math.min(2, d.rate * (d.dur ?? 10)) : (d.boom ?? 0) * d.rate * 3 * n;
    case 'orbit': return d.dmg * d.rate * 1.6; case 'well': return d.dmg * (d.dur ?? 1) * d.rate * 4 * n; case 'nova': return d.dmg * d.rate * 4; case 'melee': case 'cone': return d.dmg * d.rate * (1 + (d.arc ?? 1) * 0.45); case 'chain': return d.dmg * d.rate * n * (1 + (d.chain ?? 0) * 0.7);
    default: return d.dmg * d.rate * n * (1 + (d.splash ?? 0) * 0.35 + Math.min(4, d.pierce ?? 0) * 0.2) * (d.ramp ? 1.4 : 1);
  }
};
const PAIR: Partial<Record<string, string>> = {
  'hive+grave': 'Plague Shepherd', 'hive+aegis': 'Field Marshal', 'hive+brawl': 'Pack Leader', 'hive+arcane': 'Conductor', 'hive+siege': 'Artificer', 'hive+shade': 'Beastmaster', 'hive+shift': 'Hive Mind', 'hive+works': 'Foreman', 'grave+aegis': 'Death Knight', 'grave+brawl': 'Reaver', 'grave+arcane': 'Warlock', 'grave+siege': 'Gravedigger', 'grave+shade': 'Wight', 'grave+shift': 'Abomination', 'grave+works': 'Ghoul',
  'aegis+brawl': 'Paladin', 'aegis+arcane': 'Cleric', 'aegis+siege': 'Bastion', 'aegis+shade': 'Inquisitor', 'aegis+shift': 'Guardian', 'aegis+works': 'Engineer', 'brawl+arcane': 'Spellbreaker', 'brawl+siege': 'Warmachine', 'brawl+shade': 'Duelist', 'brawl+shift': 'Werewolf', 'brawl+works': 'Breaker',
  'arcane+siege': 'Battlemage', 'arcane+shade': 'Hexblade', 'arcane+shift': 'Druid', 'arcane+works': 'Alchemist', 'siege+shade': 'Sniper', 'siege+shift': 'Tactician', 'siege+works': 'Sapper', 'shade+shift': 'Skinwalker', 'shade+works': 'Scavenger', 'shift+works': 'Prototype',
};
function buildTitle(sets: Build['sets'], fallback: string) {
  const on = sets.filter((x) => x.tier); if (!on.length) return `Unaligned ${fallback}`; if (on.length === 1 || on[0].tier > on[1].tier + 1) return FAMILIES[on[0].id].name; const [a, b] = [on[0].id, on[1].id]; return PAIR[`${a}+${b}`] ?? PAIR[`${b}+${a}`] ?? FAMILIES[a].name;
}
