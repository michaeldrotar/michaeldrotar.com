import type { StatKey, WeaponKind } from './types';

export const RARITY = [
  { id: 0, name: 'Common', color: '#cfc5ad' }, { id: 1, name: 'Rare', color: '#58b4ff' }, { id: 2, name: 'Epic', color: '#c583ff' }, { id: 3, name: 'Legendary', color: '#ffb02e' },
] as const;
export const SYNERGY_COLOR = '#4fe3c1', CORE_COLOR = '#ff7a6b';
export type Rarity = 0 | 1 | 2 | 3;
const GROW = [1, 1.6, 2.4, 3.6];
/** Bonuses a part needs for its milestones. Past the last one, every 4 more add 25% damage. */
export const MILESTONES = [4, 8, 12] as const;
/** Quest reward cards count for this many. */
export const CORE_BONUS = 3;

/** Bonuses for the whole mech. */
export interface StatUp { k: StatKey; name: string; icon: string; v: number }
export const STAT_UPS: StatUp[] = [
  { k: 'dmg', name: 'Heavier Slugs', icon: 'bullet-impacts', v: 0.1 }, { k: 'rate', name: 'Quick Feed', icon: 'machine-gun-magazine', v: 0.08 }, { k: 'area', name: 'Wide Charge', icon: 'expand', v: 0.1 }, { k: 'crit', name: 'Hairline Cracks', icon: 'convergence-target', v: 0.06 }, { k: 'critDmg', name: 'Exposed Nerve', icon: 'backstab', v: 0.25 },
  { k: 'hullPct', name: 'Bolt-On Armor', icon: 'metal-plate', v: 0.12 }, { k: 'armor', name: 'Sloped Plate', icon: 'layered-armor', v: 6 }, { k: 'speedPct', name: 'Loose Governor', icon: 'sprint', v: 0.05 }, { k: 'repair', name: 'Living Weld', icon: 'auto-repair', v: 0.7 }, { k: 'shield', name: 'Spare Emitter', icon: 'shield', v: 14 }, { k: 'haste', name: 'Short Cycle', icon: 'stopwatch', v: 0.1 }, { k: 'magnet', name: 'Rich Seam', icon: 'magnet', v: 0.25 },
];
export const statValue = (u: StatUp, r: Rarity) => u.v * GROW[r];

/** Bonuses for one weapon. */
export type WeaponUpKey = 'dmg' | 'rate' | 'area' | 'count' | 'pierce' | 'chain' | 'crit' | 'amt' | 'dur' | 'range' | 'heal' | 'shield';
export interface WeaponUp { name: string; icon: string; v: number; min?: Rarity; whole?: number[] }
export const WEAPON_UPS: Record<WeaponUpKey, WeaponUp> = {
  dmg: { name: 'damage', icon: 'bullet-impacts', v: 0.2 }, rate: { name: 'fire rate', icon: 'machine-gun-magazine', v: 0.16 }, area: { name: 'area', icon: 'expand', v: 0.18 }, range: { name: 'range', icon: 'spyglass', v: 0.15 }, crit: { name: 'critical chance', icon: 'convergence-target', v: 0.1 },
  count: { name: 'more', icon: 'triple-scratches', v: 1, min: 2, whole: [0, 0, 1, 2] }, pierce: { name: 'aliens pierced', icon: 'spiral-thrust', v: 1, whole: [1, 2, 3, 5] }, chain: { name: 'jumps', icon: 'lightning-arc', v: 1, whole: [1, 1, 2, 3] },
  amt: { name: 'effect strength', icon: 'chemical-drop', v: 0.35 }, dur: { name: 'duration', icon: 'hourglass', v: 0.2 }, heal: { name: 'repair', icon: 'health-capsule', v: 0.22 }, shield: { name: 'shield', icon: 'shield', v: 0.22 },
};
export const weaponUpValue = (k: WeaponUpKey, r: Rarity) => WEAPON_UPS[k].whole?.[r] ?? WEAPON_UPS[k].v * GROW[r];
/** What each kind of weapon can roll. */
export const KIND_UPS: Record<WeaponKind, WeaponUpKey[]> = {
  gun: ['dmg', 'rate', 'count', 'pierce', 'crit', 'range'], melee: ['dmg', 'rate', 'area', 'crit'], cone: ['dmg', 'area', 'amt', 'range'], beam: ['dmg', 'rate', 'range', 'count'], lob: ['dmg', 'rate', 'area', 'count'], homing: ['dmg', 'rate', 'count', 'crit'], chain: ['dmg', 'rate', 'chain', 'range'],
  drone: ['dmg', 'rate', 'count', 'crit'], turret: ['dmg', 'rate', 'dur', 'count'], mines: ['dmg', 'rate', 'area', 'count'], orbit: ['dmg', 'rate', 'area', 'count'], nova: ['dmg', 'rate', 'area'], strike: ['dmg', 'rate', 'area', 'count'], well: ['dmg', 'area', 'dur', 'rate'], mender: ['heal', 'rate'], ward: ['shield', 'rate'],
};
export type AbilityUpKey = 'haste' | 'power';
export const ABILITY_UPS: Record<AbilityUpKey, WeaponUp> = { haste: { name: 'recharge', icon: 'stopwatch', v: 0.2 }, power: { name: 'power', icon: 'electric', v: 0.28 } };
export const abilityUpValue = (k: AbilityUpKey, r: Rarity) => ABILITY_UPS[k].v * GROW[r];
