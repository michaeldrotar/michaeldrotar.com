import { BIOMES } from '../data/maps';
import { TERRAIN, TILE } from '../sim/map';
import type { World } from '../sim/world';
import { clamp, TAU } from '../core/util';
import { ICONS } from './icons.gen';

export const QUEST_ICON = { defend: 'checked-shield', supplies: 'cardboard-box-closed', ritual: 'pentagram-rose', stronghold: 'evil-tower', hold: 'radio-tower', runner: 'running-ninja', champion: 'horned-skull' } as const;
/** How far the mech senses with nothing mounted for it, in metres. */
const SENSE = 16;
/** Whether anyone on your side can see a spot: the base's own radar, or what the mech carries. */
export const known = (w: World, x: number, z: number) => { const { map, me, def, build, meta } = w; return def.radar > 900 || Math.hypot(x - map.base.x, z - map.base.z) < def.radar + meta.baseRadar || Math.hypot(x - me.x, z - me.z) < SENSE + build.radar; };
const GROUND: Record<string, string> = { sand: '#d7b26a', mud: '#2d2a1c', ice: '#dff5ff', lava: '#ff5a1e' };
const paths = new Map<string, Path2D>();
/** An icon centred on a point. */
export function glyph(c: CanvasRenderingContext2D, n: string, x: number, y: number, s: number, color: string) { let p = paths.get(n); if (!p) paths.set(n, (p = new Path2D(ICONS[n]))); c.save(); c.translate(x - s / 2, y - s / 2); c.scale(s / 512, s / 512); c.fillStyle = color; c.fill(p); c.restore(); }

/** Paints the map from above. Whatever nobody can see stays off it. */
export class Minimap {
  private bg: HTMLCanvasElement; private last = { x: 0, z: 0, seen: -99 };
  constructor(private w: World) {
    const { map } = w, k = 3, c = (this.bg = document.createElement('canvas')); c.width = c.height = map.half * 2 * k; const g = c.getContext('2d')!, pal = BIOMES[map.biome].pal, at = (v: number) => (v + map.half) * k; g.fillStyle = pal.ground; g.fillRect(0, 0, c.width, c.height); g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(0, 0, c.width, c.height);
    for (let j = 0; j < map.n; j++) for (let i = 0; i < map.n; i++) { const t = TERRAIN[map.terrain[j * map.n + i]]; if (t) { g.fillStyle = GROUND[t]; g.globalAlpha = 0.75; g.fillRect(i * TILE * k, j * TILE * k, TILE * k + 0.5, TILE * k + 0.5); } } g.globalAlpha = 1;
    for (const s of map.solids) { g.fillStyle = s.kind === 'struct' ? '#efe4c6' : s.kind === 'tree' ? '#1d2b16' : s.kind === 'fence' ? '#17130e' : s.kind === 'crate' ? '#8a6b42' : '#15120f'; if (s.r) { g.beginPath(); g.arc(at(s.x), at(s.z), Math.max(1.2, s.r) * k, 0, TAU); g.fill(); } else g.fillRect(at(s.x - Math.max(0.4, s.hw)), at(s.z - Math.max(0.4, s.hd)), Math.max(0.8, s.hw * 2) * k, Math.max(0.8, s.hd * 2) * k); }
  }
  /** `whole` shows the entire map; otherwise large maps scroll with the mech. */
  draw(cv: HTMLCanvasElement, whole: boolean, t: number) {
    const w = this.w, { map, me, dir, def, build, meta } = w, dpr = Math.min(2, devicePixelRatio || 1), size = Math.round(cv.clientWidth * dpr); if (!size) return; if (cv.width !== size) cv.width = cv.height = size; const c = cv.getContext('2d')!;
    const R = whole ? map.half : Math.min(map.half, 58), k = size / (R * 2), cx = clamp(me.x, -map.half + R, map.half - R), cz = clamp(me.z, -map.half + R, map.half - R), X = (x: number) => (x - cx + R) * k, Z = (z: number) => (z - cz + R) * k, u = dpr * (whole ? 1.6 : 1) * clamp(size / dpr / 190, 0.75, 1.3); const b = this.bg.width / (map.half * 2);
    c.clearRect(0, 0, size, size); c.drawImage(this.bg, (cx - R + map.half) * b, (cz - R + map.half) * b, R * 2 * b, R * 2 * b, 0, 0, size, size);
    if (def.radar < 900) { c.beginPath(); c.rect(0, 0, size, size); c.fillStyle = 'rgba(8,7,6,.6)'; const eyes: [number, number, number][] = [[map.base.x, map.base.z, def.radar + meta.baseRadar], [me.x, me.z, SENSE + build.radar]]; c.fill(); for (const [x, z, r] of eyes) { c.save(); c.beginPath(); c.arc(X(x), Z(z), r * k, 0, TAU); c.clip(); c.drawImage(this.bg, (cx - R + map.half) * b, (cz - R + map.half) * b, R * 2 * b, R * 2 * b, 0, 0, size, size); c.restore(); c.strokeStyle = 'rgba(233,224,201,.35)'; c.lineWidth = dpr; c.beginPath(); c.arc(X(x), Z(z), r * k, 0, TAU); c.stroke(); } }
    const ring = (x: number, z: number, r: number, color: string, lw = 2) => { c.strokeStyle = color; c.lineWidth = lw * u; c.beginPath(); c.arc(X(x), Z(z), r * u, 0, TAU); c.stroke(); }, inside = (v: number) => clamp(v, 7 * u, size - 7 * u); const pulse = (t * 1.2) % 1;
    c.fillStyle = '#8fe0a0'; c.fillRect(X(map.base.x) - 5 * u, Z(map.base.z) - 5 * u, 10 * u, 10 * u); glyph(c, 'house', X(map.base.x), Z(map.base.z), 8 * u, '#12110e');
    for (const o of w.units) {
      if (o.dead || o.vis <= 0 || o.type === 'building') continue; const x = X(o.x), z = Z(o.z); if (x < -9 || z < -9 || x > size + 9 || z > size + 9) continue; if (o.team === 0) { c.fillStyle = '#a5e8b2'; c.fillRect(x - u, z - u, 2 * u, 2 * u); continue; } if (o.name === 'Anchor') { c.save(); c.translate(x, z); c.rotate(Math.PI / 4); c.fillStyle = '#c77bff'; c.fillRect(-3.6 * u, -3.6 * u, 7.2 * u, 7.2 * u); c.restore(); continue; }
      if (o.kind !== 'boss' && !known(w, o.x, o.z)) continue; if (o.kind === 'boss') { ring(o.x, o.z, 7 + pulse * 6, `rgba(255,90,70,${1 - pulse})`); glyph(c, 'horned-skull', x, z, 15 * u, '#ff5a46'); } else if (o.elite) { c.fillStyle = '#ffc83d'; c.beginPath(); c.arc(x, z, 3.4 * u, 0, TAU); c.fill(); } else { const r = (o.big ? 2.2 : 1.3) * u; c.fillStyle = o.big ? '#ff8a4a' : '#ff5a46'; c.fillRect(x - r, z - r, r * 2, r * 2); }
    }
    for (const p of dir.portals) if (known(w, p.x, p.z)) { ring(p.x, p.z, 5, '#d79bff', 2.4); ring(p.x, p.z, 5 + pulse * 7, `rgba(215,155,255,${1 - pulse})`); } for (const d of w.drops) if ((d.kind === 'kit' || d.kind === 'magnet') && known(w, d.x, d.z)) { c.fillStyle = d.kind === 'kit' ? '#59d977' : '#ffd060'; const x = X(d.x), z = Z(d.z); c.fillRect(x - 3 * u, z - u, 6 * u, 2 * u); c.fillRect(x - u, z - 3 * u, 2 * u, 6 * u); }
    const pin = (x: number, z: number, icon: string, solid = true) => { const px = inside(X(x)), pz = inside(Z(z)); c.beginPath(); c.arc(px, pz, 7.5 * u, 0, TAU); c.fillStyle = solid ? '#f2b622' : 'rgba(242,182,34,.35)'; c.fill(); glyph(c, icon, px, pz, 11 * u, solid ? '#12110e' : '#f2b622'); };
    const q = dir.quest; if (q) { if (q.type === 'supplies') { for (const p of q.props) if (!p.done) pin(p.x, p.z, QUEST_ICON.supplies); } else { const a = this.track(t); pin(a.x, a.z, QUEST_ICON[q.type]); } } else { const n = dir.upcoming(); if (n && meta.scout && n.time - w.t < 30) pin(n.at.x, n.at.z, QUEST_ICON[n.type], false); if (dir.next && meta.scout && dir.portals.some((p) => p.life - p.t < 30)) ring(dir.next.x, dir.next.z, 5, 'rgba(215,155,255,.5)', 1.5); }
    c.save(); c.translate(X(me.x), Z(me.z)); c.rotate(-me.face); c.beginPath(); c.moveTo(0, 7 * u); c.lineTo(4.8 * u, -5 * u); c.lineTo(0, -2.4 * u); c.lineTo(-4.8 * u, -5 * u); c.closePath(); c.fillStyle = '#fffbe9'; c.strokeStyle = '#12110e'; c.lineWidth = 1.6 * u; c.stroke(); c.fill(); c.restore();
  }
  /** Where the quest is, as far as anyone knows: something that moves is only pinned down now and then while out of sight. */
  track(t: number) { const a = this.w.dir.quest!.aim(); if (this.last.seen < -9 || known(this.w, a.x, a.z) || t - this.last.seen > 4 || this.w.dir.quest!.type !== 'runner') { this.last.x = a.x; this.last.z = a.z; this.last.seen = t; } return this.last; }
}
