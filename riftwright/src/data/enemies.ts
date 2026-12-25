import type { EnemyDef, Mat } from './types';

const E: EnemyDef[] = [
  // Brood
  { id: 'skitter', name: 'Skitterling', faction: 'brood', desc: 'Cheap, fast and never alone.', hp: 24, dmg: 5, speed: 6.4, r: 0.55, range: 1.3, atkCd: 1, windup: 0.22, ai: 'melee', cost: 1, minLevel: 1, dt: 'kin', drops: { chi: 0.5, ich: 0.15 }, xp: 1, weak: 'therm' },
  { id: 'spitter', name: 'Spitter', faction: 'brood', desc: 'Lobs acid from a safe distance. Safe for it.', hp: 38, dmg: 9, speed: 4.2, r: 0.75, range: 10, atkCd: 2.4, windup: 0.5, ai: 'ranged', cost: 2.4, minLevel: 1, dt: 'bio', drops: { ich: 1.2, chi: 0.4 }, xp: 2, weak: 'cryo', tough: 'bio' },
  { id: 'burster', name: 'Burster', faction: 'brood', desc: 'Runs at you and stops existing, loudly.', hp: 28, dmg: 26, speed: 7.2, r: 0.7, range: 1.8, atkCd: 1, windup: 0.6, ai: 'burst', cost: 2, minLevel: 2, dt: 'bio', drops: { ich: 1.1 }, xp: 2, weak: 'arc' },
  { id: 'stalker', name: 'Stalker', faction: 'brood', desc: 'Circles until your back is turned, then leaps.', hp: 62, dmg: 16, speed: 7, r: 0.8, range: 8, atkCd: 3.4, windup: 0.55, ai: 'leap', cost: 4, minLevel: 3, dt: 'kin', drops: { chi: 1.6, sin: 0.18 }, xp: 4, weak: 'arc' },
  { id: 'carapace', name: 'Carapace', faction: 'brood', desc: 'A walking wall. Corrode it, or go around.', hp: 210, dmg: 22, speed: 3.1, r: 1.4, range: 2.4, atkCd: 1.9, windup: 0.6, ai: 'melee', cost: 8, minLevel: 3, armor: 45, dt: 'kin', drops: { chi: 6, sin: 0.8 }, xp: 8, weak: 'bio', tough: 'kin', carcass: true },
  { id: 'needler', name: 'Needlewing', faction: 'brood', desc: 'Flies over everything you built to stop it.', hp: 30, dmg: 6, speed: 6.6, r: 0.6, range: 7, atkCd: 1.6, windup: 0.25, ai: 'ranged', cost: 2.4, minLevel: 4, flying: true, dt: 'kin', drops: { chi: 0.7, ich: 0.4 }, xp: 2.4, weak: 'arc' },
  { id: 'broodmother', name: 'Broodmother', faction: 'brood', desc: 'Keeps making more of them until you make her stop.', hp: 420, dmg: 20, speed: 2.4, r: 1.9, range: 9, atkCd: 5, windup: 0.8, ai: 'summon', cost: 18, minLevel: 6, armor: 20, dt: 'bio', drops: { chi: 9, ich: 10, sin: 2 }, xp: 18, weak: 'therm', carcass: true },
  // Choir
  { id: 'wisp', name: 'Wisp', faction: 'choir', desc: 'A splinter of song looking for an ear.', hp: 26, dmg: 6, speed: 6.8, r: 0.5, range: 1.4, atkCd: 1, windup: 0.2, ai: 'melee', cost: 1.2, minLevel: 7, flying: true, dt: 'void', drops: { ich: 0.5, psi: 0.02 }, xp: 1.2, weak: 'arc' },
  { id: 'acolyte', name: 'Acolyte', faction: 'choir', desc: 'Sings bolts that turn to follow you.', hp: 48, dmg: 11, speed: 4, r: 0.75, range: 11, atkCd: 2.6, windup: 0.5, ai: 'ranged', cost: 3, minLevel: 6, dt: 'void', drops: { ich: 1, psi: 0.12 }, xp: 3, weak: 'kin', tough: 'void' },
  { id: 'weaver', name: 'Weaver', faction: 'choir', desc: 'Wraps its allies in shields. Kill it first.', hp: 70, dmg: 0, speed: 4.2, r: 0.85, range: 9, atkCd: 3.2, windup: 0.4, ai: 'support', cost: 6, minLevel: 7, dt: 'void', drops: { psi: 0.35, ich: 2 }, xp: 6, weak: 'therm' },
  { id: 'blinkfiend', name: 'Blinkfiend', faction: 'choir', desc: 'Is behind you.', hp: 74, dmg: 19, speed: 5.6, r: 0.8, range: 1.9, atkCd: 1.5, windup: 0.35, ai: 'blink', cost: 5, minLevel: 8, dt: 'void', drops: { psi: 0.25, rif: 0.12, ich: 1 }, xp: 5, weak: 'cryo' },
  { id: 'cantor', name: 'Cantor', faction: 'choir', desc: 'Its chorus makes every alien nearby faster and stronger.', hp: 260, dmg: 18, speed: 3, r: 1.3, range: 12, atkCd: 3.4, windup: 0.8, ai: 'artillery', cost: 14, minLevel: 9, dt: 'void', drops: { psi: 1.4, ich: 5, rif: 0.4 }, xp: 14, weak: 'kin', carcass: true },
  { id: 'obelisk', name: 'Hymnal Obelisk', faction: 'choir', desc: 'Plants itself and never stops firing.', hp: 340, dmg: 14, speed: 1.6, r: 1.4, range: 15, atkCd: 1.4, windup: 0.2, ai: 'static', cost: 15, minLevel: 11, armor: 30, dt: 'void', drops: { psi: 1.2, rif: 0.9 }, xp: 15, weak: 'bio', carcass: true },
  // Husk
  { id: 'husk', name: 'Husk', faction: 'husk', desc: 'A machine that lost an argument with the rift.', hp: 58, dmg: 11, speed: 4.6, r: 0.8, range: 1.8, atkCd: 1.2, windup: 0.35, ai: 'melee', cost: 2.2, minLevel: 10, armor: 15, dt: 'kin', drops: { fer: 1.4, cop: 0.6 }, xp: 2.4, weak: 'bio' },
  { id: 'gunner', name: 'Husk Gunner', faction: 'husk', desc: 'Remembers only how to aim.', hp: 54, dmg: 5, speed: 4, r: 0.8, range: 11.5, atkCd: 1.9, windup: 0.45, ai: 'ranged', cost: 3.4, minLevel: 10, armor: 10, dt: 'kin', drops: { fer: 1, cop: 1, xen: 0.05 }, xp: 3.4, weak: 'arc' },
  { id: 'lancer', name: 'Lancer', faction: 'husk', desc: 'Lowers its head, draws a line, follows it.', hp: 150, dmg: 32, speed: 5, r: 1.1, range: 12, atkCd: 4.4, windup: 0.95, ai: 'charge', cost: 7, minLevel: 11, armor: 30, dt: 'kin', drops: { fer: 3, xen: 0.3, tit: 0.4 }, xp: 7, weak: 'cryo', carcass: true },
  { id: 'siphon', name: 'Siphon', faction: 'husk', desc: 'Drinks your energy through a very long straw.', hp: 90, dmg: 5, speed: 4.4, r: 0.9, range: 9, atkCd: 0.5, windup: 0.1, ai: 'drain', cost: 6, minLevel: 12, flying: true, dt: 'arc', drops: { cop: 2, xen: 0.35 }, xp: 6, weak: 'kin' },
  { id: 'warden', name: 'Warden', faction: 'husk', desc: 'Its front is invulnerable. Its back is not.', hp: 190, dmg: 20, speed: 3.6, r: 1.25, range: 2.4, atkCd: 1.7, windup: 0.5, ai: 'melee', cost: 9, minLevel: 13, armor: 25, frontShield: 0.85, dt: 'arc', drops: { fer: 4, tit: 0.8, xen: 0.4 }, xp: 9, weak: 'bio', carcass: true },
  { id: 'bombard', name: 'Bombard', faction: 'husk', desc: 'Stand still and it will find you.', hp: 170, dmg: 38, speed: 2.8, r: 1.4, range: 20, atkCd: 4.6, windup: 1.3, ai: 'artillery', cost: 12, minLevel: 14, armor: 25, dt: 'therm', drops: { fer: 4, emb: 0.3, xen: 0.6 }, xp: 12, weak: 'cryo', carcass: true },
];
export const ENEMIES: Record<string, EnemyDef> = Object.fromEntries(E.map((e) => [e.id, e]));
export const ENEMY_LIST = E;

export type BossPattern = 'slam' | 'radial' | 'spiral' | 'charge' | 'burrow' | 'summon' | 'rain' | 'sweep' | 'rings' | 'cone' | 'prison' | 'blinkstorm' | 'pulse' | 'wall';
export interface BossDef {
  id: string; name: string; title: string; region: string; faction: EnemyDef['faction']; hp: number; dmg: number; speed: number; r: number; armor: number;
  dt: EnemyDef['dt']; weak: EnemyDef['dt']; phases: { at: number; patterns: BossPattern[]; rate: number }[]; minions: string[]; intro: string; drops: Partial<Record<Mat, number>>;
}
const b = (d: BossDef) => d;
export const BOSSES: Record<string, BossDef> = Object.fromEntries([
  b({ id: 'maw', name: 'Karrak', title: 'The Maw Below', region: 'rust', faction: 'brood', hp: 2600, dmg: 24, speed: 4.6, r: 3.2, armor: 20, dt: 'kin', weak: 'therm', minions: ['skitter', 'spitter'],
    phases: [{ at: 1, patterns: ['cone', 'burrow', 'slam'], rate: 3.2 }, { at: 0.6, patterns: ['burrow', 'summon', 'charge', 'cone'], rate: 2.7 }, { at: 0.3, patterns: ['burrow', 'rings', 'charge', 'summon'], rate: 2.1 }],
    intro: 'Ground sensors are going flat one by one. Something is swimming.', drops: { chi: 60, sin: 14, tit: 24 } }),
  b({ id: 'queen', name: 'Ysh', title: 'The Broodqueen', region: 'mire', faction: 'brood', hp: 3000, dmg: 22, speed: 3, r: 3.4, armor: 25, dt: 'bio', weak: 'cryo', minions: ['skitter', 'burster', 'stalker'],
    phases: [{ at: 1, patterns: ['summon', 'rain', 'cone'], rate: 3.3 }, { at: 0.65, patterns: ['summon', 'radial', 'rain', 'slam'], rate: 2.7 }, { at: 0.3, patterns: ['summon', 'spiral', 'charge', 'rain'], rate: 2.2 }],
    intro: 'The whole mire is one nest. She is the reason.', drops: { chi: 80, ich: 100, sin: 22 } }),
  b({ id: 'prism', name: 'Aurelith', title: 'The Prism Cantor', region: 'glass', faction: 'choir', hp: 3100, dmg: 21, speed: 3.6, r: 2.8, armor: 30, dt: 'void', weak: 'kin', minions: ['wisp', 'acolyte'],
    phases: [{ at: 1, patterns: ['radial', 'sweep', 'prison'], rate: 3.1 }, { at: 0.6, patterns: ['spiral', 'sweep', 'blinkstorm', 'summon'], rate: 2.6 }, { at: 0.3, patterns: ['spiral', 'rings', 'sweep', 'prison'], rate: 2 }],
    intro: 'It is singing on every radio channel at once. It is very good.', drops: { psi: 16, lum: 70, rif: 8 } }),
  b({ id: 'winter', name: 'Old Winter', title: 'Warden of the Shelf', region: 'frost', faction: 'husk', hp: 3700, dmg: 26, speed: 3.4, r: 3.5, armor: 55, dt: 'cryo', weak: 'therm', minions: ['husk', 'warden'],
    phases: [{ at: 1, patterns: ['slam', 'wall', 'charge'], rate: 3.2 }, { at: 0.6, patterns: ['rings', 'wall', 'summon', 'rain'], rate: 2.7 }, { at: 0.3, patterns: ['rings', 'charge', 'slam', 'radial', 'wall'], rate: 2.1 }],
    intro: 'We built it to guard the shelf. It still thinks that is what it is doing.', drops: { cry: 40, tit: 80, xen: 12 } }),
  b({ id: 'saint', name: 'Furnace Saint', title: 'Mother of Husks', region: 'ember', faction: 'husk', hp: 4000, dmg: 28, speed: 3.8, r: 3.3, armor: 50, dt: 'therm', weak: 'cryo', minions: ['husk', 'gunner', 'lancer'],
    phases: [{ at: 1, patterns: ['rain', 'cone', 'charge'], rate: 3 }, { at: 0.6, patterns: ['sweep', 'rain', 'summon', 'rings'], rate: 2.5 }, { at: 0.3, patterns: ['spiral', 'sweep', 'charge', 'rain'], rate: 1.9 }],
    intro: 'Every machine we ever lost went to her. She has been busy.', drops: { emb: 40, xen: 24, tit: 60 } }),
  b({ id: 'sovereign', name: 'The Sovereign', title: 'That Which Opens', region: 'hollow', faction: 'choir', hp: 5200, dmg: 30, speed: 4, r: 3.6, armor: 45, dt: 'void', weak: 'arc', minions: ['blinkfiend', 'acolyte', 'stalker'],
    phases: [{ at: 1, patterns: ['radial', 'blinkstorm', 'sweep'], rate: 2.9 }, { at: 0.75, patterns: ['prison', 'rings', 'summon', 'rain'], rate: 2.5 }, { at: 0.5, patterns: ['spiral', 'sweep', 'burrow', 'wall'], rate: 2.1 }, { at: 0.25, patterns: ['spiral', 'rings', 'blinkstorm', 'prison', 'sweep'], rate: 1.7 }],
    intro: 'This is where they come from. There is only one of it. It is enough.', drops: { vgl: 36, rif: 36, psi: 26 } }),
].map((x) => [x.id, x]));

export interface AffixDef { id: string; name: string; color: string; desc: string }
export const ELITE_AFFIXES: AffixDef[] = [
  { id: 'swift', name: 'Swift', color: '#ffe27a', desc: 'Moves and attacks 40% faster.' },
  { id: 'plated', name: 'Plated', color: '#a9c2cf', desc: 'Heavy extra armor.' },
  { id: 'vampiric', name: 'Vampiric', color: '#ff4d6d', desc: 'Heals from damage it deals.' },
  { id: 'volatile', name: 'Volatile', color: '#ff7a3c', desc: 'Explodes on death.' },
  { id: 'splitting', name: 'Splitting', color: '#7de06b', desc: 'Breaks into smaller aliens.' },
  { id: 'shielded', name: 'Shielded', color: '#6db7ff', desc: 'Regenerating shield.' },
  { id: 'frigid', name: 'Frigid', color: '#8fe3ff', desc: 'Chills you with every hit.' },
  { id: 'arcing', name: 'Arcing', color: '#b7a5ff', desc: 'Periodically discharges lightning.' },
  { id: 'herald', name: 'Herald', color: '#f07bd8', desc: 'Calls reinforcements.' },
  { id: 'colossal', name: 'Colossal', color: '#c7bda8', desc: 'Huge, slow, enormous hull.' },
];
export const AFFIX = Object.fromEntries(ELITE_AFFIXES.map((a) => [a.id, a])) as Record<string, AffixDef>;
