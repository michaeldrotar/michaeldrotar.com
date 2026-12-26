import type { Game } from '../../core/game'
import type { Engine } from '../../core/types'

/**
 * The Gathering: a chain of kinds of matter, each making the one below it, down
 * to dust. Now and then the whole cloud falls in on itself. The dust is lost
 * and the density it leaves makes every later cloud faster and the core hotter.
 */
export interface Kind { name: string; one: string; base: number; ratio: number; rate: number; color: [number, number, number] }

const k = (name: string, one: string, base: number, ratio: number, rate: number, color: Kind['color']): Kind => ({ name, one, base, ratio, rate, color })
export const KINDS: Kind[] = [
  k('Grains', 'grain', 1e4, 1.8, 1, [0.5, 0.42, 0.62]),
  k('Pebbles', 'pebble', 5e5, 2.05, 0.02, [0.55, 0.33, 0.28]),
  k('Boulders', 'boulder', 3e7, 2.35, 0.006, [0.75, 0.3, 0.14]),
  k('Moons', 'moon', 2e9, 2.75, 0.0025, [1, 0.38, 0.12]),
  k('Worlds', 'world', 2e11, 3.25, 0.001, [1, 0.5, 0.14]),
  k('Giants', 'giant', 1e13, 3.9, 0.0004, [1, 0.64, 0.2]),
  k('Embers', 'ember', 1e15, 4.7, 0.00015, [1, 0.78, 0.36]),
  k('Failed suns', 'failed sun', 1e17, 5.8, 0.00006, [1, 0.92, 0.7]),
]

export interface GatheringState {
  dust: number
  /** Dust gathered since the last collapse. */
  got: number
  /** The most dust any one cloud has gathered. */
  peak: number
  /** How many there are of each kind, and how many of those were bought. */
  own: number[]
  bought: number[]
  density: number
  /** Seconds since the last collapse. */
  age: number
  /** 0 falls faster, 1 packs tighter. The cloud turns slowly towards `want`. */
  spin: number
  want: number
  /** The kind the shepherds are driving. */
  herd: number
  /** Best density per second this cloud has reached. */
  best: number
  /** Pace over this cloud's life, one sample every `every` seconds. */
  trail: number[]
  every: number
  autoBuy: boolean
  autoCollapse: boolean
  /** Collapse by itself once the pace falls to this share of its best. */
  patience: number
  collapses: number
  last: { gain: number; age: number } | null
}

/** Every `BATCH` bought makes that kind work `STEP` times as fast. */
export const BATCH = 10
const STEP = 1.7
const HERD = 3
/** What automatic buying may spend at once, so that dust can still be saved. */
const SHARE = 0.15
/** Seconds a cloud needs to settle, and to turn. */
const SETTLE = 4 * 3600
const TURN = 3600
/** Nothing real comes near this; it only keeps later lives finite. */
const MOST = 1e55

export const kinds = (g: Game) => Math.max(1, Math.min(KINDS.length, Math.floor(g.stat('a.tiers'))))
export const autoKinds = (g: Game) => Math.min(kinds(g), Math.floor(g.stat('a.auto')))
/** What spin does: everything falls faster at one end, a collapse leaves more at the other. */
export const fall = (g: Game, spin: number) => 1 + 3 * (1 - spin) * g.stat('a.fall')
export const pack = (g: Game, spin: number) => 1 + 1.6 * spin * g.stat('a.pack')
/** How much faster each ten bought makes a kind, and how much the chosen kind gains. */
export const step = (g: Game) => 1 + (STEP - 1) * g.stat('a.step')
export const herding = (g: Game) => HERD * g.stat('a.herd')
/** Density makes every kind work faster. */
export const drive = (density: number) => (1 + density) ** 0.12

export const price = (g: Game, l: GatheringState, i: number) => KINDS[i].base * KINDS[i].ratio ** l.bought[i] * g.stat('a.cost')

/** How many of a kind the dust would buy, up to `n`, and what they cost together. */
export function quote(g: Game, l: GatheringState, i: number, n: number, dust = l.dust): { n: number; cost: number } {
  const r = KINDS[i].ratio
  const p = price(g, l, i)
  const can = Math.max(0, Math.floor(Math.log(1 + (dust * (r - 1)) / p) / Math.log(r) + 1e-9))
  const take = Math.min(n, can)
  return { n: take, cost: (p * (r ** take - 1)) / (r - 1) }
}

export function buy(g: Game, l: GatheringState, i: number, n: number, dust = l.dust): number {
  if (i >= kinds(g)) return 0
  const q = quote(g, l, i, n, dust)
  if (q.n < 1) return 0
  l.dust = Math.max(0, l.dust - q.cost)
  l.bought[i] += q.n
  l.own[i] += q.n
  return q.n
}

/** What one of a kind makes each second, of the kind below. */
export function power(g: Game, l: GatheringState, i: number, herd = l.herd): number {
  const tier = g.stat('a.tier')
  return (
    KINDS[i].rate *
    step(g) ** Math.floor(l.bought[i] / BATCH) *
    tier * (i ? 1 : g.stat('local')) *
    fall(g, l.spin) *
    drive(l.density) *
    (herd === i ? herding(g) : 1)
  )
}

/** Density a collapse would leave, for `got` dust in a cloud of this age. */
export function gain(g: Game, l: GatheringState): number {
  const depth = Math.max(0, Math.log10(1 + l.got) - 5) / 4
  // A young cloud has not settled: most of it would blow away again.
  return g.stat('a.density') * pack(g, l.spin) * depth ** 5 * (l.age / (l.age + SETTLE * g.stat('a.settle')))
}
/** Density per second so far, if it collapsed now. Rises, then falls: the top is the moment. */
export const pace = (g: Game, l: GatheringState) => (l.age > 0 ? gain(g, l) / l.age : 0)

export function heat(g: Game, density: number, peak: number): number {
  return g.stat('a.core') * (1 + density / 300) ** 0.85 * (1 + (Math.log10(1 + peak) / 20) * g.stat('a.peak'))
}

function clear(g: Game | null, l: GatheringState) {
  // A little of every kind stays behind, so that the next cloud can start.
  const n = g ? kinds(g) : 3
  l.dust = l.got = l.age = l.best = 0
  l.trail = []
  l.every = 240
  l.own = KINDS.map((_, i) => (i < n ? Math.floor(g ? g.stat('a.seed') : 1) : 0))
  l.bought = KINDS.map(() => 0)
}

export function collapse(g: Game, l: GatheringState): number {
  const d = gain(g, l)
  if (!(d > 0)) return 0
  l.density = Math.min(MOST, l.density + d)
  l.last = { gain: d, age: l.age }
  l.collapses++
  clear(g, l)
  return d
}

/** Advance with nothing bought. Exact for the chain, whatever the length. */
function flow(g: Game, l: GatheringState, h: number) {
  const n = kinds(g)
  l.spin = l.want + (l.spin - l.want) * Math.exp(-h / TURN)
  const p = KINDS.map((_, i) => (i < n ? power(g, l, i) : 0))
  for (let i = -1; i < n; i++) {
    let sum = 0
    let term = 1
    for (let j = i + 1; j < n; j++) {
      term *= (p[j] * h) / (j - i)
      sum += l.own[j] * term
    }
    if (i < 0) {
      l.dust = Math.min(MOST, l.dust + sum)
      l.got = Math.min(MOST, l.got + sum)
    } else l.own[i] = Math.min(MOST, l.own[i] + sum)
  }
  l.age += h
  if (l.got > l.peak) l.peak = l.got
  const now = pace(g, l)
  l.best = Math.max(l.best, now)
  while (l.age >= l.trail.length * l.every) {
    l.trail.push(now)
    if (l.trail.length < 64) continue
    l.trail = l.trail.filter((_, i) => i % 2 === 0)
    l.every *= 2
  }
}

export const gatheringEngine: Engine<GatheringState> = {
  init() {
    const l: GatheringState = {
      dust: 0, got: 0, peak: 0, own: [], bought: [], density: 0, age: 0, spin: 0.5, want: 0.5, herd: 0, best: 0, trail: [], every: 240,
      autoBuy: true, autoCollapse: true, patience: 0.95, collapses: 0, last: null,
    }
    clear(null, l)
    return l
  },
  tick(g, l, dt) {
    if (!(dt > 0)) return
    const n = kinds(g)
    // A kind that has just been found joins the cloud at once.
    for (let i = 0; i < n; i++) if (l.own[i] < 1) l.own[i] = 1
    const auto = l.autoBuy ? autoKinds(g) : 0
    const falls = l.autoCollapse && g.has('a.autoCollapse')
    const steps = Math.min(60, Math.ceil(dt / 90))
    for (let s = 0; s < steps; s++) {
      flow(g, l, dt / steps)
      for (let i = 0; i < auto; i++) buy(g, l, i, 1000, l.dust * SHARE)
      if (falls && ripe(g, l, l.patience)) collapse(g, l)
    }
  },
  output: (g, l) => heat(g, l.density, l.peak),
  bot(g, l) {
    if (ripe(g, l, 0.97)) collapse(g, l)
    for (let i = kinds(g) - 1; i >= 0; i--) buy(g, l, i, 1000)
  },
  material: {
    name: 'Dust',
    amount: (l) => l.dust,
    rate: (g, l) => l.own[0] * power(g, l, 0),
  },
}

/** Past its best moment, by as much as `patience` allows. */
export function ripe(g: Game, l: GatheringState, patience: number) {
  return l.age > 1800 && l.best > 0 && pace(g, l) < l.best * patience
}
