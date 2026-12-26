import { time } from '../core/format'
import { app, redraw } from './app'
import * as I from './icons'
import { aimed, offer } from './skyview'

/** Saved time being spent: seconds of it per second, and how long it has run. */
let run: { speed: number; t: number; dur: number; to?: number } | null = null

export const hasSaved = () => app.game.auto && (!!run || app.game.s.saved >= 60)

/** Run saved time until the star chosen in the sky, or else anything new, is within reach. Again stops it early. */
export function spendSaved() {
  const g = app.game
  if (run) run = null
  else if (hasSaved()) {
    const to = aimed()
    const sec = Math.min(g.s.saved, g.until(to))
    // Long enough to watch, whether it is a minute or a month.
    const dur = Math.min(3, 0.8 + 0.35 * Math.log10(1 + sec / 60))
    run = { speed: Math.max(sec, 60) / dur, t: 0, dur, to }
  }
  redraw()
}

/** Call every frame. */
export function runSaved(dt: number) {
  if (!run) return
  run.t += dt
  // Income can fall short of the estimate; do not dawdle.
  const found = app.game.spend(run.speed * Math.max(1, run.t / run.dur) ** 3 * Math.min(dt, 0.1), run.to)
  if (!found && hasSaved() && app.game.s.saved > 0) return
  const { to } = run
  run = null
  app.sound.note(found ? 9 : 2, { vol: 0.4 })
  if (found && app.sky && !to) offer()
  redraw()
}

export function SavedTime() {
  if (!hasSaved()) return null
  const left = time(app.game.s.saved)
  const label = run ? 'Stop' : aimed() ? 'Spend saved time on this star' : 'Spend saved time until a new star is within reach'
  return (
    <button class={`big saved ${run ? 'on' : ''}`} onClick={spendSaved} aria-label={`${label}, ${left} left`} title={`${label} (T)`}>
      {run ? <I.Pause /> : <I.Forward />} {innerWidth < 900 ? left.split(' ')[0] : left} <kbd>T</kbd>
    </button>
  )
}
