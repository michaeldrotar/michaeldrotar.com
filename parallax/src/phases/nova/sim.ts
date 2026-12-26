/**
 * The gas: thousands of particles carried by a coarse velocity grid, a hand
 * that strokes them, and the knots that become stars. No drawing in here, so
 * that a scripted player can be measured without a screen.
 */
export interface Box { x0: number; y0: number; x1: number; y1: number }
export interface Hand { on: boolean; x: number; y: number; vx: number; vy: number; tx: number; ty: number; got: number; el: number[] }
export interface Knot { x: number; y: number; heat: number; mass: number; el: number[]; held: boolean; phase: number }
export interface NewStar {
  x: number; y: number; vx: number; vy: number
  /** 1 is the smallest that shines. */
  mass: number
  el: number[]
  /** Elements that make up a real share of it. */
  kinds: number[]
  age: number; life: number
  /** Star it was born beside, to draw the cluster. */
  link: NewStar | null
  chain: number
  spin: number
}
/** Faint points that ask for a star each. Sizes are shares of the field. */
export interface Shape { pts: { x: number; y: number; lit: boolean; k: number }[]; edges: [number, number][]; age: number; done: number }
export type SimEvent =
  | { type: 'knot'; x: number; y: number; el: number }
  | { type: 'birth'; star: NewStar; sec: number; chain: number }
  | { type: 'point'; x: number; y: number; n: number }
  | { type: 'shape'; shape: Shape; sec: number }
  | { type: 'gather'; x: number; y: number; step: number }

/** Gas needed for the smallest star, in square units of undisturbed field. */
const SEED = 10.5
const KNOT_R = 1.25
const CORE = 1.7
/** Seconds of progress for the smallest plain star. */
const PAY = 16.5
/** Share of a star an element needs before it counts. */
export const SHARE = 0.27
/** What a star is worth by how many elements it holds. */
export const MIXED = [1, 1, 1.45, 2.1, 2.1]
const CHAIN_TIME = 7
const CHAIN_DIST = 6.5

const SHAPES: { pts: [number, number][]; edges: [number, number][] }[] = [
  { pts: [[-0.5, 0.3], [0, -0.45], [0.5, 0.3]], edges: [[0, 1], [1, 2], [2, 0]] },
  { pts: [[-0.6, -0.1], [-0.15, 0.35], [0.2, -0.3], [0.6, 0.15]], edges: [[0, 1], [1, 2], [2, 3]] },
  { pts: [[0, -0.55], [0, 0.5], [-0.42, -0.1], [0.42, -0.15]], edges: [[0, 1], [2, 3]] },
  { pts: [[-0.6, -0.35], [-0.3, 0.25], [0, -0.2], [0.3, 0.3], [0.6, -0.3]], edges: [[0, 1], [1, 2], [2, 3], [3, 4]] },
  { pts: [[-0.55, 0.1], [-0.2, -0.4], [0.3, -0.35], [0.55, 0.15], [0, 0.45]], edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]] },
  { pts: [[-0.6, 0.35], [-0.25, 0.05], [0.1, 0.2], [0.35, -0.15], [0.62, -0.1], [0.5, -0.5]], edges: [[0, 1], [1, 2], [2, 3], [3, 4], [3, 5]] },
]

export class GasSim {
  box: Box = { x0: -13, y0: -8, x1: 13, y1: 8 }
  /** The part of the box a player can comfortably reach. */
  play = { w: 12, h: 7 }
  n: number
  x: Float32Array
  y: Float32Array
  el: Uint8Array
  /** How recently a hand moved it; only such gas can make stars. */
  tag: Float32Array
  age: Float32Array
  life: Float32Array
  bright: Float32Array
  /** Part of a filament, worth more. */
  rich: Uint8Array
  /** Speed, for drawing streaks early on. */
  vx: Float32Array
  vy: Float32Array

  gw = 0
  gh = 0
  cell = 0.6
  /** What the hands and stars have done to the flow. */
  hx = new Float32Array(0)
  hy = new Float32Array(0)
  /** The whole flow. */
  fx = new Float32Array(0)
  fy = new Float32Array(0)
  private tmp = new Float32Array(0)
  private dens = new Float32Array(0)

  hands: Hand[] = [0, 1].map(() => ({ on: false, x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, got: 0, el: [0, 0, 0, 0] }))
  knots: Knot[] = []
  stars: NewStar[] = []
  shape: Shape | null = null
  events: SimEvent[] = []
  t = 0
  /** 0 just after the explosion, 1 when it has cooled. */
  p = 0.5
  level = 0
  brush = 1
  calm = false
  /** Extra push outwards while the explosion itself is on screen. */
  blast = 0
  /** Gas arrives brighter for a moment as each wave leaves the centre. */
  pulse = 0
  private wave = 0
  private lastBirth = -99
  private last: NewStar | null = null
  private chain = 0
  private shapeWait = 6
  private queue = 0
  private fil: { a: number; bend: number; el: number; left: number; r: number } | null = null
  private filWait = 12
  private shapeN = 0

  constructor(n = 3000, private rnd: () => number = Math.random) {
    this.n = n
    this.x = new Float32Array(n)
    this.y = new Float32Array(n)
    this.vx = new Float32Array(n)
    this.vy = new Float32Array(n)
    this.el = new Uint8Array(n)
    this.rich = new Uint8Array(n)
    this.tag = new Float32Array(n)
    this.age = new Float32Array(n)
    this.life = new Float32Array(n)
    this.bright = new Float32Array(n)
    this.grid()
    for (let i = 0; i < n; i++) this.place(i, true)
  }

  get kinds() { return this.level >= 2 ? 4 : 3 }
  get radius() { return 1.45 * this.brush ** 0.6 }
  /** Particles that make the smallest star. */
  get seed() {
    const b = this.box
    return (SEED * this.n) / Math.max(60, (b.x1 - b.x0) * (b.y1 - b.y0))
  }

  setBox(b: Box, w: number, h: number) {
    const o = this.box
    this.play = { w, h }
    if (Math.abs(o.x0 - b.x0) + Math.abs(o.x1 - b.x1) + Math.abs(o.y0 - b.y0) + Math.abs(o.y1 - b.y1) < 0.02) return
    this.box = b
    this.grid()
    for (let i = 0; i < this.n; i++) if (this.x[i] < b.x0 || this.x[i] > b.x1 || this.y[i] < b.y0 || this.y[i] > b.y1) this.place(i, true)
    // Share the gas out over ground that has just come into view.
    const area = (q: Box) => (q.x1 - q.x0) * (q.y1 - q.y0)
    const fresh = 1 - area(o) / area(b)
    if (fresh < 0.03) return
    for (let i = 0; i < this.n; i++) {
      if (this.rnd() > fresh) continue
      for (let k = 0; k < 12; k++) {
        this.place(i, true)
        if (this.x[i] < o.x0 || this.x[i] > o.x1 || this.y[i] < o.y0 || this.y[i] > o.y1) break
      }
      this.age[i] = 0
    }
  }

  private grid() {
    const b = this.box
    this.gw = Math.max(8, Math.min(72, Math.ceil((b.x1 - b.x0) / this.cell) + 1))
    this.gh = Math.max(8, Math.min(72, Math.ceil((b.y1 - b.y0) / this.cell) + 1))
    const n = this.gw * this.gh
    this.hx = new Float32Array(n)
    this.hy = new Float32Array(n)
    this.fx = new Float32Array(n)
    this.fy = new Float32Array(n)
    this.tmp = new Float32Array(n)
    this.dens = new Float32Array(n)
  }

  /** Neighbouring gas shares an element, so colours come in lanes that fold together. */
  private kind(x: number, y: number) {
    const a = Math.atan2(y, x)
    const r = Math.hypot(x, y)
    const v = Math.sin(a * 2 + this.t * 0.021 + Math.sin(r * 0.42 - this.t * 0.05) * 1.3) + 0.75 * Math.sin(a * 3 - this.t * 0.034 + r * 0.33 + 2) + 0.35 * Math.sin(a * 7 + r * 1.1) + (this.rnd() - 0.5) * 0.3
    if (v < -0.62) return 1
    if (v < 0.35) return 0
    if (this.kinds === 4 && Math.sin(a * 5 - r * 0.5 + this.t * 0.03 + 1) > 0.25) return 3
    return 2
  }

  /** Put a particle back into the field, from the centre or out of the cold between. */
  place(i: number, anywhere = false) {
    const b = this.box
    const f = this.fil
    this.tag[i] = 0
    this.rich[i] = 0
    this.vx[i] = this.vy[i] = 0
    this.bright[i] = 0.55 + this.rnd() ** 3 * 1.6
    this.age[i] = anywhere ? this.rnd() * 30 : 0
    this.life[i] = 45 + this.rnd() * 55
    if (f && f.left > 0 && !anywhere) {
      f.left--
      const k = 1 - f.left / 150
      const r = 1.4 + k * f.r
      const a = f.a + f.bend * k + (this.rnd() - 0.5) * 0.09
      this.x[i] = Math.cos(a) * r + (this.rnd() - 0.5) * 0.35
      this.y[i] = Math.sin(a) * r + (this.rnd() - 0.5) * 0.35
      this.el[i] = f.el
      this.rich[i] = 1
      this.bright[i] = 1.5 + this.rnd()
      return
    }
    if (!anywhere && this.rnd() < 0.42) {
      const a = this.rnd() * Math.PI * 2
      const r = CORE * (0.35 + 0.65 * this.rnd())
      this.x[i] = Math.cos(a) * r
      this.y[i] = Math.sin(a) * r
      this.bright[i] *= 1 + this.pulse
    } else {
      this.x[i] = b.x0 + this.rnd() * (b.x1 - b.x0)
      this.y[i] = b.y0 + this.rnd() * (b.y1 - b.y0)
    }
    this.el[i] = this.kind(this.x[i], this.y[i])
  }

  /** Gas that left on one side comes in where the flow does, or that side would run dry. */
  private drift(i: number) {
    const b = this.box
    this.place(i)
    for (let k = 0; k < 5; k++) {
      const across = this.rnd() < (b.x1 - b.x0) / (b.x1 - b.x0 + b.y1 - b.y0)
      const far = this.rnd() < 0.5
      const x = across ? b.x0 + this.rnd() * (b.x1 - b.x0) : far ? b.x1 - 0.3 : b.x0 + 0.3
      const y = across ? (far ? b.y1 - 0.3 : b.y0 + 0.3) : b.y0 + this.rnd() * (b.y1 - b.y0)
      const f = this.sample(x, y)
      if ((across ? f.y : f.x) * (far ? 1 : -1) > -0.02) continue
      this.x[i] = x
      this.y[i] = y
      this.el[i] = this.kind(x, y)
      return
    }
  }

  /** Everything at the centre, about to leave it. */
  explode() {
    for (let i = 0; i < this.n; i++) {
      const a = this.rnd() * Math.PI * 2
      const r = 0.05 + this.rnd() * 0.5
      this.x[i] = Math.cos(a) * r
      this.y[i] = Math.sin(a) * r
      // A few fingers run ahead of the rest.
      const f = 1 + 0.5 * Math.max(0, Math.sin(a * 5 + 1) * Math.sin(a * 11)) + 0.12 * Math.sin(a * 23)
      const s = (2.2 + 11 * Math.sqrt(this.rnd())) * f
      this.vx[i] = Math.cos(a) * s
      this.vy[i] = Math.sin(a) * s
      this.age[i] = 5
      this.life[i] = 40 + this.rnd() * 60
      this.bright[i] = 0.7 + this.rnd() ** 3 * 2.2
      this.el[i] = this.kind(Math.cos(a) * (1 + s * 0.6), Math.sin(a) * (1 + s * 0.6))
      this.tag[i] = 0
      this.rich[i] = 0
    }
    this.hx.fill(0)
    this.hy.fill(0)
    this.stars = []
    this.knots = []
  }

  update(dt: number) {
    if (dt <= 0) return
    this.t += dt
    this.waves(dt)
    this.moveHands(dt)
    this.flow(dt)
    this.advect(dt)
    this.gather(dt)
    this.shine(dt)
    this.shapes(dt)
  }

  /** Slow breaths of fresh gas, and now and then a filament. */
  private waves(dt: number) {
    this.wave -= dt
    this.pulse *= Math.exp(-dt * 0.35)
    if (this.wave <= 0) {
      this.wave = 11 + 6 * this.rnd() - Math.min(4, this.level * 0.5)
      this.pulse = 0.8 + 0.1 * Math.min(8, this.level)
      this.queue += this.n * (0.02 + 0.004 * Math.min(8, this.level))
    }
    // Swap the oldest, faintest gas for the wave.
    const k = Math.min(this.queue, dt * this.n * 0.02)
    this.queue -= k
    let left = Math.floor(k + this.rnd())
    while (left-- > 0) {
      const i = Math.floor(this.rnd() * this.n)
      if (this.tag[i] <= 0 && this.age[i] > 8) this.age[i] = Math.max(this.age[i], this.life[i] - 2)
    }
    if (this.level >= 5) {
      this.filWait -= dt
      if (this.filWait <= 0) {
        this.filWait = 24 - Math.min(10, this.level)
        this.fil = { a: this.rnd() * 6.283, bend: (this.rnd() < 0.5 ? -1 : 1) * (0.7 + this.rnd()), el: Math.floor(this.rnd() * this.kinds), left: 150, r: Math.min(this.play.w, this.play.h) * 0.95 }
        let need = 170
        for (let k2 = 0; k2 < this.n && need > 0; k2++) {
          const i = Math.floor(this.rnd() * this.n)
          if (this.tag[i] <= 0) {
            this.place(i)
            need--
          }
        }
        this.fil = null
      }
    }
  }

  private moveHands(dt: number) {
    for (const h of this.hands) {
      if (!h.on) {
        h.vx *= Math.exp(-dt * 6)
        h.vy *= Math.exp(-dt * 6)
        h.got = 0
        continue
      }
      // Follow the finger closely, but never faster than gas can.
      const k = 1 - Math.exp(-dt * 22)
      const nx = h.x + (h.tx - h.x) * k
      const ny = h.y + (h.ty - h.y) * k
      const s = 1 - Math.exp(-dt * 18)
      h.vx += ((nx - h.x) / dt - h.vx) * s
      h.vy += ((ny - h.y) / dt - h.vy) * s
      h.x = nx
      h.y = ny
    }
  }

  private flow(dt: number) {
    const { gw, gh, box, hx, hy, fx, fy, tmp } = this
    const cx = (box.x1 - box.x0) / (gw - 1)
    const cy = (box.y1 - box.y0) / (gh - 1)
    for (const h of this.hands) {
      if (!h.on) continue
      const R = this.radius * 1.35
      const i0 = Math.max(0, Math.floor((h.x - R * 2 - box.x0) / cx))
      const i1 = Math.min(gw - 1, Math.ceil((h.x + R * 2 - box.x0) / cx))
      const j0 = Math.max(0, Math.floor((h.y - R * 2 - box.y0) / cy))
      const j1 = Math.min(gh - 1, Math.ceil((h.y + R * 2 - box.y0) / cy))
      const sp = Math.hypot(h.vx, h.vy)
      const cap = sp > 9 ? 9 / sp : 1
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const dx = box.x0 + i * cx - h.x
          const dy = box.y0 + j * cy - h.y
          const w = Math.exp(-(dx * dx + dy * dy) / (R * R)) * Math.min(1, dt * 9)
          const q = j * gw + i
          hx[q] += (h.vx * cap * 0.62 - hx[q]) * w
          hy[q] += (h.vy * cap * 0.62 - hy[q]) * w
        }
    }
    // Spread and settle, keeping the curls that a stroke leaves at its sides.
    const mixK = Math.min(0.22, dt * 3.2)
    for (const f of [hx, hy]) {
      tmp.set(f)
      const fade = Math.exp(-dt * 0.75)
      for (let j = 1; j < gh - 1; j++)
        for (let i = 1; i < gw - 1; i++) {
          const q = j * gw + i
          f[q] = (tmp[q] + (tmp[q - 1] + tmp[q + 1] + tmp[q - gw] + tmp[q + gw] - 4 * tmp[q]) * mixK) * fade
        }
      for (let i = 0; i < gw; i++) f[i] = f[(gh - 1) * gw + i] = 0
      for (let j = 0; j < gh; j++) f[j * gw] = f[j * gw + gw - 1] = 0
    }
    // Vorticity: push along the edge of every curl so that it keeps turning.
    for (let j = 1; j < gh - 1; j++) for (let i = 1; i < gw - 1; i++) {
      const q = j * gw + i
      tmp[q] = (hy[q + 1] - hy[q - 1]) / (2 * cx) - (hx[q + gw] - hx[q - gw]) / (2 * cy)
    }
    for (let j = 2; j < gh - 2; j++) for (let i = 2; i < gw - 2; i++) {
      const q = j * gw + i
      const gx = Math.abs(tmp[q + 1]) - Math.abs(tmp[q - 1])
      const gy = Math.abs(tmp[q + gw]) - Math.abs(tmp[q - gw])
      const g = Math.hypot(gx, gy)
      if (g < 0.02) continue
      const e = tmp[q] * 0.55 * dt
      hx[q] += (gy / g) * e
      hy[q] -= (gx / g) * e
    }
    // The standing flow: outwards from the centre, folding as it goes.
    const p = this.p
    const t = this.t * (this.calm ? 0.6 : 1)
    const out = (0.95 * (1 - p) ** 1.6 + 0.13) * (this.calm ? 0.7 : 1) + this.blast ** 2 * 5
    const amp = 0.17 + 0.2 * (1 - p)
    for (let j = 0; j < gh; j++) {
      const y = box.y0 + j * cy
      for (let i = 0; i < gw; i++) {
        const x = box.x0 + i * cx
        const r = Math.hypot(x, y) + 0.001
        const o = (out * (0.42 + 1.5 * Math.exp(-r / 2.6)) * Math.min(1, r / 0.7)) / r
        // Derivatives of a stream function, so the folding never piles gas up.
        const a1 = 0.55 * x + 0.21 * y + t * 0.11
        const a2 = -0.24 * x + 0.62 * y - t * 0.09
        const a3 = 0.93 * x - 0.71 * y + t * 0.07
        const a4 = 0.31 * x + 1.13 * y + t * 0.13 + 1.3
        const c1 = Math.cos(a1) * 1.5
        const c2 = Math.cos(a2) * 1.5
        const c3 = Math.cos(a3) * 0.7
        const c4 = Math.cos(a4) * 0.6
        const q = j * gw + i
        fx[q] = hx[q] + x * o + amp * (0.21 * c1 + 0.62 * c2 - 0.71 * c3 + 1.13 * c4)
        fy[q] = hy[q] + y * o - amp * (0.55 * c1 - 0.24 * c2 + 0.93 * c3 + 0.31 * c4)
      }
    }
  }

  /** Something bursts: gas is pushed away from here. */
  push(x: number, y: number, r: number, v: number) {
    const { gw, gh, box } = this
    const cx = (box.x1 - box.x0) / (gw - 1)
    const cy = (box.y1 - box.y0) / (gh - 1)
    for (let j = 1; j < gh - 1; j++)
      for (let i = 1; i < gw - 1; i++) {
        const dx = box.x0 + i * cx - x
        const dy = box.y0 + j * cy - y
        const d = Math.hypot(dx, dy)
        if (d > r * 2.2) continue
        const w = (v * (d / r) * Math.exp(1 - (d / r) ** 2)) / (d + 0.05)
        this.hx[j * gw + i] += dx * w
        this.hy[j * gw + i] += dy * w
      }
  }

  private advect(dt: number) {
    const { x, y, vx, vy, tag, age, life, gw, gh, box, fx, fy } = this
    const sx = (gw - 1) / (box.x1 - box.x0)
    const sy = (gh - 1) / (box.y1 - box.y0)
    const R = this.radius
    const seed = this.seed
    const follow = this.blast > 0 ? 1 - Math.exp(-dt * (0.25 + 2.2 * (1 - this.blast))) : 1 - Math.exp(-dt * 7)
    const got = [0, 0]
    for (const h of this.hands) h.el.fill(0)
    this.dens.fill(0)
    for (let i = 0; i < this.n; i++) {
      age[i] += dt
      const px = x[i]
      const py = y[i]
      if (age[i] > life[i] || px < box.x0 || px > box.x1 || py < box.y0 || py > box.y1) {
        if (this.blast > 0) continue
        if (age[i] > life[i] || this.rnd() < 0.35) this.place(i)
        else this.drift(i)
        continue
      }
      const gx = (px - box.x0) * sx
      const gy = (py - box.y0) * sy
      const ix = Math.min(gw - 2, gx | 0)
      const iy = Math.min(gh - 2, gy | 0)
      const u = gx - ix
      const v = gy - iy
      const q = iy * gw + ix
      let tx = (fx[q] * (1 - u) + fx[q + 1] * u) * (1 - v) + (fx[q + gw] * (1 - u) + fx[q + gw + 1] * u) * v
      let ty = (fy[q] * (1 - u) + fy[q + 1] * u) * (1 - v) + (fy[q + gw] * (1 - u) + fy[q + gw + 1] * u) * v
      let grip = 0
      for (let k = 0; k < 2; k++) {
        const h = this.hands[k]
        if (!h.on) continue
        const dx = h.x - px
        const dy = h.y - py
        const d2 = dx * dx + dy * dy
        if (d2 > R * R) continue
        const d = Math.sqrt(d2)
        const e = 1 - d2 / (R * R)
        const sp = Math.hypot(h.vx, h.vy)
        // Too quick a stroke leaves the gas behind.
        const hold = sp > 9 ? (9 / sp) ** 1.6 : 1
        const w = Math.min(1, e * 2.4)
        const pull = 2.6 * Math.max(0, d / R - 0.22)
        tx += (h.vx * hold + (dx / (d + 0.05)) * pull * 2 - tx) * w
        ty += (h.vy * hold + (dy / (d + 0.05)) * pull * 2 - ty) * w
        grip = Math.max(grip, w)
        tag[i] = 1
        got[k]++
        h.el[this.el[i]]++
      }
      if (tag[i] > 0) {
        tag[i] -= dt / 6
        for (const kn of this.knots) {
          const dx = kn.x - px
          const dy = kn.y - py
          const d2 = dx * dx + dy * dy
          const reach = KNOT_R * 1.7
          if (d2 > reach * reach) continue
          // Gathered gas falls inwards, turning as it falls.
          const d = Math.sqrt(d2) + 0.05
          const g = kn.held ? 0.7 : (0.6 + 2.6 * kn.heat) * Math.min(1, d / 0.4)
          tx += ((dx / d) * g + (dy / d) * g * 0.9) * (1 - grip)
          ty += ((dy / d) * g - (dx / d) * g * 0.9) * (1 - grip)
        }
      }
      const f = grip > 0 ? 1 - Math.exp(-dt * 26) : follow
      vx[i] += (tx - vx[i]) * f
      vy[i] += (ty - vy[i]) * f
      x[i] = px + vx[i] * dt
      y[i] = py + vy[i] * dt
      if (tag[i] > 0) this.dens[q] += 1 + this.rich[i] * 0.6
    }
    for (let k = 0; k < 2; k++) {
      const h = this.hands[k]
      if (!h.on) continue
      const was = Math.floor((h.got / seed) * 3)
      h.got = h.got < got[k] ? h.got + (got[k] - h.got) * Math.min(1, dt * 14) : h.got + (got[k] - h.got) * Math.min(1, dt * 5)
      const now = Math.floor((h.got / seed) * 3)
      if (now > was && now < 14) this.events.push({ type: 'gather', x: h.x, y: h.y, step: now })
    }
  }

  /** How full a hand is: 1 is enough for a star. */
  fill(h: Hand) { return h.got / this.seed }

  private gather(dt: number) {
    const { gw, gh, box, dens } = this
    const seed = this.seed
    // Look for places where touched gas is dense enough, away from known knots.
    let best = 0
    let at = -1
    for (let j = 1; j < gh - 1; j++)
      for (let i = 1; i < gw - 1; i++) {
        const q = j * gw + i
        if (dens[q] < seed * 0.06) continue
        const s = dens[q - gw - 1] + dens[q - gw] + dens[q - gw + 1] + dens[q - 1] + dens[q] + dens[q + 1] + dens[q + gw - 1] + dens[q + gw] + dens[q + gw + 1]
        if (s > best) {
          const x = box.x0 + ((i + 0.5) * (box.x1 - box.x0)) / (gw - 1)
          const y = box.y0 + ((j + 0.5) * (box.y1 - box.y0)) / (gh - 1)
          if (this.knots.some((k) => (k.x - x) ** 2 + (k.y - y) ** 2 < 5)) continue
          best = s
          at = q
        }
      }
    if (at >= 0 && best > seed * 0.8 && this.knots.length < 7) {
      const x = box.x0 + (((at % gw) + 0.5) * (box.x1 - box.x0)) / (gw - 1)
      const y = box.y0 + ((Math.floor(at / gw) + 0.5) * (box.y1 - box.y0)) / (gh - 1)
      this.knots.push({ x, y, heat: 0, mass: 0, el: [0, 0, 0, 0], held: false, phase: this.rnd() * 6 })
    }
    for (const k of this.knots) {
      let m = 0
      let sx = 0
      let sy = 0
      const el = [0, 0, 0, 0]
      for (let i = 0; i < this.n; i++) {
        if (this.tag[i] <= 0) continue
        const dx = this.x[i] - k.x
        const dy = this.y[i] - k.y
        if (dx * dx + dy * dy > KNOT_R * KNOT_R) continue
        const w = 1 + this.rich[i] * 0.6
        m += w
        sx += dx * w
        sy += dy * w
        el[this.el[i]] += w
      }
      k.mass = m / seed
      k.el = el
      if (m) {
        const f = Math.min(1, dt * 16)
        k.x += (sx / m) * f
        k.y += (sy / m) * f
      }
      k.held = this.hands.some((h) => h.on && (h.x - k.x) ** 2 + (h.y - k.y) ** 2 < this.radius ** 2 * 1.4 && Math.hypot(h.vx, h.vy) > 0.9)
      const was = k.heat
      if (k.mass < 0.75) k.heat -= dt * 0.7
      else if (k.mass >= 1) k.heat += k.held ? dt / 9 : dt / 0.95
      if (was < 0.05 && k.heat >= 0.05) this.events.push({ type: 'knot', x: k.x, y: k.y, el: el.indexOf(Math.max(...el)) })
      if (k.heat >= 1) this.birth(k)
    }
    this.knots = this.knots.filter((k, i) => k.heat > -0.4 && k.heat < 1 && !this.knots.some((o, j) => j < i && (o.x - k.x) ** 2 + (o.y - k.y) ** 2 < 1.4))
  }

  private birth(k: Knot) {
    const sum = k.el.reduce((a, b) => a + b, 0) || 1
    const kinds = [0, 1, 2, 3].filter((e) => k.el[e] / sum > SHARE).sort((a, b) => k.el[b] - k.el[a])
    const near = this.last && this.t - this.lastBirth < CHAIN_TIME && Math.hypot(this.last.x - k.x, this.last.y - k.y) < CHAIN_DIST
    this.chain = near ? this.chain + 1 : 1
    const mass = Math.min(6, k.mass)
    const star: NewStar = {
      x: k.x, y: k.y, vx: 0, vy: 0, mass, el: k.el.map((e) => e / sum), kinds, age: 0, life: 34 + 12 * mass,
      link: near ? this.last : null, chain: this.chain, spin: this.rnd() * 6.283,
    }
    this.last = star
    this.lastBirth = this.t
    this.stars.push(star)
    if (this.stars.length > 46) this.stars.shift()
    for (let i = 0; i < this.n; i++) {
      if (this.tag[i] <= 0) continue
      const d2 = (this.x[i] - k.x) ** 2 + (this.y[i] - k.y) ** 2
      if (d2 < KNOT_R * KNOT_R) this.place(i)
    }
    this.push(k.x, k.y, 1.3 + 0.35 * mass, 2.2 + 0.7 * mass)
    const mixed = MIXED[kinds.length]
    const sec = (PAY / this.brush ** 0.7) * mass ** 0.55 * mixed * (1 + 0.08 * Math.min(6, this.chain - 1))
    this.events.push({ type: 'birth', star, sec, chain: this.chain })
    this.point(star)
  }

  private shine(dt: number) {
    for (const s of this.stars) {
      s.age += dt
      const f = this.sample(s.x, s.y)
      const k = 1 - Math.exp(-dt * 0.5)
      s.vx += (f.x * 0.5 - s.vx) * k
      s.vy += (f.y * 0.5 - s.vy) * k
      s.x += s.vx * dt
      s.y += s.vy * dt
    }
    this.stars = this.stars.filter((s) => s.age < s.life)
  }

  sample(x: number, y: number) {
    const { gw, gh, box } = this
    const i = Math.max(0, Math.min(gw - 1, Math.round(((x - box.x0) / (box.x1 - box.x0)) * (gw - 1))))
    const j = Math.max(0, Math.min(gh - 1, Math.round(((y - box.y0) / (box.y1 - box.y0)) * (gh - 1))))
    return { x: this.fx[j * gw + i], y: this.fy[j * gw + i] }
  }

  private shapes(dt: number) {
    if (this.level < 3) return
    const s = this.shape
    if (!s) {
      this.shapeWait -= dt
      if (this.shapeWait > 0) return
      const most = Math.min(SHAPES.length, 2 + Math.floor((this.level - 3) / 1.5))
      const d = SHAPES[(this.shapeN * 5 + 1 + Math.floor(this.rnd() * 2)) % most]
      this.shapeN++
      const turn = this.rnd() < 0.5 ? -1 : 1
      const { w, h } = this.play
      const tall = h > w
      this.shape = { age: 0, done: 0, edges: d.edges, pts: d.pts.map(([a, b]) => ({ x: (tall ? b : a) * w * 1.25 * turn, y: (tall ? a : b) * h * 1.25, lit: false, k: 0 })) }
      return
    }
    s.age += dt
    for (const q of s.pts) if (q.lit) q.k = Math.min(1, q.k + dt * 2)
    if (s.done) {
      s.done += dt
      if (s.done > 9) {
        this.shape = null
        this.shapeWait = 14
      }
    }
  }

  private point(star: NewStar) {
    const s = this.shape
    if (!s || s.done) return
    let hit = null as Shape['pts'][number] | null
    let near = 1.7
    for (const q of s.pts) {
      const d = Math.hypot(q.x - star.x, q.y - star.y)
      if (!q.lit && d < near) {
        near = d
        hit = q
      }
    }
    if (!hit) return
    hit.lit = true
    const n = s.pts.filter((q) => q.lit).length
    this.events.push({ type: 'point', x: hit.x, y: hit.y, n })
    if (n === s.pts.length) {
      s.done = 0.001
      this.events.push({ type: 'shape', shape: s, sec: PAY * 3.2 * n })
    }
  }
}

