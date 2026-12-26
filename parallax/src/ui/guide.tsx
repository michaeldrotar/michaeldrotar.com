import type { ComponentChildren } from 'preact'
import { GUIDE } from '../data/guide'
import { PHASES } from '../scenes/scene'
import { app, show } from './app'
import * as I from './icons'
import { HOTKEYS } from './keys'
import { Button } from './kit'

const MOTES = [
  { flag: 'motes', name: 'Quicken', color: '#4dffbf', text: (p: number) => `Faster. Next 4 hits ×${(1 + 0.3 * p).toFixed(1)}`, d: 'M-6 -5L-1 0L-6 5M1 -5L6 0L1 5' },
  { flag: 'split', name: 'Split', color: '#b373ff', text: () => 'An extra ball for a while', d: 'M-5 0h.01M5 0h.01' },
  { flag: 'charge', name: 'Charge', color: '#ff9e26', text: (p: number) => `Next 6 hits ×${(1 + 1.5 * p).toFixed(1)}`, d: 'M0 -6L6 0L0 6L-6 0Z' },
  { flag: 'lantern', name: 'Lantern', color: '#ffe699', text: (p: number) => `Slower. Next 4 hits ×${(1 + p).toFixed(1)}`, d: 'M-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0' },
  { flag: 'prism', name: 'Prism', color: '#ff73e6', text: (p: number) => `Next 4 hits ×${(1 + 2 * p).toFixed(1)}`, d: 'M0 -6L6 5H-6Z' },
] as const

const Row = ({ icon, title, text }: { icon: ComponentChildren; title: string; text: string }) => (
  <div class="guide-row"><span class="guide-icon">{icon}</span><div><h3>{title}</h3><p>{text}</p></div></div>
)

/** What this phase asks of the player, on one card. */
export function Guide() {
  const g = app.game
  // Read once is enough, however it was opened.
  g.s.count[`guide${app.place}`] = 1
  const at = GUIDE[app.place]
  const found = app.place === 2 || app.place === 3 ? MOTES.filter((m) => g.has(m.flag)) : []
  return (
    <div class="veil" onClick={() => show(null)}>
      <div class="modal wide" onClick={(e) => e.stopPropagation()}>
        <header class="tabs"><h2>{PHASES[app.place].name}</h2><Button kind="quiet" label="Close" onClick={() => show(null)}><I.Close /></Button></header>
        <Row icon={<I.Hand />} title="Play" text={at.play} />
        <Row icon={<I.Ring />} title={PHASES[app.place].panelName ?? 'Sky'} text={at.build} />
        <Row icon={<I.Star />} title="Goal" text={at.aim} />
        {found.length > 0 && (
          <div class="guide-motes">
            {found.map((m) => (
              <div key={m.name}>
                <svg viewBox="-13 -13 26 26" width="34" height="34" fill="none" stroke={m.color} stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle r="11.5" stroke-width="1.3" /><path d={m.d} stroke-width={m.flag === 'split' ? 6 : 2} /></svg>
                <span><b>{m.name}</b><small>{m.text(g.stat('motePow'))}</small></span>
              </div>
            ))}
          </div>
        )}
        <div class="guide-keys">
          <p>{at.keys}</p>
          <div class="wrap">{HOTKEYS.filter((h) => h.on()).map((h) => <span key={h.key}><kbd>{h.key}</kbd> {h.code === 'KeyR' ? PHASES[g.s.phase].panelName : h.name}</span>)}<span><kbd>Esc</kbd> Back</span></div>
          <p class="note">The arrow keys and Enter also work in panels and in the sky.</p>
        </div>
        <Button kind="main" onClick={() => show(null)}>Got it</Button>
      </div>
    </div>
  )
}
