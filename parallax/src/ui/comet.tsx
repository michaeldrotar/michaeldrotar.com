import { app, redraw } from './app'
import { Button } from './kit'

export function Comet() {
  const g = app.game
  const n = g.s.comet.n
  if (n < 1) return null
  const take = (id: string) => {
    g.takeComet(id)
    app.sound.chime(6, 6, 0.5)
    if (g.s.comet.n < 1) app.view = null
    redraw()
  }
  return (
    <div class="veil" onClick={() => { app.view = null; redraw() }}>
      <div class="modal" onClick={(e) => e.stopPropagation()}>
        <h2>A comet has slowed down</h2>
        <p class="note">Choose a gift.{n > 1 ? ` ${n - 1} more ${n === 2 ? 'comet is' : 'comets are'} waiting.` : ''} Up to {Math.floor(g.stat('comets'))} comets can wait for you.</p>
        {g.cometOffer().map((o) => (
          <button class="btn offer" onClick={() => take(o.id)}><b>{o.name}</b><span>{o.text}</span></button>
        ))}
        <Button kind="quiet" onClick={() => { app.view = null; redraw() }}>Later</Button>
      </div>
    </div>
  )
}
