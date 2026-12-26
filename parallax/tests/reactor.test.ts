import { describe, expect, it } from 'vitest'
import { Game } from '../src/core/game'
import { fresh } from '../src/core/save'
import { schedule } from '../src/core/schedule'
import {
  bestDrive, driveOf, ifPlaced, ifSwapped, levelCost, levelUp, potential, reactorEngine as engine, survey, yieldAt,
  type Mod, type ReactorState,
} from '../src/phases/reactor/engine'
import { Swarm, turn } from '../src/phases/reactor/swarm'

/** A game in the reactor with its first `f` of the stars lit. */
function at(f: number) {
  const s = fresh(0)
  s.phase = 5
  for (const d of schedule(5)) if (d.f <= f) s.stars[d.id] = (s.stars[d.id] ?? 0) + 1
  const g = new Game(s)
  const l = g.engine(5)!.l as ReactorState
  engine.tick(g, l, 0.016)
  return { g, l }
}
const lay = (l: ReactorState, ...ring: (Mod | null)[]) => ((l.ring = ring), l)

describe('reactor engine', () => {
  it('starts near 1 and earns the same however time is cut', () => {
    const { g, l } = at(0)
    expect(engine.output(g, l)).toBeGreaterThan(0.8)
    expect(engine.output(g, l)).toBeLessThan(3)
    const a = structuredClone(l)
    engine.tick(g, a, 3600)
    for (let i = 0; i < 3600; i++) engine.tick(g, l, 1)
    expect(l.flux).toBeCloseTo(a.flux, 3)
  })

  it('has one best drive, found by bestDrive, below full once the ring is busy', () => {
    for (const f of [0, 0.4, 1]) {
      const { g, l } = at(f)
      engine.bot(g, l)
      const r = survey(g, l)
      const best = bestDrive(r)
      expect(best).toBeLessThan(1)
      for (let d = 0; d <= 1; d += 0.02) expect(yieldAt(r, d)).toBeLessThanOrEqual(yieldAt(r, best) * 1.000001)
    }
  })

  it('rewards a thoughtful order of the same modules', () => {
    const { g, l } = at(0.1)
    const apart = potential(g, lay(l, 'accel', 'paddle', 'accel', 'paddle', 'accel', 'paddle', null))
    const together = potential(g, lay(l, 'accel', 'accel', 'accel', 'paddle', 'paddle', 'paddle', null))
    expect(apart).toBeGreaterThan(together * 1.1)
  })

  it('previews a change exactly', () => {
    const { g, l } = at(1)
    engine.bot(g, l)
    const before = potential(g, l)
    const k = ifPlaced(g, l, 2, 'damper')
    const swapped = ifSwapped(g, l, 0, 4)
    const ring = l.ring.slice()
    l.ring[2] = 'damper'
    expect(potential(g, l) / before).toBeCloseTo(k, 6)
    lay(l, ...ring)
    ;[l.ring[0], l.ring[4]] = [l.ring[4], l.ring[0]]
    expect(potential(g, l) / before).toBeCloseTo(swapped, 6)
  })

  it('lets the governor hold the drive only when there is one and it is on', () => {
    const early = at(0)
    early.l.drive = 0.2
    expect(driveOf(early.g, early.l)).toBe(0.2)
    const late = at(1)
    late.l.drive = 0.2
    expect(driveOf(late.g, late.l)).toBeCloseTo(bestDrive(survey(late.g, late.l)), 6)
    late.l.gov = false
    expect(driveOf(late.g, late.l)).toBe(0.2)
  })

  it('sells a level only for enough flux', () => {
    const { g, l } = at(0)
    l.flux = levelCost(g, l, 'paddle')
    expect(levelUp(g, l, 'paddle')).toBe(true)
    expect(l.flux).toBe(0)
    expect(levelUp(g, l, 'paddle')).toBe(false)
  })
})

describe('reactor scene', () => {
  let seed = 5
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647
  /** Seconds of reward per second over ten minutes for a hand that aims `off` radians wide. */
  const play = (off: number | null) => {
    const s = new Swarm(9, rnd)
    s.want = 10
    s.level = 3
    let sec = 0
    for (let t = 0; t < 600; t += 1 / 30) {
      const next = s.loose.find((l) => l.ball)
      if (off !== null) {
        s.touch()
        if (next) s.aim += turn(s.aim, next.a + off)
      }
      s.update(1 / 30)
      for (const e of s.events) if ('sec' in e) sec += e.sec
      s.events.length = 0
      expect(s.balls.every((b) => Number.isFinite(b.x + b.y))).toBe(true)
    }
    return sec / 600
  }
  it('pays for catching, a little less for sloppy catching, and nothing for watching', () => {
    const clean = play(0)
    const sloppy = play(0.2)
    expect(clean).toBeGreaterThan(16)
    expect(clean).toBeLessThan(24)
    expect(sloppy).toBeLessThan(clean)
    expect(sloppy).toBeGreaterThan(5)
    expect(play(null)).toBe(0)
  })
})
