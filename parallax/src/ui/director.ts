import { DARK_STARS } from '../data/constellations'
import { FEAT } from '../data/feats'
import { FIRSTS } from '../data/firsts'
import { ASIDES, FALLING, STORY } from '../data/story'
import { describe, parse } from '../core/effects'
import { CON, SKY } from '../core/game'
import type { PhaseId } from '../core/types'
import { app, redraw } from './app'
import { skyMap } from './skyview'

const queue: string[] = []
let free = 0
const LASTS = 7000

export function say(text: string) {
  queue.push(text)
}
export function toast(title: string, text: string) {
  const t = performance.now()
  app.toast = { title, text, t }
  setTimeout(() => {
    if (app.toast?.t === t) {
      app.toast = null
      redraw()
    }
  }, 5200)
  redraw()
}

/** Listens to the game and decides what the player is told, and when. */
export function direct() {
  setInterval(watch, 300)
  // Whatever a jump has skipped is written down, not read out.
  if (app.game.s.phase > 1 && !app.game.s.log.length) for (const l of due(true)) app.game.s.log.push(l.id)
  subscribe()
}

function subscribe() {
  const g = app.game
  g.on((e) => {
    if (e.type === 'star') {
      if (app.sky) skyMap().litStar(e.id)
      app.sound.chime(4 + (e.rank - 1) * 2, 4, 0.5)
      if (e.id.startsWith('dark.')) {
        const d = DARK_STARS.find((x) => `dark.${x.id}` === e.id)!
        toast(d.name, d.text)
      }
    }
    if (e.type === 'constellation') {
      if (app.sky) skyMap().finish(e.id)
      app.sound.chime(2, 9, 0.5)
      toast(SKY[e.id].name, parse(CON[e.id].bonus).options[0].map((x) => describe(x)).join(', '))
      say(CON[e.id].title)
    }
    if (e.type === 'first') {
      const f = FIRSTS.find((x) => x.id === e.id)!
      // The opening minutes are for silence.
      if (g.s.phase > 1 && !app.toast) toast(f.name, `${f.text}. All energy +2%`)
    }
    if (e.type === 'feat') {
      app.sound.chime(5, 5, 0.4)
      toast(e.text, `Feat · +${FEAT * 100}% energy for this phase`)
    }
    if (e.type === 'phase') arrive(e.to)
    if (e.type === 'swallow') {
      app.sound.thud(0.8)
      app.sound.note(-6, { vol: 0.5, dur: 5 })
      say(`${SKY[e.id].name}.`)
    }
    if (e.type === 'reborn') void reborn(e.echoes)
    redraw()
  })
}

function arrive(p: PhaseId) {
  app.view = null
  app.sky = false
  queue.length = 0
  app.toast = null
  free = performance.now() + (p === 2 ? 1200 : 2400)
  if (p <= 4 && app.host.place < p) app.host.glide(p)
  else app.host.go(p)
  app.place = p
  if (p === 9) app.quiet = performance.now() + 9500
  app.sound.chime(0, 10, 0.6)
  ;(app as any).save?.()
}

/** Give up the last thing there is. */
export function fall() {
  const secs = app.host.scene?.end?.() ?? 0
  app.view = null
  app.sky = false
  app.toast = null
  app.line = null
  app.hush = true
  app.sound.thud(1)
  redraw()
  setTimeout(() => app.game.fall(), secs * 1000)
}

async function reborn(echoes: number) {
  const g = app.game
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
  app.view = null
  app.sky = false
  app.toast = null
  queue.length = 0
  app.hush = true
  app.line = null
  app.host.leave()
  app.sound.play(1)
  app.sound.thud(1)
  redraw()
  await wait(3500)
  for (const text of FALLING[Math.min(3, g.s.cycle - 1)]) {
    app.line = { text, t: performance.now() }
    redraw()
    await wait(6200)
  }
  app.line = null
  app.sound.note(0, { vol: 0.8, dur: 5 })
  app.hush = false
  app.place = 1
  app.host.go(1)
  free = performance.now() + 3000
  redraw()
  setTimeout(() => toast(`${echoes} echoes`, 'You remember something. Tap the moon.'), 16000)
  ;(app as any).save?.()
}

function due(silent = false) {
  const g = app.game
  const s = g.s
  const p = g.progress()
  return STORY.filter(
    (l) => s.cycle >= l.from && s.cycle <= l.to && !s.log.includes(l.from === 4 ? `${l.id}@${s.cycle}` : l.id) && (l.phase < s.phase ? silent || (l.at > 0.9 && l.phase === s.phase - 1) : l.phase === s.phase && p >= l.at - 1e-6) && (!l.when || l.when(g)),
  )
}

function watch() {
  const g = app.game
  const s = g.s
  if (app.hush) return
  if (s.phase === 1 && (s.count.hits ?? 0) >= 10) {
    g.enter(2)
    return
  }
  const now = performance.now()
  if (now < free) return
  if (app.line) {
    app.line = null
    redraw()
  }
  if (app.away || (app.view && app.view !== 'panel')) return
  if (app.sky && s.phase < 10 && s.phase > 1) return // read in the scene, not over the map
  let text = queue.shift()
  if (!text) {
    // Past lines first, but only the newest if several are waiting.
    const l = due().sort((a, b) => a.phase - b.phase || a.at - b.at)
    const pick = l.length > 2 ? l.at(-1) : l[0]
    if (pick) {
      text = pick.text
      for (const x of l.length > 2 ? l : [pick]) s.log.push(x.from === 4 ? `${x.id}@${s.cycle}` : x.id)
    }
  }
  if (!text) {
    const a = ASIDES.find((x) => !s.log.includes(x.id) && x.when(g))
    if (a) {
      text = a.text
      s.log.push(a.id)
    }
  }
  if (!text) return
  app.line = { text, t: now }
  free = now + LASTS + 300
  redraw()
}

/** Go back to a place from earlier in this life, or return. */
export function visit(p: PhaseId) {
  app.view = null
  app.place = p
  app.host.go(p)
  redraw()
}
