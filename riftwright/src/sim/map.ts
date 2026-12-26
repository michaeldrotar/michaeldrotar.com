import { RNG } from '../core/util';
import { MAP, type BiomeId, type MapDef } from '../data/maps';
import type { Terrain } from '../data/types';

/** Metres per tile; a chunk is seven tiles square. */
export const TILE = 4, CHUNK = 7;
export const TERRAIN: (Terrain | '')[] = ['', 'sand', 'mud', 'ice', 'lava'];

/** Something solid. Circles have r > 0; everything else is an axis-aligned box with half extents hw and hd. */
export interface Solid {
  id: string; kind: 'wall' | 'tree' | 'fence' | 'crate' | 'rock' | 'struct';
  x: number; z: number; hw: number; hd: number; r: number; h: number; rot: number; v: number;
}
export interface Decor { id: 'crop' | 'clutter'; x: number; z: number; rot: number; s: number; v: number }
export interface Spot { x: number; z: number }
export interface GameMap {
  def: MapDef; biome: BiomeId; seed: number; n: number; half: number;
  terrain: Uint8Array; solids: Solid[]; decor: Decor[];
  portals: Spot[]; sites: Spot[]; base: Spot; baseSolid: Solid; barns: Solid[]; far: Spot;
}

/* Legend: # wall, t tree, r boulder, o crates, - | fences, c crops, ~ and = difficult ground,
   P portal site, Q quest site. Buildings start at their top-left letter and fill the x tiles:
   H base 2x2, B large 3x2, G long 2x1, S round 1x1, W tower 1x1. */
const STRUCT: Record<string, { w: number; d: number; r?: number; h: number }> = { H: { w: 2, d: 2, h: 5 }, B: { w: 3, d: 2, h: 5 }, G: { w: 2, d: 1, h: 2.6 }, S: { w: 1, d: 1, r: 1.8, h: 5.5 }, W: { w: 1, d: 1, h: 6 } };

const FARM = `
t...........##........t.....
..P..........#..........P..t
.......t....................
...ccccc.........t...cccc...
...ccccc.............cccc...
...ccccc..Q..........cccc...
.---.---...........--..--...
.....................Q......
t...Bxx...S......r........t.
....xxx.............W.......
..........--.--.............
.o.......|......|.......##..
.o.......|......|........#..
P..........Hx............P..
...........xx.o.............
.........|......|...Gx......
..#......|......|...........
..##......--.--........o....
.................t.....o....
.....Q......................
t.......cccccc.......r......
........cccccc....##.....t..
..r.....cccccc....#.........
........cccccc..........Q...
.....-----..-----...........
.##.......................#.
.#....t.........P........##.
...........................t`;
const PIECES: Record<string, string> = {
  field: '.......|.t...r.|.......|...P...|.......|.r...t.|.......', gate: '##...##|#.....#|.......|...Q...|.......|#.....#|##...##', pillars: '.......|.r.#.r.|.......|.#.P.#.|.......|.r.#.r.|.......',
  yard: '.......|.Bxx.o.|.xxx...|.......|..o..S.|.t.....|.......', patch: '.......|.~~~...|.~~~~..|..~~~~.|..~~~..|...~.t.|.......', cross: '.......|.##.##.|.#...#.|...Q...|.#...#.|.##.##.|.......',
  pen: '.-.-.-.|!.....!|.......|...P...|.......|!.....!|.-.-.-.', slope: '##.....|#...r..|.......|..t....|.......|..r...#|.....##', post: '.......|.W..-..|....o..|...Q...|..o....|..-.Gx.|.......',
  lanes: '.......|.##.##.|.......|...~...|.......|.##.##.|.......', river: '..~~...|..~~...|..~~~..|...~~..|..~~~..|..~~...|..~~...', ring: '~~...~~|~.....~|.......|...P...|.......|~.....~|~~...~~',
  grove: 't..t..t|..t....|.t...t.|.......|.t...t.|....t..|t..t..t', ruins: '#.....#|..o.S..|.......|...Q...|.......|..S.o..|#.....#', vents: '.......|.=...=.|...r...|.......|..=....|.....=.|.......',
  hall: '#######|#.....#|.......|.......|.......|#.....#|#######', block: '.......|..#.##.|.##....|....P..|.....#.|.##.##.|.......', base: '.-...-.|!.....!|..Hx.o.|..xx...|.....S.|!.....!|.-...-.',
};
const POOL: Record<BiomeId, string> = {
  farm: '', mesa: 'field field gate patch patch river pen slope post lanes ruins ring', jungle: 'grove grove grove field patch river gate cross ruins ring post', tundra: 'patch patch ring river gate cross post lanes field pillars block',
  foundry: 'vents vents block lanes gate cross yard ruins pillars post river', station: 'hall block block cross gate lanes post ruins patch ring pillars', glass: 'pillars slope patch ring field gate river cross ruins lanes', hollow: 'vents ring pillars slope gate cross ruins patch block river',
};

interface Piece { rows: string[]; structs: { k: string; x: number; z: number; w: number; d: number }[]; n: number }
const parse = (text: string): Piece => {
  const rows = text.trim().split(/\n|\|(?=[^|]*)/).filter(Boolean); const n = rows.length; const structs: Piece['structs'] = [];
  if (rows.some((r) => r.length !== n)) throw new Error('uneven map piece: ' + rows.map((r) => r.length).join());
  rows.forEach((r, z) => [...r].forEach((c, x) => { const s = STRUCT[c]; if (s) structs.push({ k: c, x: x + s.w / 2, z: z + s.d / 2, w: s.w, d: s.d }); }));
  return { rows, structs, n };
};
/** Quarter turn clockwise. */
const spin = (p: Piece): Piece => {
  const { n } = p; const turned: Record<string, string> = { '-': '!', '!': '-', '|': '-' };
  const rows = Array.from({ length: n }, (_, z) => Array.from({ length: n }, (_, x) => { const c = p.rows[n - 1 - x][z]; return turned[c] ?? c; }).join(''));
  return { rows, n, structs: p.structs.map((s) => ({ k: s.k, x: n - s.z, z: s.x, w: s.d, d: s.w })) };
};
const farmPiece = (): Piece => parse(FARM.replaceAll('|', '!'));
const PARSED = Object.fromEntries(Object.entries(PIECES).map(([k, v]) => [k, parse(v)]));

/** The farm is always the farm. Elsewhere the base is fixed and the land around it is dealt from pieces. */
export function makeMap(id: string, seed: number): GameMap {
  const def = MAP[id], r = new RNG(id === 'farm' ? 1 : seed ^ 0x51ed), biome = def.biome; const n = def.chunks * CHUNK, half = (n * TILE) / 2;
  const m: GameMap = { def, biome, seed, n, half, terrain: new Uint8Array(n * n), solids: [], decor: [], portals: [], sites: [], base: { x: 0, z: 0 }, baseSolid: null!, barns: [], far: { x: 0, z: 0 } };
  const place = (p: Piece, ox: number, oz: number, rot: number) => {
    const wx = (x: number) => (ox + x) * TILE - half, wz = (z: number) => (oz + z) * TILE - half;
    const solid = (id2: string, kind: Solid['kind'], x: number, z: number, hw: number, hd: number, rad: number, h: number, o = 0) => { const s: Solid = { id: id2, kind, x, z, hw, hd, r: rad, h, rot: o, v: r.int(0, 3) }; m.solids.push(s); return s; };
    p.rows.forEach((row, tz) => [...row].forEach((c, tx) => {
      const x = wx(tx + 0.5), z = wz(tz + 0.5);
      if (c === '#') solid('wall', 'wall', x, z, TILE / 2, TILE / 2, 0, 3);
      else if (c === 't') solid('tree', 'tree', x + r.range(-0.9, 0.9), z + r.range(-0.9, 0.9), 0, 0, 0.7, 5, r.range(0, 6));
      else if (c === 'r') solid('rock', 'rock', x + r.range(-0.4, 0.4), z + r.range(-0.4, 0.4), 0, 0, 1.5, 1.8, r.range(0, 6));
      else if (c === 'o') solid('crate', 'crate', x, z, 1, 1, 0, 1.8, 0);
      else if (c === '-') solid('fence', 'fence', x, z, TILE / 2, 0.25, 0, 1.2, 0);
      else if (c === '!') solid('fence', 'fence', x, z, 0.25, TILE / 2, 0, 1.2, 1);
      else if (c === 'c') m.decor.push({ id: 'crop', x, z, rot: 0, s: 1, v: r.int(0, 3) });
      else if (c === '~' || c === '=') { const t = c === '=' ? def.terrain[1] ?? def.terrain[0] : def.terrain[0]; if (t) m.terrain[(oz + tz) * n + ox + tx] = TERRAIN.indexOf(t); }
      else if (c === 'P') m.portals.push({ x, z }); else if (c === 'Q') m.sites.push({ x, z });
    }));
    for (const s of p.structs) {
      const d = STRUCT[s.k], x = wx(s.x), z = wz(s.z); const o = solid(s.k, 'struct', x, z, d.r ? 0 : (s.w * TILE) / 2 - 0.2, d.r ? 0 : (s.d * TILE) / 2 - 0.2, d.r ?? 0, d.h, rot);
      if (s.k === 'H') { m.baseSolid = o; m.base = { x, z }; } if (s.k === 'B') m.barns.push(o);
    }
  };
  if (id === 'farm') place(farmPiece(), 0, 0, 0);
  else {
    const c = def.chunks, mid = Math.floor(c / 2); const home = def.stance === 'defend' ? [mid, mid] : [mid, c - 1]; const names = POOL[biome].split(' '); let bag: string[] = []; let last = '';
    const yard = def.stance === 'defend' ? [home[0] + (r.chance(0.5) ? 1 : -1), home[1]] : null;
    for (let z = 0; z < c; z++) for (let x = 0; x < c; x++) {
      if (x === home[0] && z === home[1]) { place(PARSED.base, x * CHUNK, z * CHUNK, 0); continue; }
      if (!bag.length) bag = r.shuffle([...names]); let k = bag.pop()!; if (k === last && bag.length) { bag.unshift(k); k = bag.pop()!; } last = k; if (yard && x === yard[0] && z === yard[1]) k = 'yard'; if (def.stance === 'assault' && x === mid && z === 0) k = 'pillars';
      let p = PARSED[k]; const turns = r.int(0, 3); for (let i = 0; i < turns; i++) p = spin(p); place(p, x * CHUNK, z * CHUNK, turns);
    }
  }
  if (!m.baseSolid) throw new Error('map has no base: ' + id);
  const away = (s: Spot) => Math.hypot(s.x - m.base.x, s.z - m.base.z);
  m.portals = m.portals.filter((s) => away(s) > 22); m.sites = m.sites.filter((s) => away(s) > 12); m.far = [...m.portals].sort((a, b) => away(b) - away(a))[0];
  for (let i = 0; i < n * n * 0.32; i++) { const x = r.range(-half, half), z = r.range(-half, half); m.decor.push({ id: 'clutter', x, z, rot: r.range(0, 6.28), s: r.range(0.7, 1.4), v: r.int(0, 3) }); }
  m.decor = m.decor.filter((d) => d.id === 'crop' || !m.solids.some((s) => (s.r ? Math.hypot(s.x - d.x, s.z - d.z) < s.r + 0.4 : Math.abs(s.x - d.x) < s.hw + 0.4 && Math.abs(s.z - d.z) < s.hd + 0.4)));
  return m;
}
export const terrainAt = (m: GameMap, x: number, z: number): Terrain | '' => { const i = Math.floor((x + m.half) / TILE), j = Math.floor((z + m.half) / TILE); return i < 0 || j < 0 || i >= m.n || j >= m.n ? '' : TERRAIN[m.terrain[j * m.n + i]]; };
