import type { PStats } from './types';

/** Effects that are not plain stats. */
export type MetaKey = 'startPicks' | 'luck' | 'coreBonus' | 'rerolls' | 'banishes' | 'frames' | 'salvage' | 'wear' | 'questTime' | 'scout' | 'baseHull' | 'pad' | 'kits' | 'sentries' | 'baseRadar';
export type Meta = Record<MetaKey, number>;
export type Tree = 'combat' | 'workshop';
export interface SkillNode { id: string; tree: Tree; group: string; name: string; icon: string; max: number; cost: number; text: string; per: number; stats?: PStats; meta?: Partial<Meta>; req?: string }
export const GROUPS: Record<Tree, { id: string; name: string; blurb: string }[]> = {
  combat: [{ id: 'arms', name: 'Gunnery', blurb: 'Hit harder.' }, { id: 'frame', name: 'Hull drills', blurb: 'Last longer.' }, { id: 'pilot', name: 'Piloting', blurb: 'Move, react, improvise.' }],
  workshop: [{ id: 'field', name: 'Field kit', blurb: 'Better choices during a run.' }, { id: 'home', name: 'Home defense', blurb: 'What you leave standing at the base.' }, { id: 'bench', name: 'Bench work', blurb: 'Lose less when it goes wrong.' }],
};
const S: SkillNode[] = [];
/** {1} in the text is the total at the current rank. Each rank costs as much again as the first. */
const n = (tree: Tree, group: string, id: string, name: string, icon: string, max: number, cost: number, text: string, per: number, x: { stats?: PStats; meta?: Partial<Meta> }, req?: string) => S.push({ tree, group, id, name, icon, max, cost, text, per, req, ...x });
n('combat', 'arms', 'dmg', 'Hotter Loads', 'bullet-impacts', 5, 50, '+{1}% damage', 4, { stats: { dmg: 0.04 } });
n('combat', 'arms', 'rate', 'Smooth Feed', 'machine-gun-magazine', 5, 60, '+{1}% fire rate', 3, { stats: { rate: 0.03 } });
n('combat', 'arms', 'area', 'Wide Patterns', 'expand', 4, 60, '+{1}% area', 5, { stats: { area: 0.05 } });
n('combat', 'arms', 'crit', 'Weak Points', 'convergence-target', 4, 80, '+{1}% critical chance', 3, { stats: { crit: 0.03 } }, 'dmg');
n('combat', 'arms', 'big', 'Big Game', 'giant', 4, 90, '+{1}% damage to elites and bosses', 6, { stats: { big: 0.06 } }, 'dmg');
n('combat', 'arms', 'core', 'Overclocked Cores', 'processor', 2, 260, 'Quest cores count for {1} more bonuses', 1, { meta: { coreBonus: 1 } }, 'crit');
n('combat', 'frame', 'hull', 'Thicker Plate', 'metal-plate', 5, 50, '+{1}% hull', 5, { stats: { hullPct: 0.05 } });
n('combat', 'frame', 'armor', 'Sloped Welds', 'layered-armor', 4, 60, '+{1} armor', 3, { stats: { armor: 3 } });
n('combat', 'frame', 'repair', 'Self-Sealing', 'auto-repair', 4, 80, 'Repairs {1} hull per second', 0.4, { stats: { repair: 0.4 } }, 'hull');
n('combat', 'frame', 'shield', 'Spare Emitter', 'shield', 4, 80, '+{1} shield', 10, { stats: { shield: 10 } }, 'armor');
n('combat', 'frame', 'healing', 'Good Solder', 'health-capsule', 3, 90, '+{1}% repair received', 8, { stats: { healing: 0.08 } }, 'repair');
n('combat', 'pilot', 'speed', 'Light Feet', 'sprint', 3, 70, '+{1}% speed', 3, { stats: { speedPct: 0.03 } });
n('combat', 'pilot', 'haste', 'Quick Hands', 'stopwatch', 4, 60, '+{1}% ability recharge', 5, { stats: { haste: 0.05 } });
n('combat', 'pilot', 'power', 'Overvolt', 'electric', 4, 60, '+{1}% ability power', 8, { stats: { power: 0.08 } });
n('combat', 'pilot', 'magnet', 'Long Reach', 'magnet', 3, 60, '+{1}% pickup reach', 15, { stats: { magnet: 0.15 } }, 'speed');
n('combat', 'pilot', 'start', 'Head Start', 'upgrade', 2, 240, 'Start every run with {1} upgrade choices waiting', 1, { meta: { startPicks: 1 } }, 'haste');
n('combat', 'pilot', 'luck', 'A Good Eye', 'clover', 4, 120, 'Rare upgrades turn up {1}% more often', 10, { meta: { luck: 0.1 } }, 'haste');
n('workshop', 'field', 'reroll', 'Second Thoughts', 'card-random', 4, 40, '+{1} rerolls each run', 1, { meta: { rerolls: 1 } });
n('workshop', 'field', 'banish', 'Not Helpful', 'trash-can', 4, 50, 'Remove {1} upgrades from a run for good', 2, { meta: { banishes: 2 } });
n('workshop', 'field', 'quest', 'Early Warning', 'alarm-clock', 3, 60, 'Quests give you {1}% more time', 10, { meta: { questTime: 0.1 } });
n('workshop', 'field', 'scout', 'Spotter Network', 'binoculars', 1, 120, 'See where the next quest and portal will be, 30 seconds early', 0, { meta: { scout: 1 } }, 'quest');
n('workshop', 'home', 'base', 'Reinforced Walls', 'brick-wall', 5, 40, 'Bases have {1}% more hull', 15, { meta: { baseHull: 0.15 } });
n('workshop', 'home', 'sentry', 'Old Sentries', 'sentry-gun', 3, 80, '{1} more sentry guns guard the base', 1, { meta: { sentries: 1 } }, 'base');
n('workshop', 'home', 'pad', 'Repair Pad', 'anvil-impact', 4, 60, 'Standing at the base repairs you {1}% faster', 30, { meta: { pad: 0.3 } });
n('workshop', 'home', 'radar', 'Taller Mast', 'radio-tower', 4, 60, 'Base radar reaches {1} m further', 10, { meta: { baseRadar: 10 } });
n('workshop', 'bench', 'wear', 'Double Bolts', 'crossed-chains', 4, 50, 'Parts take {1}% less wear', 12, { meta: { wear: 0.12 } });
n('workshop', 'bench', 'salvage', 'Recovery Team', 'recycle', 4, 70, 'If the mech falls, {1}% more of its parts come home', 10, { meta: { salvage: 0.1 } });
n('workshop', 'bench', 'kits', 'Repair Canisters', 'health-capsule', 3, 70, 'Repair canisters turn up {1}% more often', 25, { meta: { kits: 0.25 } });
n('workshop', 'bench', 'frames', 'Second Bay', 'battle-mech', 3, 120, 'Keep {1} more mechs built and ready', 1, { meta: { frames: 1 } });
export const SKILLS = S;
export const SKILL: Record<string, SkillNode> = Object.fromEntries(S.map((s) => [s.id, s]));
export const skillCost = (s: SkillNode, rank: number) => s.cost * (rank + 1);
export const skillText = (s: SkillNode, rank: number) => s.text.replace('{1}', String(Math.round(s.per * Math.max(1, rank) * 10) / 10));
