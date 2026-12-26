import { CONSTELLATIONS, DARK_STARS } from '../data/constellations'
import { SKY, type Game } from '../core/game'
import { ABOUT } from '../data/guide'
import type { Gfx, RGB } from '../gfx/gfx'
import type { Pointer } from '../scenes/scene'
import { clamp, ease, mix, near, Particles, scale, SPACE, starColor, TAU } from '../scenes/fx'

const GOLD: RGB = [1, 0.8, 0.45]
const LINE: RGB = [0.5, 0.66, 1]

export type Pick = { kind: 'star'; con: string; i: number } | { kind: 'gate' } | { kind: 'dark'; id: string }
interface Node { pick: Pick; x: number; y: number }

/** The celestial map: every star the player has found, on one sheet of sky. */
export class SkyMap {
  x = 0
  y = 0
  /** Pixels per unit. */
  z = 26
  private vx = 0
  private vy = 0
  private goal: { x: number; y: number; z?: number } | null = null
  private drag: { sx: number; sy: number; moved: number } | null = null
  picked: Pick | null = null
  onPick: (p: Pick | null) => void = () => {}
  private bursts = new Particles(600)
  private flash = new Map<string, number>()
  private lit = new Map<string, number>()
  private first = true
  private g: Gfx | null = null
  /** Room taken by the card at the bottom or side. */
  inset = { left: 0, right: 0, bottom: 0 }
  /** The star under the mouse. */
  hover: { pick: Pick; sx: number; sy: number } | null = null
  onHover: () => void = () => {}
  /** Pointers at the edge of the sheet, each towards a star that is ready. */
  private marks: { x: number; y: number; con: string }[] = []
  private ready: string[] = []
  private counted = -1

  constructor(private game: Game) {}

  /** The middle of the open sky, on screen. */
  private get mid() {
    const g = this.g
    return { x: ((g?.w ?? innerWidth) + this.inset.left - this.inset.right) / 2, y: ((g?.h ?? innerHeight) - this.inset.bottom) / 2 }
  }
  private get room() {
    return innerWidth - this.inset.left - this.inset.right
  }

  private pos(p: Pick): { x: number; y: number } | null {
    if (p.kind === 'star') return SKY[p.con].stars[p.i]
    if (p.kind === 'dark') return SKY[`dark.${p.id}`]
    const gate = this.game.gate()
    return gate ? SKY[gate.id] : null
  }

  /** Everything that can be tapped right now. */
  private nodes(): Node[] {
    const g = this.game
    const out: Node[] = []
    for (const c of CONSTELLATIONS)
      SKY[c.id].stars.forEach((s, i) => {
        const st = g.starState(c.id, i)
        if (st === 'lit' || st === 'open') out.push({ pick: { kind: 'star', con: c.id, i }, x: s.x, y: s.y })
      })
    const gate = g.gate()
    if (gate && g.s.phase > 1) out.push({ pick: { kind: 'gate' }, ...SKY[gate.id] })
    if (g.s.cycle > 1) for (const d of DARK_STARS) if (g.s.dark.includes(d.id) || g.darkOpen(d.id)) out.push({ pick: { kind: 'dark', id: d.id }, ...SKY[`dark.${d.id}`] })
    return out
  }

  open() {
    this.game.touch()
    // Forget a star that has nothing more to offer just now.
    if (this.picked?.kind === 'star' && !this.game.canBuy(`${this.picked.con}.${this.picked.i}`)) this.select(null)
    if (!this.first && this.picked) return
    this.first = false
    this.frame()
  }

  /** Look at everything within reach. */
  frame() {
    const g = this.game
    const pts: { x: number; y: number }[] = []
    for (const c of CONSTELLATIONS) SKY[c.id].stars.forEach((s, i) => g.starState(c.id, i) === 'open' && pts.push(s))
    const gate = g.gate()
    if (gate?.ready && g.s.phase > 1) pts.push(SKY[gate.id])
    if (!pts.length) for (const c of CONSTELLATIONS) if (g.rank(`${c.id}.0`)) pts.push(SKY[c.id])
    if (!pts.length) pts.push({ x: 0, y: 0 })
    const x0 = Math.min(...pts.map((p) => p.x))
    const x1 = Math.max(...pts.map((p) => p.x))
    const y0 = Math.min(...pts.map((p) => p.y))
    const y1 = Math.max(...pts.map((p) => p.y))
    const w = this.room
    const h = innerHeight - Math.min(200, innerHeight * 0.3)
    this.goal = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: clamp(Math.min(w / (x1 - x0 + 7), h / (y1 - y0 + 6)), 12, 46) }
    this.z = this.goal.z! * 0.8
    this.x = this.goal.x
    this.y = this.goal.y
  }

  select(p: Pick | null, go = false) {
    this.picked = p
    if (p && go) {
      const q = this.pos(p)
      if (q) this.goal = { ...q, z: Math.max(this.z, 24) }
    }
    this.onPick(p)
  }

  /** Move the selection to the nearest star that way. */
  step(dx: number, dy: number) {
    const at = (this.picked && this.pos(this.picked)) ?? { x: this.x, y: this.y }
    let best: Node | null = null
    let low = Infinity
    for (const n of this.nodes()) {
      const x = n.x - at.x
      const y = n.y - at.y
      const far = Math.hypot(x, y)
      if (far < 0.01) continue
      const along = x * dx + y * dy
      // With nothing selected, start from whatever is nearest.
      if (this.picked && along < far * 0.3) continue
      const cost = this.picked ? along + 2.2 * Math.abs(x * dy - y * dx) : far
      if (cost < low) {
        low = cost
        best = n
      }
    }
    if (best) this.select(best.pick, true)
  }

  /** Fly to a constellation, and choose what can be done there. */
  look(con: string) {
    const c = SKY[con]
    const g = this.game
    const all = c.stars.map((_, i) => i)
    const i = all.filter((i) => g.canBuy(`${con}.${i}`)).sort((a, b) => g.cost(`${con}.${a}`) - g.cost(`${con}.${b}`))[0] ?? all.find((i) => g.starState(con, i) === 'open') ?? 0
    this.select({ kind: 'star', con, i })
    this.goal = { x: c.x, y: c.y, z: clamp(Math.min(this.room, innerHeight - this.inset.bottom - 160) / (c.r * 2 + 3), 14, 40) }
  }

  /** Step through whatever can be afforded. */
  next() {
    const list = this.game.affordable().sort((a, b) => this.game.cost(a) - this.game.cost(b))
    const gate = this.game.gate()
    const picks: Pick[] = list.map((id) => ({ kind: 'star', con: id.split('.')[0], i: +id.split('.')[1] }))
    if (gate && gate.ready && this.game.s.energy >= gate.cost) picks.unshift({ kind: 'gate' })
    if (!picks.length) return
    const at = picks.findIndex((p) => JSON.stringify(p) === JSON.stringify(this.picked))
    this.select(picks[(at + 1) % picks.length], true)
  }

  litStar(id: string) {
    const [con, i] = id.split('.')
    const s = SKY[con]?.stars?.[+i]
    this.lit.set(id, 1)
    if (s) this.bursts.burst(s.x, s.y, 46, 5, 0.05, mix(starColor(s.bv), GOLD, 0.3), 1.6)
    else if (SKY[id]) this.bursts.burst(SKY[id].x, SKY[id].y, 70, 7, 0.07, GOLD, 2)
  }
  finish(con: string) {
    this.flash.set(con, 0)
    const c = SKY[con]
    this.goal = { x: c.x, y: c.y, z: clamp(Math.min(this.room, innerHeight - 240) / (c.r * 2.5), 10, 40) }
    for (const s of c.stars) this.bursts.burst(s.x, s.y, 16, 2.6, 0.05, GOLD, 2.4)
  }

  update(dt: number) {
    this.bursts.update(dt)
    for (const [k, v] of this.flash) v > 5 ? this.flash.delete(k) : this.flash.set(k, v + dt)
    for (const [k, v] of this.lit) v < 0.01 ? this.lit.delete(k) : this.lit.set(k, near(v, 0, 2, dt))
    if (this.goal && !this.drag) {
      this.x = near(this.x, this.goal.x, 4, dt)
      this.y = near(this.y, this.goal.y, 4, dt)
      if (this.goal.z) this.z = near(this.z, this.goal.z, 4, dt)
      if (Math.hypot(this.x - this.goal.x, this.y - this.goal.y) * this.z < 0.5 && Math.abs((this.goal.z ?? this.z) / this.z - 1) < 0.005) this.goal = null
    } else if (!this.drag) {
      this.x += this.vx * dt
      this.y += this.vy * dt
      this.vx = near(this.vx, 0, 4, dt)
      this.vy = near(this.vy, 0, 4, dt)
    }
    this.x = clamp(this.x, -170, 170)
    this.y = clamp(this.y, -150, 150)
  }

  draw(g: Gfx) {
    this.g = g
    const game = this.game
    const s = game.s
    const mid = this.mid
    g.look(this.x * 0.25, this.y * 0.25, this.z, mid.x, mid.y)
    const shown = clamp((game.starCount + s.phase * 4) / 60, 0.05, 1)
    g.shade(SPACE, [[0.13, 0.16, 0.42, 0.75 * shown], [0.25 + shown]])
    g.look(this.x, this.y, this.z, mid.x, mid.y)
    g.bloom = 0.65
    const px = 1 / this.z
    const inView = (x: number, y: number, r: number) => Math.abs(x - this.x) < Math.max(mid.x, g.w - mid.x) / this.z + r && Math.abs(y - this.y) < Math.max(mid.y, g.h - mid.y) / this.z + r

    // Threads of dark matter.
    for (const [a, b] of s.filaments) {
      const p = SKY[a]
      const q = SKY[b]
      for (let i = 0; i < 24; i++) {
        const k = i / 24
        const bow = Math.sin(k * Math.PI) * 0.8
        const k2 = (i + 1) / 24
        const bow2 = Math.sin(k2 * Math.PI) * 0.8
        const nx = -(q.y - p.y) * 0.04
        const ny = (q.x - p.x) * 0.04
        const pulse = 0.35 + 0.4 * Math.max(0, Math.sin(g.t * 1.2 - k * 9))
        g.strip(p.x + (q.x - p.x) * k + nx * bow, p.y + (q.y - p.y) * k + ny * bow, p.x + (q.x - p.x) * k2 + nx * bow2, p.y + (q.y - p.y) * k2 + ny * bow2, 1.1 * px, [0.75, 0.4, 1], pulse, 8 * px, 0.4)
      }
    }

    const opened = game.gate()
    const gates = Object.keys(s.stars).filter((k) => k.startsWith('gate.'))
    for (const c of CONSTELLATIONS) {
      const sky = SKY[c.id]
      if (!inView(sky.x, sky.y, sky.r + 6)) continue
      const states = sky.stars.map((_, i) => game.starState(c.id, i))
      if (!states.some(Boolean)) continue
      const gone = s.swallowed.includes(c.id)
      const whole = game.finished.includes(c.id)
      const up = s.ascendant.includes(c.id)
      const flash = this.flash.get(c.id)
      const tone: RGB = gone ? [0.12, 0.12, 0.16] : up ? [1, 0.6, 0.9] : c.dream ? [0.72, 0.52, 1] : whole ? GOLD : LINE

      // The bridge from wherever this one grew.
      const from = c.from.includes('.') ? SKY[c.from] : nearest(SKY[c.from].stars, sky.stars[0])
      if (states[0] && !gone) this.dashes(g, from.x, from.y, sky.stars[0].x, sky.stars[0].y, states[0] === 'lit' ? 0.3 : 0.13, px)

      sky.edges.forEach(([a, b], k) => {
        const p = sky.stars[a]
        const q = sky.stars[b]
        const both = states[a] === 'lit' && states[b] === 'lit'
        if (!both) {
          if (states[a] && states[b] && (states[a] === 'lit' || states[b] === 'lit')) this.dashes(g, p.x, p.y, q.x, q.y, 0.22, px)
          return
        }
        const wave = flash === undefined ? 0 : Math.exp(-((flash * 6 - k * 0.6) ** 2) * 0.4) * 2 + Math.max(0, 1 - flash / 5)
        const d = Math.hypot(q.x - p.x, q.y - p.y) || 1
        const cut = Math.min(0.3, 7 * px / d)
        g.line(p.x + (q.x - p.x) * cut, p.y + (q.y - p.y) * cut, q.x + (p.x - q.x) * cut, q.y + (p.y - q.y) * cut, (whole ? 1.1 : 0.8) * px, scale(tone, 1 + wave), gone ? 0.35 : whole ? 0.75 : 0.5, (whole ? 9 : 5) * clamp(this.z / 18, 0.25, 1) * px, 0.35 + wave)
      })

      sky.stars.forEach((st, i) => {
        const state = states[i]
        if (!state) return
        const id = `${c.id}.${i}`
        const sel = this.picked?.kind === 'star' && this.picked.con === c.id && this.picked.i === i
        const tw = 0.85 + 0.15 * Math.sin(g.t * (0.7 + (i % 5) * 0.23) + i * 2.1 + sky.x)
        if (state === 'near') return g.disc(st.x, st.y, 1.1 * px, LINE, 0.35 * tw)
        const size = clamp(5.2 - st.mag * 0.72, 2, 5.6) * clamp(this.z / 24, 0.55, 1.35) * px
        if (state === 'lit') {
          const rank = game.rank(id)
          const col = starColor(st.bv)
          const pop = this.lit.get(id) ?? 0
          if (gone) return g.disc(st.x, st.y, size * 0.45, [0.25, 0.25, 0.32], 0.8)
          g.disc(st.x, st.y, size * (0.85 + 0.12 * rank + pop), scale(col, 1.6 + pop * 2), tw, size * 6 * clamp(this.z / 20, 0.3, 1), 0.65)
          if (size / px > 3.4 || rank > 1) for (const a of [0, Math.PI / 2]) g.line(st.x - Math.cos(a) * size * 2.6, st.y - Math.sin(a) * size * 2.6, st.x + Math.cos(a) * size * 2.6, st.y + Math.sin(a) * size * 2.6, 0.35 * px, col, 0.5 * tw)
          if (s.reflected.includes(id)) g.ring(st.x, st.y, size * 2.2, 0.6 * px, [0.75, 0.6, 1], 0.8, 5 * px)
          if (!game.maxed(id) && s.phase >= c.phase && this.z > 16) {
            const can = game.canBuy(id)
            g.ring(st.x, st.y, size + 5 * px, 0.6 * px, can ? GOLD : LINE, can ? 0.7 : 0.2, can ? 5 * px : 0)
          }
        } else {
          const can = game.canBuy(id)
          const pulse = can ? 0.7 + 0.3 * Math.sin(g.t * 2.6 + i) : 0.5
          g.disc(st.x, st.y, size * 0.55, can ? GOLD : LINE, can ? 1 : 0.55, can ? 14 * px : 6 * px, 0.4)
          g.ring(st.x, st.y, size + (can ? 4 + 1.5 * pulse : 3) * px, 0.7 * px, can ? GOLD : LINE, can ? 0.9 * pulse : 0.32, can ? 6 * px : 0)
        }
        if (sel) this.select_(g, st.x, st.y, size + 11 * px, px)
      })
      if (!whole && !gone && this.z > 13) {
        // Until it has a name, say what it is for.
        const seen = sky.stars.filter((_, i) => states[i])
        g.text(ABOUT[c.id], (Math.min(...seen.map((q) => q.x)) + Math.max(...seen.map((q) => q.x))) / 2, Math.max(...seen.map((q) => q.y)) + 26 * px, 13, LINE, 0.6)
      }
      if ((whole || gone) && this.z > 6) {
        const low = Math.max(...sky.stars.map((q) => q.y))
        const k = flash === undefined ? 0 : ease(clamp(flash)) * clamp(5 - flash)
        g.text(sky.name, sky.x, low + 24 * px, 13 + 9 * k, gone ? [0.3, 0.3, 0.38] : mix(tone, [1, 1, 1], 0.3), gone ? 0.5 : 0.6 + 0.4 * k)
      }
    }

    // Gates: where one kind of life becomes another.
    for (const id of [...gates, ...(opened && s.phase > 1 ? [opened.id] : [])]) {
      const p = SKY[id]
      if (!p || !inView(p.x, p.y, 4)) continue
      const past = !!s.stars[id]
      const ready = !past && opened!.ready
      const can = ready && s.energy >= opened!.cost
      const c: RGB = past ? [0.7, 0.8, 1] : can ? GOLD : [0.55, 0.6, 0.85]
      const r = 7 * px * clamp(this.z / 24, 0.7, 1.4)
      if (past) {
        g.disc(p.x, p.y, r * 0.6, scale(c, 1.4), 1, r * 5, 0.5)
        g.ring(p.x, p.y, r * 1.7, 0.6 * px, c, 0.35)
      } else {
        for (let i = 0; i < 3; i++) g.arc(p.x, p.y, r * (1.6 + i * 0.7), 0.8 * px, g.t * (0.3 + i * 0.13) * (i % 2 ? -1 : 1), TAU * (ready ? 0.7 : 0.25), c, ready ? 0.8 : 0.35, can ? 8 * px : 0)
        g.poly(p.x, p.y, r, 4, g.t * 0.2, scale(c, can ? 1.6 : 0.8), 0.9, 0, 14 * px, can ? 0.7 : 0.25)
      }
      if (this.picked?.kind === 'gate' && !past) this.select_(g, p.x, p.y, r * 4, px)
    }

    if (s.cycle > 1)
      for (const d of DARK_STARS) {
        const own = s.dark.includes(d.id)
        const open = game.darkOpen(d.id)
        const p = SKY[`dark.${d.id}`]
        if ((!own && !open) || !inView(p.x, p.y, 5)) continue
        const r = 11 * px * clamp(this.z / 24, 0.8, 1.4)
        const can = open && s.echoes >= d.cost
        g.disc(p.x, p.y, r, [0, 0, 0], 1, 0, 0, 1)
        g.ring(p.x, p.y, r, 0.9 * px, own ? [0.85, 0.6, 1] : can ? GOLD : [0.5, 0.4, 0.75], own ? 1 : 0.5 + 0.4 * Math.sin(g.t * 2), 16 * px, own ? 0.7 : 0.4)
        for (let i = 0; i < 3; i++) g.arc(p.x, p.y, r * (1.35 + i * 0.22), 0.5 * px, -g.t * (0.5 - i * 0.12) + i * 2, 1.6, [0.7, 0.5, 1], 0.5)
        g.text(d.name, p.x, p.y + r + 16 * px, 13, [0.8, 0.68, 1], 0.9)
        if (this.picked?.kind === 'dark' && this.picked.id === d.id) this.select_(g, p.x, p.y, r * 1.9, px)
      }
    this.bursts.draw(g)
    this.edge(g, px)
  }

  /** Point to stars that are ready but out of view. */
  private edge(g: Gfx, px: number) {
    if (g.t - this.counted > 0.4 || g.t < this.counted) {
      this.counted = g.t
      this.ready = this.game.affordable()
    }
    const mid = this.mid
    const x0 = this.inset.left + 26
    const x1 = g.w - this.inset.right - 26
    const y0 = 92
    const y1 = g.h - this.inset.bottom - 96
    const near = new Map<string, { x: number; y: number; d: number }>()
    const seen = new Set<string>()
    for (const id of this.ready) {
      const [con, i] = id.split('.')
      const p = g.toScreen(SKY[con].stars[+i].x, SKY[con].stars[+i].y)
      if (p.x > x0 - 20 && p.x < x1 + 20 && p.y > y0 - 30 && p.y < y1 + 60) {
        seen.add(con)
        continue
      }
      const d = Math.hypot(p.x - mid.x, p.y - mid.y)
      if (d < (near.get(con)?.d ?? Infinity)) near.set(con, { ...p, d })
    }
    this.marks = []
    for (const [con, p] of near) {
      if (seen.has(con)) continue
      const a = Math.atan2(p.y - mid.y, p.x - mid.x)
      const k = Math.min((Math.cos(a) > 0 ? x1 - mid.x : mid.x - x0) / Math.max(1e-3, Math.abs(Math.cos(a))), (Math.sin(a) > 0 ? y1 - mid.y : mid.y - y0) / Math.max(1e-3, Math.abs(Math.sin(a))))
      const m = { x: mid.x + Math.cos(a) * k, y: mid.y + Math.sin(a) * k, con }
      if (this.marks.some((o) => Math.hypot(o.x - m.x, o.y - m.y) < 26)) continue
      this.marks.push(m)
      const x = this.x + (m.x - mid.x) * px
      const y = this.y + (m.y - mid.y) * px
      const beat = 0.75 + 0.25 * Math.sin(g.t * 2.6)
      g.poly(x, y, 8 * px, 3, a, GOLD, 0.95 * beat, 0, 12 * px, 0.5)
    }
  }

  private select_(g: Gfx, x: number, y: number, r: number, px: number) {
    for (let i = 0; i < 4; i++) g.arc(x, y, r, 0.9 * px, g.t * 0.5 + (i * TAU) / 4, 0.7, [1, 1, 1], 0.9, 4 * px)
  }
  private dashes(g: Gfx, x0: number, y0: number, x1: number, y1: number, a: number, px: number) {
    const L = Math.hypot(x1 - x0, y1 - y0) * this.z
    const n = Math.min(60, Math.floor(L / 9))
    for (let i = 1; i < n; i++) g.disc(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, 0.8 * px, LINE, a)
  }

  zoom(k: number, sx: number, sy: number) {
    const g = this.g
    if (!g) return
    this.goal = null
    const z = clamp(this.z * k, 3.2, 64)
    const mx = sx - this.mid.x
    const my = sy - this.mid.y
    this.x += mx / this.z - mx / z
    this.y += my / this.z - my / z
    this.z = z
  }
  /** Closer or further, about the middle. */
  nearer(k: number) {
    this.goal = { x: this.goal?.x ?? this.x, y: this.goal?.y ?? this.y, z: clamp((this.goal?.z ?? this.z) * k, 3.2, 64) }
  }
  wheel(d: number, x: number, y: number) {
    this.zoom(Math.exp(-clamp(d, -120, 120) * 0.0022), x, y)
  }
  pinch(k: number, x: number, y: number) {
    this.zoom(k, x, y)
    if (this.drag) this.drag.moved = 99
  }

  /** Whatever can be tapped at this place on screen. */
  private at(sx: number, sy: number, reach: number): Pick | null {
    let best: Node | null = null
    for (const n of this.g ? this.nodes() : []) {
      const q = this.g!.toScreen(n.x, n.y)
      const d = Math.hypot(q.x - sx, q.y - sy)
      if (d < reach) {
        reach = d
        best = n
      }
    }
    return best?.pick ?? null
  }

  pointer(p: Pointer) {
    if (p.type === 'move' && !this.drag && !p.touch) {
      const pick = this.at(p.sx, p.sy, 18)
      if (pick || this.hover) {
        this.hover = pick && { pick, sx: p.sx, sy: p.sy }
        this.onHover()
      }
    } else if (this.hover) {
      this.hover = null
      this.onHover()
    }
    if (p.type === 'down') {
      this.drag = { sx: p.sx, sy: p.sy, moved: 0 }
      this.goal = null
      this.vx = this.vy = 0
    } else if (p.type === 'move' && this.drag) {
      const dx = p.sx - this.drag.sx
      const dy = p.sy - this.drag.sy
      this.drag.sx = p.sx
      this.drag.sy = p.sy
      this.drag.moved += Math.hypot(dx, dy)
      if (this.drag.moved < 6) return
      this.x -= dx / this.z
      this.y -= dy / this.z
      this.vx = near(this.vx, (-dx / this.z) * 60, 0.35, 1)
      this.vy = near(this.vy, (-dy / this.z) * 60, 0.35, 1)
    } else if (p.type === 'up' || p.type === 'cancel') {
      const tap = this.drag && this.drag.moved < (p.touch ? 12 : 6)
      this.drag = null
      if (!tap || p.type === 'cancel' || !this.g) return
      const pick = this.at(p.sx, p.sy, p.touch ? 34 : 24)
      const mark = this.marks.find((m) => Math.hypot(m.x - p.sx, m.y - p.sy) < 26)
      if (!pick && mark) this.look(mark.con)
      else this.select(pick)
    }
  }
}

function nearest(list: { x: number; y: number }[], to: { x: number; y: number }) {
  return list.reduce((a, b) => (Math.hypot(b.x - to.x, b.y - to.y) < Math.hypot(a.x - to.x, a.y - to.y) ? b : a))
}
