import type { Mat } from './types';

export interface Region {
  id: string; name: string; blurb: string; level: number; boss: string; factions: Record<string, number>;
  ores: Partial<Record<Mat, number>>; hazard: 'dust' | 'acid' | 'crystal' | 'ice' | 'lava' | 'void'; hazardText: string;
  pal: { ground: string; ground2: string; rock: string; rock2: string; accent: string; fog: string; sky: string; sun: string; hemi: string };
  prop: 'spire' | 'fungus' | 'crystal' | 'ice' | 'basalt' | 'shard'; map: [number, number];
}
export const REGIONS: Region[] = [
  { id: 'rust', name: 'The Rust Flats', level: 1, boss: 'maw', factions: { brood: 1 }, ores: { fer: 5, cop: 4, tit: 0.7 }, hazard: 'dust', map: [21, 63],
    blurb: 'Old mining country. The first rifts opened over the first mines.', hazardText: 'Dust storms cut attack range for a few seconds.',
    pal: { ground: '#7a5640', ground2: '#a98a62', rock: '#7a4630', rock2: '#d9a066', accent: '#f2b622', fog: '#c98f5c', sky: '#e8b983', sun: '#ffe0b0', hemi: '#b98a68' }, prop: 'spire' },
  { id: 'mire', name: 'Verdigris Mire', level: 5, boss: 'queen', factions: { brood: 1 }, ores: { res: 5, cop: 4, fer: 2, tit: 0.8 }, hazard: 'acid', map: [37, 35],
    blurb: 'Copper swamp. Everything here is green, including the parts that should not be.', hazardText: 'Acid pools burn anything standing in them.',
    pal: { ground: '#2f4a3a', ground2: '#5b7d4a', rock: '#3a5148', rock2: '#7fa679', accent: '#c6e05a', fog: '#54755f', sky: '#8fb08c', sun: '#e9f2c0', hemi: '#6d9480' }, prop: 'fungus' },
  { id: 'glass', name: 'The Glasslands', level: 10, boss: 'prism', factions: { choir: 1, brood: 0.25 }, ores: { lum: 5, tit: 3, fer: 1.5 }, hazard: 'crystal', map: [55, 60],
    blurb: 'Sand fused into sheets and spires by something passing overhead.', hazardText: 'Resonant crystals explode when damaged. Use them.',
    pal: { ground: '#4a4a78', ground2: '#7d73a8', rock: '#5a5792', rock2: '#c9b8f0', accent: '#ffe27a', fog: '#7f78ad', sky: '#bcaee0', sun: '#fff0d8', hemi: '#8e86c9' }, prop: 'crystal' },
  { id: 'frost', name: 'Hoarfrost Shelf', level: 16, boss: 'winter', factions: { husk: 1, choir: 0.3 }, ores: { cry: 4, tit: 4.5, fer: 2 }, hazard: 'ice', map: [70, 25],
    blurb: 'A glacier with a garrison under it. The garrison is still on duty.', hazardText: 'Ice sheets send you sliding. Whiteouts roll through.',
    pal: { ground: '#9db7c9', ground2: '#dfeaf0', rock: '#6f8ea6', rock2: '#f2f8fb', accent: '#8fe3ff', fog: '#b4cad8', sky: '#dbe8f0', sun: '#fff6ea', hemi: '#a9c4d8' }, prop: 'ice' },
  { id: 'ember', name: 'Cinder Reach', level: 22, boss: 'saint', factions: { husk: 1, brood: 0.3 }, ores: { emb: 4, xen: 0.6, tit: 3, fer: 3 }, hazard: 'lava', map: [82, 58],
    blurb: 'The old foundry belt. Still running, for somebody else.', hazardText: 'Vents erupt after a short warning.',
    pal: { ground: '#2b2422', ground2: '#4d3a33', rock: '#1f1b1b', rock2: '#5e4740', accent: '#ff7a3c', fog: '#4a2f28', sky: '#7a4433', sun: '#ffb98a', hemi: '#6b4038' }, prop: 'basalt' },
  { id: 'hollow', name: 'The Hollow', level: 28, boss: 'sovereign', factions: { choir: 1, husk: 0.7, brood: 0.7 }, ores: { vgl: 3, rif: 0.8, lum: 2, emb: 1.2, cry: 1.2 }, hazard: 'void', map: [55, 86],
    blurb: 'Not a place on the planet so much as a hole in it.', hazardText: 'Gravity tears pull everything toward them.',
    pal: { ground: '#1d1730', ground2: '#3a2b58', rock: '#2a2144', rock2: '#7b5bb0', accent: '#c18bff', fog: '#2a1f45', sky: '#4b3578', sun: '#d9c4ff', hemi: '#5b4690' }, prop: 'shard' },
];
export const REGION = Object.fromEntries(REGIONS.map((r) => [r.id, r])) as Record<string, Region>;

export type MissionType = 'holdout' | 'rupture' | 'harvest' | 'frontline' | 'escort' | 'hunt' | 'boss' | 'gauntlet';
export const MISSIONS: Record<MissionType, { name: string; icon: string; brief: string; tip: string }> = {
  holdout: { name: 'Hold the Line', icon: 'siege-tower', brief: 'Defend the relay through every wave.', tip: 'If the relay falls, the mission fails and you retreat with less.' },
  rupture: { name: 'Seal the Rifts', icon: 'portal', brief: 'Destroy every open portal.', tip: 'Portals keep spawning aliens until they die. They drop Rift Shards.' },
  harvest: { name: 'Strip Mine', icon: 'mine-wagon', brief: 'Fill the ore quota, then reach the dropship.', tip: 'You can stay past the quota. The aliens notice.' },
  frontline: { name: 'Frontline', icon: 'crossed-swords', brief: 'Push the lanes with the militia and break the Rift Heart.', tip: 'Towers hit hard. Let the militia take the first shots.' },
  escort: { name: 'Crawler Run', icon: 'mine-truck', brief: 'Escort the ore crawler across the map.', tip: 'The crawler stops when aliens are close to it.' },
  hunt: { name: 'Champion Hunt', icon: 'crossed-axes', brief: 'Find and kill the marked champions.', tip: 'Champions wait for you. Clear their escort first, or do not.' },
  boss: { name: 'Apex Rift', icon: 'daemon-skull', brief: 'Kill what comes through.', tip: 'Every attack is drawn on the ground before it lands.' },
  gauntlet: { name: 'Gauntlet', icon: 'infinity', brief: 'Endless waves. See how far you get.', tip: 'You can leave whenever you want. You will not want to.' },
};

export const WAVE_PATTERNS = {
  tide: { name: 'Tide', text: 'One rift, a lot of legs.' },
  pincer: { name: 'Pincer', text: 'Two rifts on opposite sides.' },
  encircle: { name: 'Encirclement', text: 'Small rifts all around you.' },
  siege: { name: 'Siege Line', text: 'Armor in front, artillery behind.' },
  ambush: { name: 'Ambush', text: 'They are coming through right here.' },
  vanguard: { name: 'Vanguard', text: 'A champion and its escort.' },
  airraid: { name: 'Air Raid', text: 'Look up.' },
  drip: { name: 'Bleed', text: 'A slow, steady leak.' },
} as const;
export type WavePattern = keyof typeof WAVE_PATTERNS;

export interface Mutator { id: string; name: string; icon: string; desc: string; reward: number }
export const MUTATORS: Mutator[] = [
  { id: 'frenzy', name: 'Frenzy', icon: 'enrage', desc: 'Aliens move and attack 20% faster.', reward: 0.15 },
  { id: 'thick', name: 'Thick Hide', icon: 'beetle-shell', desc: 'Aliens have 35% more hull.', reward: 0.15 },
  { id: 'volatile', name: 'Volatile', icon: 'mine-explosion', desc: 'Every alien leaves a delayed blast.', reward: 0.15 },
  { id: 'vanguard', name: 'Vanguards', icon: 'crowned-skull', desc: 'Twice as many champions.', reward: 0.2 },
  { id: 'lean', name: 'Lean Season', icon: 'ore', desc: 'Half the ore, but double alien salvage.', reward: 0.1 },
  { id: 'brownout', name: 'Brownout', icon: 'battery-pack', desc: 'Energy regenerates 35% slower.', reward: 0.15 },
  { id: 'corrosive', name: 'Acid Rain', icon: 'acid', desc: 'Your parts slowly lose integrity in battle.', reward: 0.2 },
  { id: 'sharp', name: 'Sharp Edges', icon: 'claw-slashes', desc: 'Aliens deal 30% more damage.', reward: 0.2 },
  { id: 'brittle', name: 'Brittle Welds', icon: 'shattered-heart', desc: 'Your parts have 30% less integrity.', reward: 0.15 },
  { id: 'surge', name: 'Rift Surge', icon: 'portal', desc: '30% more aliens per wave.', reward: 0.2 },
  { id: 'fog', name: 'Static Fog', icon: 'radar-dish', desc: 'Weapon range is reduced by 20%.', reward: 0.15 },
  { id: 'twin', name: 'Double Header', icon: 'daemon-skull', desc: 'Bosses arrive with a champion escort.', reward: 0.15 },
  { id: 'meteors', name: 'Falling Sky', icon: 'meteor-impact', desc: 'Debris falls at random. It hits everyone.', reward: 0.15 },
  { id: 'leeching', name: 'Leeching Swarm', icon: 'vampire-dracula', desc: 'Aliens repair themselves for half the damage they deal.', reward: 0.15 },
];
export const MUTATOR = Object.fromEntries(MUTATORS.map((m) => [m.id, m])) as Record<string, Mutator>;
