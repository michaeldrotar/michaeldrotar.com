import type { Gfx, RGB } from '../../gfx/gfx'
import type { SceneFactory } from '../../scenes/scene'
import { Particles, TAU, clamp, ease, mix, near, scale } from '../../scenes/fx'
import { size, type SphereState } from './engine'
import { SUN, aim, at, cells, makeBoard, trace, turns, type Beam, type Board, type Color, type Piece, type Trace } from './light'
import { SUN_AND_SHELL } from './sky'

/** Beam colours by which of red, green and blue they hold. */
const TINT: RGB[] = [
  [0, 0, 0], [1, 0.16, 0.24], [0.16, 1, 0.36], [0.72, 1, 0.06], [0.2, 0.42, 1], [1, 0.24, 0.95], [0.12, 0.9, 1], [1, 0.66, 0.24],
]
const HOT = TINT.map((c) => mix(scale(c, 2.2), [2.6, 2.5, 2.3], 0.45))
const SILVER: RGB = [0.5, 0.68, 1.05]
/** Cells the light front crosses each second. */
const SPEED = 24
const DEG30 = Math.PI / 6

/** The first few boards with something new explain it. */
const NOTES: Record<string, string> = {
  splitter: 'Glass lets half the light through',
  filter: 'Match the glass to the flower’s colour',
  fixed: 'Only mirrors with rings can turn',
  prism: 'A prism combines colours in one beam',
}

interface Ray extends Beam { born: number; key: number }
interface Flying { x: number; y: number; tx: number; ty: number; r: number; tr: number; rot: number; t: number; wait: number; c: RGB }

export const sphereScene: SceneFactory = (ctx) => {
  const sparks = new Particles(400)
  let now = 0
  let board: Board
  let light: Trace
  let rays: Ray[] = []
  let dying: { r: Ray; t: number }[] = []
  let flying: Flying[] = []
  let hung: { x: number; y: number; r: number; rot: number; t: number }[] = []
  /** Shown angle of each mirror, in steps, and where it is going. */
  let shown: number[] = []
  let goal: number[] = []
  let bloom: number[] = []
  let bloomAt: number[] = []
  let paid = new Set<number>()
  let born = 0
  let solvedAt = -1
  let lastGoal = 0
  let span = 1
  let folded = false
  let streak = 0
  /** Boards lit since one was last skipped. */
  let unbroken = 0
  let reach = 3.3
  let flash = 0
  let note = ''
  let hover = -1
  let cursor = -1
  let keys = false
  let idle = 0
  let flat = 0
  let skip = { x: -99, y: -99 }
  /** The camera of the last frame, and payments held until the next, so that both are placed right. */
  const view = { x: 0, y: 0, s: 1, mx: 0, my: 0 }
  let due: { sec: number; x: number; y: number }[] = []

  const next = (ease = 1) => {
    board = makeBoard((ctx.level * 0.85 + Math.min(streak, 10) * 0.12) * ease * (0.72 + Math.random() * 0.33))
    shown = board.pieces.map((p) => (p && 'o' in p ? p.o : 0))
    goal = shown.slice()
    bloom = board.pieces.map(() => 0)
    bloomAt = board.pieces.map(() => Infinity)
    paid = new Set()
    rays = []
    dying = []
    born = now
    solvedAt = -1
    folded = false
    hover = cursor = -1
    note = ''
    for (const p of board.pieces) {
      const k = p && ('fixed' in p && p.fixed ? 'fixed' : p.kind)
      if (k && NOTES[k] && (ctx.game.s.count[`sphere.${k}`] ?? 0) < 3 && !note) {
        note = NOTES[k]
        ctx.game.bump(`sphere.${k}`)
      }
    }
    relight(0.45)
  }

  /** Trace again; what is new grows outwards from where it changed. */
  const relight = (wait: number) => {
    light = trace(board)
    const old = new Map(rays.map((r) => [r.key, r]))
    const fresh = light.beams.filter((b) => !old.has(keyOf(b)))
    const first = Math.min(...fresh.map((b) => b.start))
    rays = light.beams.map((b) => {
      const key = keyOf(b)
      const was = old.get(key)
      old.delete(key)
      return { ...b, key, born: was ? was.born : now + wait + (b.start - first) / SPEED }
    })
    for (const r of old.values()) if (r.born < now) dying.push({ r, t: 0 })
    board.pieces.forEach((p, i) => {
      if (p?.kind !== 'goal') return
      if (!light.lit.has(i)) bloomAt[i] = Infinity
      else if (bloomAt[i] === Infinity) {
        const r = rays.find((b) => b.to === i && b.col === p.col)!
        bloomAt[i] = Math.max(now, r.born + r.length / SPEED)
      }
    })
  }

  const turn = (i: number, by: number) => {
    const p = board.pieces[i]
    if (!turns(p) || solvedAt >= 0 || now - born < 0.25) return
    p.o = (p.o + by + 6) % 6
    goal[i] += by
    ctx.sound.note(3 + p.o + (i % 3), { vol: 0.2, dur: 0.4, type: 'triangle', pan: at(i).x / 5 })
    relight(ctx.calm ? 0 : 0.09)
  }

  const goals = () => board.pieces.reduce((n, p) => n + (p?.kind === 'goal' ? 1 : 0), 0)

  const finish = () => {
    solvedAt = now
    streak++
    unbroken++
    ctx.game.bump('feat.boards')
    ctx.game.best('feat.boardRow', unbroken)
    // The light runs the whole path once more and plays what it passes.
    span = Math.max(...rays.map((r) => r.start + r.length))
    const stops = [...new Set(rays.filter((r) => r.to >= 0).map((r) => r.start + r.length))].sort((a, b) => a - b)
    const home = [0, 2, 4, 5, 7, 9, 10, 12, 14, 15, 17, 19]
    stops.slice(0, 12).forEach((s, k) => ctx.sound.note(home[k], { vol: 0.32, dur: 2.6, delay: (s / span) * 0.7, pan: Math.sin(k * 2) * 0.4 }))
    ctx.sound.note(-5, { vol: 0.35, dur: 3.5 })
    const g = at(lastGoal)
    due.push({ sec: board.pay * 0.85, x: g.x, y: g.y - 0.45 })
  }

  /** The board comes apart and its cells take their places in the shell. */
  const fold = () => {
    folded = true
    flash = 1
    const R = board.reach + 1.05
    for (let i = 6; i < cells(board.reach); i++) {
      const p = at(i)
      const a = Math.atan2(p.y, p.x) + (hash(i * 3.7 + now) - 0.5) * 0.5
      const d = R * (0.7 + 0.22 * Math.sqrt(hash(i * 1.3 + now)))
      flying.push({ x: p.x, y: p.y, tx: Math.cos(a) * d, ty: Math.sin(a) * d, r: 0.545, tr: 0.24 + 0.08 * hash(i), rot: 0, t: 0, wait: hash(i * 7.1) * 0.22, c: board.pieces[i] ? [0.7, 0.36, 0.1] : [0.3, 0.16, 0.06] })
    }
  }

  const state = () => ctx.game.s.local[7] as SphereState | undefined

  const scene = {
    hint: 'Tap mirrors to turn them. Light every flower.',
    /** For tests that play. */
    get peek() { return { board, light, ready: solvedAt < 0 && now - born > 0.3 } },
    where: (i: number) => ({ x: (at(i).x - view.x) * view.s + view.mx, y: (at(i).y - view.y) * view.s + view.my }),

    update(dt: number) {
      now += dt
      idle += dt
      if (!board!) next()
      sparks.update(dt)
      flat = near(flat, idle > 25 ? 1 : 0, 1, dt)
      reach = near(reach, board.reach + 0.1, 2.5, dt)
      flash = near(flash, 0, 1.6, dt)
      for (let i = 0; i < shown.length; i++) shown[i] = near(shown[i], goal[i], ctx.calm ? 40 : 20, dt)
      for (const d of dying) d.t += dt
      dying = dying.filter((d) => d.t < 0.2)
      for (const f of flying) {
        f.t += dt
        if (f.t - f.wait > 0.75) {
          hung.push({ x: f.tx, y: f.ty, r: f.tr, rot: f.rot, t: 0 })
          if (!ctx.calm && hash(f.x + f.y) < 0.5) sparks.burst(f.tx, f.ty, 2, 0.5, 0.012, [1.6, 1, 0.4], 0.7)
        }
      }
      flying = flying.filter((f) => f.t - f.wait <= 0.75)
      for (const h of hung) h.t += dt
      hung = hung.filter((h) => h.t < 5)

      board.pieces.forEach((p, i) => {
        if (p?.kind !== 'goal') return
        const on = now >= bloomAt[i]
        bloom[i] = near(bloom[i], on ? 1 : 0, on ? 7 : 5, dt)
        if (on && !paid.has(i)) {
          paid.add(i)
          lastGoal = i
          const s = at(i)
          ctx.sound.note(9 + paid.size * 2, { vol: 0.4, dur: 2, pan: s.x / 5 })
          sparks.burst(s.x, s.y, ctx.calm ? 6 : 18, 1.5, 0.016, scale(TINT[p.col], 1.8), 0.9)
          const share = (board.pay * 0.15) / goals()
          // The last one is paid together with the board.
          if (paid.size < goals()) due.push({ sec: share, x: s.x, y: s.y - 0.4 })
          else board.pay += share / 0.85
        } else if (on && solvedAt < 0) lastGoal = i
      })
      if (solvedAt < 0 && light.solved && board.pieces.every((p, i) => p?.kind !== 'goal' || now > bloomAt[i] + 0.12)) finish()
      if (solvedAt >= 0) {
        if (!folded && now - solvedAt > 0.85) fold()
        if (now - solvedAt > 1.2) next()
      }
    },

    pointer(p: { type: string; sx: number; sy: number; touch: boolean; alt: boolean }) {
      if (p.type === 'cancel') return
      const i = pick((p.sx - view.mx) / view.s + view.x, (p.sy - view.my) / view.s + view.y)
      hover = p.touch ? -1 : i
      if (p.type !== 'down') return
      idle = 0
      keys = false
      if (Math.hypot(p.sx - skip.x, p.sy - skip.y) < 30) {
        if (solvedAt < 0 && now - born > 0.4) {
          unbroken = 0
          streak = Math.max(0, streak - 3)
          ctx.sound.note(1, { vol: 0.2, dur: 0.8 })
          next(0.8)
        }
        return
      }
      if (i >= 0) turn(i, p.alt ? -1 : 1)
    },

    key(code: string, down: boolean) {
      const way = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[code]
      const go = code === 'Space' || code === 'Enter'
      if (!way && !go) return false
      if (!down) return true
      idle = 0
      keys = true
      if (go && cursor >= 0) turn(cursor, 1)
      else if (way || cursor < 0) {
        const from = cursor >= 0 ? at(cursor) : { x: 0, y: 0 }
        const [dx, dy] = way ?? [0, 0]
        let best = Infinity
        let to = cursor
        board.pieces.forEach((p, i) => {
          if (!turns(p) || i === cursor) return
          const s = at(i)
          const along = (s.x - from.x) * dx + (s.y - from.y) * dy
          const side = Math.abs((s.x - from.x) * dy - (s.y - from.y) * dx)
          const cost = way ? (along > 0.2 ? along + side * 2 : Infinity) : Math.hypot(s.x, s.y)
          if (cost < best) { best = cost; to = i }
        })
        cursor = to
      }
      return true
    },

    draw(g: Gfx) {
      const age = ctx.game.s.phase === 7 ? ctx.game.progress() : 1
      const l = state()
      const full = l ? l.cells.filter(Boolean).length / Math.max(1, size(ctx.game)) : 0
      const R = reach + 0.95
      g.fit(reach * 0.866 + 0.6, R + 0.08)
      Object.assign(view, g.cam, { mx: g.mid.x, my: g.mid.y })
      for (const d of due) ctx.reward(d.sec, d.x, d.y, [1, 0.88, 0.6])
      due = []
      g.shade(SUN_AND_SHELL, [
        [1.07 + 0.1 * age, R, 0.05 + 0.88 * age ** 0.85 + 0.05 * full, now * (ctx.calm ? 0.004 : 0.012)],
        [1 + flash * 0.7 + flat * 0.25, age, flash, now * (ctx.calm ? 0.4 : 1) % 3000],
      ])
      for (const h of hung) {
        const k = 1 - h.t / 5
        g.poly(h.x, h.y, h.r, 6, h.rot, [0.75, 0.36, 0.09], k * k * 0.42, 0, 0.1, 0.25)
        g.poly(h.x, h.y, h.r, 6, h.rot, [1.3, 0.8, 0.32], k * k * 0.5, 0.008)
      }

      const intro = now - born
      const outro = solvedAt >= 0 ? now - solvedAt : -1
      if (!folded) {
        for (let i = 6; i < cells(board.reach); i++) {
          const s = at(i)
          const k = ease(clamp((intro - Math.hypot(s.x, s.y) * 0.05) / 0.35))
          const r = 0.55 * (0.8 + 0.2 * k)
          g.poly(s.x, s.y, r, 6, 0, [0.006, 0.008, 0.02], 0.4 * k, 0, 0, 0, 1)
          g.poly(s.x, s.y, r, 6, 0, [0.42, 0.5, 0.85], (0.13 - 0.07 * flat) * k, 0.007)
        }
        drawRays(g)
        const k = ease(clamp((intro - 0.15) / 0.35))
        board.pieces.forEach((p, i) => p && drawPiece(g, p, i, k))
        if (outro >= 0) drawPulse(g, outro / 0.7)
      }
      for (const f of flying) {
        const k = ease(clamp((f.t - f.wait) / 0.75))
        const lift = Math.sin(k * Math.PI) * 0.5
        const x = f.x + (f.tx - f.x) * k
        const y = f.y + (f.ty - f.y) * k - lift * 0.3
        g.poly(x, y, f.r + (f.tr - f.r) * k, 6, k * 2, scale(f.c, 0.35 + 0.65 * k), 0.75, 0, 0.1, 0.2 * k, 0.8 - k * 0.5)
        g.poly(x, y, f.r + (f.tr - f.r) * k, 6, k * 2, [1.2, 0.72, 0.28], 0.2 + 0.6 * k, 0.01, 0.08, 0.35)
      }
      sparks.draw(g)
      drawExtras(g, intro, outro)
    },
  }

  const keyOf = (b: Beam) => (b.from + 1) * 48 + b.dir * 8 + b.col

  /** The turnable mirror nearest to a point, with some slack for fingers. */
  function pick(x: number, y: number) {
    let best = 0.68
    let to = -1
    board?.pieces.forEach((p, i) => {
      if (!turns(p)) return
      const d = Math.hypot(at(i).x - x, at(i).y - y)
      if (d < best) { best = d; to = i }
    })
    return to
  }

  function strip(g: Gfx, x: number, y: number, dx: number, dy: number, a: number, b: number, col: Color, k: number) {
    if (b - a < 0.01) return
    const c = TINT[col]
    const [x0, y0, x1, y1] = [x + dx * a, y + dy * a, x + dx * b, y + dy * b]
    g.line(x0, y0, x1, y1, 0.05, c, 0.075 * k, 0.34, 0.9)
    g.line(x0, y0, x1, y1, 0.017, c, 0.85 * k, 0.1, 0.55)
    g.line(x0, y0, x1, y1, 0.0065, HOT[col], k)
  }

  function drawRay(g: Gfx, r: Ray, k: number) {
    const o = r.from < 0 ? { x: 0, y: 0 } : at(r.from)
    const d = aim(r.dir)
    const a = r.from < 0 ? 1.08 : 0
    let end = r.length
    if (r.to === -2) end -= 0.16
    const reached = Math.min(end, (now - r.born) * SPEED)
    if (reached <= a) return
    strip(g, o.x, o.y, d.x, d.y, a, r.to === -1 ? Math.min(reached, end - 0.4) : reached, r.col, k)
    if (r.to === -1 && reached >= end - 0.4) {
      // Light that misses everything thins out on its way to the shell.
      const p = { x: o.x + d.x * end, y: o.y + d.y * end }
      const out = -(p.x * d.x + p.y * d.y) + Math.sqrt(Math.max(0, (p.x * d.x + p.y * d.y) ** 2 - p.x * p.x - p.y * p.y + (board.reach + 1) ** 2))
      const far = Math.max(0.2, out + 0.4)
      for (let j = 0; j < 6; j++) strip(g, o.x, o.y, d.x, d.y, end - 0.4 + (far * j) / 6, end - 0.4 + (far * (j + 1)) / 6, r.col, k * (1 - (j + 0.5) / 6) * 0.8)
      g.disc(o.x + d.x * (end - 0.4 + far), o.y + d.y * (end - 0.4 + far), 0.05, TINT[r.col], 0.16 * k, 0.5)
    }
    const n = Math.floor((reached - a) * 4.5)
    const drift = now * (ctx.calm ? 0.02 : 0.05)
    for (let j = 0; j < n; j++) {
      const h = hash(r.key * 1.37 + j * 5.1)
      const s = a + ((h * 7 + drift * (0.4 + h)) % 1) * (reached - a)
      const w = (hash(r.key + j * 9.3) - 0.5) * 0.2 + Math.sin(now * 0.6 + h * 50) * 0.03
      const tw = 0.35 + 0.65 * Math.sin(now * (0.8 + h * 1.4) + h * 90) ** 2
      g.disc(o.x + d.x * s - d.y * w, o.y + d.y * s + d.x * w, 0.006 + 0.006 * h, HOT[r.col], tw * 0.75 * k * (1 - Math.abs(w) * 4), 0.035, 0.5)
    }
  }

  function drawRays(g: Gfx) {
    for (const d of dying) drawRay(g, { ...d.r, born: -99 }, (1 - d.t / 0.2) ** 2)
    for (const r of rays) {
      drawRay(g, r, 1)
      if (r.from < 0 && now > r.born) {
        const d = aim(r.dir)
        g.disc(d.x * 1.14, d.y * 1.14, 0.05, [2, 1.4, 0.6], 0.8, 0.42, 0.7)
      }
      // While a mirror is still turning, its light swings with it.
      if (r.to >= 0 && now > r.born && Math.abs(shown[r.to] - goal[r.to]) > 0.06 && board.pieces[r.to]?.kind !== 'goal') {
        const s = at(r.to)
        const a = 2 * shown[r.to] * DEG30 - (r.dir * Math.PI) / 3
        const k = Math.min(1, Math.abs(shown[r.to] - goal[r.to]) * 1.6)
        for (let j = 0; j < 4; j++) strip(g, s.x, s.y, Math.sin(a), -Math.cos(a), j * 0.55, (j + 1) * 0.55, r.col, k * (1 - j / 4))
      }
    }
    // A spark wherever light lands.
    for (const r of rays) {
      if (r.to < 0 || now < r.born + r.length / SPEED || board.pieces[r.to]?.kind === 'goal') continue
      const s = at(r.to)
      const d = aim(r.dir)
      if (board.pieces[r.to]?.kind === 'block') g.disc(s.x - d.x * 0.45, s.y - d.y * 0.45, 0.02, HOT[r.col], 0.7, 0.2)
    }
  }

  /** Draws a bar through a point at an angle measured from upright. */
  const bar = (g: Gfx, x: number, y: number, a: number, half: number, r: number, c: RGB, k: number, glow = 0, gs = 0.6, occ = 0, off = 0) => {
    const dx = Math.sin(a)
    const dy = -Math.cos(a)
    g.line(x - dx * half - dy * off, y - dy * half + dx * off, x + dx * half - dy * off, y + dy * half + dx * off, r, c, k, glow, gs, occ)
  }

  function drawPiece(g: Gfx, p: Piece, i: number, k: number) {
    const { x, y } = at(i)
    if (k <= 0) return
    if (p.kind === 'mirror' || p.kind === 'splitter') {
      const a = shown[i] * DEG30
      const hit = rays.filter((r) => r.to === i && now > r.born + r.length / SPEED)
      const lit = hit.length ? 1 : 0
      const near_ = i === hover || (keys && i === cursor)
      if (!p.fixed) {
        // A dial says that it turns.
        g.disc(x, y, 0.42, [0.03, 0.045, 0.1], 0.75 * k, 0, 0, 1)
        g.ring(x, y, 0.42, 0.009, near_ ? [0.9, 1.1, 1.6] : [0.4, 0.55, 1], (near_ ? 0.95 : 0.5) * k, near_ ? 0.12 : 0)
      } else {
        for (const e of [-1, 1]) {
          const ex = x + Math.sin(a) * 0.37 * e
          const ey = y - Math.cos(a) * 0.37 * e
          bar(g, ex, ey, a + Math.PI / 2, 0.1, 0.03, [0.34, 0.24, 0.14], k, 0, 0, 1)
        }
      }
      if (p.kind === 'mirror') {
        const body: RGB = p.fixed ? [0.4, 0.3, 0.2] : SILVER
        bar(g, x, y, a, 0.325, 0.078, [0.004, 0.006, 0.014], k, 0, 0, 1)
        bar(g, x, y, a, 0.325, 0.052, scale(body, 0.62 + 0.35 * lit), k, 0.09, 0.25 + 0.25 * lit, 1)
        bar(g, x, y, a, 0.31, 0.014, scale(body, 2.1), 0.9 * k)
      } else {
        bar(g, x, y, a, 0.33, 0.08, [0.12, 0.5, 0.55], 0.34 * k, 0.05, 0.4, 0.4)
        for (const e of [-1, 1]) bar(g, x, y, a, 0.33, 0.013, [0.4, 1.35, 1.35], 0.95 * k, 0.05, 0.4, 0, 0.066 * e)
      }
      for (const r of hit) {
        g.disc(x, y, 0.03, HOT[r.col], 0.9 * k, 0.24, 0.55)
        // Which face the light strikes.
        const d = aim(r.dir)
        g.line(x - d.x * 0.13, y - d.y * 0.13, x, y, 0.012, HOT[r.col], 0.8 * k, 0.05)
      }
      return
    }
    if (p.kind === 'goal') {
      const c = TINT[p.col]
      const b = bloom[i]
      const beat = 0.5 + 0.5 * Math.sin(now * 1.6 + i)
      const open = 0.25 + 0.13 * b
      g.disc(x, y, 0.36, [0.012, 0.012, 0.022], 0.9 * k, 0, 0, 1)
      for (let j = 0; j < 6; j++) {
        const a = (j * TAU) / 6 + TAU / 12 + b * TAU / 12
        const px = x + Math.cos(a) * open
        const py = y + Math.sin(a) * open
        const cx = Math.cos(a)
        const cy = Math.sin(a)
        g.line(px - cx * 0.05, py - cy * 0.05, px + cx * (0.02 + 0.05 * b), py + cy * (0.02 + 0.05 * b), 0.05, scale(c, 0.35 + 0.75 * b), k * (0.75 + 0.25 * b), 0.12, 0.2 + 0.5 * b, 1)
      }
      g.ring(x, y, 0.12, 0.014, c, k * (0.65 + 0.3 * beat * (1 - b)), 0.08, 0.5)
      g.disc(x, y, 0.09 * b, HOT[p.col], b * k, 0.45, 0.5 * b)
      if (p.col !== SUN) pips(g, x, y, p.col, 0.44, k)
      return
    }
    if (p.kind === 'filter') {
      const c = TINT[p.col]
      g.poly(x, y, 0.36, 6, 0, scale(c, 0.3), 0.55 * k, 0, 0, 0, 0.35)
      g.poly(x, y, 0.36, 6, 0, c, 0.95 * k, 0.018, 0.12, 0.45)
      pips(g, x, y, p.col, 0.44, k)
      return
    }
    if (p.kind === 'prism') {
      const a = (p.dir * Math.PI) / 3 - Math.PI / 2
      const d = aim(p.dir)
      const on = rays.some((r) => r.from === i)
      g.poly(x, y, 0.42, 3, a, [0.1, 0.13, 0.22], 0.8 * k, 0, 0, 0, 0.6)
      g.poly(x, y, 0.42, 3, a, [0.75, 0.9, 1.4], 0.95 * k, 0.014, 0.12, 0.3 + 0.4 * (on ? 1 : 0))
      // Which way it sends the light.
      const tip = { x: x + d.x * 0.5, y: y + d.y * 0.5 }
      g.line(x, y, tip.x, tip.y, 0.016, [1, 1.1, 1.5], 0.9 * k)
      for (const e of [-1, 1]) g.line(tip.x, tip.y, tip.x - d.x * 0.14 - d.y * 0.12 * e, tip.y - d.y * 0.14 + d.x * 0.12 * e, 0.018, [1, 1.1, 1.5], 0.95 * k, 0.06)
      return
    }
    g.poly(x, y, 0.5, 6, 0, [0.022, 0.018, 0.02], k, 0, 0, 0, 1)
    g.poly(x, y, 0.47, 6, 0, [0.3, 0.17, 0.08], 0.7 * k, 0.012)
    g.poly(x, y, 0.27, 6, TAU / 12, [0.3, 0.17, 0.08], 0.5 * k, 0.01)
  }

  /** The colours in a colour, as dots, for eyes that tell them apart less easily. */
  function pips(g: Gfx, x: number, y: number, col: Color, r: number, k: number) {
    const has = [1, 2, 4].filter((b) => col & b)
    has.forEach((b, j) => {
      const n = b === 4 ? 3 : b
      for (let m = 0; m < n; m++) {
        const a = Math.PI / 2 + (j - (has.length - 1) / 2) * 1.5 + (m - (n - 1) / 2) * 0.26
        g.disc(x + Math.cos(a) * r, y + Math.sin(a) * r, 0.026, scale(TINT[b], 1.3), k)
      }
    })
  }

  function drawPulse(g: Gfx, k: number) {
    const s = k * span
    for (const r of rays) {
      if (s > r.start + (r.from < 0 ? 1.1 : 0) && s < r.start + r.length) {
        const o = r.from < 0 ? { x: 0, y: 0 } : at(r.from)
        const d = aim(r.dir)
        const u = s - r.start
        const v = Math.max(r.from < 0 ? 1.1 : 0, u - 0.7)
        g.line(o.x + d.x * v, o.y + d.y * v, o.x + d.x * u, o.y + d.y * u, 0.03, HOT[r.col], 0.8, 0.3)
        g.disc(o.x + d.x * u, o.y + d.y * u, 0.05, HOT[r.col], 1, 0.4)
      }
      const past = s - r.start - r.length
      if (r.to >= 0 && past > 0 && past < 3) {
        const p = at(r.to)
        g.ring(p.x, p.y, 0.42 + past * 0.12, 0.01, TINT[r.col], (1 - past / 3) * 0.7, 0.1)
      }
    }
  }

  function drawExtras(g: Gfx, intro: number, outro: number) {
    const f = g.free
    // On a narrow screen the board fills the width, so the button sits below it.
    skip = { x: f.right - 40, y: f.bottom - 26 }
    const p = g.toWorld(skip.x, skip.y)
    const u = 1 / g.cam.s
    const k = clamp((intro - 6) / 2) * (outro < 0 ? 0.3 : 0) + 0.55
    for (const e of [0, 7]) {
      g.line(p.x + (e + 8) * u, p.y - 5 * u, p.x + (e + 13) * u, p.y, 0.9 * u, [0.6, 0.68, 0.95], k)
      g.line(p.x + (e + 8) * u, p.y + 5 * u, p.x + (e + 13) * u, p.y, 0.9 * u, [0.6, 0.68, 0.95], k)
    }
    g.text('Skip', p.x + 3 * u, p.y + 0.5 * u, 13, [0.6, 0.68, 0.95], k, 'right')
    // No room for it beside an open panel or on a phone on its side.
    if (note && outro < 0 && f.bottom - f.top > 420) {
      const w = g.toWorld((f.left + f.right) / 2, f.bottom - (f.right - f.left < 700 ? 58 : 8))
      g.text(note, w.x, w.y, f.right - f.left < 420 ? 12.5 : 14, [0.75, 0.8, 1], clamp((intro - 0.6) / 0.8) * clamp(14 - intro) * 0.95)
    }
  }

  return scene
}

const hash = (n: number) => {
  const s = Math.sin(n * 12.9898 + 4.137) * 43758.5453
  return s - Math.floor(s)
}
