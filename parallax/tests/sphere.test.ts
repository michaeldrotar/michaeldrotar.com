import { describe, expect, it } from 'vitest'
import { jump } from '../src/core/jump'
import { build, compare, levelCost, move, panelCost, raise, shine, sphereEngine, withPanel, type Kind, type SphereState } from '../src/phases/sphere/engine'
import { makeBoard, trace, turns } from '../src/phases/sphere/light'

const random = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647
const game = (f = 0.5) => {
  const g = jump(7, f, 0)
  const l = g.engine()!.l as SphereState
  return { g, l }
}
const empty = (l: SphereState, ...set: [number, Kind][]) => {
  const c: (Kind | null)[] = l.cells.map(() => null)
  for (const [i, k] of set) c[i] = k
  return c
}

describe('the shell', () => {
  it('starts at one and only makes lattice when left alone', () => {
    const { g } = game(0.001)
    const l = sphereEngine.init() as SphereState
    sphereEngine.tick(g, l, 3600)
    expect(sphereEngine.output(g, l)).toBeCloseTo(1, 1)
    expect(l.lattice).toBeGreaterThan(0)
  })

  it('gives the same lattice for one long step as for many short ones', () => {
    const { g } = game(0.1)
    const a = sphereEngine.init() as SphereState
    const b = sphereEngine.init() as SphereState
    sphereEngine.tick(g, a, 3600)
    for (let i = 0; i < 3600; i++) sphereEngine.tick(g, b, 1)
    expect(b.lattice / a.lattice).toBeCloseTo(1, 6)
  })

  it('lets each panel help the ones it says it helps', () => {
    const { g, l } = game()
    // Cells 0, 1 and 7 touch each other; 0 is next to the star.
    const energy = (...set: [number, Kind][]) => shine(g, l, empty(l, ...set)).energy
    const alone = energy([0, 'collector'])
    expect(energy([0, 'collector'], [1, 'mirror'])).toBeGreaterThan(alone * 1.5)
    expect(energy([0, 'collector'], [3, 'mirror'])).toBeCloseTo(alone, 6)
    const hot = energy([0, 'collector'], [1, 'mirror'])
    expect(energy([0, 'collector'], [1, 'mirror'], [5, 'radiator'])).toBeGreaterThan(hot)
    // Cells 6, 0 and the star are in line, and so are 6 and 18.
    expect(energy([18, 'collector'], [6, 'lens'])).toBeCloseTo(energy([18, 'collector']) * shine(g, l, empty(l, [18, 'collector'], [6, 'lens'])).focus[18], 6)
    expect(energy([18, 'collector'], [0, 'mirror'])).toBeLessThan(energy([18, 'collector']))
    expect(energy([18, 'collector'], [6, 'relay'], [0, 'mirror'])).toBeGreaterThan(energy([18, 'collector'], [0, 'mirror']))
  })

  it('charges for panels and levels, gives most of it back, and moves for free', () => {
    const { g, l } = game()
    l.lattice = 1e30
    const i = l.cells.indexOf('mirror')
    build(g, l, i, null)
    const price = panelCost(g, l, 'mirror')
    l.lattice = price * 0.99
    expect(build(g, l, i, 'mirror')).toBe(false)
    const held = (l.lattice = price * 1.5)
    expect(build(g, l, i, 'mirror')).toBe(true)
    expect(l.lattice).toBeCloseTo(held - price, 3)
    build(g, l, i, null)
    expect(l.lattice).toBeGreaterThan(held - price * 0.2)
    expect(l.lattice).toBeLessThan(held)
    l.lattice = 1e30
    const other = l.cells[0]
    move(l, i, 0)
    expect([l.cells[i], l.cells[0], l.lattice]).toEqual([i ? other : null, null, 1e30])
    const level = levelCost(g, l, 'collector')
    expect(raise(g, l, 'collector')).toBe(true)
    expect(levelCost(g, l, 'collector')).toBeGreaterThan(level)
    l.lattice = 0
    expect(raise(g, l, 'collector')).toBe(false)
  })

  it('previews exactly what a change will do', () => {
    const { g, l } = game()
    l.lattice = 1e30
    const k = l.cells[7] === 'collector' ? 'foundry' : 'collector'
    const said = compare(g, l, withPanel(l, 7, k)).output
    const before = sphereEngine.output(g, l)
    build(g, l, 7, k)
    expect(sphereEngine.output(g, l) / before).toBeCloseTo(said, 9)
  })

  it('has architects who build while nobody is there, unless they are sent home', () => {
    const { g } = game(0.5)
    const on = sphereEngine.init() as SphereState
    const off = { ...sphereEngine.init(), architect: false } as SphereState
    for (let i = 0; i < 48; i++) { sphereEngine.tick(g, on, 3600); sphereEngine.tick(g, off, 3600) }
    expect(on.cells.filter(Boolean).length).toBeGreaterThan(10)
    expect(off.cells.filter(Boolean).length).toBe(3)
    expect(sphereEngine.output(g, on)).toBeGreaterThan(sphereEngine.output(g, off) * 3)
  })
})

describe('the light puzzles', () => {
  it('can always be solved, never start solved, and need at least three mirrors', () => {
    const rnd = random(11)
    for (let k = 0; k < 600; k++) {
      const b = makeBoard((k % 60) / 5, rnd)
      expect(trace(b).lit.size).toBe(0)
      expect(b.pieces.filter(turns).length).toBeGreaterThanOrEqual(3)
      for (const p of b.pieces) if (turns(p)) p.o = p.want
      expect(trace(b).solved).toBe(true)
    }
  })

  it('pays more for more work', () => {
    const rnd = random(5)
    const mean = (hard: number) => Array.from({ length: 80 }, () => makeBoard(hard, rnd).pay).reduce((a, b) => a + b) / 80
    expect(mean(5)).toBeGreaterThan(mean(0) * 1.4)
    expect(mean(11)).toBeGreaterThan(mean(5) * 1.2)
  })

  it('bends light at mirrors and halves it at glass', () => {
    const b = makeBoard(0, random(3))
    b.pieces.fill(null)
    b.suns = [0]
    const straight = trace(b)
    expect(straight.beams).toHaveLength(1)
    const door = b.pieces.findIndex((_, i) => { b.pieces[i] = { kind: 'block' }; const hit = trace(b).beams[0].to === i; b.pieces[i] = null; return hit })
    b.pieces[door] = { kind: 'mirror', o: 1, want: 1, fixed: false }
    expect(trace(b).beams.map((x) => x.dir)).toEqual([0, 1])
    b.pieces[door] = { kind: 'splitter', o: 1, want: 1, fixed: false }
    expect(trace(b).beams.map((x) => x.dir).sort()).toEqual([0, 0, 1])
  })
})
