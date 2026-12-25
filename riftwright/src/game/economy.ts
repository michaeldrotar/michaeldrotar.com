import { MATS, addCost, costValue, scaleCost } from '../data/materials';
import { CHASSIS, CHASSIS_LIST, PARTS, PART_LIST } from '../data/parts';
import type { ChassisDef, Cost, Mat, PartDef, StatKey } from '../data/types';
import { RNG, uid } from '../core/util';
import { skillMeta } from './build';
import { Q_AFFIX, type Affix, type Mech, type PartInst, type Save } from './model';

const rare = (m: Mat) => MATS[m].tier >= 3;
export const baseMarkCap = 3;
export const markCap = (s: Save) => baseMarkCap + skillMeta(s).markCap;
export const maxTier = (s: Save) => 1 + skillMeta(s).tier;

export const buildCost = (s: Save, def: PartDef | ChassisDef): Cost => {
  const m = skillMeta(s);
  return addCost(scaleCost(def.cost, 1 - m.buildCost, (k) => !rare(k)), scaleCost(def.cost, (1 - m.buildCost) * (1 - m.rareSave), rare));
};
/** Everything sunk into an item so far; repairs and scrap are priced from this. */
export const sunkCost = (def: PartDef | ChassisDef, mark: number): Cost => {
  let f = 1; for (let i = 1; i < mark; i++) f += 0.3 * Math.pow(1.28, i - 1);
  return scaleCost(def.cost, f);
};
export const upgradeCost = (s: Save, def: PartDef | ChassisDef, mark: number): Cost => {
  const m = skillMeta(s); const f = 0.3 * Math.pow(1.28, mark - 1) * (1 - m.upgradeCost);
  return addCost(addCost(scaleCost(def.cost, f, (k) => !rare(k)), scaleCost(def.cost, f * (1 - m.rareSave), rare)), { ich: Math.round((3 + 2.5 * mark) * def.tier * (1 - m.upgradeCost)) });
};
export const repairCost = (s: Save, def: PartDef | ChassisDef, mark: number, dura: number): Cost => {
  const m = skillMeta(s); const base = sunkCost(def, mark); const save = 1 - m.repairCost;
  if (dura <= 0) return scaleCost(base, 0.72 * save);
  const miss = 1 - dura;
  // Light damage is patched with common stock. Past half, the rare components need replacing too.
  const common = scaleCost(base, 0.34 * miss * save, (k) => !rare(k));
  return miss > 0.5 ? addCost(common, scaleCost(base, 0.42 * (miss - 0.35) * save, rare)) : common;
};
export const scrapYield = (s: Save, def: PartDef | ChassisDef, mark: number, dura: number): Cost => {
  const m = skillMeta(s); const y = (0.42 + m.scrapYield) * (0.45 + 0.55 * Math.max(0, dura)); const base = sunkCost(def, mark);
  return addCost(scaleCost(base, y, (k) => !rare(k)), scaleCost(base, y * 0.55, rare));
};
export const partValue = (i: PartInst) => Math.round(costValue(sunkCost(PARTS[i.def], i.mark)) * [0.8, 1, 1.35, 1.9, 3][i.q] * (0.4 + 0.6 * i.dura));

const AFFIX_POOL: { k: StatKey; v: number }[] = [
  { k: 'dmg', v: 0.05 }, { k: 'atkSpd', v: 0.05 }, { k: 'crit', v: 0.035 }, { k: 'critDmg', v: 0.12 }, { k: 'abil', v: 0.07 }, { k: 'haste', v: 0.045 },
  { k: 'hullPct', v: 0.05 }, { k: 'armor', v: 5 }, { k: 'shield', v: 22 }, { k: 'speedPct', v: 0.03 }, { k: 'energyRegen', v: 0.7 }, { k: 'energy', v: 18 },
  { k: 'range', v: 0.045 }, { k: 'area', v: 0.05 }, { k: 'leech', v: 0.007 }, { k: 'summon', v: 0.07 }, { k: 'melee', v: 0.07 }, { k: 'harvest', v: 0.09 },
  { k: 'powerCap', v: 5 }, { k: 'loadCap', v: 7 }, { k: 'repair', v: 0.35 }, { k: 'healing', v: 0.07 }, { k: 'dodge', v: 0.02 }, { k: 'luck', v: 0.05 },
  { k: 'therm', v: 0.09 }, { k: 'arc', v: 0.09 }, { k: 'cryo', v: 0.09 }, { k: 'kin', v: 0.09 }, { k: 'bio', v: 0.09 }, { k: 'void', v: 0.09 },
];
export const rollAffixes = (r: RNG, tier: number, q: number): Affix[] =>
  r.sample(AFFIX_POOL, Q_AFFIX[q]).map((a) => { const v = a.v * (0.7 + 0.3 * tier) * r.range(0.8, 1.25); return { k: a.k, v: a.v >= 1 ? Math.round(v) : Math.round(v * 1000) / 1000 }; });

export const makePart = (def: string, q = 1, mark = 1, r = new RNG(Math.random() * 2 ** 31), dura = 1): PartInst =>
  ({ uid: uid(), def, mark, q, affixes: rollAffixes(r, PARTS[def].tier, q), dura, scar: 0 });

/** Quality of a freshly fabricated item. */
export const rollBuildQuality = (s: Save, r: RNG) => {
  const c = 0.08 + skillMeta(s).quality; let q = 1;
  while (q < 4 && r.chance(q === 1 ? c : c * 0.55)) q++;
  return q;
};
export const rollLootQuality = (r: RNG, luck: number, bonus = 0) => {
  const x = r.next() / (1 + luck + bonus);
  return x < 0.012 ? 4 : x < 0.07 ? 3 : x < 0.26 ? 2 : x < 0.68 ? 1 : 0;
};
export const PAINTS: { id: string; name: string; a: string; b: string; c: string }[] = [
  { id: 'dock', name: 'Dockyard', a: '#d99a1e', b: '#3a3d42', c: '#ffb347' },
  { id: 'rescue', name: 'Rescue', a: '#c4402c', b: '#e4dcc8', c: '#ffd27a' },
  { id: 'field', name: 'Field Green', a: '#5d6f3c', b: '#33372c', c: '#c6e05a' },
  { id: 'harbor', name: 'Harbor Blue', a: '#2f6590', b: '#d5d9d6', c: '#7fd4ff' },
  { id: 'bone', name: 'Bone', a: '#d9ceb4', b: '#4a3f36', c: '#ff7a3c' },
  { id: 'plum', name: 'Plum', a: '#6a3a68', b: '#2c2833', c: '#f07bd8' },
  { id: 'mint', name: 'Clinic', a: '#8fc7ad', b: '#f0ece0', c: '#ff6b6b' },
  { id: 'coal', name: 'Coal', a: '#2a2b2e', b: '#55524c', c: '#ff4d2d' },
  { id: 'gold', name: 'Champion', a: '#c79a3a', b: '#1f1d1a', c: '#fff0b0' },
  { id: 'rift', name: 'Riftborn', a: '#3b2a63', b: '#14101f', c: '#c18bff' },
  { id: 'frost', name: 'Whiteout', a: '#e8eef2', b: '#7e97a8', c: '#8fe3ff' },
  { id: 'saint', name: 'Furnace', a: '#4b2a22', b: '#1c1715', c: '#ff8a3c' },
];
export const newMech = (chassis: string, name: string, q = 1, paint = PAINTS[0]): Mech => ({
  uid: uid(), name, chassis, mark: 1, q, hull: 1, scar: 0, parts: Object.fromEntries(CHASSIS[chassis].slots.map((s) => [s.key, null])),
  paint: { a: paint.a, b: paint.b, c: paint.c }, keys: [], kills: 0, ops: 0,
});
const NAMES = ['Biscuit', 'Old Faithful', 'Mondays', 'Crowbar', 'Sister Iron', 'Lullaby', 'Second Mortgage', 'Tall Order', 'Plan B', 'Grudge', 'Cinderblock', 'Uncle', 'Heavy Weather', 'Paperweight', 'Small Mercy', 'Good Boy', 'Rent Is Due', 'Doorstop', 'Hold My Tea', 'Union Rep', 'Magpie', 'Bad Penny', 'Thursday', 'Kettle', 'Last Word', 'Overtime', 'Patience', 'Marrow', 'Hard Hat', 'Tin Saint', 'Loose Change', 'Brickwork', 'Gentle Reminder', 'Spare Key', 'North Wind', 'Anvil Chorus'];
export const randomName = () => NAMES[Math.floor(Math.random() * NAMES.length)];

export const blueprintPool = (s: Save, tierMax: number) =>
  [...PART_LIST.filter((p) => p.bp === 'drop' && p.tier <= tierMax && !s.blueprints.includes(p.id)).map((p) => p.id),
    ...CHASSIS_LIST.filter((c) => c.bp === 'drop' && c.tier <= tierMax && !s.blueprints.includes('c:' + c.id)).map((c) => 'c:' + c.id)];
export const bpName = (id: string) => (id.startsWith('c:') ? `${CHASSIS[id.slice(2)].name} chassis` : PARTS[id].name);
export const bpTier = (id: string) => (id.startsWith('c:') ? CHASSIS[id.slice(2)].tier : PARTS[id].tier);
