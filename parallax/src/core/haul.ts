import type { FlagName, StatName } from '../data/stats'
import { FLAGS, STATS } from '../data/stats'
import { parse, type Effect } from './effects'
import { mult, num, pct } from './format'
import { CON, type Game } from './game'

/** Everything that one press of "Light all I can" brought. */
export interface Haul {
  /** Each star, in the order it was reached, with how many times it was lit or brightened. */
  stars: { id: string; n: number }[]
  /** Constellations it finished. */
  cons: string[]
  /** New abilities. */
  flags: FlagName[]
  /** Numbers that changed, as label and change. */
  stats: { label: string; change: string }[]
}

/** Light or brighten every star within reach, cheapest first. */
export function lightAll(g: Game): Haul {
  const flags = (Object.keys(FLAGS) as FlagName[]).filter((f) => !g.has(f))
  const stats = (Object.keys(STATS) as StatName[]).map((k) => [k, g.stat(k)] as const)
  const had = new Set(g.finished)
  const got = new Map<string, number>()
  for (let k = 0; k < 400; k++) {
    const id = g.affordable().sort((a, b) => g.cost(a) - g.cost(b))[0]
    if (!id || !g.buy(id)) break
    got.set(id, (got.get(id) ?? 0) + 1)
  }
  const cons = g.finished.filter((c) => !had.has(c))
  // What came in whole steps is shown as a count; the rest as a multiple.
  const stepped = new Set<StatName>()
  const scaled = new Set<StatName>()
  const note = (list: Effect[]) => list.forEach((e) => 'stat' in e && (e.op === '+' ? stepped : scaled).add(e.stat))
  for (const id of got.keys()) note(parse(CON[id.split('.')[0]].fx[+id.split('.')[1]]).options[g.s.choice[id] ?? 0])
  for (const c of cons) note(parse(CON[c].bonus).options[0])
  return {
    stars: [...got].map(([id, n]) => ({ id, n })),
    cons,
    flags: flags.filter((f) => g.has(f)),
    stats: stats
      .filter(([k, was]) => Math.abs(g.stat(k) - was) > Math.abs(was) * 0.005)
      .map(([k, was]) => {
        const d = STATS[k] as { label: string; u?: string }
        const now = g.stat(k)
        const show = (n: number) => (d.u === '%' ? pct(n) : num(n))
        return { label: d.label, change: was === 0 || (stepped.has(k) && !scaled.has(k)) ? `${show(was)} → ${show(now)}` : mult(now / was) }
      }),
  }
}
