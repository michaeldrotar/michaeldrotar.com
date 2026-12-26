/** All sound is synthesised: soft bells for events, a slow chord underneath. */
const KEYS: Record<number, { root: number; scale: number[]; chord: number[] }> = {
  1: { root: 45, scale: [0, 7, 12, 14, 19], chord: [0, 7] },
  2: { root: 45, scale: [0, 2, 4, 7, 9], chord: [0, 7, 16] },
  3: { root: 48, scale: [0, 2, 4, 7, 9], chord: [0, 7, 14, 16] },
  4: { root: 50, scale: [0, 2, 5, 7, 9], chord: [0, 7, 14, 21] },
  5: { root: 43, scale: [0, 3, 5, 7, 10], chord: [0, 7, 10, 15] },
  6: { root: 41, scale: [0, 2, 4, 7, 11], chord: [0, 7, 11, 16] },
  7: { root: 48, scale: [0, 2, 4, 7, 9], chord: [0, 4, 7, 14] },
  8: { root: 38, scale: [0, 3, 5, 7, 10], chord: [0, 7, 15, 19] },
  9: { root: 45, scale: [0, 2, 4, 6, 9], chord: [0, 7, 14, 18] },
  10: { root: 33, scale: [0, 1, 5, 7, 8], chord: [0, 7, 12, 13] },
}

export interface NoteOpts { vol?: number; dur?: number; type?: OscillatorType; pan?: number; delay?: number }

export class Sound {
  private ctx: AudioContext | null = null
  private out!: GainNode
  private fx!: GainNode
  private pad!: GainNode
  private wet!: GainNode
  private voices: { osc: OscillatorNode; gain: GainNode }[] = []
  private phase = 1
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
      this.pad = c.createGain()
      this.pad.connect(this.out)
      const rev = c.createConvolver()
      const len = c.sampleRate * 3.2
      const buf = c.createBuffer(2, len, c.sampleRate)
      for (let ch = 0; ch < 2; ch++) {
        const d = buf.getChannelData(ch)
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2
      }
      rev.buffer = buf
      this.wet = c.createGain()
      this.wet.gain.value = 0.5
      this.fx.connect(this.wet).connect(rev).connect(this.out)
      this.volume(this.level, this.music)
      this.drone(this.phase)
    } catch {
      this.ctx = null
    }
  }
  volume(level: number, music: number) {
    this.level = level
    this.music = music
    if (!this.ctx) return
    this.fx.gain.setTargetAtTime(level * 0.5, this.ctx.currentTime, 0.1)
    this.pad.gain.setTargetAtTime(music * 0.16, this.ctx.currentTime, 0.6)
  }
  suspend(yes: boolean) {
    if (yes) this.ctx?.suspend()
    else this.ctx?.resume()
  }

  /** Slow chord for a phase. */
  drone(phase: number) {
    this.phase = phase
    const c = this.ctx
    if (!c) return
    for (const v of this.voices) {
      v.gain.gain.setTargetAtTime(0, c.currentTime, 2)
      v.osc.stop(c.currentTime + 12)
    }
    const k = KEYS[phase] ?? KEYS[1]
    this.voices = k.chord.flatMap((n, i) =>
      [-1, 1].map((side) => {
        const osc = c.createOscillator()
        const gain = c.createGain()
        const pan = c.createStereoPanner()
        const low = c.createBiquadFilter()
        low.type = 'lowpass'
        low.frequency.value = 480
        osc.type = i === 0 ? 'sine' : 'triangle'
        osc.frequency.value = hz(k.root + n)
        osc.detune.value = side * (3 + i * 1.7)
        pan.pan.value = side * 0.6
        gain.gain.value = 0
        gain.gain.setTargetAtTime(0.32 / (1 + i * 0.6), c.currentTime + 0.5, 3)
        const lfo = c.createOscillator()
        const depth = c.createGain()
        lfo.frequency.value = 0.03 + 0.017 * i + (side + 1) * 0.006
        depth.gain.value = 0.12 / (1 + i)
        lfo.connect(depth).connect(gain.gain)
        lfo.start()
        osc.connect(low).connect(gain).connect(pan).connect(this.pad)
        osc.start()
        osc.onended = () => lfo.stop()
        return { osc, gain }
      }),
    )
  }

  /** A bell on the phase's scale. Any integer `degree` works; higher is higher. */
  note(degree: number, { vol = 0.5, dur = 1.6, type = 'sine', pan = 0, delay = 0 }: NoteOpts = {}) {
    const k = KEYS[this.phase] ?? KEYS[1]
    const n = k.scale.length
    const d = Math.round(degree)
    this.tone(k.root + 12 + 12 * Math.floor(d / n) + k.scale[((d % n) + n) % n], vol, dur, type, pan, delay)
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
    g.gain.setValueAtTime(vol * 0.8, c.currentTime)
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.5)
    o.connect(g).connect(this.fx)
    o.start()
    o.stop(c.currentTime + 0.5)
  }
}
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12)
