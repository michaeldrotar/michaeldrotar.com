/**
 * Lives through one phase and prints how its engine grows.
 *   npm run engine -- 5
 * Columns: day, engine output with the upkeep bot, output if nobody touches it, material held and per second.
 */
import { CONSTELLATIONS } from '../src/data/constellations'
import { Game, PRICES } from '../src/core/game'
import { fresh } from '../src/core/save'
import { schedule } from '../src/core/schedule'
import type { PhaseId } from '../src/core/types'

const p = +(process.argv[2] ?? 5) as PhaseId
const T = PRICES[0].end[p] - PRICES[0].end[p - 1]
const PLAY = 1.28

export function live(mode: 'bot' | 'idle' | 'lazy', steps = 3000) {
  const s = fresh(0)
  s.phase = p
  for (let q = 2; q < p; q++) for (const d of schedule(q)) s.stars[d.id] = (s.stars[d.id] ?? 0) + 1
  const g = new Game(s)
  let clock = 0
  g.now = () => clock * 1000
  const due = schedule(p)
  const food = p === 10 ? CONSTELLATIONS.filter((c) => !c.dream && c.phase < 10).map((c) => c.id) : []
  const { e, l } = g.engine()!
  const out: number[][] = []
  let i = 0
  for (let k = 0; k <= steps; k++) {
    const f = k / steps
    clock = f * T
    // 'lazy' looks in three times a day; 'idle' never does.
    if (mode === 'bot' || (mode === 'lazy' && k % Math.max(1, Math.round(steps / (T / 28800))) === 0)) e.bot(g, l)
    while (i < due.length && f >= due[i].f) { s.stars[due[i].id] = g.rank(due[i].id) + 1; i++ }
    while (food.length && f >= 0.06 + (s.swallowed.length / 34) * 0.82) { s.energy = 1e299; g.swallow(food.shift()!) }
    if (k % 8 === 0) g.touch()
    if (k % (steps / 20) === 0) out.push([(f * T) / 86400, e.output(g, l), e.material?.amount(l) ?? 0, e.material?.rate(g, l) ?? 0])
    e.tick(g, l, (T / steps) * PLAY)
    s.phaseTau += (T / steps) * PLAY
  }
  return out
}
const t0 = performance.now()
const a = live('bot')
const ms = performance.now() - t0
const b = live('idle')
const c = live('lazy')
const fine = live('bot', 12000)
const x = (n: number) => n.toExponential(1).padStart(9)
console.log('    day      bot 3×a day     never  material       /s')
a.forEach((r, i) => console.log(r[0].toFixed(1).padStart(7), x(r[1]), x(c[i][1]), x(b[i][1]), x(r[2]), x(r[3])))
console.log(`step size: 4× finer steps change the final output by ×${(fine.at(-1)![1] / a.at(-1)![1]).toFixed(2)} (want 0.7 to 1.4)`)
console.log(`${ms.toFixed(0)} ms for the phase`)
