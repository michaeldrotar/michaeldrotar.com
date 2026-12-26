/**
 * The merge game: orbs fall from the rim towards a core, settle on one another,
 * and two alike that touch become one of the next size. Units: the rim is 100.
 */
export const RIM = 100
export const SIZES = 10
export const radius = (size: number) => 5.4 * 1.21 ** size

/** warm: pays double when it merges. wild: becomes one with whatever it touches first. */
export type Trait = 'warm' | 'wild' | null
export interface Orb {
  id: number
  x: number; y: number
  px: number; py: number
  vx: number; vy: number
  r: number
  size: number
  trait: Trait
  age: number
  /** Which drop it came from, so that chains can be told apart. */
  drop: number
  /** 1 just after a merge, fading. */
  flash: number
  /** Has touched something. */
  down: boolean
  /** Seconds left in which merging still counts as a well-aimed drop. */
  aim: number
}
export interface Next { size: number; trait: Trait }

export type GatherEvent =
  | { type: 'merge'; x: number; y: number; size: number; chain: number; sec: number; wish: boolean; warm: boolean }
  | { type: 'land'; x: number; y: number; size: number }
  | { type: 'sink'; sec: number }
  | { type: 'fall'; mass: number; sec: number; n: number }
  | { type: 'fallen' }

const H = 1 / 240
const PULL = 230
/** Seconds the pile may stand past the rim before it falls in. */
const PATIENCE = 3
const FALL = 1.7
const WAIT = 0.5
const CALM = 0.95
export const FLOW = 10

export interface SimOpts { rng?: () => number; drop?: number; level?: number; core?: number }

export class GatherSim {
  orbs: Orb[] = []
  events: GatherEvent[] = []
  next: Next = { size: 0, trait: null }
  after: Next = { size: 0, trait: null }
  held: Next | null = null
  /** Grows a little with every fall. */
  core = 11
  extra = 0
  /** Slow turning of the whole pile, radians a second. */
  turn = 0.02
  /** 0 to 1: how close the pile is to falling in. */
  strain = 0
  /** Counts up while everything is falling into the core. */
  falling = 0
  wait = 0
  /** A size the core is asking for, once the player is ready for it. */
  wish = -1
  biggest = 0
  chain = 0
  /** Drops in a row that met their match. A miss only takes one off. */
  flow = 0
  drops = 0
  level: number
  drop: number
  private rng: () => number
  /** 1 at an unhurried pace. Dropping faster than CALM earns no more, so there is no need to hurry. */
  private ease = 1
  private since = 9
  private acc = 0
  private n = 1
  private chainT = 0
  private swapped = false

  constructor(o: SimOpts = {}) {
    this.rng = o.rng ?? Math.random
    this.level = o.level ?? 0
    this.drop = o.drop ?? 1
    if (o.core) this.core = o.core
    this.next = this.pick()
    this.after = this.pick()
  }

  get base() { return this.core + this.extra }
  get ready() { return this.wait <= 0 && !this.falling }
  get mass() { return this.orbs.reduce((m, b) => m + 2 ** b.size, 0) }

  private pick(): Next {
    // Mostly small. `drop` flattens the fall-off, which makes larger ones common.
    const k = 0.46 * Math.min(2, this.drop) ** 0.6
    let size = 0
    while (size < 4 && this.rng() < k) size++
    const t = this.rng()
    const trait = this.level >= 3 && t < 0.03 ? 'wild' : this.level >= 1 && t < 0.11 ? 'warm' : null
    return { size, trait }
  }

  swap() {
    if (this.swapped || this.falling) return false
    const h = this.held
    this.held = this.next
    if (h) this.next = h
    else this.shift()
    this.swapped = true
    return true
  }
  private shift() {
    this.next = this.after
    this.after = this.pick()
  }

  release(angle: number): Orb | null {
    if (!this.ready) return null
    const r = radius(this.next.size)
    const d = RIM + 6
    const o = this.add(Math.cos(angle) * d, Math.sin(angle) * d, this.next.size, this.next.trait)
    o.vx = -Math.cos(angle) * 40
    o.vy = -Math.sin(angle) * 40
    o.r = r
    o.drop = ++this.drops
    o.aim = 0.45
    this.shift()
    this.swapped = false
    this.wait = WAIT
    this.ease += (Math.min(1, this.since / CALM) - this.ease) * 0.3
    this.since = 0
    return o
  }

  add(x: number, y: number, size: number, trait: Trait = null): Orb {
    const o: Orb = { id: this.n++, x, y, px: x, py: y, vx: 0, vy: 0, r: radius(size), size, trait, age: 0, drop: 0, flash: 0, down: false, aim: 0 }
    this.orbs.push(o)
    return o
  }

  /** How far from the centre an orb dropped at this angle would first touch, and what. */
  sight(angle: number, r: number): { d: number; hit: Orb | null } {
    const c = Math.cos(angle)
    const s = Math.sin(angle)
    let d = this.base + r
    let hit: Orb | null = null
    for (const b of this.orbs) {
      if (!b.down) continue
      const along = b.x * c + b.y * s
      const off = b.x * s - b.y * c
      const reach = (b.r + r) ** 2 - off * off
      if (reach <= 0 || along <= 0) continue
      const at = along + Math.sqrt(reach)
      if (at > d) {
        d = at
        hit = b
      }
    }
    return { d: Math.min(d, RIM + 6), hit }
  }

  update(dt: number) {
    this.wait -= dt
    this.since += dt
    this.chainT -= dt
    if (this.chainT <= 0) this.chain = 0
    if (this.falling) return this.fallIn(dt)
    this.acc = Math.min(this.acc + dt, 0.06)
    while (this.acc >= H) {
      this.acc -= H
      this.step()
    }
    const a = this.turn * dt
    if (a) for (const b of this.orbs) spin(b, a)
    for (const b of this.orbs) {
      b.age += dt
      b.flash = Math.max(0, b.flash - dt * 2.2)
      if (b.aim > 0 && b.down && (b.aim -= dt) <= 0) this.flow = Math.max(0, this.flow - 1)
    }
    this.watch(dt)
  }

  private step() {
    const list = this.orbs
    const base = this.base
    for (const b of list) {
      const d = Math.hypot(b.x, b.y) || 1
      b.vx -= (b.x / d) * PULL * H
      b.vy -= (b.y / d) * PULL * H
      const drag = Math.exp(-(b.down ? 3.2 : 0.4) * H)
      b.vx *= drag
      b.vy *= drag
      b.px = b.x
      b.py = b.y
      b.x += b.vx * H
      b.y += b.vy * H
      // Grow into a new size instead of appearing in it, so that nothing is thrown.
      const to = radius(b.size)
      if (b.r < to) b.r = Math.min(to, b.r + (to * H) / 0.16)
    }
    let join: [Orb, Orb] | null = null
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < list.length; i++) {
        const a = list[i]
        for (let j = i + 1; j < list.length; j++) {
          const b = list[j]
          const dx = b.x - a.x
          const dy = b.y - a.y
          const min = a.r + b.r
          const d2 = dx * dx + dy * dy
          if (d2 >= (min + 0.25) * (min + 0.25)) continue
          if (!join && this.alike(a, b)) join = [a, b]
          if (d2 >= min * min) continue
          const d = Math.sqrt(d2) || 1e-3
          const nx = d2 ? dx / d : 1
          const ny = dy / d
          const ma = a.r * a.r
          const mb = b.r * b.r
          const wa = mb / (ma + mb)
          const push = (min - d) * 0.9
          a.x -= nx * push * wa
          a.y -= ny * push * wa
          b.x += nx * push * (1 - wa)
          b.y += ny * push * (1 - wa)
          if (pass) continue
          // Friction: lose part of the sliding between the two.
          const slide = ((b.x - b.px - a.x + a.px) * -ny + (b.y - b.py - a.y + a.py) * nx) * 0.06
          a.x += -ny * slide * wa
          a.y += nx * slide * wa
          b.x -= -ny * slide * (1 - wa)
          b.y -= nx * slide * (1 - wa)
          this.touch(a)
          this.touch(b)
        }
      }
      for (const b of list) {
        const d = Math.hypot(b.x, b.y)
        const min = base + b.r
        if (d >= min) continue
        const nx = d > 1e-6 ? b.x / d : 1
        const ny = d > 1e-6 ? b.y / d : 0
        b.x = nx * min
        b.y = ny * min
        const slide = ((b.x - b.px) * -ny + (b.y - b.py) * nx) * 0.05
        b.x -= -ny * slide
        b.y -= nx * slide
        this.touch(b)
      }
    }
    for (const b of list) {
      b.vx = (b.x - b.px) / H
      b.vy = (b.y - b.py) / H
      const v = Math.hypot(b.vx, b.vy)
      if (v > 260) {
        b.vx *= 260 / v
        b.vy *= 260 / v
      }
    }
    if (join) this.join(join[0], join[1])
  }

  private touch(b: Orb) {
    if (b.down) return
    b.down = true
    this.events.push({ type: 'land', x: b.x, y: b.y, size: b.size })
  }

  private alike(a: Orb, b: Orb) {
    if (a.r < radius(a.size) * 0.97 || b.r < radius(b.size) * 0.97) return false
    return a.trait === 'wild' || b.trait === 'wild' || a.size === b.size
  }

  private join(a: Orb, b: Orb) {
    const size = Math.max(a.size, b.size) + 1
    const warm = a.trait === 'warm' || b.trait === 'warm'
    this.orbs = this.orbs.filter((o) => o !== a && o !== b)
    const ma = 2 ** a.size
    const mb = 2 ** b.size
    const x = (a.x * ma + b.x * mb) / (ma + mb)
    const y = (a.y * ma + b.y * mb) / (ma + mb)
    this.chain = this.chainT > 0 ? this.chain + 1 : 0
    this.chainT = 1.1
    if (a.aim > 0 || b.aim > 0) this.flow = Math.min(FLOW, this.flow + 1)
    const wish = size === this.wish
    const sec = (worth(size) / this.drop ** 0.7) * this.ease * (1 + 0.25 * Math.min(8, this.chain)) * (0.65 + 0.185 * this.flow) * (warm ? 2 : 1)
    if (size >= SIZES) {
      // Too heavy to stay up: the core takes it.
      this.extra = Math.min(6, this.extra + 1)
      this.events.push({ type: 'merge', x, y, size, chain: this.chain, sec, wish, warm }, { type: 'sink', sec })
      return
    }
    const o = this.add(x, y, size)
    o.r = Math.max(a.r, b.r)
    o.vx = (a.vx * ma + b.vx * mb) / (ma + mb)
    o.vy = (a.vy * ma + b.vy * mb) / (ma + mb)
    o.flash = 1
    o.down = true
    o.drop = Math.max(a.drop, b.drop)
    this.biggest = Math.max(this.biggest, size)
    this.events.push({ type: 'merge', x, y, size, chain: this.chain, sec: sec + (wish ? 2.5 * worth(size) : 0), wish, warm })
    if (wish || (this.wish < 0 && this.level >= 2 && this.biggest >= 4)) this.ask()
  }

  /** Ask for something a little out of reach. */
  private ask() {
    const top = Math.min(SIZES - 1, Math.max(4, this.biggest + 1))
    const was = this.wish
    do this.wish = 4 + Math.floor(this.rng() * (top - 3))
    while (this.wish === was && top > 4)
  }

  private watch(dt: number) {
    const over = this.orbs.some((b) => b.down && b.age > 1 && Math.hypot(b.x, b.y) + b.r > RIM && Math.hypot(b.vx, b.vy) < 60)
    this.strain = Math.max(0, Math.min(1, this.strain + (over ? dt / PATIENCE : -dt / 1.2)))
    if (this.strain >= 1 || this.orbs.length > 110) this.implode()
  }

  implode() {
    if (this.falling || !this.orbs.length) return
    const mass = this.mass
    this.falling = 1e-6
    this.events.push({ type: 'fall', mass, sec: 0.55 * mass ** 0.75, n: this.orbs.length })
  }

  private fallIn(dt: number) {
    this.falling += dt / FALL
    const k = this.falling
    for (const b of this.orbs) {
      const d = Math.hypot(b.x, b.y)
      // Outer ones turn further before they reach the middle.
      spin(b, dt * (0.6 + 5 * k * k) * (1.3 - 0.5 * Math.min(1, d / RIM)))
      const to = d * Math.exp(-dt * (0.2 + 9 * k * k * k))
      b.x *= to / d
      b.y *= to / d
      b.r = radius(b.size) * Math.min(1, 0.25 + to / 60) * (1 - 0.6 * k ** 4)
      b.age += dt
    }
    if (k < 1) return
    this.orbs = []
    this.falling = 0
    this.strain = 0
    this.wait = 0.5
    this.extra = Math.min(6, this.extra + 0.6)
    this.events.push({ type: 'fallen' })
  }
}

/** Seconds of progress for making this size. */
export const worth = (size: number) => 3 * 1.5 ** (size - 1)

function spin(b: Orb, a: number) {
  const c = Math.cos(a)
  const s = Math.sin(a)
  ;[b.x, b.y] = [b.x * c - b.y * s, b.x * s + b.y * c]
  ;[b.px, b.py] = [b.px * c - b.py * s, b.px * s + b.py * c]
  ;[b.vx, b.vy] = [b.vx * c - b.vy * s, b.vx * s + b.vy * c]
}
