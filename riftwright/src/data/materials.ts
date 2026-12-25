import type { Cost, Mat } from './types';

export interface MatDef { id: Mat; name: string; tier: number; source: string; color: string; icon: string; value: number; alien?: boolean }
const m = (id: Mat, name: string, tier: number, value: number, color: string, icon: string, source: string, alien = false): MatDef =>
  ({ id, name, tier, value, color, icon, source, alien });

export const MATS: Record<Mat, MatDef> = {
  fer: m('fer', 'Ferrite', 1, 1, '#c7bda8', 'ore', 'Mined almost anywhere. Husk wreckage.'),
  cop: m('cop', 'Copperline', 1, 1.2, '#e08a4a', 'wire-coil', 'Mined in the Rust Flats and the Mire.'),
  res: m('res', 'Bog Resin', 1, 1.4, '#9bbf4d', 'amber-mosquito', 'Tapped in the Verdigris Mire.'),
  tit: m('tit', 'Titanite', 2, 3, '#a9c2cf', 'metal-bar', 'Mined in the Glasslands and Hoarfrost Shelf.'),
  lum: m('lum', 'Lumen Crystal', 2, 3.5, '#ffe27a', 'crystal-growth', 'Cut from the Glasslands.'),
  cry: m('cry', 'Cryolite', 3, 5, '#8fe3ff', 'ice-cube', 'Mined on the Hoarfrost Shelf.'),
  emb: m('emb', 'Emberite', 3, 6, '#ff7a3c', 'lava', 'Mined in the Cinder Reach.'),
  vgl: m('vgl', 'Voidglass', 4, 12, '#c18bff', 'crystal-shine', 'Only found inside the Hollow.'),
  chi: m('chi', 'Chitin', 1, 1, '#b58f6a', 'beetle-shell', 'Carved from Brood limbs.', true),
  ich: m('ich', 'Ichor', 1, 1.3, '#7de06b', 'vial', 'Drained from anything the rifts spit out.', true),
  sin: m('sin', 'Sinew', 2, 3, '#e87f7f', 'dna1', 'Pulled from large Brood and elites.', true),
  psi: m('psi', 'Psi Node', 3, 6, '#f07bd8', 'brain', 'Recovered from the Choir.', true),
  rif: m('rif', 'Rift Shard', 3, 6, '#a779ff', 'portal', 'Left behind when a portal is destroyed.', true),
  xen: m('xen', 'Xenotech', 3, 7, '#5fe0c5', 'circuitry', 'Stripped from Husks and alien caches.', true),
  apx: m('apx', 'Apex Heart', 4, 40, '#ff4d6d', 'hearts', 'Cut out of a rift boss.', true),
};
export const MAT_IDS = Object.keys(MATS) as Mat[];

/** "fer40 cop20" -> { fer: 40, cop: 20 } */
export const cost = (s: string): Cost => {
  const c: Cost = {};
  for (const t of s.split(' ')) { const r = /^([a-z]{3})(\d+)$/.exec(t); if (!r || !(r[1] in MATS)) throw new Error('bad cost ' + s); c[r[1] as Mat] = +r[2]; }
  return c;
};
export const costValue = (c: Cost) => MAT_IDS.reduce((s, k) => s + (c[k] ?? 0) * MATS[k].value, 0);
export const scaleCost = (c: Cost, f: number, only?: (m: Mat) => boolean): Cost => {
  const o: Cost = {};
  for (const k of MAT_IDS) if (c[k] && (!only || only(k))) { const n = Math.round(c[k]! * f); if (n > 0) o[k] = n; }
  return o;
};
export const addCost = (a: Cost, b: Cost): Cost => { const o = { ...a }; for (const k of MAT_IDS) if (b[k]) o[k] = (o[k] ?? 0) + b[k]!; return o; };
export const canPay = (have: Cost, c: Cost) => MAT_IDS.every((k) => (have[k] ?? 0) >= (c[k] ?? 0));
