import type { DmgType, EnemyDef, Faction } from './types';

type D = Omit<EnemyDef, 'id' | 'name' | 'faction' | 'desc'>;
const e = (faction: Faction, id: string, name: string, desc: string, d: D): EnemyDef => ({ id, name, faction, desc, ...d });
export const ENEMY_LIST: EnemyDef[] = [
  e('brood', 'skitter', 'Skitterling', 'Cheap, fast and never alone.', { hp: 22, dmg: 7, speed: 5.2, r: 0.55, range: 1, atkCd: 1.1, windup: 0.4, ai: 'melee', dt: 'kin', xp: 1, weak: 'therm' }),
  e('brood', 'spitter', 'Spitter', 'Lobs acid from a safe distance. Safe for it.', { hp: 36, dmg: 11, speed: 3.9, r: 0.75, range: 11, atkCd: 3.2, windup: 0.6, ai: 'ranged', dt: 'bio', xp: 2, weak: 'cryo', tough: 'bio' }),
  e('brood', 'burster', 'Burster', 'Runs at you and stops existing, loudly.', { hp: 26, dmg: 26, speed: 6.4, r: 0.7, range: 1.4, atkCd: 1, windup: 0.65, ai: 'burst', dt: 'bio', xp: 2, weak: 'arc' }),
  e('brood', 'stalker', 'Stalker', 'Circles until it likes the angle, then leaps.', { hp: 75, dmg: 18, speed: 6, r: 0.85, range: 7, atkCd: 3.6, windup: 0.6, ai: 'leap', dt: 'kin', xp: 4, weak: 'arc' }),
  e('brood', 'carapace', 'Carapace', 'A walking wall. Corrode it, or go around.', { hp: 300, dmg: 26, speed: 2.9, r: 1.4, range: 1.6, atkCd: 2, windup: 0.75, ai: 'melee', dt: 'kin', xp: 10, armor: 30, weak: 'bio', tough: 'kin', big: true }),
  e('brood', 'needler', 'Needlewing', 'Flies over everything you built to stop it.', { hp: 28, dmg: 8, speed: 5.6, r: 0.6, range: 8, atkCd: 2.4, windup: 0.4, ai: 'ranged', dt: 'kin', xp: 2, flying: true, weak: 'arc' }),
  e('brood', 'broodmother', 'Broodmother', 'Keeps making more of them until you make her stop.', { hp: 620, dmg: 24, speed: 2.2, r: 1.9, range: 9, atkCd: 5.5, windup: 0.9, ai: 'summon', dt: 'bio', xp: 22, armor: 15, weak: 'therm', big: true }),
  e('brood', 'runner', 'Pack Rat', 'Took something of yours. Knows it.', { hp: 700, dmg: 0, speed: 6.4, r: 0.9, range: 0, atkCd: 9, windup: 0, ai: 'runner', dt: 'kin', xp: 20, big: true }),
  e('choir', 'wisp', 'Wisp', 'A splinter of song looking for an ear.', { hp: 26, dmg: 8, speed: 5.6, r: 0.5, range: 1, atkCd: 1.1, windup: 0.38, ai: 'melee', dt: 'void', xp: 1.2, flying: true, weak: 'arc' }),
  e('choir', 'acolyte', 'Acolyte', 'Sings bolts that turn to follow you.', { hp: 50, dmg: 13, speed: 3.7, r: 0.75, range: 12, atkCd: 3.4, windup: 0.6, ai: 'ranged', dt: 'void', xp: 3, weak: 'kin', tough: 'void' }),
  e('choir', 'weaver', 'Weaver', 'Wraps its friends in shields. Kill it first.', { hp: 90, dmg: 0, speed: 3.8, r: 0.85, range: 9, atkCd: 4, windup: 0.4, ai: 'support', dt: 'void', xp: 6, weak: 'therm' }),
  e('choir', 'blinkfiend', 'Blinkfiend', 'Is behind you.', { hp: 90, dmg: 21, speed: 5, r: 0.8, range: 1.5, atkCd: 1.9, windup: 0.5, ai: 'blink', dt: 'void', xp: 5, weak: 'cryo' }),
  e('choir', 'cantor', 'Cantor', 'Its chorus lands on you from a long way off.', { hp: 380, dmg: 24, speed: 2.7, r: 1.3, range: 15, atkCd: 4.2, windup: 1.1, ai: 'artillery', dt: 'void', xp: 14, weak: 'kin', big: true }),
  e('choir', 'obelisk', 'Hymnal Obelisk', 'Plants itself and never stops firing.', { hp: 460, dmg: 12, speed: 1.5, r: 1.4, range: 15, atkCd: 1.6, windup: 0.3, ai: 'static', dt: 'void', xp: 15, armor: 25, weak: 'bio', big: true }),
  e('husk', 'husk', 'Husk', 'A machine that lost an argument with the rift.', { hp: 52, dmg: 12, speed: 4.3, r: 0.8, range: 1.4, atkCd: 1.4, windup: 0.48, ai: 'melee', dt: 'kin', xp: 2.2, armor: 8, weak: 'bio' }),
  e('husk', 'gunner', 'Husk Gunner', 'Remembers only how to aim.', { hp: 54, dmg: 7, speed: 3.7, r: 0.8, range: 12, atkCd: 2.8, windup: 0.55, ai: 'ranged', dt: 'kin', xp: 3.2, armor: 6, weak: 'arc' }),
  e('husk', 'lancer', 'Lancer', 'Lowers its head, draws a line, follows it.', { hp: 210, dmg: 34, speed: 4.6, r: 1.1, range: 12, atkCd: 5, windup: 1, ai: 'charge', dt: 'kin', xp: 8, armor: 20, weak: 'cryo', big: true }),
  e('husk', 'siphon', 'Siphon', 'Drinks your cooldowns through a very long straw.', { hp: 100, dmg: 5, speed: 4, r: 0.9, range: 8, atkCd: 0.6, windup: 0.1, ai: 'drain', dt: 'arc', xp: 6, flying: true, weak: 'kin' }),
  e('husk', 'warden', 'Warden', 'Its front is invulnerable. Its back is not.', { hp: 260, dmg: 24, speed: 3.4, r: 1.25, range: 1.7, atkCd: 2, windup: 0.65, ai: 'melee', dt: 'arc', xp: 10, armor: 18, frontShield: 0.8, weak: 'bio', big: true }),
  e('husk', 'bombard', 'Bombard', 'Stand still and it will find you.', { hp: 240, dmg: 36, speed: 2.6, r: 1.4, range: 20, atkCd: 5.2, windup: 1.4, ai: 'artillery', dt: 'therm', xp: 12, armor: 18, weak: 'cryo', big: true }),
];
export const ENEMIES: Record<string, EnemyDef> = Object.fromEntries(ENEMY_LIST.map((x) => [x.id, x]));

export type BossPattern = 'slam' | 'radial' | 'spiral' | 'charge' | 'burrow' | 'summon' | 'rain' | 'sweep' | 'rings' | 'cone' | 'prison' | 'blinkstorm' | 'wall' | 'gallop';
export interface BossDef { id: string; faction: Faction; hp: number; dmg: number; speed: number; r: number; armor: number; dt: DmgType; weak: DmgType; phases: [BossPattern[], BossPattern[], BossPattern[]]; minions: string[] }
const b = (id: string, faction: Faction, hp: number, dmg: number, speed: number, r: number, armor: number, dt: DmgType, weak: DmgType, minions: string, one: string, two: string, three: string): BossDef =>
  ({ id, faction, hp, dmg, speed, r, armor, dt, weak, minions: minions.split(' '), phases: [one, two, three].map((p) => p.split(' ')) as BossDef['phases'] });
/** Hull is per point of difficulty scaling; see sim/director. Every attack is drawn on the ground before it lands. */
export const BOSSES: Record<string, BossDef> = Object.fromEntries([
  b('maw', 'brood', 1, 24, 4.4, 3.2, 15, 'kin', 'therm', 'skitter', 'cone burrow slam', 'burrow summon charge cone', 'burrow rings charge slam'),
  b('gorehorn', 'brood', 1, 26, 4.8, 3.2, 20, 'kin', 'arc', 'skitter burster', 'charge slam cone', 'gallop slam summon charge', 'gallop rings charge wall'),
  b('queen', 'brood', 1, 24, 3.2, 3.4, 20, 'bio', 'cryo', 'skitter burster stalker', 'summon rain cone', 'radial rain summon slam', 'spiral summon charge rain'),
  b('winter', 'husk', 1, 28, 3.4, 3.5, 40, 'cryo', 'therm', 'husk warden', 'slam wall charge', 'rings wall summon rain', 'rings charge wall radial'),
  b('saint', 'husk', 1, 29, 3.8, 3.3, 35, 'therm', 'cryo', 'husk gunner lancer', 'rain cone charge', 'sweep rain summon rings', 'spiral sweep charge rain'),
  b('kestrel', 'husk', 1, 28, 4.6, 3, 35, 'arc', 'void', 'siphon gunner', 'radial wall sweep', 'spiral prison sweep summon', 'blinkstorm spiral wall sweep'),
  b('prism', 'choir', 1, 28, 3.8, 2.8, 25, 'void', 'kin', 'wisp acolyte', 'radial sweep prison', 'spiral blinkstorm summon sweep', 'spiral rings sweep prison'),
  b('sovereign', 'choir', 1, 32, 4.2, 3.6, 40, 'void', 'arc', 'blinkfiend acolyte stalker', 'radial blinkstorm sweep rain', 'prison rings summon wall', 'spiral blinkstorm sweep rings'),
].map((x) => [x.id, x]));

export interface AffixDef { id: string; name: string; color: string; desc: string }
export const AFFIXES: AffixDef[] = [
  { id: 'swift', name: 'Swift', color: '#ffe27a', desc: 'Moves and attacks 35% faster.' }, { id: 'plated', name: 'Plated', color: '#a9c2cf', desc: 'Heavy extra armor.' }, { id: 'vampiric', name: 'Vampiric', color: '#ff4d6d', desc: 'Heals when it hits you.' }, { id: 'volatile', name: 'Volatile', color: '#ff7a3c', desc: 'Explodes shortly after dying.' },
  { id: 'splitting', name: 'Splitting', color: '#7de06b', desc: 'Breaks into smaller aliens.' }, { id: 'shielded', name: 'Shielded', color: '#6db7ff', desc: 'Regenerating shield.' }, { id: 'arcing', name: 'Arcing', color: '#b7a5ff', desc: 'Drops lightning around itself.' }, { id: 'herald', name: 'Herald', color: '#f07bd8', desc: 'Calls more of them.' },
];
export const AFFIX: Record<string, AffixDef> = Object.fromEntries(AFFIXES.map((a) => [a.id, a]));
