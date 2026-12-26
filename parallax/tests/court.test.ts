import { describe, expect, it } from 'vitest'
import { opening } from '../scripts/pacing'
import { Game } from '../src/core/game'
import { jump } from '../src/core/jump'
import { fresh } from '../src/core/save'
import type { PhaseId } from '../src/core/types'
import { CourtBot, CourtSim, FACE } from '../src/phases/court/sim'

/** Someone who simply follows the ball, for a while. */
function watch(g: Game, minutes = 20) {
  let seed = 5
  const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647)
  g.s.count = { hits: 100 }
  const sim = new CourtSim(g, rnd)
  const bot = new CourtBot(sim, 0, rnd, false)
  const volleys: number[] = []
  const serves: { u: number; to: number }[] = []
  /** How far each shot would land from the middle of the paddle that waits for it. */
  const shots: number[] = []
  let last = 0
  let otherTired = false
  let missed = 0
  for (let t = 0; t < minutes * 60; t += 1 / 60) {
    if (g.s.phase < 4) bot.update(1 / 60)
    sim.update(1 / 60)
    if (sim.rally < last) volleys.push(last)
    last = sim.rally
    otherTired ||= sim.other.tired
    for (const e of sim.events) {
      if (e.type === 'serve') serves.push({ u: sim.balls.at(-1)!.u, to: Math.sign(sim.balls.at(-1)!.du) })
      if (e.type === 'hit') shots.push(Math.abs(sim.land(e.ball, e.mine ? FACE : -FACE).v - (e.mine ? sim.other : sim.me).v))
      if (e.type === 'miss' || e.type === 'score') missed++
    }
    sim.events.length = 0
  }
  // A volley that nobody has ended counts as far as it got.
  volleys.push(last)
  const { won = 0, lost = 0, motes = 0 } = g.s.count
  return { won, lost, motes, missed, serves, shots, otherTired, volley: volleys.reduce((a, b) => a + b, 0) / Math.max(1, volleys.length) }
}
const newcomer = () => {
  const g = new Game(fresh(0))
  g.s.phase = 2
  g.touch()
  return g
}

describe('the court', () => {
  it('lets a casual player win more than they lose, but not everything', () => {
    for (const g of [newcomer(), jump(2, 0.3, 0), jump(2, 0.7, 0)]) {
      const { won, lost, otherTired } = watch(g)
      expect(won / (won + lost)).toBeGreaterThan(0.52)
      expect(lost).toBeGreaterThan(5)
      expect(otherTired).toBe(true)
    }
  })

  it('serves from the middle, to each side in turn', () => {
    const { serves } = watch(newcomer(), 5)
    expect(serves.length).toBeGreaterThan(5)
    serves.forEach((s, i) => {
      expect(s.u).toBe(0)
      if (i) expect(s.to).toBe(-serves[i - 1].to)
    })
  })

  it('grows from trading points into long volleys', () => {
    const lengths = [newcomer(), jump(2, 0.95, 0), jump(3, 0.7, 0)].map((g) => watch(g).volley)
    expect(lengths[0]).toBeLessThan(8)
    expect(lengths[1]).toBeGreaterThan(lengths[0] * 1.5)
    expect(lengths[2]).toBeGreaterThan(lengths[1] * 2)
  })

  it('stops keeping score in the Rally', () => {
    expect(watch(jump(3, 0, 0), 5)).toMatchObject({ won: 0, lost: 0 })
  })

  it('has motes to find before the Rally', () => {
    expect(watch(jump(2, 0.4, 0), 5).motes).toBeGreaterThan(2)
  })

  it('never settles into a straight line, however good the aim', () => {
    for (const p of [3, 4] as PhaseId[]) {
      const { shots } = watch(jump(p, 1, 0), 5)
      expect(shots.length).toBeGreaterThan(50)
      expect(shots.filter((d) => d > 0.1).length / shots.length, `phase ${p}`).toBeGreaterThan(0.95)
    }
  })

  it('is kept going by the paddles alone from the Loop on', () => {
    expect(watch(jump(4, 0.1, 0), 10).missed).toBe(0)
  })
})

describe('the opening', () => {
  it('takes a casual player to a constellation in minutes, and to automation in about half an hour', () => {
    const r = opening(false)
    expect(r.figure / 60).toBeLessThan(6)
    expect(r.mote / 60).toBeLessThan(6)
    expect(r.began[3] / 60).toBeLessThan(14)
    expect(r.began[4] / 60).toBeGreaterThan(18)
    expect(r.began[4] / 60).toBeLessThan(35)
    expect(r.wait / 60).toBeLessThan(3)
  }, 20000)
})

it('still lets balls past a magnetic paddle that does not move', () => {
  const g = jump(3, 1)
  g.touch()
  let seed = 7
  const sim = new CourtSim(g, () => (seed = (seed * 48271) % 2147483647) / 2147483647)
  let hits = 0
  let misses = 0
  for (let t = 0; t < 600; t += 1 / 60) {
    sim.target = 0
    sim.update(1 / 60)
    for (const e of sim.events) {
      if (e.type === 'hit' && e.mine) hits++
      if (e.type === 'miss') misses++
    }
    sim.events.length = 0
  }
  expect(misses / (hits + misses)).toBeGreaterThan(0.25)
})

it('draws a ball towards a magnetic paddle', () => {
  const land = (magnet: boolean) => {
    const g = jump(3, 0)
    if (magnet) for (let i = 0; i < 2; i++) g.s.stars[`Aql.${i}`] = 1
    g.touch()
    const sim = new CourtSim(g, () => 0.5)
    while (!sim.balls.length) sim.update(1 / 60)
    const [b] = sim.balls
    Object.assign(b, { u: -0.2, v: 0.35, du: -1, dv: 0, wait: 0 })
    for (let t = 0; t < 5 && b.u > -FACE + 0.06; t += 1 / 60) sim.update(1 / 60)
    return Math.abs(b.v - sim.me.v)
  }
  expect(land(true)).toBeLessThan(land(false) - 0.03)
})

it('plays on while the player looks away, and costs them nothing', () => {
  const g = jump(3, 0.3)
  g.touch()
  const sim = new CourtSim(g, () => 0.5)
  while (!sim.balls.length) sim.update(1 / 60)
  sim.rally = 40
  sim.away = true
  sim.me.v = sim.target = 0
  Object.assign(sim.balls[0], { u: -0.2, v: 0, du: -1, dv: 0, wait: 0 })
  while (sim.balls[0].du < 0) sim.update(1 / 60)
  expect(sim.rally).toBe(41)
  const slip = () => {
    sim.balls.length = 1
    Object.assign(sim.balls[0], { u: -0.9, v: 0.45, du: -1, dv: 0, speed: 0.6, wait: 0 })
    sim.me.v = sim.target = -0.4
  }
  const wait = () => { for (let t = 0; t < 0.5; t += 1 / 60) sim.update(1 / 60) }
  slip()
  wait()
  expect(sim.rally).toBe(40)
  while (!sim.balls.length) sim.update(1 / 60)
  // Looking back just as a ball slips by is forgiven too; the next one is not.
  slip()
  sim.away = false
  wait()
  expect(sim.rally).toBe(40)
  while (!sim.balls.length) sim.update(1 / 60)
  slip()
  wait()
  expect(sim.rally).toBeLessThan(40)
})

it('has the Other grow to match the player once they are partners', () => {
  const halves = (p: PhaseId, f: number) => {
    const sim = new CourtSim(jump(p, f, 0), () => 0.5)
    sim.update(1 / 60)
    return [sim.me.half, sim.other.half]
  }
  for (const f of [0, 0.5, 1]) for (const p of [3, 4] as PhaseId[]) expect(halves(p, f)[1]).toBeCloseTo(halves(p, f)[0])
  const [me, other] = halves(2, 0.9)
  expect(other).toBeLessThan(me)
})

it('earns more in the Loop with more balls in play', () => {
  const rate = (phaseTau: number) => {
    const g = jump(4, 0)
    g.s.phaseTau = phaseTau
    g.touch()
    return g.rate() - g.s.legacy
  }
  expect(rate(40000)).toBeGreaterThan(rate(0) * 1.2)
})

it('keeps the extra ball that Aquila gives in the Loop', () => {
  const balls = (aquila: boolean) => {
    const g = jump(4, 0)
    g.s.phaseTau = 0
    if (!aquila) delete g.s.stars['Aql.7']
    else for (let i = 0; i < 8; i++) g.s.stars[`Aql.${i}`] ??= 1
    g.touch()
    const sim = new CourtSim(g, () => 0.5)
    for (let t = 0; t < 30; t += 1 / 60) sim.update(1 / 60)
    return sim.balls.length
  }
  expect([balls(false), balls(true)]).toEqual([2, 3])
})
