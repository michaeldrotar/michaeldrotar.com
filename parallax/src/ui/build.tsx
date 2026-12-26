import { useEffect } from 'preact/hooks'
import { describe, parse } from '../core/effects'
import { CON, SKY } from '../core/game'
import { app, redraw, show } from './app'
import * as I from './icons'
import { Button } from './kit'

/** Double stars give a choice. It is made here, and can be changed at any time. */
export function Build() {
  const g = app.game
  const all = g.forks()
  useEffect(() => { g.s.count.forks = all.length }, [all.length])
  const row = (id: string) => {
    const [con, i] = id.split('.')
    const side = g.s.choice[id] ?? 0
    return (
      <div class="choice" key={id} role="group" aria-label={SKY[con].stars[+i].name}>
        <span class="note">{SKY[con].stars[+i].name}</span>
        <div>
          {parse(CON[con].fx[+i]).options.map((o, k) => (
            <button key={k} class={`btn ${side === k ? 'main' : ''}`} aria-pressed={side === k} onClick={() => { g.choose(id, k); app.sound.note(k ? 7 : 4, { vol: 0.4 }); redraw() }}>{o.map((e, j) => <span key={j}>{describe(e)}</span>)}</button>
          ))}
        </div>
      </div>
    )
  }
  return (
    <div class="veil" onClick={() => show(null)}>
      <div class="modal wide" onClick={(e) => e.stopPropagation()}>
        <header class="tabs"><h2>Double stars</h2><Button kind="quiet" label="Close" onClick={() => show(null)}><I.Close /></Button></header>
        <p class="note">Choose one bonus per star. Switch at any time.</p>
        {[...all].reverse().map(row)}
      </div>
    </div>
  )
}
