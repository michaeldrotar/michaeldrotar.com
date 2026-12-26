import { useEffect, useRef, useState } from 'preact/hooks'
import { DARK_STARS } from '../data/constellations'
import { describe, parse } from '../core/effects'
import { mult, num, time } from '../core/format'
import { CON, SKY } from '../core/game'
import type { PhaseId } from '../core/types'
import { PHASES } from '../scenes/scene'
import { app, redraw, useLive, wide, zoom } from './app'
import { toast } from './director'
import * as I from './icons'
import { Button } from './kit'
import { SkyMap, type Pick } from './sky'

let map: SkyMap | null = null
/** The one sky, so that it remembers where the player was looking. */
export const skyMap = () => (map ??= new SkyMap(app.game))

export function SkyView() {
  useLive(4)
  const g = app.game
  const s = g.s
  const m = skyMap()
  const [pick, setPick] = useState<Pick | null>(m.picked)
  const [tie, setTie] = useState<string | null>(null)
  const tieRef = useRef(tie)
  tieRef.current = tie
  useEffect(() => {
    m.onPick = (p) => {
      if (tieRef.current && p?.kind === 'star') {
        const why = g.filamentBlock(tieRef.current, p.con)
        if (why) toast('No thread here', why)
        else g.tie(tieRef.current, p.con)
        setTie(null)
      }
      setPick(p)
    }
    app.host.overlay = m
    m.open()
    const key = (e: KeyboardEvent) => {
      if (e.code === 'Escape') close()
      if (e.code === 'Space' || e.code === 'Tab') {
        if (e.target instanceof HTMLButtonElement && e.code === 'Space') return
        e.preventDefault()
        m.next()
      }
      if (e.code === 'Enter' && m.picked && !(e.target instanceof HTMLButtonElement)) act(m.picked)
    }
    addEventListener('keydown', key)
    return () => {
      app.host.overlay = null
      removeEventListener('keydown', key)
    }
  }, [])
  const side = wide()
  m.inset = { right: side && pick ? Math.min(380, innerWidth * 0.48) * zoom() : 0, bottom: !side && pick ? 210 : 0 }

  const close = () => {
    app.sky = false
    redraw()
  }
  const act = (p: Pick) => {
    if (p.kind === 'gate') {
      if (g.openGate()) close()
    } else if (p.kind === 'dark') g.buyDark(p.id)
    else g.buy(`${p.con}.${p.i}`)
    redraw()
  }
  const can = g.affordable()
  const gate = g.gate()
  const near = can.length + (gate?.ready && s.energy >= gate.cost ? 1 : 0)
  const next = near ? null : g.nearest()
  const buyAll = () => {
    for (let k = 0; k < 400; k++) {
      const next = g.affordable().sort((a, b) => g.cost(a) - g.cost(b))[0]
      if (!next || !g.buy(next)) break
    }
    redraw()
  }

  return (
    <div class="sky">
      <header class="sky-top">
        <Button kind="quiet" onClick={close} label="Back to the game"><I.Back /></Button>
        <div>
          <b class="price">{num(s.energy, s.settings.sci)}</b>
          <span class="note"> {num(g.rate() * (g.auto ? g.pace() : 1), s.settings.sci)}/s{s.cycle > 1 ? ` · ${s.echoes} ${s.echoes === 1 ? 'echo' : 'echoes'}` : ''}</span>
        </div>
      </header>
      {tie && <p class="hint sky-hint">Choose a constellation to tie to {SKY[tie].name}. <Button kind="quiet" onClick={() => setTie(null)}>Cancel</Button></p>}
      {pick ? (
        <Card pick={pick} act={() => act(pick)} close={() => m.select(null)} tie={(id) => setTie(id)} />
      ) : (
        g.starCount === 0 && !tie && <p class="hint sky-hint">There is something up here. Touch it.</p>
      )}
      <div class={`sky-tools ${pick ? 'with-card' : ''}`}>
        {g.starCount > 0 && (near || !next ? <Button onClick={() => m.next()} disabled={!near}>{near ? `Next of ${near}` : 'Every star here is lit'}</Button> : (
          <Button onClick={() => m.select(next, true)}>Next: {next.kind === 'gate' ? g.gate()!.name : SKY[next.con].stars[next.i].name}, {soon(g.wait(next.cost))}</Button>
        ))}
        {can.length >= 4 && <Button onClick={buyAll} title="Lights the cheapest first until the energy runs out">Light all I can</Button>}
      </div>
    </div>
  )
}

/** Income grows by far more than this estimate knows, so a long one says nothing useful. */
const soon = (s: number) => (s < 20 * 86400 ? `in ${time(s)}` : 'far off for now')

function Card({ pick, act, close, tie }: { pick: Pick; act: () => void; close: () => void; tie: (con: string) => void }) {
  const g = app.game
  const s = g.s
  const sci = s.settings.sci
  const Price = ({ cost }: { cost: number }) => (
    <span class="note">
      <b class={s.energy >= cost ? 'price' : 'bad'}>{num(cost, sci)}</b> energy
      {s.energy < cost && g.rate() > 0 && <> · {soon(g.wait(cost))}</>}
    </span>
  )
  if (pick.kind === 'gate') {
    const gate = g.gate()
    if (!gate) return null
    return (
      <div class="sky-card">
        <CardHead title={gate.name} sub={`After ${PHASES[s.phase].name}`} close={close} />
        <p class="story">{gate.text}</p>
        {!gate.ready ? (
          <p class="note">Finish {gate.need} constellations of this part of the sky first. You have {gate.done}.</p>
        ) : (
          <>
            <Price cost={gate.cost} />
            <Button kind="main" disabled={s.energy < gate.cost} onClick={act}>{gate.name}</Button>
          </>
        )}
      </div>
    )
  }
  if (pick.kind === 'dark') {
    const d = DARK_STARS.find((x) => x.id === pick.id)!
    const own = s.dark.includes(d.id)
    return (
      <div class="sky-card">
        <CardHead title={d.name} sub="Dark star" close={close} />
        <p>{d.text}</p>
        <p class="note">It opens {CON[d.con].fx.length} stars that a first life cannot see.</p>
        {own ? <p class="good">Lit, for good.{d.id !== 'memory' ? ' Look under the moon for what it does.' : ''}</p> : (
          <>
            <span class="note"><b class={s.echoes >= d.cost ? 'price' : 'bad'}>{d.cost}</b> {d.cost === 1 ? 'echo' : 'echoes'} · you have {s.echoes}</span>
            <Button kind="main" disabled={s.echoes < d.cost} onClick={act}>Remember</Button>
          </>
        )}
      </div>
    )
  }

  const id = `${pick.con}.${pick.i}`
  const con = CON[pick.con]
  const star = SKY[pick.con].stars[pick.i]
  const fx = parse(con.fx[pick.i])
  const rank = g.rank(id)
  const max = g.maxed(id)
  const whole = g.finished.includes(pick.con)
  const gone = s.swallowed.includes(pick.con)
  const knows = whole || gone || g.finished.length > 0 || s.cycle > 1
  const left = con.fx.filter((_, i) => !g.rank(`${pick.con}.${i}`)).length
  const cost = g.cost(id)
  const side = s.choice[id] ?? 0
  return (
    <div class="sky-card">
      <CardHead title={star.name} sub={whole || gone ? SKY[pick.con].name : knows ? `Part of something. ${left} ${left === 1 ? 'star' : 'stars'} missing` : 'A star'} close={close} />
      {g.asleep(pick.con) && rank > 0 && <p class="note">Kept from before. It wakes when you reach {PHASES[con.phase as PhaseId].name}.</p>}
      {gone ? <p class="note">Given to the dark. Its weight stays with you.</p> : fx.options.length > 1 ? (
        <div class="fork">
          <span class="note">A double star. Only one of them shines, and you can change your mind.</span>
          {fx.options.map((o, k) => (
            <button key={k} class={`btn ${side === k ? 'main' : ''}`} aria-pressed={side === k} onClick={() => { g.choose(id, k); redraw() }}>{o.map((e) => describe(e)).join(', ')}</button>
          ))}
        </div>
      ) : (
        <div class="fx">
          {fx.options[0].map((e, k) => <p key={k}>{describe(e, max ? rank : 1)}</p>)}
          {fx.ranks > 1 && <span class="pips" aria-label={`Brightness ${rank} of ${fx.ranks}`}>{Array.from({ length: fx.ranks }, (_, k) => <i class={k < rank ? 'on' : ''} />)}</span>}
        </div>
      )}
      {!gone && !max && !g.asleep(pick.con) && (
        <>
          <Price cost={cost} />
          <Button kind="main" disabled={!g.canBuy(id)} onClick={act}>{rank ? 'Brighten' : 'Light'}</Button>
        </>
      )}
      {whole && !gone && (
        <div class="whole">
          <p class="story">{con.title}</p>
          <p class="good">{parse(con.bonus).options[0].map((e) => describe(e)).join(', ')}</p>
        </div>
      )}
      <div class="wrap">
        {s.dark.includes('far') && rank > 0 && !gone && !s.reflected.includes(id) && g.reflectable(id) && (
          <Button disabled={s.shadow < g.reflectCost()} onClick={() => { g.reflect(id); redraw() }}>Reflect · {num(g.reflectCost())} shadow</Button>
        )}
        {s.reflected.includes(id) && <span class="note">Reflected: a third stronger</span>}
        {s.dark.includes('ascend') && whole && !gone && (
          <Button kind={s.ascendant.includes(pick.con) ? 'main' : ''} disabled={!s.ascendant.includes(pick.con) && s.ascendant.length >= Math.floor(g.stat('ascend'))} onClick={() => { g.toggleAscendant(pick.con); redraw() }}>
            {s.ascendant.includes(pick.con) ? 'Ascendant' : 'Raise'} · {s.ascendant.length}/{Math.floor(g.stat('ascend'))}
          </Button>
        )}
        {s.dark.includes('filaments') && whole && !gone && <Button onClick={() => tie(pick.con)}>Tie · {s.filaments.length}/{Math.floor(g.stat('filaments'))}</Button>}
        {s.dark.includes('white') && (whole || gone) && (
          <Button kind={s.keep.includes(pick.con) ? 'main' : ''} disabled={!s.keep.includes(pick.con) && s.keep.length >= Math.floor(g.stat('keep'))} onClick={() => { g.toggleKeep(pick.con); redraw() }}>
            {s.keep.includes(pick.con) ? 'Stays lit' : 'Keep lit'} · {s.keep.length}/{Math.floor(g.stat('keep'))}
          </Button>
        )}
      </div>
      {s.phase === 10 && g.edible().includes(pick.con) && (
        <div class="whole">
          <p class="note">Give all of {SKY[pick.con].name} to the dark. Mass {mult(g.swallowGain(pick.con))}. What it did for you is lost; its weight is not.</p>
          <Price cost={g.swallowCost()} />
          <Button kind="warn" disabled={s.energy < g.swallowCost()} onClick={() => { if (!g.swallow(pick.con)) toast('Not yet', 'The hole’s own stars go last.'); redraw() }}>Let it fall</Button>
        </div>
      )}
    </div>
  )
}

function CardHead({ title, sub, close }: { title: string; sub: string; close: () => void }) {
  return (
    <header>
      <div><h2>{title}</h2><span class="note">{sub}</span></div>
      <Button kind="quiet" label="Close" onClick={close}><I.Close /></Button>
    </header>
  )
}
