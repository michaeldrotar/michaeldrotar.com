import '@fontsource-variable/outfit'
import '@fontsource-variable/fraunces'
import { render } from 'preact'
import { Sound } from './audio/sound'
import { BRIEF, Game, SKY } from './core/game'
import { jump } from './core/jump'
import { clear, fresh, load, store, unread, useSlot } from './core/save'
import type { PhaseId } from './core/types'
import { Gfx } from './gfx/gfx'
import { Host } from './scenes/host'
import { app, redraw } from './ui/app'
import { direct, toast } from './ui/director'
import { press } from './ui/keys'
import { runSaved } from './ui/saved'
import { Shell } from './ui/shell'
import './ui/style.css'

const q = new URLSearchParams(location.search)
app.dev = q.has('dev')
if (app.dev) useSlot('dev')

function start() {
  const ui = document.getElementById('ui')!
  let gfx: Gfx
  try {
    gfx = new Gfx(document.getElementById('view') as HTMLCanvasElement, document.getElementById('over') as HTMLCanvasElement)
  } catch {
    ui.innerHTML = '<p style="position:fixed;inset:0;display:grid;place-items:center;text-align:center;padding:2rem">Parallax couldn’t start. Check that WebGL 2 is enabled or try another browser.</p>'
    return
  }
  const saved = load()
  const game = app.dev && q.has('phase') ? jump(+q.get('phase')! as PhaseId, +(q.get('at') ?? 0.4)) : new Game(saved ?? fresh())
  const sound = new Sound()
  sound.volume(game.s.settings.sound, game.s.settings.music)
  gfx.quality = game.s.settings.quality
  app.game = game
  app.sound = sound
  app.host = new Host(game, gfx, sound)
  if (app.dev) (window as any).px = { app, game, host: app.host, redraw, jump, clear, store, sky: (id: string) => SKY[id] }
  const back = () => {
    const a = game.away()
    // Once it is known how saved time works, only a long absence deserves a greeting.
    const known = a.saved > 0 && game.s.count.saved
    if (a.saved) game.s.count.saved = 1
    if (a.real > (known ? 3600 : BRIEF)) app.away = a
  }
  if (saved && !q.has('phase')) back()

  direct()
  render(<Shell />, ui)
  app.place = game.s.phase
  app.host.go(app.place)
  app.host.listen(document.getElementById('view')!)
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    app.keyed = true
    if (press(e)) e.preventDefault()
  })
  // A clicked button lets go of the keyboard, so that the keys keep playing.
  addEventListener('click', (e) => e.detail > 0 && (e.target as Element).closest?.('button, [role="button"]') && (document.activeElement as HTMLElement | null)?.blur())
  addEventListener('keyup', (e) => app.host.key(e.code, false))

  // Only one tab may play, or they would overwrite each other's progress.
  let lost = false
  app.owner = !navigator.locks
  navigator.locks?.request(app.dev ? 'parallax-dev' : 'parallax', { ifAvailable: true }, (lock) => {
    app.owner = !!lock
    if (!lock && !app.dev) {
      app.warn = 'Only the other tab is saving. Close it to play here.'
      redraw()
      // Pick up where the other tab left off, once it is closed.
      navigator.locks.request('parallax', () => location.reload())
      return
    }
    return new Promise(() => {})
  })
  const save = () => {
    if (app.owner) app.warn = store(game.s) ? (lost ? 'Reload to restore the picture.' : '') : 'Can’t save here. Copy your code in Settings.'
  }
  if (unread) toast('Couldn’t read your last save', 'It’s been set aside. A new game has begun.')
  ;(app as any).save = save
  ;(app as any).erase = () => (app.owner = false)

  // Phones take the graphics away from sleeping tabs. The game goes on; the picture needs a fresh start.
  const view = document.getElementById('view')!
  const again = () => { save(); location.reload() }
  view.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; save(); redraw() })
  view.addEventListener('webglcontextrestored', again)

  let last = performance.now()
  let since = 0
  let step: number | null = null
  const frame = (now: number) => {
    const dt = step ?? (now - last) / 1000
    last = now
    // A long gap means the tab or the computer slept: treat it as time away. Only the wall clock sees both.
    if (step === null && Math.abs(game.now() - game.s.last) > 30000) {
      back()
      redraw()
    } else game.tick(Math.min(dt, 30))
    runSaved(dt)
    if (!lost) app.host.frame(dt)
    since += dt
    if (since > 10) {
      since = 0
      save()
    }
  }
  const loop = (now: number) => {
    requestAnimationFrame(loop)
    if (step === null) frame(now)
  }
  requestAnimationFrame(loop)
  // Exact, repeatable frames for recording.
  if (app.dev) (window as any).px.step = (dt: number) => { step = dt; frame(performance.now()) }

  document.addEventListener('visibilitychange', () => {
    sound.suspend(document.hidden || !document.hasFocus())
    if (document.hidden) save()
  })
  // Another window or app in front: the game may still be in sight, but it should not be heard.
  addEventListener('blur', () => sound.suspend(true))
  addEventListener('focus', () => sound.suspend(document.hidden))
  addEventListener('pagehide', save)
}
start()
