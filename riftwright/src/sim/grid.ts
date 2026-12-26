import { type GameMap, type Solid } from './map';

const CELL = 4;
/** Solid things, bucketed so a moving circle only looks at its neighbors. */
export class Obstacles {
  private n: number; private cells: number[][]; gone = new Set<number>();
  constructor(public map: GameMap) {
    this.n = Math.ceil((map.half * 2) / CELL) + 2; this.cells = Array.from({ length: this.n * this.n }, () => []);
    map.solids.forEach((s, i) => { const w = s.r || s.hw, d = s.r || s.hd; for (let z = this.c(s.z - d); z <= this.c(s.z + d); z++) for (let x = this.c(s.x - w); x <= this.c(s.x + w); x++) this.cells[z * this.n + x]?.push(i); });
  }
  private c(v: number) { return Math.max(0, Math.min(this.n - 1, Math.floor((v + this.map.half) / CELL) + 1)); }
  remove(i: number) { this.gone.add(i); }
  /** Pushes a circle out of whatever it overlaps. Exact shapes, no padding. */
  resolve(p: { x: number; z: number }, r: number): boolean {
    let hit = false; const lim = this.map.half - r;
    for (let pass = 0; pass < 2; pass++) for (let cz = this.c(p.z - r); cz <= this.c(p.z + r); cz++) for (let cx = this.c(p.x - r); cx <= this.c(p.x + r); cx++) for (const i of this.cells[cz * this.n + cx]) {
      if (this.gone.has(i)) continue; const s = this.map.solids[i]; let dx = p.x - s.x, dz = p.z - s.z;
      if (s.r) { const R = s.r + r, d = Math.hypot(dx, dz); if (d < R) { hit = true; if (d < 1e-4) { dx = 1; dz = 0; } else { dx /= d; dz /= d; } p.x = s.x + dx * R; p.z = s.z + dz * R; } continue; }
      const qx = Math.max(-s.hw, Math.min(s.hw, dx)), qz = Math.max(-s.hd, Math.min(s.hd, dz)); const ox = dx - qx, oz = dz - qz, d = Math.hypot(ox, oz); if (d >= r) continue; hit = true;
      if (d > 1e-5) { p.x = s.x + qx + (ox / d) * r; p.z = s.z + qz + (oz / d) * r; } else { const ex = s.hw - Math.abs(dx), ez = s.hd - Math.abs(dz); if (ex < ez) p.x = s.x + (dx < 0 ? -1 : 1) * (s.hw + r); else p.z = s.z + (dz < 0 ? -1 : 1) * (s.hd + r); }
    }
    if (p.x < -lim || p.x > lim || p.z < -lim || p.z > lim) { hit = true; p.x = Math.max(-lim, Math.min(lim, p.x)); p.z = Math.max(-lim, Math.min(lim, p.z)); } return hit;
  }
  free(x: number, z: number, r: number) { const p = { x, z }; this.resolve(p, r); return Math.hypot(p.x - x, p.z - z) < 1e-3; }
  /** Tall things stop shots and lines of sight: walls and buildings, not fences or crates. */
  private tall(s: Solid) { return s.kind === 'wall' || s.kind === 'struct'; }
  blocked(x: number, z: number) { for (const i of this.cells[this.c(z) * this.n + this.c(x)]) { if (this.gone.has(i)) continue; const s = this.map.solids[i]; if (this.tall(s) && (s.r ? Math.hypot(x - s.x, z - s.z) < s.r : Math.abs(x - s.x) < s.hw && Math.abs(z - s.z) < s.hd)) return i; } return -1; }
  /** Is there a clear line? `to` lets a building be shot at without blocking itself. */
  clear(ax: number, az: number, bx: number, bz: number, to = -1) { const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.9); for (let i = 1; i < n; i++) { const k = i / n, b = this.blocked(ax + (bx - ax) * k, az + (bz - az) * k); if (b >= 0 && b !== to) return false; } return true; }
}

export const NAV = 2;
/** Walkable cells, and the way downhill to a goal from every one of them. */
export class Nav {
  n: number; open: Uint8Array; private q: Int32Array;
  constructor(private map: GameMap, private obs: Obstacles) { this.n = Math.round((map.half * 2) / NAV); this.open = new Uint8Array(this.n * this.n); this.q = new Int32Array(this.n * this.n * 4); this.scan(); }
  scan() { for (let i = 0; i < this.open.length; i++) this.open[i] = this.obs.free(this.wx(i % this.n), this.wx(Math.floor(i / this.n)), 0.62) ? 1 : 0; }
  private wx(i: number) { return (i + 0.5) * NAV - this.map.half; }
  cell(x: number, z: number) { const c = (v: number) => Math.max(0, Math.min(this.n - 1, Math.floor((v + this.map.half) / NAV))); return c(z) * this.n + c(x); }
  /** Distance field by breadth-first rings; 5 for a step, 7 for a diagonal. */
  flow(x: number, z: number, out: Uint16Array, pad = 0): Uint16Array {
    const { n, open, q } = this; out.fill(65535); let h = 0, t = 0; const c0 = this.cell(x, z), cx = c0 % n, cz = Math.floor(c0 / n), R = Math.ceil(pad / NAV); for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) { const X = cx + dx, Z = cz + dz; if (X < 0 || Z < 0 || X >= n || Z >= n) continue; out[Z * n + X] = 0; q[t++] = Z * n + X; }
    while (h < t && t < q.length - 8) { const c = q[h++], d = out[c], x0 = c % n, z0 = (c - x0) / n; for (let k = 0; k < 8; k++) { const X = x0 + DX[k], Z = z0 + DZ[k]; if (X < 0 || Z < 0 || X >= n || Z >= n) continue; const j = Z * n + X; if (!open[j]) continue; if (k > 3 && (!open[z0 * n + X] || !open[Z * n + x0])) continue; const e = d + (k > 3 ? 7 : 5); if (e < out[j]) { out[j] = e; q[t++] = j; } } } return out;
  }
  /** Unit vector downhill from a point; false when there is no way. */
  dir(f: Uint16Array, x: number, z: number, out: { x: number; z: number }) {
    const n = this.n, c = this.cell(x, z), x0 = c % n, z0 = (c - x0) / n; let best = f[c], bx = -1, bz = 0; for (let k = 0; k < 8; k++) { const X = x0 + DX[k], Z = z0 + DZ[k]; if (X < 0 || Z < 0 || X >= n || Z >= n) continue; const v = f[Z * n + X]; if (k > 3 && (f[z0 * n + X] === 65535 || f[Z * n + x0] === 65535)) continue; if (v < best) { best = v; bx = X; bz = Z; } } if (bx < 0) return false; const dx = this.wx(bx) - x, dz = this.wx(bz) - z, l = Math.hypot(dx, dz) || 1; out.x = dx / l; out.z = dz / l; return true;
  }
}
const DX = [1, -1, 0, 0, 1, 1, -1, -1], DZ = [0, 0, 1, -1, 1, -1, 1, -1];

/** Units by 3 m cell, rebuilt every step. */
export class Hash<T extends { x: number; z: number }> {
  private m = new Map<number, T[]>(); private pool: T[][] = [];
  clear() { for (const a of this.m.values()) { a.length = 0; this.pool.push(a); } this.m.clear(); }
  private k(x: number, z: number) { return (x + 512) * 1024 + z + 512; }
  add(t: T) { const k = this.k(Math.floor(t.x / 3), Math.floor(t.z / 3)); let a = this.m.get(k); if (!a) this.m.set(k, (a = this.pool.pop() ?? [])); a.push(t); }
  each(x: number, z: number, r: number, fn: (t: T) => void) { const a = Math.floor((x - r) / 3), b = Math.floor((x + r) / 3), c = Math.floor((z - r) / 3), d = Math.floor((z + r) / 3); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) { const l = this.m.get(this.k(i, j)); if (l) for (let q = 0; q < l.length; q++) fn(l[q]); } }
}
