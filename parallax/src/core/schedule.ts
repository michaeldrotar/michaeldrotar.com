import { CONSTELLATIONS } from '../data/constellations'
import { parse } from './effects'

export interface Due { id: string; f: number }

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
  return out.map((o, i) => ({ id: o.id, f: ((i + 1) / (out.length + 1.5)) ** (phase === 2 ? 1.6 : 1.25) }))
}
