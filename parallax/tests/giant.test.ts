import { describe, expect, it } from 'vitest'
import { jump } from '../src/core/jump'
import { Breath, type BreathOpts } from '../src/phases/giant/breath'
import { compare, dredge, giantEngine as engine, haul, points, share, type GiantState } from '../src/phases/giant/engine'

const HOUR = 3600
const at = (f: number) => {
  const g = jump(8, f, 0)
  g.now = () => 0
  return { g, l: g.engine()!.l as GiantState }
}

describe('red giant engine', () => {
  it('comes to the same place in one long step as in many short ones', () => {
    const { g, l } = at(0.6)
    dredge(g, l)
    l.pulse = 0
    const fine = structuredClone(l)
    for (let i = 0; i < 4; i++) engine.tick(g, l, HOUR)
    for (let i = 0; i < 4 * HOUR; i += 2) engine.tick(g, fine, 2)
    expect(engine.output(g, l) / engine.output(g, fine)).toBeCloseTo(1, 1)
    expect(haul(g, l) / haul(g, fine)).toBeCloseTo(1, 1)
  })

  it('dips after a dredge and comes back stronger than a star left alone', () => {
    const { g, l } = at(0.5)
    // Hydra's stars soften the dip.
    for (const k in g.s.stars) if (k.startsWith('Hya')) delete g.s.stars[k]
    g.touch()
    l.pulse = 0
    for (let i = 0; i < 48; i++) engine.tick(g, l, HOUR)
    const before = engine.output(g, l)
    const metal = l.metal
    const gain = haul(g, l)
    dredge(g, l)
    expect(l.metal - metal).toBeCloseTo(gain, 0)
    expect(engine.output(g, l)).toBeLessThan(before)
    for (let i = 0; i < 8; i++) engine.tick(g, l, HOUR)
    expect(engine.output(g, l)).toBeGreaterThan(before)
  })

  it('shares every point, close to as well as a careful hand', () => {
    for (const f of [0.15, 0.5, 0.9]) {
      const { g, l } = at(f) // the bot has placed each point where it does most
      const p = share(g, l)
      expect(p.reduce((a, b) => a + b, 0)).toBe(points(g))
      expect(compare(g, l, p)).toBeGreaterThan(0.85)
      expect(compare(g, l, p)).toBeLessThanOrEqual(1)
    }
  })

  it('stays finite and shining when nobody comes for months', () => {
    const { g } = at(1)
    const l = engine.init()
    for (let i = 0; i < 3000; i++) engine.tick(g, l, HOUR)
    expect(JSON.parse(JSON.stringify(l))).toEqual(l)
    expect(engine.output(g, l)).toBeGreaterThanOrEqual(1)
    expect(engine.output(g, l)).toBeLessThan(1e9)
  })
})

describe('breathing', () => {
  const rng = (seed: number) => () => ((seed = (seed * 48271) % 2147483647) / 2147483647)
  /** Seconds of progress per second for someone who copies the path `late` seconds behind, give or take. */
  const play = (o: Partial<BreathOpts>, late: number, wobble: number, skip = 0, minutes = 20) => {
    const rnd = rng(11)
    const b = new Breath({ level: 0, breath: 1, flash: false, kinds: 2, iron: 0, ...o }, rnd)
    let pay = 0
    let want = false
    const todo: { t: number; held: boolean }[] = []
    const dt = 1 / 60
    for (let t = 0; t < minutes * 60; t += dt) {
      if (b.drawing(b.t) !== want) {
        want = !want
        if (rnd() >= skip) todo.push({ t: b.t + Math.max(0, late + (rnd() - 0.5) * 2 * wobble), held: want })
      }
      while (todo[0] && todo[0].t <= b.t) b.press(todo.shift()!.held)
      b.update(dt)
      for (const e of b.events) if (e.type === 'fuse') pay += e.pay
      b.events.length = 0
    }
    return pay / (minutes * 60)
  }

  it('pays about twenty a second for following well, at any mastery', () => {
    for (const o of [{}, { level: 4, breath: 1.2, iron: 0.4 }, { level: 10, breath: 1.5, flash: true, kinds: 6, iron: 1 }]) {
      const r = play(o, 0.15, 0.2)
      expect(r).toBeGreaterThan(17)
      expect(r).toBeLessThan(23)
    }
  })
  it('pays about ten for following loosely', () => {
    for (const o of [{}, { level: 5, breath: 1.2, iron: 0.4 }]) {
      const r = play(o, 0.6, 0.6, 0.12)
      expect(r).toBeGreaterThan(7)
      expect(r).toBeLessThan(13.5)
    }
  })
  it('pays nothing to someone who only watches, or never lets go', () => {
    const o = { level: 3, breath: 1.2, flash: true, kinds: 4, iron: 0.5 }
    const b = new Breath(o, rng(3))
    let pay = 0
    const run = (s: number) => {
      pay = 0
      for (let i = 0; i < s * 60; i++) {
        b.update(1 / 60)
        for (const e of b.events) if (e.type === 'fuse') pay += e.pay
        b.events.length = 0
      }
      return pay / s
    }
    expect(run(120)).toBe(0)
    b.press(true)
    expect(run(300)).toBeLessThan(1)
  })
  it('asks for slow breaths', () => {
    for (const level of [0, 12]) {
      const b = new Breath({ level, breath: 1, flash: false, kinds: 2, iron: 0 }, rng(5))
      let full = 0
      let up = false
      for (let i = 0; i < 600 * 60; i++) {
        b.update(1 / 60)
        const u = b.ideal(b.t)
        if (u < 0.15) up = false
        if (u > 0.85 && !up) { up = true; full++ }
      }
      expect(full / 10).toBeGreaterThan(3)
      expect(full / 10).toBeLessThan(6.5)
    }
  })
})
