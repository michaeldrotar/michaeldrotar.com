import { CONSTELLATIONS } from '../data/constellations'
import { parse } from './effects'

export interface Due { id: string; f: number }

/** How long a star is saved for beside the others: something new costs more, a small help less. So there is always both to choose from. */
const EFFORT: Record<string, number> = { active: 0.6, comet: 0.6, comets: 0.6, gift: 0.6, 'r.shield': 0.5, 'a.drop': 0.5, 'n.brush': 0.5, 'g.breath': 0.5, pull: 0.5, spark: 0.5 }
export function effort(fx: string): number {
  const { options } = parse(fx)
  if (options.length > 1) return 1.6
  return Math.max(...options[0].map((e) => ('flag' in e ? 1.8 : e.op === '+' && Number.isInteger(e.v) ? 2 : EFFORT[e.stat] ?? 1)))
}

/** The order and moments (0 to 1) in which the reference player lights a phase's stars. */
export function schedule(phase: number): Due[] {
  const out: Due[] = []
  for (const c of CONSTELLATIONS) {
    if (c.dream || c.phase !== phase) continue
    const n = c.fx.length
    // The very first constellation is finished soon, to show what one is worth.
    const last = c.id === 'Lyr' ? 0.3 : Math.min(0.97, c.at + 0.55 + n * 0.02)
    c.fx.forEach((fx, i) => {
      const r = parse(fx).ranks
      for (let k = 0; k < r; k++)
        out.push({ id: `${c.id}.${i}`, f: c.at + (last - c.at) * Math.min(1, (i + k * Math.max(2, n * 0.18)) / Math.max(1, n - 1)) })
    })
  }
  out.sort((a, b) => a.f - b.f)
  // Spread evenly, a little quicker at the start of a phase, and much quicker at the start of the game.
  const work = out.map((o) => (phase < 4 ? 1 : effort(CONSTELLATIONS.find((c) => c.id === o.id.split('.')[0])!.fx[+o.id.split('.')[1]])))
  const all = work.reduce((a, b) => a + b, 0) * (1 + 1.5 / out.length)
  let done = 0
  return out.map((o, i) => ({ id: o.id, f: ((done += work[i]) / all) ** (phase === 2 ? 1.6 : 1.25) }))
}
