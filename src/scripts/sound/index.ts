import type { Toy } from '../../data/worlds'
import { $ } from '../dom'
import { createEffects, type Effects } from './effects'
import { BAR, createMusicBox } from './music'

// Sound is off until someone asks for it. The effects only answer what the
// visitor does, never the slideshow.

const VOLUME = 0.4
const MUSIC_VOLUME = 0.62

const button = $('#sound')
let on = false
let audio: Audio | null = null
let music: { gains: GainNode[]; timer: number } | null = null
let lastPoke = 0

interface Audio {
  context: AudioContext
  out: GainNode
  hall: ConvolverNode
  effects: Effects
}

/** The echo of a room, made from noise that dies away. A higher `falloff` is a deader room. */
function createRoom(
  context: AudioContext,
  seconds: number,
  falloff: number,
  sample: (progress: number, last: number) => number,
) {
  const length = Math.round(context.sampleRate * seconds)
  const buffer = context.createBuffer(2, length, context.sampleRate)
  for (const channel of [0, 1]) {
    const samples = buffer.getChannelData(channel)
    let last = 0
    for (let i = 0; i < length; i++) {
      last = sample(i / length, last)
      samples[i] = last * (1 - i / length) ** falloff
    }
  }
  const room = context.createConvolver()
  room.buffer = buffer
  return room
}

const whiteNoise = () => Math.random() * 2 - 1

function wake(): Audio {
  const context = new AudioContext()
  const out = context.createGain()
  out.gain.value = 0
  out.connect(context.createDynamicsCompressor()).connect(context.destination)
  const room = createRoom(context, 1.8, 3, whiteNoise)
  // A warmer one for the music: its noise loses the high end as it fades.
  const hall = createRoom(
    context,
    2.6,
    2.6,
    (progress, last) => last + (whiteNoise() - last) * (0.5 - progress * 0.42),
  )
  room.connect(out)
  hall.connect(out)
  return { context, out, hall, effects: createEffects(context, out, room) }
}

function stopMusic() {
  if (!music || !audio) return
  const { gains, timer } = music
  music = null
  clearInterval(timer)
  for (const { gain } of gains)
    gain.setTargetAtTime(0, audio.context.currentTime, 0.125)
  setTimeout(() => gains.forEach((gain) => gain.disconnect()), 1000)
}

function startMusic({ context, out, hall }: Audio) {
  stopMusic()
  const now = context.currentTime
  const gains = [out, hall].map((to) => {
    const node = context.createGain()
    node.gain.setValueAtTime(0, now)
    node.gain.linearRampToValueAtTime(MUSIC_VOLUME, now + 1.5)
    node.connect(to)
    return node
  })
  const playBar = createMusicBox(context, gains[0]!, gains[1]!)
  let bar = 0
  let next = now + 0.12
  const writeAhead = () => {
    for (; next < context.currentTime + 1.2; next += BAR) playBar(bar++, next)
  }
  writeAhead()
  music = { gains, timer: window.setInterval(writeAhead, 250) }
}

export function play<Name extends keyof Effects>(
  name: Name,
  ...args: Parameters<Effects[Name]>
) {
  if (!on || !audio) return
  const effect = audio.effects[name] as (
    ...args: Parameters<Effects[Name]>
  ) => void
  effect(...args)
}

/** A fast drag pokes far more often than anyone could tell apart. */
export function poke(kind: Toy, volume?: number) {
  const now = performance.now()
  if (now - lastPoke < 85) return
  lastPoke = now
  play('poke', kind, volume)
}

export function toggleSound() {
  on = !on
  button.classList.toggle('loud', on)
  button.ariaLabel = on ? 'Mute' : 'Turn sound on'
  audio ??= wake()
  if (on) audio.context.resume()
  audio.out.gain.setTargetAtTime(
    on ? VOLUME : 0,
    audio.context.currentTime,
    0.005,
  )
  play('click')
  if (on) startMusic(audio)
  else stopMusic()
}

export function startSound() {
  button.addEventListener('click', toggleSound)
  // Nothing plays on while they're looking at something else.
  document.addEventListener('visibilitychange', () => {
    if (!audio || !on) return
    if (document.hidden) audio.context.suspend()
    else audio.context.resume()
  })
}
