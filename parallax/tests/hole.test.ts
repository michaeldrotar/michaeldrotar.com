import { describe, expect, it } from 'vitest'
import { CONSTELLATIONS } from '../src/data/constellations'
import { Game } from '../src/core/game'
import { fresh } from '../src/core/save'
import { schedule } from '../src/core/schedule'
import { best, buy, env, flare, holeEngine as e, partCost, preview, spinRate, worth, type HoleState } from '../src/phases/hole/engine'
import { Field, flight, GONE, OUTER } from '../src/phases/hole/field'

function hole(own = false) {
  const s = fresh(0)
  s.phase = 10
  for (let p = 2; p < (own ? 11 : 10); p++) for (const d of schedule(p)) s.stars[d.id] = (s.stars[d.id] ?? 0) + 1
  const g = new Game(s)
  g.now = () => 0
  return { g, l: g.engine()!.l as HoleState }
}
const quiet = { pick() {}, whole() {}, loop() {}, fall() {}, away() {} }

describe('the orbit', () => {
  it('starts at one, and is never worse for being left alone', () => {
    const { g, l } = hole()
    expect(e.output(g, l)).toBeCloseTo(1, 1)
    for (let i = 0; i < 100; i++) e.tick(g, l, 3600)
    expect(e.output(g, l)).toBeGreaterThan(0.99)
  })

  it('comes to the same whether time passes in frames or in hours', () => {
    const run = (step: number) => {
      const { g, l } = hole(true)
      l.loose = true
      l.level.jet = 5
      for (let t = 0; t < 36000 - 1e-6; t += step) e.tick(g, l, step)
      return l
    }
    const a = run(0.5)
    const b = run(3600)
    expect(b.spin / a.spin).toBeCloseTo(1, 1)
    expect(b.fill).toBeCloseTo(a.fill, 2)
    expect(b.r).toBeCloseTo(a.r, 2)
  })

  it('pays for a dive at first and then wears down', () => {
    const { g, l } = hole()
    const calm = e.output(g, l)
    l.r = env(g).reach
    expect(e.output(g, l)).toBeGreaterThan(calm)
    e.tick(g, l, 4 * 3600)
    expect(e.output(g, l)).toBeLessThan(calm)
  })

  it('holds itself at the depth worth most, once it can', () => {
    const { g, l } = hole(true)
    for (let i = 0; i < 20; i++) e.tick(g, l, 3600)
    const top = worth(env(g), l.level, best(env(g), l.level, 'light'), 'light')
    expect(worth(env(g), l.level, l.r, 'light')).toBeCloseTo(top, 3)
  })

  it('does what the preview promised, for the price shown', () => {
    const { g, l } = hole()
    l.spin = partCost(l, 'disc')
    const settle = () => { for (let i = 0; i < 20; i++) e.tick(g, l, 3600) }
    const say = preview(g, l, 'disc').out
    const was = worth(env(g), l.level, l.r, 'light')
    expect(buy(l, 'disc')).toBe(true)
    expect(buy(l, 'disc')).toBe(false)
    expect(l.spin).toBe(0)
    settle()
    expect(worth(env(g), l.level, l.r, 'light') / was).toBeCloseTo(say, 6)
  })

  it('gives far more for one full disc than for two halves', () => {
    const burst = (fill: number) => {
      const { g, l } = hole()
      l.fill = fill
      return flare(g, l)
    }
    expect(burst(1)).toBeGreaterThan(2 * burst(0.5) * 1.3)
  })
})

describe('giving the sky away', () => {
  it('always quickens the spin and never undoes the orbit', () => {
    const { g, l } = hole(true)
    for (let i = 0; i < 10; i++) e.tick(g, l, 3600)
    let out = e.output(g, l)
    let spin = spinRate(g, l)
    while (g.edible().length) {
      g.s.energy = 1e299
      const own = CONSTELLATIONS.filter((c) => c.phase === 10).map((c) => c.id)
      const next = g.edible().find((id) => !own.includes(id)) ?? g.edible()[0]
      expect(g.swallow(next)).toBe(true)
      expect(spinRate(g, l)).toBeGreaterThan(spin)
      expect(e.output(g, l)).toBeCloseTo(out, 6)
      spin = spinRate(g, l)
      out = e.output(g, l)
    }
    expect(g.canFall).toBe(true)
  })
})

describe('throwing light', () => {
  it('ends every throw, in the dark or far away', () => {
    let ended = 0
    const f = new Field({ ...quiet, fall: () => void ended++, away: () => void ended++ }, () => 0.37)
    for (let i = 0; i < 24; i++) {
      const a = i * 0.7
      const v = 1 + (i % 6) * 0.45
      f.launch(a, -Math.cos(a + (i % 5) * 0.3) * v, -Math.sin(a + (i % 5) * 0.3) * v, 1)
    }
    for (let t = 0; t < 180; t += 1 / 60) f.update(1 / 60)
    expect(ended).toBe(24)
  })

  it('falls when aimed at the middle, gets away when thrown out, and can whirl in between', () => {
    expect(flight(0, -2, 0.1, 1).end).toBe('falls')
    expect(flight(0, 3.7, 0, 1).end).toBe('away')
    let most = 0
    for (let k = 0; k < 400; k++) most = Math.max(most, flight(0, -1.6, 1 + k * 0.003, 1, 16).loops)
    expect(most).toBeGreaterThan(2)
    expect(OUTER).toBeLessThan(GONE)
  })

  it('pays more for each light in the same throw', () => {
    const paid: number[] = []
    const f = new Field({ ...quiet, pick: (_l, _b, sec) => void paid.push(sec) }, Math.random)
    f.h = 1
    f.launch(0, -1, 2, 1)
    const path = flight(0, -1, 2, 1).path
    f.add('paddle')
    f.groups = f.groups.slice(0, 1)
    const g = f.groups[0]
    g.gold = false
    g.t = 1
    g.a = g.s = g.w = g.ws = g.r = 0
    g.lights.forEach((l, i) => { l.lx = path[8 + i * 6].x; l.ly = path[8 + i * 6].y })
    for (let t = 0; t < 4; t += 1 / 60) f.update(1 / 60)
    const own = paid.slice(0, 5)
    expect(own.length).toBe(5)
    for (let i = 1; i < own.length; i++) expect(own[i]).toBeGreaterThan(own[i - 1])
  })
})
