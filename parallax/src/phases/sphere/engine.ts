import type { Game } from '../../core/game'
import type { Engine } from '../../core/types'
import type { FlagName } from '../../data/stats'

/**
 * The Sphere: panels on a hexagonal grid around a star. Light thins with
 * distance and behind other panels; mirrors, lenses and relays pass it on, and
 * whatever receives it gets hot.
 */
export type Kind = 'collector' | 'foundry' | 'mirror' | 'radiator' | 'relay' | 'lens'

export interface KindDef {
  name: string
  flag?: FlagName
  text: string
  /** What a level improves. */
  gain: string
  color: [number, number, number]
  /** First price of a panel, and of a level. */
  panel: number
  level: number
}

export const KINDS: Record<Kind, KindDef> = {
  collector: { name: 'Collector', text: 'Turns light into energy and gives off heat.', gain: 'More energy', color: [1, 0.72, 0.2], panel: 420, level: 900 },
  foundry: { name: 'Foundry', text: 'Makes lattice for new panels and gives off heat.', gain: 'More lattice', color: [1, 0.36, 0.2], panel: 520, level: 900 },
  mirror: { name: 'Mirror', flag: 'd.mirrors', text: 'Reflects light onto adjacent collectors and foundries.', gain: 'Brighter reflection', color: [0.6, 0.8, 1], panel: 500, level: 1300 },
  radiator: { name: 'Radiator', flag: 'd.radiator', text: 'Carries heat away from every panel beside it.', gain: 'Better cooling', color: [0.2, 0.75, 0.75], panel: 500, level: 1300 },
  relay: { name: 'Relay', flag: 'd.relay', text: 'Links opposite panels as neighbours and strengthens the link. Casts no shade.', gain: 'Stronger joins', color: [0.62, 0.45, 1], panel: 1500, level: 6000 },
  lens: { name: 'Lens', flag: 'd.lens', text: 'Doubles collector output along a line without adding heat or shade. Each collector benefits from just one lens.', gain: 'Stronger focus', color: [0.95, 0.95, 0.85], panel: 2500, level: 9000 },
}
export const KIND_IDS = Object.keys(KINDS) as Kind[]

export interface SphereState {
  lattice: number
  /** One entry per cell, ring by ring outwards. */
  cells: (Kind | null)[]
  level: Partial<Record<Kind, number>>
  architect: boolean
  /** Seconds since the architects last looked. */
  clock: number
  /** Where the upkeep will look next. */
  turn: number
}

// ── The grid ───────────────────────────────────────────────────────────────

export const MAX_RADIUS = 7
export const DIRS = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]] as const
export interface Cell {
  q: number
  r: number
  ring: number
  /** Cell in each of the six directions; −1 off the grid, −2 the star. */
  next: number[]
  /** Cells between this one and the star. */
  between: number[]
  /** Direction that leads most directly away from the star. */
  out: number
}

/** All cells, ring by ring, so an index means the same place at any reach. */
export const GRID: Cell[] = []
const at = new Map<string, number>([['0,0', -2]])
for (let ring = 1; ring <= MAX_RADIUS; ring++) {
  let q = DIRS[4][0] * ring
  let r = DIRS[4][1] * ring
  for (let side = 0; side < 6; side++)
    for (let k = 0; k < ring; k++) {
      at.set(`${q},${r}`, GRID.length)
      GRID.push({ q, r, ring, next: [], between: [], out: 0 })
      q += DIRS[side][0]
      r += DIRS[side][1]
    }
}
/** Position on a plane, neighbours one unit apart. */
export const place = (q: number, r: number) => ({ x: q + r / 2, y: (r * Math.sqrt(3)) / 2 })
for (const c of GRID) {
  c.next = DIRS.map(([q, r]) => at.get(`${c.q + q},${c.r + r}`) ?? -1)
  for (let k = 1; k < c.ring; k++) {
    // The nudge settles cells whose line runs exactly along an edge.
    const [q, r] = round((c.q * k) / c.ring + 1e-6, (c.r * k) / c.ring + 2e-6)
    c.between.push(at.get(`${q},${r}`)!)
  }
  const p = place(c.q, c.r)
  let best = -Infinity
  DIRS.forEach(([q, r], d) => {
    const v = place(q, r)
    const dot = v.x * p.x + v.y * p.y - d * 1e-6
    if (dot > best) { best = dot; c.out = d }
  })
}
function round(q: number, r: number) {
  const s = -q - r
  let [a, b, c] = [Math.round(q), Math.round(r), Math.round(s)]
  const [da, db, dc] = [Math.abs(a - q), Math.abs(b - r), Math.abs(c - s)]
  if (da > db && da > dc) a = -b - c
  else if (db > dc) b = -a - c
  return [a, b]
}

export const radius = (g: Game) => Math.max(1, Math.min(MAX_RADIUS, Math.floor(g.stat('d.radius'))))
export const size = (g: Game) => 3 * radius(g) * (radius(g) + 1)
export const known = (g: Game) => KIND_IDS.filter((k) => !KINDS[k].flag || g.has(KINDS[k].flag!))

/** The line a lens works along: away from the star, and back as far as the star. */
export function lineThrough(i: number, n: number): number[] {
  const line: number[] = []
  for (const d of [GRID[i].out, (GRID[i].out + 3) % 6])
    for (let j = GRID[i].next[d]; j >= 0 && j < n; j = GRID[j].next[d]) line.push(j)
  return line
}

// ── What a layout is worth ─────────────────────────────────────────────────

const SHADE = 0.88
const FALL = Array.from({ length: MAX_RADIUS + 1 }, (_, n) => 1 / Math.max(1, n) ** 0.65)

/** How much each level multiplies, or adds for relays and lenses. */
export const power = (k: Kind, level: number) =>
  k === 'relay' ? 1.6 + 0.035 * level : k === 'lens' ? 1 + 0.03 * level : (k === 'mirror' ? 1.03 : 1.035) ** level

export interface Glow {
  /** Light on each panel, all sources included. */
  light: number[]
  /** What lenses multiply each collector by. */
  focus: number[]
  /** Share of its best that each panel still gives, 0 to 1. Falls as it heats up. */
  ease: number[]
  energy: number
  lattice: number
}

export function shine(g: Game, l: SphereState, cells: (Kind | null)[] = l.cells, level: SphereState['level'] = l.level): Glow {
  const n = size(g)
  const lv = (k: Kind) => power(k, level[k] ?? 0)
  const mirror = 0.3 * g.stat('d.mirror') * lv('mirror')
  const cooling = 0.7 * g.stat('d.cool') * lv('radiator')
  const relay = lv('relay') * g.stat('d.relay')
  const lens = lv('lens') * g.stat('d.lens')
  const shade = 1 - (1 - SHADE) * g.stat('d.shade')
  const [inner, outer, lone, crowd, trio] = [g.stat('d.inner'), g.stat('d.outer'), g.stat('d.lone'), g.stat('d.crowd'), g.stat('d.trio')]
  const light: number[] = new Array(n).fill(0)
  const extra: number[] = new Array(n).fill(0)
  const focus: number[] = new Array(n).fill(1)
  const cool: number[] = new Array(n).fill(1)
  const warm: number[] = new Array(n).fill(0)
  const ease: number[] = new Array(n).fill(1)
  const works = (k: Kind | null | undefined) => k === 'collector' || k === 'foundry'
  /** Visit what lies in every direction, looking straight through relays. */
  const around = (i: number, f: (j: number, k: number) => void) => {
    for (let d = 0; d < 6; d++) {
      let j = GRID[i].next[d]
      let k = 1
      while (j >= 0 && j < n && cells[j] === 'relay') { j = GRID[j].next[d]; k = relay }
      if (j >= 0 && j < n && cells[j]) f(j, k)
    }
  }
  for (let i = 0; i < n; i++) {
    const ring = GRID[i].ring
    let v = FALL[ring] * (ring < 3 ? inner : outer)
    for (const b of GRID[i].between) if (cells[b] && cells[b] !== 'relay' && cells[b] !== 'lens') v *= shade
    light[i] = v
  }
  for (let i = 0; i < n; i++) {
    const c = cells[i]
    if (c === 'mirror') around(i, (j, k) => { if (works(cells[j])) extra[j] += mirror * light[i] * k })
    else if (c === 'radiator') around(i, (j, k) => { cool[j] += cooling * k })
    else if (c === 'lens') for (const j of lineThrough(i, n)) if (cells[j] === 'collector') focus[j] = 1 + lens
  }
  for (let i = 0; i < n; i++) if (works(cells[i])) light[i] *= 1 + extra[i]
  for (let i = 0; i < n; i++) if (works(cells[i])) around(i, (j) => { if (works(cells[j])) warm[j] += 0.15 * light[i] })
  let energy = 0
  let lattice = 0
  for (let i = 0; i < n; i++) {
    if (!works(cells[i])) continue
    ease[i] = (1 + (light[i] + warm[i]) / cool[i] / 2.5) ** -0.75
    if (cells[i] === 'collector') {
      let near = 0
      around(i, (j) => { if (cells[j] === 'collector') near++ })
      energy += light[i] * focus[i] * ease[i] * (1 + crowd * near) * (near === 0 ? lone : near === 2 ? trio : 1)
    }
    else lattice += light[i] * ease[i]
  }
  return { light, focus, ease, energy: energy * g.stat('d.collect') * lv('collector'), lattice: lattice * g.stat('d.foundry') * lv('foundry') }
}

const worth = (energy: number) => (0.25 + energy * 0.45) ** 0.36

// ── Building ───────────────────────────────────────────────────────────────

export const count = (l: SphereState, k: Kind, n = l.cells.length) => {
  let c = 0
  for (let i = 0; i < n; i++) if (l.cells[i] === k) c++
  return c
}
/** A panel arrives at the level of its kind, and is priced for it. */
const price = (g: Game, l: SphereState, k: Kind, have: number) => KINDS[k].panel * 1.3 ** have * 1.1 ** (l.level[k] ?? 0) * g.stat('d.cost')
export const panelCost = (g: Game, l: SphereState, k: Kind) => price(g, l, k, count(l, k))
export const levelCost = (g: Game, l: SphereState, k: Kind) => KINDS[k].level * 1.15 ** (l.level[k] ?? 0) * g.stat('d.cost')
/** What taking a panel down gives back. */
export const refund = (g: Game, l: SphereState, k: Kind) => 0.9 * price(g, l, k, Math.max(0, count(l, k) - 1))
/** Lattice needed to have `k` in cell `i`, less whatever is given back. */
export const swapCost = (g: Game, l: SphereState, i: number, k: Kind | null) => {
  const was = l.cells[i] ?? null
  if (was === k) return 0
  return (k ? panelCost(g, l, k) : 0) - (was ? refund(g, l, was) : 0)
}

export function build(g: Game, l: SphereState, i: number, k: Kind | null): boolean {
  const cost = swapCost(g, l, i, k)
  if (i >= size(g) || (l.cells[i] ?? null) === k || cost > l.lattice) return false
  l.lattice -= cost
  l.cells[i] = k
  return true
}
/** Trade the places of two cells. Always free. */
export function move(l: SphereState, i: number, j: number) {
  const a = l.cells[i] ?? null
  l.cells[i] = l.cells[j] ?? null
  l.cells[j] = a
}
export function raise(g: Game, l: SphereState, k: Kind): boolean {
  const cost = levelCost(g, l, k)
  if (cost > l.lattice) return false
  l.lattice -= cost
  l.level[k] = (l.level[k] ?? 0) + 1
  return true
}

export interface Change { output: number; lattice: number }
/** What a different layout or different levels would do, as multipliers. */
export function compare(g: Game, l: SphereState, cells: (Kind | null)[], level: SphereState['level'] = l.level): Change {
  const a = shine(g, l)
  const b = shine(g, l, cells, level)
  return { output: worth(b.energy) / worth(a.energy), lattice: (b.lattice + HUM) / (a.lattice + HUM) }
}
export const withPanel = (l: SphereState, i: number, k: Kind | null) => {
  const c = l.cells.slice()
  c[i] = k
  return c
}
export const withMove = (l: SphereState, i: number, j: number) => {
  const c = l.cells.slice()
  c[i] = l.cells[j] ?? null
  c[j] = l.cells[i] ?? null
  return c
}

// ── Upkeep ─────────────────────────────────────────────────────────────────

/** A little lattice settles by itself, so that no layout is ever stuck. */
const HUM = 0.05
const GROW = 0.35
const score = (s: Glow) => Math.log(s.energy + 0.05) + GROW * Math.log(s.lattice + HUM)

/** Fill empty cells and raise levels, whichever does most for its price. */
function furnish(g: Game, l: SphereState, rounds: number) {
  const n = size(g)
  const kinds = known(g)
  for (let round = 0; round < rounds; round++) {
    const now = score(shine(g, l))
    let best = 0
    let act: (() => boolean) | null = null
    const offer = (s: Glow, cost: number, f: () => boolean) => {
      const v = (score(s) - now) / cost
      if (v > best) { best = v; act = f }
    }
    let seen = 0
    for (let i = 0; i < n && seen < 2; i++) {
      if (l.cells[i]) continue
      seen++
      for (const k of kinds) if (panelCost(g, l, k) <= l.lattice * 4) offer(shine(g, l, withPanel(l, i, k)), panelCost(g, l, k), () => build(g, l, i, k))
    }
    for (const k of kinds) if (l.cells.includes(k)) offer(shine(g, l, l.cells, { ...l.level, [k]: (l.level[k] ?? 0) + 1 }), levelCost(g, l, k), () => raise(g, l, k))
    // Too dear for now: save up for it rather than settle for less.
    if (!act || !(act as () => boolean)()) break
  }
}

/** Try something else in the next few cells and keep what helps. */
function rearrange(g: Game, l: SphereState, tries: number) {
  const n = size(g)
  const kinds = known(g)
  let now = score(shine(g, l))
  for (let t = 0; t < tries; t++) {
    const i = l.turn++ % n
    const was = l.cells[i]
    for (const k of kinds) {
      if (k === was || swapCost(g, l, i, k) > l.lattice) continue
      const s = score(shine(g, l, withPanel(l, i, k)))
      if (s > now + 0.004 && build(g, l, i, k)) now = s
    }
    const j = (i + 1 + ((l.turn * 7) % (n - 1))) % n
    if (l.cells[j] !== l.cells[i]) {
      const s = score(shine(g, l, withMove(l, i, j)))
      if (s > now + 0.001) { move(l, i, j); now = s }
    }
  }
}

/** Seconds between visits from the architects. */
const VISIT = 3600

export const sphereEngine: Engine<SphereState> = {
  init: () => ({ lattice: 0, cells: ['collector', null, 'foundry', null, 'collector', null], level: {}, architect: true, clock: 0, turn: 0 }),
  tick(g, l, dt) {
    const n = size(g)
    while (l.cells.length < n) l.cells.push(null)
    const rate = () => sphereEngine.material!.rate(g, l)
    if (!g.has('d.architect') || !l.architect) {
      l.lattice = Math.min(1e60, l.lattice + dt * rate())
      return
    }
    const visit = Math.max(VISIT, dt / 2)
    while (dt > 0) {
      const h = Math.min(dt, Math.max(0, visit - l.clock))
      l.lattice = Math.min(1e60, l.lattice + h * rate())
      l.clock += h
      dt -= h
      if (l.clock >= visit) {
        l.clock = 0
        furnish(g, l, 12)
      }
    }
  },
  output: (g, l) => Math.max(1, Math.min(1e60, worth(shine(g, l).energy))),
  bot(g, l) {
    furnish(g, l, 24)
    rearrange(g, l, 6)
  },
  material: {
    name: 'Lattice',
    amount: (l) => l.lattice,
    rate: (g, l) => 0.0016 * (shine(g, l).lattice + HUM) * g.stat('local'),
  },
}
