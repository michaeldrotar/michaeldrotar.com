import { useEffect, useState } from 'preact/hooks'
import { CONSTELLATIONS, DARK_STARS } from '../data/constellations'
import { ABOUT } from '../data/guide'
import { FLAGS } from '../data/stats'
import { describe, parse } from '../core/effects'
import { mult, num, time } from '../core/format'
import { CON, SKY } from '../core/game'
import { lightAll, type Haul } from '../core/haul'
import type { PhaseId } from '../core/types'
import { PHASES } from '../scenes/scene'
import { app, redraw, show, useLive, wide, zoom } from './app'
import { toast } from './director'
import * as I from './icons'
import { Button } from './kit'
import { hasSaved, SavedTime, spendSaved } from './saved'
import { SkyMap, type Pick } from './sky'

let map: SkyMap | null = null
/** The one sky, so that it remembers where the player was looking. */
export const skyMap = () => (map ??= new SkyMap(app.game))

/** What the sky is showing besides stars. */
const ui = {
  /** The list of constellations. Beside the map where there is room, over it where there is not. */
  chart: innerWidth >= 900,
  haul: null as Haul | null,
  /** Every star within reach, side by side. */
  offer: false,
  /** A constellation waiting for another to be tied to. */
  tie: null as string | null,
}
let pickedAt = 0

function close() {
  app.sky = false
  redraw()
}
function act(p: Pick) {
  const g = app.game
  if (p.kind === 'gate') {
    if (g.openGate()) close()
  } else if (p.kind === 'dark') g.buyDark(p.id)
  else g.buy(`${p.con}.${p.i}`)
  redraw()
}
function able(p: Pick): boolean {
  const g = app.game
  if (p.kind === 'star') return g.canBuy(`${p.con}.${p.i}`)
  if (p.kind === 'dark') return g.darkOpen(p.id) && g.s.echoes >= DARK_STARS.find((d) => d.id === p.id)!.cost
  const gate = g.gate()
  return !!gate?.ready && g.s.energy >= gate.cost
}
/** Lay out everything the player could light or save for. */
export function offer(on = true) {
  ui.haul = null
  ui.offer = on
  if (on) skyMap().select(null)
  redraw()
}
/** The price of what is selected in the sky, if it is still out of reach. */
export function aimed(): number | undefined {
  const p = app.sky ? skyMap().picked : null
  const g = app.game
  if (!p || p.kind === 'dark') return
  const goal = g.goals().find((x) => x.kind === p.kind && (x.kind === 'gate' || (p.kind === 'star' && x.con === p.con && x.i === p.i)))
  return goal && goal.cost > g.s.energy ? goal.cost : undefined
}
function takeAll() {
  ui.offer = false
  ui.haul = lightAll(app.game)
  if (!ui.haul.stars.length) ui.haul = null
  redraw()
}
/** Constellations the player has found: those with something left to do, then the finished ones. */
function known() {
  const g = app.game
  const all = CONSTELLATIONS.filter((c) => g.conOpen(c.id) || g.rank(`${c.id}.0`))
  const done = all.filter((c) => (g.finished.includes(c.id) || g.s.swallowed.includes(c.id)) && !c.fx.some((_, i) => g.canBuy(`${c.id}.${i}`)))
  return { open: all.filter((c) => !done.includes(c)), done }
}
const lit = (con: string) => CON[con].fx.filter((_, i) => app.game.rank(`${con}.${i}`)).length

const STEP: Record<string, [number, number]> = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] }

/** Keys while the sky is open. Returns true if the key was used. */
export function skyKey(e: KeyboardEvent): boolean {
  const m = skyMap()
  const g = app.game
  const p = m.picked
  const way = STEP[e.code]
  if (way) m.step(...way)
  else if (e.code === 'Escape') {
    if (ui.haul) ui.haul = null
    else if (ui.offer) ui.offer = false
    else if (ui.tie) ui.tie = null
    else return false
    redraw()
  } else if (e.code === 'Enter' || e.code === 'Space') {
    // Holding or hammering the key lights star after star, but a gate deserves a moment.
    if (p && able(p)) (p.kind === 'gate' && (e.repeat || performance.now() - pickedAt < 700)) || act(p)
    else m.next()
  } else if (e.code === 'KeyN') offer(!ui.offer)
  else if (e.code === 'KeyF') takeAll()
  else if (e.code === 'KeyL') toggleChart()
  else if (e.code === 'Equal' || e.code === 'NumpadAdd') m.nearer(1.4)
  else if (e.code === 'Minus' || e.code === 'NumpadSubtract') m.nearer(1 / 1.4)
  else if (e.code === 'Digit0' || e.code === 'Numpad0') m.frame()
  else if (e.code === 'BracketLeft' || e.code === 'BracketRight') {
    const { open, done } = known()
    const list = [...open, ...done]
    const at = p?.kind === 'star' ? list.findIndex((c) => c.id === p.con) : -1
    if (list.length) m.look(list[e.code === 'BracketRight' ? (at + 1) % list.length : (Math.max(at, 0) + list.length - 1) % list.length].id)
  } else return false
  return true
}
function toggleChart() {
  ui.chart = !ui.chart
  redraw()
}

export function SkyView() {
  useLive(4)
  const g = app.game
  const s = g.s
  const m = skyMap()
  const [pick, setPick] = useState<Pick | null>(m.picked)
  const { tie, haul } = ui
  useEffect(() => {
    m.onPick = (p) => {
      pickedAt = performance.now()
      if (ui.tie && p?.kind === 'star') {
        const why = g.filamentBlock(ui.tie, p.con)
        if (why) toast('Can’t tie these together', why)
        else g.tie(ui.tie, p.con)
        ui.tie = null
      }
      if (p) ui.offer = false
      setPick(p)
    }
    m.onHover = redraw
    app.host.overlay = m
    m.open()
    return () => {
      app.host.overlay = null
      m.hover = null
      ui.haul = ui.tie = null
      ui.offer = false
    }
  }, [])
  const side = wide()
  const big = innerWidth >= 900
  const card = !!pick || !!haul || ui.offer
  m.inset = {
    left: ui.chart && big ? 268 * zoom() : 0,
    right: side && card ? Math.min(380, innerWidth * 0.48) * zoom() : 0,
    bottom: !side && card ? 210 : 0,
  }
  const can = g.affordable()
  const gate = g.gate()
  const near = can.length + (gate?.ready && s.energy >= gate.cost ? 1 : 0)
  const begun = g.starCount > 0

  return (
    <div class="sky" style={{ '--shift': `${(m.inset.left - m.inset.right) / 2 / zoom()}px` }}>
      <header class="sky-top">
        <Button kind="quiet" onClick={close} label="Back to the game" title="Back (E)"><I.Back /></Button>
        <div>
          <b class="price">{num(s.energy, s.settings.sci)}</b>
          <span class="note"> {num(g.rate() * (g.auto ? g.pace() : 1), s.settings.sci)}/s{s.cycle > 1 ? ` · ${s.echoes} ${s.echoes === 1 ? 'echo' : 'echoes'}` : ''}</span>
        </div>
        {begun && <Button kind="quiet" onClick={toggleChart} label="List of constellations" title="List (L)" on={ui.chart}><I.List /></Button>}
      </header>
      <div class="sky-zoom">
        <Button kind="quiet" onClick={() => m.nearer(1 / 1.4)} label="Zoom out" title="Zoom out (−)"><I.Minus /></Button>
        <Button kind="quiet" onClick={() => m.nearer(1.4)} label="Zoom in" title="Zoom in (+)"><I.Plus /></Button>
        <Button kind="quiet" onClick={() => m.frame()} label="Show everything within reach" title="Show everything within reach (0)"><I.Fit /></Button>
      </div>
      {ui.chart && begun && <Chart at={pick?.kind === 'star' ? pick.con : pick?.kind ?? ''} go={(f) => { ui.haul = null; ui.offer = false; if (!big) ui.chart = false; f(); redraw() }} />}
      {tie && <p class="hint sky-hint">Tie a finished constellation to {SKY[tie].name}. <Button kind="quiet" onClick={() => { ui.tie = null; redraw() }}>Cancel</Button></p>}
      {haul ? <HaulCard haul={haul} at={pick} /> : ui.offer ? <Offer /> : pick ? (
        <Card pick={pick} act={() => act(pick)} close={() => m.select(null)} tie={(id) => { ui.tie = id; redraw() }} />
      ) : (
        g.starCount === 0 && !tie && <p class="hint sky-hint">Touch the light.</p>
      )}
      {m.hover && !(pick && JSON.stringify(pick) === JSON.stringify(m.hover.pick)) && <Tip {...m.hover} />}
      <div class={`sky-tools ${card ? 'with-card' : ''}`}>
        {begun && <Button on={ui.offer} onClick={() => offer(!ui.offer)} title="Compare every star you could light next (N)">Choices{near > 0 && ` · ${near} ready`} <kbd>N</kbd></Button>}
        <SavedTime />
        {can.length >= 2 && <Button onClick={takeAll} title="Light or brighten stars, cheapest first">Light all I can <kbd>F</kbd></Button>}
      </div>
    </div>
  )
}

/** Every constellation found so far: what it is for, how far along it is, and what is ready. */
function Chart({ at, go }: { at: string; go: (f: () => void) => void }) {
  const g = app.game
  const m = skyMap()
  const gate = g.gate()
  const ready = new Map<string, number>()
  for (const id of g.affordable()) ready.set(id.split('.')[0], (ready.get(id.split('.')[0]) ?? 0) + 1)
  const { open, done } = known()
  const row = (c: (typeof open)[number]) => {
    const whole = g.finished.includes(c.id) || g.s.swallowed.includes(c.id)
    return (
      <button key={c.id} class={`chart-row ${at === c.id ? 'on' : ''}`} onClick={() => go(() => m.look(c.id))}>
        <span>{whole ? SKY[c.id].name : ABOUT[c.id]}<small>{whole ? ABOUT[c.id] : `${lit(c.id)} of ${c.fx.length} lit`}</small></span>
        {ready.has(c.id) && <em>{ready.get(c.id)}</em>}
      </button>
    )
  }
  return (
    <nav class="chart" aria-label="Constellations">
      {gate && g.s.phase > 1 && (
        <button class={`chart-row ${at === 'gate' ? 'on' : ''}`} onClick={() => go(() => m.select({ kind: 'gate' }, true))}>
          <span>{gate.name}<small>{gate.ready ? 'Gate' : `Gate · finish ${gate.need - gate.done} more ${gate.need - gate.done === 1 ? 'constellation' : 'constellations'}`}</small></span>
          {gate.ready && g.s.energy >= gate.cost && <em>!</em>}
        </button>
      )}
      {open.map(row)}
      {done.length > 0 && (
        <details>
          <summary>{done.length} finished</summary>
          {done.map(row)}
        </details>
      )}
    </nav>
  )
}

/** What a star would do, without selecting it. */
function Tip({ pick, sx, sy }: { pick: Pick; sx: number; sy: number }) {
  const g = app.game
  const z = zoom()
  let title: string
  let text: string
  let price: string | null = null
  if (pick.kind === 'gate') {
    const gate = g.gate()
    if (!gate) return null
    title = gate.name
    text = gate.gives
    if (gate.ready) price = `${num(gate.cost, g.s.settings.sci)} energy`
  } else if (pick.kind === 'dark') {
    const d = DARK_STARS.find((x) => x.id === pick.id)!
    title = d.name
    text = d.text
  } else {
    const id = `${pick.con}.${pick.i}`
    title = SKY[pick.con].stars[pick.i].name
    text = effects(id)
    if (!g.maxed(id) && !g.asleep(pick.con)) price = `${num(g.cost(id), g.s.settings.sci)} energy`
  }
  const left = sx / z + 250 > innerWidth / z
  return (
    <div class="tip" style={{ top: `${sy / z + 14}px`, ...(left ? { right: `${(innerWidth - sx) / z + 14}px` } : { left: `${sx / z + 14}px` }) }}>
      <b>{title}</b><span>{text}</span>{price && <span class="price">{price}</span>}
    </div>
  )
}

const effects = (id: string) => {
  const [con, i] = id.split('.')
  const fx = parse(CON[con].fx[+i])
  const own = app.game.rank(id) ? fx.options[app.game.s.choice[id] ?? 0] : null
  return (own ? [own] : fx.options).map((o) => o.map((e) => describe(e)).join(', ')).join(' or ')
}

const bonus = (con: string) => parse(CON[con].bonus).options[0].map((e) => describe(e)).join(', ')

/** Everything that could be lit next, by constellation: what each star does, what it costs, and what finishing the figure brings. */
function Offer() {
  const g = app.game
  const sci = g.s.settings.sci
  const goals = g.goals()
  const gate = goals.find((x) => x.kind === 'gate')
  const stars = goals.filter((x) => x.kind === 'star')
  const cons = [...new Set(stars.map((x) => x.con))]
  const price = (cost: number) => <em class={g.s.energy >= cost ? 'can' : ''}>{num(cost, sci)}{g.s.energy < cost && g.rate() > 0 && <small>{soon(g.wait(cost))}</small>}</em>
  return (
    <div class="sky-card offer">
      <CardHead title="Choices" sub="Select a star to light it or save for it" close={() => offer(false)} />
      {gate && (
        <button class="chart-row" onClick={() => skyMap().select({ kind: 'gate' }, true)}><span>{g.gate()!.name}<small>Gate</small></span>{price(gate.cost)}</button>
      )}
      {!goals.length && <p class="note">Nothing left to light here.</p>}
      {cons.map((con) => (
        <section key={con}>
          <h3>{g.finished.includes(con) ? SKY[con].name : ABOUT[con]}<small>{lit(con)} of {CON[con].fx.length} lit</small></h3>
          {!g.finished.includes(con) && <p class="note">Light all · {bonus(con)}</p>}
          {stars.filter((x) => x.con === con).sort((a, b) => a.cost - b.cost).map((x) => (
            <button key={x.i} class="chart-row" onClick={() => skyMap().select({ kind: 'star', con, i: x.i }, true)}><span>{effects(`${con}.${x.i}`)}</span>{price(x.cost)}</button>
          ))}
        </section>
      ))}
    </div>
  )
}

/** Everything one press has just lit. */
function HaulCard({ haul, at }: { haul: Haul; at: Pick | null }) {
  const g = app.game
  const n = haul.stars.reduce((a, b) => a + b.n, 0)
  return (
    <div class="sky-card">
      <CardHead title={`${haul.stars.length} ${haul.stars.length === 1 ? 'star' : 'stars'} lit or brightened`} sub={`${n} ${n === 1 ? 'upgrade' : 'upgrades'}`} close={() => { ui.haul = null; redraw() }} />
      {haul.flags.map((f) => <p key={f} class="new">{FLAGS[f]}</p>)}
      {haul.cons.map((c) => <p key={c}><b class="price">{SKY[c].name}</b> is complete. {bonus(c)}</p>)}
      {haul.stars.some((x) => g.forks().includes(x.id)) && <Button onClick={() => show('build')}><I.Fork /> Star powers · new choice <kbd>P</kbd></Button>}
      {haul.stats.length > 0 && <div>{haul.stats.map((x) => <div class="stat" key={x.label}><span>{x.label}</span><b class="good">{x.change}</b></div>)}</div>}
      <details open={haul.stars.length <= 6}>
        <summary>Each star</summary>
        {haul.stars.map(({ id }) => {
          const [con, i] = id.split('.')
          return (
            <button key={id} class={`chart-row ${at?.kind === 'star' && `${at.con}.${at.i}` === id ? 'on' : ''}`} onClick={() => skyMap().select({ kind: 'star', con, i: +i }, true)}>
              <span>{SKY[con].stars[+i].name}<small>{effects(id)}</small></span>
            </button>
          )
        })}
      </details>
    </div>
  )
}

/** Income grows by far more than this estimate knows, so a long one says nothing useful. */
const soon = (s: number) => (s < 20 * 86400 ? `in ${time(s)}` : 'still far off')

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
        <p>{gate.gives}</p>
        {!gate.ready ? (
          <p class="note">Finish {gate.need} constellations in this phase. {gate.done} complete.</p>
        ) : (
          <>
            <Price cost={gate.cost} />
            <Button kind="main" disabled={s.energy < gate.cost} onClick={act}>{gate.name} <kbd>Enter</kbd></Button>
            <Skip />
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
        <p class="note">Reveals {CON[d.con].fx.length} stars hidden in your first life.</p>
        {own ? <p class="good">Lit for good.{!['memory', 'hours'].includes(d.id) ? ' Tap the moon to use it.' : ''}</p> : (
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
      <CardHead title={star.name} sub={whole || gone ? SKY[pick.con].name : knows ? `${ABOUT[pick.con]} · ${left} ${left === 1 ? 'star' : 'stars'} missing` : ABOUT[pick.con]} close={close} />
      {g.asleep(pick.con) && rank > 0 && <p class="note">Kept from your last life. It wakes in {PHASES[con.phase as PhaseId].name}.</p>}
      {gone ? <p class="note">Given to the dark. Its weight stays with you.</p> : fx.options.length > 1 ? (
        <div class="fork">
          {!rank && <span class="note">Light this star to choose its power.</span>}
          {fx.options.map((o, k) => (
            <p key={k} class={rank && side !== k ? 'note' : ''}>{k > 0 && <span class="note">or </span>}{o.map((e) => describe(e)).join(', ')}{rank > 0 && side === k && <span class="good"> · chosen</span>}</p>
          ))}
          {rank > 0 && !g.asleep(pick.con) && <Button onClick={() => show('build')}><I.Fork /> Star powers <kbd>P</kbd></Button>}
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
          <Button kind="main" disabled={!g.canBuy(id)} onClick={act}>{rank ? 'Brighten' : 'Light'} <kbd>Enter</kbd></Button>
          <Skip />
        </>
      )}
      {knows && !whole && !gone && !g.asleep(pick.con) && <p class="note">Light all {con.fx.length} · {bonus(pick.con)}</p>}
      {whole && !gone && (
        <div class="whole">
          <p class="story">{con.title}</p>
          <p class="good">{bonus(pick.con)}</p>
        </div>
      )}
      <div class="wrap">
        {s.dark.includes('far') && rank > 0 && !gone && !s.reflected.includes(id) && g.reflectable(id) && (
          <Button disabled={s.shadow < g.reflectCost()} onClick={() => { g.reflect(id); redraw() }}>Reflect · {num(g.reflectCost())} shadow</Button>
        )}
        {s.reflected.includes(id) && <span class="note">Reflected · stronger in this life</span>}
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
          <p class="note">Give {SKY[pick.con].name} to the dark. Mass {mult(g.swallowGain(pick.con))}. Its weight stays. Some bonuses may fade.</p>
          <Price cost={g.swallowCost()} />
          <Button kind="warn" disabled={s.energy < g.swallowCost()} onClick={() => { if (!g.swallow(pick.con)) toast('Not yet', 'Give up the other constellations first.'); redraw() }}>Let it fall</Button>
        </div>
      )}
    </div>
  )
}

/** Spend saved time on what is selected. */
function Skip() {
  const g = app.game
  const to = aimed()
  if (!to || !hasSaved()) return null
  return <Button onClick={spendSaved}>Skip ahead {time(Math.min(g.s.saved, g.until(to)))} <kbd>T</kbd></Button>
}

function CardHead({ title, sub, close }: { title: string; sub: string; close: () => void }) {
  return (
    <header>
      <div><h2>{title}</h2><span class="note">{sub}</span></div>
      <Button kind="quiet" label="Close" onClick={close}><I.Close /></Button>
    </header>
  )
}
