import { expect, it } from 'vitest'
import { parse } from '../src/core/effects'
import { lightAll } from '../src/core/haul'
import { SKY } from '../src/core/game'
import { jump } from '../src/core/jump'
import { ABOUT, GUIDE } from '../src/data/guide'
import { CONSTELLATIONS } from '../src/data/constellations'
import { SkyMap, type Pick } from '../src/ui/sky'

it('says exactly what lighting everything brought', () => {
  const g = jump(4, 0.2)
  const before = { ...g.s.stars }
  const beats = g.stat('l.slots')
  g.gain(1e40)
  const got = lightAll(g)
  expect(g.affordable()).toEqual([])
  const added = Object.keys(g.s.stars).filter((id) => g.s.stars[id] !== (before[id] ?? 0))
  expect(got.stars.map((x) => x.id).sort()).toEqual(added.sort())
  expect(got.cons.every((c) => g.finished.includes(c))).toBe(true)
  expect(got.flags).toContain('l.echo')
  expect(got.stats.find((x) => x.label === 'Quicken strength')!.change).toMatch(/^×/)
  expect(g.stat('l.slots')).toBeGreaterThan(beats)
  expect(lightAll(g).stars).toEqual([])
})

it('lets the arrow keys reach every star', () => {
  const g = jump(4, 0.6)
  const map = new SkyMap(g)
  const at = (p: Pick) => (p.kind === 'star' ? SKY[p.con].stars[p.i] : p.kind === 'gate' ? SKY['gate.4'] : SKY[`dark.${p.id}`])
  map.step(0, 0)
  const first = map.picked!
  map.step(1, 0)
  expect(at(map.picked!).x).toBeGreaterThan(at(first).x)
  const seen = new Set<string>()
  const todo: Pick[] = [first]
  while (todo.length) {
    const p = todo.pop()!
    if (seen.has(JSON.stringify(p))) continue
    seen.add(JSON.stringify(p))
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      map.picked = p
      map.step(x, y)
      todo.push(map.picked)
    }
  }
  const stars = CONSTELLATIONS.flatMap((c) => c.fx.map((_, i) => [c.id, i] as const)).filter(([c, i]) => ['lit', 'open'].includes(g.starState(c, i)!))
  expect(stars.filter(([con, i]) => !seen.has(JSON.stringify({ kind: 'star', con, i })))).toEqual([])
})

it('has a word for every constellation and every phase', () => {
  expect(CONSTELLATIONS.filter((c) => !ABOUT[c.id])).toEqual([])
  expect(Object.values(GUIDE).every((x) => x.play && x.keys && x.build && x.aim)).toBe(true)
})

it('moves a double star’s choice into the build once it is lit', () => {
  const g = jump(3, 0.99)
  delete g.s.stars['Aql.7']
  g.touch()
  g.gain(1e12)
  expect(g.forks()).toEqual([])
  expect(g.affordable()).toEqual(['Aql.7'])
  g.buy('Aql.7')
  expect(g.forks()).toEqual(['Aql.7'])
  const [hit, rally] = [g.stat('hit'), g.stat('rallyPow')]
  g.choose('Aql.7', 1)
  expect(g.stat('hit')).toBeCloseTo(hit / 1.5)
  expect(g.stat('rallyPow')).toBeCloseTo(rally * 1.5)
  expect(g.affordable()).toEqual([])
})

it('never lets plain energy be the obvious star to buy', () => {
  const plain = CONSTELLATIONS.flatMap((c) => [...c.fx, c.bonus].flatMap((f) => parse(f).options.flat())).filter((e) => 'stat' in e && e.stat === 'energy')
  expect(plain.every((e) => 'per' in e && e.per && e.v <= 1.05)).toBe(true)
})
