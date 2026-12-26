import type { Game } from '../../core/game'
import type { Engine } from '../../core/types'
import type { RGB } from '../../gfx/gfx'

/**
 * The Red Giant: shells inside shells, each burning the ash of the one above.
 * Pressure is shared among them. What a shell cannot take piles up beneath it,
 * and stirring the star lifts that ash out as Metal, at the price of starting
 * the layers over.
 */
export interface GiantState {
  /** Ash lying where it can burn, from helium down to iron. */
  ash: number[]
  /** Ash that sank past the shell below before it could burn. */
  bed: number[]
  /** Pressure given to each shell. */
  p: number[]
  /** Levels bought for each shell. */
  shell: number[]
  up: Record<UpId, number>
  metal: number
  /** Seconds since the last dredge, and since the star swelled. */
  calm: number
  age: number
  dredges: number
  /** The player shares the pressure, even when the shells could. */
  hand: boolean
  /** Hours between dredges the star makes by itself; 0 is never. */
  pulse: number
}

export const ELEMENTS: { name: string; sign: string; color: RGB }[] = [
  { name: 'Hydrogen', sign: 'H', color: [1, 0.86, 0.72] },
  { name: 'Helium', sign: 'He', color: [1, 0.74, 0.32] },
  { name: 'Carbon', sign: 'C', color: [1, 0.46, 0.2] },
  { name: 'Neon', sign: 'Ne', color: [1, 0.34, 0.42] },
  { name: 'Oxygen', sign: 'O', color: [0.42, 0.72, 1] },
  { name: 'Silicon', sign: 'Si', color: [0.72, 0.6, 1] },
  { name: 'Iron', sign: 'Fe', color: [0.5, 0.42, 0.42] },
]

export type UpId = 'mixing' | 'opacity' | 'convection' | 'wind' | 'pulse'
export const UPS: Record<UpId, { name: string; text: string; base: number; grow: number; max?: number; shells?: number }> = {
  mixing: { name: 'Mixing', text: 'More fresh hydrogen reaches the first shell', base: 35, grow: 1.55 },
  opacity: { name: 'Opacity', text: 'The star holds its light longer, raising output', base: 90, grow: 1.55 },
  convection: { name: 'Convection', text: 'Dredging lifts more Metal', base: 60, grow: 1.6 },
  wind: { name: 'Wind', text: 'Iron weighs less and more Metal drifts in', base: 120, grow: 1.65 },
  pulse: { name: 'Pulse', text: 'Choose how often the star dredges for you', base: 200000, grow: 1, max: 1, shells: 4 },
}
export const UP_IDS = Object.keys(UPS) as UpId[]

const HOUR = 3600
/** What each level of a shell, or of mixing, multiplies it by. */
export const LEVEL = 1.15
/** Energy of one reaction in each shell, and how readily it burns. */
const HEAT = [1, 2.1, 4.4, 9, 18, 36]
const EASE = [1, 0.86, 0.74, 0.64, 0.55, 0.47]
/** How long ash lies before it burns. */
const LIE = 1500
/** What each ash is worth in Metal. */
const WORTH = [1, 1.9, 3.4, 6, 10.5, 15]
/** Part of every burn that sinks to the core as iron. */
const SINK = 0.04
/** What a dredge leaves behind. */
const LEAVE = 0.1
/** The star has to settle before a dredge finds layers to lift. */
const SETTLE = 6 * HOUR
export const settling = (g: Game) => SETTLE * g.stat('g.settle')

export const shells = (g: Game) => Math.min(6, Math.floor(g.stat('g.shells')))
export const points = (g: Game) => Math.floor(g.stat('g.pressure'))
export const spare = (g: Game, l: GiantState) => points(g) - l.p.reduce((a, b) => a + b, 0)

/** Most that each shell could burn, given enough to burn. */
export function room(g: Game, l: GiantState, p = l.p): number[] {
  const n = shells(g)
  const burn = g.stat('g.burn')
  const most = p.indexOf(Math.max(...p))
  return p.map((q, k) => (k < n && q > 0 ? EASE[k] * q ** 0.7 * burn * LEVEL ** l.shell[k] * (k === most ? g.stat('g.focus') : 1) : 0))
}
/** Hydrogen reaching the first shell. It never runs out, and grows as the star is stirred by age. */
export const supply = (g: Game, l: GiantState) => 2.2 * g.stat('g.burn') * LEVEL ** l.up.mixing * Math.sqrt(1 + l.age / (30 * 24 * HOUR))
/** The first shell always wastes a little of what reaches it, and less the stronger it is. */
/** Part of what reaches a deeper shell that it catches. The rest sinks past. */
const caught = (c: number, into: number) => (c > 0 ? c / (c + 0.35 * into) : 0)
const first = (c: number, s: number) => (c > 0 ? (c * s) / (c + s) : 0)

export interface Flow {
  /** What reaches each shell, what it burns, and what it could. */
  into: number[]
  burnt: number[]
  room: number[]
}
/** What burns right now, from what lies between the shells. */
export function flow(g: Game, l: GiantState): Flow {
  const c = room(g, l)
  const s = supply(g, l)
  const burnt = c.map((q, k) => (k === 0 ? first(q, s) : q > 0 ? (q * l.ash[k - 1]) / (l.ash[k - 1] + q * LIE) : 0))
  return { into: [s, ...burnt.slice(0, 5).map((f) => f * (1 - SINK))], burnt, room: c }
}
/** What would burn once the layers have filled. */
export function settled(g: Game, l: GiantState, p = l.p): Flow {
  const c = room(g, l, p)
  const s = supply(g, l)
  const into = [s]
  const burnt = [first(c[0], s)]
  for (let k = 1; k < 6; k++) {
    into.push(burnt[k - 1] * (1 - SINK))
    burnt.push(Math.min(into[k] * caught(c[k], into[k]), c[k]))
  }
  return { into, burnt, room: c }
}

const heat = (g: Game, burnt: number[]) => burnt.reduce((a, f, k) => a + f * HEAT[k] * g.stat(k < 2 ? 'g.top' : 'g.deep'), 0)
/** How far iron holds the output down: 1 is not at all. */
export function lift(g: Game, l: GiantState): number {
  const full = 0.05 * supply(g, l) * 24 * HOUR
  return 1 / (1 + 0.6 * g.stat('g.iron') * 0.98 ** l.up.wind * Math.log1p(l.ash[5] / full))
}
/** What lies undisturbed raises the output, and so does having just stirred it. */
export const mood = (g: Game, l: GiantState) =>
  (1 + g.stat('g.ash') * Math.log10(1 + l.ash.reduce((a, b, k) => a + b + l.bed[k], 0) / 9000)) * (1 + (g.stat('g.fresh') - 1) * Math.exp(-l.calm / (8 * HOUR)))
const HEAT0 = 3.2
/** Output of a set of flows, before iron. */
export const light = (g: Game, l: GiantState, burnt: number[]) => (Math.max(1e-6, heat(g, burnt) / HEAT0) * g.stat('g.yield')) ** 0.5 * 1.06 ** l.up.opacity
/** What the star would settle at with this sharing, against what it settles at now. */
export function compare(g: Game, l: GiantState, p: number[]): number {
  return light(g, l, settled(g, l, p).burnt) / light(g, l, settled(g, l).burnt)
}

/** Metal from lifting everything down to layer `depth` (1 is helium only, 6 is the core). */
export function haul(g: Game, l: GiantState, depth = 6): number {
  let v = 0
  for (let k = 0; k < Math.min(6, depth); k++) v += WORTH[k] * ((l.ash[k] + l.bed[k]) / 9000) ** 0.55
  return v * 0.0065 * g.stat('local') * g.stat('g.dredge') * 1.1 ** l.up.convection * (l.calm / (l.calm + settling(g)))
}
/** The star as it would be right after a dredge. */
export function after(l: GiantState, depth = 6): GiantState {
  const cut = (x: number, k: number) => (k < depth ? x * LEAVE : x)
  return { ...l, ash: l.ash.map(cut), bed: l.bed.map(cut), calm: 0 }
}
export function dredge(g: Game, l: GiantState, depth = 6): number {
  const got = haul(g, l, depth)
  l.metal += got
  Object.assign(l, after(l, depth))
  l.dredges++
  return got
}

/** Metal that drifts in by itself. */
export const drift = (g: Game, l: GiantState) => (0.0065 / HOUR) * 0.12 * (1 + 0.25 * l.up.wind) * g.stat('local') * g.stat('g.dredge') * (supply(g, l) / 2.2) ** 0.55

export type Buy = number | UpId
export const cost = (l: GiantState, b: Buy) => (typeof b === 'number' ? 25 * 2.6 ** b * 1.5 ** l.shell[b] : UPS[b].base * UPS[b].grow ** l.up[b])
export function forSale(g: Game, l: GiantState): Buy[] {
  const n = shells(g)
  return [...Array(n).keys(), ...UP_IDS.filter((u) => n >= (UPS[u].shells ?? 0) && l.up[u] < (UPS[u].max ?? Infinity))]
}
export function buy(l: GiantState, b: Buy): boolean {
  const c = cost(l, b)
  if (l.metal < c || (typeof b === 'string' && l.up[b] >= (UPS[b].max ?? Infinity))) return false
  l.metal -= c
  if (typeof b === 'number') l.shell[b]++
  else l.up[b]++
  if (b === 'pulse') l.pulse = 8
  return true
}
/** What one more level does to the output, once settled. */
export function better(g: Game, l: GiantState, b: Buy): number {
  if (b === 'opacity') return 1.06
  const now = light(g, l, settled(g, l).burnt)
  const next: GiantState = typeof b === 'number' ? { ...l, shell: l.shell.map((x, k) => (k === b ? x + 1 : x)) } : { ...l, up: { ...l.up, [b]: l.up[b] + 1 } }
  return light(g, next, settled(g, next).burnt) / now
}

/** Even sharing: every point goes to the shell with the least room for what reaches it. */
export function share(g: Game, l: GiantState): number[] {
  const n = shells(g)
  const p = [0, 0, 0, 0, 0, 0]
  // Less gets through to each deeper shell, so it needs less room.
  const w = p.map((_, k) => (EASE[k] * LEVEL ** l.shell[k]) / 0.72 ** k)
  for (let i = points(g); i > 0; i--) {
    let low = 0
    for (let k = 1; k < n; k++) if (w[k] * p[k] ** 0.7 < w[low] * p[low] ** 0.7) low = k
    p[low]++
  }
  return p
}
export const balancing = (g: Game, l: GiantState) => g.has('g.balance') && !l.hand

/** One step of the chain, solved for where it ends up, so any length is stable. */
function step(g: Game, l: GiantState, dt: number, c: number[], s: number) {
  let f = first(c[0], s)
  let iron = f * SINK
  for (let k = 1; k < 6; k++) {
    const into = f * (1 - SINK)
    const got = into * caught(c[k], into)
    const a = l.ash[k - 1] + dt * got
    l.bed[k - 1] += dt * (into - got)
    if (c[k] > 0) {
      const lie = c[k] * LIE
      const b = lie - a + dt * c[k]
      // The larger root of x² + bx − a·lie, written to keep its digits.
      const q = Math.sqrt(b * b + 4 * a * lie)
      const x = b > 0 ? (2 * a * lie) / (b + q) : (q - b) / 2
      f = Math.max(0, (a - x) / dt)
      l.ash[k - 1] = x
    } else {
      l.ash[k - 1] = a
      f = 0
    }
    iron += f * (k < 5 ? SINK : 1)
  }
  l.ash[5] += iron * dt
  l.metal += drift(g, l) * dt
  l.calm += dt
  l.age += dt
}

export const giantEngine: Engine<GiantState> = {
  init: () => ({
    ash: [3000, 0, 0, 0, 0, 900],
    bed: [4000, 9000, 0, 0, 0, 0],
    p: [3, 3, 0, 0, 0, 0],
    shell: [0, 0, 0, 0, 0, 0],
    up: { mixing: 0, opacity: 0, convection: 0, wind: 0, pulse: 0 },
    metal: 0,
    calm: 4 * HOUR,
    age: 0,
    dredges: 0,
    hand: false,
    pulse: 0,
  }),
  tick(g, l, dt) {
    if (!(dt > 0)) return
    while (spare(g, l) < 0) l.p[l.p.indexOf(Math.max(...l.p))]--
    if (balancing(g, l)) l.p = share(g, l)
    const c = room(g, l)
    const n = Math.max(1, Math.ceil(dt / 400))
    for (let i = 0; i < n; i++) {
      step(g, l, dt / n, c, supply(g, l))
      if (l.up.pulse && l.pulse > 0 && l.calm >= l.pulse * HOUR) dredge(g, l)
    }
  },
  // Left entirely alone, an old star still shines.
  output: (g, l) => Math.max(1, light(g, l, flow(g, l).burnt) * lift(g, l) * mood(g, l)),
  bot(g, l) {
    l.hand = true
    if (l.calm >= 7.5 * HOUR) dredge(g, l)
    for (let i = 0; i < 24; i++) {
      // The most growth for the price; Metal and wind pay later, so they are judged by feel.
      let best: Buy = 0
      let top = 0
      for (const b of forSale(g, l)) {
        const c = cost(l, b)
        const v = (b === 'convection' ? 0.03 : b === 'wind' ? 0.03 : b === 'pulse' ? 0.25 : Math.log(better(g, l, b)) + 0.004) / c
        if (v > top) { top = v; best = b }
      }
      if (!buy(l, best)) break
    }
    const n = shells(g)
    for (let free = spare(g, l); free > 0; free--) {
      const q = share(g, l)
      let k = 0
      for (let j = 1; j < n; j++) if (q[j] - l.p[j] > q[k] - l.p[k]) k = j
      l.p[k]++
    }
    let best = light(g, l, settled(g, l).burnt)
    for (let a = 0; a < n; a++)
      for (let b = 0; b < n; b++) {
        if (a === b || l.p[a] < 1) continue
        l.p[a]--
        l.p[b]++
        const v = light(g, l, settled(g, l).burnt)
        if (v > best * 1.0001) best = v
        else {
          l.p[a]++
          l.p[b]--
        }
      }
  },
  material: { name: 'Metal', amount: (l) => l.metal, rate: drift },
}
