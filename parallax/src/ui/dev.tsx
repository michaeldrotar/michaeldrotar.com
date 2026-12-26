import { jump } from '../core/jump'
import type { PhaseId } from '../core/types'
import { PHASES } from '../scenes/scene'
import { app, redraw } from './app'

/** Preview controls, shown with ?dev. They use their own save. */
export function DevBar() {
  const g = app.game
  const to = (p: number, f: number) => {
    const n = jump(p as PhaseId, f)
    n.s.settings = g.s.settings
    g.s = n.s
    g.touch()
    app.place = g.s.phase
    app.host.go(app.place)
    redraw()
  }
  return (
    <div class="dev">
      <select value={`${g.s.phase}`} aria-label="Phase" onChange={(e) => to(+(e.target as HTMLSelectElement).value, 0.02)}>
        {Object.values(PHASES).map((p) => <option value={p.id}>{p.id}. {p.name}</option>)}
      </select>
      {[0.02, 0.5, 0.95].map((f) => <button onClick={() => to(g.s.phase, f)}>{Math.round(f * 100)}%</button>)}
      <button onClick={() => { g.auto ? (g.s.saved += 3600 * 6) : g.gain(g.s.avg * 3600); redraw() }}>+6h</button>
      <button onClick={() => { g.gain(g.s.energy * 9 + 100); redraw() }}>×10</button>
    </div>
  )
}
