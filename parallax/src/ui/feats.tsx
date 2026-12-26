import { FEAT } from '../data/feats'
import { num } from '../core/format'
import { app } from './app'
import * as I from './icons'
import { Bar, Section } from './kit'

/** Goals for playing this phase, and what they have brought. */
export function Feats() {
  const g = app.game
  const all = g.feats()
  if (!all.length) return null
  const done = all.filter((f) => f.have >= f.goal).length
  return (
    <Section title="Feats" aside={`+${Math.round(done * FEAT * 100)}% energy`}>
      <p class="note">Each feat adds {FEAT * 100}% energy for the rest of this phase.</p>
      {all.map((f) => (
        <div class={`feat ${f.have >= f.goal ? 'on' : ''}`} key={f.text}>
          <I.Star />
          <span class="grow">{f.text}{f.have < f.goal && <Bar value={f.have / f.goal} label={f.text} />}</span>
          {f.have < f.goal && <span class="aside">{num(f.have)}</span>}
        </div>
      ))}
    </Section>
  )
}
