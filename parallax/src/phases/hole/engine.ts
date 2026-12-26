import { parse, type Effect } from '../../core/effects'
import { CON, type Game } from '../../core/game'
import type { Engine } from '../../core/types'
import type { StatName } from '../../data/stats'

/**
 * The Black Hole: an orbit you choose the depth of. Deeper, the world outside
 * runs faster and the hole gives up more of its spin, but the tide pulls you
 * apart. Radii are in units of the horizon's own radius.
 */
export type Part = 'tether' | 'lens' | 'disc' | 'jet' | 'clock'

export const PARTS: Record<Part, { name: string; text: string }> = {
  tether: { name: 'Tether', text: 'Resists the tide so you can orbit deeper.' },
  lens: { name: 'Lens', text: 'Gathers bent light. Best beside the bright ring.' },
  disc: { name: 'Disc', text: 'Raises output at any depth and strengthens the tide.' },
  jet: { name: 'Jet', text: 'Draws more spin out of the hole.' },
  clock: { name: 'Clock', text: 'Stretches time most in deep orbits.' },
}
export const PART_IDS = Object.keys(PARTS) as Part[]

export interface HoleState {
  spin: number
  level: Record<Part, number>
  /** Orbit radius. */
  r: number
  /** 0 to 1: how far the tide has worn the orbit down. */
  strain: number
  /** Let the orbit hold itself, once it can. */
  hold: boolean
  /** What the held orbit is for. */
  aim: 'light' | 'spin'
  /** How full the disc is, 0 to 1. */
  fill: number
  /** Let the disc go by itself when it is full. */
  loose: boolean
  /** The flare burning now: its strength and the seconds it has left. */
  flare: { k: number; left: number }
}

/** The farthest orbit, and the ring where light itself goes round. */
export const FAR = 4
export const RING = 1.5
/** Seconds for the tide to wear an orbit down, or for it to recover. */
const WEAR = 2400
/** Seconds for the disc to fill, and for a flare to burn. */
const FILL = 6 * 3600
export const BURN = 3600
/** A flare that goes off by itself is wasted a little. */
export const LOOSE = 0.65
const START = 2.8

const GROW: Record<Part, number> = { tether: 1.17, lens: 1.18, disc: 1.2, jet: 1.2, clock: 1.19 }
const FIRST: Record<Part, number> = { tether: 1, lens: 1.6, disc: 2.5, jet: 1.2, clock: 2 }
const UNIT = 2e7

export const partCost = (l: HoleState, p: Part) => UNIT * FIRST[p] * GROW[p] ** l.level[p]

/** Everything the stars and the hole itself decide, read once. */
export interface Env { dilation: number; reach: number; tide: number; spin: number; extra: Record<Exclude<Part, 'tether'>, number> }
export const env = (g: Game): Env => ({
  dilation: own(g, 'h.dilation'),
  reach: reach(g),
  tide: own(g, 'h.tide'),
  spin: own(g, 'local') * Math.sqrt(g.s.mass),
  extra: { lens: own(g, 'h.lens'), disc: own(g, 'h.disc'), jet: own(g, 'h.jet'), clock: own(g, 'h.clock') },
})

interface Eaten { add: Record<string, number>; mul: Record<string, number>; flags: Set<string> }
let memo = { stars: null as unknown, n: -1, v: null as unknown as Eaten }
/**
 * What the swallowed stars used to do. Whatever shaped the hole stays in it, so
 * feeding it never undoes what was built here.
 */
function eaten(g: Game): Eaten {
  const s = g.s
  if (memo.stars === s.stars && memo.n === s.swallowed.length) return memo.v
  const v: Eaten = { add: {}, mul: {}, flags: new Set() }
  const take = (list: Effect[], rank: number) => {
    for (const e of list) {
      if ('flag' in e) v.flags.add(e.flag)
      else if (e.per) continue
      else if (e.op === '+') v.add[e.stat] = (v.add[e.stat] ?? 0) + e.v * rank
      else v.mul[e.stat] = (v.mul[e.stat] ?? 1) * e.v ** rank
    }
  }
  for (const id of s.swallowed) {
    const c = CON[id]
    let whole = true
    c.fx.forEach((fx, i) => {
      const rank = s.stars[`${id}.${i}`] ?? 0
      if (rank) take(parse(fx).options[s.choice[`${id}.${i}`] ?? 0], rank)
      else whole = false
    })
    if (whole) take(parse(c.bonus).options[0], 1)
  }
  memo = { stars: s.stars, n: s.swallowed.length, v }
  return v
}
/** A stat as the hole has it: from the stars still lit and from those it ate. */
export const own = (g: Game, k: StatName) => (g.stat(k) + (eaten(g).add[k] ?? 0)) * (eaten(g).mul[k] ?? 1)

/** The deepest orbit within reach. */
export const reach = (g: Game) => 1 + 0.6 / own(g, 'h.depth') ** 2

export interface Look { stretch: number; load: number; strain: number; out: number; spin: number }

/** What an orbit at `r` is worth. `strain` is where the wear settles; `out` and `spin` leave it out. */
export function look(e: Env, v: Record<Part, number>, r: number, burning = 0): Look {
  const { lens, disc, jet, clock } = e.extra
  const gap = r - 1
  const d = Math.sqrt(r / gap)
  const stretch = 1 + (d - 1) * e.dilation * 1.03 ** (v.clock + clock)
  const load = (3 * d * d * 1.014 ** v.disc) / (r * r * r * e.tide * 1.027 ** v.tether * (1 + burning))
  // The lens looks at the ring of light: from much higher or lower it sees less of it.
  const off = Math.log(gap / (RING - 1))
  const see = 0.5 + 0.5 / (1 + 0.35 * off * off)
  return {
    stretch,
    load,
    strain: (load * load) / (1 + load * load),
    out: stretch * 1.032 ** ((v.lens + lens) * see) * 1.026 ** (v.disc + disc),
    spin: e.spin * 1.072 ** (v.jet + jet) * (0.4 + 1 / gap ** 1.2),
  }
}
const KEEP = 0.92
/** Share of output and spin left after the wear. */
export const kept = (strain: number) => 1 - KEEP * strain

/** Steady output or spin at `r`, wear included. */
export const worth = (e: Env, v: Record<Part, number>, r: number, aim: 'light' | 'spin') => {
  const x = look(e, v, r)
  return (aim === 'light' ? x.out : x.spin) * kept(x.strain)
}

const at = (deepest: number, u: number) => 1 + (FAR - 1) ** (1 - u) * (deepest - 1) ** u
/** Slider position, 0 far out to 1 as deep as can be reached. */
export const toDepth = (e: Env, r: number) => Math.min(1, Math.max(0, Math.log((r - 1) / (FAR - 1)) / Math.log((e.reach - 1) / (FAR - 1))))
export const fromDepth = (e: Env, u: number) => at(e.reach, u)

/** The orbit worth most in the long run. */
export function best(e: Env, v: Record<Part, number>, aim: 'light' | 'spin'): number {
  let u = 0
  let top = -1
  for (let i = 0; i <= 24; i++) {
    const w = worth(e, v, at(e.reach, i / 24), aim)
    if (w > top) { top = w; u = i / 24 }
  }
  for (let step = 1 / 48; step > 0.002; step /= 2)
    for (const k of [u - step, u + step]) {
      if (k < 0 || k > 1) continue
      const w = worth(e, v, at(e.reach, k), aim)
      if (w > top) { top = w; u = k }
    }
  return at(e.reach, u)
}

/** The orbit has learned to hold itself. */
export const canHold = (g: Game) => g.has('h.orbit') || eaten(g).flags.has('h.orbit')
export const holds = (g: Game, l: HoleState) => l.hold && canHold(g)

const ZERO: Record<Part, number> = { tether: 0, lens: 0, disc: 0, jet: 0, clock: 0 }
const PLAIN: Env = { dilation: 1, reach: 1.6, tide: 1, spin: 1, extra: { lens: 0, disc: 0, jet: 0, clock: 0 } }
const BASE = worth(PLAIN, ZERO, START, 'light')

/** Spin per second at this moment. */
export function spinRate(g: Game, l: HoleState): number {
  return look(env(g), l.level, l.r).spin * kept(l.strain)
}

/** A half-full disc gives much less than half. */
const release = (fill: number) => fill ** 1.6
/** Hours of spin a flare brings, and how much it lifts output. */
export const flareHours = (g: Game, l: HoleState, fill = l.fill) => own(g, 'h.flare') * 2.5 * release(fill) * (1 + 0.004 * l.level.disc)
export const flareLift = (g: Game, k: number) => 1 + 0.6 * k * own(g, 'h.flare')

export function flare(g: Game, l: HoleState, weak = 1): number {
  if (l.fill < 0.05) return 0
  const got = spinRate(g, l) * flareHours(g, l) * 3600 * weak
  l.spin = Math.min(1e60, l.spin + got)
  l.flare = { k: release(l.fill) * weak, left: BURN }
  l.fill = 0
  return got
}

export function buy(l: HoleState, p: Part): boolean {
  const c = partCost(l, p)
  if (l.spin < c) return false
  l.spin -= c
  l.level[p]++
  return true
}

/** What one more level would do to steady output, spin and wear. */
export function preview(g: Game, l: HoleState, p: Part) {
  const e = env(g)
  const v = { ...l.level, [p]: l.level[p] + 1 }
  const held = holds(g, l)
  const from = held ? best(e, l.level, l.aim) : l.r
  const to = held ? best(e, v, l.aim) : l.r
  return {
    out: worth(e, v, to, 'light') / worth(e, l.level, from, 'light'),
    spin: worth(e, v, to, 'spin') / worth(e, l.level, from, 'spin'),
  }
}

export const holeEngine: Engine<HoleState> = {
  init: () => ({
    spin: 0, level: { ...ZERO }, r: START, strain: look(PLAIN, ZERO, START).strain,
    hold: true, aim: 'light', fill: 0, loose: false, flare: { k: 0, left: 0 },
  }),
  tick(g, l, dt) {
    const e = env(g)
    if (holds(g, l)) {
      const to = best(e, l.level, l.aim)
      l.r = to + (l.r - to) * Math.exp(-dt / 300)
    }
    l.r = Math.min(FAR, Math.max(e.reach, l.r))
    // Go from one event to the next, so that hours at once and frames agree.
    for (let guard = 0; dt > 1e-9 && guard < 100; guard++) {
      let h = dt
      const burning = l.flare.left > 0
      if (burning) h = Math.min(h, l.flare.left)
      const full = (1 - l.fill) * FILL
      if (l.loose) h = Math.min(h, Math.max(full, 1e-6))
      const x = look(e, l.level, l.r, burning ? l.flare.k : 0)
      const k = Math.exp(-h / WEAR)
      const mean = x.strain + ((l.strain - x.strain) * (1 - k) * WEAR) / h
      l.spin = Math.min(1e60, l.spin + x.spin * kept(mean) * h)
      l.strain = x.strain + (l.strain - x.strain) * k
      l.fill = Math.min(1, l.fill + h / FILL)
      if (burning) l.flare.left = Math.max(0, l.flare.left - h)
      if (l.loose && l.fill > 0.9999) flare(g, l, LOOSE)
      dt -= h
    }
  },
  output(g, l) {
    const lift = l.flare.left > 0 ? flareLift(g, l.flare.k) : 1
    return (look(env(g), l.level, l.r).out * kept(l.strain) * lift) / BASE
  },
  bot(g, l) {
    const e = env(g)
    if (l.fill >= 1) flare(g, l)
    for (let n = 0; n < 60; n++) {
      let pick: Part | null = null
      let top = 0
      const now = worth(e, l.level, best(e, l.level, 'light'), 'light')
      for (const p of PART_IDS) {
        const c = partCost(l, p)
        if (c > l.spin) continue
        const v = { ...l.level, [p]: l.level[p] + 1 }
        const r = best(e, v, 'light')
        // Spin is worth having too, because it buys the rest.
        const gain = Math.log(worth(e, v, r, 'light') / now) + (p === 'jet' ? 0.05 : 0)
        if (gain / c > top) { top = gain / c; pick = p }
      }
      if (!pick) break
      buy(l, pick)
    }
    if (!holds(g, l)) l.r = best(e, l.level, 'light')
  },
  material: { name: 'Spin', amount: (l) => l.spin, rate: spinRate },
}
