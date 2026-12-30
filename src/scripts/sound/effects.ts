import type { Toy } from '../../data/worlds'

/** One note for each thing caught, so catching them all climbs an octave. */
const SCALE = [523.25, 587.33, 659.25, 698.46, 783.99, 880, 987.77, 1046.5]
const CHORD = [523.25, 659.25, 783.99, 1046.5]
const POKES = [523.25, 587.33, 659.25, 783.99, 880, 1046.5]

interface Shape {
  /** Seconds until it is loudest. */
  attack?: number
  /** From -1 on the left to 1 on the right. */
  pan?: number
  /** How much of it the room gives back. */
  echo?: number
}

/** The sounds that answer what a visitor does. All are made here, from tones and noise. */
export function createEffects(
  c: BaseAudioContext,
  out: AudioNode,
  room: AudioNode,
) {
  const after = (delay: number) => c.currentTime + 0.01 + delay

  function envelope(
    delay: number,
    length: number,
    volume: number,
    { attack = 0.004, pan = 0, echo = 0 }: Shape,
  ) {
    const gain = c.createGain()
    const panner = c.createStereoPanner()
    gain.gain.setValueAtTime(0, after(delay))
    gain.gain.linearRampToValueAtTime(volume, after(delay + attack))
    gain.gain.exponentialRampToValueAtTime(0.0001, after(delay + length))
    panner.pan.value = pan
    gain.connect(panner).connect(out)
    if (echo) {
      const send = c.createGain()
      send.gain.value = echo
      panner.connect(send).connect(room)
    }
    return gain
  }

  function tone(
    pitch: number,
    delay: number,
    length: number,
    volume: number,
    {
      to = pitch,
      type = 'sine',
      muffle,
      echo = 0.25,
      ...shape
    }: Shape & { to?: number; type?: OscillatorType; muffle?: number } = {},
  ) {
    const source = c.createOscillator()
    source.type = type
    source.frequency.setValueAtTime(pitch, after(delay))
    if (to !== pitch)
      source.frequency.exponentialRampToValueAtTime(to, after(delay + length))
    let last: AudioNode = source
    if (muffle) {
      const filter = c.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.value = muffle
      last = source.connect(filter)
    }
    last.connect(envelope(delay, length, volume, { echo, ...shape }))
    source.start(after(delay))
    source.stop(after(delay + length + 0.02))
  }

  function noise(length: number, rough = 0) {
    const buffer = c.createBuffer(
      1,
      Math.ceil(c.sampleRate * length),
      c.sampleRate,
    )
    const samples = buffer.getChannelData(0)
    let level = 1
    for (let i = 0; i < samples.length; i++) {
      if (rough && i % 260 === 0) level = 1 - rough * Math.random()
      samples[i] = (Math.random() * 2 - 1) * level
    }
    const source = c.createBufferSource()
    source.buffer = buffer
    return source
  }

  function hiss(
    delay: number,
    length: number,
    volume: number,
    {
      pitch,
      to = pitch,
      focus = 1,
      rough = 0,
      echo = 0.1,
      ...shape
    }: Shape & { pitch: number; to?: number; focus?: number; rough?: number },
  ) {
    const source = noise(length, rough)
    const filter = c.createBiquadFilter()
    filter.type = 'bandpass'
    filter.Q.value = focus
    filter.frequency.setValueAtTime(pitch, after(delay))
    filter.frequency.exponentialRampToValueAtTime(to, after(delay + length))
    source
      .connect(filter)
      .connect(envelope(delay, length, volume, { echo, ...shape }))
    source.start(after(delay))
  }

  function bell(pitch: number, delay: number, volume: number, length: number) {
    tone(pitch, delay, length, volume, { echo: 0.4 })
    tone(pitch * 2.76, delay, length * 0.45, volume * 0.32)
    tone(pitch * 5.4, delay, length * 0.18, volume * 0.16)
  }

  function knock(pitch: number, volume: number) {
    tone(pitch, 0, 0.09, volume, { to: pitch * 0.62, type: 'triangle' })
    hiss(0, 0.02, volume * 0.4, { pitch: 3200 })
  }

  function confetti(delay: number, length: number, pieces: number) {
    for (let i = 0; i < pieces; i++) {
      const progress = i / pieces
      hiss(
        delay + length * progress ** 1.4 + Math.random() * 0.02,
        0.03,
        0.5 * (1 - progress * 0.75) * (0.5 + Math.random() * 0.5),
        {
          pitch: 3200 + Math.random() * 4200,
          focus: 2.5,
          attack: 0.002,
          pan: Math.random() * 1.2 - 0.6,
          echo: 0.15,
        },
      )
    }
  }

  /** What each world answers a poke with, on a note that fits the others. */
  const pokes: Record<Toy, (note: number, volume: number) => void> = {
    star: (note, volume) => tone(note * 2, 0, 0.5, 0.1 * volume, { echo: 0.7 }),
    bell: (note, volume) => bell(note, 0, 0.11 * volume, 0.8),
    bolt: (note, volume) =>
      tone(note * 2.2, 0, 0.16, 0.15 * volume, {
        to: note * 0.4,
        type: 'sawtooth',
        muffle: 4000,
      }),
    comet: (note, volume) => knock(note * 1.2, 0.24 * volume),
    coin: (_, volume) =>
      hiss(0, 0.1, 0.6 * volume, { pitch: 2600, to: 3600, rough: 0.8 }),
    paw: (_, volume) => {
      tone(190, 0, 0.08, 0.24 * volume, { to: 110 })
      hiss(0, 0.05, 0.07 * volume, { pitch: 700 })
    },
    ring: (note, volume) => knock(note * 1.8, 0.2 * volume),
    house: (note, volume) => {
      tone(note * 0.32, 0, 0.2, 0.22 * volume, { to: note * 0.32 * 0.38 })
      hiss(0, 0.05, 0.11 * volume, { pitch: 900 })
    },
  }

  return {
    /** A dry click, like a button going down and up. */
    click() {
      for (const [delay, volume] of [
        [0, 1],
        [0.052, 0.45],
      ] as const) {
        hiss(delay, 0.012, 1.2 * volume, {
          pitch: 2300,
          focus: 0.8,
          attack: 0.0008,
          echo: 0,
        })
        hiss(delay, 0.03, 0.75 * volume, {
          pitch: 420,
          focus: 0.9,
          attack: 0.001,
          echo: 0,
        })
      }
    },
    /** Goes along with the ribbon, from one side to the other. */
    swipe(direction: 1 | -1) {
      const source = noise(0.95)
      const filter = c.createBiquadFilter()
      const muffle = c.createBiquadFilter()
      const gain = c.createGain()
      const panner = c.createStereoPanner()
      const start = after(0)
      const [first, middle, last] =
        direction > 0 ? [1100, 2100, 3600] : [2700, 1700, 850]
      filter.type = 'bandpass'
      filter.Q.value = 0.9
      filter.frequency.setValueAtTime(first!, start)
      filter.frequency.exponentialRampToValueAtTime(middle!, start + 0.5)
      filter.frequency.exponentialRampToValueAtTime(last!, start + 0.95)
      muffle.type = 'lowpass'
      muffle.frequency.value = 5200
      gain.gain.setValueAtTime(0, start)
      gain.gain.linearRampToValueAtTime(0.08, start + 0.2)
      gain.gain.linearRampToValueAtTime(0.32, start + 0.55)
      gain.gain.linearRampToValueAtTime(0, start + 0.94)
      panner.pan.setValueAtTime(-0.75 * direction, start)
      panner.pan.linearRampToValueAtTime(0.75 * direction, start + 0.9)
      source
        .connect(filter)
        .connect(muffle)
        .connect(gain)
        .connect(panner)
        .connect(out)
      source.start(start)
    },
    caught(count: number) {
      tone(260, 0, 0.07, 0.26, { to: 560, attack: 0.003, echo: 0.1 })
      confetti(0.03, 0.42, 16)
      bell(SCALE[count - 1]!, 0.05, 0.08, 0.8)
    },
    all() {
      confetti(0, 1.5, 48)
      CHORD.forEach((note, i) => bell(note, 0.1 + i * 0.13, 0.07, 1.4))
    },
    poke(kind: Toy, volume = 1) {
      const note = POKES[Math.floor(Math.random() * POKES.length)]!
      pokes[kind](note, volume)
    },
  }
}

export type Effects = ReturnType<typeof createEffects>
