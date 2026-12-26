/**
 * Checks that the sky offers real choices.
 *   npm run choices -- 5
 * At several moments of a phase, buys each star within reach and compares the
 * engine's output with not buying it: at once, and after a tenth of the phase.
 * No star should stand far above the others for long.
 */
import { CON, PRICES, type Game } from '../src/core/game'
import { describe, parse } from '../src/core/effects'
import { jump } from '../src/core/jump'
import type { PhaseId } from '../src/core/types'

const p = +(process.argv[2] ?? 5) as PhaseId
const T = (PRICES[0].end[p] - PRICES[0].end[p - 1]) * 1.28

/** Output now and later, with everything tended by the bot. */
function live(g: Game): [number, number] {
  const { e, l } = g.engine()!
  const was = structuredClone(l)
  const tend = () => { for (let i = 0; i < 3; i++) e.bot(g, l) }
  const worth = () => g.stat('energy') * e.output(g, l)
  g.touch()
  tend()
  const now = worth()
  for (let i = 0; i < 40; i++) { e.tick(g, l, T / 400); tend() }
  const later = worth()
  g.s.local[p] = was
  return [now, later]
}

for (const f of [0.05, 0.25, 0.5, 0.75]) {
  const g = jump(p, f, 0)
  const open = Object.values(CON).filter((c) => c.phase === p && !c.dream).flatMap((c) => c.fx.map((_, i) => `${c.id}.${i}`)).filter((id) => {
    const [con, i] = id.split('.')
    return ['lit', 'open'].includes(g.starState(con, +i)!) && !g.maxed(id)
  })
  const [a, b] = live(g)
  const rows = open.map((id) => {
    const rank = g.rank(id)
    g.s.stars[id] = rank + 1
    const [x, y] = live(g)
    if (rank) g.s.stars[id] = rank
    else delete g.s.stars[id]
    const [con, i] = id.split('.')
    return { id, now: x / a - 1, later: y / b - 1, text: parse(CON[con].fx[+i]).options.map((o) => o.map((e) => describe(e)).join(', ')).join(' or ') }
  })
  console.log(`\n${Math.round(f * 100)}% of the way`)
  const pct = (n: number) => `${n >= 0 ? '+' : ''}${(n * 100).toFixed(0)}%`.padStart(7)
  for (const r of rows.sort((x, y) => y.later - x.later)) console.log(`${pct(r.now)} ${pct(r.later)}  ${r.id.padEnd(7)} ${r.text}`)
}
