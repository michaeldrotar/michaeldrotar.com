/**
 * Checks the prices by letting different kinds of people play a year.
 *   npm run pacing            four players, first life
 *   npm run pacing -- lives   how long later lives take
 * Each looks in a few times a day, buys the cheapest star in reach, tends the
 * engine, takes comets, and plays by hand for a while at some level of skill.
 */
import { pathToFileURL } from 'node:url'
import { DARK_STARS } from '../src/data/constellations'
import { dreamBot } from '../src/core/bots'
import { Game } from '../src/core/game'
import { jump } from '../src/core/jump'

export interface Player { name: string; visits: number; minutes: number; skill: number }
export const PLAYERS: Player[] = [
  { name: 'Looks in twice a day, never plays', visits: 2, minutes: 0, skill: 0 },
  { name: 'Three visits, 20 min of play', visits: 3, minutes: 20, skill: 20 },
  { name: 'Five visits, an hour of play', visits: 5, minutes: 60, skill: 18 },
  { name: 'Weekends only, two hours', visits: 2 / 7, minutes: 120 / 2, skill: 18 },
]

/** Live from phase 4 until the fall. Returns the day each phase began, and the longest wait between stars per phase. */
export function live(g: Game, p: Player, limit = 700, care = 1) {
  const start = g.now()
  let clock = start
  g.now = () => clock
  g.s.last = clock
  const began: Record<number, number> = {}
  const wait: Record<number, number> = {}
  let bought = 0
  let lastBuy = clock
  g.on((e) => e.type === 'phase' && (began[e.to] = (clock - start) / 864e5))
  const gap = 864e5 / p.visits
  while ((clock - start) / 864e5 < limit) {
    clock += gap
    g.away(clock)
    while (g.s.comet.n > 0) g.takeComet('leap')
    // Play in ten slices, tending as they go.
    const secs = (p.minutes * 60) / p.visits
    for (let k = 0; k < 10; k++) {
      if (secs) {
        const pay = (secs / 10) * p.skill
        const n = Math.max(1, Math.ceil(pay / 600))
        for (let i = 0; i < n; i++) {
          g.playRate = 0
          g.reward(pay / n)
        }
      }
      if (care) dreamBot(g, care)
      const x = g.engine()!
      for (let i = 0; i < 3; i++) x.e.bot(g, x.l)
      g.touch()
      let any = true
      while (any) {
        any = false
        if (g.openGate()) { any = true; lastBuy = clock }
        const next = g.affordable().sort((a, b) => g.cost(a) - g.cost(b))[0]
        if (next && g.buy(next)) {
          bought++
          wait[g.s.phase] = Math.max(wait[g.s.phase] ?? 0, (clock - lastBuy) / 864e5)
          lastBuy = clock
          any = true
        }
        if (g.s.phase === 10) for (const id of g.edible()) if (g.swallow(id)) { any = true; lastBuy = clock; break }
      }
    }
    g.checkFirsts()
    if (g.canFall) break
  }
  return { began, wait, bought, end: (clock - start) / 864e5, fell: g.canFall, energy: g.s.total }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const begin = (dark: string[] = [], echoTotal = 0, cycle = 1) => {
    const g = jump(4, 0.001, 0)
    g.s.energy = 0
    g.s.last = 0
    g.s.comet = { n: 0, next: 0, seen: 0 }
    Object.assign(g.s, { dark, echoTotal, cycle })
    g.touch()
    return g
  }
  if (process.argv[2] === 'lives') {
    // With `careless`, the player never touches what later lives add.
    const care = process.argv[3] === 'careless' ? 0 : 1
    let echoes = 0
    const dark: string[] = []
    let total = 0
    let bank = 0
    for (let c = 1; c <= 5; c++) {
      const g = begin([...dark], echoes, c)
      const r = live(g, PLAYERS[1], 400, care)
      total += r.end
      const got = g.echoGain()
      echoes += got
      bank += got
      for (const d of DARK_STARS) if (!dark.includes(d.id) && bank >= d.cost) { bank -= d.cost; dark.push(d.id) }
      console.log(`life ${c}: ${r.end.toFixed(0)} days, +${got} echoes, dark stars after: ${dark.length}, total so far ${total.toFixed(0)} days, ${r.bought} stars, energy ${r.energy.toExponential(1)}`)
    }
  } else
    for (const p of process.argv[2] ? [PLAYERS[+process.argv[2]]] : PLAYERS) {
      const r = live(begin(), p)
      console.log(`${p.name}\n  phases begin on day ${Object.entries(r.began).map(([k, v]) => `${k}: ${v.toFixed(1)}`).join('  ')}  ${r.fell ? 'falls' : 'still going on'} day ${r.end.toFixed(0)}\n  longest wait for a star (days) ${Object.entries(r.wait).map(([k, v]) => `${k}: ${v.toFixed(1)}`).join('  ')}`)
    }
}
