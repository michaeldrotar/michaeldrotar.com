import type { Gfx } from '../../gfx/gfx'
import type { Pointer, Scene, SceneFactory } from '../../scenes/scene'
import { clamp, ease, mix, Particles, scale, SPACE, TAU } from '../../scenes/fx'
import { BLOOM, ELEMENTS, flying, type NovaState, type RGB } from './engine'
import { GasPaint } from './gas'
import { GasSim, MIXED, SHARE, type NewStar } from './sim'

const C = ELEMENTS.map((e) => e.color)
/** The same number every time for the same seed. */
const rand = (i: number) => {
  const v = Math.sin(i * 127.1 + 11.7) * 43758.5453
  return v - Math.floor(v)
}
const WHITE: RGB = [1, 0.96, 0.92]
/** Seconds of the opening: the star falls in, a held breath, then light. */
const FALL = 3.4
const FLASH = FALL + 0.5
const DONE = FLASH + 5.2

/** The dying star's last seconds. uP[0]: radius, heat, brightness. */
const GIANT = `void main(){
  vec2 p = world(); float R = uP[0].x, h = uP[0].y; float r = length(p) / R;
  float a = atan(p.y, p.x);
  float z = sqrt(max(0., 1. - r * r));
  vec2 s = p / R / (.55 + z) * 2.2;
  float n = fbm(s * 1.7 + uT * .25); float m = fbm(s * 3.6 - uT * .4 + n * 2.);
  vec3 hot = mix(vec3(1.5, .3, .07), vec3(1.4, 1.5, 2.), h);
  vec3 cool = mix(vec3(.3, .02, .02), vec3(.35, .45, 1.1), h);
  float body = smoothstep(1., .985, r + (m - .5) * .012);
  vec3 c = mix(cool, hot, smoothstep(.25, .75, n * .55 + m * .6)) * (.28 + .9 * z) * body;
  float rays = .6 + .7 * noise(vec2(a * 5., uT * .5 + r)) * noise(vec2(a * 13., r * 2. - uT));
  c += hot * exp(-max(0., r - 1.) * 3.2) * (1. - body) * .32 * rays;
  o = vec4(c * uP[0].z, body);
}`

interface Debris { x: number; y: number; vx: number; vy: number; a: number; va: number; kind: number; s: number; heat: number }

/** Where each nebula hangs, as shares of the field; far enough out to frame it. */
const PLACE: [number, number][] = [
  [-0.86, -0.42], [0.84, -0.62], [0.5, 0.84], [-0.56, 0.86], [0.9, 0.3], [-0.92, 0.32],
  [0.12, -0.9], [-0.42, -0.86], [0.92, -0.16], [-0.12, 0.92], [0.76, 0.72], [-0.8, 0.74],
]

export const novaScene: SceneFactory = (ctx) => {
  const sim = new GasSim(ctx.touch ? 2600 : 3200)
  const paint = new GasPaint(ctx.gfx, sim.n)
  const sparks = new Particles(500)
  const debris: Debris[] = []
  const rings: { x: number; y: number; t: number; m: number; c: RGB }[] = []
  let half = { w: 13, h: 7.5 }
  let dt = 0
  let t = 0
  let opening = -1
  let flash = 0
  let settle = 1
  let landed = -1
  let bloomed: number[] = []
  let pulses: { i: number; t: number }[] = []
  let told = 0
  const keys = new Set<string>()
  let lastNote = 0

  const throwDebris = (n: number, fast: boolean) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU
      const v = fast ? 2 + Math.random() * 7 : 0.25
      const r = fast ? 0.2 : 3 + Math.random() * 8
      debris.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, vx: Math.cos(a) * v, vy: Math.sin(a) * v, a: Math.random() * TAU, va: (Math.random() - 0.5) * (fast ? 5 : 0.5), kind: i % 4, s: 0.16 + Math.random() * 0.2, heat: fast ? 1 : 0 })
    }
  }

  /** Colour of a star: its elements, washed towards white. */
  const tone = (s: NewStar): RGB => {
    let c: RGB = [0, 0, 0]
    s.el.forEach((e, i) => (c = [c[0] + C[i][0] * e, c[1] + C[i][1] * e, c[2] + C[i][2] * e]))
    const top = Math.max(...c, 0.01)
    return mix(scale(c, 1 / top), WHITE, 0.12 + 0.14 * (s.kinds.length - 1))
  }
  /** Each of its elements lights the gas from its own side, so that a mixed star has two colours around it. */
  const shed = (x: number, y: number, r: number, el: number[], kinds: number[], a: number, turn: number) => {
    const list = kinds.length ? kinds : [el.indexOf(Math.max(...el))]
    list.forEach((e, i) => {
      const at = turn + (i * TAU) / list.length
      const off = list.length > 1 ? r * 0.3 : 0
      paint.lamp(sim, x + Math.cos(at) * off, y + Math.sin(at) * off, r, C[e], a / (1 + 0.25 * (list.length - 1)))
    })
  }
  const pan = (x: number) => clamp(x / half.w, -1, 1) * 0.7

  const born = (s: NewStar, sec: number) => {
    const c = tone(s)
    // Words stay on the screen, however close to its edge the star is.
    const at = clamp(s.x, 3.4 - half.w, half.w - 3.4)
    ctx.reward(sec, at, s.y - 1.1 - 0.15 * s.mass, mix(c, WHITE, 0.5))
    rings.push({ x: s.x, y: s.y, t: 0, m: s.mass, c })
    if (!ctx.calm) sparks.burst(s.x, s.y, Math.round(10 + 6 * s.mass), 2.4 + s.mass * 0.6, 0.035, c, 1.3)
    // Bigger stars ring lower; a cluster climbs the scale and adds a voice each time.
    const root = 7 - Math.round(Math.min(4, s.mass)) + ((s.chain - 1) % 5)
    const vol = 0.32 + 0.05 * Math.min(4, s.mass)
    ctx.sound.note(root, { vol, dur: 3.2, pan: pan(s.x) })
    s.kinds.slice(1).forEach((k, i) => ctx.sound.note(root + 2 + 2 * i + (k > 2 ? 1 : 0), { vol: vol * 0.75, dur: 3.4, pan: pan(s.x), delay: 0.07 * (i + 1) }))
    for (let i = 1; i < Math.min(5, s.chain); i++) ctx.sound.note(root + i * 2 + 3, { vol: 0.13, dur: 2.6, pan: -pan(s.x), delay: 0.16 + i * 0.1 })
    ctx.game.bump('feat.births')
    ctx.game.best('feat.cluster', s.chain)
    if (s.kinds.length > 1 && told < 5) {
      told++
      ctx.say(`${s.kinds.map((k) => ELEMENTS[k].name).join(' and ').toLowerCase()} · ×${MIXED[s.kinds.length]}`, at, s.y + 1.5 + 0.15 * s.mass, c, 13)
    } else if (s.chain > 1) ctx.say(`cluster of ${s.chain}`, at, s.y + 1.5 + 0.15 * s.mass, [0.8, 0.82, 1], 12)
  }

  const hear = () => {
    for (const e of sim.events) {
      if (e.type === 'birth') born(e.star, e.sec)
      if (e.type === 'gather' && t - lastNote > 0.07) {
        lastNote = t
        ctx.sound.note(4 + e.step, { vol: 0.055 + 0.006 * e.step, dur: 0.9, pan: pan(e.x) })
      }
      if (e.type === 'knot') ctx.sound.note(-2 + e.el, { vol: 0.14, dur: 2.2, pan: pan(e.x) })
      if (e.type === 'point') ctx.sound.note(9 + e.n * 2, { vol: 0.2, dur: 3, pan: pan(e.x), delay: 0.25 })
      if (e.type === 'shape') {
        const x = e.shape.pts.reduce((a, q) => a + q.x, 0) / e.shape.pts.length
        const y = e.shape.pts.reduce((a, q) => a + q.y, 0) / e.shape.pts.length
        ctx.reward(e.sec, x, y, [1, 0.9, 0.65])
        ctx.say('a constellation', x, y + 1, [1, 0.95, 0.8], 16)
        ctx.sound.chime(6, 7, 0.4)
      }
    }
    sim.events.length = 0
  }

  /** The panel's half of the game, seen from here: landings make their nebula flare. */
  const watch = (l: NovaState | undefined) => {
    if (!l?.neb) return
    if (landed >= 0 && l.landed > landed && l.landed - landed < 6) {
      for (const w of l.waves) if (w.got !== undefined || w.t < 5) pulses.push({ i: w.to, t: 0 })
      ctx.sound.note(-3, { vol: 0.12, dur: 4 })
    }
    landed = l.landed
    l.neb.forEach((n, i) => {
      const b = BLOOM.filter((x) => n.lv >= x).length
      if (bloomed[i] !== undefined && b > bloomed[i]) {
        pulses.push({ i, t: -0.4 })
        ctx.sound.chime(4, 4, 0.22)
      }
      bloomed[i] = b
    })
    pulses = pulses.slice(-12)
  }

  const hand = (p: Pointer) => sim.hands[p.alt && p.touch ? 1 : 0]

  const scene: Scene = {
    hint: 'Sweep the gas into a knot. Let go to see if a star forms.',
    enter() {
      if (ctx.game.s.phase === 9 && ctx.game.s.phaseTau < 120) opening = 0
      else throwDebris(5, false)
    },
    leave() {
      paint.dispose()
    },
    pointer(p) {
      if (opening >= 0 && opening < FLASH + 1.6) return
      const h = hand(p)
      if (p.type === 'up' || p.type === 'cancel') h.on = false
      else {
        // Only a held stroke gathers, so that a passing mouse disturbs nothing.
        if (p.held && !h.on) {
          h.x = p.x
          h.y = p.y
          h.vx = h.vy = 0
        }
        h.on = p.held
        h.tx = p.x
        h.ty = p.y
      }
    },
    key(code, down) {
      if (!/^(Arrow(Left|Right|Up|Down)|Key[WASD])$/.test(code)) return false
      down ? keys.add(code) : keys.delete(code)
      const h = sim.hands[0]
      if (down && !h.on) {
        h.on = true
        h.tx = h.x
        h.ty = h.y
        h.vx = h.vy = 0
      }
      if (!keys.size) h.on = false
      return true
    },
    update(step) {
      dt = step
      t += dt
      const g = ctx.game
      sim.p = g.progress()
      sim.level = ctx.level
      sim.brush = g.stat('n.brush')
      sim.calm = ctx.calm
      if (keys.size) {
        const h = sim.hands[0]
        const on = (a: string, b: string) => (keys.has(a) || keys.has(b) ? 1 : 0)
        h.tx = clamp(h.tx + (on('ArrowRight', 'KeyD') - on('ArrowLeft', 'KeyA')) * 6 * dt, -half.w, half.w)
        h.ty = clamp(h.ty + (on('ArrowDown', 'KeyS') - on('ArrowUp', 'KeyW')) * 6 * dt, -half.h, half.h)
      }
      if (opening >= 0) {
        const was = opening
        opening += dt
        const crossed = (at: number) => was < at && opening >= at
        for (let i = 0; i < 7; i++) if (crossed(0.35 + i * 0.42)) ctx.sound.note(9 - i * 2, { vol: 0.16 + i * 0.03, dur: 2 })
        if (crossed(FLASH)) {
          sim.explode()
          sim.blast = 1
          flash = 1
          throwDebris(34, true)
          ctx.sound.thud(1)
          for (let i = 0; i < 9; i++) ctx.sound.note(-5 + i * 2, { vol: 0.4 - i * 0.02, dur: 6, delay: 0.05 + i * 0.05, pan: i % 2 ? 0.5 : -0.5 })
        }
        if (opening > FLASH) sim.blast = clamp(1 - (opening - FLASH) / 4)
        settle = clamp((opening - FLASH) / 5)
        if (opening > DONE) {
          opening = -1
          settle = 1
          sim.blast = 0
        }
      }
      flash = Math.max(0, flash - dt / (ctx.calm ? 2.6 : 1.1))
      if (opening < 0 || opening > FLASH) sim.update(dt)
      hear()
      sparks.update(dt)
      for (const r of rings) r.t += dt
      while (rings.length && rings[0].t > 2.6) rings.shift()
      for (const p of pulses) p.t += dt
      pulses = pulses.filter((p) => p.t < 3)
      for (const d of debris) {
        const k = Math.exp(-dt * (d.heat > 0 ? 0.55 : 0))
        d.vx *= k
        d.vy *= k
        d.x += d.vx * dt
        d.y += d.vy * dt
        d.a += d.va * dt
        d.va *= Math.exp(-dt * 0.25)
        d.heat = Math.max(0, d.heat - dt / 6)
      }
      for (let i = debris.length - 1; i >= 0; i--) if (Math.abs(debris[i].x) > half.w * 1.4 || Math.abs(debris[i].y) > half.h * 1.4) debris.splice(i, 1)
      if (opening < 0 && debris.length < 4 && Math.random() < dt / 25) throwDebris(1, false)
      watch(g.s.phase === 9 ? (g.s.local[9] as NovaState | undefined) : undefined)
    },

    draw(g) {
      const f = g.free
      // The very first frame comes before the interface has said what it covers.
      if (f.right - f.left < 100) return
      const fw = Math.max(40, f.right - f.left)
      const fh = Math.max(40, f.bottom - f.top)
      const shape = Math.sqrt(fw / fh)
      half = { w: 10 * shape, h: 10 / shape }
      g.fit(half.w, half.h, 0, 0, 0)
      // The gas reaches past the edges of the screen, but not far under a panel.
      const a = g.toWorld(0, 0)
      const b = g.toWorld(g.w, g.h)
      sim.setBox({
        x0: Math.max(a.x, -half.w * 1.25) - 0.8, y0: Math.max(a.y, -half.h * 1.25) - 0.8,
        x1: Math.min(b.x, half.w * 1.25) + 0.8, y1: Math.min(b.y, half.h * 1.25) + 0.8,
      }, half.w, half.h)
      const p = sim.p
      const before = opening >= 0 && opening < FLASH
      if (before) return collapse(g)

      const since = opening >= 0 ? opening - FLASH : 99
      paint.clearLight(sim)
      lamps(since)
      // Before the first tenth is over the shell is still on screen.
      const early = clamp(1 - p / 0.22)
      const reach = Math.max(half.w, half.h)
      const shock = since < 90 ? [0.4 + reach * 1.05 * (1 - Math.exp(-since * 0.5)), 0.5 + since * 0.35, 3.2 * Math.exp(-since * 0.35) + 0.5 * early * settle] : [reach * (0.62 + 1.6 * p + 0.012 * Math.sin(t * 0.2)), 2.1, 0.5 * early * early]
      const hole = p > 0.55 ? 0.1 + 0.34 * ease(clamp((p - 0.55) / 0.4)) : 0
      paint.paint(sim, { dt, glow: mixn(1.35, 0.72, Math.sqrt(p)) * (1 + 0.9 * sim.blast), hole, shock: [...shock, 0], extra: clouds(), keep: 5.5 + 3 * p - 3 * sim.blast })
      nebulae(g)
      constellation(g)
      heart(g, p, hole, since)
      grains(g)
      wreck(g)
      stars(g)
      knots(g)
      sparks.draw(g)
      hands(g)
      if (flash > 0) {
        const k = ctx.calm ? ease(flash) * 0.35 : flash ** 3
        g.fade = Math.min(g.fade, 1 - k)
        g.fadeTo = ctx.calm ? [0.75, 0.6, 0.85] : [5, 4.6, 5]
        g.bloom = 0.55 + flash * 0.5
      }
    },
  }

  const mixn = (x: number, y: number, k: number) => x + (y - x) * k

  /** The last seconds of the star. */
  const collapse = (g: Gfx) => {
    const k = clamp(opening / FALL)
    const fall = k ** 3
    g.shade(SPACE, [[0.3, 0.1, 0.2, 0.5 * (1 - fall)], [1]])
    const R = Math.min(half.w, half.h) * 0.62 * (1 - fall) * (1 + 0.012 * Math.sin(opening * (5 + 12 * k)) * (ctx.calm ? 0 : 1)) + 0.05
    const heat = clamp((k - 0.45) / 0.5)
    if (opening < FALL) g.shade(GIANT, [[R, heat, 0.75 + 1.5 * k ** 5, 0]])
    // Everything near it goes in with it.
    const n = 190
    for (let i = 0; i < n; i++) {
      const s = rand(i)
      const ang = rand(i + 0.5) * TAU + fall * 0.5
      const u = (s + opening * 0.1 + fall * 1.3) % 1
      const r = R + (1 - u) ** 1.5 * Math.max(half.w, half.h) * 1.1
      const len = 0.04 + 2.6 * fall * (1 - u) + 0.15 * k
      const al = Math.sin(u * Math.PI) * (0.16 + 0.55 * k) * (opening < FALL ? 1 : Math.max(0, 1 - (opening - FALL) * 6))
      const c = mix([1, 0.35, 0.14], [0.7, 0.8, 1.2], heat)
      g.line(Math.cos(ang) * r, Math.sin(ang) * r, Math.cos(ang) * (r + len), Math.sin(ang) * (r + len), 0.016, c, al, 0.12, 0.4)
    }
    if (opening >= FALL) {
      const q = (opening - FALL) / (FLASH - FALL)
      g.disc(0, 0, 0.05 - 0.03 * q, [2, 2.1, 2.6], 1, 0.7 * (1 - q) + 0.12, 0.8)
    }
  }

  /** Everything that lights the gas around it. */
  const lamps = (since: number) => {
    const p = sim.p
    const beat = 1 + 0.12 * Math.sin(t * 1.3) + 0.6 * sim.pulse
    paint.lamp(sim, 0, 0, 5.5, mix([0.75, 0.55, 1.2], [0.4, 0.14, 0.16], p), (1.15 * (1 - p) ** 1.2 + 0.03) * beat + 5 * Math.exp(-since * 0.7))
    for (const s of sim.stars) {
      const k = Math.min(1, s.age * 2) * Math.min(1, (s.life - s.age) / 8)
      shed(s.x, s.y, 2.4 + 0.5 * s.mass, s.el, s.kinds, k * (0.5 + 0.16 * s.mass) * (1 + 2.4 * Math.exp(-s.age * 2.2)), s.spin)
    }
    for (const h of sim.hands) if (h.on) shed(h.x, h.y, sim.radius * 1.5, h.el, [], 0.55 * clamp(sim.fill(h), 0, 1.6), 0)
    for (const q of sim.knots) {
      const sum = q.el.reduce((a, b) => a + b, 0) || 1
      shed(q.x, q.y, 2.3, q.el, [0, 1, 2, 3].filter((e) => q.el[e] / sum > SHARE), 0.3 * clamp(q.mass, 0, 3) + 1.2 * clamp(q.heat) ** 2, q.phase + t * 0.5)
    }
  }
  const blend = (el: number[]): RGB => {
    const s = el.reduce((a, b) => a + b, 0) || 1
    return [0, 1, 2].map((k) => el.reduce((a, e, i) => a + (e / s) * C[i][k], 0)) as unknown as RGB
  }

  /** The remnant: a hot pulsing ember at first, a place without light at the end. */
  const heart = (g: Gfx, p: number, hole: number, since: number) => {
    const hot = clamp(1 - p / 0.75)
    const beat = 0.5 + 0.5 * Math.sin(t * 1.3)
    if (hot > 0) {
      const r = 0.1 + 0.05 * hot + 0.012 * beat
      g.disc(0, 0, r, mix([1.2, 0.5, 0.45], [1.5, 1.5, 2.3], hot), 0.35 + 0.65 * hot, 0.9 + 0.5 * beat * hot, 0.45)
      const beam = 0.3 * settle * clamp(1 - p / 0.3)
      if (beam > 0)
        for (const s of [0, Math.PI]) {
          const a = t * 0.24 + s
          g.line(Math.cos(a) * 0.2, Math.sin(a) * 0.2, Math.cos(a) * 1.9, Math.sin(a) * 1.9, 0.012, [0.75, 0.8, 1.5], beam, 0.3, 0.35)
        }
      const w = (t * 0.16) % 1
      g.ring(0, 0, 0.3 + w * 3.4, 0.012, [0.7, 0.6, 1.2], (1 - w) ** 2 * 0.28 * hot * settle, 0.25, 0.4)
    }
    if (since < 6) g.disc(0, 0, 0.12 + 0.5 * Math.exp(-since * 2), [2.4, 2.4, 3], Math.exp(-since * 0.8), 3.2 * Math.exp(-since * 0.5), 0.5)
    if (hole) {
      g.disc(0, 0, hole, [0, 0, 0], 1, 0, 0, 1)
      g.arc(0, 0, hole * 1.07, 0.008, t * 0.1, 3.6, [0.9, 0.5, 0.4], 0.24 * clamp((p - 0.55) * 3), 0.07, 0.4)
    }
  }

  /** Bright grains, so that the gas has something fine in it. */
  const grains = (g: Gfx) => {
    const n = sim.n
    const cool = 1 - 0.45 * sim.p
    const streak = sim.blast > 0.05
    for (let i = 0; i < n; i++) {
      const held = sim.tag[i] > 0
      if (!held && sim.bright[i] < 1.15 && !streak && i % 5) continue
      const k = Math.min(1, sim.age[i] / 2.5, (sim.life[i] - sim.age[i]) / 2.5)
      if (k <= 0) continue
      const c = C[sim.el[i]]
      const tw = 0.6 + 0.4 * Math.sin(t * (0.6 + (i % 7) * 0.2) + i)
      const r = 0.013 + 0.009 * sim.bright[i] + (sim.rich[i] ? 0.012 : 0)
      const al = k * cool * (held ? 0.45 + 0.35 * sim.tag[i] : 0.42 * tw) * (sim.rich[i] ? 1.6 : 1)
      const hue: RGB = [c[0] * 0.9 + 0.35, c[1] * 0.9 + 0.32, c[2] * 0.9 + 0.35]
      const v = Math.abs(sim.vx[i]) + Math.abs(sim.vy[i])
      if (v > 2.6) g.line(sim.x[i], sim.y[i], sim.x[i] - sim.vx[i] * 0.045, sim.y[i] - sim.vy[i] * 0.045, r * 0.8, hue, al, r * 3, 0.35)
      else g.disc(sim.x[i], sim.y[i], r, hue, al, r * 4, 0.4)
    }
  }

  /** What is left of paddles, balls, panels and rings. */
  const wreck = (g: Gfx) => {
    for (const d of debris) {
      const c = mix([0.36, 0.4, 0.56], [2, 0.9, 0.35], d.heat)
      const al = 0.35 + 0.65 * d.heat
      const x = Math.cos(d.a) * d.s
      const y = Math.sin(d.a) * d.s
      const glow = 0.12 + 0.4 * d.heat
      if (d.kind === 0) g.line(d.x - x, d.y - y, d.x + x, d.y + y, 0.04, c, al, glow, 0.4)
      else if (d.kind === 1) g.poly(d.x, d.y, d.s, 6, d.a, c, al, 0.014, glow, 0.35)
      else if (d.kind === 2) g.disc(d.x, d.y, 0.055, c, al, glow, 0.5)
      else g.arc(d.x, d.y, d.s * 1.5, 0.022, d.a, 1.5, c, al, glow, 0.4)
    }
  }

  const stars = (g: Gfx) => {
    const wide = half.w * 2 / Math.max(1, g.free.right - g.free.left)
    for (const s of sim.stars) {
      const k = Math.min(1, s.age * 3) * Math.min(1, (s.life - s.age) / 8)
      if (s.link && s.link.age < s.link.life - 1) {
        const kk = k * clamp(s.age * 0.8)
        g.line(s.link.x, s.link.y, s.x, s.y, 0.6 * wide, [0.7, 0.75, 1], 0.24 * kk, 4 * wide, 0.3)
      }
      const c = tone(s)
      const pop = 1 + 1.6 * Math.exp(-s.age * 3)
      const r = (0.055 + 0.03 * s.mass) * pop
      const tw = ctx.calm ? 1 : 1 + 0.08 * Math.sin(t * 2.1 + s.spin)
      g.disc(s.x, s.y, r, mix(c, [1.7, 1.65, 1.6], 0.7), k, r * 9 * tw, 0.42)
      g.disc(s.x, s.y, r * 0.5, c, k * 0.5, 0.9 + 0.35 * s.mass, 0.34)
      const L = (0.28 + 0.2 * s.mass) * tw * (0.7 + 0.5 * pop)
      const sp = 0.006 + 0.002 * s.mass
      for (let q = 0; q < 2; q++) {
        const a = Math.PI / 4 + (q * Math.PI) / 2 + s.spin * 0.04
        g.line(s.x - Math.cos(a) * L, s.y - Math.sin(a) * L, s.x + Math.cos(a) * L, s.y + Math.sin(a) * L, sp, c, 0.5 * k, 0.05, 0.4)
      }
      // A star of several elements wears the others.
      s.kinds.slice(1).forEach((e, q) => g.ring(s.x, s.y, r * 2.6 + 0.09 * q, 0.012, C[e], 0.75 * k, 0.12, 0.5))
    }
    for (const r of rings) {
      const q = r.t / 2.6
      const R = (0.4 + 1.5 * r.m ** 0.6) * (1 - (1 - q) ** 3) + 0.15
      g.ring(r.x, r.y, R, 0.02 * (1 - q) + 0.004, r.c, (1 - q) ** 2 * 0.9, 0.3 * (1 - q) + 0.05, 0.5)
    }
  }

  const knots = (g: Gfx) => {
    for (const q of sim.knots) {
      const h = clamp(q.heat)
      if (q.mass < 0.6 && h <= 0) continue
      const c = blend(q.el)
      const top = Math.max(...c, 0.01)
      const hot = mix(scale(c, 1 / top), [1.4, 1.3, 1.25], h * 0.6)
      g.disc(q.x, q.y, 0.05 + 0.12 * h, hot, 0.25 + 0.75 * h, 0.7 + 0.9 * h, 0.3 + 0.35 * h)
      // A ring closes on the moment of birth.
      if (h > 0.02) g.ring(q.x, q.y, 1.25 * (1 - h) + 0.16, 0.012, hot, 0.25 + 0.6 * h, 0.12, 0.4)
    }
  }

  /** The hand. Its ring closes when there is enough for a star, in the colours of what it holds. */
  const hands = (g: Gfx) => {
    for (const h of sim.hands) {
      if (!h.on) continue
      const R = sim.radius
      const m = sim.fill(h)
      const enough = m >= 1
      const sum = h.el.reduce((x, y) => x + y, 0)
      g.ring(h.x, h.y, R, 0.01, [0.7, 0.74, 1], enough ? 0.35 : 0.2)
      let from = -Math.PI / 2
      h.el.forEach((e, i) => {
        if (!e) return
        const span = (e / sum) * Math.min(1, m) * TAU
        // An element that is too little to count stays dim.
        const counts = e / sum > SHARE
        g.arc(h.x, h.y, R, enough ? 0.034 : 0.022, from, span, counts ? mix(C[i], WHITE, 0.15) : scale(C[i], 0.6), counts ? 0.95 : 0.4, 0.16, 0.4)
        from += span
      })
      for (let k = 1; k < 4 && m > k; k++) g.arc(h.x, h.y, R + k * 0.13, 0.016, -Math.PI / 2, Math.min(1, m - k) * TAU, [1, 0.93, 0.78], 0.6 - k * 0.1, 0.12, 0.4)
    }
  }

  /** Faint points that would like a star. */
  const constellation = (g: Gfx) => {
    const s = sim.shape
    if (!s || opening >= 0) return
    const show = clamp(s.age / 3) * (s.done ? clamp((9 - s.done) / 3) : 1)
    for (const [a, b] of s.edges) {
      const p = s.pts[a]
      const q = s.pts[b]
      const k = p.k * q.k
      const c = mix([0.6, 0.66, 1], [1.2, 1.05, 0.75], s.done ? 1 : k * 0.6)
      g.line(p.x, p.y, q.x, q.y, 0.012 + 0.012 * k, c, show * (0.13 + 0.45 * k + (s.done ? 0.4 : 0)), 0.1 + 0.2 * k, 0.4)
    }
    for (const q of s.pts) {
      const beat = 0.5 + 0.5 * Math.sin(t * 1.4 + q.x)
      if (!q.lit) {
        g.ring(q.x, q.y, 0.42 + 0.05 * beat, 0.012, [0.75, 0.8, 1], show * 0.42, 0.12, 0.35)
        g.disc(q.x, q.y, 0.04, [0.8, 0.85, 1], show * (0.4 + 0.3 * beat), 0.3, 0.4)
      } else g.disc(q.x, q.y, 0.1, [1.6, 1.45, 1.1], show * q.k, 0.6, 0.6)
    }
  }

  const at = (i: number) => ({ x: PLACE[i][0] * half.w, y: PLACE[i][1] * half.h })
  /** Gas for the nebulae themselves, so that they fold and glow like everything else. */
  const clouds = (): number[] => {
    const l = ctx.game.s.local[9] as NovaState | undefined
    if (ctx.game.s.phase !== 9 || !l?.neb || opening >= 0) return []
    const out: number[] = []
    l.neb.forEach((n, i) => {
      if (!n.lv || !PLACE[i]) return
      const { x, y } = at(i)
      const k = clamp(Math.log2(1 + n.lv) / 5.5)
      for (let q = 0; q < 10; q++) {
        const a = Math.random() * TAU
        const r = (0.3 + 0.85 * k) * Math.sqrt(Math.random())
        out.push(x + Math.cos(a) * r * 1.25, y + Math.sin(a) * r * 0.8, a + i < Math.PI + (i % 3) ? (i * 5 + 1) % 4 : (i * 3 + 2) % 4, (0.7 + 1.5 * k) * (1 - 0.6 * (r / 1.2)))
      }
    })
    return out
  }

  /** The nebulae out at the edge, as bright as they have been grown, and the waves on their way. */
  const nebulae = (g: Gfx) => {
    if (ctx.game.s.phase !== 9) return
    const l = ctx.game.s.local[9] as NovaState | undefined
    if (!l?.neb || opening >= 0) return
    l.neb.forEach((n, i) => {
      const { x, y } = at(i)
      const k = clamp(Math.log2(1 + n.lv) / 5.5)
      let flare = 0
      for (const p of pulses) if (p.i === i && p.t > 0) flare = Math.max(flare, Math.sin(Math.min(1, p.t / 3) * Math.PI))
      const c = C[(i * 5 + 1) % 4]
      const c2 = C[(i * 3 + 2) % 4]
      if (n.lv) {
        const s = 0.5 + 0.55 * k
        for (let q = 0; q < 4; q++) {
          const a = i * 1.7 + q * 1.9 + t * 0.012
          g.disc(x + Math.cos(a) * s * 0.5, y + Math.sin(a) * s * 0.36, 0.02, q % 2 ? c : c2, (0.03 + 0.05 * k) * (1 + flare * 4), s * 1.6, 0.8)
        }
      }
      g.disc(x, y, 0.028 + 0.03 * k, [1, 0.95, 0.95], n.lv ? 0.55 + 0.4 * flare : 0.25, 0.16 + 0.5 * flare, 0.5)
      if (flare) g.ring(x, y, 0.3 + 1.1 * (1 - flare), 0.01, c, flare * 0.5, 0.15, 0.4)
    })
    for (const w of flying(l)) {
      if (!l.neb[w.to]) continue
      const { x, y } = at(w.to)
      const d = Math.hypot(x, y)
      const r = 0.8 + (d - 1.1) * clamp(w.t / w.dur)
      const a = Math.atan2(y, x)
      let c: RGB = [0, 0, 0]
      w.mix.forEach((m, k) => (c = [c[0] + (C[k][0] * m) / 6, c[1] + (C[k][1] * m) / 6, c[2] + (C[k][2] * m) / 6]))
      const wide = 0.5 / Math.max(1.6, r)
      g.arc(0, 0, r, 0.014, a - wide / 2, wide, mix(c, WHITE, 0.35), 0.5, 0.5, 0.5)
      g.disc(Math.cos(a) * r, Math.sin(a) * r, 0.02, c, 0.5, 0.7, 0.6)
    }
  }

  return scene
}
