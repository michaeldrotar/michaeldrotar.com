import type { GameEvent } from '../../core/game'
import { CON, SKY } from '../../core/game'
import type { Gfx, RGB } from '../../gfx/gfx'
import type { Pointer, SceneCtx, SceneFactory } from '../../scenes/scene'
import { clamp, ease, mix, near, Particles, starColor, TAU } from '../../scenes/fx'
import { env, own, toDepth, type HoleState } from './engine'
import { Field, MAX_SPEED, MIN_SPEED, OUTER, predict, whirl, type Ball, type Light } from './field'
import { HOLE } from './shader'

const PALE: RGB = [0.62, 0.8, 1]
const GOLD: RGB = [1, 0.74, 0.32]
const WARM: RGB = [1, 0.62, 0.34]
/** How far a pull of one unit throws. */
const PULL = 1.75
const TRAIL = 34

interface Tail { x: number[]; y: number[]; chain: number; fade: number }
interface Figure { id: string; a: number; r: number; turn: number; k: number }
/** A swallowed constellation on its way in. */
interface Falling { id: string; stars: { a: number; r: number; w: number; wait: number; c: RGB; size: number }[]; t: number }

/** Mass shows as size, slowly: the first bites count for as much as the last. */
const radius = (k: number) => 0.86 + 0.26 * k

/** Seconds from letting go to the dark. */
const DIVE = 8

export const holeScene: SceneFactory = (ctx: SceneCtx) => {
  const sparks = new Particles(500)
  const tails = new Map<Ball, Tail>()
  const old: Tail[] = []
  const ripples: { t: number; k: number }[] = []
  let falling: Falling[] = []
  let h = radius(ctx.game.progress())
  let clock = 0
  let drift = 0
  let pulse = 0
  let flare = 0
  let eaten = ctx.game.progress()
  let orbit = 0
  let seat = Math.PI * 0.8
  let bead = 0
  let aim: null | { x: number; y: number; dx: number; dy: number; key?: number } = null
  let off = () => {}
  let figures: Figure[] = []
  const keys = new Set<string>()
  let tilt = 0.55
  let power = 0
  /** 0 to 1: how far the dark has closed over everything, once the player falls. */
  let dive = -1

  /** The host leaves the camera on screen pixels after drawing, so set it wherever positions matter. */
  const frame = () => ctx.gfx.fit(OUTER + 0.3, OUTER + 0.3)
  const pan = (x: number) => clamp(x / 6, -0.8, 0.8)
  const field = new Field({
    pick(l, b, sec) {
      const c = b.throw.chain
      ctx.reward(sec, l.x, l.y, l.group.gold ? GOLD : mix(PALE, GOLD, clamp(c / 14)))
      ctx.sound.note(4 + Math.min(c, 16), { vol: 0.26 + 0.012 * Math.min(c, 14), dur: 1.9, pan: pan(l.x) })
      sparks.burst(l.x, l.y, ctx.calm ? 3 : 7, 0.9, 0.022, l.group.gold ? GOLD : PALE, 0.9)
      ctx.game.bump('feat.lights')
      ctx.game.best('feat.throwLights', c)
    },
    whole(g, b, sec) {
      ctx.reward(sec, b.x, b.y - 0.35, GOLD)
      ctx.sound.chime(6, 4, 0.32)
      for (const l of g.lights) sparks.burst(l.x, l.y, 4, 0.5, 0.026, GOLD, 1.4)
    },
    loop(b, sec) {
      const n = b.throw.loops
      ctx.reward(sec, b.x, b.y, WARM)
      ctx.say(n === 1 ? 'once round' : `${n} times round`, 0, -h - 0.35, [1, 0.8, 0.6], 15)
      ctx.sound.note(-5 + Math.min(8, n), { vol: 0.34, dur: 3.2, type: 'triangle', pan: pan(b.x) })
      pulse = Math.max(pulse, 0.35)
    },
    fall(b, sec) {
      const k = clamp(Math.abs(b.turn) / 14 + b.throw.chain / 30, 0.12, 1)
      const a = Math.atan2(b.y, b.x)
      ctx.reward(sec, Math.cos(a) * (h + 0.35), Math.sin(a) * (h + 0.35), WARM)
      ctx.sound.note(-9 + Math.round(2 * (1 - k)), { vol: 0.3 + 0.35 * k, dur: 3 + 3 * k, pan: pan(b.x) })
      if (k > 0.4) ctx.sound.thud(0.3 * k)
      // Balls thrown together ring once.
      const r = ripples.at(-1)
      if (r && r.t < 0.7) r.k = Math.max(r.k, k)
      else ripples.push({ t: 0, k })
      pulse = Math.max(pulse, k)
    },
    away(b) {
      ctx.sound.note(12, { vol: 0.07, dur: 2.5, pan: pan(b.x) })
    },
  })
  field.h = h
  field.level = ctx.level
  field.seed()

  /** The constellations not yet given up, far behind everything. */
  const place = () => {
    const have = new Set(ctx.game.edible())
    const ids = Object.keys(CON).filter((id) => !CON[id].dream)
    figures = ids
      .map((id, i) => ({ id, a: i * 2.39996, r: 2.9 + 7.4 * Math.sqrt((i + 0.5) / ids.length), turn: i * 1.7, k: 1 }))
      .filter((f) => have.has(f.id))
  }
  place()

  const swallow = (id: string) => {
    const con = SKY[id]
    const f = figures.find((x) => x.id === id) ?? { id, a: Math.random() * TAU, r: 4.5, turn: 0, k: 1 }
    figures = figures.filter((x) => x.id !== id)
    const at = stars(f)
    falling.push({
      id,
      t: 0,
      stars: con.stars.map((s, i) => {
        const p = bent(at[i].x, at[i].y, h)
        const r = Math.hypot(p.x, p.y)
        return { a: Math.atan2(p.y, p.x), r, w: 0, wait: 1 + i * 0.14, c: starColor(s.bv), size: 0.026 + 0.011 * clamp(4.5 - s.mag, 0, 4) }
      }),
    })
    ctx.sound.note(3, { vol: 0.3, dur: 5 })
  }

  const release = () => {
    if (!aim) return
    const v = Math.hypot(aim.dx, aim.dy)
    if (v > MIN_SPEED) {
      const n = Math.max(1, Math.min(6, Math.floor(own(ctx.game, 'h.photon'))))
      field.launch(seat, aim.dx, aim.dy, n)
      ctx.sound.note(2, { vol: 0.2 + 0.05 * v, dur: 1.1, type: 'triangle', pan: pan(Math.cos(seat) * OUTER) })
      bead = 1
    }
    aim = null
  }
  /** The figure flares once, its lines stretch and let go, and its stars stream in. */
  const drawFalling = (g: Gfx, f: Falling) => {
    const lit = clamp(f.t / 0.5) * clamp(1.6 - f.t / 2.4)
    if (lit > 0)
      for (const [i, j] of SKY[f.id].edges) {
        const a = f.stars[i]
        const b = f.stars[j]
        if (a.r > 0 && b.r > 0) g.line(Math.cos(a.a) * a.r, Math.sin(a.a) * a.r, Math.cos(b.a) * b.r, Math.sin(b.a) * b.r, 0.009, [0.7, 0.8, 1.2], 0.6 * lit, 0.12, 0.3)
      }
    for (const s of f.stars) {
      if (s.r <= 0) continue
      let x = Math.cos(s.a) * s.r
      let y = Math.sin(s.a) * s.r
      g.disc(x, y, s.size, [s.c[0] * 1.5, s.c[1] * 1.5, s.c[2] * 1.5], 1, 0.22, 0.45)
      const step = 0.075 * s.w
      for (let i = 1; i < 14 && s.w > 0.05; i++) {
        const a = s.a + (i * step * 2.2) / Math.max(1, s.r)
        const r = s.r + i * step * 0.8
        const u = Math.cos(a) * r
        const v = Math.sin(a) * r
        const k = 1 - i / 14
        g.line(x, y, u, v, s.size * 0.7 * k, s.c, 0.55 * k * k)
        x = u
        y = v
      }
    }
  }
  /** How far out the depth of the orbit is drawn. */
  const orbitRadius = (l: HoleState) => 3.7 + (1.5 * h - 3.7) * toDepth(env(ctx.game), l.r)
  /** Set the throw from how far the hand has pulled back. */
  const pull = (dx: number, dy: number) => {
    const d = Math.hypot(dx, dy)
    const v = Math.min(MAX_SPEED, d * PULL)
    aim!.dx = d ? (-dx / d) * v : 0
    aim!.dy = d ? (-dy / d) * v : 0
  }

  return {
    hint: 'Drag back and release to throw light around the dark.',
    enter() {
      off = ctx.game.on((e: GameEvent) => {
        if (e.type === 'swallow') swallow(e.id)
        if (e.type === 'reborn') place()
      })
    },
    leave() {
      off()
    },

    end() {
      dive = 0
      aim = null
      pulse = 1.4
      return DIVE
    },

    pointer(e: Pointer) {
      if (dive >= 0) return
      frame()
      const p = { type: e.type, ...ctx.gfx.toWorld(e.sx, e.sy) }
      if (p.type === 'down') {
        if (aim) return
        // Outside the middle, the throw starts on the side that was touched.
        if (Math.hypot(p.x, p.y) > 2) seat = Math.atan2(p.y, p.x)
        aim = { x: p.x, y: p.y, dx: 0, dy: 0 }
      } else if (aim && aim.key === undefined) {
        if (p.type === 'move') pull(p.x - aim.x, p.y - aim.y)
        else if (p.type === 'up') release()
        else aim = null
      }
    },
    key(code, down) {
      if (code === 'Escape' && aim) {
        aim = null
        return true
      }
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(code)) return false
      if (down) keys.add(code)
      else keys.delete(code)
      if (code === 'Space') {
        if (down && !aim) {
          aim = { x: 0, y: 0, dx: 0, dy: 0, key: 0 }
          power = 0.8
        } else if (!down && aim?.key !== undefined) release()
      }
      return true
    },

    update(dt) {
      frame()
      const slow = ctx.calm ? 0.5 : 1
      clock += dt * slow
      drift += dt * slow
      const p = ctx.game.progress()
      eaten = near(eaten, p, 0.5, dt)
      if (dive >= 0) dive = Math.min(1, dive + dt / DIVE)
      h = radius(eaten)
      field.h = h
      field.level = ctx.level
      field.update(dt)

      if (keys.has('ArrowLeft')) seat -= dt * 0.9
      if (keys.has('ArrowRight')) seat += dt * 0.9
      if (keys.has('ArrowUp')) tilt = Math.min(1.5, tilt + dt * 0.5)
      if (keys.has('ArrowDown')) tilt = Math.max(-1.5, tilt - dt * 0.5)
      if (aim?.key !== undefined) {
        // Held key: the pull swells and sinks.
        power += dt * 0.9
        const v = 1.2 + (MAX_SPEED - 1.2) * (0.5 - 0.5 * Math.cos(power))
        aim.dx = Math.cos(seat + Math.PI + tilt) * v
        aim.dy = Math.sin(seat + Math.PI + tilt) * v
      }
      bead = near(bead, 0, 2.5, dt)

      for (const b of field.balls) {
        let t = tails.get(b)
        if (!t) tails.set(b, (t = { x: [], y: [], chain: 0, fade: 1 }))
        t.chain = b.throw.chain
        // Evenly spaced points: overlapping pieces would show as beads.
        const n = t.x.length
        if (n && Math.hypot(b.x - t.x[n - 1], b.y - t.y[n - 1]) < 0.13) continue
        t.x.push(b.x)
        t.y.push(b.y)
        if (t.x.length > TRAIL) { t.x.shift(); t.y.shift() }
      }
      for (const [b, t] of tails) if (b.dead) { tails.delete(b); old.push(t) }
      for (const t of old) {
        t.fade -= dt * 1.6
      }
      while (old.length && old[0].fade <= 0) old.shift()

      pulse = near(pulse, 0, 1.1, dt)
      for (const r of ripples) r.t += dt
      while (ripples.length && ripples[0].t > 3.5) ripples.shift()
      sparks.update(dt)

      const l = ctx.game.s.local[10] as HoleState | undefined
      flare = near(flare, l && l.flare.left > 0 ? 0.35 + 0.65 * l.flare.k : 0, 0.9, dt)

      if (l) orbit += (0.27 * dt * slow) / (orbitRadius(l) / 3) ** 1.5

      for (const f of falling) {
        f.t += dt
        for (const s of f.stars) {
          if (f.t < s.wait || s.r <= 0) continue
          // Slower than free fall, so it can be watched.
          s.w = near(s.w, 1, 0.8, dt)
          s.a -= (dt * s.w * 2.6) / Math.max(0.5, s.r) ** 1.2
          s.r -= dt * s.w * (0.75 + 1.7 / Math.max(1, s.r))
          if (s.r < h) {
            s.r = 0
            pulse = Math.max(pulse, 0.8)
            if ((ripples.at(-1)?.t ?? 9) > 0.7) ripples.push({ t: 0, k: 0.5 })
            ctx.sound.note(-4 - (f.stars.indexOf(s) % 5), { vol: 0.24, dur: 4 })
          }
        }
      }
      falling = falling.filter((f) => f.stars.some((s) => s.r > 0))
    },

    draw(g) {
      frame()
      g.bloom = 0.17
      g.vignette = 0.6
      const l = ctx.game.s.local[10] as HoleState | undefined
      const left = 1 - eaten
      // It burns brighter as it is fed, then starves: at the last only the ring is left.
      const fed = 0.55 + 0.6 * ease(clamp(eaten / 0.7))
      const starve = 1 - 0.93 * ease(clamp((eaten - 0.8) / 0.2))
      const light = (fed + 0.25 * (l?.fill ?? 0) + 0.9 * flare) * Math.max(starve, 0.5 * flare)
      const fall = Math.max(0, dive)
      // Slow to begin with, then all at once.
      const wide = h * Math.exp(3.4 * fall ** 2.4)
      g.shade(HOLE, [
        [wide, light + 1.1 * Math.sin(Math.PI * Math.min(1, fall * 1.5)), -0.32, 1.4],
        [left ** 1.2, 0.85 + 0.75 * eaten, clock % 9200, drift * 0.004],
        [9.6 + 1.6 * eaten, ctx.calm ? flare * 0.4 : flare, 0.42 * left ** 0.7, 0.04 * clamp((l?.level.jet ?? 0) / 60) * starve + 0.42 * flare],
        [clamp(0.3 + eaten * 0.7), pulse],
      ])
      if (dive >= 0) {
        g.fade = Math.min(g.fade, clamp((1 - dive) * 9))
        return
      }
      farFigures(g, left)
      yourOrbit(g, l)

      for (const r of ripples) {
        const k = 1 - r.t / 3.5
        const x = h + 3.6 * (1 - k * k)
        g.ring(0, 0, x, 0.008, WARM, (0.12 + 0.3 * r.k) * k * k, 0.6, 0.35)
      }
      for (const f of falling) drawFalling(g, f)

      drawLights(g, field.groups.flatMap((x) => x.lights))
      launcher(g)
      for (const t of old) tail(g, t)
      for (const [b, t] of tails) {
        tail(g, t, b)
        const c = mix([1.3, 1.6, 2], [2, 1.5, 0.8], clamp(b.throw.chain / 14))
        g.disc(b.x, b.y, 0.075, c, 1, 0.55, 0.5)
      }
      sparks.draw(g)
    },
  }

  function tail(g: Gfx, t: Tail, b?: Ball) {
    const c = mix(PALE, GOLD, clamp(t.chain / 14))
    const n = t.x.length
    for (let i = 1; i <= n; i++) {
      const k = i / (n + 1)
      const x = i < n ? t.x[i] : b?.x
      const y = i < n ? t.y[i] : b?.y
      if (x === undefined || y === undefined) break
      const w = 0.036 * k
      const px = t.x[i - 1]
      const py = t.y[i - 1]
      // Start a little late, so that the round ends do not add up.
      const d = w * 1.5 / Math.max(0.01, Math.hypot(x - px, y - py))
      if (d < 1) g.line(px + (x - px) * d, py + (y - py) * d, x, y, w, c, 0.7 * k * k * t.fade)
    }
  }

  function drawLights(g: Gfx, all: Light[]) {
    for (const l of all) {
      const q = l.group
      const inn = ease(clamp(q.t / 1.6)) * ease(clamp((q.life - q.t) / 4))
      if (l.taken) {
        const k = 1 - l.taken / 0.5
        if (k > 0) g.ring(l.x, l.y, 0.08 + 0.35 * (1 - k), 0.012, q.gold ? GOLD : PALE, k * 0.8)
        continue
      }
      const c = q.gold ? GOLD : q.shape === 'mote' ? ([0.8, 0.86, 1] as RGB) : PALE
      const tw = ctx.calm ? 1 : 0.86 + 0.14 * Math.sin(g.t * 1.7 + l.lx * 9 + l.ly * 5)
      // A dark rim keeps them readable over the disc.
      g.disc(l.x, l.y, 0.075, [0, 0, 0], 0.35 * inn, 0, 0, 1)
      g.disc(l.x, l.y, (q.shape === 'mote' ? 0.045 : 0.055) * (1 + 0.5 * l.near), [c[0] * 1.5, c[1] * 1.5, c[2] * 1.5], inn * tw, 0.28 + 0.2 * l.near, 0.45)
    }
    // Faint threads between the lights of a figure, so that the path to follow is plain.
    for (const q of field.groups) {
      if (q.shape === 'mote' || q.left < 2) continue
      const inn = ease(clamp(q.t / 2.4)) * ease(clamp((q.life - q.t) / 4)) * 0.16
      const closed = q.shape === 'ring' || q.shape === 'hexagon'
      for (let i = closed ? 0 : 1; i < q.lights.length; i++) {
        const a = q.lights[(i || q.lights.length) - 1]
        const b = q.lights[i]
        if (!a.taken && !b.taken && Math.hypot(a.x - b.x, a.y - b.y) < 1.3) g.line(a.x, a.y, b.x, b.y, 0.008, q.gold ? GOLD : PALE, inn)
      }
    }
  }

  /** The outer orbit, the light waiting on it, and where a throw would go. */
  function launcher(g: Gfx) {
    const x = Math.cos(seat) * OUTER
    const y = Math.sin(seat) * OUTER
    for (let i = 0; i < 96; i++) {
      const a = (i / 96) * TAU
      const close = Math.cos(a - seat) * 0.5 + 0.5
      g.disc(Math.cos(a) * OUTER, Math.sin(a) * OUTER, 0.009, WARM, 0.12 + 0.3 * close ** 6)
    }
    g.disc(x, y, 0.07 + 0.05 * bead, [1.3, 1.5, 1.8], 1, 0.4 + 0.4 * bead, 0.45)
    g.ring(x, y, 0.17, 0.008, PALE, 0.45)
    if (!aim) return
    const v = Math.hypot(aim.dx, aim.dy)
    if (v < 0.08) return
    const on = v > MIN_SPEED ? 1 : 0.35
    const bx = x - aim.dx / PULL
    const by = y - aim.dy / PULL
    g.line(x, y, bx, by, 0.011, PALE, 0.5 * on)
    g.disc(bx, by, 0.05, PALE, 0.8 * on, 0.2, 0.4)
    if (v <= MIN_SPEED) return
    const length = 5 + Math.min(12, ctx.level)
    const w = predict(seat, aim.dx, aim.dy, h, length)
    w.pts.forEach((p, i) => {
      const k = 1 - i / (length / 0.16)
      g.disc(p.x, p.y, 0.012 + 0.016 * k, PALE, 0.12 + 0.6 * k)
    })
    // Closest approach: gold where light will whirl, dim where it is simply lost.
    const m = w.near
    if (m.r > OUTER - 0.1) return
    if (w.falls) {
      const a = Math.atan2(m.y, m.x)
      g.arc(0, 0, h + 0.07, 0.014, a - 0.22, 0.44, WARM, 0.75)
    } else {
      const good = clamp(1 - (m.r - whirl(h)) / (0.9 * h))
      g.ring(m.x, m.y, 0.13, 0.01 + 0.006 * good, mix(PALE, [1.5, 1.05, 0.4], good), 0.5 + 0.5 * good, 0.25 * good)
    }
  }

  function stars(f: Figure) {
    const con = SKY[f.id]
    const a = f.a + drift * 0.004
    const cx = Math.cos(a) * f.r
    const cy = Math.sin(a) * f.r
    const c = Math.cos(f.turn)
    const s = Math.sin(f.turn)
    const k = 0.85 / Math.max(6, con.r)
    return con.stars.map((q) => {
      const x = (q.x - con.x) * k
      const y = (q.y - con.y) * k
      return { x: cx + x * c - y * s, y: cy + x * s + y * c }
    })
  }

  function farFigures(g: Gfx, left: number) {
    for (const f of figures) {
      const at = stars(f).map((p) => bent(p.x, p.y, h))
      const con = SKY[f.id]
      for (const [a, b] of con.edges) g.line(at[a].x, at[a].y, at[b].x, at[b].y, 0.005, [0.4, 0.5, 0.85], 0.17)
      con.stars.forEach((s, i) => {
        const size = 0.014 + 0.011 * clamp(4.5 - s.mag, 0, 4)
        g.disc(at[i].x, at[i].y, size, starColor(s.bv), 0.42 + 0.2 * left, size * 3, 0.3)
      })
    }
  }

  /** Where the idle half is: a small satellite in the plane of the disc. */
  function yourOrbit(g: Gfx, l?: HoleState) {
    if (!l || !ctx.game.auto || ctx.game.s.phase !== 10) return
    const r = orbitRadius(l)
    const c = mix([0.5, 0.9, 1], [1, 0.3, 0.2], clamp(l.strain * 1.6))
    const flat = Math.cos(1.4)
    const cr = Math.cos(0.32)
    const sr = Math.sin(0.32)
    let lx = NaN
    let ly = 0
    for (let i = 0; i < 26; i++) {
      const a = -orbit * TAU + i * 0.05
      const x = Math.cos(a) * r
      const y = Math.sin(a) * r * flat
      // Behind the dark for part of the way.
      const px = x * cr + y * sr
      const py = -x * sr + y * cr
      if (y < 0 && Math.hypot(px, py) < h * 1.02) {
        lx = NaN
        continue
      }
      const k = 1 - i / 26
      if (i && !isNaN(lx)) g.line(lx, ly, px, py, 0.018 * k, c, 0.5 * k * k)
      else if (!i) g.disc(px, py, 0.035, c, 1, 0.25, 0.4)
      lx = px
      ly = py
    }
  }
}

/** Where a far point appears once its light has bent round the hole. */
function bent(x: number, y: number, h: number) {
  const q = Math.max(1e-3, Math.hypot(x, y))
  const e = 1.9 * h
  const r = (q + Math.sqrt(q * q + 4 * e * e * 0.55)) / 2
  return { x: (x / q) * r, y: (y / q) * r }
}
