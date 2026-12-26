import type { Cost, Mat, Tag } from './types';

export interface MatDef { id: Mat; name: string; color: string; icon: string; source: string }
export const MATS: Record<Mat, MatDef> = {
  scrap: { id: 'scrap', name: 'Scrap', color: '#c7bda8', icon: 'metal-bar', source: 'Dropped by almost everything. Most of any mech is scrap that got lucky.' },
  bio: { id: 'bio', name: 'Biomass', color: '#7de06b', icon: 'dna1', source: 'Taken from Brood. Best found on the farms, in the jungle and in the Hollow.' },
  crystal: { id: 'crystal', name: 'Crystal', color: '#ffe27a', icon: 'crystal-growth', source: 'Carried by elites from the jungle onward.' },
  shard: { id: 'shard', name: 'Rift shard', color: '#a779ff', icon: 'crystal-shine', source: 'Left by elites and quests, from the foundry onward.' },
  apex: { id: 'apex', name: 'Apex heart', color: '#ff4d6d', icon: 'hearts', source: 'Cut out of a boss. One each.' },
};
export const MAT_IDS = Object.keys(MATS) as Mat[];
const LIVING: Tag[] = ['hive', 'grave', 'brawl', 'shift'];
/** Everything of a tier costs the same kind of money, so prices can be learned once. */
export const tierCost = (tier: number, tag: Tag, k = 1): Cost => {
  const second: Mat = LIVING.includes(tag) ? 'bio' : 'crystal'; const c: Cost[] = [{}, { scrap: 40 }, { scrap: 90, [second]: 30 }, { scrap: 160, [second]: 60, shard: 15 }, { scrap: 260, [second]: 100, shard: 40, apex: 1 }];
  return scale(c[tier], k);
};
/** Hearts are never split: half a price or more takes the whole one, less takes none. */
export const scale = (c: Cost, k: number): Cost => Object.fromEntries(MAT_IDS.filter((m) => c[m] && (m !== 'apex' || k >= 0.5)).map((m) => [m, m === 'apex' ? c[m]! : Math.max(1, Math.round(c[m]! * k))])) as Cost;
export const addCost = (a: Cost, b: Cost): Cost => { const o = { ...a }; for (const m of MAT_IDS) if (b[m]) o[m] = (o[m] ?? 0) + b[m]!; return o; };
export const canPay = (have: Cost, c: Cost) => MAT_IDS.every((m) => (have[m] ?? 0) >= (c[m] ?? 0));
export const isFree = (c: Cost) => !MAT_IDS.some((m) => c[m]);
