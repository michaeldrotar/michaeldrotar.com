import { clamp } from '../../scenes/fx'

/**
 * The breathing game, without its picture. The star's edge rises while held
 * and sinks when let go. Embers lie along breaths taken in advance by the very
 * same lungs, so there is always a way of breathing that meets every one.
 */
export interface Ember {
  /** When it reaches the edge, and how full the breath should be then (0 to 1). */
  t: number
  u: number
  /** Element, from helium (1) to iron (6), which is only a cinder. */
  kind: number
  /** 0 meets the edge at the top, 1 at the bottom. */
  voice: 0 | 1
  /** Lies off the path; only a flash or a stray breath finds it. */
  stray: boolean
  big: boolean
  /** Seconds of play this ember stands for. */
  gap: number
  state: 'coming' | 'fused' | 'missed'
  at: number
}

export type BreathEvent =
  | { type: 'fuse'; e: Ember; pay: number; q: number; quiet: boolean }
  | { type: 'miss'; e: Ember }
  | { type: 'cinder'; e: Ember }
  | { type: 'breath'; n: number }
  | { type: 'flash' }

type Phrase = [boolean, number][]
const IN = true
const OUT = false
/** Breaths by the mastery they ask for. Every one empties fully, so the player always finds the way back. */
const PHRASES: { from: number; p: Phrase }[] = [
  { from: 0, p: [[IN, 4.7], [OUT, 5.7]] },
  { from: 0, p: [[IN, 5.6], [OUT, 5.9]] },
  { from: 1, p: [[IN, 2.4], [OUT, 2.9], [IN, 4.8], [OUT, 5.8]] },
  { from: 1, p: [[IN, 2.6], [OUT, 0.8], [IN, 3], [OUT, 6.2]] },
  { from: 2, p: [[IN, 5], [OUT, 2.3], [IN, 1.1], [OUT, 5.4]] },
  { from: 4, p: [[IN, 5], [OUT, 2.8], [IN, 2.8], [OUT, 6.2]] },
  { from: 5, p: [[IN, 7], [OUT, 7.2]] },
  { from: 6, p: [[IN, 1.8], [OUT, 0.8], [IN, 1.6], [OUT, 0.8], [IN, 3.2], [OUT, 6.6]] },
  { from: 8, p: [[IN, 5], [OUT, 2.6], [IN, 2.4], [OUT, 2.6], [IN, 2.6], [OUT, 6.6]] },
]
/** Spacing of embers, in beats. */
const RHYTHMS: { from: number; r: number[] }[] = [
  { from: 0, r: [1] },
  { from: 2, r: [1, 1, 0.5, 0.5, 1] },
  { from: 3, r: [1.5, 0.5, 1, 1] },
  { from: 5, r: [0.75, 0.75, 1.5, 1] },
  { from: 7, r: [1.5, 1.5, 1, 0.5, 0.5, 1] },
]
export const BEAT = 0.82
const STEP = 1 / 30
/** How far ahead the breath is laid out. */
export const AHEAD = 34
/** Without a new breath for this long, the star goes back to breathing by itself. */
const REST = 13
/** Seconds of progress for each second well breathed. */
const RATE = 22

/** One moment of the lungs: quick in the middle, slow near full and near empty, never abrupt. */
export function lungs(s: { u: number; v: number }, held: boolean, dt: number) {
  const to = held ? 0.335 * Math.sqrt(Math.max(0, 1.03 - s.u)) : -0.27 * Math.sqrt(Math.max(0, s.u + 0.03))
  s.v = to + (s.v - to) * Math.exp(-2.7 * dt)
  s.u += s.v * dt
  if (s.u < 0 || s.u > 1) {
    s.u = clamp(s.u)
    s.v = 0
  }
}

export interface BreathOpts {
  level: number
  /** Width of the edge's touch. */
  breath: number
  flash: boolean
  /** How many elements the star makes. */
  kinds: number
  /** 0 to 1: how much iron has gathered. */
  iron: number
}

export class Breath {
  u = 0.05
  v = 0
  t = 0
  held = false
  /** The star breathes by itself until someone joins in. */
  auto = true
  /** Warmth of the chain, 0 to 1. */
  warm = 0
  /** Whole breaths followed in a row. */
  streak = 0
  /** How long a full breath has been held, 0 to 1, and whether a flash is waiting. */
  full = 0
  ready = true
  embers: Ember[] = []
  events: BreathEvent[] = []
  private since = 99
  private flashAt = -99
  private path: number[] = []
  private keys: boolean[] = []
  private from = 0
  private hand = { u: 0.05, v: 0 }
  private nextEmber = 1.2
  private nextStray = 6
  private last = -1
  private beat = 0
  private rhythm = RHYTHMS[0].r
  private phrases: { end: number; all: number; got: number }[] = []

  constructor(public o: BreathOpts, private rnd: () => number = Math.random) {
    this.grow()
  }

  /** Half-width of the edge's touch, as a part of a breath. */
  get touch() {
    return 0.135 * this.o.breath ** 0.8
  }
  /** Fullness of the ideal breath at a moment. */
  ideal(t: number) {
    const x = clamp((t - this.from) / STEP, 0, this.path.length - 1.001)
    const i = Math.floor(x)
    return this.path[i] + (this.path[i + 1] - this.path[i]) * (x - i)
  }
  /** Whether the ideal breath is drawing in at a moment. */
  drawing(t: number) {
    return this.keys[clamp(Math.floor((t - this.from) / STEP), 0, this.keys.length - 1)]
  }

  press(held: boolean) {
    if (held === this.held && !this.auto) return
    if (held) {
      if (this.auto) this.warm = this.streak = 0
      this.auto = false
    }
    this.held = held
    this.since = 0
  }

  /** Lay out more of the breath, and the embers along it. */
  private grow() {
    const { level, kinds, flash, iron } = this.o
    while (this.from + this.path.length * STEP < this.t + AHEAD) {
      const open = PHRASES.filter((x) => x.from <= level)
      // A plain breath between the longer ones, and never the same twice running.
      let i = this.last > 1 && this.rnd() < 0.5 ? 0 : Math.floor(this.rnd() * open.length)
      if (i === this.last) i = (i + 1) % open.length
      this.last = i
      const t0 = this.from + this.path.length * STEP
      const rhythms = RHYTHMS.filter((x) => x.from <= level)
      this.rhythm = rhythms[Math.floor(this.rnd() * rhythms.length)].r
      const turns: number[] = []
      for (const [held, dur] of open[i].p) {
        for (let k = Math.round(dur / STEP); k > 0; k--) {
          this.path.push(this.hand.u)
          this.keys.push(held)
          lungs(this.hand, held, STEP)
        }
        turns.push(this.from + this.path.length * STEP)
      }
      const end = this.from + this.path.length * STEP
      const phrase = { end, all: 0, got: 0 }
      while (this.nextEmber < end) {
        const gap = this.rhythm[this.beat++ % this.rhythm.length] * BEAT
        const t = this.nextEmber
        const big = turns.some((x) => Math.abs(x + 0.15 - t) < gap / 2)
        // Mostly helium; the heavier, the rarer.
        let kind = 1
        while (kind < Math.min(5, kinds) && this.rnd() < 0.42) kind++
        const two = level >= 3 && this.beat % 2 === 0
        this.add(t, this.ideal(t), kind, 0, big, two ? gap * 0.6 : gap)
        phrase.all++
        if (two) {
          // The second voice answers half a beat later, from the other side.
          const at = t + (level >= 6 ? BEAT * 0.5 : 0)
          this.add(at, this.ideal(at), Math.min(5, Math.max(1, kinds - 1)), 1, false, gap * 0.4)
          phrase.all++
        }
        this.nextEmber += gap
      }
      this.phrases.push(phrase)
      while (this.nextStray < end) {
        const t = this.nextStray
        const on = this.ideal(t)
        const off = on > 0.5 ? on - 0.42 - this.rnd() * 0.3 : on + 0.42 + this.rnd() * 0.3
        const voice = level >= 3 && this.rnd() < 0.5 ? 1 : 0
        if (off > 0.05 && off < 0.98) {
          if (flash && this.rnd() < 0.5) this.add(t, off, 1, voice, false, 0.3, true)
          else if (iron > 0.08) this.add(t, off, 6, voice, false, 0, true)
        }
        this.nextStray += 1.5 + this.rnd() * (6 - 3 * iron)
      }
    }
    this.embers.sort((a, b) => a.t - b.t)
  }
  private add(t: number, u: number, kind: number, voice: 0 | 1, big: boolean, gap: number, stray = false) {
    this.embers.push({ t, u, kind, voice, stray, big, gap, state: 'coming', at: 0 })
  }

  update(dt: number) {
    this.t += dt
    this.since += dt
    if (!this.auto && this.since > REST) {
      this.auto = true
      this.held = false
    }
    if (this.auto) {
      // Breathing in its sleep: along the path, however far away it starts.
      const to = this.ideal(this.t)
      const u = this.u
      this.u += (to - u) * (1 - Math.exp(-1.6 * dt)) + (to - this.ideal(this.t - dt)) * 0.75
      this.u = clamp(this.u)
      this.v = dt > 0 ? (this.u - u) / dt : 0
      this.warm += (0.12 - this.warm) * (1 - Math.exp(-dt))
      this.full = 0
    } else {
      lungs(this, this.held, dt)
      this.holdFull(dt)
    }
    const w = this.touch
    for (const e of this.embers) {
      if (e.t > this.t) break
      if (e.state !== 'coming') continue
      const off = Math.abs(this.u - e.u)
      if (off < (this.auto ? 0.3 : e.kind === 6 ? w * 0.7 : w)) this.fuse(e, 1 - off / w)
      else if (this.t - e.t > 0.55) {
        e.state = 'missed'
        e.at = this.t
        if (!e.stray && !this.auto) {
          this.warm = Math.max(0, this.warm - 0.12)
          this.events.push({ type: 'miss', e })
        }
      }
    }
    while (this.phrases[0] && this.phrases[0].end + 0.7 < this.t) {
      const p = this.phrases.shift()!
      if (this.auto) continue
      this.streak = p.got >= p.all * 0.85 ? this.streak + 1 : 0
      if (this.streak) this.events.push({ type: 'breath', n: this.streak })
    }
    // Forget what is long past.
    if (this.embers[0] && this.embers[0].t < this.t - 6) this.embers = this.embers.filter((e) => e.t > this.t - 5)
    const old = Math.floor((this.t - 8 - this.from) / STEP)
    if (old > 300) {
      this.path.splice(0, old)
      this.keys.splice(0, old)
      this.from += old * STEP
    }
    this.grow()
  }

  private fuse(e: Ember, q: number) {
    e.state = 'fused'
    e.at = this.t
    if (e.kind === 6) {
      if (this.auto) return
      this.warm *= 0.8
      this.events.push({ type: 'cinder', e })
      return
    }
    const p = !e.stray && this.phrases.find((x) => x.end > e.t)
    if (p) p.got++
    let pay = 0
    if (!this.auto) {
      this.warm += (1 - this.warm) * 0.08
      pay = e.gap * RATE * (0.3 + 0.7 * this.warm) * (0.8 + 0.2 * clamp(q))
    }
    this.events.push({ type: 'fuse', e, pay, q: clamp(q), quiet: this.auto })
  }

  /** A full breath, held a moment, lights the whole shell. */
  private holdFull(dt: number) {
    if (this.u < 0.4 && this.t - this.flashAt > 16) this.ready = true
    const on = this.o.flash && this.ready && this.held && this.u > 0.94
    this.full = on ? this.full + dt / 1.1 : Math.max(0, this.full - dt * 2)
    if (this.full < 1) return
    this.full = 0
    this.ready = false
    this.flashAt = this.t
    this.events.push({ type: 'flash' })
    for (const e of this.embers) {
      if (e.state !== 'coming' || e.t > this.t + 3.2) continue
      if (e.kind === 6) {
        e.state = 'missed'
        e.at = this.t
      } else this.fuse(e, 1)
    }
  }
}
