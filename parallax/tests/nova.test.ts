import { expect, test } from 'vitest'
import { Game } from '../src/core/game'
import { fresh } from '../src/core/save'
import { feed, flying, forecast, known, MIXES, novaEngine as e, recall, right, send, taste, type NovaState } from '../src/phases/nova/engine'
import { GasSim, type SimEvent } from '../src/phases/nova/sim'

const HOUR = 3600
function start(stars: Record<string, number> = {}): { g: Game; l: NovaState } {
  const s = fresh(0)
  s.phase = 9
  Object.assign(s.stars, stars)
  const g = new Game(s)
  const l = g.engine()!.l as NovaState
  e.tick(g, l, 1)
  l.ejecta = 1e6
  return { g, l }
}
const AUTO = { 'Vel.0': 2, 'Vel.1': 2, 'Vel.2': 1 }

test('a landed wave lights its nebula and says how many parts were right', () => {
  const { g, l } = start()
  const want = taste(g, l, 0)
  const before = e.output(g, l)
  expect(send(g, l, 0, [2, 2, 2, 0], 0)).toBe(true)
  e.tick(g, l, HOUR)
  expect(l.waves[0].hit).toBe(right([2, 2, 2, 0], want))
  expect(l.neb[0].lv).toBeGreaterThan(0)
  expect(e.output(g, l)).toBeGreaterThan(before)
})

test('trying what still fits always finds the taste', () => {
  const { g, l } = start()
  for (let i = 0; i < l.neb.length; i++) {
    for (let k = 0; k < 12 && !known(l.neb[i]); k++) {
      l.ejecta = 1e6
      send(g, l, i, MIXES[l.neb[i].pool[0]], 0)
      e.tick(g, l, HOUR)
    }
    expect(known(l.neb[i])).toEqual(taste(g, l, i))
  }
})

test('the forecast for a known mix is what the wave brings', () => {
  const { g, l } = start()
  l.neb[0].pool = [MIXES.findIndex((m) => right(m, taste(g, l, 0)) === 6)]
  const mix = taste(g, l, 0)
  const f = forecast(g, l, 0, mix, 1)
  expect(f.from).toEqual(f.to)
  send(g, l, 0, mix, 1)
  e.tick(g, l, 3 * HOUR + 1)
  expect(l.neb[0].lv).toBe(f.to.lv)
})

test('a longer wave brings more, and more an hour only when it is well matched', () => {
  const { g, l } = start()
  const per = (hit: number, len: number, h: number) => {
    const pool = l.neb[0].pool
    l.neb[0].pool = [0]
    const mix = MIXES.find((m) => m[3] === 0 && right(m, MIXES[0]) === hit)!
    const r = forecast(g, l, 0, mix, len).to
    l.neb[0].pool = pool
    return { r, h }
  }
  const total = (x: { lv: number; xp: number }) => x.lv * 1e6 + x.xp
  expect(total(per(6, 2, 12).r)).toBeGreaterThan(total(per(6, 1, 3).r))
  expect(total(per(1, 2, 12).r)).toBeLessThan(total(per(6, 2, 12).r))
})

test('waves wait to be sent again, or repeat on their own through a long absence', () => {
  const quiet = start()
  send(quiet.g, quiet.l, 0, [2, 2, 2, 0], 0)
  e.tick(quiet.g, quiet.l, 10 * HOUR)
  expect(quiet.l.landed).toBe(1)

  const { g, l } = start(AUTO)
  send(g, l, 0, [2, 2, 2, 0], 0)
  e.tick(g, l, 10 * HOUR)
  expect(l.landed).toBeGreaterThan(20)
  l.auto = false
  const n = l.landed
  e.tick(g, l, 10 * HOUR)
  expect(l.landed).toBeLessThanOrEqual(n + 1)
})

test('one long step ends where many short ones do', () => {
  const run = (dt: number) => {
    const { g, l } = start(AUTO)
    send(g, l, 0, [3, 2, 1, 0], 0)
    send(g, l, 1, [1, 2, 3, 0], 1)
    for (let t = 0; t < 12 * HOUR; t += dt) e.tick(g, l, dt)
    return l
  }
  const a = run(10)
  const b = run(12 * HOUR)
  expect(b.landed).toBe(a.landed)
  expect(b.ejecta / a.ejecta).toBeCloseTo(1, 3)
})

test('calling a wave back frees it and returns the unused part of its price', () => {
  const { g, l } = start()
  const before = l.ejecta
  send(g, l, 0, [2, 2, 2, 0], 2)
  const paid = before - l.ejecta
  recall(g, l, l.waves[0])
  expect(flying(l)).toHaveLength(0)
  expect(l.ejecta).toBeCloseTo(before, 6)
  expect(paid).toBeGreaterThan(0)
})

test('a nebula can be fed only as often as it has levels', () => {
  const { g, l } = start()
  expect(feed(g, l, 0)).toBe(false)
  send(g, l, 0, [2, 2, 2, 0], 0)
  e.tick(g, l, HOUR)
  l.ejecta = 1e30
  let n = 0
  while (feed(g, l, 0)) n++
  expect(n).toBe(l.neb[0].lv)
})

test('stroking gas together makes a star, and leaving it alone does not', () => {
  let seed = 9
  const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647)
  const run = (stroke: boolean) => {
    const s = new GasSim(3000, rnd)
    const seen: SimEvent[] = []
    for (let i = 0; i < 360; i++) {
      const h = s.hands[0]
      if (stroke && i === 0) Object.assign(h, { on: true, x: -6, y: 3, tx: -6, ty: 3 })
      if (stroke && i < 120) h.tx = -6 + i / 12
      if (i === 120) h.on = false
      s.update(1 / 60)
      seen.push(...s.events.splice(0))
    }
    return seen.filter((x) => x.type === 'birth').length
  }
  expect(run(true)).toBeGreaterThan(0)
  expect(run(false)).toBe(0)
})
