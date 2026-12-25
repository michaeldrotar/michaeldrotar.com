import type { Save } from '../game/model';
import { doctrineLevel } from '../game/build';
import { REGIONS } from './world';
import { ENEMY_LIST } from './enemies';
import { PART_LIST, CHASSIS_LIST } from './parts';

export interface Achievement { id: string; name: string; text: string; goal: number; have: (s: Save) => number; scrip: number; sp?: number; paint?: string }
const c = (k: string) => (s: Save) => s.count[k] ?? 0;
const topDoctrine = (s: Save) => Math.max(...Object.values(s.doctrine).map((x) => doctrineLevel(x).level));
const steps = (id: string, names: string[], text: (g: number) => string, goals: number[], have: Achievement['have'], scrip: number, sp: number[] = []): Achievement[] =>
  goals.map((g, i) => ({ id: `${id}${i + 1}`, name: names[i], text: text(g), goal: g, have, scrip: scrip * (i + 1), sp: sp[i] }));

export const ACHIEVEMENTS: Achievement[] = [
  ...steps('kill', ['Pest Control', 'Exterminator', 'Extinction Event', 'What Aliens'], (g) => `Destroy ${g.toLocaleString()} aliens`, [250, 2500, 15000, 75000], c('kills'), 60, [0, 1, 2, 3]),
  ...steps('elite', ['Name Taker', 'Crown Collector', 'Regicide'], (g) => `Kill ${g} champions`, [10, 100, 600], c('elites'), 60, [0, 1, 2]),
  ...steps('boss', ['Apex Predator', 'Trophy Wall', 'Professional Courtesy', 'It Fears You'], (g) => `Kill ${g} rift bosses`, [1, 10, 40, 120], c('bosses'), 80, [1, 1, 2, 3]),
  ...steps('op', ['Clocking In', 'Overtime', 'No Days Off', 'Lifer'], (g) => `Complete ${g} operations`, [1, 15, 60, 200], c('ops'), 50, [0, 1, 2, 3]),
  ...steps('built', ['Warm Forge', 'Production Line', 'Industrial Revolution'], (g) => `Fabricate ${g} items`, [10, 75, 300], c('built'), 60, [0, 1, 2]),
  ...steps('mark', ['Sharpened', 'Honed', 'Perfected'], (g) => `Raise an item to mark ${g}`, [3, 7, 12], (s) => s.count.maxMark ?? 1, 80, [0, 1, 2]),
  ...steps('mats', ['Full Pockets', 'Strip Miner', 'Planet, Slightly Used'], (g) => `Extract ${g.toLocaleString()} materials`, [1500, 20000, 150000], c('mats'), 60, [0, 1, 2]),
  ...steps('bp', ['Draftsman', 'Archivist', 'Every Last Drawing'], (g) => `Learn ${g} blueprints`, [45, 90, PART_LIST.length + CHASSIS_LIST.length], (s) => s.blueprints.length, 100, [1, 2, 5]),
  ...steps('doc', ['Disciple', 'Adept', 'Grandmaster'], (g) => `Reach mastery ${g} in any doctrine`, [3, 10, 20], topDoctrine, 100, [1, 2, 3]),
  ...steps('alldoc', ['Jack of All Frames', 'Master of Nine'], (g) => `Reach mastery ${g} in every doctrine`, [2, 10], (s) => Math.min(...Object.values(s.doctrine).map((x) => doctrineLevel(x).level)), 200, [3, 6]),
  ...steps('contract', ['Reliable', 'In Demand', 'Union Legend'], (g) => `Finish ${g} contracts`, [5, 40, 150], c('contracts'), 60, [0, 1, 2]),
  ...steps('raise', ['Night Shift', 'Dead Reckoning'], (g) => `Raise ${g} thralls`, [50, 1000], c('raised'), 60, [0, 1]),
  ...steps('restore', ['Good as Old', 'Ship of Theseus'], (g) => `Restore ${g} wrecks`, [3, 30], c('restored'), 60, [0, 1]),
  ...steps('clean', ['Not a Scratch', 'Untouchable'], (g) => `Win ${g} missions without losing a part`, [10, 120], c('clean'), 60, [0, 1]),
  ...steps('gaunt', ['Tenacious', 'Immovable', 'Geological'], (g) => `Reach wave ${g} in the Gauntlet`, [10, 25, 50], (s) => s.gauntlet, 120, [1, 2, 3]),
  ...steps('daily', ['Regular', 'Creature of Habit', 'Part of the Weather'], (g) => `Close ${g} daily anomalies`, [1, 14, 60], c('dailies'), 90, [0, 2, 4]),
  ...steps('level', ['Journeyman', 'Master Builder', 'Riftwright'], (g) => `Reach builder level ${g}`, [10, 40, 90], (s) => s.level, 80, [0, 1, 3]),
  ...steps('threat', ['Into the Deep', 'Pressure Suit', 'No Floor'], (g) => `Clear threat ${g} in any region`, [5, 12, 25], (s) => Math.max(...REGIONS.map((r) => s.regions[r.id].best)), 150, [1, 3, 5]),
  { id: 'planet', name: 'Quiet Skies', text: 'Defeat every region boss', goal: REGIONS.length, have: (s) => REGIONS.filter((r) => s.regions[r.id].clears > 0).length, scrip: 500, sp: 3, paint: 'gold' },
  { id: 'codex', name: 'Field Guide', text: 'Destroy every kind of alien', goal: ENEMY_LIST.length, have: (s) => ENEMY_LIST.filter((e) => s.codex[e.id]).length, scrip: 300, sp: 1 },
  { id: 'loss', name: 'Back to the Drawing Board', text: 'Lose a mech', goal: 1, have: c('losses'), scrip: 40, paint: 'coal' },
  { id: 'loss2', name: 'Expensive Hobby', text: 'Lose 15 mechs', goal: 15, have: c('losses'), scrip: 200, sp: 1, paint: 'plum' },
  { id: 'p_rift', name: 'Hole Puncher', text: 'Win 10 Seal the Rifts missions', goal: 10, have: c('won:rupture'), scrip: 120, paint: 'rift' },
  { id: 'p_frost', name: 'Cold Snap', text: 'Defeat Old Winter', goal: 1, have: c('boss:winter'), scrip: 120, paint: 'frost' },
  { id: 'p_saint', name: 'Out of the Fire', text: 'Defeat the Furnace Saint', goal: 1, have: c('boss:saint'), scrip: 150, paint: 'saint' },
  { id: 'lane', name: 'Lane Tyrant', text: 'Win 10 Frontline missions', goal: 10, have: c('won:frontline'), scrip: 120, paint: 'bone' },
  { id: 'crawl', name: 'Teamster', text: 'Win 10 Crawler Runs', goal: 10, have: c('won:escort'), scrip: 120, paint: 'mint' },
];
