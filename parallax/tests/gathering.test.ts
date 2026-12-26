import { describe, expect, it } from 'vitest'
import { Game } from '../src/core/game'
import { fresh } from '../src/core/save'
import { buy, collapse, fall, gain, gatheringEngine as engine, kinds, pack, price, quote, type GatheringState } from '../src/phases/gathering/engine'
import { GatherSim, radius, RIM, type GatherEvent } from '../src/phases/gathering/sim'

function setup(stars: Record<string, number> = {}) {
  const s = fresh(0)
  s.phase = 6
  s.stars = stars
  const g = new Game(s)
  g.now = () => 0
  return { g, l: engine.init() as GatheringState }
}
const river = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`Eri.${i}`, 1]))
/** Repeatable numbers in place of chance. */
const rng = (a = 1) => () => ((a = (a * 16807) % 2147483647) - 1) / 2147483646

describe('the cloud', () => {
  it('gathers the same dust in one long step as in many short ones', () => {
    const a = setup()
    const b = setup()
    engine.tick(a.g, a.l, 3600)
    for (let i = 0; i < 36000; i++) engine.tick(b.g, b.l, 0.1)
    expect(b.l.dust / a.l.dust).toBeCloseTo(1, 2)
    expect(b.l.own[1] / a.l.own[1]).toBeCloseTo(1, 2)
  })

  it('charges what it quotes, and more for the next', () => {
    const { g, l } = setup()
    l.dust = 1e6
    const first = price(g, l, 0)
    const q = quote(g, l, 0, 3)
    expect(buy(g, l, 0, 3)).toBe(3)
    expect(l.dust).toBeCloseTo(1e6 - q.cost)
    expect(price(g, l, 0)).toBeGreaterThan(first)
    l.dust = 0
    expect(buy(g, l, 0, 1)).toBe(0)
    l.dust = 1e50
    expect(buy(g, l, kinds(g), 1)).toBe(0)
  })

  it('trades dust and matter for lasting output when it collapses', () => {
    const { g, l } = setup()
    for (let i = 0; i < 12; i++) {
      engine.tick(g, l, 1800)
      buy(g, l, 0, 100)
    }
    const before = engine.output(g, l)
    const due = gain(g, l)
    expect(due).toBeGreaterThan(0)
    expect(collapse(g, l)).toBe(due)
    expect(l.density).toBe(due)
    expect([l.dust, l.bought[0]]).toEqual([0, 0])
    expect(engine.output(g, l)).toBeGreaterThan(before)
    // Doing it again at once is worth nothing.
    expect(gain(g, l)).toBe(0)
  })

  it('makes spin a choice between speed and density', () => {
    const { g } = setup()
    expect(fall(g, 0)).toBeGreaterThan(fall(g, 1))
    expect(pack(g, 1)).toBeGreaterThan(pack(g, 0))
  })

  it('buys and collapses by itself once the stars allow it, unless told not to', () => {
    const stars = { ...river(7), 'Tau.6': 1 }
    const on = setup(stars)
    const off = setup(stars)
    off.l.autoBuy = off.l.autoCollapse = false
    const plain = setup()
    for (const x of [on, off, plain]) for (let i = 0; i < 96; i++) engine.tick(x.g, x.l, 3600)
    expect(on.l.collapses).toBeGreaterThan(1)
    expect([off.l.collapses, off.l.bought[0]]).toEqual([0, 0])
    expect([plain.l.collapses, plain.l.bought[0]]).toEqual([0, 0])
  })

  it('stays finite with every multiplier far beyond a first life', () => {
    const { g, l } = setup()
    const real = g.stat.bind(g)
    g.stat = (n) => (n.startsWith('a.') || n === 'local' ? (n === 'a.tiers' ? 8 : n === 'a.auto' ? 8 : n === 'a.cost' ? 0.01 : 1e6) : real(n))
    for (let i = 0; i < 300; i++) {
      engine.bot(g, l)
      engine.tick(g, l, 3600)
    }
    for (const v of [l.dust, l.density, l.peak, ...l.own, engine.output(g, l)]) expect(Number.isFinite(v) && v < 1e60).toBe(true)
    expect(JSON.parse(JSON.stringify(l))).toEqual(l)
  })
})

describe('the merge game', () => {
  const run = (s: GatherSim, sec: number) => {
    const out: GatherEvent[] = []
    for (let i = 0; i < sec * 60; i++) {
      s.update(1 / 60)
      out.push(...s.events.splice(0))
    }
    return out
  }

  it('turns two alike into one of the next size, and leaves others be', () => {
    const s = new GatherSim({ rng: rng() })
    s.add(40, 0, 2)
    s.add(62, 0, 2)
    s.add(-50, 0, 5)
    const merges = run(s, 3).filter((e) => e.type === 'merge')
    expect(merges).toHaveLength(1)
    expect(s.orbs.map((o) => o.size).sort()).toEqual([3, 5])
  })

  it('comes to rest without orbs inside one another or the core', () => {
    const s = new GatherSim({ rng: rng(7) })
    for (let i = 0; i < 24; i++) s.add(Math.cos(i * 2.4) * (30 + i * 2.6), Math.sin(i * 2.4) * (30 + i * 2.6), i % 6)
    s.turn = 0
    run(s, 8)
    const at = s.orbs.map((o) => [o.x, o.y])
    run(s, 1)
    s.orbs.forEach((a, i) => {
      expect(Math.hypot(a.x - at[i][0], a.y - at[i][1])).toBeLessThan(0.8)
      expect(Math.hypot(a.x, a.y)).toBeGreaterThan(s.base + a.r - 0.5)
      for (const b of s.orbs.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(a.r + b.r - 0.8)
    })
  })

  it('shows where a drop will touch', () => {
    const s = new GatherSim({ rng: rng() })
    s.turn = 0
    const o = s.add(0, -30, 4)
    run(s, 2)
    const { hit, d } = s.sight(-Math.PI / 2, radius(0))
    expect(hit).toBe(o)
    expect(d).toBeCloseTo(s.base + 2 * o.r + radius(0), 0)
    expect(s.sight(Math.PI / 2, radius(0)).hit).toBeNull()
  })

  it('falls into the core when it outgrows the rim, pays for it, and starts afresh', () => {
    const s = new GatherSim({ rng: rng(3) })
    const core = s.base
    for (let i = 0; i < 9; i++) s.add(0, -(20 + i * 22), [7, 3, 7, 4, 7, 5, 7, 6, 8][i])
    for (let i = 0; i < 60; i++) s.add(Math.cos(i) * (40 + i), Math.sin(i) * (40 + i), 5 + (i % 4))
    const all = run(s, 12)
    const paid = all.find((e) => e.type === 'fall')
    expect(paid && 'sec' in paid && paid.sec).toBeGreaterThan(0)
    expect(all.some((e) => e.type === 'fallen')).toBe(true)
    expect(s.base).toBeGreaterThan(core)
    expect(RIM).toBeGreaterThan(s.base)
  })

  it('swaps once for each drop', () => {
    const s = new GatherSim({ rng: rng(5) })
    const first = s.next
    expect(s.swap()).toBe(true)
    expect(s.held).toBe(first)
    expect(s.swap()).toBe(false)
    s.release(0)
    expect(s.swap()).toBe(true)
    expect(s.next).toBe(first)
  })
})
