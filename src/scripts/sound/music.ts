import { random } from '../dom'

/** How long a beat lasts, and a bar of four. */
const BEAT = 60 / 96
export const BAR = 4 * BEAT

/** The bass note and the chord of each bar, as MIDI notes. */
const CHORDS = [
  [43, 67, 71, 74, 79],
  [40, 67, 71, 74, 76],
  [36, 67, 72, 76, 79],
  [38, 66, 69, 74, 78],
  [43, 67, 71, 74, 79],
  [47, 66, 71, 74, 78],
  [36, 67, 72, 74, 76],
  [38, 66, 69, 74, 76],
] as const

/** The order in which a bar plucks its chord, every half beat. */
const PATTERN = [0, 2, 1, 3, 2, 1, 3, 1]

/** The tune over each bar, as pairs of a beat and a note. */
const TUNE = [
  [[0, 83], [1.5, 81], [2, 79]], // prettier-ignore
  [[0, 76], [2, 79]], // prettier-ignore
  [[0, 81], [1, 79], [2, 76], [3, 74]], // prettier-ignore
  [[0, 74], [2.5, 76]], // prettier-ignore
  [[0, 79], [1.5, 81], [2, 83]], // prettier-ignore
  [[0, 86], [2, 83]], // prettier-ignore
  [[0, 81], [1.5, 79], [3, 76]], // prettier-ignore
  [[0, 78], [2, 74]], // prettier-ignore
]

const pitch = (note: number) => 440 * 2 ** ((note - 69) / 12)

/** A music box that writes its piece as it plays. Gives a function that plays a bar at a time. */
export function createMusicBox(
  c: BaseAudioContext,
  out: AudioNode,
  room: AudioNode,
) {
  const dust = c.createBuffer(1, c.sampleRate, c.sampleRate)
  dust.getChannelData(0).forEach((_, i, samples) => {
    samples[i] = Math.random() * 2 - 1
  })

  function amp(
    at: number,
    volume: number,
    attack: number,
    fade: number,
    pan = 0,
    echo = 0,
  ) {
    const gain = c.createGain()
    const panner = c.createStereoPanner()
    gain.gain.setValueAtTime(0, at)
    gain.gain.linearRampToValueAtTime(volume, at + attack)
    gain.gain.setTargetAtTime(0, at + attack, fade)
    panner.pan.value = pan
    gain.connect(panner).connect(out)
    if (echo) {
      const send = c.createGain()
      send.gain.value = echo
      panner.connect(send).connect(room)
    }
    return gain
  }

  function wave(
    type: OscillatorType,
    frequency: number,
    at: number,
    length: number,
    to: AudioNode,
  ) {
    const source = c.createOscillator()
    source.type = type
    source.frequency.value = frequency
    source.connect(to)
    source.start(at)
    source.stop(at + length)
  }

  function muffled(frequency: number, to: AudioNode) {
    const filter = c.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = frequency
    filter.Q.value = 0.3
    filter.connect(to)
    return filter
  }

  /** A soft pluck: the note, some warmth, a metal tine and the finger. */
  function pluck(
    note: number,
    at: number,
    volume: number,
    pan: number,
    fade = 0.38,
  ) {
    const f = pitch(note)
    const body = amp(at, volume, 0.003, fade, pan, 0.22)
    const warmth = amp(at, volume * 0.5, 0.003, fade * 0.4, pan)
    const tine = amp(at, volume * 0.07, 0.002, 0.035, pan)
    wave('sine', f, at, fade * 6, body)
    wave('triangle', f, at, fade * 3, muffled(f * 3, warmth))
    wave('sine', f * 5.4, at, 0.3, tine)

    const finger = c.createBufferSource()
    const filter = c.createBiquadFilter()
    finger.buffer = dust
    filter.type = 'bandpass'
    filter.frequency.value = 1800
    filter.Q.value = 0.7
    finger.connect(filter).connect(amp(at, volume * 0.12, 0.003, 0.004, pan))
    finger.start(at, random(0, 0.8), 0.028)
  }

  function bass(note: number, at: number, fade: number, volume: number) {
    const f = pitch(note)
    const edge = amp(at, volume * 0.4, 0.018, fade * 0.7)
    wave('sine', f, at, fade * 6, amp(at, volume, 0.018, fade))
    wave('triangle', f, at, fade * 6, muffled(320, edge))
  }

  /** A quiet chord that swells under the whole bar. */
  function pad(notes: number[], at: number) {
    const gain = c.createGain()
    const send = c.createGain()
    const filter = muffled(620, gain)
    gain.gain.setValueAtTime(0, at)
    gain.gain.linearRampToValueAtTime(0.012, at + BAR * 0.45)
    gain.gain.linearRampToValueAtTime(0, at + BAR * 1.35)
    gain.connect(out)
    send.gain.value = 0.5
    gain.connect(send).connect(room)
    for (const note of notes)
      for (const cents of [-4, 5])
        wave(
          'sawtooth',
          pitch(note) * 2 ** (cents / 1200),
          at,
          BAR * 1.36,
          filter,
        )
  }

  return function playBar(bar: number, start: number) {
    const [root, ...chord] = CHORDS[bar % 8]!
    const odd = bar % 2 === 1
    // A little late, like a person.
    const on = (beat: number) => start + beat * BEAT + random(0, 0.014)

    PATTERN.forEach((voice, i) => {
      if (i === 7 && !odd) return
      const volume = (i % 4 ? 0.1 : 0.14) * random(0.85, 1.1)
      pluck(chord[voice]! - 12, on(i / 2), volume, voice % 2 ? 0.28 : -0.28)
    })
    bass(root, on(0), 0.6, 0.2)
    if (odd) bass(root + 7, on(3), 0.22, 0.11)
    // The chords come in after two bars and the tune after four. It rests three bars in sixteen.
    if (bar > 1)
      pad(
        chord.slice(0, 3).map((note) => note - 12),
        start,
      )
    if (bar > 3 && bar % 16 < 13)
      for (const [beat, note] of TUNE[bar % 8]!)
        pluck(note!, on(beat!), 0.13, 0.05, 0.55)
  }
}
