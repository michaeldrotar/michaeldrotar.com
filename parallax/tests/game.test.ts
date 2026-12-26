import { beforeEach, describe, expect, it } from 'vitest'
import { dreamBot } from '../src/core/bots'
import { parse } from '../src/core/effects'
import { Game, PRICES, SKY } from '../src/core/game'
import { jump } from '../src/core/jump'
import { decode, encode, fresh, load, store } from '../src/core/save'
import type { PhaseId } from '../src/core/types'
import { CONSTELLATIONS, DARK_STARS, GATES } from '../src/data/constellations'

const HOUR = 3600e3
/** A game with its own clock. */
function at(phase: PhaseId, f = 0.5) {
  const g = jump(phase, f, 0)
  let clock = 0
  g.now = () => clock
  return { g, wait: (ms: number) => g.away((clock += ms)), set: (ms: number) => (clock = ms) }
}
/** Spend all the saved time without buying anything. Returns the energy it made. */
function spendAll(g: Game) {
  const e = g.s.energy
  while (g.s.saved > 0) g.spend(g.s.saved)
  return g.s.energy - e
}
const finish = (g: Game, con: string) => {
  CONSTELLATIONS.find((c) => c.id === con)!.fx.forEach((_, i) => (g.s.stars[`${con}.${i}`] = 1))
  g.touch()
}

describe('the sky', () => {
  it('has a star for every effect, all of them joined up', () => {
    for (const c of CONSTELLATIONS) {
      const { stars, edges } = SKY[c.id]
      expect(stars.length, c.id).toBe(c.fx.length)
      const seen = new Set([0])
      for (let k = 0; k < stars.length; k++) for (const [a, b] of edges) if (seen.has(a) || seen.has(b)) seen.add(a).add(b)
      expect(seen.size, c.id).toBe(stars.length)
    }
  })

  it('has a price for every star and gate in every life', () => {
    PRICES.forEach((p, life) => {
      for (const c of CONSTELLATIONS)
        c.fx.forEach((f, i) => {
          for (let r = 0; r < parse(f).ranks; r++) expect(p.cost[`${c.id}.${i}`]?.[r], `life ${life + 1} ${c.id}.${i} rank ${r}`).toBeGreaterThan(0)
        })
      for (const g of GATES) expect(p.gate[g.to], `life ${life + 1} gate ${g.to}`).toBeGreaterThan(0)
    })
  })

  it('opens the first star only once the ball has been met', () => {
    const g = new Game(fresh(0))
    g.s.energy = 1e6
    expect(g.buy('Lyr.0')).toBe(false)
    g.s.count.hits = 4
    expect(g.starState('Lyr', 0)).toBe('open')
    expect(g.buy('Lyr.0')).toBe(true)
    expect(g.stat('speed')).toBeGreaterThan(new Game(fresh(0)).stat('speed'))
  })

  it('charges for a star, and rewards a finished constellation', () => {
    const { g } = at(2, 0)
    g.s.energy = 1e9
    const told: string[] = []
    g.on((e) => e.type === 'constellation' && told.push(e.id))
    for (let i = 0; i < 6; i++) {
      const before = g.s.energy
      const cost = g.cost(`Lyr.${i}`)
      if (g.maxed(`Lyr.${i}`)) continue
      expect(g.buy(`Lyr.${i}`), `Lyr.${i}`).toBe(true)
      expect(g.s.energy).toBeCloseTo(before - cost, 3)
    }
    expect(told).toEqual(['Lyr'])
  })
})

describe('time', () => {
  it('saves all time away, and earns as much from it as staying would have', () => {
    for (let p = 4 as PhaseId; p <= 10; p++) {
      const { g, wait } = at(p)
      const e = g.s.energy
      wait(24 * HOUR)
      expect(g.s.energy, `phase ${p}`).toBe(e)
      expect(g.s.saved, `phase ${p}`).toBe(24 * 3600)
      const here = at(p).g
      for (let i = 0; i < 24 * 30; i++) here.tick(120)
      const got = spendAll(g)
      expect(got / (here.s.energy - e), `phase ${p}`).toBeGreaterThan(0.8)
      expect(got / (here.s.energy - e), `phase ${p}`).toBeLessThan(1.25)
    }
  })

  it('stops spending saved time when a new star is within reach, and keeps the rest', () => {
    const { g, wait } = at(5)
    g.s.energy = 0
    wait(30 * 24 * HOUR)
    const before = g.s.saved
    expect(g.affordable()).toEqual([])
    expect(g.spend(before)).toBe(true)
    expect(g.affordable().length).toBeGreaterThan(0)
    expect(g.s.saved).toBeGreaterThan(0)
    expect(g.s.saved).toBeLessThan(before)
  })

  it('makes more of a week when stars are lit along the way', () => {
    const total = (stops: boolean) => {
      const { g, wait } = at(5)
      wait(7 * 24 * HOUR)
      while (g.s.saved > 0) {
        g.spend(g.s.saved)
        while (stops && g.affordable().some((id) => g.buy(id)));
      }
      return g.s.total
    }
    expect(total(true)).toBeGreaterThan(total(false) * 1.2)
  })

  it('lets a moment away simply pass', () => {
    const { g, wait } = at(5)
    expect(wait(60e3).energy).toBeGreaterThan(0)
    expect(g.s.saved).toBe(0)
  })

  it('does not stretch a gift over saved time', () => {
    const plain = at(5)
    plain.wait(HOUR)
    const gifted = at(5)
    gifted.wait(HOUR)
    gifted.g.s.gifts = [{ id: 'rush', until: 2 * HOUR }]
    expect(spendAll(gifted.g)).toBeCloseTo(spendAll(plain.g))
  })

  it('never earns when the clock goes backwards', () => {
    const { g, set } = at(5)
    set(-5 * HOUR)
    const e = g.s.energy
    g.away()
    expect(g.s.energy).toBe(e)
  })

  it('forgives a clock that was wrong', () => {
    const { g, set } = at(6)
    g.s.dark = ['memory', 'tides']
    set(365 * 24 * HOUR)
    g.holdTide(1)
    set(0)
    g.away()
    g.tick(1.1)
    set(10 * HOUR)
    expect(g.holdTide(-1)).toBe(true)
  })

  it('makes an hour of good play worth about a day', () => {
    const idle = at(5)
    idle.wait(24 * HOUR)
    const day = spendAll(idle.g)
    const { g } = at(5)
    const e = g.s.energy
    for (let i = 0; i < 3600; i += 10) {
      g.playRate = 0
      g.reward(200)
    }
    expect((g.s.energy - e) / day).toBeGreaterThan(0.6)
    expect((g.s.energy - e) / day).toBeLessThan(2.5)
  })

  it('keeps comets for eight hours and pays what the gift says', () => {
    const { g, wait } = at(5)
    g.s.comet = { n: 0, next: 8 * HOUR, seen: 0 }
    wait(HOUR)
    expect(g.s.comet.n).toBe(0)
    wait(8 * HOUR)
    expect(g.s.comet.n).toBeGreaterThan(0)
    const e = g.s.energy
    expect(g.takeComet('leap')).toBe(true)
    expect(g.s.energy).toBeGreaterThan(e)
  })
})

it('spends saved time on the star the player chose, past cheaper ones', () => {
  const { g, wait } = at(5)
  g.s.energy = 0
  wait(60 * 24 * HOUR)
  const dear = Math.max(...g.goals().filter((x) => x.kind === 'star').map((x) => x.cost))
  expect(g.spend(g.s.saved, dear)).toBe(true)
  expect(g.s.energy).toBeGreaterThanOrEqual(dear)
  expect(g.affordable().length).toBeGreaterThan(1)
})

it('offers a first star that four hits always pay for', () => {
  for (const [life] of PRICES.entries()) {
    const g = new Game({ ...fresh(0), cycle: life + 1 })
    g.s.count.hits = 4
    g.s.energy = 1
    expect(g.canBuy('Lyr.0')).toBe(true)
  }
})

describe('gates', () => {
  it('open for a finished constellation and enough energy, then start the next phase', () => {
    for (const from of [2, 3, 4, 5, 6, 7, 8, 9] as PhaseId[]) {
      const { g } = at(from, 1)
      g.s.energy = 0
      expect(g.openGate(), `gate ${from} for nothing`).toBe(false)
      const rate = g.rate()
      g.s.energy = 1e299
      expect(g.openGate(), `gate ${from}`).toBe(true)
      expect(g.s.phase).toBe(from + 1)
      if (from > 3) expect(g.rate(), `rate after gate ${from}`).toBeGreaterThanOrEqual(rate)
    }
  })
})

describe('falling in', () => {
  const fallen = () => {
    const x = at(10, 1)
    for (let n = 0; n < 100 && !x.g.canFall; n++) {
      x.g.s.energy = 1e299
      const id = x.g.edible().find((e) => x.g.swallow(e))
      expect(id).toBeDefined()
    }
    return x
  }

  it('waits until every constellation is given up', () => {
    expect(at(10, 0.5).g.fall()).toBe(false)
  })

  it('wakes in the dark with echoes and memories, and nothing else', () => {
    const { g } = fallen()
    const { firsts, allTime } = g.s
    expect(g.fall()).toBe(true)
    expect(g.s).toMatchObject({ phase: 1, cycle: 2, energy: 0, stars: {}, swallowed: [], firsts, allTime })
    expect(g.s.echoes).toBeGreaterThanOrEqual(6)
    expect(g.pace()).toBeGreaterThan(2)
  })

  it('lets the player spend echoes on powers, in order', () => {
    const { g } = fallen()
    g.fall()
    const later = DARK_STARS.find((d) => d.after)!
    expect(g.darkOpen(later.id)).toBe(false)
    g.s.echoes = 1000
    for (let n = 0; n < 20; n++) for (const d of DARK_STARS) g.buyDark(d.id)
    expect(g.s.dark.length).toBe(DARK_STARS.length)
  })
})

describe('later lives', () => {
  let g: Game
  let wait: (ms: number) => unknown
  beforeEach(() => {
    ;({ g, wait } = at(7, 0.6))
    g.s.dark = DARK_STARS.map((d) => d.id)
    g.s.cycle = 3
    g.s.echoTotal = 20
    g.touch()
  })

  it('gathers shadow on the far side, and spends it to strengthen a star', () => {
    g.s.crossed = true
    g.touch()
    wait(24 * HOUR)
    spendAll(g)
    expect(g.s.shadow).toBeGreaterThan(10)
    g.s.crossed = false
    g.touch()
    const id = 'Lyr.2'
    expect(g.reflect(id)).toBe(true)
    expect(g.reflect(id)).toBe(false)
  })

  it('raises a limited number of finished constellations', () => {
    const before = g.stat('a.density')
    g.s.ascendant = []
    g.toggleAscendant('Tau')
    expect(g.stat('a.density')).toBeGreaterThan(before)
    g.toggleAscendant('Tau')
    const ok = g.finished.map((c) => g.toggleAscendant(c)).filter(Boolean).length
    expect(ok).toBe(Math.floor(g.stat('ascend')))
  })

  it('ties finished constellations, without crossings', () => {
    const [a, b] = g.finished
    const before = g.stat('energy')
    expect(g.tie(a, b)).toBe(true)
    expect(g.stat('energy')).toBeGreaterThan(before)
    expect(g.tie(a, b)).toBe(false)
    const locked = CONSTELLATIONS.find((c) => !g.finished.includes(c.id))!.id
    expect(g.tie(a, locked)).toBe(false)
  })

  it('saves more time than passed once lost hours are found', () => {
    wait(12 * HOUR)
    expect(g.s.saved).toBeGreaterThan(15 * 3600)
  })

  it('turns the lost hours of older saves into saved time', () => {
    const { saved, ...old } = g.s
    expect(decode(encode({ ...old, hours: 5 } as any)).saved).toBe(5 * 3600)
  })

  it('lets a tide be held once, then rest', () => {
    expect(g.holdTide(1)).toBe(true)
    expect(g.tide()).toBe(1)
    expect(g.holdTide(-1)).toBe(false)
  })

  it('carries chosen constellations through the fall', () => {
    finish(g, 'Lyr')
    expect(g.toggleKeep('Lyr')).toBe(true)
    g.s.phase = 10
    for (const c of CONSTELLATIONS) if (!c.dream) g.s.swallowed.push(c.id)
    g.touch()
    expect(g.fall()).toBe(true)
    expect(Object.keys(g.s.stars).every((k) => k.startsWith('Lyr.'))).toBe(true)
    expect(g.stat('energy')).toBeGreaterThan(1)
  })

  it('leaves a kept constellation asleep until its part of the sky comes round', () => {
    g.s.stars = {}
    g.s.phase = 1
    g.touch()
    const bare = g.stat('energy')
    finish(g, 'Peg')
    expect(g.stat('energy')).toBe(bare)
    g.s.phase = 5
    g.touch()
    expect(g.stat('energy')).toBeGreaterThan(bare)
  })

  it('keeps an hour of play worth about a day, however fast time runs', () => {
    g.s.echoTotal = 97
    g.s.dark = []
    g.touch()
    const day = g.pace() * 86400
    const t = g.s.tau
    for (let i = 0; i < 180; i++) {
      g.playRate = 0
      g.reward(400)
    }
    expect((g.s.tau - t) / day).toBeGreaterThan(0.6)
    expect((g.s.tau - t) / day).toBeLessThan(2)
  })

  it('will not reflect a star that has nothing to strengthen', () => {
    g.s.shadow = 1e6
    expect(g.s.stars['Cas.3']).toBe(1)
    expect(g.reflect('Cas.3')).toBe(false)
    expect(g.s.shadow).toBe(1e6)
  })

  it('stays finite with everything in use', () => {
    dreamBot(g, 1)
    wait(30 * 24 * HOUR)
    spendAll(g)
    for (const n of [g.rate(), g.pace(), g.s.energy, g.s.total]) expect(Number.isFinite(n)).toBe(true)
  })
})

describe('saves', () => {
  it('survive a round trip as text', () => {
    const { g } = at(6)
    expect(decode(encode(g.s))).toEqual(JSON.parse(JSON.stringify(g.s)))
  })

  it('from before the prices changed keep their stars, with energy for the next one only', () => {
    const { g } = at(4)
    const { era, ...old } = g.s
    const now = new Game(decode(encode({ ...old, energy: 1e30, legacy: 1e30 } as any)))
    expect(now.s.stars).toEqual(g.s.stars)
    expect(now.affordable().length).toBeGreaterThan(0)
    expect(now.s.energy).toBeLessThan(now.gate()!.cost)
    expect(now.rate()).toBeLessThan(g.rate() * 10)
    const again = new Game(decode(encode({ ...now.s, energy: 1e30 })))
    expect(again.s.energy).toBe(1e30)
  })

  it('refuse text that is not a save', () => {
    for (const bad of ['', 'hello', 'PARALLAX1.', 'PARALLAX1.e30=']) expect(() => decode(bad)).toThrow()
  })

  it('set aside a save that cannot be read, instead of losing it', () => {
    const box: Record<string, string> = {}
    ;(globalThis as any).localStorage = { getItem: (k: string) => box[k] ?? null, setItem: (k: string, v: string) => void (box[k] = v), removeItem: (k: string) => void delete box[k] }
    store(fresh(5))
    expect(load()!.created).toBe(5)
    const [key] = Object.keys(box)
    box[key] = '{"v":1,"ener'
    expect(load()).toBeNull()
    store(fresh())
    expect(Object.values(box)).toContain('{"v":1,"ener')
  })
})

it('rewards playing with energy for as long as the phase lasts', () => {
  const g = jump(4, 0.5)
  const [rate, active] = [g.rate(), g.stat('energy')]
  const told: string[] = []
  g.on((e) => e.type === 'feat' && told.push(e.text))
  for (let i = 0; i < 100; i++) g.bump('feat.sparks')
  g.best('feat.sparkRow', 30)
  expect(told).toEqual(['Catch 100 sparks', 'Catch 25 sparks in a row'])
  expect(g.stat('energy') / active).toBeCloseTo(1.2)
  expect(g.rate() / rate).toBeCloseTo(1.2, 1)
  // The next phase starts level, whether or not anyone played this one.
  const idle = jump(4, 0.5)
  for (const x of [g, idle]) {
    x.s.firsts = []
    x.enter(5)
  }
  expect(g.stat('energy')).toBeCloseTo(idle.stat('energy'))
  expect(g.feats().every((f) => f.phase === 5 && f.have === 0)).toBe(true)
})
