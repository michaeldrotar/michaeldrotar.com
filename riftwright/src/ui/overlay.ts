import { clamp, fmt } from '../core/util';
import { DCOL } from '../render/fx';
import type { BattleView } from '../render/battle';
import type { Fx } from '../sim/unit';
import type { World } from '../sim/world';
import { QUEST_ICON, glyph, known, type Minimap } from './minimap';

interface Num { x: number; y: number; z: number; t: number; life: number; v: number; text: string; c: string; s: number; vx: number; pop: number; key: string }
const at = { x: 0, y: 0 };
/** Everything drawn flat over the battlefield: damage numbers, hull bars and pointers to what is off screen. */
export class Overlay {
  private c: CanvasRenderingContext2D; private nums: Num[] = []; private dpr = 1; private rem = 14;
  constructor(private cv: HTMLCanvasElement, private w: World, private v: BattleView, private map: Minimap) { this.c = cv.getContext('2d')!; }
  num(f: Extract<Fx, { k: 'num' }>) {
    const me = f.dt === 'player'; const key = f.crit || me ? '' : `${f.dt}${Math.round(f.x / 1.6)},${Math.round(f.z / 1.6)}`; if (key) { const o = this.nums.find((n) => n.key === key && n.t < 0.28); if (o) { o.v += f.v; o.text = fmt(o.v); o.pop = 1; o.s = this.size(o.v); return; } }
    if (this.nums.length > 90) this.nums.shift(); this.nums.push({ x: f.x, y: f.y + 0.6, z: f.z, t: 0, life: me ? 0.9 : f.crit ? 0.8 : 0.6, v: f.v, text: (f.dt === 'heal' ? '+' : me ? '−' : '') + fmt(Math.max(1, f.v)), c: me ? '#ff6a55' : f.crit ? '#fff2a8' : (DCOL[f.dt] ?? '#fff'), s: this.size(f.v) * (me ? 1.5 : f.crit ? 1.45 : 1), vx: (Math.random() - 0.5) * 1.6, pop: 1, key });
  }
  private size(v: number) { return 1 + clamp(Math.log10(1 + v) * 0.16, 0, 0.55); }
  text(x: number, z: number, text: string, c: string) { this.nums.push({ x, y: 3, z, t: 0, life: 0.9, v: 0, text, c, s: 1.35, vx: 0, pop: 1, key: '' }); }
  draw(dt: number, al: number) {
    const { cv, c, v, w } = this, W = innerWidth, H = innerHeight, dpr = Math.min(2, devicePixelRatio || 1); if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); } if (this.dpr !== dpr || c.font.length < 9) this.dpr = dpr; this.rem = parseFloat(document.documentElement.style.fontSize) || 14; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); if (w.over) return void (this.nums.length = 0);
    this.bars(al); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    for (const n of this.nums) { n.t += dt; n.pop = Math.max(0, n.pop - dt * 7); const k = n.t / n.life; if (!v.project(n.x + n.vx * n.t, n.y + 2.2 * (1 - (1 - k) * (1 - k)), n.z, at)) continue; const s = n.s * this.rem * (1 + n.pop * 0.35); c.font = `700 ${s.toFixed(1)}px 'Barlow Condensed'`; c.globalAlpha = k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1; c.lineWidth = s * 0.22; c.strokeStyle = '#12110e'; c.strokeText(n.text, at.x, at.y); c.fillStyle = n.c; c.fillText(n.text, at.x, at.y); } c.globalAlpha = 1; this.nums = this.nums.filter((n) => n.t < n.life); this.pointers(W, H);
  }
  private bar(x: number, y: number, z: number, wide: number, f: number, color: string, shield = 0) { if (!this.v.project(x, y, z, at)) return; const c = this.c, h = 5, l = at.x - wide / 2; c.fillStyle = '#12110e'; c.fillRect(l - 1.5, at.y - 1.5, wide + 3, h + 3); c.fillStyle = color; c.fillRect(l, at.y, wide * clamp(f), h); if (shield > 0) { c.fillStyle = DCOL.shield; c.fillRect(l, at.y, wide * clamp(shield), 2); } }
  private bars(al: number) {
    const { w } = this, me = w.me; for (const u of w.units) { if (u.dead || u.vis <= 0 || u.kind === 'boss') continue; const x = u.px + (u.x - u.px) * al, z = u.pz + (u.z - u.pz) * al; if (u.team === 1 && (u.elite || u.kind === 'struct' || u.tag === 'runner' || u.tag === 'singer') && (u.hp < u.max || u.elite)) this.bar(x, u.y + (u.kind === 'struct' ? 5.4 : u.r * 2.4 + 0.8), z, u.elite || u.kind === 'struct' ? 64 : 40, u.hp / u.max, u.elite ? '#ffc83d' : '#ff6a55', u.maxShield ? u.shield / u.maxShield : 0); else if (u.type === 'building' && u !== w.base && u.hp < u.max) this.bar(x, 6.5, z, 90, u.hp / u.max, '#8fe0a0'); }
    if (!me.dead && (me.hp < me.max * 0.999 || (me.maxShield && me.shield < me.maxShield))) { const f = me.hp / me.max; this.bar(me.px + (me.x - me.px) * al, 0, me.pz + (me.z - me.pz) * al + 2.2 * w.build.scale, 62, f, f < 0.3 ? '#ff5a46' : '#8fe0a0', me.maxShield ? me.shield / me.maxShield : 0); }
  }
  /** Arrows along the edge of the clear part of the screen. */
  private pointers(W: number, H: number) {
    const { w, c, v } = this, d = w.dir, r = this.rem, small = W < 700, box = { l: r * 3, r: W - r * 3, t: r * (small ? 13 : 7), b: H - r * (small ? 17 : 13) }; const point = (x: number, z: number, y: number, icon: string, color: string, over: boolean) => {
      const front = v.project(x, y, z, at), s = r * 1.05; if (front && at.x > box.l && at.x < box.r && at.y > box.t && at.y < box.b) { if (!over) return; const b = Math.sin(performance.now() / 180) * 4; c.fillStyle = color; c.strokeStyle = '#12110e'; c.lineWidth = 3; c.beginPath(); c.moveTo(at.x, at.y + b); c.lineTo(at.x - s * 0.7, at.y - s * 0.9 + b); c.lineTo(at.x + s * 0.7, at.y - s * 0.9 + b); c.closePath(); c.stroke(); c.fill(); return; }
      const dx = x - v.focus.x, dz = (z - v.focus.z) * 0.86, l = Math.hypot(dx, dz) || 1, ux = dx / l, uy = dz / l, cx = W / 2, cy = (box.t + box.b) / 2; const k = Math.min(Math.abs((ux > 0 ? box.r - cx : cx - box.l) / (ux || 1e-6)), Math.abs((uy > 0 ? box.b - cy : cy - box.t) / (uy || 1e-6))), px = cx + ux * k, py = cy + uy * k;
      c.save(); c.translate(px, py); c.rotate(Math.atan2(uy, ux)); c.beginPath(); c.moveTo(s * 1.85, 0); c.lineTo(s * 0.7, -s * 0.85); c.arc(0, 0, s * 1.1, -0.9, 0.9, true); c.closePath(); c.fillStyle = color; c.strokeStyle = '#12110e'; c.lineWidth = 3; c.stroke(); c.fill(); c.restore(); glyph(c, icon, px, py, s * 1.45, '#12110e');
    };
    for (const p of d.portals) if (!d.boss && known(w, p.x, p.z)) point(p.x, p.z, 3, 'portal', '#c98bff', false); if (d.anchorsDown < d.anchors) for (const u of d.targets) if (u.name === 'Anchor' && !u.dead) point(u.x, u.z, 5, 'crystal-shine', '#a56bff', false); if (d.boss && !d.boss.dead) point(d.boss.x, d.boss.z, 6, 'horned-skull', '#ff5a46', false);
    if (d.baseHitT > w.t - 3 && !w.base.dead) point(w.base.x, w.base.z, 6, 'house', Math.sin(w.t * 12) > 0 ? '#ff5a46' : '#ffd0c4', false); const q = d.quest; if (q) { const a = this.map.track(w.t), y = q.type === 'defend' ? 7 : q.type === 'stronghold' ? 6 : 4; point(a.x, a.z, y, QUEST_ICON[q.type], '#f2b622', true); }
  }
}
