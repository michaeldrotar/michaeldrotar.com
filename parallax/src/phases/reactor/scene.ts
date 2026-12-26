import type { Gfx, RGB } from '../../gfx/gfx'
import type { Pointer, SceneFactory } from '../../scenes/scene'
import { Particles, TAU, clamp, ease, mix, near, scale } from '../../scenes/fx'
import { MODS, contained, driveOf, slots, survey, type Mod, type ReactorState } from './engine'
import { BEAT, SHIELD_R, Swarm, shieldHalf, swarmSize, turn } from './swarm'

/**
 * Space, the vessel's inner light and the plasma at its centre.
 * uP[0]: colour, plasma strength. uP[1]: core radius, streak glow, flow time, field strength.
 * uP[2]: hot colour, 0. uP[3]: sides, roundness, ripple radius, ripple strength.
 */
const VESSEL = `
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
void main(){
  vec2 p = world(); float r = length(p); float a = atan(p.y, p.x);
  vec3 cool = uP[0].rgb, hot = uP[2].rgb;
  float w = 6.28318 / uP[3].x; float off = a - floor(a/w + .5)*w;
  float flat_ = (.5 + .5*cos(w*.5)) / cos(off); float rim = mix(flat_, 1., uP[3].y);
  float inside = smoothstep(rim+.012, rim-.012, r);
  vec2 sp = vec2(uv.x * uRes.x, (1.-uv.y) * uRes.y);
  float n1 = fbm(p*1.15 + 3.7 + uT*.006);
  vec3 c = mix(cool, vec3(.25,.2,.8), .55) * pow(n1, 3.) * .16;
  float s = dust(sp/26., .10) + .8*dust(sp/15. + 40., .06);
  c += vec3(.75,.85,1.) * s * .5 * (1.-inside) * smoothstep(1.02, 1.5, r);
  c += cool * exp(-max(r-rim,0.)*3.4) * (.035 + .05*uP[1].w + .035*uP[1].y) * (1.-inside);
  if (r < rim + .02) {
    float R = uP[1].x;
    float ft = uP[1].z;
    float k = r / R;
    vec2 q = rot(ft*.12 - 1.1/(k+.35)) * p / R;
    float f1 = fbm(q*1.1 + vec2(ft*.09, -ft*.05));
    float f2 = fbm(q*2.3 - vec2(ft*.07, ft*.11) + f1*2.2);
    float fil = pow(clamp(1.-abs(f2*2.-1.05), 0., 1.), 5.);
    float body = exp(-k*k*1.5);
    float veil = exp(-k*1.15);
    vec3 v = cool * .018 + cool * pow(r/rim, 7.) * (.045 + .03*uP[1].w);
    v += cool * veil * (.25 + 1.3*f1*f1) * uP[0].a * .55;
    v += mix(cool, hot, smoothstep(.25,.75,body)) * body * (.1 + fil*1.7 + f2*.4) * uP[0].a;
    v += hot * exp(-k*k*11.) * uP[0].a * (.4 + .25*uP[1].y);
    float rp = (r - uP[3].z) / .07;
    v += cool * exp(-rp*rp) * uP[3].w * .22;
    c = mix(c, v, inside);
  }
  o = vec4(c, 1.);
}`

const LOOSE: RGB = [1, 0.4, 0.14]
const GOLD: RGB = [1, 0.74, 0.16]
const DARK: RGB = [0.012, 0.018, 0.034]

interface Chord { x0: number; y0: number; x1: number; y1: number; t: number }
interface Mark { a: number; t: number; c: RGB }

export const reactorScene: SceneFactory = (ctx) => {
  const game = ctx.game
  const ring = () => game.engine(5)!.l as ReactorState
  /** Revisited from a later phase, the reactor is as it was at its end. */
  const age = () => (game.s.phase === 5 ? game.progress() : 1)
  const parts = new Particles(500)
  const chords: Chord[] = []
  const marks: Mark[] = []
  const ripples: { t: number; k: number; from: number }[] = []
  let sim = new Swarm(Math.min(15, slots(game) + 2))
  let prog = age()
  let flow = 0
  let presence = 0
  let flash = 0
  let glow = 0
  let held = 1
  let check = 0
  let lastTick = 0
  let left = false
  let right = false
  let mods: (Mod | null)[] = []
  let view = { x: 0, y: 0, s: 1 }

  const tune = () => {
    const r = survey(game, ring())
    const d = driveOf(game, ring(), r)
    held = contained(r, d)
    prog = age()
    mods = ring().ring.slice(0, slots(game))
    const sides = Math.min(15, slots(game) + 2)
    if (sides !== sim.sides) sim.shape(sides)
    sim.want = swarmSize(r.balls)
    sim.round = ease(clamp(prog * 1.5 - 0.1))
    sim.half = shieldHalf(game.stat('r.shield'))
    sim.level = ctx.level
    sim.pace = (0.62 + 0.42 * prog) * (0.75 + 0.45 * d) * (ctx.calm ? 0.8 : 1)
  }
  tune()
  for (let i = 0; i < sim.want; i++) sim.spawn()
  // Begin mid-flight, with the paddles already at work.
  for (let i = 0; i < 90; i++) sim.update(1 / 30)
  sim.events.length = 0

  const tint = (): RGB => (prog < 0.5 ? mix([0.05, 0.42, 1], [0.12, 0.72, 1], prog * 2) : mix([0.12, 0.72, 1], [0.3, 0.56, 1], prog * 2 - 1))
  const hot = (): RGB => mix([0.35, 0.85, 1], [1, 0.93, 0.82], ease(prog))

  const point = (p: Pointer) => {
    // Measured from the middle of the ring on screen, so it holds under any camera.
    const dx = (p.sx - view.x) / view.s
    const dy = (p.sy - view.y) / view.s
    sim.touch()
    if (Math.hypot(dx, dy) > 0.1) sim.aim = Math.atan2(dy, dx)
  }

  const listen = () => {
    for (const e of sim.events) {
      const pan = Math.cos('a' in e ? e.a : 0) * 0.6
      if (e.type === 'chord') {
        chords.push({ ...e, t: 0 })
        if (chords.length > 110) chords.shift()
      }
      if (e.type === 'bounce') {
        marks.push({ a: e.a, t: 0, c: tint() })
        // The machine keeps time quietly: at most a note every other beat.
        if (sim.t - lastTick > BEAT * 0.98) {
          lastTick = sim.t
          ctx.sound.note([0, 2, 4, 5, 7][e.pad % 5] - 5, { vol: 0.07, dur: 0.9, pan })
        }
      }
      if (e.type === 'catch') {
        const c = e.gold ? GOLD : mix(LOOSE, [1, 0.8, 0.55], 0.4)
        ctx.reward(e.sec, e.x * 0.86, e.y * 0.86, e.gold ? [1, 0.85, 0.4] : undefined)
        const d = e.root + e.step + 3
        ctx.sound.note(d, { vol: 0.42 + 0.12 * e.clean, dur: 2, pan })
        ctx.sound.note(d - 3, { vol: 0.16, dur: 2.4, pan, delay: 0.02 })
        if (e.twin) ctx.sound.note(d + 2, { vol: 0.32, dur: 2.2, pan: -pan, delay: 0.03 })
        if (e.gold) ctx.sound.chime(d + 2, 4, 0.3)
        ctx.game.bump('feat.catches')
        ctx.game.best('feat.catchRow', sim.streak)
        flash = 1
        glow = Math.min(1.4, glow + 0.35)
        marks.push({ a: e.a, t: -0.35, c })
        ripples.push({ t: 0, k: e.gold ? 1 : 0.55, from: 1 })
        parts.burst(e.x * 0.97, e.y * 0.97, ctx.calm ? 5 : e.gold ? 34 : 13 + Math.round(9 * e.clean), 0.75, 0.0055, c, 0.85, e.a + Math.PI * 0.62, Math.PI * 0.76)
        if (sim.streak % 25 === 0) ctx.say(`${sim.streak} in a row`, 0, -0.3, [0.8, 0.95, 1], 17)
      }
      if (e.type === 'phrase' && e.size > 1) {
        ctx.reward(e.sec, 0, 0.02, [0.75, 0.95, 1])
        for (const [i, k] of [0, 2, 4].entries()) ctx.sound.note(e.root + 5 + k, { vol: 0.2, dur: 3, delay: 0.12 + i * 0.07 })
        ripples.push({ t: 0, k: 1, from: 0 })
        glow = Math.min(1.6, glow + 0.5)
      } else if (e.type === 'phrase') ctx.reward(e.sec, 0, 0.02, [0.75, 0.95, 1])
      if (e.type === 'miss') {
        parts.burst(e.x, e.y, 7, 0.4, 0.005, LOOSE, 1.2, e.a - 0.5, 1)
        if (sim.awake) ctx.sound.note(-6, { vol: 0.12, dur: 1.4, pan })
      }
    }
    sim.events.length = 0
  }

  const drawRim = (g: Gfx, c: RGB) => {
    // Straight sides need only their corners; a rounder wall needs more points.
    const per = sim.round > 0.02 ? 8 : 1
    const n = sim.sides * per
    const w = TAU / n
    const deep = scale(c, 0.42)
    const thin = scale(c, 0.17)
    const at = (i: number, k: number) => {
      const a = (i + (per === 1 ? 0.5 : 0)) * w
      const r = sim.rim(a) * k
      return [Math.cos(a) * r, Math.sin(a) * r]
    }
    for (let i = 0; i < n; i++) {
      const [x0, y0] = at(i, 1.012)
      const [x1, y1] = at(i + 1, 1.012)
      g.line(x0, y0, x1, y1, 0.0032, deep, 1, 0, 0, 1)
      const [u0, v0] = at(i, 1.036)
      const [u1, v1] = at(i + 1, 1.036)
      g.line(u0, v0, u1, v1, 0.0016, thin, 1, 0, 0, 1)
    }
    // Corners, softening as the wall rounds.
    for (let i = 0; i < sim.sides; i++) {
      const a = ((i + 0.5) / sim.sides) * TAU
      const r = sim.rim(a) * 1.024
      g.disc(Math.cos(a) * r, Math.sin(a) * r, 0.0065, c, 0.8 - 0.45 * sim.round, 0.05, 0.4)
    }
  }

  /** The machine around the vessel: one piece for every segment of the ring. */
  const drawMachine = (g: Gfx, c: RGB) => {
    const n = mods.length
    const gap = 0.035
    const w = TAU / n
    for (let i = 0; i < n; i++) {
      const m = mods[i]
      const from = i * w - TAU / 4 - w / 2 + gap
      const span = w - gap * 2
      g.arc(0, 0, 1.205, 0.034, from, span, DARK, 1, 0, 0, 1)
      g.arc(0, 0, 1.236, 0.0022, from, span, c, 0.22)
      if (!m) {
        g.arc(0, 0, 1.2, 0.002, from + span * 0.42, span * 0.16, c, 0.25)
        continue
      }
      const wave = Math.max(0, Math.cos(i * w - flow * 0.5)) ** 12
      const k = 0.17 + 0.4 * wave + 0.16 * glow
      const col = MODS[m].color
      g.arc(0, 0, 1.2, 0.0085, from + 0.02, span - 0.04, col, k, 0.05, 0.3)
      const ticks = 2 + Object.keys(MODS).indexOf(m)
      for (let j = 0; j < ticks; j++) {
        const a = from + span * (0.5 + (j - (ticks - 1) / 2) * 0.09)
        g.line(Math.cos(a) * 1.217, Math.sin(a) * 1.217, Math.cos(a) * 1.228, Math.sin(a) * 1.228, 0.0022, col, k * 1.4)
      }
    }
  }

  const drawPads = (g: Gfx, c: RGB) => {
    const half = sim.padHalf
    const parts = sim.round < 0.02 ? 1 : 4
    for (const p of sim.pads) {
      const lit = Math.exp(-p.hit * 5)
      const col = scale(mix(mix(c, [0.8, 0.93, 1], 0.55), [1, 1, 1], lit), 0.62 + lit * 0.55)
      let px = 0
      let py = 0
      for (let i = 0; i <= parts; i++) {
        const a = p.a + ((i / parts) * 2 - 1) * half
        const r = sim.rim(a) - 0.03 + lit * 0.012
        const x = Math.cos(a) * r
        const y = Math.sin(a) * r
        if (i) g.line(px, py, x, y, 0.0105, col, 1, 0.045 + lit * 0.05, 0.16 + lit * 0.2, 1)
        px = x
        py = y
      }
    }
  }

  const drawLoose = (g: Gfx) => {
    let count = 0
    for (const l of sim.loose) {
      if (!l.ball) continue
      count++
      const lead = l.t - sim.t
      const seen = clamp(l.ball.born * 4) * clamp((sim.t - l.ball.t0) * 3)
      const c = l.gold ? GOLD : LOOSE
      const near1 = clamp(1 - lead / 2.2)
      const a = seen * (0.35 + 0.65 * near1)
      // A soft arc where it will leave, and for the next two, marks that close in as they near.
      g.arc(0, 0, SHIELD_R, 0.006, l.a - 0.1, 0.2, c, a * 0.9, 0.1, 0.5 + 0.5 * near1)
      if (count > 2) continue
      const open = 0.12 + 0.42 * clamp(lead / 2)
      for (const s of [-1, 1]) {
        const b = l.a + s * open
        g.line(Math.cos(b) * 1.06, Math.sin(b) * 1.06, Math.cos(b) * 1.112, Math.sin(b) * 1.112, 0.004, c, a, 0.04, 0.5)
      }
    }
  }

  const drawShield = (g: Gfx, c: RGB) => {
    const h = sim.half
    const from = sim.shield - h
    const k = 0.22 + 0.78 * presence
    const col = mix([0.75, 0.93, 1], [1, 0.72, 0.42], flash * 0.8)
    g.arc(0, 0, SHIELD_R, 0.021, from, h * 2, scale(c, 0.35), k * 0.55, 0, 0, 0.6)
    g.arc(0, 0, SHIELD_R, 0.0125, from, h * 2, scale(col, 0.85 + flash * 0.35), k, 0.1 + 0.04 * flash, 0.22 + 0.16 * flash, 0.8)
    // The middle of the shield, where a catch is cleanest.
    g.arc(0, 0, SHIELD_R + 0.03, 0.0035, sim.shield - 0.035, 0.07, col, k * 0.9)
  }

  const drawBalls = (g: Gfx, c: RGB) => {
    const cool = mix(c, [0.9, 0.97, 1], 0.35)
    for (const b of sim.balls) {
      const gone = Math.max(0, b.gone)
      const l = b.loose
      const warm: RGB = l?.gold ? GOLD : LOOSE
      const isLoose = !!l
      const k = isLoose ? clamp((sim.t - b.t0) * 3.5) : b.gone >= 0 ? 1 : b.hot
      const col = mix(cool, isLoose ? warm : LOOSE, k)
      const fade = clamp(b.born * 1.6) * (b.gone >= 0 ? Math.max(0, 1 - gone / 1.4) : 1)
      const big = isLoose || b.gone >= 0 ? 1.25 + (l?.gold ? 0.35 : 0) : 1
      const len = Math.min(sim.t - b.t0, isLoose ? 0.42 : 0.26 + gone)
      const vx = (b.x1 - b.x0) / (b.t1 - b.t0)
      const vy = (b.y1 - b.y0) / (b.t1 - b.t0)
      // Lines of growing length laid over each other taper without seams.
      for (let i = 1; i <= 6; i++) {
        const u = (i / 6) * len
        g.line(b.x, b.y, b.x - vx * u, b.y - vy * u, (0.0125 - 0.0016 * i) * big, col, fade * 0.13)
      }
      g.disc(b.x, b.y, 0.0155 * big, mix(col, [1, 1, 1], 0.5), fade * 1.25, isLoose ? 0.17 : 0.095, isLoose ? 0.42 : 0.28)
      if (l?.gold) g.ring(b.x, b.y, 0.042 + 0.005 * Math.sin(sim.t * 7), 0.0022, GOLD, fade * 0.8)
    }
  }

  return {
    /** For scripts that play. */
    sim,
    hint: 'Move your shield around the ring to catch escaping balls.',
    enter() {
      sim.idle = 99
    },
    pointer(p) {
      if (p.type === 'up' || p.type === 'cancel') return
      point(p)
    },
    key(code, down) {
      if (code === 'ArrowLeft' || code === 'KeyA') left = down
      else if (code === 'ArrowRight' || code === 'KeyD') right = down
      else return false
      // Right is clockwise.
      sim.steer = +right - +left
      return true
    },
    update(dt) {
      check -= dt
      if (check <= 0) {
        check = 0.5
        tune()
      }
      // Rewards float from world positions, so the camera must be set first.
      ctx.gfx.fit(1.27, 1.27)
      sim.update(dt)
      listen()
      parts.update(dt)
      flow += dt * (0.6 + prog * 0.8 + glow * 0.6) * (ctx.calm ? 0.4 : 1)
      presence = near(presence, sim.awake ? 1 : 0, 3, dt)
      flash *= Math.exp(-5 * dt)
      glow = near(glow, sim.heat * 0.7, 1.1, dt)
      for (const c of chords) c.t += dt
      while (chords.length && chords[0].t > 3.2) chords.shift()
      for (const m of marks) m.t += dt
      while (marks.length && marks[0].t > 0.7) marks.shift()
      for (const r of ripples) r.t += dt
      while (ripples.length && ripples[0].t > 1.6) ripples.shift()
      // What the paddles cannot hold leaves as a drizzle of sparks.
      if (Math.random() < dt * (1 - held) * (3 + sim.want * 0.35)) {
        const a = Math.random() * TAU
        parts.add(Math.cos(a) * 1.05, Math.sin(a) * 1.05, Math.cos(a) * 0.22, Math.sin(a) * 0.22, 0.004, tint(), 2.2, 0.4)
      }
    },
    draw(g) {
      g.fit(1.27, 1.27)
      view = { x: g.mid.x, y: g.mid.y, s: g.cam.s }
      const c = tint()
      const h = hot()
      const wave = ripples.at(-1)
      const wk = wave ? wave.t / 1.6 : 1
      const reach = wave?.from ? 1 - ease(wk) * 0.9 : ease(wk) * 1.05
      const power = 0.24 + 0.72 * ease(clamp(prog * 1.1)) + 0.22 * glow
      const beat = ctx.calm ? 0 : 0.03 * Math.exp(-((sim.t / BEAT) % 2) * 2.4)
      g.shade(VESSEL, [
        [...c, power + beat],
        [0.085 + 0.2 * prog + 0.045 * glow + beat * 0.12, Math.min(1.2, glow), flow, prog],
        [...h, 0],
        [sim.sides, sim.round, reach, wave ? wave.k * (1 - wk) * (ctx.calm ? 0.3 : 1) : 0],
      ])
      // The court it used to be.
      const past = clamp(1 - prog * 2.2)
      if (past > 0) {
        for (let i = -6; i <= 6; i++) if (i) g.line(0, i * 0.125 - 0.032, 0, i * 0.125 + 0.032, 0.0035, c, 0.17 * past)
        for (const s of [-1, 1]) {
          g.line(-0.74, s * 0.5, 0.74, s * 0.5, 0.0022, c, 0.12 * past)
          g.line(s * 0.74, -0.5, s * 0.74, 0.5, 0.0022, c, 0.12 * past)
        }
      }
      // Confinement coils appear as the ring becomes a machine.
      for (let i = 0; i < 4; i++) {
        const k = clamp(prog * 5 - i - 0.6)
        if (k <= 0) continue
        const r = 0.42 + i * 0.125
        const dir = i % 2 ? -1 : 1
        for (let j = 0; j < 3; j++) g.arc(0, 0, r, 0.0016, dir * flow * (0.09 - i * 0.012) + (j / 3) * TAU, 1.2 + 0.2 * i, c, 0.13 * k)
      }
      for (const q of chords) g.line(q.x0, q.y0, q.x1, q.y1, 0.0018, c, 0.16 * (1 - q.t / 3.2) ** 2)
      drawMachine(g, c)
      drawRim(g, c)
      for (const m of marks) {
        const k = Math.max(0, 1 - Math.max(0, m.t) / 0.7) ** 2
        const wide = 0.05 + 0.3 * (1 - k)
        const r = sim.rim(m.a) * 1.012
        if (sim.round > 0.6) g.arc(0, 0, r, 0.004, m.a - wide, wide * 2, m.c, k * 0.75, 0.05, 0.4)
        else {
          // Along the straight side it hit.
          const w = TAU / sim.sides
          const n = Math.round(m.a / w) * w
          const x = Math.cos(m.a) * r
          const y = Math.sin(m.a) * r
          g.line(x + Math.sin(n) * wide * 0.5, y - Math.cos(n) * wide * 0.5, x - Math.sin(n) * wide * 0.5, y + Math.cos(n) * wide * 0.5, 0.004, m.c, k * 0.75, 0.05, 0.4)
        }
      }
      drawLoose(g)
      drawPads(g, c)
      drawShield(g, c)
      drawBalls(g, c)
      parts.draw(g)
    },
  }
}
