import { DARK_STARS } from '../data/constellations'
import { num, time } from '../core/format'
import { COMPANIONS, SKY } from '../core/game'
import type { PhaseId } from '../core/types'
import { PHASES } from '../scenes/scene'
import { app, redraw, show, useLive } from './app'
import { visit } from './director'
import * as I from './icons'
import { Bar, Button, Section, Stat } from './kit'
import { skyMap } from './skyview'

/** Everything that only a second life brings. */
export function Dream() {
  useLive(2)
  const g = app.game
  const s = g.s
  const now = g.now()
  const own = (id: string) => s.dark.includes(id)
  const look = (id: string) => {
    app.view = null
    app.sky = true
    redraw()
    skyMap().select({ kind: 'dark', id }, true)
  }
  const tide = g.tide()
  const held = s.tideHold.until > now
  return (
    <div class="veil" onClick={() => show(null)}>
      <div class="modal wide" onClick={(e) => e.stopPropagation()}>
        <header class="tabs"><h2>What you remember</h2><Button kind="quiet" label="Close" onClick={() => show(null)}><I.Close /></Button></header>
        <Stat label="Echoes to spend" value={s.echoes} />
        <Stat label="Time flows faster for every echo you have ever heard" value={`×${(1 + 0.35 * s.echoTotal).toFixed(1)}`} />

        {own('memory') && (
          <Section title="Places you remember">
            <p class="note">Go back and play there. It counts as playing here.</p>
            <div class="wrap">
              {([2, 3, 4, 5, 6, 7, 8, 9, 10] as PhaseId[]).filter((p) => p !== 4 ? p <= s.phase : s.phase >= 4).map((p) => <Button kind={app.place === p ? 'main' : ''} onClick={() => visit(p)}>{PHASES[p].name}</Button>)}
            </div>
          </Section>
        )}
        {own('far') && (
          <Section title="The far side" aside={`${num(s.shadow)} shadow`}>
            <p class="note">{s.crossed ? `You are across the court. Energy comes in at a third, and Shadow gathers at ${num(g.shadowRate() * 3600 * g.pace())} an hour.` : `Cross over to gather ${num(g.shadowRate() * 3600 * g.pace())} Shadow an hour. Energy slows to a third while you are there.`} Select any star you own to reflect it for {num(g.reflectCost())}.</p>
            <Button kind="main" onClick={() => { s.crossed = !s.crossed; g.touch(); redraw() }}>{s.crossed ? 'Come back' : 'Cross the court'}</Button>
          </Section>
        )}
        {own('tides') && (
          <Section title="The tide" aside={held ? `held, ${time((s.tideHold.until - now) / 1000)} left` : tide > 0 ? 'high water' : 'low water'}>
            <Bar value={(tide + 1) / 2} label="Tide" />
            <p class="note">{tide > 0 ? `Time flows ×${(1 + 0.5 * g.stat('tide') * tide).toFixed(2)}.` : `Playing earns ×${(1 - 0.5 * g.stat('tide') * tide).toFixed(2)}.`} It turns every six hours.</p>
            <div class="wrap">
              <Button disabled={s.tideHold.ready > now} onClick={() => { g.holdTide(1); redraw() }}>Hold it high for 3h</Button>
              <Button disabled={s.tideHold.ready > now} onClick={() => { g.holdTide(-1); redraw() }}>Hold it low for 3h</Button>
            </div>
            {s.tideHold.ready > now && !held && <p class="note">You can hold it again in {time((s.tideHold.ready - now) / 1000)}.</p>}
          </Section>
        )}
        {own('hours') && (
          <Section title="Lost hours" aside={`${s.hours.toFixed(1)} saved`}>
            <p class="note">A third of the time you are away is saved here. Worth most when time is already running fast.</p>
            <div class="wrap">
              {[1, 6, 24].filter((h) => s.hours >= h).map((h) => <Button onClick={() => { g.spendHours(h); redraw() }}>Spend {h}</Button>)}
              <Button disabled={!g.auto || s.hours < 0.05} onClick={() => { g.spendHours(s.hours); redraw() }}>Spend all</Button>
            </div>
          </Section>
        )}
        {own('companion') && (
          <Section title="Companion" aside={s.companion ? `bond ${g.bond(s.companion).toFixed(1)}` : 'none'}>
            <div class="wrap">
              {(Object.keys(COMPANIONS).map(Number) as PhaseId[]).filter((p) => p < s.phase || (s.bond[p] ?? 0) > 0).map((p) => <Button kind={s.companion === p ? 'main' : ''} title={COMPANIONS[p]!.text} onClick={() => { g.setCompanion(s.companion === p ? 0 : p); redraw() }}>{PHASES[p].name} · {g.bond(p).toFixed(1)}</Button>)}
            </div>
            <p class="note">{s.companion ? COMPANIONS[s.companion]!.text + '.' : 'Choose an earlier phase to walk beside you. The bond grows the longer it stays.'}</p>
          </Section>
        )}
        {own('ascend') && <Section title="Ascendant" aside={`${s.ascendant.length}/${Math.floor(g.stat('ascend'))}`}><p class="note">{s.ascendant.length ? s.ascendant.map((c) => SKY[c].name).join(', ') : 'Select a finished constellation in the sky to raise it.'}</p></Section>}
        {own('filaments') && (
          <Section title="Dark matter" aside={`${s.filaments.length}/${Math.floor(g.stat('filaments'))}`}>
            {s.filaments.map(([a, b], i) => <div class="row"><span class="grow">{SKY[a].name} to {SKY[b].name}</span><span class="price">×{g.filamentPower(a, b).toFixed(2)}</span><Button kind="quiet" onClick={() => { g.untie(i); redraw() }}>Untie</Button></div>)}
            {!s.filaments.length && <p class="note">Select a finished constellation in the sky and tie it to another. The further apart, the stronger.</p>}
          </Section>
        )}
        {own('white') && <Section title="White hole" aside={`${s.keep.length}/${Math.floor(g.stat('keep'))}`}><p class="note">{s.keep.length ? `${s.keep.map((c) => SKY[c].name).join(', ')} will still be lit when you wake.` : 'Select a finished constellation in the sky to keep it lit into the next life.'}</p></Section>}

        <Section title="Dark stars" aside={`${s.dark.length}/${DARK_STARS.length}`}>
          {DARK_STARS.map((d) => {
            const open = g.darkOpen(d.id)
            if (own(d.id)) return null
            return (
              <div class="row darkstar">
                <span class="grow"><b>{open ? d.name : 'Something you cannot place yet'}</b>{open && <small>{d.text}</small>}</span>
                {open && <Button kind={s.echoes >= d.cost ? 'main' : ''} onClick={() => look(d.id)}>{d.cost} {d.cost === 1 ? 'echo' : 'echoes'}</Button>}
              </div>
            )
          })}
          {s.dark.length === DARK_STARS.length && <p class="note">All of them. You are wide awake.</p>}
        </Section>
      </div>
    </div>
  )
}
