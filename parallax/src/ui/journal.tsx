import { useState } from 'preact/hooks'
import { FIRSTS } from '../data/firsts'
import { ASIDES, STORY } from '../data/story'
import { num, time } from '../core/format'
import { PHASES } from '../scenes/scene'
import { app, show } from './app'
import * as I from './icons'
import { Button, Stat } from './kit'

export function Journal() {
  const [tab, setTab] = useState<'story' | 'firsts' | 'numbers'>('story')
  const g = app.game
  const s = g.s
  const told = s.log.map((id) => ({ id, life: +(id.split('@')[1] ?? 0), line: STORY.find((l) => l.id === id.split('@')[0]) ?? ASIDES.find((l) => l.id === id) })).filter((x) => x.line)
  const groups: { title: string; lines: string[] }[] = []
  for (const t of told) {
    const l = t.line as (typeof STORY)[number]
    const life = t.life || l.from || 0
    const title = l.phase ? `${PHASES[l.phase as 1].name}${life > 1 ? `, ${ordinal(life)} life` : ''}` : 'In passing'
    const last = groups.find((x) => x.title === title)
    if (last) last.lines.push(l.text)
    else groups.push({ title, lines: [l.text] })
  }
  return (
    <div class="veil" onClick={() => show(null)}>
      <div class="modal wide" onClick={(e) => e.stopPropagation()}>
        <header class="tabs">
          {(['story', 'firsts', 'numbers'] as const).map((t) => (
            <button class={`tab ${tab === t ? 'on' : ''}`} aria-pressed={tab === t} onClick={() => setTab(t)}>{{ story: 'Story', firsts: `Firsts ${s.firsts.length}/${FIRSTS.length}`, numbers: 'Numbers' }[t]}</button>
          ))}
          <Button kind="quiet" label="Close" onClick={() => show(null)}><I.Close /></Button>
        </header>
        {tab === 'story' && (groups.length ? [...groups].reverse().map((x) => (
          <section class="chapter"><h3>{x.title}</h3>{x.lines.map((t) => <p class="story">{t}</p>)}</section>
        )) : <p class="note">Nothing has happened yet.</p>)}
        {tab === 'firsts' && (
          <>
            <p class="note">Each one adds 2% to all energy, in this life and the next.</p>
            <ul class="firsts">
              {FIRSTS.filter((f) => !f.hidden || s.firsts.includes(f.id)).map((f) => {
                const on = s.firsts.includes(f.id)
                return <li class={on ? 'on' : ''}><I.Star /><span><b>{f.name}</b>{f.text}</span></li>
              })}
            </ul>
          </>
        )}
        {tab === 'numbers' && (
          <div class="sec">
            <Stat label="Energy gathered, ever" value={num(s.allTime, s.settings.sci)} />
            <Stat label="Since you first woke" value={time((g.now() - s.created) / 1000)} />
            <Stat label="Lives" value={s.cycle} />
            <Stat label="Flow of time" value={`×${g.pace().toFixed(2)}`} />
            <Stat label="Stars lit" value={g.starCount} />
            <Stat label="Constellations finished" value={g.finished.length} />
            <Stat label="Longest rally" value={s.count.bestRally ?? 0} />
            <Stat label="Comets met" value={s.comet.seen} />
            {Object.values(PHASES).filter((p) => (s.mastery[p.id] ?? 0) > 0 && p.id > 3).map((p) => <Stat label={`Mastery: ${p.name}`} value={g.mastery(p.id)} hint="Grows with everything you gather by playing here" />)}
          </div>
        )}
      </div>
    </div>
  )
}
const ordinal = (n: number) => ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'][n] ?? `${n}th`
