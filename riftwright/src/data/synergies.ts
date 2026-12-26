import type { Flags } from './types';

/** Something a part brings to a run; synergies need two of them, each with enough bonuses. */
export type Trait = 'burn' | 'chill' | 'arc' | 'corrode' | 'void' | 'blast' | 'gun' | 'melee' | 'beam' | 'drones' | 'raise' | 'shield' | 'heal' | 'mines' | 'dash' | 'form';
export const TRAIT: Record<Trait, { name: string; icon: string }> = {
  burn: { name: 'Fire', icon: 'small-fire' }, chill: { name: 'Cold', icon: 'snowflake-2' }, arc: { name: 'Lightning', icon: 'lightning-arc' }, corrode: { name: 'Acid', icon: 'acid' }, void: { name: 'Void', icon: 'black-hole-bolas' }, blast: { name: 'Explosions', icon: 'bright-explosion' }, gun: { name: 'Gun', icon: 'cannon' }, melee: { name: 'Melee', icon: 'mailed-fist' }, beam: { name: 'Beam', icon: 'laser-burst' },
  drones: { name: 'Drones or turrets', icon: 'delivery-drone' }, raise: { name: 'Raises the dead', icon: 'raise-zombie' }, shield: { name: 'Shield', icon: 'shield' }, heal: { name: 'Repair', icon: 'health-capsule' }, mines: { name: 'Mines', icon: 'land-mine' }, dash: { name: 'Movement ability', icon: 'sprint' }, form: { name: 'Shape change', icon: 'mecha-mask' },
};
/** Bonuses each of the two parts needs before the synergy can be offered. */
export const SYNERGY_NEED = 3;
export interface Synergy { id: string; name: string; icon: string; a: Trait; b: Trait; flags: Flags; known?: boolean; from: string }
const s = (id: string, name: string, icon: string, a: Trait, b: Trait, flags: Flags, from: string): Synergy => ({ id, name, icon, a, b, flags, from, known: !from });
export const SYNERGIES: Synergy[] = [
  s('thermalShock', 'Thermal Shock', 'heat-haze', 'burn', 'chill', { thermalShock: 1 }, ''),
  s('shatter', 'Shatterpoint', 'shattered-heart', 'chill', 'melee', { shatter: 1 }, ''),
  s('wildfire', 'Wildfire', 'burning-forest', 'burn', 'corrode', { wildfire: 1, plague: 1 }, ''),
  s('conduct', 'Conductor', 'electrical-socket', 'arc', 'chill', { conduct: 0.3 }, ''),
  s('retribution', 'Righteous Heat', 'winged-shield', 'shield', 'heal', { retribution: 1, shieldBurst: 1 }, ''),
  s('liveDrones', 'Live Wire', 'lightning-dissipation', 'drones', 'arc', { liveDrones: 1 }, 'hive'),
  s('corpseBoom', 'Waste Not', 'skull-crack', 'blast', 'raise', { corpseBoom: 0.25 }, 'grave'),
  s('droneLeech', 'Field Hospital', 'linked-rings', 'drones', 'heal', { droneLeech: 0.03, extraSummon: 1 }, 'aegis'),
  s('frenzy', 'Bloodrush', 'enrage', 'melee', 'burn', { frenzy: 1 }, 'brawl'),
  s('undertow', 'Undertow', 'vortex', 'void', 'blast', { undertow: 1 }, 'arcane'),
  s('splitShot', 'Crossfire', 'triple-scratches', 'gun', 'blast', { splitShot: 1 }, 'siege'),
  s('momentum', 'Hit and Run', 'running-ninja', 'melee', 'dash', { momentum: 1, dashBlast: 1 }, 'shade'),
  s('echo', 'Second Nature', 'echo-ripples', 'form', 'dash', { echo: 0.35, formSurge: 1 }, 'shift'),
  s('killZone', 'Kill Zone', 'radar-sweep', 'drones', 'mines', { killZone: 0.4, droneExplode: 1 }, 'works'),
  s('meteor', 'Guiding Star', 'falling-star', 'beam', 'blast', { meteor: 2 }, 'project'),
  s('critChain', 'Close Quarters', 'crossed-slashes', 'gun', 'melee', { critChain: 2, ambush: 0.3 }, 'project'),
];
export const SYNERGY: Record<string, Synergy> = Object.fromEntries(SYNERGIES.map((x) => [x.id, x]));
