import type { Game } from '../../core/game'
import type { PhaseId } from '../../core/types'
import type { FlagName } from '../../data/stats'
import { ballsInPlay } from '../loop/engine'

/**
 * The court, for the Dark, the Court, the Rally and the Loop. `u` runs from the
 * player (−1) to the Other (+1); `v` runs across, from −W to W.
 */
export const W = 0.6
export const FACE = 0.96

export type MoteKind = 'quicken' | 'split' | 'charge' | 'lantern' | 'prism'
export interface Ball {
  u: number; v: number; du: number; dv: number
  speed: number
  /** Extra balls fade away after a while. */
  life: number
  /** Seconds it still waits in the middle before it is served. */
  wait: number
  quick: number; charge: number; lantern: number; prism: number
  spin: number
  /** 0 to 1: how hard a paddle is drawing it in. */
  drawn: number
}
export interface Mote { kind: MoteKind; u: number; v: number; age: number; life: number }
export interface Spark { u: number; v: number; du: number; dv: number; age: number; life: number }
export interface Paddle {
  v: number; vel: number; half: number; energy: number; tired: boolean; flash: number
  /** 0 to 1: how hard its field is pulling a ball in. */
  field: number
}

export type CourtEvent =
  | { type: 'hit'; mine: boolean; u: number; v: number; e: number; still: boolean; rally: number; ball: Ball }
  | { type: 'miss'; u: number; v: number; last: boolean }
  | { type: 'score'; u: number; v: number; e: number }
  | { type: 'mote'; kind: MoteKind; u: number; v: number; ball: Ball }
  | { type: 'spark'; u: number; v: number; chain: number }
  | { type: 'wall'; u: number; v: number }
  | { type: 'lunge'; v: number }
  | { type: 'serve' }

const MOTES: [MoteKind, FlagName][] = [['quicken', 'motes'], ['split', 'split'], ['charge', 'charge'], ['lantern', 'lantern'], ['prism', 'prism']]

export class CourtSim {
  me: Paddle = { v: 0, vel: 0, half: 0.1, energy: 1, tired: false, flash: 0, field: 0 }
  other: Paddle = { v: 0, vel: 0, half: 0.12, energy: 1, tired: false, flash: 0, field: 0 }
  balls: Ball[] = []
  motes: Mote[] = []
  sparks: Spark[] = []
  events: CourtEvent[] = []
  /** Where the player wants to be. */
  target: number | null = null
  /** The Loop: where the player pulls from, and how much pull is left. */
  well: { u: number; v: number } | null = null
  pull = 1
  rally = 0
  chain = 0
  t = 0
  private chainT = 0
  private serveIn = 1.5
  private moteIn = 1.5
  private sparkIn = 1
  private lungeIn = 0
  lunging = 0
  private othersAim = 0
  private othersEye = 0
  /** What the Other has picked up from watching: grows through the Court, along with the player's stars. */
  private learned = 1
  /** 0 to 1: how gently the Other plays. It eases off when it is winning. */
  private ease = 0.3
  /** Who the next ball from the middle goes to: 1 is the Other. */
  private toward: 1 | -1 = 1
  private touched = 0

  constructor(private g: Game, private rnd: () => number = Math.random) {
    this.phase = g.s.phase
  }

  /** Which phase's rules apply; differs from the game's own phase when revisiting. */
  phase: PhaseId = 1
  /** In the Loop, and in lives that remember, nobody needs to steer. */
  auto = false
  /** The player is looking at something else and cannot steer. Balls may still find the paddle, and those that do not cost nothing. */
  away = false
  private wasAway = false
  /** The rally as the player left it. */
  private left = 0
  /** Balls that were already on their way when the player looked back. */
  private excused = new Set<Ball>()

  /** How far a rested paddle can go before it tires. */
  private reach() { return 0.36 * this.g.stat('stamina') }

  private cruise() {
    const g = this.g
    if (this.phase === 1) return 0.34 + 0.025 * Math.min(10, g.s.count.hits ?? 0)
    if (this.phase >= 4) return 0.95
    return 0.6 * g.stat('ballSpeed') * (1 + Math.min(0.35, this.rally * 0.012))
  }

  private serve() {
    if (this.phase === 2 || this.phase === 3) return this.serveFromMiddle()
    const first = !(this.g.s.count.hits ?? 0) && this.phase === 1
    const from = first ? 0.55 : FACE - 0.03
    const v = first ? this.me.v : this.other.v
    const b: Ball = { u: from, v, du: -1, dv: 0, speed: this.cruise(), life: Infinity, wait: 0, quick: 0, charge: 0, lantern: 0, prism: 0, spin: 0, drawn: 0 }
    this.balls.push(b)
    if (!first) this.send(b, -1, this.phase === 1 ? this.near(0.12 + 0.03 * (this.g.s.count.hits ?? 0)) : this.near(0.75))
    this.events.push({ type: 'serve' })
  }

  /** By turns to each side, slowly at first and never far from whoever receives it. */
  private serveFromMiddle() {
    this.learned = 0.9 + 0.7 * (this.g.s.phase > 2 ? 1 : this.g.progress())
    const dir = this.toward
    this.toward = dir === 1 ? -1 : 1
    const b: Ball = { u: 0, v: 0, du: dir, dv: 0, speed: this.cruise() * 0.5, life: Infinity, wait: 0.8, quick: 0, charge: 0, lantern: 0, prism: 0, spin: 0, drawn: 0 }
    this.send(b, dir, this.near(0.3, dir === 1 ? this.other : this.me))
    this.balls.push(b)
    this.events.push({ type: 'serve' })
  }

  /** A place to land within `d` of a paddle, kept on the court. */
  private near(d: number, p = this.me) {
    const lim = W - 0.08
    return Math.max(-lim, Math.min(lim, p.v + (this.rnd() * 2 - 1) * d))
  }

  /** Aim a ball so that it lands at `v` on the far face, straight if it can. */
  private send(b: Ball, dir: 1 | -1, v: number) {
    const dist = Math.abs(dir * FACE - b.u)
    const a = Math.atan2(v - b.v, dist)
    b.du = Math.cos(a) * dir
    b.dv = Math.sin(a)
  }

  /**
   * Keep a rally from settling into a straight line: a shot that would land on the
   * waiting paddle is sent just past its edge. The surer the player's aim, the further.
   */
  private stir(b: Ball, dir: 1 | -1, sure: number) {
    const p = dir === 1 ? this.other : this.me
    const least = (p.half + 0.03 + this.rnd() * 0.12) * sure
    const d = this.land(b, dir * FACE).v - p.v
    if (Math.abs(d) >= least) return
    const lim = W - 0.04
    let side = Math.sign(d) || (this.rnd() < 0.5 ? -1 : 1)
    if (Math.abs(p.v + side * least) > lim) side = -side
    this.send(b, dir, p.v + side * least)
  }

  /** Where a ball will cross a face, allowing for the walls. */
  land(b: Ball, face: number): { v: number; t: number } {
    const t = (face - b.u) / (b.du * b.speed || 1e-6)
    if (t < 0) return { v: b.v, t: Infinity }
    const lim = W - 0.02
    let v = b.v + b.dv * b.speed * t + lim
    const p = 4 * lim
    v = ((v % p) + p) % p
    return { v: (v > 2 * lim ? p - v : v) - lim, t }
  }

  update(dt: number) {
    const n = Math.max(1, Math.ceil(dt / (1 / 60)))
    for (let i = 0; i < n; i++) this.step(dt / n)
  }

  private step(dt: number) {
    const g = this.g
    this.t += dt
    this.me.half = 0.095 * g.stat('size') * (this.phase === 1 ? 1.3 : 1)
    // A rival is small. A partner grows to match the player.
    const match = this.phase < 3 ? 0.09 : this.me.half
    this.other.half = this.t < 0.1 ? match : this.other.half + (match - this.other.half) * (1 - Math.exp(-dt * 1.5))
    this.me.flash *= Math.exp(-dt * 4)
    this.other.flash *= Math.exp(-dt * 4)
    this.me.field *= Math.exp(-dt * 6)
    this.other.field *= Math.exp(-dt * 6)
    if (this.away !== this.wasAway) {
      this.wasAway = this.away
      if (this.away) this.left = this.rally
      else this.excused = new Set(this.balls.filter((b) => b.du < 0))
    }
    this.movePaddle(dt)
    this.moveOther(dt)

    const main = this.balls.filter((b) => b.life === Infinity).length
    const want = this.phase >= 4 ? ballsInPlay(g) : Math.round(g.stat('balls'))
    if (main < want) {
      this.serveIn -= dt * (main ? 0.4 : 1)
      if (this.serveIn <= 0) {
        this.serve()
        this.serveIn = 1.4
      }
    }
    for (const b of this.balls) this.moveBall(b, dt)
    this.balls = this.balls.filter((b) => b.life > 0)

    if ((this.phase === 2 || this.phase === 3) && g.has('motes')) this.spawnMotes(dt)
    if (this.phase >= 4) this.spawnSparks(dt)
    else this.sparks = []
    if (this.chain && this.t - this.chainT > 2.6) this.chain = 0
    if (this.well) {
      this.touched = this.t
      this.pull = Math.max(0, this.pull - dt * 0.16)
    } else this.pull = Math.min(1, this.pull + dt * 0.55)
  }

  private threat(face: number, dir: number) {
    let best: { v: number; t: number } | null = null
    for (const b of this.balls) {
      if (b.du * dir <= 0 || b.wait > 0) continue
      const l = this.land(b, face)
      if (!best || l.t < best.t) best = l
    }
    return best
  }

  private movePaddle(dt: number) {
    const g = this.g
    const p = this.me
    const lim = W - 0.02 - p.half
    if (this.phase >= 4) {
      const t = this.threat(-FACE, -1)
      const to = Math.max(-lim, Math.min(lim, t ? t.v : 0))
      const v = p.v
      p.v += (to - p.v) * (1 - Math.exp(-dt * 7))
      p.vel = (p.v - v) / dt
      p.energy = 1
      return
    }
    let to = this.target
    if (to === null && this.auto) to = this.threat(-FACE, -1)?.v ?? 0
    this.lungeIn -= dt
    this.lunging = Math.max(0, this.lunging - dt)
    const max = 0.24 * g.stat('speed')
    let vel = 0
    if (to !== null && !p.tired) {
      const d = Math.max(-lim, Math.min(lim, to)) - p.v
      if (g.has('lunge') && this.lungeIn <= 0) {
        const t = this.threat(-FACE, -1)
        // Lunge only when walking there would be too late.
        if (t && t.t < 1.2 && Math.abs(d) > 0.05 && Math.abs(t.v - p.v) > p.half + max * t.t * 0.9 && Math.sign(t.v - p.v) === Math.sign(d)) {
          this.lunging = 0.28
          this.lungeIn = 7
          this.events.push({ type: 'lunge', v: p.v })
        }
      }
      const top = this.lunging > 0 ? 1.1 * g.stat('lunge') : max
      vel = Math.sign(d) * Math.min(top, Math.abs(d) / Math.max(dt, 1 / 60) * 0.35)
      if (Math.abs(d) < 0.004) vel = 0
    }
    this.walk(p, vel, this.lunging > 0 ? Infinity : this.reach(), g.stat('recovery'), dt)
  }

  /** Move a paddle and spend its stamina. Between points both catch their breath. */
  private walk(p: Paddle, vel: number, reach: number, recovery: number, dt: number) {
    p.v += vel * dt
    p.vel = vel
    const rest = this.balls.every((b) => b.wait > 0) ? 5 : Math.abs(vel) > 0.01 ? 0.25 : 1
    p.energy = Math.min(1, p.energy - (Math.abs(vel) * dt) / reach + dt * 0.13 * recovery * rest)
    if (p.energy <= 0) {
      p.energy = 0
      p.tired = true
    } else if (p.tired && p.energy > 0.45) p.tired = false
  }

  private moveOther(dt: number) {
    const p = this.other
    const t = this.threat(FACE, 1)
    const lim = W - 0.02 - p.half
    if (this.phase >= 4 || this.phase === 1) {
      const to = Math.max(-lim, Math.min(lim, t ? t.v : 0))
      p.vel = (to - p.v) * 7
      p.v += (to - p.v) * (1 - Math.exp(-dt * 7))
      return
    }
    // It plays by the player's rules: it sees the ball late, judges it roughly, and tires.
    const g = this.g
    this.othersEye = t ? this.othersEye + dt : 0
    const effort = this.phase === 2 ? this.learned * (1 - 0.45 * this.ease) : this.learned
    const speed = effort * g.stat('other')
    const stamina = effort * g.stat('otherStamina')
    const chasing = t && this.othersEye > 0.4 / speed
    const to = chasing ? t.v + this.othersAim * p.half : p.energy > 0.7 ? p.v * 0.6 : p.v
    const d = Math.max(-lim, Math.min(lim, to)) - p.v
    const vel = p.tired || Math.abs(d) < 0.004 ? 0 : Math.sign(d) * Math.min(0.24 * speed * (chasing ? 1 : 0.5), Math.abs(d) * 8)
    this.walk(p, vel, 0.36 * stamina, stamina, dt)
  }

  private moveBall(b: Ball, dt: number) {
    const g = this.g
    if (b.wait > 0) {
      b.wait -= dt
      return
    }
    b.life -= dt
    if (this.phase >= 4 && this.well && this.pull > 0) {
      const du = this.well.u - b.u
      const dv = this.well.v - b.v
      const r2 = du * du + dv * dv + 0.03
      const f = (0.55 * g.stat('pull') * Math.min(1, this.pull * 2)) / r2 ** 0.9
      b.du += (du / Math.sqrt(r2)) * f * dt
      b.dv += (dv / Math.sqrt(r2)) * f * dt
      const l = Math.hypot(b.du, b.dv) || 1
      b.du /= l
      b.dv /= l
    } else if (Math.abs(b.du) < 0.35) {
      b.du = (Math.sign(b.du) || 1) * Math.min(0.35, Math.abs(b.du) + dt * 0.5)
      const l = Math.hypot(b.du, b.dv)
      b.du /= l
      b.dv /= l
    }
    b.drawn *= Math.exp(-dt * 5)
    this.attract(b, dt)
    const aim = this.cruise() * (b.quick > 0 ? 1.4 : 1) * (b.lantern > 0 ? 0.72 : 1)
    b.speed += (aim - b.speed) * (1 - Math.exp(-dt * 2))
    b.u += b.du * b.speed * dt
    b.v += b.dv * b.speed * dt
    const lim = W - 0.02
    if (Math.abs(b.v) > lim) {
      b.v = Math.sign(b.v) * (2 * lim - Math.abs(b.v))
      b.dv = -Math.sign(b.v) * Math.abs(b.dv)
      this.events.push({ type: 'wall', u: b.u, v: b.v })
    }
    for (const m of this.motes) if (Math.hypot(m.u - b.u, m.v - b.v) < 0.085) this.takeMote(m, b)
    if (this.sparks.length)
      for (const s of this.sparks)
        if (s.life > 0 && Math.hypot(s.u - b.u, s.v - b.v) < 0.062) {
          s.life = 0
          if (this.t - this.touched < 2) {
            this.chain++
            this.chainT = this.t
            this.events.push({ type: 'spark', u: s.u, v: s.v, chain: this.chain })
          }
        }

    if (this.phase >= 4 && Math.abs(b.u) >= FACE && b.u * b.du > 0) {
      // Two balls can land at once. The paddle reaches just far enough for the second.
      const p = b.du < 0 ? this.me : this.other
      p.v = Math.max(b.v - p.half, Math.min(b.v + p.half, p.v))
      this.strike(b, b.du < 0)
    } else if (b.du < 0 && b.u <= -FACE) {
      if (b.u < -1.12) this.lose(b, true)
      else if (b.u > -1.02 && Math.abs(b.v - this.me.v) <= this.me.half + 0.022) this.strike(b, true)
    } else if (b.du > 0 && b.u >= FACE) {
      if (this.phase === 1) this.strike(b, false)
      else if (b.u > 1.12) this.lose(b, false)
      else if (b.u < 1.02 && Math.abs(b.v - this.other.v) <= this.other.half + 0.022) this.strike(b, false)
    }
  }

  /** Whether a paddle has a field. Once they play by themselves, both do. */
  magnetic(mine: boolean) {
    return this.phase >= 4 || (this.phase > 1 && mine && this.g.has('magnet'))
  }
  /** How far out a field takes hold. */
  fieldRange() {
    return 0.35 * Math.sqrt(this.g.stat('magnet'))
  }
  /** A field bends the last stretch of a ball's path towards the paddle. It forgives a near miss, no more. */
  private attract(b: Ball, dt: number) {
    const mine = b.du < 0
    if (!this.magnetic(mine)) return
    const p = mine ? this.me : this.other
    const range = this.fieldRange()
    const away = FACE - Math.abs(b.u)
    const off = p.v - b.v
    if (b.u * b.du < 0 || away < 0 || away > range || Math.abs(off) < p.half * 0.6) return
    const near = 1 - away / range
    b.dv += Math.sign(off) * 1.5 * this.g.stat('magnet') * near * dt
    const l = Math.hypot(b.du, b.dv)
    b.du /= l
    b.dv /= l
    p.field = Math.max(p.field, near)
    b.drawn = Math.max(b.drawn, near)
  }

  /** What a ball's motes multiply its next hit by. */
  boost(b: Ball) {
    const p = this.g.stat('motePow')
    return (b.charge > 0 ? 1 + 1.5 * p : 1) * (b.lantern > 0 ? 1 + p : 1) * (b.prism > 0 ? 1 + 2 * p : 1) * (b.quick > 0 ? 1 + 0.3 * p : 1)
  }

  private strike(b: Ball, mine: boolean) {
    const g = this.g
    const p = mine ? this.me : this.other
    b.u = mine ? -FACE : FACE
    const off = Math.max(-1, Math.min(1, (b.v - p.v) / (p.half + 0.02)))
    const dir = mine ? 1 : -1
    p.flash = 1
    if (this.phase >= 4) {
      const a = off * 0.7 + (this.rnd() - 0.5) * 0.9
      b.du = Math.cos(a) * dir
      b.dv = Math.sin(a)
      this.stir(b, dir, 1)
      this.rally++
      this.events.push({ type: 'hit', mine, u: b.u, v: b.v, e: 0, still: false, rally: this.rally, ball: b })
      return
    }
    this.rally++
    g.best('bestRally', this.rally)
    if (mine) {
      this.othersAim = (this.rnd() * 2 - 1) * 0.7
      const c = Math.min(1, g.stat('control'))
      const a = off * 0.85 * c + (this.rnd() * 2 - 1) * 0.6 * (1 - c)
      if (this.phase === 1) this.send(b, 1, this.near(0.3))
      else {
        b.du = Math.cos(a)
        b.dv = Math.sin(a)
        this.stir(b, 1, c)
      }
    } else {
      const spread = this.phase === 1 ? 0.12 + 0.03 * (g.s.count.hits ?? 0) : Math.min(0.85, (this.reach() * (g.has('otherAim') ? 0.9 : 1.1) + this.me.half) * (this.phase === 2 ? 1 - 0.45 * this.ease : 1))
      this.send(b, -1, this.near(spread))
      if (this.phase > 1) this.stir(b, -1, Math.min(1, g.stat('control')))
    }
    const share = mine ? 1 : Math.min(1, g.stat('otherHit'))
    let e = 0
    const still = mine && g.has('clean') && Math.abs(p.vel) < 0.01
    if (share > 0) {
      e = g.stat('hit') * share * (b.speed / 0.6) * this.rallyBonus()
      if (still) e *= g.stat('clean')
      e *= this.boost(b)
    }
    for (const k of ['quick', 'charge', 'lantern', 'prism'] as const) if (b[k] > 0) b[k]--
    this.excused.delete(b)
    if (mine) {
      g.bump('hits')
      if (still) g.bump('still')
    }
    this.events.push({ type: 'hit', mine, u: b.u, v: b.v, e, still, rally: this.rally, ball: b })
  }

  rallyBonus() {
    const g = this.g
    if (this.phase < 3) return 1 + 0.02 * Math.min(20, this.rally)
    return 1 + 0.05 * g.stat('rallyPow') * Math.min(this.rally, 40 * g.stat('rallyCap')) ** 0.85
  }

  private lose(b: Ball, mine: boolean) {
    const g = this.g
    const spare = b.life !== Infinity || this.balls.filter((x) => x.life > 0).length > 1
    b.life = 0
    if (mine && !this.auto && this.phase < 4 && (this.away || this.excused.has(b))) {
      if (!spare) this.rally = Math.min(this.rally, this.left)
      return void this.events.push({ type: 'miss', u: b.u, v: b.v, last: false })
    }
    if (mine) {
      // A split ball that gets away costs nothing.
      if (this.phase === 2 && !spare) {
        g.bump('lost')
        this.ease = Math.min(1, this.ease + 0.25)
      }
      this.events.push({ type: 'miss', u: b.u, v: b.v, last: !spare })
    }
    else {
      const e = this.phase === 2 ? 3 * g.stat('hit') * g.stat('score') : 0
      this.events.push({ type: 'score', u: b.u, v: b.v, e })
      if (this.phase === 2) {
        g.bump('won')
        this.ease = Math.max(0, this.ease - 0.15)
      }
    }
    if (!spare) this.rally = Math.floor(this.rally * Math.min(0.9, g.stat('rallyKeep')))
  }

  private spawnMotes(dt: number) {
    const g = this.g
    for (const m of this.motes) m.age += dt
    this.motes = this.motes.filter((m) => m.age < m.life)
    this.moteIn -= dt * g.stat('moteRate')
    if (this.moteIn > 0 || this.motes.length >= 3) return
    this.moteIn = 6
    const kinds = MOTES.filter(([, f]) => g.has(f))
    const kind = kinds[Math.floor(this.rnd() * kinds.length)][0]
    let u = 0
    let v = 0
    // Not on top of another one.
    for (let i = 0; i < 6; i++) {
      u = (this.rnd() - 0.5) * 1.1
      v = (this.rnd() - 0.5) * 0.9
      if (!this.motes.some((m) => Math.hypot(m.u - u, m.v - v) < 0.22)) break
    }
    this.motes.push({ kind, u, v, age: 0, life: 22 })
  }

  private takeMote(m: Mote, b: Ball) {
    if (m.age >= m.life) return
    m.age = m.life
    if (m.kind === 'quicken') b.quick = 4
    if (m.kind === 'charge') b.charge = 6
    if (m.kind === 'lantern') b.lantern = 4
    if (m.kind === 'prism') b.prism = 4
    if (m.kind === 'split') this.balls.push({ ...b, dv: -b.dv || 0.3, life: 25 * this.g.stat('motePow') })
    this.g.bump('motes')
    this.events.push({ type: 'mote', kind: m.kind, u: m.u, v: m.v, ball: b })
  }

  private spawnSparks(dt: number) {
    for (const s of this.sparks) {
      s.age += dt
      s.u += s.du * dt
      s.v += s.dv * dt
    }
    this.sparks = this.sparks.filter((s) => s.age < s.life)
    this.sparkIn -= dt * this.g.stat('spark')
    if (this.sparkIn > 0 || this.sparks.length > 46) return
    this.sparkIn = 2.4
    // A small drifting figure: a curve, a ring or a line.
    const n = 7 + Math.floor(this.rnd() * 5)
    const cu = (this.rnd() - 0.5) * 1.1
    const cv = (this.rnd() - 0.5) * 0.6
    const a = this.rnd() * Math.PI
    const kind = Math.floor(this.rnd() * 3)
    const du = (this.rnd() - 0.5) * 0.05
    const dv = (this.rnd() - 0.5) * 0.05
    for (let i = 0; i < n; i++) {
      const k = i / (n - 1) - 0.5
      let x = k * 0.62
      let y = kind === 0 ? 0 : 0.16 * Math.sin(k * Math.PI * 2)
      if (kind === 2) {
        x = 0.16 * Math.cos((i / n) * Math.PI * 2)
        y = 0.16 * Math.sin((i / n) * Math.PI * 2)
      }
      const u = cu + x * Math.cos(a) - y * Math.sin(a)
      const v = cv + x * Math.sin(a) + y * Math.cos(a)
      if (Math.abs(v) < W - 0.05 && Math.abs(u) < 0.82) this.sparks.push({ u, v, du, dv, age: -i * 0.05, life: 16 })
    }
  }
}

/**
 * Stands in for a person. A `keen` one works out where the ball will land; anyone
 * else follows the ball with their eyes, as most people do, and wears themselves out.
 */
export class CourtBot {
  private seen = 0
  private aim = 0
  private last = 0
  constructor(private sim: CourtSim, private skill = 0.8, private rnd: () => number = Math.random, private keen = true) {}
  update(dt: number) {
    const s = this.sim
    let best: { v: number; t: number; now: number } | null = null
    for (const b of s.balls) if (b.du < 0 && b.wait <= 0) { const l = s.land(b, -FACE); if (!best || l.t < best.t) best = { ...l, now: b.v } }
    if (!best) {
      this.seen = 0
      // Drift home while there is nothing to do.
      s.target = s.me.energy > 0.7 ? s.me.v * 0.5 : null
      return
    }
    this.seen += dt
    if (this.seen < 0.35) return
    if (!this.keen) {
      // Only close to the paddle is it clear where the ball is going.
      s.target = best.t < 0.8 ? best.v : best.now
      return
    }
    if (this.t(best.v)) this.aim = (this.rnd() * 2 - 1) * (1.1 - this.skill) * 0.16
    s.target = best.v + this.aim
  }
  private t(v: number) {
    const moved = Math.abs(v - this.last) > 0.05
    this.last = v
    return moved
  }
}
