import type { Game } from '../../core/game'
import type { Engine } from '../../core/types'
import type { FlagName, StatName } from '../../data/stats'

/**
 * The Reactor: a ring of modules holding a swarm of balls. Energy grows with
 * the square of their speed, pressure with the cube of the drive, so there is
 * always a best setting, and it moves whenever anything on the ring does.
 */
export type Mod = 'paddle' | 'accel' | 'splitter' | 'collector' | 'damper' | 'capacitor' | 'resonator'

export const MODS: Record<Mod, { name: string; flag?: FlagName; text: string; level: string; color: [number, number, number] }> = {
  paddle: { name: 'Paddle', text: 'Holds the balls in.', level: 'containment', color: [0.25, 0.7, 1] },
  accel: { name: 'Accelerator', text: 'Makes every ball faster. Weaker beside another accelerator.', level: 'ball speed', color: [1, 0.3, 0.45] },
  splitter: { name: 'Splitter', flag: 'r.splitter', text: 'Adds balls and raises pressure.', level: 'extra balls', color: [0.46, 0.36, 1] },
  collector: { name: 'Collector', flag: 'r.collector', text: 'Boosts both neighbours’ energy. Best beside accelerators.', level: 'yield', color: [1, 0.8, 0.3] },
  damper: { name: 'Damper', flag: 'r.damper', text: 'Strengthens the paddles beside it.', level: 'bracing', color: [0.2, 0.9, 0.62] },
  capacitor: { name: 'Capacitor', flag: 'r.capacitor', text: 'Recovers lost energy so you can drive the ring harder.', level: 'recovery', color: [0.85, 0.42, 1] },
  resonator: { name: 'Resonator', flag: 'r.resonator', text: 'Copies the opposite module. More resonators share the effect.', level: 'echo', color: [0.8, 0.88, 1] },
}
export const MOD_IDS = Object.keys(MODS) as Mod[]

export interface ReactorState {
  ring: (Mod | null)[]
  level: Partial<Record<Mod, number>>
  /** 0 to 1, as set by hand. */
  drive: number
  /** Let the governor set the drive, once there is one. */
  gov: boolean
  flux: number
}

/** What a hit on each kind of segment is worth before collectors. */
const WORTH: Record<Mod, number> = { paddle: 1, accel: 1.6, splitter: 1.3, collector: 0.4, damper: 0.5, capacitor: 0.8, resonator: 0 }
const FIRST_COST: Record<Mod, number> = { paddle: 300, accel: 400, splitter: 700, collector: 900, damper: 700, capacitor: 1100, resonator: 1600 }
/** How sharply containment gives way. */
const EDGE = 2.5

export const slots = (g: Game) => Math.min(16, Math.floor(g.stat('r.slots')))
export const known = (g: Game) => MOD_IDS.filter((m) => !MODS[m].flag || g.has(MODS[m].flag!))
export const across = (i: number, n: number) => (i + Math.floor(n / 2)) % n
export const levelCost = (g: Game, l: ReactorState, m: Mod) => FIRST_COST[m] * 1.42 ** (l.level[m] ?? 0) * g.stat('r.cost')
/** Stars that strengthen one kind of module. */
const STARS: Partial<Record<Mod, StatName>> = { accel: 'r.accel', splitter: 'r.split', collector: 'r.collect', damper: 'r.damp', capacitor: 'r.back', resonator: 'r.echo' }
/** How strong a kind of module is at a level. */
export const power = (level = 0) => 1.05 ** Math.min(level, 200)

export interface Ring {
  balls: number
  speed: number
  /** Containment. */
  hold: number
  /** How much of what escapes comes back. */
  back: number
  /** Worth of each segment, collectors included. */
  worth: number[]
}

/** What the modules add up to, whatever the drive. */
export function survey(g: Game, l: ReactorState): Ring {
  const n = slots(g)
  const lv = (m: Mod) => power(l.level[m]) * (STARS[m] ? g.stat(STARS[m]) : 1)
  const echoes = l.ring.slice(0, n).filter((m) => m === 'resonator').length
  const kind: (Mod | null)[] = []
  const amt: number[] = []
  for (let i = 0; i < n; i++) {
    let m = l.ring[i] ?? null
    let k = 1
    if (m === 'resonator') {
      m = l.ring[across(i, n)] ?? null
      if (m === 'resonator') m = null
      k = (0.9 * lv('resonator')) / echoes ** 0.8
    }
    kind.push(m)
    amt.push(m ? k * lv(m) : 0)
  }
  const beside = (i: number, m: Mod) => {
    const a = (i + n - 1) % n
    const b = (i + 1) % n
    return (kind[a] === m ? amt[a] : 0) + (kind[b] === m ? amt[b] : 0)
  }
  const count = (i: number, m: Mod) => +(kind[(i + n - 1) % n] === m) + +(kind[(i + 1) % n] === m)
  const match = g.stat('r.across')
  const r: Ring = { balls: 0, speed: 1, hold: 0.6, back: 0, worth: [] }
  let split = 1
  for (let i = 0; i < n; i++) {
    const m = kind[i]
    if (m === 'paddle') r.hold += amt[i] * (1 + 0.8 * beside(i, 'damper'))
    if (m === 'accel') r.speed += (0.6 * amt[i]) / (1 + 0.5 * count(i, 'accel'))
    if (m === 'splitter') split += 0.7 * amt[i]
    if (m === 'capacitor') r.back += 0.9 * amt[i]
    r.worth.push((m ? WORTH[m] : 0.3) * (1 + 0.7 * beside(i, 'collector')) * (m && kind[across(i, n)] === m ? match : 1))
  }
  // Each further capacitor finds less left to catch.
  r.back = (3 * r.back) / (3 + r.back)
  r.hold *= g.stat('r.paddle')
  r.speed *= g.stat('r.speed')
  r.balls = g.stat('r.balls') * split
  return r
}

const load = (r: Ring) => (1.4 * r.balls * r.speed) / r.hold
/** Fraction of the balls kept in at a drive. */
export const contained = (r: Ring, drive: number) => 1 / (1 + (load(r) * drive ** 3) ** EDGE)

/** Energy at a drive, on the scale of `output`. */
export function yieldAt(r: Ring, drive: number): number {
  const f = contained(r, drive)
  const worth = r.worth.reduce((a, b) => a + b, 0)
  return (0.08 * r.balls * (r.speed * drive) ** 2 * worth * f * (1 + r.back * (1 - f))) ** 0.6
}

/** The best drive for a ring. The best pressure depends only on `back`, so this is cheap. */
export function bestDrive(r: Ring): number {
  // Where the slope of log(energy) over log(pressure ^ EDGE) crosses zero.
  const gain = 2 / (3 * EDGE)
  let lo = 0
  let hi = 60
  for (let i = 0; i < 36; i++) {
    const u = (lo + hi) / 2
    const f = 1 / (1 + u)
    const slope = gain - u * f + (r.back * u * f * f) / (1 + r.back * (1 - f))
    if (slope > 0) lo = u
    else hi = u
  }
  return Math.min(1, (lo ** (1 / EDGE) / load(r)) ** (1 / 3))
}

export const governed = (g: Game, l: ReactorState) => l.gov && g.has('r.governor')
export const driveOf = (g: Game, l: ReactorState, r = survey(g, l)) => (governed(g, l) ? bestDrive(r) : l.drive)
/** Output with the drive at its best: what a layout is really worth. */
export const potential = (g: Game, l: ReactorState) => {
  const r = survey(g, l)
  return yieldAt(r, bestDrive(r))
}

/** How much `potential` would change with a module on a segment, or one more level of a kind. */
export function ifPlaced(g: Game, l: ReactorState, i: number, m: Mod | null): number {
  const ring = l.ring.slice()
  ring[i] = m
  return potential(g, { ...l, ring }) / potential(g, l)
}
export function ifSwapped(g: Game, l: ReactorState, i: number, j: number): number {
  const ring = l.ring.slice()
  ring[i] = l.ring[j] ?? null
  ring[j] = l.ring[i] ?? null
  return potential(g, { ...l, ring }) / potential(g, l)
}
export const ifLevelled = (g: Game, l: ReactorState, m: Mod) => potential(g, { ...l, level: { ...l.level, [m]: (l.level[m] ?? 0) + 1 } }) / potential(g, l)

export function levelUp(g: Game, l: ReactorState, m: Mod): boolean {
  const c = levelCost(g, l, m)
  if (l.flux < c) return false
  l.flux -= c
  l.level[m] = (l.level[m] ?? 0) + 1
  return true
}

export const reactorEngine: Engine<ReactorState> = {
  init: () => ({ ring: ['paddle', 'accel', 'paddle', null, 'accel', null], level: {}, drive: 0.5, gov: true, flux: 350 }),
  tick(g, l, dt) {
    l.flux = Math.min(1e60, l.flux + dt * reactorEngine.material!.rate(g, l))
    const n = slots(g)
    while (l.ring.length < n) l.ring.push(null)
  },
  output(g, l) {
    const r = survey(g, l)
    return yieldAt(r, driveOf(g, l, r))
  },
  bot(g, l) {
    // Level whatever is cheapest, improve one segment at a time, then set the drive.
    const opts = known(g)
    for (let k = 0; k < 40; k++) {
      let m = opts[0]
      for (const x of opts) if (levelCost(g, l, x) < levelCost(g, l, m)) m = x
      if (!levelUp(g, l, m)) break
    }
    let best = potential(g, l)
    for (let i = 0; i < slots(g); i++)
      for (const m of opts) {
        const was = l.ring[i] ?? null
        if (was === m) continue
        l.ring[i] = m
        const t = potential(g, l)
        if (t > best * 1.0001) best = t
        else l.ring[i] = was
      }
    l.drive = bestDrive(survey(g, l))
  },
  material: {
    name: 'Flux',
    amount: (l) => l.flux,
    rate: (g, l) => (0.03 + 0.006 * Object.values(l.level).reduce((a, b) => a + b, 0)) * g.stat('local'),
  },
}
