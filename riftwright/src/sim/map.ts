import { RNG, TAU } from '../core/util';
import type { Mat } from '../data/types';
import type { MissionType, Region } from '../data/world';

export const HALF = 72; // playable half extent
export const GRID = HALF * 2;
export interface Obstacle { x: number; z: number; r: number; h: number; v: number; rot: number }
export interface Ore { id: number; x: number; z: number; mat: Mat; amount: number; max: number; kind: 'ore' | 'carcass' | 'cache'; r: number; life?: number; loot?: Partial<Record<Mat, number>>; prog: number; v: number }
export interface Hazard { x: number; z: number; r: number; t: number; kind: Region['hazard']; phase: number }
export interface GameMap { obstacles: Obstacle[]; ores: Ore[]; hazards: Hazard[]; blocked: Uint8Array; pocket: Uint8Array; start: { x: number; z: number }; lanes: { x: number; z: number }[][]; path: { x: number; z: number }[]; spots: { x: number; z: number }[]; seed: number }

export const cell = (x: number, z: number) => {
  const cx = Math.max(0, Math.min(GRID - 1, Math.floor(x + HALF))), cz = Math.max(0, Math.min(GRID - 1, Math.floor(z + HALF)));
  return cz * GRID + cx;
};
const segDist = (px: number, pz: number, ax: number, az: number, bx: number, bz: number) => {
  const dx = bx - ax, dz = bz - az; const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
};

export function makeMap(seed: number, type: MissionType, reg: Region, mainMat: Mat, oreMult: number): GameMap {
  const r = new RNG(seed); const obstacles: Obstacle[] = []; const ores: Ore[] = []; const hazards: Hazard[] = [];
  let start = { x: 0, z: 10 }; const lanes: GameMap['lanes'] = []; let path: GameMap['path'] = []; const spots: GameMap['spots'] = [];
  const keep: { x: number; z: number; r: number }[] = [];
  if (type === 'frontline') {
    start = { x: 0, z: 54 };
    for (const s of [-1, 1]) lanes.push([{ x: s * 8, z: 56 }, { x: s * 30, z: 38 }, { x: s * 36, z: 0 }, { x: s * 30, z: -38 }, { x: s * 8, z: -56 }]);
    keep.push({ x: 0, z: 56, r: 13 }, { x: 0, z: -56, r: 13 });
  } else if (type === 'escort') {
    const y0 = r.range(-30, 30), y1 = r.range(-34, 34), y2 = r.range(-34, 34), y3 = r.range(-30, 30);
    path = [{ x: -60, z: y0 }, { x: -22, z: y1 }, { x: 20, z: y2 }, { x: 60, z: y3 }]; start = { x: -56, z: y0 + 5 };
  } else if (type === 'rupture' || type === 'hunt') {
    start = { x: 0, z: 0 }; const n = 4, a0 = r.range(0, TAU);
    for (let i = 0; i < n; i++) { const a = a0 + (i / n) * TAU + r.range(-0.25, 0.25); const d = r.range(40, 54); spots.push({ x: Math.cos(a) * d, z: Math.sin(a) * d }); }
    for (const s of spots) keep.push({ ...s, r: 9 });
  } else if (type === 'boss') keep.push({ x: 0, z: 0, r: 34 });
  keep.push({ ...start, r: 10 }, { x: 0, z: 0, r: type === 'boss' ? 34 : 11 });

  const clear = (x: number, z: number, rad: number) => {
    if (Math.abs(x) + rad > HALF - 3 || Math.abs(z) + rad > HALF - 3) return false;
    for (const k of keep) if (Math.hypot(k.x - x, k.z - z) < k.r + rad) return false;
    for (const L of lanes) for (let i = 1; i < L.length; i++) if (segDist(x, z, L[i - 1].x, L[i - 1].z, L[i].x, L[i].z) < 7 + rad) return false;
    for (let i = 1; i < path.length; i++) if (segDist(x, z, path[i - 1].x, path[i - 1].z, path[i].x, path[i].z) < 6 + rad) return false;
    return true;
  };
  // Rock formations: a few ridges, then loose boulders.
  const ridges = type === 'boss' ? 5 : 15;
  for (let i = 0; i < ridges; i++) {
    let x = r.range(-62, 62), z = r.range(-62, 62), a = r.range(0, TAU);
    for (let j = 0, n = r.int(3, 6); j < n; j++) {
      const rad = r.range(1.6, 3.6); if (clear(x, z, rad + 0.5)) obstacles.push({ x, z, r: rad, h: rad * r.range(1.1, 2.2), v: r.int(0, 3), rot: r.range(0, TAU) });
      a += r.range(-0.6, 0.6); x += Math.cos(a) * rad * 1.5; z += Math.sin(a) * rad * 1.5;
    }
  }
  for (let i = 0; i < 26; i++) { const x = r.range(-66, 66), z = r.range(-66, 66), rad = r.range(0.8, 1.7); if (clear(x, z, rad + 1)) obstacles.push({ x, z, r: rad, h: rad * r.range(0.9, 1.6), v: r.int(0, 3), rot: r.range(0, TAU) }); }

  const free = (rad: number, minCenter = 12): { x: number; z: number } => {
    for (let k = 0; k < 200; k++) { const x = r.range(-62, 62), z = r.range(-62, 62); if (Math.hypot(x - start.x, z - start.z) < minCenter) continue;
      if (obstacles.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + rad + 0.6) && ores.every((o) => Math.hypot(o.x - x, o.z - z) > 7)) return { x, z }; }
    return { x: r.range(-20, 20), z: r.range(-20, 20) };
  };
  let id = 1;
  const n = type === 'boss' ? 4 : type === 'harvest' ? 14 : 10;
  const mats = Object.keys(reg.ores) as Mat[];
  for (let i = 0; i < n; i++) {
    const mat = i < Math.ceil(n * 0.45) ? mainMat : r.weighted(mats, (m) => reg.ores[m]!);
    const p = free(1.6, i < 2 ? 8 : 12); const rareCut = { fer: 1, cop: 0.9, res: 0.85, tit: 0.5, lum: 0.5, cry: 0.34, emb: 0.3, vgl: 0.2, rif: 0.16, xen: 0.15 }[mat as string] ?? 0.4;
    const amount = Math.max(3, Math.round(r.range(16, 26) * rareCut * oreMult));
    ores.push({ id: id++, ...p, mat, amount, max: amount, kind: 'ore', r: 1.5, prog: 0, v: r.int(0, 3) });
  }
  if (type !== 'boss') for (let i = 0; i < 2; i++) { const p = free(1.6, 28); ores.push({ id: id++, ...p, mat: 'xen', amount: 1, max: 1, kind: 'cache', r: 1.4, prog: 0, v: 0 }); }

  const hz = { dust: 0, acid: 11, crystal: 12, ice: 8, lava: 11, void: 6 }[reg.hazard];
  for (let i = 0; i < hz; i++) { const p = free(2, 12); hazards.push({ ...p, r: reg.hazard === 'ice' ? r.range(4, 7) : reg.hazard === 'crystal' ? 1.1 : r.range(2.4, 4.4), t: r.range(0, 9), kind: reg.hazard, phase: r.next() }); }

  const blocked = new Uint8Array(GRID * GRID), pocket = new Uint8Array(GRID * GRID);
  const raster = () => {
    blocked.fill(0);
    for (let cz = 0; cz < GRID; cz++) for (let cx = 0; cx < GRID; cx++) {
      const x = cx - HALF + 0.5, z = cz - HALF + 0.5;
      if (cx < 2 || cz < 2 || cx > GRID - 3 || cz > GRID - 3) { blocked[cz * GRID + cx] = 1; continue; }
      for (const o of obstacles) if (Math.hypot(o.x - x, o.z - z) < o.r + 1.15) { blocked[cz * GRID + cx] = 1; break; }
    }
  };
  const map: GameMap = { obstacles, ores, hazards, blocked, pocket, start, lanes, path, spots, seed };
  // Everything worth walking to must be reachable: carve until it is, then seal leftover pockets.
  const flood = new FlowField(); const poi = [...ores, ...spots, ...path];
  for (let k = 0; k < 40; k++) {
    raster(); flood.compute(map, start.x, start.z);
    const lost = poi.find((q) => { const c = cell(q.x, q.z); for (const d of [0, 1, -1, GRID, -GRID, 2, -2, 2 * GRID, -2 * GRID]) if (flood.d[c + d] < 1e8) return false; return true; });
    if (!lost || !obstacles.length) break;
    let bi = 0; obstacles.forEach((o, i) => { if (Math.hypot(o.x - lost.x, o.z - lost.z) < Math.hypot(obstacles[bi].x - lost.x, obstacles[bi].z - lost.z)) bi = i; }); obstacles.splice(bi, 1);
  }
  for (let i = 0; i < blocked.length; i++) if (!blocked[i] && flood.d[i] > 1e8) blocked[i] = pocket[i] = 1;
  return map;
}

/** Distance field from a goal; units walk downhill. */
export class FlowField {
  d = new Float32Array(GRID * GRID);
  private q = new Int32Array(GRID * GRID * 2);
  compute(map: GameMap, x: number, z: number) {
    const { d, q } = this; d.fill(1e9); let h = 0, t = 0; const N = GRID * GRID * 2;
    let s = cell(x, z);
    if (map.blocked[s]) { let best = s, bd = 1e9; const sx = s % GRID, sz = (s / GRID) | 0; for (let dz = -9; dz <= 9; dz++) for (let dx = -9; dx <= 9; dx++) { const cx = sx + dx, cz = sz + dz; if (cx < 0 || cz < 0 || cx >= GRID || cz >= GRID) continue; const c = cz * GRID + cx; const dd = dx * dx + dz * dz; if (!map.blocked[c] && dd < bd) { bd = dd; best = c; } } s = best; }
    d[s] = 0; q[t++] = s;
    while (h !== t) {
      const c = q[h]; h = (h + 1) % N; const cx = c % GRID, cz = (c / GRID) | 0, dc = d[c];
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue; const nx = cx + dx, nz = cz + dz; if (nx < 0 || nz < 0 || nx >= GRID || nz >= GRID) continue;
        const nc = nz * GRID + nx; if (map.blocked[nc]) continue;
        if (dx && dz && (map.blocked[cz * GRID + nx] || map.blocked[nz * GRID + cx])) continue;
        const nd = dc + (dx && dz ? 1.414 : 1);
        if (nd < d[nc] - 0.01) { d[nc] = nd; q[t] = nc; t = (t + 1) % N; }
      }
    }
  }
  /** Nearest open cell, for units that ended up somewhere they should not be. */
  escape(map: GameMap, x: number, z: number, out: { x: number; z: number }) { const c = cell(x, z), sx = c % GRID, sz = (c / GRID) | 0; let bd = 1e9; for (let dz = -9; dz <= 9; dz++) for (let dx = -9; dx <= 9; dx++) { const cx = sx + dx, cz = sz + dz; if (cx < 0 || cz < 0 || cx >= GRID || cz >= GRID || map.blocked[cz * GRID + cx]) continue; const dd = dx * dx + dz * dz; if (dd < bd && dd > 0) { bd = dd; out.x = dx; out.z = dz; } } if (bd > 1e8) return false; const l = Math.hypot(out.x, out.z); out.x /= l; out.z /= l; return true; }
  /** Steering direction at a point; returns false when no information is available. */
  dir(map: GameMap, x: number, z: number, out: { x: number; z: number }) {
    const c = cell(x, z), cx = c % GRID, cz = (c / GRID) | 0; let best = this.d[c], bx = 0, bz = 0;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dz) continue; const nx = cx + dx, nz = cz + dz; if (nx < 0 || nz < 0 || nx >= GRID || nz >= GRID) continue;
      const nc = nz * GRID + nx; if (dx && dz && (map.blocked[cz * GRID + nx] || map.blocked[nz * GRID + cx])) continue;
      if (this.d[nc] < best) { best = this.d[nc]; bx = nx - HALF + 0.5 - x; bz = nz - HALF + 0.5 - z; }
    }
    const l = Math.hypot(bx, bz); if (l < 1e-4 || best > 1e8) return false; out.x = bx / l; out.z = bz / l; return true;
  }
}
export function lineClear(map: GameMap, ax: number, az: number, bx: number, bz: number) {
  const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.7);
  for (let i = 0; i <= n; i++) { const t = n ? i / n : 0; if (map.blocked[cell(ax + (bx - ax) * t, az + (bz - az) * t)]) return false; }
  return true;
}
