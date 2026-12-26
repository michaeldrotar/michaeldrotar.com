import { TAU, clamp, near } from '../../scenes/fx'

/**
 * What happens inside the vessel, without any drawing. Every flight is planned
 * when it starts: the ball picks a paddle that has time to reach it, and lands
 * on the beat. Loose balls follow short phrases written like rhythms, so that
 * one sweep of the shield can gather several.
 */
export const BEAT = 0.68
/** Where the player's shield runs, outside the paddles. */
export const SHIELD_R = 1.085
const BALL = 0.02
/** Seconds without input before the shield sleeps and pays nothing. */
const SLEEP = 9

export const turn = (from: number, to: number) => {
  const d = (to - from) % TAU
  return d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d
}

/** [beat, angle, twin?]: a twin is two balls at once, close enough for one shield. */
type Note = [number, number, 1?]
interface Pattern { from: number; len: number; notes: Note[] }
const PATTERNS: Pattern[] = [
  { from: 0, len: 2, notes: [[0, 0]] },
  { from: 0, len: 3, notes: [[0, 0], [1, 0.7]] },
  { from: 0, len: 4, notes: [[0, 0], [1, 0.6], [2, 1.2]] },
  { from: 1, len: 4, notes: [[0, 0], [1, 0.75], [2, 0]] },
  { from: 1, len: 4, notes: [[0, 0], [2, 2]] },
  { from: 2, len: 4, notes: [[0, 0], [0.5, 0.4], [1, 0.8], [1.5, 1.2]] },
  { from: 3, len: 2, notes: [[0, 0, 1]] },
  { from: 3, len: 4, notes: [[0, 0], [1, 0.7], [2, 1.4, 1]] },
  { from: 4, len: 5, notes: [[0, 0], [0.5, 0.42], [1, 0.84], [1.5, 1.26], [2, 1.68], [3, 2.3]] },
  { from: 5, len: 4, notes: [[0, 0], [0.75, 0.55], [1.5, 1.1], [2, 1.5]] },
  { from: 6, len: 4, notes: [[0, 0, 1], [1, 0.9, 1], [2, 1.8, 1]] },
  { from: 7, len: 4, notes: [[0, 0], [0.5, 0.6], [1, 0.25], [1.5, 0.85], [2, 0.5], [2.5, 1.1]] },
  { from: 9, len: 6, notes: [[0, 0], [0.5, 0.62], [1, 1.24], [1.5, 1.86], [2, 2.48], [2.5, 3.1], [3, 3.72], [4, 4.6, 1]] },
  { from: 11, len: 5, notes: [[0, 0, 1], [0.75, 0.6], [1.5, 1.2, 1], [2.25, 1.8], [3, 2.4, 1]] },
]

export interface Phrase { left: number; missed: boolean; sec: number; weight: number; root: number; size: number }
export interface Loose { t: number; a: number; gold: boolean; step: number; phrase: Phrase; ball: Ball | null }
export interface Ball {
  x: number; y: number
  x0: number; y0: number; x1: number; y1: number
  t0: number; t1: number
  /** Angle on the rim where this flight ends. */
  a: number
  /** Set while the ball is on its way out. */
  loose: Loose | null
  /** Seconds since it slipped past, or −1. */
  gone: number
  /** Glow left over from being caught. */
  hot: number
  born: number
}
interface Task { t: number; a: number; dodge: boolean }
export interface Pad { a: number; todo: Task[]; hit: number }
export type SwarmEvent =
  | { type: 'bounce'; a: number; x: number; y: number; pad: number }
  | { type: 'chord'; x0: number; y0: number; x1: number; y1: number }
  | { type: 'catch'; a: number; x: number; y: number; gold: boolean; sec: number; clean: number; step: number; root: number; twin: boolean }
  | { type: 'miss'; a: number; x: number; y: number }
  | { type: 'phrase'; sec: number; size: number; root: number; a: number }

export class Swarm {
  t = 0
  balls: Ball[] = []
  pads: Pad[] = []
  loose: Loose[] = []
  events: SwarmEvent[] = []
  shield = Math.PI / 2
  aim = Math.PI / 2
  /** Keyboard steering, −1 to 1. */
  steer = 0
  private spin = 0
  /** Half the shield's length, in radians. */
  half = 0.26
  /** 0 to 1: how long the streak has been. */
  heat = 0
  streak = 0
  idle = 99
  level = 0
  /** 0: straight sides, 1: a circle. */
  round = 0
  pace = 0.8
  want = 6
  private nextBeat = 4
  private lastA = Math.PI / 2
  private lastCatch = -1
  private bars = 0

  constructor(public sides: number, private rnd: () => number = Math.random) {
    this.shape(sides)
  }

  /** Number of straight sides, each with its own paddle. */
  shape(sides: number) {
    this.sides = sides
    const old = this.pads
    this.pads = Array.from({ length: sides }, (_, i) => {
      const a = (i / sides) * TAU
      const o = old.find((p) => Math.abs(turn(p.a, a)) < TAU / sides / 2)
      return { a: o ? o.a : a, todo: [], hit: o ? o.hit : 9 }
    })
    for (const b of this.balls) if (!b.loose && b.gone < 0) this.pads[this.sector(b.a)].todo.push({ t: b.t1, a: b.a, dodge: false })
    for (const l of this.loose) if (l.ball) this.sidestep(l)
  }

  get awake() {
    return this.idle < SLEEP
  }
  sector(a: number) {
    const n = this.sides
    return ((Math.round((a / TAU) * n) % n) + n) % n
  }
  /** Distance from the centre to the wall. */
  rim(a: number) {
    const w = TAU / this.sides
    const off = a - Math.round(a / w) * w
    const flat = (0.5 + 0.5 * Math.cos(w / 2)) / Math.cos(off)
    return flat + (1 - flat) * this.round
  }
  /** Half a paddle, in radians. */
  get padHalf() {
    return Math.min(0.16, (TAU / this.sides) * 0.23)
  }

  touch() {
    this.idle = 0
  }

  update(dt: number) {
    this.t += dt
    this.idle += dt
    this.steerShield(dt)
    this.conduct()
    this.rescue()
    for (const p of this.pads) this.movePad(p, dt)
    for (const b of this.balls) this.fly(b, dt)
    this.balls = this.balls.filter((b) => b.gone < 1.6)
    const inside = this.balls.reduce((n, b) => n + (b.gone < 0 ? 1 : 0), 0)
    if (inside < this.want && this.rnd() < dt * 2.5) this.spawn()
  }

  private steerShield(dt: number) {
    this.spin = near(this.spin, this.steer * 3.6, 12, dt)
    if (this.steer) this.idle = 0
    this.aim += this.spin * dt
    this.shield += turn(this.shield, this.aim) * (1 - Math.exp(-20 * dt))
  }

  /** Write the next phrase once the last one is nearly over. */
  private conduct() {
    const start = this.nextBeat * BEAT
    if (start > this.t + 3) return
    const pool = this.awake ? PATTERNS.filter((p) => p.from <= this.level) : PATTERNS.slice(0, 2)
    // Lean toward what mastery opened most recently.
    let pick = this.rnd() * pool.reduce((n, _, i) => n + 1 + i * 0.35, 0)
    const p = pool.find((_, i) => (pick -= 1 + i * 0.35) <= 0) ?? pool[0]
    const rest = this.awake ? Math.max(0, 1.5 - this.level * 0.2) : 4
    const len = Math.ceil((p.len + rest) * 2) / 2
    const dir = this.rnd() < 0.5 ? -1 : 1
    const from = this.lastA + dir * (0.45 + this.rnd() * 0.9)
    const size = p.notes.reduce((n, x) => n + (x[2] ? 2 : 1), 0)
    const gold = this.level > 0 && this.rnd() < 0.16
    const phrase: Phrase = { left: size, missed: false, sec: len * BEAT, weight: size + (gold ? 2 : 0), root: [0, 3, 1, 4, 2][this.bars++ % 5], size }
    p.notes.forEach(([beat, a, twin], step) => {
      const last = step === p.notes.length - 1
      const at = from + dir * a
      const spread = Math.min(0.2, this.half * 0.55)
      for (const s of twin ? [-1, 1] : [0])
        this.loose.push({ t: start + beat * BEAT, a: at + s * spread, gold: gold && last && s < 1, step, phrase, ball: null })
      this.lastA = at
    })
    this.loose.sort((x, y) => x.t - y.t)
    this.nextBeat += len
  }

  private movePad(p: Pad, dt: number) {
    p.hit += dt
    while (p.todo.length && p.todo[0].t < this.t - (p.todo[0].dodge ? 0.12 : 0)) p.todo.shift()
    const next = p.todo[0]
    if (!next) return
    const left = Math.max(0.03, next.t - this.t)
    p.a += turn(p.a, next.a) * Math.min(1, (dt * 2.6) / left)
  }

  private fly(b: Ball, dt: number) {
    b.hot = Math.max(0, b.hot - dt * 0.7)
    b.born += dt
    const k = (this.t - b.t0) / (b.t1 - b.t0)
    b.x = b.x0 + (b.x1 - b.x0) * k
    b.y = b.y0 + (b.y1 - b.y0) * k
    if (b.gone >= 0) return void (b.gone += dt)
    if (k < 1) return
    const l = b.loose
    if (!l) {
      b.x = b.x1
      b.y = b.y1
      const pad = this.sector(b.a)
      this.pads[pad].hit = 0
      this.events.push({ type: 'bounce', a: b.a, x: b.x, y: b.y, pad })
      return this.launch(b)
    }
    const off = Math.abs(turn(this.shield, b.a))
    if (this.awake && off <= this.half + 0.035) this.caught(b, l, off)
    // A moment of grace while the ball is still crossing the shield's path.
    else if (this.t - b.t1 > 0.09) this.lost(b, l)
  }

  private caught(b: Ball, l: Loose, off: number) {
    const ph = l.phrase
    this.streak++
    this.heat += (1 - this.heat) * 0.08
    const clean = 1 - Math.min(1, off / this.half)
    const sec = RATE * ph.sec * 0.75 * ((l.gold ? 3 : 1) / ph.weight) * this.bonus * (0.85 + 0.25 * clean)
    this.events.push({ type: 'catch', a: b.a, x: b.x1, y: b.y1, gold: l.gold, sec, clean, step: l.step, root: ph.root, twin: this.t - this.lastCatch < 0.06 })
    this.lastCatch = this.t
    this.finish(l)
    b.x = b.x1
    b.y = b.y1
    b.hot = 1
    b.loose = null
    this.launch(b)
  }
  private lost(b: Ball, l: Loose) {
    l.phrase.missed = true
    if (this.awake) {
      this.streak = 0
      this.heat *= 0.55
    } else this.heat *= 0.8
    b.gone = 0
    this.events.push({ type: 'miss', a: b.a, x: b.x, y: b.y })
    this.finish(l)
  }
  private finish(l: Loose) {
    this.loose = this.loose.filter((x) => x !== l)
    const ph = l.phrase
    if (--ph.left === 0 && !ph.missed) this.events.push({ type: 'phrase', sec: RATE * ph.sec * 0.25 * this.bonus, size: ph.size, root: ph.root, a: l.a })
  }
  /** What the streak multiplies rewards by. */
  get bonus() {
    return 0.6 + 0.4 * this.heat
  }

  spawn() {
    const b: Ball = { x: 0, y: 0, x0: 0, y0: 0, x1: 0, y1: 0, t0: 0, t1: 0, a: 0, loose: null, gone: -1, hot: 0, born: 0 }
    const a = this.rnd() * TAU
    b.x = Math.cos(a) * 0.12
    b.y = Math.sin(a) * 0.12
    this.balls.push(b)
    this.launch(b, false)
    return b
  }

  /** Choose where a ball goes next, from where it is now. */
  private launch(b: Ball, chord = true) {
    if (chord) this.events.push({ type: 'chord', x0: b.x0, y0: b.y0, x1: b.x, y1: b.y })
    b.x0 = b.x
    b.y0 = b.y
    b.t0 = this.t
    for (const l of this.loose) {
      if (l.ball) continue
      const lead = l.t - this.t
      if (lead > 2.7) break
      const r = SHIELD_R - 0.018 - BALL
      const x = Math.cos(l.a) * r
      const y = Math.sin(l.a) * r
      const v = Math.hypot(x - b.x, y - b.y) / Math.max(0.01, lead)
      if (lead < 0.95 || v > 1.35 || v < 0.3) continue
      b.x1 = x
      b.y1 = y
      b.t1 = l.t
      b.a = l.a
      b.loose = l
      l.ball = b
      this.sidestep(l)
      return
    }
    let best = -Infinity
    const w = TAU / this.sides
    const reach = w / 2 - this.padHalf - 0.02
    const here = Math.atan2(b.y, b.x)
    for (let i = 0; i < 9; i++) {
      const k = Math.floor(this.rnd() * this.sides)
      const a = k * w + (this.rnd() * 2 - 1) * Math.max(0, reach)
      const r = this.rim(a) - 0.036 - BALL
      const x = Math.cos(a) * r
      const y = Math.sin(a) * r
      const d = Math.hypot(x - b.x, y - b.y)
      const grid = BEAT / 4
      const t = Math.ceil((this.t + d / (this.pace * (0.85 + this.rnd() * 0.3))) / grid) * grid
      let score = Math.min(0, Math.abs(turn(here, a)) - 1.2) + this.rnd() * 0.15
      for (const q of this.pads[k].todo) {
        const gap = Math.abs(q.t - t)
        score -= Math.max(0, 0.3 + Math.abs(turn(q.a, a)) * 0.6 - gap) * (q.dodge ? 8 : 5)
      }
      if (score <= best) continue
      best = score
      b.x1 = x
      b.y1 = y
      b.t1 = t
      b.a = a
    }
    this.assign(this.pads[this.sector(b.a)], { t: b.t1, a: b.a + (this.rnd() - 0.5) * this.padHalf, dodge: false })
  }

  /** The paddle on duty lets a loose ball by. */
  private sidestep(l: Loose) {
    const k = this.sector(l.a)
    const mid = (k / this.sides) * TAU
    const side = turn(mid, l.a) > 0 ? -1 : 1
    this.assign(this.pads[k], { t: l.t, a: mid + side * (TAU / this.sides / 2 - this.padHalf) * 0.9, dodge: true })
  }
  private assign(p: Pad, task: Task) {
    let i = p.todo.length
    while (i > 0 && p.todo[i - 1].t > task.t) i--
    p.todo.splice(i, 0, task)
  }

  /** A loose ball nobody was in place to carry comes out of the core. */
  rescue() {
    for (const l of this.loose) {
      const lead = l.t - this.t
      if (l.ball || lead > 0.95) continue
      const b = this.spawn()
      this.pads[this.sector(b.a)].todo = this.pads[this.sector(b.a)].todo.filter((q) => q.t !== b.t1)
      b.x0 = b.x = Math.cos(l.a) * 0.1
      b.y0 = b.y = Math.sin(l.a) * 0.1
      const r = SHIELD_R - 0.018 - BALL
      Object.assign(b, { x1: Math.cos(l.a) * r, y1: Math.sin(l.a) * r, t0: this.t, t1: this.t + Math.max(0.6, lead), a: l.a, loose: l })
      l.ball = b
      this.sidestep(l)
    }
  }
}

/** Seconds of progress per second for a flawless player on a long streak. */
const RATE = 21.5

export const shieldHalf = (stat: number) => clamp(0.26 * stat, 0.2, 0.62)
export const swarmSize = (balls: number) => Math.round(clamp(3 + balls * 0.85, 5, 34))
