import type { Gfx, RGB } from '../../gfx/gfx'
import { clamp, ease, mix, near, Particles, scale, TAU } from '../../scenes/fx'
import type { Pointer, Scene, SceneCtx, SceneFactory } from '../../scenes/scene'
import { kinds, type GatheringState } from './engine'
import { DISC, HUES, orb } from './look'
import { FLOW, GatherSim, radius, RIM } from './sim'

const VIEW = 127
/** Where the held, next and wanted orbs sit: the corners the ring leaves free. */
const SIDE = 107
const STEEL: RGB = [0.62, 0.8, 1.15]
const GOLD: RGB = [1.4, 0.95, 0.4]

interface Ripple { x: number; y: number; r: number; to: number; t: number; life: number; c: RGB }

/** The pile outlives a visit to another place. */
let kept: GatherSim | null = null

class Gathering implements Scene {
  hint = ''
  private sim: GatherSim
  private bits = new Particles(500)
  private ripples: Ripple[] = []
  private t = 0
  private aim = -Math.PI / 2
  /** Where the paddle is drawn; it follows the aim. */
  private at = -Math.PI / 2
  private still = 0
  private pulse = 0
  private show = 1
  private turnKey = 0
  private grabbed = false
  private collapses = -1
  private core = 0
  private heat = 0
  private lift = 0
  /** Pay for a fall, held until it is over. */
  private owed = 0
  /** The camera as last drawn. It is changed after each frame, and input and rewards need it back. */
  private view: { s: number; x: number; y: number } | null = null

  constructor(private ctx: SceneCtx) {
    this.hint = ctx.touch ? 'Drag to aim. Let go to drop. Matching orbs merge.' : 'Move to aim. Click to drop. Matching orbs merge.'
    this.sim = kept ?? new GatherSim({ level: ctx.level, drop: ctx.game.stat('a.drop') })
    if (!kept) this.scatter()
    kept = this.sim
    this.core = this.sim.base
  }

  /** Something is already gathering when the player arrives. */
  private scatter() {
    const s = this.sim
    for (let i = 0; i < 15; i++) {
      const a = i * 2.39996
      s.add(Math.cos(a) * (40 + i * 3.4), Math.sin(a) * (40 + i * 3.4), [0, 1, 2, 0, 3, 1, 0, 2, 1, 4, 0, 1, 2, 3, 0][i])
    }
    for (let i = 0; i < 240; i++) s.update(1 / 60)
    s.events.length = 0
    s.flow = 0
  }

  private get state() {
    return this.ctx.game.s.local[6] as GatheringState | undefined
  }

  update(dt: number) {
    const { ctx, sim } = this
    const calm = ctx.calm
    if (this.view) ctx.gfx.look(0, 0, this.view.s, this.view.x, this.view.y)
    this.t += calm ? dt * 0.35 : dt
    this.still += dt
    const age = ctx.game.progress()
    const l = this.state
    sim.level = ctx.level
    sim.drop = ctx.game.stat('a.drop')
    sim.core = 10.5 + 4 * age
    sim.turn = calm ? 0 : 0.018
    if (this.turnKey) {
      this.aim += this.turnKey * dt * 2.4
      this.still = 0
    }
    // Left alone, the shepherd keeps circling.
    if (this.still > 12) this.aim += dt * (calm ? 0.02 : 0.09)
    this.at += wrap(this.aim - this.at) * (1 - Math.exp(-(this.still > 12 ? 3 : 26) * dt))
    this.show = sim.ready ? Math.min(1, this.show + dt * 5) : 0
    this.lift = near(this.lift, radius(sim.next.size), 14, dt)
    this.pulse = near(this.pulse, 0, 1.8, dt)
    this.core = near(this.core, sim.base, 3, dt)
    this.heat = near(this.heat, l ? clamp(Math.log10(1 + l.density) / 60) : 0, 1, dt)
    if (l) {
      // The cloud in the panel fell in: a wave passes through, and the pile stays.
      if (this.collapses >= 0 && l.collapses > this.collapses) {
        this.pulse = 1
        this.ripple(0, 0, this.core, 190, 2.2, [1.2, 0.5, 0.2])
        ctx.sound.thud(0.3)
        for (let i = 0; i < 4; i++) ctx.sound.note(8 - i * 2, { vol: 0.16, delay: i * 0.12, dur: 2.5 })
      }
      this.collapses = l.collapses
    }
    sim.update(dt)
    for (const e of sim.events) this.hear(e)
    sim.events.length = 0
    this.bits.update(dt)
    for (const r of this.ripples) r.t += dt / r.life
    this.ripples = this.ripples.filter((r) => r.t < 1)
  }

  private hear(e: GatherSim['events'][number]) {
    const { ctx, sim } = this
    const { sound } = ctx
    if (e.type === 'land') {
      if (e.size < 7) sound.note(-5 + (e.size % 5), { vol: 0.07, dur: 0.5, pan: e.x / 130 })
      this.bits.burst(e.x, e.y, 3, 12, 0.35, scale(HUES[e.size], 0.8), 0.5)
    } else if (e.type === 'merge') {
      const c = HUES[Math.min(9, e.size)]
      const r = radius(e.size)
      ctx.reward(e.sec, e.x, e.y - r * 0.4, mix(c, [1, 0.95, 0.85], 0.45))
      ctx.game.bump('feat.merges')
      ctx.game.best('feat.mergeRow', e.chain + 1)
      const pan = e.x / 130
      const deg = 1 + e.size + e.chain * 2
      sound.note(deg, { vol: 0.24 + e.size * 0.025, dur: 1.2 + e.size * 0.18, pan })
      if (e.chain) sound.note(deg + 2, { vol: 0.16, dur: 1.8, pan: -pan, delay: 0.07 })
      if (e.size >= 6) {
        sound.note(e.size - 9, { vol: 0.3, dur: 3, pan })
        sound.thud(0.12 + 0.05 * (e.size - 6))
      }
      if (e.chain > 1) ctx.say(`×${e.chain + 1}`, e.x, e.y + r * 0.5, GOLD, 13 + Math.min(8, e.chain * 2))
      this.bits.burst(e.x, e.y, 5 + e.size * 3, 26 + e.size * 7, 0.45 + e.size * 0.05, scale(c, 1.3), 0.7 + e.size * 0.05)
      this.ripple(e.x, e.y, r * 0.8, r * (1.7 + e.size * 0.12), 0.55 + e.size * 0.05, c)
      if (e.wish) {
        ctx.say('Just what it wanted', e.x, e.y - r - 6, GOLD, 16)
        sound.chime(6, 4, 0.3)
        this.pulse = Math.max(this.pulse, 0.6)
      }
      if (sim.flow === FLOW) this.pulse = Math.max(this.pulse, 0.18)
    } else if (e.type === 'sink') {
      this.pulse = 1
      this.ripple(0, 0, this.core, 150, 1.8, [1.4, 1.2, 0.9])
      sound.chime(4, 6, 0.35)
      sound.thud(0.5)
      ctx.say('The core takes it', 0, -this.core - 8, GOLD, 16)
    } else if (e.type === 'fall') {
      for (let i = 0; i < 9; i++) sound.note(13 - i, { vol: 0.12 + i * 0.015, delay: i * 0.15 * (1 - i * 0.035), dur: 1.4, pan: Math.sin(i * 2) * 0.5 })
      this.owed = e.sec
    } else {
      this.pulse = 1.3
      ctx.reward(this.owed, 0, -this.core - 6, GOLD)
      this.ripple(0, 0, this.core, 210, 2.4, [1.5, 0.7, 0.3])
      this.ripple(0, 0, this.core, 130, 1.5, [1.5, 1, 0.6])
      this.bits.burst(0, 0, ctx.calm ? 30 : 110, 110, 0.7, [1.5, 0.6, 0.2], 1.6)
      sound.thud(0.7)
      sound.chime(2, 5, 0.32)
    }
  }

  private ripple(x: number, y: number, r: number, to: number, life: number, c: RGB) {
    if (this.ripples.length < 24) this.ripples.push({ x, y, r, to, t: 0, life, c })
  }

  pointer(p: Pointer) {
    this.still = 0
    const v = this.view
    if (!v) return
    const x = (p.sx - v.x) / v.s
    const y = (p.sy - v.y) / v.s
    if (p.type === 'cancel') return void (this.grabbed = false)
    if (p.type === 'down') {
      this.grabbed = !this.inSlot(x, y)
      if (!this.grabbed) return this.swap()
    }
    if (p.type !== 'up' && Math.hypot(x, y) > 9 && !(p.type === 'move' && !this.grabbed && (p.touch || this.inSlot(x, y)))) this.aim = Math.atan2(y, x)
    if (p.type === 'up') {
      if (this.grabbed) this.release()
      this.grabbed = false
    }
  }
  private inSlot(x: number, y: number) {
    return this.ctx.game.has('a.swap') && Math.hypot(x + SIDE, y - SIDE) < 24
  }

  key(code: string, down: boolean): boolean {
    const dir = code === 'ArrowLeft' || code === 'KeyA' ? -1 : code === 'ArrowRight' || code === 'KeyD' ? 1 : 0
    if (dir) {
      if (down) this.turnKey = dir
      else if (this.turnKey === dir) this.turnKey = 0
      return true
    }
    if (code === 'Space' || code === 'ArrowDown') {
      this.still = 0
      if (down) this.release()
      return true
    }
    if (code === 'ArrowUp' || code === 'KeyX') {
      this.still = 0
      if (down) this.swap()
      return true
    }
    return false
  }

  private release() {
    const o = this.sim.release(this.aim)
    if (!o) return
    this.at = this.aim
    this.show = 0
    this.ctx.sound.note(-3, { vol: 0.08, dur: 0.6, pan: Math.cos(this.aim) * 0.7 })
  }
  private swap() {
    if (!this.ctx.game.has('a.swap') || !this.sim.swap()) return
    this.show = 0.3
    this.ctx.sound.note(3, { vol: 0.12, dur: 0.5, pan: -0.5 })
  }

  draw(g: Gfx) {
    const { sim, ctx, t } = this
    const age = ctx.game.progress()
    const fall = sim.falling ? ease(clamp(sim.falling)) : 0
    g.fit(VIEW, VIEW)
    this.view = { s: g.cam.s, x: g.mid.x, y: g.mid.y }
    g.bloom = 0.5 + 0.2 * Math.min(1, this.pulse)
    const pulse = ctx.calm ? this.pulse * 0.4 : this.pulse
    g.shade(DISC, [[t, age, this.core * (1 + 0.05 * Math.sin(t * 0.7) + 0.16 * fall + 0.1 * pulse), pulse + fall * 0.5], [sim.strain, this.heat, fall, 0]])
    this.motes(g, age)
    this.rim(g)
    if (!sim.falling) this.sights(g)
    for (const b of sim.orbs) orb(g, { x: b.x, y: b.y, r: b.r, size: b.size, trait: b.trait, flash: b.flash, seed: b.id }, t, b.id % 2 ? t * 0.05 : -t * 0.04)
    for (const r of this.ripples) {
      const k = 1 - (1 - r.t) ** 3
      g.ring(r.x, r.y, r.r + (r.to - r.r) * k, 0.3 + 1.2 * (1 - k), r.c, (1 - r.t) ** 2 * 0.8, 5, 0.5)
    }
    this.bits.draw(g)
    this.paddle(g)
    this.corners(g)
  }

  /** Dust on its way in: more of it as more kinds of matter are found. */
  private motes(g: Gfx, age: number) {
    const n = 50 + 14 * kinds(this.ctx.game)
    for (let i = 0; i < n; i++) {
      const h = rnd(i)
      const k = (this.t * (0.012 + 0.014 * rnd(i + 0.3)) + h) % 1
      const r = this.core + (225 - this.core) * (1 - k) ** 1.25
      const a = TAU * rnd(i + 0.7) + (5.5 * k) / (0.35 + r / 130)
      const q = Math.min(1, k * 6) * Math.min(1, (1 - k) * 8)
      const near_ = 1 - r / 225
      const c = mix([0.5, 0.45, 0.8], [1.3, 0.45, 0.12], clamp(near_ * 1.1 + age * 0.4))
      const da = 0.02 + 0.07 * near_
      g.line(Math.cos(a) * r, Math.sin(a) * r, Math.cos(a - da) * (r + 1), Math.sin(a - da) * (r + 1), 0.1 + 0.16 * rnd(i + 0.1), c, q * (0.2 + 0.5 * rnd(i + 0.5)), 1.4, 0.3)
    }
  }

  private rim(g: Gfx) {
    const s = this.sim.strain
    g.ring(0, 0, RIM, 0.16, mix([0.45, 0.4, 0.7], [1.5, 0.55, 0.15], s), 0.2 + 0.5 * s, 2 + 7 * s, 0.4)
    // The other shepherds, one for every kind beyond the first two.
    const n = kinds(this.ctx.game) - 2
    for (let i = 0; i < n; i++) {
      const dir = i % 2 ? -1 : 1
      const a = (i * TAU) / Math.max(1, n) + dir * this.t * (0.05 + i * 0.009) + 0.7
      const clear = clamp((Math.abs(wrap(a - this.at)) - 0.25) * 5)
      const r = RIM + 9 + (i % 3) * 5
      g.arc(0, 0, r, 0.6, a - 0.09, 0.18, STEEL, 0.4 * clear, 5, 0.4)
    }
  }

  /** The line of fall, and where the orb would come to touch. */
  private sights(g: Gfx) {
    const { sim } = this
    const on = clamp((11 - this.still) / 2) * this.show
    if (on <= 0) return
    const r = radius(sim.next.size)
    const a = this.at
    const { d, hit } = sim.sight(a, r)
    const cx = Math.cos(a)
    const cy = Math.sin(a)
    const match = !!hit && (hit.size === sim.next.size || sim.next.trait === 'wild' || hit.trait === 'wild')
    const c = match ? GOLD : STEEL
    for (let q = RIM + 6 - r - 3; q > d + r * 0.2; q -= 4.2) g.disc(cx * q, cy * q, match ? 0.55 : 0.4, c, on * (match ? 0.9 : 0.45), 1.6, 0.4)
    g.ring(cx * d, cy * d, r, 0.22, c, on * (match ? 0.95 : 0.4), 3, 0.4)
    if (match && hit) g.ring(hit.x, hit.y, hit.r + 1.1, 0.4, GOLD, on * (0.65 + 0.25 * Math.sin(this.t * 5)), 5, 0.6)
  }

  private paddle(g: Gfx) {
    const { sim } = this
    const a = this.at
    const flow = sim.flow / FLOW
    const c = mix(STEEL, GOLD, flow)
    const d = RIM + 6
    if (!sim.falling) {
      const r = radius(sim.next.size) * (0.4 + 0.6 * ease(this.show))
      orb(g, { x: Math.cos(a) * d, y: Math.sin(a) * d, r, size: sim.next.size, trait: sim.next.trait, a: this.show, seed: sim.drops }, this.t)
    }
    const span = 0.2 + 0.22 * flow
    const at = d + this.lift + 3
    g.arc(0, 0, at, 1.25, a - span / 2, span, c, 1, 9 + 6 * flow, 0.55 + 0.4 * flow, 1)
    g.arc(0, 0, at, 0.4, a - span / 2 + 0.02, span - 0.04, [1.6, 1.7, 1.8], 0.7)
  }

  private corners(g: Gfx) {
    const { sim, t } = this
    const slot = (x: number, y: number, label: string, a: number) => {
      g.ring(x, y, 14.5, 0.2, [0.5, 0.55, 0.85], 0.35 * a)
      g.text(label, x, y + 20.5, 12, [0.36, 0.4, 0.6], a)
    }
    slot(SIDE, SIDE - 4, 'next', 1)
    orb(g, { x: SIDE, y: SIDE - 4, r: radius(sim.after.size), size: sim.after.size, trait: sim.after.trait, seed: sim.drops + 1 }, t)
    if (this.ctx.game.has('a.swap')) {
      slot(-SIDE, SIDE - 4, sim.held ? 'kept' : 'tap to keep', 1)
      if (sim.held) orb(g, { x: -SIDE, y: SIDE - 4, r: radius(sim.held.size), size: sim.held.size, trait: sim.held.trait, seed: 3 }, t)
    }
    if (sim.wish >= 0) {
      const y = -SIDE + 2
      slot(SIDE, y, 'bonus', 1)
      orb(g, { x: SIDE, y, r: 11.5, size: sim.wish, seed: 5, a: 0.9 }, t)
    }
  }
}

const rnd = (n: number) => { const x = Math.sin(n * 127.1 + 3.3) * 43758.5453; return x - Math.floor(x) }

/** An angle brought into −π to π. */
const wrap = (a: number) => a - TAU * Math.round(a / TAU)

export const gatheringScene: SceneFactory = (ctx) => new Gathering(ctx)
