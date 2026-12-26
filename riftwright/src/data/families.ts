import type { Flags, PStats, Tag } from './types';

/** What you get for mounting parts of a family together. */
export interface SetTier { need: number; stats?: PStats; flags?: Flags }
/** What the builder learns by fighting with a family. The first two levels help every mech; the rest only that family. */
export interface MasteryLevel { stats?: PStats; family?: number; synergy?: string; bp?: string }
export interface Family { id: Tag; name: string; short: string; color: string; icon: string; blurb: string; sets: SetTier[]; mastery: MasteryLevel[] }
const f = (id: Tag, name: string, short: string, color: string, icon: string, blurb: string, sets: SetTier[], one: PStats, two: PStats, synergy: string, five: string, eight: PStats, ten: string): Family =>
  ({ id, name, short, color, icon, blurb, sets, mastery: [{ stats: one }, { stats: two }, { synergy }, { family: 0.08 }, { bp: five }, { family: 0.1 }, { family: 0.1 }, { stats: eight }, { family: 0.12 }, { bp: ten }] });
export const FAMILIES: Record<Tag, Family> = {
  hive: f('hive', 'Swarmlord', 'Hive', '#f2b622', 'delivery-drone', 'Drones, turrets and golems do the fighting.', [{ need: 2, flags: { extraSummon: 1 } }, { need: 4, stats: { summon: 0.4 } }, { need: 6, flags: { extraSummon: 1, freeDrone: 0.15 } }], { dmg: 0.03 }, { rate: 0.03 }, 'liveDrones', 'm_legion', { summon: 0.15 }, 'broodcrown'),
  grave: f('grave', 'Gravewright', 'Grave', '#7de06b', 'raise-zombie', 'The dead work for free.', [{ need: 2, flags: { raise: 0.06 } }, { need: 4, stats: { leech: 0.008 }, flags: { thrallPower: 0.6 } }, { need: 6, flags: { corpseBoom: 0.15, raise: 0.06 } }], { hullPct: 0.03 }, { dmg: 0.03 }, 'corpseBoom', 'necropolis', { bio: 0.15 }, 'c:revenant'),
  aegis: f('aegis', 'Templar', 'Aegis', '#ffe9a8', 'winged-shield', 'Shields, repairs and righteous hammers.', [{ need: 2, stats: { shield: 30, healing: 0.2 } }, { need: 4, flags: { retribution: 1 } }, { need: 6, stats: { hullPct: 0.2 }, flags: { autoSeal: 1 } }], { hullPct: 0.04 }, { armor: 3 }, 'droneLeech', 'm_titan', { shieldPct: 0.25 }, 'c:seraph'),
  brawl: f('brawl', 'Juggernaut', 'Brawl', '#ff6b4a', 'mailed-fist', 'Walk in. Hit it. Keep walking.', [{ need: 2, stats: { melee: 0.2, hullPct: 0.08 } }, { need: 4, stats: { leech: 0.012, armor: 12 } }, { need: 6, flags: { frenzy: 1 } }], { hullPct: 0.04 }, { dmg: 0.03 }, 'frenzy', 'worldsaw', { melee: 0.15 }, 'colossuslegs'),
  arcane: f('arcane', 'Stormcaller', 'Arcane', '#8fa8ff', 'lightning-storm', 'Fire, frost and lightning over a wide area.', [{ need: 2, stats: { area: 0.15 } }, { need: 4, flags: { conduct: 0.15 } }, { need: 6, flags: { castStorm: 4 } }], { area: 0.04 }, { haste: 0.04 }, 'undertow', 'voidscepter', { therm: 0.1, cryo: 0.1, arc: 0.1 }, 'stormengine'),
  siege: f('siege', 'Siegebreaker', 'Siege', '#d9a066', 'cannon', 'Long guns and large craters.', [{ need: 2, stats: { range: 0.12, area: 0.1 } }, { need: 4, stats: { rate: 0.15 } }, { need: 6, flags: { fourthShot: 1 } }], { range: 0.03 }, { dmg: 0.03 }, 'splitShot', 'meteor', { kin: 0.15 }, 'c:leviathan'),
  shade: f('shade', 'Shade', 'Shade', '#b98cff', 'invisible', 'First strike, last word.', [{ need: 2, stats: { crit: 0.1, speedPct: 0.06 } }, { need: 4, stats: { dodge: 0.06 }, flags: { ambush: 0.35 } }, { need: 6, stats: { critDmg: 0.6 }, flags: { killRefund: 0.08 } }], { crit: 0.02 }, { speedPct: 0.02 }, 'momentum', 'm_critchain', { critDmg: 0.2 }, 'c:wraith'),
  shift: f('shift', 'Changeling', 'Shift', '#5fe0c5', 'mecha-mask', 'The right shape for the moment.', [{ need: 2, flags: { formSurge: 1 } }, { need: 3, stats: { haste: 0.15, hullPct: 0.1 } }, { need: 5, stats: { dmg: 0.15, speedPct: 0.1, dur: 0.3 } }], { haste: 0.04 }, { speedPct: 0.02 }, 'echo', 'm_protean', { dur: 0.2 }, 'phoenix'),
  works: f('works', 'Prospector', 'Works', '#c7bda8', 'gear-hammer', 'Tools first. Weapons are just tools with less patience.', [{ need: 2, stats: { repair: 0.6, magnet: 0.3 } }, { need: 4, stats: { dur: 0.4, summon: 0.2 } }, { need: 6, stats: { armor: 15 }, flags: { killZone: 0.3 } }], { magnet: 0.08 }, { repair: 0.3 }, 'killZone', 'm_midas', { dur: 0.2 }, 'c:foundry'),
};
export const TAGS = Object.keys(FAMILIES) as Tag[];
/** Mastery needed for each level. A part earns its families one point for every minute it fights. */
export const MASTERY_NEED = [20, 40, 60, 90, 120, 160, 200, 250, 300, 360];
export const masteryLevel = (points: number) => { let level = 0, into = points; while (level < MASTERY_NEED.length && into >= MASTERY_NEED[level]) into -= MASTERY_NEED[level++]; return { level, into, need: MASTERY_NEED[level] ?? 0 }; };
