/**
 * Checks the prices by letting different kinds of people play a year.
 *   npm run pacing            four players, first life
 *   npm run pacing -- lives   how long later lives take
 *   npm run pacing -- opening the half hour at the paddle, before it plays itself
 * Each looks in a few times a day, buys the cheapest star in reach, tends the
 * engine, takes comets, plays by hand for a while at some level of skill, and
 * runs the time saved while away from one star to the next.
 */
import { pathToFileURL } from 'node:url'
import { DARK_STARS } from '../src/data/constellations'
import { dreamBot } from '../src/core/bots'
import { Game } from '../src/core/game'
import { jump } from '../src/core/jump'
import { fresh } from '../src/core/save'
import { CourtBot, CourtSim } from '../src/phases/court/sim'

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
  const tend = () => {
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
      tend()
    }
    while (g.s.saved > 0) {
      g.spend(Math.min(g.s.saved, 43200))
      tend()
    }
    g.checkFirsts()
    if (g.canFall) break
  }
  return { began, wait, bought, end: (clock - start) / 864e5, fell: g.canFall, energy: g.s.total }
}

/** The first three phases by hand, with a few seconds lost to every look at the sky. Times are in seconds. */
export function opening(keen: boolean, seed = 7, look = 6) {
  const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647)
  const g = new Game(fresh(0))
  let clock = 0
  g.now = () => clock * 1000
  const sim = new CourtSim(g, rnd)
  const bot = new CourtBot(sim, 0.6, rnd, keen)
  const began: Record<number, number> = {}
  const dt = 1 / 60
  let mote = 0
  let figure = 0
  let looked = 0
  let lit = 0
  let wait = 0
  g.on((e) => {
    if (e.type === 'phase') began[e.to] = clock
    if (e.type === 'constellation') figure ||= clock
  })
  while (g.s.phase < 4 && clock < 3 * 3600) {
    clock += dt
    sim.phase = g.s.phase
    bot.update(dt)
    sim.update(dt)
    for (const e of sim.events) {
      if ((e.type === 'hit' || e.type === 'score') && e.e) g.hit(e.e, 9)
      if (e.type === 'mote') mote ||= clock
    }
    sim.events.length = 0
    if (g.s.phase === 1 && (g.s.count.hits ?? 0) >= 10) g.enter(2)
    if (clock - looked < 15 || !(g.affordable().length || (g.gate()?.ready && g.s.energy >= g.gate()!.cost))) continue
    clock += look
    looked = clock
    if (g.openGate()) continue
    for (let next; (next = g.affordable().sort((a, b) => g.cost(a) - g.cost(b))[0]); ) {
      g.buy(next)
      if (lit) wait = Math.max(wait, clock - lit)
      lit = clock
    }
  }
  return { began, figure, mote, wait, stars: g.starCount, won: g.s.count.won ?? 0, lost: g.s.count.lost ?? 0, best: g.s.count.bestRally ?? 0 }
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
  if (process.argv[2] === 'opening') {
    const m = (s: number) => (s / 60).toFixed(1)
    for (const keen of [false, true])
      for (const seed of [7, 19, 101]) {
        const r = opening(keen, seed)
        console.log(`${keen ? 'Reads the ball  ' : 'Follows the ball'}  Court ${m(r.began[2])} min, first mote ${m(r.mote)}, first constellation ${m(r.figure)}, Rally ${m(r.began[3])}, plays itself ${m(r.began[4])}; ${r.stars} stars, longest wait ${m(r.wait)}; points ${r.won}:${r.lost}, best rally ${r.best}`)
      }
  } else if (process.argv[2] === 'lives') {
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
