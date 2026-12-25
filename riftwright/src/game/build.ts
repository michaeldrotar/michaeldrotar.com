import { ABILITIES } from '../data/abilities';
import { BOON } from '../data/boons';
import { DOCTRINES, TAGS } from '../data/doctrines';
import { CHASSIS, PARTS } from '../data/parts';
import { MASTERIES, SKILLS, type Meta } from '../data/skills';
import type { Flags, PartDef, PStats, StatKey, Stats, Tag, WeaponDef } from '../data/types';
import { Q_MULT, type Mech, type PartInst, type Save } from './model';

const KEYS: StatKey[] = ['hull', 'armor', 'speed', 'energy', 'energyRegen', 'shield', 'shieldRegen', 'powerCap', 'loadCap',
  'hullPct', 'armorPct', 'speedPct', 'energyPct', 'regenPct', 'shieldPct', 'loadPct', 'powerPct',
  'dmg', 'kin', 'therm', 'arc', 'cryo', 'void', 'bio', 'melee', 'abil', 'atkSpd', 'haste', 'crit', 'critDmg', 'range', 'area', 'dur', 'leech',
  'summon', 'summonCap', 'repair', 'healing', 'integ', 'harvest', 'magnet', 'mobile', 'dodge', 'thorns', 'luck', 'resist'];
export const zeroStats = (): Stats => Object.fromEntries(KEYS.map((k) => [k, 0])) as Stats;

export const powerOf = (i: { mark: number; q: number }) => (1 + 0.12 * (i.mark - 1)) * Q_MULT[i.q];
/** Stats that must not grow with marks. */
const FLAT = new Set<StatKey>(['speed', 'summonCap', 'mobile', 'speedPct', 'dodge', 'magnet']);
const CAPACITY = new Set<StatKey>(['loadCap', 'powerCap']);
export const partStat = (k: StatKey, v: number, inst: { mark: number; q: number }) => {
  if (FLAT.has(k) || v < 0) return v;
  if (CAPACITY.has(k)) return v * (1 + 0.06 * (inst.mark - 1));
  return v * (1 + (powerOf(inst) - 1) * 0.6);
};
export const partIntegrity = (def: PartDef, inst: PartInst, integ = 0) => def.integ * powerOf(inst) * (1 - inst.scar) * (1 + integ);

export interface WeaponSlot { slot: string; name: string; def: WeaponDef; pow: number }
export interface AbilitySlot { slot: string; id: string; pow: number }
export interface Build {
  stats: Stats; flags: Flags; weapons: WeaponSlot[]; abilities: AbilitySlot[];
  tags: Record<Tag, number>; doctrines: { id: Tag; count: number; tier: number }[];
  load: number; draw: number; loadCap: number; powerCap: number; overload: number;
  maxHull: number; maxShield: number; maxEnergy: number; regen: number; speed: number; armor: number;
  integrity: Record<string, number>; issues: string[]; title: string; dps: number; rating: number;
}

export const skillStats = (save: Pick<Save, 'skills'>): PStats => {
  const o: PStats = {};
  const add = (s: PStats | undefined, r: number) => { if (s) for (const k in s) o[k as StatKey] = (o[k as StatKey] ?? 0) + s[k as StatKey]! * r; };
  for (const s of SKILLS) if (save.skills[s.id]) add(s.stats, save.skills[s.id]);
  for (const m of MASTERIES) if (save.skills[m.id]) add(m.stats, save.skills[m.id]);
  return o;
};
export const skillMeta = (save: Pick<Save, 'skills'>): Meta => {
  const o: Record<string, number> = { buildCost: 0, upgradeCost: 0, repairCost: 0, scrapYield: 0, quality: 0, markCap: 0, tier: 0, recover: 0, cargoSafe: 0, scarResist: 0, weld: 0, rigs: 0, rigYield: 0, shop: 0, rerolls: 0, startBoon: 0, opHeal: 0, xp: 0, boonLuck: 0, bpLuck: 0, chassisSave: 0, bays: 0, levelTech: 0, rareSave: 0 };
  for (const s of [...SKILLS, ...MASTERIES]) { const r = save.skills[s.id]; if (r && s.meta) for (const k in s.meta) o[k] += (s.meta as Record<string, number>)[k] * r; }
  return o as Meta;
};
export const doctrineLevel = (xp: number) => { let l = 0, need = 120; while (xp >= need && l < 20) { xp -= need; l++; need = 120 + 90 * l; } return { level: l, into: xp, need }; };

export const HOTKEYS = ['Q', 'W', 'E', 'R', 'D', 'F', 'Space'];
export const MAX_ABILITIES = HOTKEYS.length;

/** The same maths drives the hangar readouts and the battle, so what you see is what you deploy. */
export function computeBuild(mech: Mech, save: Pick<Save, 'skills' | 'doctrine'>, boons: Record<string, number> = {}): Build {
  const ch = CHASSIS[mech.chassis];
  const st = zeroStats();
  const flags: Flags = {};
  const add = (s?: PStats, r = 1) => { if (s) for (const k in s) st[k as StatKey] += s[k as StatKey]! * r; };
  const addF = (f?: Flags, r = 1) => { if (f) for (const k in f) flags[k as keyof Flags] = (flags[k as keyof Flags] ?? 0) + f[k as keyof Flags]! * r; };

  const cpow = powerOf(mech);
  for (const k in ch.stats) {
    const key = k as StatKey; const v = ch.stats[key]!;
    st[key] += key === 'hull' ? v * cpow * (1 - mech.scar) : CAPACITY.has(key) ? v * (1 + 0.06 * (mech.mark - 1)) * (1 + (mech.q - 1) * 0.04) : partStat(key, v, mech);
  }
  addF(ch.flags);
  add(skillStats(save));

  const tags = Object.fromEntries(TAGS.map((t) => [t, 0])) as Record<Tag, number>;
  tags[ch.tag]++;
  let load = 0, draw = 0, hasLegs = false;
  const weapons: WeaponSlot[] = []; const abilities: AbilitySlot[] = [];
  if (ch.ability) abilities.push({ slot: 'chassis', id: ch.ability, pow: cpow });
  for (const s of ch.slots) {
    const inst = mech.parts[s.key];
    if (!inst || inst.dura <= 0) continue;
    const def = PARTS[inst.def]; const pow = powerOf(inst);
    load += def.load; draw += def.draw;
    if (def.slot === 'legs') hasLegs = true;
    for (const t of def.tags) tags[t]++;
    if (def.stats) for (const k in def.stats) st[k as StatKey] += partStat(k as StatKey, def.stats[k as StatKey]!, inst);
    for (const a of inst.affixes) st[a.k] += a.v;
    addF(def.flags);
    if (def.weapon) weapons.push({ slot: s.key, name: def.name, def: def.weapon, pow });
    if (def.ability && !abilities.some((a) => a.id === def.ability)) abilities.push({ slot: s.key, id: def.ability, pow });
    else if (def.ability) { const a = abilities.find((x) => x.id === def.ability)!; a.pow = Math.max(a.pow, pow) * 1.35; }
  }
  for (const id in boons) { const b = BOON[id]; if (b) { add(b.stats, boons[id]); addF(b.flags, boons[id]); } }

  const doctrines = TAGS.filter((t) => tags[t] > 0).map((id) => {
    let tier = 0;
    DOCTRINES[id].tiers.forEach((t, i) => { if (tags[id] >= t.need) { tier = i + 1; add(t.stats); addF(t.flags); } });
    if (tier) st.dmg += doctrineLevel(save.doctrine[id] ?? 0).level * 0.01;
    return { id, count: tags[id], tier };
  }).sort((a, b) => b.tier - a.tier || b.count - a.count);

  const loadCap = st.loadCap * (1 + st.loadPct), powerCap = st.powerCap * (1 + st.powerPct);
  const overload = Math.max(0, load / Math.max(1, loadCap) - 1);
  if (!hasLegs) st.speed = Math.max(st.speed, 2.2);
  const speed = st.speed * (1 + st.speedPct) * Math.max(0.35, 1 - overload * 1.6);
  const maxHull = st.hull * Math.max(0.2, 1 + st.hullPct);
  const issues: string[] = [];
  if (!hasLegs) issues.push('No legs. It will crawl.');
  if (!weapons.length) issues.push('No weapon. Attach an arm.');
  if (draw > powerCap) issues.push('Not enough power. Remove parts or add a reactor.');
  if (overload > 0) issues.push(`Overloaded: ${Math.round((1 - Math.max(0.35, 1 - overload * 1.6)) * 100)}% slower.`);

  const integrity: Record<string, number> = {};
  for (const s of ch.slots) { const i = mech.parts[s.key]; if (i && PARTS[i.def].integ) integrity[s.key] = partIntegrity(PARTS[i.def], i, st.integ); }

  // Slot order set by the player first, then the rest.
  abilities.sort((a, b) => { const i = mech.keys.indexOf(a.slot), j = mech.keys.indexOf(b.slot); return (i < 0 ? 99 : i) - (j < 0 ? 99 : j); });
  // Legs default to Space when nothing says otherwise.
  if (!mech.keys.length) {
    const li = abilities.findIndex((a) => a.slot === 'legs');
    if (li >= 0) { const [l] = abilities.splice(li, 1); abilities.splice(Math.min(6, abilities.length), 0, l); }
  }

  const dps = weapons.reduce((s, w) => s + weaponDps(w, st), 0);
  const armor = st.armor * (1 + st.armorPct);
  const abilScore = abilities.reduce((s, a) => { const d = ABILITIES[a.id]; const v = d.v.findIndex((_, i) => d.scaled[i]); return s + (v < 0 ? 5 : (d.v[v] * a.pow * (1 + st.abil + st.dmg)) / d.cd * 1.2) + 4; }, 0);
  const ehp = (maxHull + st.shield) * (1 + armor / 100) / Math.max(0.3, 1 - st.dodge - st.resist);
  const rating = Math.round(Math.sqrt((dps + abilScore + st.summonCap * 9 * (1 + st.summon)) * ehp) * 1.1);
  return {
    stats: st, flags, weapons, abilities, tags, doctrines, load, draw, loadCap, powerCap, overload, maxHull,
    maxShield: st.shield * (1 + st.shieldPct), maxEnergy: st.energy * (1 + st.energyPct), regen: st.energyRegen * (1 + st.regenPct),
    speed, armor, integrity, issues, title: classTitle(doctrines, ch.name), dps, rating,
  };
}

export const weaponDps = (w: WeaponSlot, st: Stats) => {
  const d = w.def;
  return d.dmg * (d.pellets ?? 1) * d.rate * w.pow * (1 + st.dmg + st[d.dt] + (d.kind === 'melee' ? st.melee : 0)) * (1 + st.atkSpd) * (1 + (0.05 + st.crit) * (0.6 + st.critDmg));
};

const PAIR: Partial<Record<string, string>> = {
  'hive+grave': 'Plague Shepherd', 'hive+aegis': 'Field Marshal', 'hive+brawl': 'Pack Leader', 'hive+arcane': 'Conductor', 'hive+siege': 'Artificer', 'hive+shade': 'Beastmaster', 'hive+shift': 'Hive Mind', 'hive+works': 'Foreman',
  'grave+aegis': 'Death Knight', 'grave+brawl': 'Reaver', 'grave+arcane': 'Warlock', 'grave+siege': 'Gravedigger', 'grave+shade': 'Wight', 'grave+shift': 'Abomination', 'grave+works': 'Ghoul',
  'aegis+brawl': 'Paladin', 'aegis+arcane': 'Cleric', 'aegis+siege': 'Bastion', 'aegis+shade': 'Inquisitor', 'aegis+shift': 'Guardian', 'aegis+works': 'Engineer',
  'brawl+arcane': 'Spellbreaker', 'brawl+siege': 'Warmachine', 'brawl+shade': 'Duelist', 'brawl+shift': 'Werewolf', 'brawl+works': 'Breaker',
  'arcane+siege': 'Battlemage', 'arcane+shade': 'Hexblade', 'arcane+shift': 'Druid', 'arcane+works': 'Alchemist',
  'siege+shade': 'Sniper', 'siege+shift': 'Tactician', 'siege+works': 'Sapper', 'shade+shift': 'Skinwalker', 'shade+works': 'Scavenger', 'shift+works': 'Prototype',
};
function classTitle(d: Build['doctrines'], fallback: string) {
  const act = d.filter((x) => x.tier > 0);
  if (!act.length) return `Unaligned ${fallback}`;
  if (act.length === 1 || act[0].tier > act[1].tier + 1 || act[0].count >= act[1].count + 3) return DOCTRINES[act[0].id].name;
  const [a, b] = [act[0].id, act[1].id];
  return PAIR[`${a}+${b}`] ?? PAIR[`${b}+${a}`] ?? DOCTRINES[a].name;
}
