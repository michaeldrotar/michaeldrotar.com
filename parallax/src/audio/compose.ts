/**
 * Writes each phase's music, a bar at a time and never the same way twice.
 *
 * A piece is a chain of eight-bar sections. Each one picks a chord progression,
 * a set of instruments and a short tune, states the tune, answers it, varies it
 * and lets it rest. `heat` (0 to 1) is how lively the scene is: it chooses
 * fuller sections and adds notes to the ones being played.
 */
export type Voice = 'pad' | 'bass' | 'pluck' | 'lead' | 'kick' | 'tick'
/** `at` and `len` are in beats, from the start of the bar. */
export interface Tone { voice: Voice; midi: number; at: number; len: number; vel: number; pan: number }
export interface Bar { bpm: number; part: PartName; tones: Tone[]; chord: number[]; shift: number }

type PartName = 'open' | 'walk' | 'song' | 'full' | 'bare' | 'rest'
const PARTS: Record<PartName, { voices: Voice[]; heat: number }> = {
  rest: { voices: ['pad', 'lead'], heat: 0 },
  open: { voices: ['pad', 'pluck'], heat: 0.15 },
  walk: { voices: ['pad', 'bass', 'pluck'], heat: 0.4 },
  song: { voices: ['pad', 'bass', 'lead', 'tick'], heat: 0.55 },
  bare: { voices: ['bass', 'pluck', 'lead', 'kick', 'tick'], heat: 0.7 },
  full: { voices: ['pad', 'bass', 'pluck', 'lead', 'kick', 'tick'], heat: 0.95 },
}

interface Mood { root: number; mode: number[]; bpm: number; parts: PartName[]; turns: number[][] }
const MAJOR = [0, 2, 4, 5, 7, 9, 11]
const LYDIAN = [0, 2, 4, 6, 7, 9, 11]
const MIXOLYDIAN = [0, 2, 4, 5, 7, 9, 10]
const DORIAN = [0, 2, 3, 5, 7, 9, 10]
const MINOR = [0, 2, 3, 5, 7, 8, 10]
const PHRYGIAN = [0, 1, 3, 5, 7, 8, 10]

/** Roots match the bells in `sound.ts`. A turn is four chords, as steps of the mode, each held for one bar. */
export const MOODS: Record<number, Mood> = {
  1: { root: 45, mode: MAJOR, bpm: 50, parts: ['rest', 'open'], turns: [[0, 0, 5, 5], [0, 3, 0, 4], [5, 3, 0, 0]] },
  2: { root: 45, mode: MAJOR, bpm: 84, parts: ['open', 'walk', 'song', 'bare', 'full', 'rest'], turns: [[0, 5, 3, 4], [0, 2, 3, 3], [5, 3, 0, 4], [3, 4, 2, 5], [1, 3, 0, 0], [0, 4, 5, 3]] },
  3: { root: 48, mode: MAJOR, bpm: 96, parts: ['walk', 'song', 'bare', 'full', 'open'], turns: [[3, 0, 4, 5], [0, 4, 1, 3], [5, 4, 3, 4], [3, 3, 0, 4], [1, 5, 3, 0], [0, 2, 5, 3]] },
  4: { root: 50, mode: MIXOLYDIAN, bpm: 90, parts: ['open', 'walk', 'bare', 'song', 'full'], turns: [[0, 6, 3, 0], [0, 4, 6, 3], [5, 3, 0, 6], [3, 0, 6, 6]] },
  5: { root: 43, mode: DORIAN, bpm: 100, parts: ['walk', 'bare', 'full', 'open', 'song'], turns: [[0, 3, 0, 6], [0, 2, 3, 6], [5, 6, 0, 0], [3, 6, 2, 0]] },
  6: { root: 41, mode: LYDIAN, bpm: 66, parts: ['rest', 'open', 'walk', 'song'], turns: [[0, 1, 5, 4], [0, 4, 1, 0], [5, 2, 1, 0], [2, 5, 1, 4]] },
  7: { root: 48, mode: MAJOR, bpm: 76, parts: ['open', 'song', 'walk', 'full', 'rest'], turns: [[0, 3, 5, 4], [3, 4, 0, 2], [5, 2, 3, 0], [1, 4, 0, 5]] },
  8: { root: 38, mode: MINOR, bpm: 58, parts: ['rest', 'open', 'song', 'walk'], turns: [[0, 5, 2, 6], [0, 3, 5, 4], [5, 6, 0, 0], [3, 0, 5, 6]] },
  9: { root: 45, mode: LYDIAN, bpm: 72, parts: ['open', 'song', 'rest', 'walk', 'full'], turns: [[0, 1, 0, 4], [5, 1, 4, 0], [2, 1, 5, 4], [0, 4, 5, 1]] },
  10: { root: 33, mode: PHRYGIAN, bpm: 46, parts: ['rest', 'open', 'walk'], turns: [[0, 1, 0, 6], [0, 5, 1, 0], [3, 1, 0, 0], [5, 6, 0, 1]] },
}

/** Beat patterns for two bars of tune; the gaps matter as much as the notes. */
const TUNES = [
  [0, 1.5, 2, 4, 5.5],
  [0, 1, 2.5, 3, 6],
  [0.5, 1, 2, 3.5, 4],
  [0, 3, 4, 4.5, 5],
  [1, 1.5, 2, 4, 6, 6.5],
  [0, 2, 3, 3.5, 5],
  [0, 0.5, 1.5, 4, 4.5, 5.5],
]
const FIGURES = [
  [0, 2, 1, 3, 2, 4, 3, 1],
  [0, 1, 2, 4, 3, 2, 1, 2],
  [4, 2, 3, 1, 2, 0, 1, 2],
  [0, 3, 1, 4, 2, 3, 0, 1],
  [2, 4, 3, 5, 4, 2, 1, 3],
]
const BASS = [
  [[0, 0, 1.8], [2, 4, 1.6]],
  [[0, 0, 2.6], [3, 4, 0.8]],
  [[0, 0, 1.2], [1.5, 0, 0.8], [2.5, 4, 1.2]],
  [[0, 0, 0.9], [1, 7, 0.8], [2, 4, 0.9], [3, 2, 0.8]],
]
const SHIFTS = [0, 5, -2, 3, -4]

export class Composer {
  heat = 0.4
  private bar = 0
  private shift = 0
  private sections = 0
  private part: PartName | null = null
  private turn: number[] = []
  private back: number[] = []
  private tune: { at: number; step: number }[] = []
  private figure = FIGURES[0]
  private bass = BASS[0]
  private hand: number[] = []

  constructor(readonly phase: number, private rnd: () => number = Math.random) {}

  private pick<T>(list: readonly T[], not?: T): T {
    const from = list.length > 1 ? list.filter((x) => x !== not) : list
    return from[Math.floor(this.rnd() * from.length)]
  }

  private section() {
    const m = MOODS[this.phase]
    // The first section is always the phase's quietest way in; after that, whatever suits the scene.
    if (!this.part) this.part = m.parts[0]
    else {
      const far = (p: PartName) => Math.abs(PARTS[p].heat - this.heat) + this.rnd() * 0.7
      this.part = m.parts.filter((p) => p !== this.part).map((p) => [far(p), p] as const).sort((a, b) => a[0] - b[0])[0][1]
    }
    if (this.sections && this.sections % 4 === 0) this.shift = this.pick(SHIFTS, this.shift)
    this.sections++
    this.turn = this.pick(m.turns, this.turn)
    this.back = this.pick(m.turns, this.turn)
    this.figure = this.pick(FIGURES, this.figure)
    this.bass = this.pick(BASS, this.bass)
    let step = this.pick([2, 4, 5, 7])
    this.tune = this.pick(TUNES).map((at) => {
      const t = { at, step }
      step += this.pick([-2, -1, -1, 1, 1, 2, 3])
      if (step > 9) step -= 4
      if (step < 0) step += 3
      return t
    })
  }

  next(): Bar {
    const k = this.bar++ % 8
    if (k === 0) this.section()
    const m = MOODS[this.phase]
    const { rnd, heat } = this
    const voices = PARTS[this.part!].voices
    const deg = (k < 4 ? this.turn : this.back)[k % 4]
    const base = m.root + this.shift
    /** A step of the mode, counted from the key's root. */
    const at = (step: number) => base + 12 * Math.floor(step / 7) + m.mode[((step % 7) + 7) % 7]
    const chord = [0, 2, 4, ...(k % 2 ? [8] : [6])].map((s) => at(deg + s))
    const tones: Tone[] = []
    const add = (voice: Voice, midi: number, t: number, len: number, vel: number, pan = 0) => tones.push({ voice, midi, at: t, len, vel: vel * (0.85 + rnd() * 0.3), pan })

    if (voices.includes('pad')) {
      // Each finger moves to the nearest note of the new chord, without straying far from the middle.
      const near = (n: number, to: number) => n + 12 * Math.round((to - n) / 12)
      const home = [55, 59, 64, 69]
      const old = this.hand.length ? this.hand : home
      this.hand = chord.map((n, i) => near(n, old[i] * 0.6 + home[i] * 0.4))
      this.hand.forEach((n, i) => add('pad', n, 0, 4, i ? 0.8 : 1, (i / 3 - 0.5) * 1.2))
    }
    if (voices.includes('bass')) {
      const low = at(deg) - (at(deg) > 50 ? 12 : 0)
      for (const [t, s, len] of this.bass) if (!t || rnd() < 0.85) add('bass', low + at(deg + s) - at(deg), t, len, t ? 0.7 : 1)
      if (k === 7) add('bass', low + at(deg + 1) - at(deg), 3.5, 0.5, 0.6)
    }
    if (voices.includes('pluck')) {
      const fill = 0.35 + 0.5 * heat
      this.figure.forEach((s, i) => {
        if (rnd() > (i % 2 ? fill : fill + 0.25) || (k === 7 && i > 3)) return
        const n = chord[s % 4] + 12 * (1 + Math.floor(s / 4))
        add('pluck', n > 84 ? n - 12 : n, i / 2, 0.9, i % 4 ? 0.65 : 0.9, i % 2 ? 0.45 : -0.45)
      })
    }
    if (voices.includes('lead')) {
      // Said, answered a little differently, said again, and left to ring.
      const half = k % 2
      if (k < 6)
        for (const n of this.tune) {
          const t = n.at - half * 4
          if (t < 0 || t >= 4) continue
          const turned = k > 1 && k < 4 && half ? 1 : k > 3 && half ? -2 : 0
          let s = n.step + turned
          // Long and strong beats belong to the chord.
          if (t % 2 === 0) while (![0, 2, 4].includes((((s - deg) % 7) + 7) % 7)) s--
          add('lead', at(s) + 12, t, 1.4, 0.9, 0.12)
        }
      else if (k === 6) add('lead', at(deg + 4) + 12, 0, 5, 0.75, 0.12)
    }
    if (voices.includes('kick')) for (const t of heat > 0.6 ? [0, 1.5, 2] : [0, 2]) add('kick', 36, t, 0.3, t % 2 ? 0.5 : 0.9)
    if (voices.includes('tick'))
      for (let i = 1; i < 8; i++) if (i % 4 === 2 || (rnd() < heat * 0.6 && k !== 6)) add('tick', 84, i / 2, 0.1, i % 4 === 2 ? 0.9 : 0.45, i % 2 ? 0.5 : -0.3)
    return { bpm: m.bpm, part: this.part!, tones, chord, shift: this.shift }
  }
}
