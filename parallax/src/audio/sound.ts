import { Composer, MOODS, type Bar, type Tone } from './compose'

/** All sound is synthesised: soft bells for events, and music that is written as it plays. */
const SCALES: Record<number, number[]> = {
  1: [0, 7, 12, 14, 19],
  2: [0, 2, 4, 7, 9],
  3: [0, 2, 4, 7, 9],
  4: [0, 2, 5, 7, 9],
  5: [0, 3, 5, 7, 10],
  6: [0, 2, 4, 7, 11],
  7: [0, 2, 4, 7, 9],
  8: [0, 3, 5, 7, 10],
  9: [0, 2, 4, 6, 9],
  10: [0, 1, 5, 7, 8],
}

export interface NoteOpts { vol?: number; dur?: number; type?: OscillatorType; pan?: number; delay?: number }

export class Sound {
  private ctx: AudioContext | null = null
  private out!: GainNode
  private fx!: GainNode
  private tune!: GainNode
  private wet!: GainNode
  private hiss!: AudioBuffer
  private composer: Composer | null = null
  private bars: { at: number; bar: Bar }[] = []
  private nextBar = 0
  private step = 0
  private phase = 1
  /** How lively the scene is, 0 to 1. The music follows. */
  heat = 0.4
  private last = new Map<string, number>()
  level = 0.7
  music = 0.5

  /** Browsers only allow sound after a gesture. */
  unlock() {
    if (this.ctx) return void (this.ctx.state === 'suspended' && document.hasFocus() && this.ctx.resume())
    try {
      const c = (this.ctx = new AudioContext())
      this.out = c.createGain()
      const limit = c.createDynamicsCompressor()
      this.out.connect(limit).connect(c.destination)
      this.fx = c.createGain()
      this.fx.connect(this.out)
      this.tune = c.createGain()
      this.tune.connect(this.out)
      const rev = c.createConvolver()
      const len = c.sampleRate * 3.2
      const buf = c.createBuffer(2, len, c.sampleRate)
      for (let ch = 0; ch < 2; ch++) {
        const d = buf.getChannelData(ch)
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2
      }
      rev.buffer = buf
      this.hiss = buf
      this.wet = c.createGain()
      this.wet.gain.value = 0.5
      this.fx.connect(this.wet).connect(rev).connect(this.out)
      this.tune.connect(this.wet)
      this.volume(this.level, this.music)
      this.play(this.phase)
      setInterval(() => this.write(), 100)
    } catch {
      this.ctx = null
    }
  }
  volume(level: number, music: number) {
    this.level = level
    this.music = music
    if (!this.ctx) return
    this.fx.gain.setTargetAtTime(level * 0.5, this.ctx.currentTime, 0.1)
    this.tune.gain.setTargetAtTime(music * 0.85, this.ctx.currentTime, 0.6)
  }
  suspend(yes: boolean) {
    if (yes) this.ctx?.suspend()
    else this.ctx?.resume()
  }

  /** Change to a phase's music, from the next bar. */
  play(phase: number) {
    if (this.composer?.phase === phase) return
    this.phase = phase
    this.heat = 0.4
    if (this.ctx) this.composer = new Composer(phase)
  }

  /** Keep a little more written than has been heard. */
  private write() {
    const c = this.ctx!
    if (c.state !== 'running' || !this.composer) return
    if (this.nextBar < c.currentTime) this.nextBar = c.currentTime + 0.15
    while (this.nextBar < c.currentTime + 0.6) {
      this.composer.heat = this.heat
      const bar = this.composer.next()
      const beat = 60 / bar.bpm
      this.bars = [...this.bars.slice(-2), { at: this.nextBar, bar }]
      if (this.music > 0) for (const t of bar.tones) this.perform(t, this.nextBar + t.at * beat + (t.voice === 'pad' ? 0 : Math.random() * 0.012), t.len * beat)
      this.nextBar += 4 * beat
    }
  }

  private perform({ voice, midi, vel, pan }: Tone, t: number, len: number) {
    const c = this.ctx!
    const g = c.createGain()
    const p = c.createStereoPanner()
    const low = c.createBiquadFilter()
    p.pan.value = pan
    low.type = 'lowpass'
    low.connect(g).connect(p).connect(this.tune)
    const osc = (type: OscillatorType, mult: number, amp: number, end: number, detune = 0) => {
      const o = c.createOscillator()
      const og = c.createGain()
      o.type = type
      o.frequency.value = hz(midi) * mult
      o.detune.value = detune
      og.gain.value = amp
      o.connect(og).connect(low)
      o.start(t)
      o.stop(end)
      return o
    }
    /** Rise to `peak`, then fall away so that it is gone by `end`. */
    const shape = (peak: number, attack: number, end: number) => {
      g.gain.setValueAtTime(0.0001, t)
      g.gain.linearRampToValueAtTime(peak * vel, t + attack)
      g.gain.exponentialRampToValueAtTime(0.0001, end)
    }
    if (voice === 'pad') {
      const end = t + len * 1.5
      low.frequency.setValueAtTime(420, t)
      low.frequency.linearRampToValueAtTime(900 + 700 * this.heat, t + len * 0.5)
      low.frequency.linearRampToValueAtTime(400, end)
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime(0.05 * vel, t + len * 0.35)
      g.gain.setValueAtTime(0.05 * vel, t + len * 0.8)
      g.gain.linearRampToValueAtTime(0, end)
      osc('triangle', 1, 1, end, -6)
      osc('sawtooth', 1, 0.3, end, 7)
    } else if (voice === 'bass') {
      low.frequency.setValueAtTime(700, t)
      low.frequency.exponentialRampToValueAtTime(180, t + len + 0.1)
      shape(0.24, 0.015, t + len + 0.25)
      osc('triangle', 1, 1, t + len + 0.25)
      osc('sine', 2, 0.25, t + len + 0.25)
    } else if (voice === 'pluck') {
      low.frequency.value = 2600
      shape(0.085, 0.006, t + 0.9)
      osc('triangle', 1, 1, t + 0.9)
      osc('sine', 3, 0.18, t + 0.9)
    } else if (voice === 'lead') {
      low.frequency.value = 2200
      shape(0.13, 0.03, t + len + 0.7)
      const o = osc('triangle', 1, 0.8, t + len + 0.7)
      osc('sine', 2, 0.2, t + len + 0.7)
      const v = c.createOscillator()
      const depth = c.createGain()
      v.frequency.value = 5
      depth.gain.setValueAtTime(0, t)
      depth.gain.linearRampToValueAtTime(8, t + 0.7)
      v.connect(depth).connect(o.detune)
      v.start(t)
      v.stop(t + len + 0.7)
    } else if (voice === 'kick') {
      low.frequency.value = 400
      shape(0.3, 0.005, t + 0.32)
      osc('sine', 1, 1, t + 0.32).frequency.exponentialRampToValueAtTime(40, t + 0.15)
    } else {
      low.type = 'highpass'
      low.frequency.value = 6500
      shape(0.05, 0.002, t + 0.07)
      const n = c.createBufferSource()
      n.buffer = this.hiss
      n.connect(low)
      n.start(t, 0, 0.08)
    }
  }

  /** The next note of a tune that follows the music's chords, so that a rally plays a melody. */
  reply(mine: boolean, lift = 0, o: NoteOpts = {}) {
    const now = this.ctx?.currentTime ?? 0
    const chord = this.bars.findLast((b) => b.at <= now)?.bar.chord
    if (!chord) return this.note(mine ? 0 : 3, o)
    const i = TURNS[this.step++ % TURNS.length] + lift
    this.tone(chord[i % 3] + 12 * (1 + Math.floor(i / 3)) + (mine ? 0 : 12), o.vol ?? 0.5, o.dur ?? 1.6, o.type ?? 'sine', o.pan ?? 0, 0)
  }

  /** A bell on the phase's scale. Any integer `degree` works; higher is higher. */
  /** 0 to 1: quieter while something covers the scene that is playing. */
  near = 1
  note(degree: number, { vol = 0.5, dur = 1.6, type = 'sine', pan = 0, delay = 0 }: NoteOpts = {}) {
    const scale = SCALES[this.phase]
    const root = MOODS[this.phase].root + (this.bars.at(-1)?.bar.shift ?? 0)
    const n = scale.length
    const d = Math.round(degree)
    this.tone(root + 12 + 12 * Math.floor(d / n) + scale[((d % n) + n) % n], vol * this.near, dur, type, pan, delay)
  }
  private tone(midi: number, vol: number, dur: number, type: OscillatorType, pan: number, delay: number) {
    const c = this.ctx
    if (!c || c.state !== 'running' || this.level <= 0) return
    // Do not let dense scenes stack the same pitch into noise.
    const key = `${midi}`
    if (!delay && c.currentTime - (this.last.get(key) ?? -1) < 0.045) return
    this.last.set(key, c.currentTime)
    while (midi > 100) midi -= 12
    const t = c.currentTime + delay
    const g = c.createGain()
    const p = c.createStereoPanner()
    p.pan.value = Math.max(-1, Math.min(1, pan))
    g.connect(p).connect(this.fx)
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(vol * 0.35, t + 0.008)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    for (const [m, a] of [[1, 1], [2.01, 0.28], [3.02, 0.1]] as const) {
      const o = c.createOscillator()
      const og = c.createGain()
      o.type = type
      o.frequency.value = hz(midi) * m
      og.gain.value = a
      o.connect(og).connect(g)
      o.start(t)
      o.stop(t + dur)
    }
  }
  /** Rising arpeggio for something good. */
  chime(from = 5, n = 4, vol = 0.5) {
    for (let i = 0; i < n; i++) this.note(from + i * 2, { vol: vol * (1 - i * 0.1), dur: 2.4, delay: i * 0.09 })
  }
  /** Soft low thud. */
  thud(vol = 0.5) {
    const c = this.ctx
    if (!c || c.state !== 'running') return
    const o = c.createOscillator()
    const g = c.createGain()
    o.frequency.setValueAtTime(110, c.currentTime)
    o.frequency.exponentialRampToValueAtTime(38, c.currentTime + 0.25)
    g.gain.setValueAtTime(vol * 0.8 * this.near, c.currentTime)
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.5)
    o.connect(g).connect(this.fx)
    o.start()
    o.stop(c.currentTime + 0.5)
  }
}
/** The shape of a rally's tune, as steps up the chord. */
const TURNS = [0, 1, 2, 1, 3, 2, 4, 2, 1, 2, 3, 1, 2, 0, 1, 0]
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12)
