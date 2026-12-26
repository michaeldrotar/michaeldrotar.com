import type { Game } from '../../core/game'
import type { Engine } from '../../core/types'
import type { FlagName } from '../../data/stats'

/**
 * The Loop: the rally as a ring of beats. The ball passes every beat in turn;
 * what sits on each beat changes what the rest are worth.
 */
export type Beat = 'pulse' | 'quick' | 'split' | 'charge' | 'hush' | 'echo' | 'chord' | 'mirror' | 'prism'

export const BEATS: Record<Beat, { name: string; flag?: FlagName; text: string; color: [number, number, number] }> = {
  pulse: { name: 'Pulse', text: 'Worth three beats.', color: [0.35, 0.75, 1] },
  quick: { name: 'Quicken', text: 'Every beat after it is worth more.', color: [0.3, 1, 0.75] },
  split: { name: 'Split', flag: 'l.split', text: 'Adds a ball. Every beat after it is played by one more.', color: [0.7, 0.45, 1] },
  charge: { name: 'Charge', flag: 'l.charge', text: 'Worth more for every beat since the last Charge.', color: [1, 0.72, 0.2] },
  hush: { name: 'Hush', flag: 'l.hush', text: 'Silent. The next beat is worth four times as much.', color: [0.35, 0.4, 0.65] },
  echo: { name: 'Echo', flag: 'l.echo', text: 'Plays the beat before it again.', color: [0.5, 0.85, 0.9] },
  chord: { name: 'Chord', flag: 'l.chord', text: 'Worth two beats, and more for each Chord directly beside it.', color: [1, 0.45, 0.55] },
  mirror: { name: 'Mirror', flag: 'l.mirror', text: 'Becomes whatever sits across the ring.', color: [0.85, 0.9, 1] },
  prism: { name: 'Prism', flag: 'l.prism', text: 'Raises the whole loop for every different beat in it.', color: [1, 0.55, 0.95] },
}
export const BEAT_IDS = Object.keys(BEATS) as Beat[]

export interface LoopState {
  ring: (Beat | null)[]
  level: Partial<Record<Beat, number>>
  tempo: number
}

export const slots = (g: Game) => Math.min(16, Math.floor(g.stat('l.slots')))
export const known = (g: Game) => BEAT_IDS.filter((b) => !BEATS[b].flag || g.has(BEATS[b].flag!))
export const levelCost = (l: LoopState, b: Beat) => 60 * 1.85 ** (l.level[b] ?? 0)

/** Walk the loop once. Returns what each beat was worth, and the total. */
export function play(g: Game, l: LoopState, ring: (Beat | null)[] = l.ring): { beats: number[]; total: number } {
  const n = slots(g)
  const pow = g.stat('l.pow')
  const lv = (b: Beat) => pow * (1 + 0.22 * (l.level[b] ?? 0))
  const beats: number[] = []
  let quick = 1
  let balls = 1
  let since = 0
  let hush = 1
  const real = (i: number): Beat | null => {
    const b = ring[i] ?? null
    if (b !== 'mirror') return b
    const o = ring[(i + Math.floor(n / 2)) % n] ?? null
    return o === 'mirror' ? null : o
  }
  for (let i = 0; i < n; i++) {
    let b = real(i)
    let k = 1
    if (b === 'echo') {
      b = i ? real(i - 1) : null
      if (b === 'echo') b = null
      k = 0.6 + 0.12 * (l.level.echo ?? 0) * pow
    }
    let v = 1
    if (b === 'pulse') v = 3 * lv('pulse') * k
    if (b === 'quick') quick += 0.3 * lv('quick') * k
    if (b === 'split') balls += 0.5 * lv('split') * k
    if (b === 'charge') {
      v = (1 + since * 1.1) * lv('charge') * k
      since = -1
    }
    if (b === 'chord') {
      const near = [(i + n - 1) % n, (i + 1) % n].filter((j) => real(j) === 'chord').length
      v = 2 * lv('chord') * (1 + 0.6 * near) * k
    }
    since++
    if (b === 'hush') {
      v = 0
      hush = 4 * (1 + 0.15 * (l.level.hush ?? 0)) * k
    } else {
      v *= hush
      hush = 1
    }
    beats.push(v * quick * balls)
  }
  const kinds = new Set(ring.slice(0, n).filter(Boolean)).size
  const prisms = ring.slice(0, n).filter((_, i) => real(i) === 'prism').length
  const p = prisms ? 1 + 0.09 * kinds * lv('prism') * Math.sqrt(prisms) : 1
  return { beats: beats.map((b) => b * p), total: beats.reduce((a, b) => a + b, 0) * p }
}

export const loopEngine: Engine<LoopState> = {
  init: () => ({ ring: ['pulse', null, null, null], level: {}, tempo: 0 }),
  tick(g, l, dt) {
    l.tempo += dt * loopEngine.material!.rate(g, l)
    const n = slots(g)
    while (l.ring.length < n) l.ring.push(null)
  },
  output(g, l) {
    return (play(g, l).total / 6) ** 0.8 * g.stat('l.tempo')
  },
  bot(g, l) {
    // Level whatever is in use and cheapest, then try to improve one beat.
    const used = BEAT_IDS.filter((b) => l.ring.includes(b) && b !== 'mirror')
    for (let k = 0; k < 40; k++) {
      const b = used.sort((x, y) => levelCost(l, x) - levelCost(l, y))[0]
      if (!b || l.tempo < levelCost(l, b)) break
      l.tempo -= levelCost(l, b)
      l.level[b] = (l.level[b] ?? 0) + 1
    }
    const n = slots(g)
    const opts = known(g)
    let best = play(g, l).total
    for (let i = 0; i < n; i++)
      for (const b of opts) {
        const was = l.ring[i] ?? null
        if (was === b) continue
        l.ring[i] = b
        const t = play(g, l).total
        if (t > best * 1.0001) best = t
        else l.ring[i] = was
      }
  },
  material: {
    name: 'Tempo',
    amount: (l) => l.tempo,
    rate: (g, l) => (0.05 + 0.012 * Object.values(l.level).reduce((a, b) => a + b, 0)) * g.stat('local'),
  },
}
