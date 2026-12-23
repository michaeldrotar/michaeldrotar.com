import {
  advanceArena,
  fullChargeTicks,
  input,
  spawnFighter,
  spawnTicks,
} from './sumo'
import type { ArenaInputs, ArenaState } from './sumo'

type Start = { x: number; y?: number; vx?: number }

function arenaWith(starts: Record<string, Start>): ArenaState {
  const state: ArenaState = { fighters: [], seed: 1 }
  Object.entries(starts).forEach(([id, start], seat) => {
    const fighter = spawnFighter(state, { id, seat, score: 0 })
    state.fighters.push(Object.assign(fighter, { y: 32, spawn: 0 }, start))
  })
  return state
}

function find(state: ArenaState, id: string) {
  const fighter = state.fighters.find((fighter) => fighter.id === id)
  if (!fighter) throw new Error(`No fighter ${id}`)
  return fighter
}

function runUntilFall(state: ArenaState, id: string, held: ArenaInputs = {}) {
  for (let tick = 0; tick < 1200 && !find(state, id).fall; tick++)
    advanceArena(state, held)
  expect(find(state, id).fall).toBe(1)
}

const scores = ({ fighters }: ArenaState) =>
  Object.fromEntries(fighters.map(({ id, score }) => [id, score]))

it('scores a point for knocking a player off', () => {
  const state = arenaWith({ a: { x: 57, vx: 90 }, b: { x: 65 } })
  runUntilFall(state, 'b')
  expect(scores(state)).toEqual({ a: 1, b: 0 })
})

it('scores nothing when a player walks off after an earlier hit', () => {
  const state = arenaWith({ a: { x: 42, vx: 40 }, b: { x: 50 } })
  for (let tick = 0; tick < 60; tick++) advanceArena(state, {})
  expect(find(state, 'b').x).toBeGreaterThan(50)
  runUntilFall(state, 'b', { b: input.right })
  expect(scores(state)).toEqual({ a: 0, b: 0 })
})

it('scores nothing for standing still while a player bounces off', () => {
  const state = arenaWith({ a: { x: 37 }, b: { x: 29 } })
  find(state, 'b').chargeTicks = fullChargeTicks
  advanceArena(state, { b: input.right })
  runUntilFall(state, 'b')
  expect(find(state, 'a').vx).toBeGreaterThan(0)
  expect(scores(state).a).toBe(0)
})

it('scores for an anchored player when someone bounces off them', () => {
  const state = arenaWith({ a: { x: 37 }, b: { x: 29 } })
  find(state, 'a').spawn = spawnTicks
  find(state, 'b').chargeTicks = fullChargeTicks
  advanceArena(state, { b: input.right })
  runUntilFall(state, 'b')
  expect(scores(state)).toEqual({ a: 1, b: 0 })
})

it('splits the point by how hard each player hit', () => {
  const state = arenaWith({
    a: { x: 54, y: 28, vx: 100 },
    b: { x: 57, y: 36, vx: 50 },
    c: { x: 64 },
  })
  runUntilFall(state, 'c')
  const { a, b, c } = scores(state)
  expect(a).toBeGreaterThan(b)
  expect(b).toBeGreaterThan(0)
  expect(a + b).toBeCloseTo(1)
  expect(c).toBe(0)
})

describe('when a hit carries through one player into another', () => {
  const chain = { a: { x: 50, vx: 200 }, b: { x: 58 }, c: { x: 66 } }

  it('gives the attacker a point for everyone who falls', () => {
    const state = arenaWith(chain)
    runUntilFall(state, 'c')
    expect(scores(state)).toEqual({ a: 1, b: 0, c: 0 })
    runUntilFall(state, 'b', { a: input.right })
    expect(scores(state)).toEqual({ a: 2, b: 0, c: 0 })
  })

  it('gives the middle player nothing for moving away', () => {
    const state = arenaWith(chain)
    runUntilFall(state, 'c', { b: input.left })
    expect(scores(state)).toEqual({ a: 1, b: 0, c: 0 })
  })

  it('shares the point with a middle player who pushes along', () => {
    const state = arenaWith({ ...chain, b: { x: 58, vx: 30 } })
    runUntilFall(state, 'c', { b: input.right })
    const { a, b } = scores(state)
    expect(a).toBeGreaterThan(b)
    expect(b).toBeGreaterThan(0)
    expect(a + b).toBeCloseTo(1)
  })
})
