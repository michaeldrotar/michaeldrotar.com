import { describe, expect, it } from 'vitest'
import { Composer, MOODS } from '../src/audio/compose'

const write = (phase: number, bars: number, heat = 0.5, from = 3) => {
  let seed = from
  const c = new Composer(phase, () => ((seed = (seed * 48271) % 2147483647) / 2147483647))
  c.heat = heat
  return Array.from({ length: bars }, () => c.next())
}
const PHASES = Object.keys(MOODS).map(Number)

describe('the music', () => {
  it('stays in key and within hearing in every phase', () => {
    for (const p of PHASES)
      for (const heat of [0, 1])
        for (const bar of write(p, 200, heat))
          for (const t of bar.tones) {
            if (t.voice === 'kick' || t.voice === 'tick') continue
            const step = (((t.midi - MOODS[p].root - bar.shift) % 12) + 12) % 12
            expect(MOODS[p].mode, `phase ${p} ${t.voice} ${t.midi}`).toContain(step)
            expect(t.midi).toBeGreaterThanOrEqual(24)
            expect(t.midi).toBeLessThanOrEqual(100)
          }
  })

  it('never plays the same section twice running', () => {
    for (const p of PHASES) {
      const bars = write(p, 400)
      const sections = Array.from({ length: 50 }, (_, i) => JSON.stringify(bars.slice(i * 8, i * 8 + 8)))
      expect(new Set(sections).size, `phase ${p}`).toBe(50)
      for (let i = 8; i < 400; i += 8) expect(bars[i].part, `phase ${p} bar ${i}`).not.toBe(bars[i - 8].part)
    }
  })

  it('changes chord within each section, and key now and then', () => {
    for (const p of PHASES) {
      const bars = write(p, 160)
      for (let i = 0; i < 160; i += 8) expect(new Set(bars.slice(i, i + 8).map((b) => b.chord[0])).size).toBeGreaterThan(1)
      expect(new Set(bars.map((b) => b.shift)).size, `phase ${p}`).toBeGreaterThan(2)
    }
  })

  it('fills out as the scene gets livelier', () => {
    const notes = (heat: number) => write(2, 200, heat).reduce((n, b) => n + b.tones.length, 0)
    expect(notes(0.9)).toBeGreaterThan(notes(0.1) * 1.3)
  })
})
