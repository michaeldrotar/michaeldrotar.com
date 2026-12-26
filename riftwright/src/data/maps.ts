import type { Faction, Mat, Terrain } from './types';

export type BiomeId = 'farm' | 'mesa' | 'jungle' | 'tundra' | 'foundry' | 'station' | 'glass' | 'hollow';
export interface Biome { id: BiomeId; pal: { ground: string; ground2: string; rock: string; rock2: string; accent: string; fog: string; sky: string; sun: string; hemi: string } }
const biome = (id: BiomeId, ground: string, ground2: string, rock: string, rock2: string, accent: string, fog: string, sky: string, sun: string, hemi: string): Biome => ({ id, pal: { ground, ground2, rock, rock2, accent, fog, sky, sun, hemi } });
export const BIOMES: Record<BiomeId, Biome> = {
  farm: biome('farm', '#5d6b34', '#93894a', '#7d6f5a', '#b9a987', '#f2b622', '#b7a878', '#e9d6a0', '#ffe6b8', '#a3a070'),
  mesa: biome('mesa', '#7a5640', '#b48f5e', '#7a4630', '#d9a066', '#f2b622', '#c98f5c', '#e8b983', '#ffe0b0', '#b98a68'),
  jungle: biome('jungle', '#2f4a3a', '#5b7d4a', '#3a5148', '#7fa679', '#c6e05a', '#54755f', '#8fb08c', '#e9f2c0', '#6d9480'),
  tundra: biome('tundra', '#9db7c9', '#dfeaf0', '#6f8ea6', '#f2f8fb', '#8fe3ff', '#b4cad8', '#dbe8f0', '#fff6ea', '#a9c4d8'),
  foundry: biome('foundry', '#2b2422', '#4d3a33', '#1f1b1b', '#5e4740', '#ff7a3c', '#4a2f28', '#7a4433', '#ffb98a', '#6b4038'),
  station: biome('station', '#30363d', '#4b545e', '#23282e', '#7d8894', '#7fd0ff', '#1c232c', '#3c4b5e', '#dfeaff', '#4a5a6c'),
  glass: biome('glass', '#4a4a78', '#7d73a8', '#5a5792', '#c9b8f0', '#ffe27a', '#7f78ad', '#bcaee0', '#fff0d8', '#8e86c9'),
  hollow: biome('hollow', '#1d1730', '#3a2b58', '#2a2144', '#7b5bb0', '#c18bff', '#2a1f45', '#4b3578', '#d9c4ff', '#5b4690'),
};

export type QuestType = 'defend' | 'supplies' | 'ritual' | 'stronghold' | 'hold' | 'runner' | 'champion';
export interface MapDef {
  id: string; name: string; biome: BiomeId;
  /** What you are there to do: keep something standing, or break the enemy's hold. */
  stance: 'defend' | 'assault'; base: string; boss: string; difficulty: number;
  factions: Partial<Record<Faction, number>>; terrain: Terrain[];
  /** Portals open at once, at the start and by the end of the run. */
  portals: [number, number]; quests: QuestType[];
  /** How far the base sees for you, in metres. The farm sees everything. */
  radar: number; yields: Mat[];
  /** Chunks per side; the fixed layout, or the pool pieces are drawn from. */
  chunks: number; needs?: string;
}
export const MAPS: MapDef[] = [
  { id: 'farm', name: 'The Home Farm', biome: 'farm', stance: 'defend', base: 'Farmhouse', boss: 'maw', difficulty: 1, factions: { brood: 1 }, terrain: [], portals: [1, 1], quests: ['defend', 'supplies', 'ritual', 'champion'], radar: 999, yields: ['scrap', 'bio'], chunks: 4 },
  { id: 'mesa', name: 'The Halloway Place', biome: 'mesa', stance: 'defend', base: 'Grain store', boss: 'gorehorn', difficulty: 2, factions: { brood: 1 }, terrain: ['sand'], portals: [1, 2], quests: ['defend', 'supplies', 'ritual', 'stronghold', 'runner', 'champion'], radar: 60, yields: ['scrap', 'bio'], chunks: 5, needs: 'farm' },
  { id: 'jungle', name: 'Militia Camp Nine', biome: 'jungle', stance: 'defend', base: 'Command tent', boss: 'queen', difficulty: 3, factions: { brood: 1 }, terrain: ['mud'], portals: [1, 2], quests: ['defend', 'supplies', 'ritual', 'stronghold', 'hold', 'runner', 'champion'], radar: 45, yields: ['bio', 'crystal'], chunks: 5, needs: 'mesa' },
  { id: 'tundra', name: 'Hoarfrost Garrison', biome: 'tundra', stance: 'defend', base: 'Bunker', boss: 'winter', difficulty: 4, factions: { husk: 1, choir: 0.25 }, terrain: ['ice'], portals: [2, 3], quests: ['defend', 'supplies', 'stronghold', 'hold', 'runner', 'champion'], radar: 38, yields: ['scrap', 'crystal'], chunks: 6, needs: 'jungle' },
  { id: 'foundry', name: 'The Cinder Foundry', biome: 'foundry', stance: 'assault', base: 'Landing craft', boss: 'saint', difficulty: 5, factions: { husk: 1, brood: 0.3 }, terrain: ['lava'], portals: [2, 3], quests: ['supplies', 'ritual', 'stronghold', 'hold', 'runner', 'champion'], radar: 26, yields: ['scrap', 'shard'], chunks: 6, needs: 'tundra' },
  { id: 'station', name: 'Kestrel Station', biome: 'station', stance: 'defend', base: 'Reactor', boss: 'kestrel', difficulty: 6, factions: { husk: 1, choir: 0.6 }, terrain: ['ice'], portals: [2, 3], quests: ['defend', 'supplies', 'ritual', 'stronghold', 'hold', 'runner', 'champion'], radar: 30, yields: ['crystal', 'shard'], chunks: 6, needs: 'foundry' },
  { id: 'glass', name: 'The Singing Fields', biome: 'glass', stance: 'assault', base: 'Landing craft', boss: 'prism', difficulty: 7, factions: { choir: 1, brood: 0.3 }, terrain: ['sand'], portals: [2, 4], quests: ['supplies', 'ritual', 'stronghold', 'hold', 'runner', 'champion'], radar: 22, yields: ['crystal', 'shard'], chunks: 6, needs: 'station' },
  { id: 'hollow', name: 'The Hollow', biome: 'hollow', stance: 'assault', base: 'Landing craft', boss: 'sovereign', difficulty: 8, factions: { choir: 1, husk: 0.7, brood: 0.7 }, terrain: ['mud', 'lava'], portals: [3, 4], quests: ['ritual', 'stronghold', 'hold', 'runner', 'champion'], radar: 18, yields: ['bio', 'shard'], chunks: 7, needs: 'glass' },
];
export const MAP: Record<string, MapDef> = Object.fromEntries(MAPS.map((m) => [m.id, m]));
export const MAX_THREAT = 5;
