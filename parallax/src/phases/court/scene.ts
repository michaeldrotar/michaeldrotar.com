import type { Gfx, RGB } from '../../gfx/gfx'
import { clamp, ease, mix, near, Particles, scale, SPACE, TAU, Trail } from '../../scenes/fx'
import type { Pointer, SceneFactory } from '../../scenes/scene'
import { BEATS, play, slots, type LoopState } from '../loop/engine'
import { CourtSim, FACE, W, type Ball, type MoteKind } from './sim'

export const YOU: RGB = [0.42, 0.66, 1]
export const OTHER: RGB = [1, 0.7, 0.32]
const WHITE: RGB = [1, 1, 1]
const MOTE: Record<MoteKind, RGB> = { quicken: [0.3, 1, 0.75], split: [0.7, 0.45, 1], charge: [1, 0.62, 0.15], lantern: [1, 0.9, 0.6], prism: [1, 0.45, 0.9] }

/** Light that builds along the court as the rally grows. uP[0]: colour, amount. uP[1]: portrait, progress. */
const GLOW = `void main(){
  vec2 w = world(); if (uP[1].x > .5) w = vec2(-w.y, w.x);
  float in_ = smoothstep(.6,.58,abs(w.y)) * smoothstep(1.01,.985,abs(w.x));
  float n = fbm(vec2(w.x*2.2 - uT*.06, w.y*3.) + fbm(w*3. + uT*.05)*1.6);
  float band = pow(n, 4.2) * 1.9 + .012;
  float edge = pow(abs(w.y)/.6, 6.) * .16;
  vec3 c = uP[0].rgb * (band + edge) * uP[0].a * in_;
  c += uP[2].rgb * uP[2].a * exp(-pow((w.x + 1.) * 2.4, 2.)) * in_ * .16;
  c += uP[3].rgb * uP[3].a * exp(-pow((w.x - 1.) * 2.4, 2.)) * in_ * .16;
  o = vec4(c, 0.);
}`

/** The Dark, the Court, the Rally and the Loop: one place that slowly becomes visible. */
export const courtScene = ((ctx) => {
  const { game, sound } = ctx
  const sim = new CourtSim(game)
  const dust = new Particles(700)
  const trails = new WeakMap<Ball, Trail>()
  const ripples: { u: number; side: number; t: number; c: RGB }[] = []
  let seen = clamp((game.s.count.hits ?? 0) / 10)
  let there = ctx.place > 1 ? 1 : 0
  let warmth = 0
  /** From 0 to 1 as the two scores give way to one count of the rally. */
  let shared = ctx.place > 2 ? 1 : 0
  let cheer = 0
  let tall = false
  let flip = 1
  let held = { up: false, down: false }
  /** Where the keyboard pulls from in the Loop, and how long ago it was last used. */
  const hand = { u: 0, v: 0, on: false, dirs: new Set<string>(), idle: 99 }
  let keyed = false
  let beat = 0
  let beatT = 0
  let beatGlow: number[] = []
  let flare = 0
  let level: { total: number; beats: number[] } | null = null
  let levelT = 0
  let lastChain = 0

  /** Court to world. */
  const X = (u: number, v: number) => (tall ? v : u * flip)
  const Y = (u: number, v: number) => (tall ? -u * flip : v)

  const visiting = () => game.s.phase >= 4 && ctx.place < 4

  return {
    sim,
    /** Which beat of the loop is sounding. */
    get beat() { return beat },
    get hint() {
      if (ctx.place === 4) return ctx.touch ? 'Hold to pull the balls through sparks for energy.' : 'Hold the mouse button or Space to pull the balls through sparks.'
      if (ctx.place === 3) return 'Keep the rally going. Aim for the drifting motes.'
      if (ctx.place === 2) return 'Set off early. Stand still to catch your breath.'
      return ''
    },
    update(dt) {
      sim.phase = ctx.place
      sim.auto = game.remembers && ctx.place < 4
      sim.away = ctx.away
      if (keyed) sim.target = held.up ? sim.me.v - 0.5 : held.down ? sim.me.v + 0.5 : sim.me.v
      if (ctx.place === 4) {
        const d = (code: string) => (hand.dirs.has(code) ? 1 : 0)
        const x = d('ArrowRight') - d('ArrowLeft')
        const y = d('ArrowDown') - d('ArrowUp')
        hand.idle = x || y || hand.on ? 0 : hand.idle + dt
        hand.u = clamp(hand.u + (tall ? -y : x) * flip * dt * 0.9, -0.92, 0.92)
        hand.v = clamp(hand.v + (tall ? x : y) * dt * 0.9, -W, W)
        if (hand.on) sim.well = { u: hand.u, v: hand.v }
      }
      sim.update(dt)
      const hits = game.s.count.hits ?? 0
      seen = near(seen, ctx.place > 1 ? 1 : clamp(hits / 10), 0.7, dt)
      there = near(there, ctx.place > 1 ? 1 : 0, 0.8, dt)
      const w = ctx.place === 3 ? clamp(Math.log10(1 + sim.rally) / 2.4) : ctx.place === 4 ? 0.62 + 0.38 * clamp(sim.chain / 25) : ctx.place === 2 ? 0.12 : 0
      warmth = near(warmth, w, 1.2, dt)
      flare = near(flare, 0, 2.5, dt)
      cheer = near(cheer, 0, 1.5, dt)
      shared = near(shared, ctx.place > 2 ? 1 : 0, 0.9, dt)
      sound.heat = ctx.place === 1 ? 0.1 : ctx.place === 2 ? 0.3 + 0.5 * clamp(sim.rally / 14) : ctx.place === 3 ? 0.4 + 0.6 * clamp(sim.rally / 60) : 0.35 + 0.6 * clamp(sim.chain / 25)
      dust.update(dt)
      for (const r of ripples) r.t += dt
      while (ripples.length && ripples[0].t > 1.2) ripples.shift()

      for (const e of sim.events) {
        const x = 'u' in e ? X(e.u, e.v) : 0
        const y = 'u' in e ? Y(e.u, e.v) : 0
        const pan = 'u' in e ? (tall ? e.v : e.u * flip) * 0.7 : 0
        if (e.type === 'hit') {
          const c = e.mine ? YOU : OTHER
          const quiet = ctx.place === 1 && !e.mine
          if (!quiet) {
            const toward = e.mine ? 0 : Math.PI
            const a = tall ? (toward ? Math.PI / 2 : -Math.PI / 2) : flip > 0 ? toward : toward + Math.PI
            dust.burst(x, y, ctx.place >= 4 ? 5 : e.still ? 26 : 14, 0.5, 0.004, c, 0.9, a - 1.1, 2.2)
          }
          if (ctx.place >= 4) sound.note(5 + (e.rally % 5) + (e.mine ? 0 : 2), { vol: 0.16, pan })
          else if (ctx.place === 1) sound.note((e.mine ? 0 : 3) + Math.min(10, Math.floor(e.rally / 3)), { vol: quiet ? 0.12 : 0.5, pan, dur: 3 })
          else sound.reply(e.mine, Math.min(4, Math.floor(e.rally / 8)), { vol: e.mine ? 0.5 : 0.32, pan })
          if (e.e > 0) {
            if (visiting()) {
              // It can play by itself here, but that is not playing.
              if (e.mine && ctx.idle < 10) ctx.reward((15 + Math.min(17, e.rally * 0.35)) * (e.still ? 1.25 : 1), x, y, c)
            } else {
              const got = game.hit(e.e, 9 / Math.max(1, sim.balls.length))
              if (ctx.place > 1 || hits > 1) ctx.say(`+${short(got)}`, x, y, e.still ? [1, 0.95, 0.6] : mix(c, WHITE, 0.4), e.still ? 17 : 14)
            }
          }
          if (e.still) flare = 1
          if (e.mine && ctx.place === 3 && [10, 25, 50, 100, 250, 500, 1000].includes(e.rally)) {
            sound.chime(6, 5, 0.4)
            flare = 1.6
          }
        } else if (e.type === 'wall') {
          ripples.push({ u: e.u, side: Math.sign(e.v), t: 0, c: ctx.place >= 3 ? [0.4, 0.9, 1] : [0.5, 0.6, 0.9] })
          if (ctx.place < 4) sound.note(-3, { vol: 0.16, pan, dur: 0.7 })
        } else if (e.type === 'miss' && e.last && ctx.place > 1) sound.thud(0.28)
        else if (e.type === 'score') {
          if (ctx.place === 2) cheer = 1
          if (e.e > 0 && !visiting()) {
            ctx.say(`+${short(game.hit(e.e, 9))}`, x * 0.86, y * 0.86, OTHER, 18)
            sound.chime(5, 3, 0.35)
          }
        } else if (e.type === 'mote') {
          dust.burst(x, y, 34, 0.7, 0.005, MOTE[e.kind], 1.1)
          sound.chime(7, 3, 0.35)
          flare = Math.max(flare, 0.7)
          const by = sim.boost(e.ball)
          ctx.say(e.kind === 'split' ? 'Split · extra ball' : `${{ quicken: 'Quicken', charge: 'Charge', lantern: 'Lantern', prism: 'Prism' }[e.kind]} · ${e.kind === 'charge' ? 6 : 4} hits · now ×${by.toFixed(1)}`, x, y, MOTE[e.kind], 16)
        } else if (e.type === 'spark') {
          const c = mix([0.55, 0.75, 1], [1, 0.8, 0.45], clamp(e.chain / 20))
          dust.burst(x, y, 7, 0.4, 0.004, c, 0.7)
          sound.note(4 + (e.chain % 12), { vol: 0.34, pan })
          ctx.reward((2.1 / Math.sqrt(game.stat('spark'))) * (1 + Math.min(30, e.chain) * 0.07), x, y, c)
          game.bump('feat.sparks')
          game.best('feat.sparkRow', e.chain)
          lastChain = Math.max(lastChain, e.chain)
        } else if (e.type === 'lunge') sound.note(-5, { vol: 0.3, dur: 0.5, type: 'triangle' })
      }
      sim.events.length = 0
      if (!sim.chain) lastChain = 0

      for (const b of sim.balls) {
        let t = trails.get(b)
        if (!t) trails.set(b, (t = new Trail(ctx.place >= 4 ? 30 : 24)))
        t.push(X(b.u, b.v), Y(b.u, b.v))
      }

      if (ctx.place === 4 && game.s.phase === 4) {
        // The loop turns in the middle of the court, and can be heard.
        const l = game.engine(4)!.l as LoopState
        const n = slots(game)
        levelT -= dt
        if (levelT <= 0) {
          level = play(game, l)
          levelT = 1
        }
        beatT += dt * 2.2 * Math.min(2, game.stat('l.tempo') ** 0.5)
        if (beatT >= 1) {
          beatT -= 1
          beat = (beat + 1) % n
          beatGlow[beat] = 1
          const b = l.ring[beat]
          if (b && b !== 'hush') sound.note({ pulse: 0, quick: 5, split: 7, charge: 3, echo: 4, chord: 2, mirror: 6, prism: 9, hush: 0 }[b], { vol: 0.09, dur: 1.2, type: b === 'pulse' ? 'triangle' : 'sine' })
        }
        for (let i = 0; i < n; i++) beatGlow[i] = near(beatGlow[i] ?? 0, 0, 3, dt)
      }
    },

    draw(g) {
      const f = g.free
      tall = f.bottom - f.top > (f.right - f.left) * 0.95
      flip = game.s.crossed ? -1 : 1
      if (tall) g.fit(0.7, 1.1)
      else g.fit(1.08, 0.7)
      g.bloom = 0.6
      const place = ctx.place
      const open = place > 1 ? 1 : 0
      const c3: RGB = place >= 4 ? [0.42, 0.34, 1] : [0.1, 0.62, 0.62]
      g.shade(SPACE, [[...scale(place >= 4 ? [0.2, 0.18, 0.55] : [0.1, 0.18, 0.4], 0.8), 0.55 * there * (place >= 3 ? 1 : 0.5)], [there * (place >= 3 ? 0.8 : 0.35)]])
      if (warmth > 0.01) g.shade(GLOW, [[...c3, warmth * (1 + flare * 0.5)], [tall ? 1 : 0], [...YOU, (0.25 + sim.me.flash) * open], [...OTHER, (0.25 + sim.other.flash) * there]])

      // How much of the court can be seen at u: light spreads from you, and falls from the ball.
      const vis = (u: number) => {
        let k = clamp(seen * 2.5 - (u + 1) * 1.05) * (0.25 + 0.75 * seen)
        for (const b of sim.balls) k = Math.max(k, clamp(1 - Math.abs(b.u - u) / 0.3) * (0.1 + 0.55 * seen))
        return Math.max(k, there * 0.9)
      }
      const wall: RGB = place >= 3 ? mix([0.3, 0.4, 0.75], [0.35, 0.9, 1], warmth) : [0.34, 0.42, 0.7]
      const N = 56
      for (const s of [-1, 1]) {
        let px = 0
        let py = 0
        for (let i = 0; i <= N; i++) {
          const u = -1 + (2 * i) / N
          let v = W * s
          let lift = 0
          for (const r of ripples)
            if (r.side === s) {
              const d = Math.abs(u - r.u)
              const k = Math.exp(-r.t * 3.5) * Math.exp(-((d - r.t * 0.7) ** 2) * 90)
              lift += k
            }
          v += s * lift * 0.022
          const x = X(u, v)
          const y = Y(u, v)
          if (i) {
            const a = vis(u - 1 / N)
            g.strip(px, py, x, y, 0.002 + lift * 0.002, wall, a * (0.8 + lift * 2), 0.035, 0.3 + lift)
          }
          px = x
          py = y
        }
      }
      // Centre line, then the scoreboard; in the Rally there is only one number, with the line broken around it.
      const mid = vis(0) * (place >= 4 ? 0.12 : 0.5)
      for (let i = 0; i < 15; i++) {
        const v = -W + ((i + 0.5) * 2 * W) / 15
        if (place === 3 && Math.abs(v) < 0.14 * shared) continue
        g.line(X(0, v - 0.016), Y(0, v - 0.016), X(0, v + 0.016), Y(0, v + 0.016), 0.0025, wall, mid)
      }
      if ((place === 2 || place === 3) && there > 0.3 && shared < 0.98) {
        // On the way into the Rally the two numbers drift together and go out.
        const apart = 1 - shared
        const top = (-W + 0.12) * apart
        const side = 0.13 * apart * flip
        const a = 0.5 * there * apart
        g.text(`${game.s.count.won ?? 0}`, tall ? top : -side, tall ? side * 0.7 : top, 42 + 10 * cheer, mix(wall, [1, 0.95, 0.7], cheer), a + 0.4 * cheer * apart, 'center', 200)
        g.text(`${game.s.count.lost ?? 0}`, tall ? top : side, tall ? -side * 0.7 : top, 42, wall, a, 'center', 200)
      }
      if (place === 3 && shared > 0.5) {
        if (sim.rally > 0) g.text(`${sim.rally}`, 0, 0, 48 + 40 * warmth, mix(wall, [1, 0.95, 0.8], warmth), 0.5 + 0.2 * warmth + flare * 0.3, 'center', 300)
        g.text(`longest ${game.s.count.bestRally ?? 0}`, 0, tall ? 0.13 : -W + 0.08, 14, wall, 0.5 * shared, 'center', 400)
      }

      if (place === 4) drawLoop(g)

      // Foresight: the last stretch of the ball's path, and where it ends.
      if (game.has('read') && place > 1 && place < 4)
        for (const b of sim.balls) {
          if (b.du >= 0) continue
          const l = sim.land(b, -FACE)
          const span = 0.55 * game.stat('read')
          const steps = 22
          for (let i = 1; i <= steps; i++) {
            const t = Math.max(0, l.t - span / b.speed) + ((l.t - Math.max(0, l.t - span / b.speed)) * i) / steps
            const p = sim.land(b, b.u + b.du * b.speed * t)
            const u = b.u + b.du * b.speed * t
            g.disc(X(u, p.v), Y(u, p.v), 0.0024, YOU, 0.35 * (i / steps))
          }
          if (l.t * b.speed < span * 1.4) g.ring(X(-FACE, l.v), Y(-FACE, l.v), 0.026, 0.0016, YOU, 0.6)
        }

      for (const m of sim.motes) {
        const k = ease(clamp(m.age * 1.6)) * clamp((m.life - m.age) / 2)
        const c = MOTE[m.kind]
        const x = X(m.u, m.v)
        const y = Y(m.u, m.v) + Math.sin(g.t * 1.3 + m.u * 9) * 0.008
        const r = 0.042 + 0.004 * Math.sin(g.t * 2.4 + m.v * 9)
        g.ring(x, y, r, 0.0022, c, 0.9 * k, 0.05, 0.5)
        if (m.kind === 'quicken') for (const o of [-0.012, 0.008]) { g.line(x + o - 0.006, y - 0.014, x + o + 0.008, y, 0.0024, c, k); g.line(x + o + 0.008, y, x + o - 0.006, y + 0.014, 0.0024, c, k) }
        if (m.kind === 'split') for (const o of [-1, 1]) g.disc(x + o * 0.013, y, 0.008, c, k, 0.03)
        if (m.kind === 'charge') g.poly(x, y, 0.018, 4, g.t * 0.8, scale(c, 1.4), k, 0, 0.04)
        if (m.kind === 'lantern') g.disc(x, y, 0.016, scale(c, 1.3), k, 0.07, 0.8)
        if (m.kind === 'prism') for (let i = 0; i < 3; i++) g.poly(x, y, 0.024 - i * 0.007, 3, g.t * 0.5 + i, ([[1, 0.4, 0.6], [0.4, 1, 0.7], [0.45, 0.6, 1]] as RGB[])[i], k, 0.0018)
      }
      for (const s of sim.sparks) {
        const k = clamp(s.age * 1.5) * clamp(s.life - s.age) * (s.life > 0 ? 1 : 0)
        const c = mix([0.5, 0.72, 1], [1, 0.8, 0.45], clamp(sim.chain / 20))
        g.disc(X(s.u, s.v), Y(s.u, s.v), 0.0065 + 0.0015 * Math.sin(g.t * 3 + s.u * 30), scale(c, 1.3), k, 0.032, 0.5)
      }
      if (place === 4 && sim.well) {
        const x = X(sim.well.u, sim.well.v)
        const y = Y(sim.well.u, sim.well.v)
        for (let i = 0; i < 4; i++) {
          const k = (g.t * 0.7 + i / 4) % 1
          g.ring(x, y, 0.2 * (1 - k) * (0.6 + 0.4 * sim.pull), 0.0015, [0.7, 0.6, 1], k * 0.5 * sim.pull)
        }
        g.arc(x, y, 0.045, 0.003, -Math.PI / 2, TAU * sim.pull, [0.85, 0.8, 1], 0.9, 0.03)
      }

      if (place === 4 && hand.idle < 4 && !hand.on) {
        const x = X(hand.u, hand.v)
        const y = Y(hand.u, hand.v)
        const a = clamp(4 - hand.idle) * 0.8
        g.ring(x, y, 0.03, 0.0018, [0.85, 0.8, 1], a)
        g.disc(x, y, 0.004, [0.85, 0.8, 1], a)
      }

      for (const b of sim.balls) {
        if (b.wait > 0) g.ring(X(b.u, b.v), Y(b.u, b.v), 0.02 + 0.08 * b.wait, 0.0016, wall, 0.7 * (1 - b.wait))
        const c: RGB = b.prism > 0 ? [0.8 + 0.6 * Math.sin(g.t * 5), 0.8 + 0.6 * Math.sin(g.t * 5 + 2.1), 0.8 + 0.6 * Math.sin(g.t * 5 + 4.2)] : b.charge > 0 ? MOTE.charge : b.lantern > 0 ? MOTE.lantern : b.quick > 0 ? MOTE.quicken : b.life < Infinity ? MOTE.split : place >= 4 ? [0.75, 0.7, 1] : [0.85, 0.9, 1]
        const fade = b.life < Infinity ? clamp(b.life) : 1
        // From the first darkness the ball fades up out of nothing.
        const from = place === 1 ? clamp(1 - (b.u + 0.1 - seen * 1.2) / 0.8, 0.02, 1) : 1
        const r = 0.0125 + (b.charge > 0 ? 0.003 : 0) + 0.004 * warmth
        trails.get(b)?.draw(g, r * 0.8, c, 0.4 * fade * from)
        g.disc(X(b.u, b.v), Y(b.u, b.v), r, scale(mix(c, WHITE, 0.5), 1.5), fade * from, 0.1 + 0.04 * warmth, 0.5)
        // One dot for every boosted hit it has left.
        const left = Math.max(b.quick, b.charge, b.lantern, b.prism)
        for (let i = 0; i < left; i++) {
          const a = g.t * 2 + (i * TAU) / left
          g.disc(X(b.u, b.v) + Math.cos(a) * 0.034, Y(b.u, b.v) + Math.sin(a) * 0.034, 0.0042, scale(c, 1.4), fade, 0.012, 0.4)
        }
      }

      // The paddles. Yours is lit from within by the stamina it has left.
      const hits = game.s.count.hits ?? 0
      const me = sim.me
      const awake = place > 1 || hits > 0 ? 1 : 0.02 + 0.1 * clamp(1 - Math.min(...sim.balls.map((b) => b.u + 1), 1) / 0.35)
      const mine = game.s.crossed ? OTHER : YOU
      const theirs = game.s.crossed ? YOU : OTHER
      const pad = (u: number, v: number, half: number, c: RGB, a: number, fill: number, flash: number, tired: boolean) => {
        const body = tired ? ([0.7, 0.16, 0.12] as RGB) : c
        const p = tired ? 0.55 + 0.25 * Math.sin(g.t * 5) : 1
        g.line(X(u, v - half), Y(u, v - half), X(u, v + half), Y(u, v + half), 0.0125, scale(body, 0.34), a, 0.05 + flash * 0.1, (0.3 + flash) * p)
        const h = half * clamp(fill)
        if (h > 0.002) g.line(X(u, v - h), Y(u, v - h), X(u, v + h), Y(u, v + h), 0.0075, scale(mix(body, WHITE, 0.35 + flash * 0.5), 1.1 + flash * 1.6), a * p, 0.05, 0.5)
      }
      const field = (u: number, p: typeof me, c: RGB) => {
        const way = u < 0 ? 1 : -1
        const range = sim.fieldRange()
        for (let i = 0; i < 3; i++) {
          // Lines of force, closing in on the paddle.
          const k = 1 - ((g.t * (0.25 + 0.5 * p.field) + i / 3) % 1)
          const deep = range * 0.8 * k
          const wide = p.half + 0.05 + 0.1 * k
          let px = 0
          let py = 0
          for (let j = 0; j <= 14; j++) {
            const t = (j / 14 - 0.5) * Math.PI
            const w = p.v + Math.sin(t) * wide
            const d = u + way * Math.cos(t) * deep
            const x = X(d, w)
            const y = Y(d, w)
            if (j && Math.abs(w) < W) g.strip(px, py, x, y, 0.0011, c, (0.1 + 0.55 * p.field) * Math.sin(k * Math.PI), 0.012, 0.3)
            px = x
            py = y
          }
        }
      }
      if (place > 1 && sim.magnetic(true)) field(-FACE, me, mine)
      if (place > 1 && sim.magnetic(false)) field(FACE, sim.other, theirs)
      pad(-FACE - 0.018, me.v, me.half, mine, awake * (place === 1 ? 0.35 + 0.65 * seen : 1), me.energy, me.flash, me.tired)
      if (sim.lunging > 0) pad(-FACE - 0.018, me.v - me.vel * 0.05, me.half, mine, 0.3, 1, 0, false)
      if (there > 0.01) pad(FACE + 0.018, sim.other.v, sim.other.half, theirs, ease(there), sim.other.energy, sim.other.flash, sim.other.tired)
      if (sim.target !== null && place > 1 && place < 4 && !keyed && !ctx.touch) {
        const t = clamp(sim.target, -W, W)
        g.line(X(-FACE - 0.055, t - 0.012), Y(-FACE - 0.055, t - 0.012), X(-FACE - 0.055, t + 0.012), Y(-FACE - 0.055, t + 0.012), 0.002, mine, 0.6)
      }
      dust.draw(g)
      if (place === 4 && sim.chain > 3) g.text(`${sim.chain}`, 0, tall ? 0.62 : 0.46, 26, [1, 0.88, 0.62], 0.7, 'center', 300)
    },

    pointer(p: Pointer) {
      const v = tall ? p.x : p.y
      const u = (tall ? -p.y : p.x) * flip
      if (ctx.place === 4) {
        if (p.type === 'up' || p.type === 'cancel' || !p.held) sim.well = null
        else sim.well = { u: clamp(u, -0.92, 0.92), v: clamp(v, -W, W) }
        return
      }
      keyed = false
      // After a tap the paddle still walks to where the finger was, unless it can look after itself.
      if (p.touch && (p.type === 'up' || p.type === 'cancel') && sim.auto) sim.target = null
      else sim.target = v
    },
    key(code, down) {
      if (ctx.place === 4) {
        if (code === 'Space') {
          hand.on = down
          if (!down) sim.well = null
        } else if (code.startsWith('Arrow')) down ? hand.dirs.add(code) : hand.dirs.delete(code)
        else return false
        return true
      }
      const up = code === 'ArrowUp' || code === 'ArrowLeft'
      const dn = code === 'ArrowDown' || code === 'ArrowRight'
      if (!up && !dn) return false
      keyed = true
      if (up) held.up = down
      else held.down = down
      return true
    },
  }

  /** The ring of beats, small and quiet, turning at centre court. */
  function drawLoop(g: Gfx) {
    if (game.s.phase !== 4 || !level) return
    const l = game.engine(4)!.l as LoopState
    const n = slots(game)
    const R = 0.23
    g.ring(0, 0, R, 0.0012, [0.4, 0.38, 0.8], 0.35)
    const top = Math.max(1, ...level.beats)
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU - Math.PI / 2
      const b = l.ring[i]
      const x = Math.cos(a) * R
      const y = Math.sin(a) * R
      const k = beatGlow[i] ?? 0
      const c = b ? BEATS[b].color : ([0.3, 0.32, 0.6] as RGB)
      g.disc(x, y, b ? 0.009 + 0.012 * Math.sqrt(level.beats[i] / top) : 0.004, scale(c, 0.55 + k * 1.6), 0.75, 0.05 + 0.06 * k, 0.3 + k * 0.6)
    }
    const a = ((beat + beatT) / n) * TAU - Math.PI / 2
    g.arc(0, 0, R, 0.0022, a - 0.5, 0.5, [0.8, 0.8, 1], 0.6, 0.02)
  }
}) satisfies SceneFactory

const short = (n: number) => (n < 10 ? n.toFixed(1).replace(/\.0$/, '') : n < 1000 ? Math.round(n).toString() : n < 1e6 ? `${(n / 1e3).toFixed(1)}K` : `${(n / 1e6).toFixed(1)}M`)
