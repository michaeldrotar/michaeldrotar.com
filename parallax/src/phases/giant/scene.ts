import type { Gfx, RGB } from '../../gfx/gfx'
import type { SceneCtx, SceneFactory } from '../../scenes/scene'
import { clamp, ease, mix, near, Particles, scale, TAU } from '../../scenes/fx'
import { AHEAD, Breath, type Ember } from './breath'
import { ELEMENTS, flow, shells, type GiantState } from './engine'
import { STAR } from './shader'

/** One turn of the sky takes this long; three breaths fit around the star. */
const TURN = TAU / 36
const UP = -Math.PI / 2
const HOT: RGB = [1.5, 1.05, 0.62]
const RIM: RGB = [1.25, 0.42, 0.13]

interface Pulse { a: number; t: number; c: RGB; big: number }
interface World { t: number; y: number; r: number; dir: number }

export const giantScene: SceneFactory = (ctx: SceneCtx) => {
  const game = ctx.game
  const age = () => (game.s.phase === 8 ? game.progress() : 1)
  const opts = () => ({
    level: ctx.level,
    breath: game.stat('g.breath'),
    flash: game.has('g.flash'),
    kinds: shells(game),
    iron: clamp((age() - 0.12) / 0.8),
  })
  const b = new Breath(opts())
  const bits = new Particles(420)
  const pulses: Pulse[] = []
  const touches = new Set<string>()
  let prog = age()
  let t = 0
  let warm = 0
  let stir = 0
  let flash = 0
  let heart = 0
  let squeeze = 0
  let pending = 0
  let paidAt = 0
  let shed = [0.35, 0.68, 0.02]
  let world: World | null = null
  let nextWorld = 14
  let dredges = (game.s.local[8] as GiantState | undefined)?.dredges ?? 0
  let shellGlow = [0, 0, 0, 0, 0, 0]

  const low = () => 0.44 + 0.07 * prog
  const high = () => 0.84 + 0.1 * prog
  const radius = (u: number) => low() + (high() - low()) * u
  const angle = (e: Ember) => (e.voice ? -UP : UP) + (e.t - b.t) * TURN
  const hold = (who: string, on: boolean) => {
    if (on) touches.add(who)
    else touches.delete(who)
    if (on || touches.size === 0) b.press(on)
  }
  const pay = () => {
    if (pending <= 0) return
    ctx.reward(pending, -0.11, -radius(b.u) - 0.05, [1, 0.8, 0.5])
    pending = 0
    paidAt = t
  }

  const hear = () => {
    for (const ev of b.events) {
      if (ev.type === 'fuse') {
        const { e } = ev
        const a = angle(e)
        const r = radius(e.u)
        const x = Math.cos(a) * r
        const y = Math.sin(a) * r
        const c = ELEMENTS[e.kind].color
        pulses.push({ a, t: 0, c, big: ev.quiet ? 0.35 : e.big ? 1.5 : 1 })
        bits.burst(x, y, ev.quiet ? 3 : e.big ? 16 : 9, 0.16, 0.0035, scale(c, 1.7), 1.3)
        // What fuses falls inward, and the heart warms.
        for (let i = 0; i < (ev.quiet ? 1 : 3); i++) bits.add(x, y, -x * (0.45 + Math.random() * 0.3), -y * (0.45 + Math.random() * 0.3), 0.004, scale(c, 1.4), 1.7, 0.25)
        heart = Math.min(1, heart + (ev.quiet ? 0.08 : 0.2))
        if (ev.quiet) continue
        pending += ev.pay
        ctx.game.bump('feat.embers')
        const degree = Math.round(e.u * 9)
        const vol = (e.stray ? 0.09 : 0.15) + 0.13 * b.warm
        if (e.voice) ctx.sound.note(degree - 3, { vol: vol * 0.7, dur: 2.6, pan: 0.35 })
        else ctx.sound.note(degree, { vol, dur: e.big ? 3.4 : 2.2, pan: -0.15 })
        if (e.big) {
          ctx.sound.note(degree - 5, { vol: vol * 0.7, dur: 3.6 })
          if (e.kind > 2) ctx.sound.note(degree + e.kind, { vol: vol * 0.35, dur: 3, delay: 0.16, pan: 0.3 })
        }
      } else if (ev.type === 'cinder') {
        const a = angle(ev.e)
        const r = radius(ev.e.u)
        bits.burst(Math.cos(a) * r, Math.sin(a) * r, 8, 0.08, 0.004, [0.5, 0.12, 0.06], 1.2)
        ctx.sound.note(-6, { vol: 0.14, dur: 1.4, type: 'triangle' })
      } else if (ev.type === 'breath') {
        ctx.game.best('feat.breaths', ev.n)
        if (ev.n === 3 || ev.n === 6 || ev.n % 10 === 0) {
          ctx.say(`${ev.n} whole breaths`, 0, 0, [1, 0.82, 0.62], 16)
          ctx.sound.chime(3, 4, 0.22)
        }
      } else if (ev.type === 'flash') {
        flash = 1
        ctx.sound.chime(5, 6, 0.3)
        const r = radius(b.u)
        for (let i = 0; i < 90; i++) {
          const a = Math.random() * TAU
          const s = 0.1 + Math.random() * 0.3
          bits.add(Math.cos(a) * r, Math.sin(a) * r, Math.cos(a) * s, Math.sin(a) * s, 0.004, [1.6, 0.95, 0.45], 1.6 + Math.random())
        }
      }
    }
    b.events.length = 0
  }

  /** Slowly drawn bodies: planets the star has reached, early on. */
  const drift = (dt: number) => {
    if (world) {
      world.t += dt / 34
      if (world.t > 1) {
        world = null
        nextWorld = t + 40 + Math.random() * 50
      }
    } else if (t > nextWorld && prog < 0.42) world = { t: 0, y: (Math.random() - 0.5) * 0.7, r: 0.022 + Math.random() * 0.026, dir: Math.random() < 0.5 ? -1 : 1 }
  }
  const drawWorld = (g: Gfx, R: number) => {
    if (!world) return
    const k = world.t
    const x = world.dir * (1.5 - 2.3 * ease(k))
    const y = world.y + 0.35 * k * k
    const d = Math.hypot(x, y)
    // Swallowed: it burns away once it is deep inside.
    const a = clamp(k * 8) * clamp((1 - k) * 4)
    const lit = Math.atan2(-y, -x)
    const over = clamp((R + 0.05 - d) * 8)
    g.disc(x, y, world.r, [0.012, 0.004, 0.005], a, 0, 0, 1)
    g.arc(x, y, world.r, 0.0022, lit - 1.1, 2.2, [1, 0.3, 0.1], a * (0.35 + 0.5 * over), 0.02, 0.5)
    if (over > 0) for (let i = 1; i < 14; i++) g.disc(x + world.dir * i * 0.02, y - i * 0.006, world.r * (0.7 - i * 0.03), [1, 0.4, 0.12], 0.05 * a * over * (1 - i / 14), 0.03)
  }

  const drawPath = (g: Gfx, voice: 0 | 1, far: number) => {
    const step = 0.22
    const t0 = Math.ceil(b.t / step) * step
    let px = 0
    let py = 0
    for (let k = -1; k * step < far; k++) {
      const at = k < 0 ? b.t : t0 + k * step
      const s = at - b.t
      const r = radius(b.ideal(at))
      const a = (voice ? -UP : UP) + s * TURN
      const x = Math.cos(a) * r
      const y = Math.sin(a) * r
      if (k >= 0) g.line(px, py, x, y, 0.0016, [1, 0.62, 0.38], (voice ? 0.2 : 0.3) * Math.max(0, 1 - s / far) ** 1.2 * (0.7 + 0.3 * clamp(1 - s / 5)))
      px = x
      py = y
    }
  }

  const drawEmber = (g: Gfx, e: Ember, far: number) => {
    const s = e.t - b.t
    if (s > far) return
    let a = angle(e)
    let r = radius(e.u)
    let k = clamp((far - s) / 5) * (0.42 + 0.58 * clamp(1 - s / 11))
    if (e.state === 'fused') return
    if (e.state === 'missed') {
      const gone = b.t - e.at
      k *= Math.max(0, 1 - gone / 2.2) * 0.5
      r += gone * 0.03
    }
    if (k <= 0) return
    // Drifting a little, as embers do, and settling as they come close.
    const loose = clamp(s / 14) * (ctx.calm ? 0.3 : 1)
    r += Math.sin(t * 0.7 + e.t * 2.1) * 0.012 * loose
    a += Math.sin(t * 0.5 + e.t * 1.3) * 0.012 * loose
    const x = Math.cos(a) * r
    const y = Math.sin(a) * r
    const near_ = clamp(1 - Math.abs(s) / 2.5)
    if (e.kind === 6) {
      g.disc(x, y, 0.0125, [0.015, 0.008, 0.01], clamp(k * 1.6), 0, 0, 1)
      g.ring(x, y, 0.0135, 0.0016, [0.75, 0.2, 0.1], 0.65 * k, 0.012, 0.3)
      return
    }
    const c = ELEMENTS[e.kind].color
    if (e.stray) {
      g.disc(x, y, 0.0042, scale(c, 1.2), k * (0.45 + 0.25 * Math.sin(t * 2 + e.t * 5)), 0.028, 0.35)
      return
    }
    const size = (e.big ? 0.0105 : 0.0072) * (1 + 0.45 * near_) * (e.voice ? 0.85 : 1)
    g.disc(x, y, size, mix(scale(c, 1.5), [1.7, 1.45, 1.15], 0.3 + 0.35 * near_), k, size * (5 + 3 * near_), 0.55)
    if (e.big) g.ring(x, y, size * 2.1, 0.0012, scale(c, 1.3), 0.55 * k)
  }

  /** The part of the edge that touches: brightest at the point, fading along the limb. */
  const drawEdge = (g: Gfx, R: number, mid: number, power: number) => {
    const live = b.auto ? 0.4 : 1
    const c = mix(RIM, HOT, 0.25 + 0.6 * warm)
    for (let i = 0; i < 7; i++) {
      const w = 0.07 + i * i * 0.021
      g.arc(0, 0, R, 0.0045 - i * 0.0003, mid - w, w * 2, c, (0.36 - i * 0.03) * live * power, i === 0 ? 0.07 + 0.05 * warm : 0, 0.35)
    }
    // How far the touch reaches.
    const reach = b.touch * (high() - low())
    for (let i = 3; i > 0; i--) g.arc(0, 0, R, (reach * i) / 3, mid - 0.055 * (4 - i) * 0.6, 0.066 * (4 - i), [1, 0.5, 0.22], 0.032 * live * power)
    const x = Math.cos(mid) * R
    const y = Math.sin(mid) * R
    const size = 0.0095 + 0.004 * squeeze + 0.004 * warm
    g.disc(x, y, size, mix([1.3, 0.75, 0.4], [1.9, 1.7, 1.4], 0.3 + 0.7 * squeeze * live), (0.55 + 0.45 * live) * power, 0.055 + 0.03 * warm, 0.5)
  }

  return {
    /** For scripts that play. */
    breath: b,
    hint: 'Hold to breathe in. Release to breathe out. Touch the embers with the star’s rim.',
    update(dt) {
      t += dt
      b.o = opts()
      b.update(dt)
      hear()
      if (pending > 0 && (t - paidAt > 1.7 || pending > 60)) pay()
      prog = near(prog, age(), 0.8, dt)
      warm = near(warm, b.warm, 3, dt)
      squeeze = near(squeeze, b.held ? 1 : 0, 5, dt)
      flash *= Math.exp(-dt * 1.3)
      stir = Math.max(0, stir - dt / 7)
      heart = near(heart, 0.12, 0.9, dt)
      const l = game.s.local[8] as GiantState | undefined
      if (l) {
        if (l.dredges !== dredges) {
          dredges = l.dredges
          stir = 1
          ctx.sound.thud(0.35)
          for (let i = 0; i < 70; i++) {
            const a = Math.random() * TAU
            const s = 0.12 + Math.random() * 0.3
            const r = 0.15 + Math.random() * 0.3
            bits.add(Math.cos(a) * r, Math.sin(a) * r, Math.cos(a) * s, Math.sin(a) * s, 0.005, scale(ELEMENTS[1 + (i % Math.max(1, shells(game)))].color, 1.2), 2 + Math.random() * 1.5, 0.5)
          }
        }
        const f = flow(game, l)
        const top = Math.max(1e-9, ...f.burnt)
        shellGlow = shellGlow.map((v, k) => near(v, Math.sqrt(f.burnt[k] / top), 2, dt))
      }
      // Cast-off shells leave more often as the star comes apart.
      shed = shed.map((v) => (v + dt / (ctx.calm ? 90 : 52)) % 1)
      for (const p of pulses) p.t += dt
      if (pulses[0] && pulses[0].t > 2) pulses.shift()
      bits.update(dt)
      drift(dt)
      if (!ctx.calm && Math.random() < dt * (3 + 9 * prog)) {
        // Gas coming off the limb.
        const a = Math.random() * TAU
        const r = radius(b.u)
        const s = 0.03 + Math.random() * 0.06
        bits.add(Math.cos(a) * r, Math.sin(a) * r, Math.cos(a) * s - Math.sin(a) * 0.02, Math.sin(a) * s + Math.cos(a) * 0.02, 0.003, [0.9, 0.24, 0.08], 4 + Math.random() * 4, 0.15)
      }
    },
    draw(g) {
      g.fit(1, 1)
      const R = radius(b.u)
      const late = clamp((prog - 0.72) / 0.25)
      const speed = ctx.calm ? 0.35 : 1
      const f = t * (ctx.calm ? 0.5 : 1)
      const flicker = 1 - late * (ctx.calm ? 0.06 : 0.2) * (0.5 + 0.5 * Math.sin(f * 2.1) * Math.sin(f * 3.7 + 1) * Math.sin(f * 0.9))
      const core = 0.075 + 0.085 * prog + 0.06 * late
      const rings = shed.map((v) => (prog > 0.22 ? high() * 1.02 + v * 1.9 : 0))
      const lit = flash * (ctx.calm ? 0.45 : 1)
      g.shade(STAR, [
        [R, prog, warm, ease(stir) * (ctx.calm ? 0.5 : 1)],
        [core, clamp((prog - 0.3) / 0.6), flicker, speed],
        [...rings, clamp((prog - 0.2) / 0.5) * 0.9],
        [lit * 0.7, b.v, 0, 0],
      ])

      // The burning shells around the heart, one for each that is open.
      const n = shells(game)
      for (let k = 0; k < n; k++) {
        const r = core * 1.14 + (n - 1 - k) * 0.019 + 0.014 * b.u
        const on = 0.25 + 0.75 * shellGlow[k]
        g.ring(0, 0, r, 0.0055, ELEMENTS[k + 1].color, on * (0.12 + 0.16 * heart) * flicker, 0.03, 0.5)
        g.ring(0, 0, r, 0.0009, ELEMENTS[k + 1].color, on * (0.3 + 0.4 * heart) * flicker)
      }
      if (prog < 0.6) g.disc(0, 0, core * 0.22, [1.5, 0.85, 0.4], (0.3 + 0.5 * heart) * (1 - prog / 0.6), core * 1.2, 0.5)

      drawWorld(g, R)

      const two = ctx.level >= 3
      const far = two ? 17.5 : Math.min(28, AHEAD - 2)
      drawPath(g, 0, far)
      if (two) drawPath(g, 1, far)
      for (const e of b.embers) drawEmber(g, e, far)

      // A meeting runs around the edge both ways.
      for (const p of pulses) {
        const k = p.t / 2
        const w = 0.12 + 1.5 * (1 - (1 - k) ** 2) * p.big
        const a = (1 - k) ** 2 * Math.min(1, p.big)
        // Layered, so that it thins out along the limb instead of ending.
        for (let i = 1; i <= 5; i++) g.arc(0, 0, R + 0.004 + 0.05 * k, 0.0022, p.a - (w * i) / 5, (w * i * 2) / 5, scale(p.c, 1.4), 0.12 * a, 0.02, 0.25)
      }
      drawEdge(g, R, UP, 1)
      if (two) drawEdge(g, R, -UP, 0.75)
      // A held breath fills the edge from the point outward.
      if (b.full > 0) g.arc(0, 0, R + 0.018, 0.003, UP - Math.PI * b.full, TAU * b.full, [1.5, 1.05, 0.6], 0.35 + 0.5 * b.full, 0.04, 0.5)
      if (lit > 0.02) g.ring(0, 0, R + 0.35 * (1 - flash), 0.006, [1.4, 0.75, 0.35], 0.8 * lit, 0.12, 0.5)
      bits.draw(g)
    },
    pointer(p) {
      if (p.type === 'down') hold('hand', true)
      else if (p.type !== 'move') hold('hand', false)
    },
    key(code, down) {
      if (code !== 'Space' && code !== 'ArrowUp') return false
      if (down !== touches.has(code)) hold(code, down)
      return true
    },
    leave() {
      pay()
    },
  }
}
