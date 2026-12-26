import { useEffect, useReducer } from 'preact/hooks'
import type { Game } from '../core/game'
import type { Host } from '../scenes/host'
import type { Sound } from '../audio/sound'
import type { Away } from '../core/game'
import type { PhaseId } from '../core/types'

export type View = null | 'panel' | 'journal' | 'settings' | 'dream' | 'comet' | 'guide' | 'build'

/** Everything the interface shares. Mutate, then call `redraw()`. */
export const app = {
  game: null as unknown as Game,
  host: null as unknown as Host,
  sound: null as unknown as Sound,
  view: null as View,
  sky: false,
  /** Story line being shown. */
  line: null as null | { text: string; t: number },
  toast: null as null | { title: string; text: string; t: number },
  away: null as null | Away,
  /** Scene on screen; differs from the phase only when revisiting. */
  place: 1 as PhaseId,
  dev: false,
  /** A cinematic is running: hide the interface. */
  hush: false,
  /** Until this moment, keep the interface out of the way of a spectacle. */
  quiet: 0,
  /** Why progress is not being saved, for as long as that is so. */
  warn: '',
  /** The player has used a key: show which ones there are, whatever the device. */
  keyed: false,
  /** This tab holds the save. */
  owner: false,
}

const subs = new Set<() => void>()
export function redraw() {
  for (const f of subs) f()
}
/** Re-render on every change, and `hz` times a second for running numbers. */
export function useLive(hz = 5) {
  const [, force] = useReducer((n: number) => n + 1, 0)
  useEffect(() => {
    const f = () => force(0)
    subs.add(f)
    const t = hz ? setInterval(f, 1000 / hz) : 0
    return () => {
      subs.delete(f)
      clearInterval(t)
    }
  }, [hz])
}

/** Room beside the scene for panels: a desktop window, or a phone on its side. Matches the style sheet. */
export const wide = () => innerWidth >= 900 || (innerWidth > innerHeight && innerHeight <= 500)
/** How much the interface is enlarged on very big screens. */
export const zoom = () => (innerWidth >= 1800 && innerHeight >= 1000 ? 1.25 : 1)

export function toggleSky() {
  // Come back to the build panel, but not to a dialog.
  if (app.view && app.view !== 'panel') {
    app.view = null
    app.sky = true
  } else app.sky = !app.sky
  redraw()
}

export function show(view: View) {
  // From the sky, the build panel comes back even if it was open before.
  app.view = app.view === view && !(app.sky && view === 'panel') ? null : view
  if (app.view === 'panel') app.sky = false
  redraw()
}
