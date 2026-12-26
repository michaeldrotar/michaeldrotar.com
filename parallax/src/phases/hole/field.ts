/**
 * Throwing light round a hole: the rules, without any drawing. Distances are in
 * scene units, with the launch orbit at OUTER and the edge of the dark at `h`.
 */
export const OUTER = 4.4
/** A ball this far out has got away. */
export const GONE = 8.5
export const MAX_SPEED = 3.7
export const MIN_SPEED = 0.35
const GM = 22
const STEP = 1 / 180

export interface Ball {
  x: number; y: number; vx: number; vy: number
  /** Angular momentum, which decides whether the hole can hold on to it. */
  l: number
  /** Total angle travelled round the hole. */
  turn: number
  t: number
  throw: Throw
  dead: boolean
}
export interface Throw { id: number; balls: number; live: number; chain: number; loops: number; sec: number }

export type Shape = 'mote' | 'thread' | 'arc' | 'spiral' | 'wheel' | 'paddle' | 'ring' | 'hexagon'
export interface Light { x: number; y: number; lx: number; ly: number; taken: number; group: Group; near: number }
export interface Group {
  shape: Shape
  gold: boolean
  lights: Light[]
  /** Angle round the hole, and distance of the figure's own centre from it. */
  a: number
  w: number
  r: number
  /** The figure's own turning. */
  s: number
  ws: number
  /** Seconds since it appeared, and when it fades. */
  t: number
  life: number
  /** Throw that has taken all of it so far, 0 before, −1 once shared. */
  by: number
  left: number
}

export interface Rules {
  pick(l: Light, b: Ball, sec: number): void
  whole(g: Group, b: Ball, sec: number): void
  loop(b: Ball, sec: number): void
  fall(b: Ball, sec: number): void
  away(b: Ball): void
}

/** Where a ball whirls: the unsteady orbit just outside the dark. */
export const whirl = (h: number) => 1.22 * h

/** Move one ball by STEP. Newton's pull, a barrier that gives way close in, and a slow loss of motion there. */
function step(b: { x: number; y: number; vx: number; vy: number; l: number }, h: number) {
  const s2 = (whirl(h) / 1.316) ** 2
  const pull = () => {
    const r2 = b.x * b.x + b.y * b.y
    const r = Math.sqrt(r2)
    const a = -(GM + (3 * b.l * b.l * s2 * s2) / (r2 * r2 * r)) / (r2 * r)
    b.vx += b.x * a * STEP * 0.5
    b.vy += b.y * a * STEP * 0.5
  }
  pull()
  b.x += b.vx * STEP
  b.y += b.vy * STEP
  pull()
  const q = h / Math.sqrt(b.x * b.x + b.y * b.y)
  const drag = 1 - (0.012 + 0.3 * q * q * q * q * q) * STEP
  b.vx *= drag
  b.vy *= drag
  b.l = b.x * b.vy - b.y * b.vx
}

/** Where a throw would go: points at even spacing, and its closest approach on the first pass. */
export function predict(a: number, vx: number, vy: number, h: number, length: number, gap = 0.16) {
  const b = { x: Math.cos(a) * OUTER, y: Math.sin(a) * OUTER, vx, vy, l: 0 }
  b.l = b.x * vy - b.y * vx
  const pts: { x: number; y: number }[] = []
  let gone = 0
  let near = { x: b.x, y: b.y, r: OUTER }
  let last = OUTER
  let turned = false
  let falls = false
  for (let i = 0; i < 2600; i++) {
    const x = b.x
    const y = b.y
    step(b, h)
    const d = Math.hypot(b.x - x, b.y - y)
    if (gone < length && Math.floor((gone + d) / gap) > Math.floor(gone / gap)) pts.push({ x: b.x, y: b.y })
    gone += d
    const r = Math.hypot(b.x, b.y)
    if (!turned && r < near.r) near = { x: b.x, y: b.y, r }
    if (r > last && near.r < OUTER - 0.05) turned = true
    last = r
    if (r < h) { falls = true; break }
    if (r > GONE || (turned && gone >= length)) break
  }
  return { pts, near, falls: falls && !turned, length: gone }
}

/** How far a ball thrown now would go round before it falls in or gets away. */
export function flight(a: number, vx: number, vy: number, h: number, most = 12) {
  const b = { x: Math.cos(a) * OUTER, y: Math.sin(a) * OUTER, vx, vy, l: 0 }
  b.l = b.x * vy - b.y * vx
  const path: { x: number; y: number }[] = []
  let turn = 0
  let end: 'falls' | 'away' | 'flies' = 'flies'
  for (let i = 0; i * STEP < most; i++) {
    const x = b.x
    const y = b.y
    step(b, h)
    turn += Math.atan2(x * b.y - y * b.x, x * b.x + y * b.y)
    if (i % 9 === 0) path.push({ x: b.x, y: b.y })
    const r = Math.hypot(b.x, b.y)
    if (r < h) { end = 'falls'; break }
    if (r > GONE) { end = 'away'; break }
  }
  return { path, loops: Math.abs(turn) / (Math.PI * 2), end }
}

export class Field {
  h = 1
  level = 0
  balls: Ball[] = []
  groups: Group[] = []
  private left = 0
  private wait = 0
  private ids = 0
  constructor(private on: Rules, private rnd: () => number = Math.random) {}

  /** Throw `n` balls from angle `a` on the outer orbit. */
  launch(a: number, vx: number, vy: number, n: number) {
    const t: Throw = { id: ++this.ids, balls: n, live: n, chain: 0, loops: 0, sec: 0 }
    for (let i = 0; i < n; i++) {
      const turn = (i - (n - 1) / 2) * 0.05
      const c = Math.cos(turn)
      const s = Math.sin(turn)
      const b: Ball = { x: Math.cos(a) * OUTER, y: Math.sin(a) * OUTER, vx: vx * c - vy * s, vy: vx * s + vy * c, l: 0, turn: 0, t: 0, throw: t, dead: false }
      b.l = b.x * b.vy - b.y * b.vx
      this.balls.push(b)
    }
    return t
  }

  update(dt: number) {
    this.left += dt
    while (this.left >= STEP) {
      this.left -= STEP
      for (const b of this.balls) if (!b.dead) this.move(b)
    }
    if (this.balls.some((b) => b.dead)) this.balls = this.balls.filter((b) => !b.dead)
    for (const g of this.groups) {
      g.t += dt
      g.a += g.w * dt
      g.s += g.ws * dt
      this.place(g)
      for (const l of g.lights) {
        if (l.taken) l.taken += dt
        l.near = 0
      }
    }
    this.sweep()
    this.groups = this.groups.filter((g) => g.t < g.life && g.lights.some((l) => l.taken < 0.5))
    // Something new drifts in as places empty.
    this.wait -= dt
    const alive = this.groups.filter((g) => g.left > 0)
    const figures = alive.filter((g) => g.shape !== 'mote').length
    if (this.wait <= 0) {
      if (figures < Math.min(5, 3 + this.level / 3)) this.add(this.pickShape())
      else if (alive.length - figures < 4) this.add('mote')
      this.wait = figures < 2 ? 0.3 : 0.9
    }
  }

  /** Fill the sky at once, for the start of a visit. */
  seed() {
    for (let i = 0; i < 3; i++) this.add(this.pickShape())
    for (let i = 0; i < 4; i++) this.add('mote')
    for (const g of this.groups) g.t = this.rnd() * 6
  }

  private move(b: Ball) {
    const x = b.x
    const y = b.y
    step(b, this.h)
    b.t += STEP
    const loops = Math.floor(Math.abs(b.turn) / (Math.PI * 2))
    b.turn += Math.atan2(x * b.y - y * b.x, x * b.x + y * b.y)
    const w = b.throw
    if (Math.floor(Math.abs(b.turn) / (Math.PI * 2)) > loops && loops + 1 > w.loops) {
      w.loops = loops + 1
      this.pay(w, 2 + 1.2 * Math.min(6, w.loops), (sec) => this.on.loop(b, sec))
    }
    const r = Math.hypot(b.x, b.y)
    if (r < this.h) {
      b.dead = true
      w.live--
      // The last thing it does is ring, louder the longer it held on.
      const share = 1 / w.balls
      this.pay(w, (5 * Math.min(8, Math.abs(b.turn) / (Math.PI * 2)) + 0.8 * Math.min(20, w.chain)) * share, (sec) => this.on.fall(b, sec))
    } else if (r > GONE) {
      b.dead = true
      w.live--
      this.on.away(b)
    }
  }
  private pay(w: Throw, sec: number, tell: (sec: number) => void) {
    // A sky full of throws shares its light, so that aiming beats hurrying.
    const flying = new Set(this.balls.map((b) => b.throw.id)).size
    sec *= 2.4 / (1 + 0.4 * Math.max(0, flying - 2))
    w.sec += sec
    tell(sec)
  }

  private sweep() {
    for (const b of this.balls)
      for (const g of this.groups) {
        if (g.t < 0.4) continue
        for (const l of g.lights) {
          if (l.taken) continue
          const d = Math.hypot(l.x - b.x, l.y - b.y)
          if (d < 0.75) l.near = Math.max(l.near, 1 - d / 0.75)
          if (d < 0.3) this.take(l, b)
        }
      }
  }
  private take(l: Light, b: Ball) {
    const w = b.throw
    const g = l.group
    l.taken = 0.001
    g.left--
    g.by = g.by === 0 || g.by === w.id ? w.id : -1
    w.chain++
    const many = (1 + 0.2 * Math.min(16, w.chain - 1)) * (1 + 0.3 * Math.min(6, w.loops)) * w.balls ** -1
    this.pay(w, 2.7 * many * (g.gold ? 1.6 : 1), (sec) => this.on.pick(l, b, sec))
    if (!g.left && g.by === w.id && g.lights.length > 2) this.pay(w, g.lights.length * 2.2 * (g.gold ? 1.8 : 1), (sec) => this.on.whole(g, b, sec))
  }

  private place(g: Group) {
    const c = Math.cos(g.s)
    const s = Math.sin(g.s)
    const C = Math.cos(g.a)
    const S = Math.sin(g.a)
    for (const l of g.lights) {
      const x = g.r + l.lx * c - l.ly * s
      const y = l.lx * s + l.ly * c
      l.x = x * C - y * S
      l.y = x * S + y * C
    }
  }

  private pickShape(): Shape {
    const known: Shape[] = ['thread', 'thread', 'arc']
    if (this.level >= 1) known.push('paddle')
    if (this.level >= 2) known.push('spiral', 'thread')
    if (this.level >= 3) known.push('ring')
    if (this.level >= 4) known.push('wheel')
    if (this.level >= 6) known.push('hexagon', 'spiral')
    // Rather something that is not out there already.
    for (let i = 0; i < 4; i++) {
      const s = known[Math.floor(this.rnd() * known.length)]
      if (!this.groups.some((g) => g.shape === s && g.left > 0) || i === 3) return s
    }
    return 'thread'
  }

  add(shape: Shape) {
    const R = this.rnd
    const lively = Math.min(1, 0.25 + this.level / 10)
    const way = R() < 0.5 ? 1 : -1
    const g: Group = { shape, gold: false, lights: [], a: R() * 6.283, w: way * (0.012 + 0.03 * R() * lively), r: 0, s: 0, ws: 0, t: 0, life: 70 + R() * 50, by: 0, left: 0 }
    const put = (lx: number, ly: number) => g.lights.push({ x: 0, y: 0, lx, ly, taken: 0, group: g, near: 0 })
    const inner = whirl(this.h) + 0.3
    const size = Math.min(5, Math.floor(this.level / 2))
    if (shape === 'mote') {
      g.r = inner + 0.4 + (OUTER - inner - 0.5) * Math.sqrt(R())
      put(0, 0)
    } else if (shape === 'thread') {
      // Laid along a throw that works, so there is always one to find.
      const p = this.course()
      const n = 5 + size
      const from = 5 + Math.floor(R() * 5)
      let last: { x: number; y: number } | null = null
      for (const q of p.slice(from)) {
        if (g.lights.length >= n) break
        const r = Math.hypot(q.x, q.y)
        if (r < inner || r > OUTER + 0.1 || (last && Math.hypot(q.x - last.x, q.y - last.y) < 0.62)) continue
        if (g.lights.some((l) => Math.hypot(q.x - l.lx, q.y - l.ly) < 0.5)) continue
        put(q.x, q.y)
        last = q
      }
    } else if (shape === 'arc') {
      const r = inner + 0.35 + R() * (OUTER - inner - 0.9)
      const n = 5 + Math.floor(size / 2)
      const gap = 0.62 / r
      for (let i = 0; i < n; i++) put(Math.cos((i - n / 2) * gap) * r, Math.sin((i - n / 2) * gap) * r)
    } else if (shape === 'spiral') {
      const n = 7 + size
      for (let i = 0; i < n; i++) {
        const k = i / (n - 1)
        const r = OUTER - 0.3 - (OUTER - 0.3 - inner) * k
        const a = way * 2.4 * k ** 0.9 * 1.15
        put(Math.cos(a) * r, Math.sin(a) * r)
      }
    } else if (shape === 'wheel') {
      // Goes round the hole by itself.
      const r = inner + 0.5 + R() * 1.2
      const n = 6 + Math.floor(size / 2)
      for (let i = 0; i < n; i++) put(Math.cos((i / n) * 6.283) * r, Math.sin((i / n) * 6.283) * r)
      g.w = way * (0.1 + 0.08 * lively)
    } else {
      // Echoes of earlier phases.
      g.gold = true
      g.r = 2.75 + R() * 0.8
      g.ws = way * 0.12
      if (shape === 'paddle') for (let i = 0; i < 5; i++) put(0, (i - 2) * 0.3)
      if (shape === 'ring') for (let i = 0; i < 8; i++) put(Math.cos((i / 8) * 6.283) * 0.55, Math.sin((i / 8) * 6.283) * 0.55)
      if (shape === 'hexagon') for (let i = 0; i < 6; i++) put(Math.cos((i / 6) * 6.283) * 0.56, Math.sin((i / 6) * 6.283) * 0.56)
    }
    if (!g.lights.length) return
    g.left = g.lights.length
    // Turn it to wherever the sky is emptiest.
    let roomy = -1
    let to = g.a
    for (let i = 0; i < 7; i++) {
      g.a = R() * 6.283
      this.place(g)
      const room = this.room(g)
      if (room > roomy) { roomy = room; to = g.a }
    }
    g.a = to
    this.place(g)
    this.groups.push(g)
  }

  /** How clear a figure is of all the others: its lights' distances to their nearest, up to 0.7. */
  private room(g: Group) {
    let sum = 0
    for (const l of g.lights) {
      let near = 0.7
      for (const q of this.groups) for (const o of q.lights) if (!o.taken) near = Math.min(near, Math.hypot(o.x - l.x, o.y - l.y))
      sum += near
    }
    return sum / g.lights.length
  }

  /** A throw from angle 0 that goes well round the hole. */
  private course() {
    let best: { x: number; y: number }[] = []
    let top = -1
    for (let i = 0; i < 14; i++) {
      const v = 1.5 + this.rnd() * 1.9
      const a = Math.PI + (this.rnd() < 0.5 ? 1 : -1) * (0.35 + this.rnd() * 0.95)
      const f = flight(0, Math.cos(a) * v, Math.sin(a) * v, this.h, 7)
      const score = Math.min(1.4, f.loops) + this.rnd() * 0.5
      if (score > top) { top = score; best = f.path }
    }
    return best
  }
}
