import type { Gfx, RGB } from '../gfx/gfx'

export const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
export const scale = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k]
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const ease = (k: number) => k * k * (3 - 2 * k)
/** Frame-rate independent approach: `v = near(v, target, 6, dt)`. */
export const near = (v: number, to: number, speed: number, dt: number) => to + (v - to) * Math.exp(-speed * dt)
export const TAU = Math.PI * 2

/** Colour of a star from its B−V index, the way the eye would exaggerate it. */
export function starColor(bv: number): RGB {
  const k = clamp((bv + 0.3) / 2)
  return k < 0.35 ? mix([0.55, 0.7, 1], [1, 0.98, 0.95], k / 0.35) : mix([1, 0.98, 0.95], [1, 0.5, 0.22], (k - 0.35) / 0.65)
}

interface P { x: number; y: number; vx: number; vy: number; r: number; c: RGB; t: number; life: number; drag: number }

/** Bursts of light that drift and fade. */
export class Particles {
  list: P[] = []
  constructor(private max = 900) {}
  add(x: number, y: number, vx: number, vy: number, r: number, c: RGB, life = 0.8, drag = 2) {
    if (this.list.length < this.max) this.list.push({ x, y, vx, vy, r, c, t: 0, life, drag })
  }
  burst(x: number, y: number, n: number, speed: number, r: number, c: RGB, life = 0.8, from = 0, span = TAU) {
    for (let i = 0; i < n; i++) {
      const a = from + Math.random() * span
      const s = speed * (0.25 + Math.random() * 0.9)
      this.add(x, y, Math.cos(a) * s, Math.sin(a) * s, r * (0.5 + Math.random()), c, life * (0.5 + Math.random() * 0.8))
    }
  }
  update(dt: number) {
    for (const p of this.list) {
      p.t += dt
      const k = Math.exp(-p.drag * dt)
      p.vx *= k
      p.vy *= k
      p.x += p.vx * dt
      p.y += p.vy * dt
    }
    this.list = this.list.filter((p) => p.t < p.life)
  }
  draw(g: Gfx) {
    for (const p of this.list) {
      const k = 1 - p.t / p.life
      g.disc(p.x, p.y, p.r * (0.4 + 0.6 * k), p.c, k, p.r * 4, 0.5)
    }
  }
}

/** Fading trail of recent positions. */
export class Trail {
  pts: { x: number; y: number }[] = []
  constructor(private n = 22) {}
  push(x: number, y: number) {
    this.pts.push({ x, y })
    if (this.pts.length > this.n) this.pts.shift()
  }
  draw(g: Gfx, r: number, c: RGB, a = 0.5) {
    for (let i = 1; i < this.pts.length; i++) {
      const k = i / this.pts.length
      const p = this.pts[i - 1]
      const q = this.pts[i]
      g.strip(p.x, p.y, q.x, q.y, r * k, c, a * k * k)
    }
  }
}

/** Soft starfield used behind most scenes. uP[0]: rgb tint, amount. uP[1].x: star density. */
export const SPACE = `void main(){
  vec2 p = vec2(uv.x * uRes.x, (1.-uv.y) * uRes.y);
  vec2 q = p / 520.;
  float n = fbm(q*1.3 + uT*.004) ; float m = fbm(q*2.1 - uT*.003 + n*1.5);
  vec3 c = uP[0].rgb * pow(n*m, 1.6) * uP[0].a;
  float s = dust(p/26., .10*uP[1].x) + .8*dust(p/15. + 40., .06*uP[1].x);
  c += vec3(.75,.85,1.) * s * .55;
  o = vec4(c, 1.);
}`
