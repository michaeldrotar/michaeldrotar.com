import { DIRS, GRID, place } from './engine'

/**
 * The light puzzles, free of drawing. A board is a hexagonal field with the sun
 * over its middle seven cells. Beams travel in six directions; a mirror's angle
 * comes in steps of 30°, so a beam always leaves along the grid.
 */
export type Color = number
/** Red, green and blue as bits. Sunlight is all three. */
export const SUN: Color = 7

export type Piece =
  | { kind: 'mirror' | 'splitter'; o: number; want: number; fixed: boolean }
  | { kind: 'filter'; col: Color }
  | { kind: 'goal'; col: Color }
  | { kind: 'prism'; dir: number }
  | { kind: 'block' }

export interface Board {
  /** Outermost ring of cells. */
  reach: number
  /** Directions in which the sun lets light out. */
  suns: number[]
  pieces: (Piece | null)[]
  /** Seconds of progress for solving it. */
  pay: number
}

export interface Beam {
  /** Cell it leaves; −1 for the sun. */
  from: number
  /** Cell it ends in; −1 when it leaves the board. */
  to: number
  dir: number
  col: Color
  /** How far the light had come where this begins, and how long this part is. */
  start: number
  length: number
}
export interface Trace {
  beams: Beam[]
  /** Goals reached by the right light, and how far it came. */
  lit: Map<number, number>
  /** Goals reached by the wrong colour. */
  wrong: Set<number>
  solved: boolean
}

export const cells = (reach: number) => 3 * reach * (reach + 1)
export const turns = (p: Piece | null): p is Extract<Piece, { o: number }> => !!p && (p.kind === 'mirror' || p.kind === 'splitter') && !p.fixed
/** Centre of a cell; direction 0 points up, and neighbours are one unit apart. */
export const spot = (i: number) => {
  const p = place(GRID[i].q, GRID[i].r)
  return { x: p.y, y: -p.x }
}
export const aim = (d: number) => ({ x: Math.sin((d * Math.PI) / 3), y: -Math.cos((d * Math.PI) / 3) })
const SPOTS = GRID.map((_, i) => spot(i))
export const at = (i: number) => SPOTS[i]
const mod = (n: number) => ((n % 6) + 6) % 6

const doors = DIRS.map(([q, r]) => GRID.findIndex((c) => c.q === q * 2 && c.r === r * 2))
/** The first cell in a direction: from a cell, or from the sun when `i` is −1. −1 off the board, −2 back into the sun. */
function step(i: number, d: number, n: number) {
  const j = i < 0 ? doors[d] : GRID[i].next[d]
  return j === -2 || (j >= 0 && j < 6) ? -2 : j >= n ? -1 : j
}

/** Follow the light through the board. */
export function trace(b: Board): Trace {
  const n = cells(b.reach)
  let mix = new Map<number, { col: Color; start: number }>()
  for (let pass = 0; ; pass++) {
    const beams: Beam[] = []
    const lit = new Map<number, number>()
    const wrong = new Set<number>()
    const got = new Map<number, { col: Color; start: number }>()
    const seen = new Set<number>()
    const todo: { from: number; dir: number; col: Color; start: number }[] = b.suns.map((dir) => ({ from: -1, dir, col: SUN, start: 0 }))
    for (const [i, m] of mix) {
      const p = b.pieces[i]
      if (p?.kind === 'prism') todo.push({ from: i, dir: p.dir, col: m.col, start: m.start })
    }
    while (todo.length && beams.length < 160) {
      const h = todo.shift()!
      const key = (h.from + 1) * 48 + h.dir * 8 + h.col
      if (seen.has(key)) continue
      seen.add(key)
      let length = h.from < 0 ? 2 : 1
      let i = step(h.from, h.dir, n)
      while (i >= 0 && !b.pieces[i]) { i = step(i, h.dir, n); length++ }
      beams.push({ from: h.from, to: i, dir: h.dir, col: h.col, start: h.start, length })
      if (i < 0) continue
      const p = b.pieces[i]!
      const start = h.start + length
      const go = (dir: number, col = h.col) => todo.push({ from: i, dir: mod(dir), col, start })
      if (p.kind === 'mirror') go(p.o - h.dir)
      if (p.kind === 'splitter') { go(h.dir); if (mod(p.o - h.dir) !== h.dir) go(p.o - h.dir) }
      if (p.kind === 'filter' && p.col & h.col) go(h.dir, p.col & h.col)
      if (p.kind === 'goal') { if (p.col === h.col) lit.set(i, Math.min(start, lit.get(i) ?? Infinity)); else wrong.add(i) }
      if (p.kind === 'prism') {
        const m = got.get(i)
        got.set(i, { col: (m?.col ?? 0) | h.col, start: Math.max(m?.start ?? 0, start) })
      }
    }
    const same = got.size === mix.size && [...got].every(([i, m]) => mix.get(i)?.col === m.col)
    if (same || pass > 5) {
      let goals = 0
      for (const p of b.pieces) if (p?.kind === 'goal') goals++
      for (const i of lit.keys()) wrong.delete(i)
      return { beams, lit, wrong, solved: goals > 0 && lit.size === goals }
    }
    mix = got
  }
}

// ── Making boards ──────────────────────────────────────────────────────────

interface Head { from: number; dir: number; col: Color; mirrors: number }

/**
 * Lay a solution first, then turn its mirrors away. `hard` runs from 0, three
 * mirrors in a row, to about 11, where everything is in play.
 */
export function makeBoard(hard: number, rnd: () => number = Math.random): Board {
  for (let k = 0; ; k++) {
    const b = attempt(Math.max(0, hard - k * 0.04), rnd)
    if (b) return b
  }
}

function attempt(hard: number, rnd: () => number): Board | null {
  const int = (n: number) => Math.floor(rnd() * n)
  const chance = (p: number) => rnd() < p
  const shuffled = <T,>(a: T[]) => { for (let i = a.length - 1; i > 0; i--) { const j = int(i + 1); [a[i], a[j]] = [a[j], a[i]] } return a }

  let mirrors = Math.round(3 + hard * 0.72 + (rnd() - 0.4) * Math.min(1.6, hard))
  const reach = mirrors > 6 ? 4 : 3
  const n = cells(reach)
  const pieces: (Piece | null)[] = new Array(n).fill(null)
  const lane = new Uint8Array(n)
  let splits = hard >= 1.8 ? (chance(0.8) ? 1 : 0) + (hard > 6 && chance(0.5) ? 1 : 0) : 0
  let filters = hard >= 3.2 ? (chance(0.65) ? 1 : 0) + (hard > 5 && chance(0.5) ? 1 : 0) : 0
  const prism = hard >= 5.5 && chance(0.4)
  const heads: Head[] = []
  const free = (i: number) => i >= 0 && !pieces[i] && !lane[i]
  const run = (h: { from: number; dir: number }) => {
    const out: number[] = []
    for (let i = step(h.from, h.dir, n); i >= 0 && !pieces[i]; i = step(i, h.dir, n)) out.push(i)
    return out
  }
  const mirror = (kind: 'mirror' | 'splitter', from: number, to: number): Piece => ({ kind, o: 0, want: mod(from + to), fixed: false })
  /** Ways to bend at a cell that leave somewhere to go. */
  const bends = (i: number, d: number) => shuffled([1, 2, 4, 5]).map((t) => mod(d + t)).filter((e) => run({ from: i, dir: e }).some(free))
  const cross = (path: number[], k: number) => { for (let j = 0; j < k; j++) lane[path[j]]++ }

  const suns = shuffled([0, 1, 2, 3, 4, 5]).slice(0, prism ? 2 + (hard > 8 && chance(0.4) ? 1 : 0) : 1 + (hard >= 1 && chance(0.55) ? 1 : 0) + (hard > 6 && chance(0.4) ? 1 : 0))

  /** Bring a beam to a chosen cell with at most `left` bends. */
  const route = (h: Head, target: number, left: number): number => {
    const path = run(h)
    const t = path.indexOf(target)
    if (t >= 0) { cross(path, t); return h.dir }
    if (!left) return -1
    for (const k of shuffled(path.map((_, j) => j))) {
      const i = path[k]
      if (!free(i) || i === target) continue
      for (const d of bends(i, h.dir)) {
        pieces[i] = mirror('mirror', h.dir, d)
        cross(path, k)
        const got = route({ ...h, from: i, dir: d }, target, left - 1)
        if (got >= 0) { mirrors--; return got }
        for (let j = 0; j < k; j++) lane[path[j]]--
        pieces[i] = null
      }
    }
    return -1
  }

  let rest = suns
  if (prism) {
    const target = 6 + int(n - 6)
    const [a, b] = shuffled([1, 2, 4])
    const into: number[] = []
    for (const [d, col] of [[suns[0], a], [suns[1], b]]) {
      const path = run({ from: -1, dir: d })
      if (path[0] === target || !free(path[0])) return null
      pieces[path[0]] = { kind: 'filter', col }
      const e = route({ from: path[0], dir: d, col, mirrors: 0 }, target, 2)
      if (e < 0) return null
      into.push(e)
    }
    const way = shuffled([0, 1, 2, 3, 4, 5]).find((d) => !into.includes(mod(d + 3)) && step(target, d, n) >= 0 && run({ from: target, dir: d }).some(free))
    if (way === undefined) return null
    pieces[target] = { kind: 'prism', dir: way }
    heads.push({ from: target, dir: way, col: a | b, mirrors: 0 })
    rest = suns.slice(2)
    filters = 0
  }
  for (const dir of rest) heads.push({ from: -1, dir, col: SUN, mirrors: 0 })
  for (let k = Math.max(mirrors, heads.length - (prism ? 1 : 0)); k > 0; k--) heads[k <= rest.length ? heads.length - k : int(heads.length)].mirrors++

  while (heads.length) {
    const h = heads.shift()!
    const path = run(h)
    const open = path.map((_, k) => k).filter((k) => free(path[k]))
    if (!open.length) return null
    if (filters && h.col === SUN && open.length > 1 && chance(0.7)) {
      const k = open[int(open.length - 1)]
      filters--
      cross(path, k)
      pieces[path[k]] = { kind: 'filter', col: [1, 2, 4][int(3)] }
      heads.unshift({ ...h, from: path[k], col: (pieces[path[k]] as { col: Color }).col })
      continue
    }
    if (!h.mirrors) {
      // Goals sit well away from what lights them.
      const k = open[Math.max(int(open.length), int(open.length))]
      cross(path, k)
      pieces[path[k]] = { kind: 'goal', col: h.col }
      continue
    }
    let placed = false
    for (const k of shuffled(open)) {
      const i = path[k]
      const ways = bends(i, h.dir)
      if (!ways.length) continue
      const split = splits > 0 && run({ from: i, dir: h.dir }).some(free) && chance(0.85)
      cross(path, k)
      pieces[i] = mirror(split ? 'splitter' : 'mirror', h.dir, ways[0])
      const left = h.mirrors - 1
      const other = split ? Math.floor(left / 2) : 0
      heads.push({ from: i, dir: ways[0], col: h.col, mirrors: left - other })
      if (split) { splits--; heads.push({ from: i, dir: h.dir, col: h.col, mirrors: other }) }
      placed = true
      break
    }
    if (!placed) return null
  }

  const spare = shuffled(pieces.map((_, i) => i).filter((i) => i >= 6 && free(i)))
  if (hard >= 2.5) for (let k = int(1 + hard * 0.45); k > 0 && spare.length > 12; k--) pieces[spare.pop()!] = { kind: 'block' }
  if (hard >= 4.5) for (let k = int(3); k > 0 && spare.length > 12; k--) pieces[spare.pop()!] = { kind: 'mirror', o: int(6), want: 0, fixed: rnd() < 0.3 }

  const b: Board = { reach, suns, pieces, pay: 0 }
  const main = pieces.filter((p): p is Extract<Piece, { o: number }> => !!p && 'o' in p)
  for (const p of main) p.o = p.want
  if (!trace(b).solved) return null
  if (hard >= 3) for (const p of shuffled(main.slice())) if (main.filter(turns).length > 3 + hard * 0.5 && chance(0.4)) p.fixed = true

  const loose = main.filter(turns)
  if (loose.length < 3) return null
  for (let k = 0; k < 20; k++) {
    for (const p of loose) p.o = mod(p.want + 1 + int(5))
    if (trace(b).lit.size === 0) {
      // Paid by the work in it: a look at every mirror, and the taps it needs.
      const work = 1.6 + loose.reduce((s, p) => s + 1 + 0.27 * mod(p.want - p.o), 0) + 0.06 * hard * loose.length
      b.pay = work * 21
      return b
    }
  }
  return null
}
