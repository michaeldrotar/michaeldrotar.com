import { useEffect, useRef, useState } from 'preact/hooks'
import { num, time } from '../core/format'
import { PANELS } from '../phases'
import { rgbCss } from '../gfx/gfx'
import { PHASES } from '../scenes/scene'
import { app, redraw, show, useLive, wide, zoom } from './app'
import { Comet } from './comet'
import { DevBar } from './dev'
import { visit } from './director'
import { Dream } from './dream'
import { Journal } from './journal'
import { Settings } from './settings'
import { SkyView } from './skyview'
import { Button } from './kit'
import * as I from './icons'

/** Keep the scene clear of whatever is docked over it. */
function useFree(panel: boolean) {
  useEffect(() => {
    const f = () => {
      const w = innerWidth
      const h = innerHeight
      const side = wide()
      const flat = side && h <= 500
      app.host.free = flat
        ? { left: 0, top: 8, right: panel ? w - Math.min(372, w * 0.45) - 16 : w - 150, bottom: h - 8 }
        : {
            left: 0,
            top: side ? 24 : 92,
            right: side && panel ? w - 392 * zoom() : w,
            bottom: side ? h - 108 * zoom() : panel ? h - Math.min(h * 0.56, 520) : h - 92,
          }
    }
    f()
    addEventListener('resize', f)
    return () => removeEventListener('resize', f)
  }, [panel])
}

export function Shell() {
  useLive(5)
  const g = app.game
  const s = g.s
  const info = PHASES[s.phase]
  const Panel = PANELS[s.phase]
  const open = app.view === 'panel' && !!Panel && !app.sky
  useFree(open)
  const awake = s.phase > 1 || (s.count.hits ?? 0) >= 2
  const sci = s.settings.sci
  const affordable = useAffordable()
  const x = g.auto ? g.engine() : null
  const mat = x?.e.material
  const gate = g.gate()
  const now = g.now()
  if (app.hush) return <Line />
  return (
    <div class={`shell ${app.sky ? 'in-sky' : performance.now() < app.quiet ? 'quiet' : ''}`} style={{ '--tint': rgbCss(info.tint) }}>
      {awake && (
        <div class="hud" data-tour="energy">
          <div class="energy">{num(s.energy, sci)}</div>
          <div class="sub">
            <span>{num(g.rate() * (g.auto ? g.pace() : 1), sci)}/s</span>
            {g.playRate > 1.5 && <span class="flow" title="Progress you are adding by playing">×{Math.round(1 + g.playRate)} by hand</span>}
          </div>
          {mat && <div class="sub mat">{num(mat.amount(x!.l), sci)} {mat.name.toLowerCase()}</div>}
          {gate && gate.ready && s.phase > 1 && (
            <div class="gateline" title={gate.name}>
              <i style={{ width: `${Math.min(100, (100 * Math.log10(1 + s.energy)) / Math.log10(1 + gate.cost))}%` }} />
            </div>
          )}
          <div class="buffs">
            {app.warn && <span class="bad">{app.warn}</span>}
            {s.gifts.map((b) => <span key={b.id}>{b.id === 'rush' ? 'Tailwind' : 'Spark'} {time((b.until - now) / 1000)}</span>)}
            {s.discount > 0 && <span>Next star −{Math.round(s.discount * 100)}%</span>}
            {s.crossed && <span>Far side · {num(s.shadow, sci)} shadow</span>}
          </div>
        </div>
      )}
      {awake && (
        <nav class="corner">
          {s.comet.n > 0 && (
            <button class="icon comet" onClick={() => show('comet')} aria-label={`Comet waiting, ${s.comet.n}`}>
              <I.Comet />
              {s.comet.n > 1 && <em>{s.comet.n}</em>}
            </button>
          )}
          {s.cycle > 1 && <button class="icon" onClick={() => show('dream')} aria-label="Dream"><I.Moon /></button>}
          <button class="icon" onClick={() => show('journal')} aria-label="Journal"><I.Book /></button>
          <button class="icon" onClick={() => show('settings')} aria-label="Settings"><I.Gear /></button>
        </nav>
      )}
      {!app.sky && !open && (
        <nav class="dock">
          {(g.conOpen('Lyr') || s.phase > 1) && (
            <button class="big" onClick={() => { app.sky = true; app.view = null; redraw() }}>
              <I.Star /> {s.phase === 1 && g.starCount === 0 ? 'Look up' : 'Sky'}
              {affordable > 0 && <em>{affordable}</em>}
            </button>
          )}
          {Panel && <button class="big" onClick={() => show('panel')}><I.Ring /> {info.panelName}</button>}
        </nav>
      )}
      {app.place !== s.phase && !app.sky && <button class="big return" onClick={() => visit(s.phase)}><I.Back /> Back to {info.name}</button>}
      {open && (
        <aside class="panel" aria-label={info.panelName}>
          <header>
            <h2>{info.name}</h2>
            <span class="row">
              <Button kind="quiet" onClick={() => { app.sky = true; app.view = null; redraw() }}>Sky{affordable > 0 ? ` · ${affordable}` : ''}</Button>
              <Button kind="quiet" label="Close" onClick={() => show(null)}><I.Close /></Button>
            </span>
          </header>
          <div class="body"><Panel /></div>
        </aside>
      )}
      {app.sky && <SkyView />}
      {app.view === 'journal' && <Journal />}
      {app.view === 'settings' && <Settings />}
      {app.view === 'dream' && <Dream />}
      {app.view === 'comet' && <Comet />}
      {app.away && app.away.real > 300 && <Welcome />}
      <Line />
      <Hint />
      <Toast />
      {app.dev && <DevBar />}
    </div>
  )
}

/** How many stars could be lit right now; counted twice a second. */
function useAffordable() {
  const g = app.game
  const ref = useRef({ t: 0, n: 0 })
  const now = performance.now()
  if (now - ref.current.t > 400) ref.current = { t: now, n: g.affordable().length + (gateReady() ? 1 : 0) }
  return ref.current.n
}
const gateReady = () => {
  const x = app.game.gate()
  return !!x && x.ready && app.game.s.energy >= x.cost
}

function Line() {
  const l = app.line
  if (!l || (app.view && app.view !== 'panel') || app.away) return null
  return <p class="line" key={l.t} aria-live="polite">{l.text}</p>
}

function Hint() {
  const s = app.game.s
  const key = `hint${app.place}`
  const [seen, setSeen] = useState(0)
  const hint = app.host.scene?.hint
  const need = s.count[key] ?? 0
  useEffect(() => {
    if (need >= 3 || !hint) return
    const t = setTimeout(() => { s.count[key] = need + 1; setSeen(app.place) }, 9000)
    return () => clearTimeout(t)
  }, [app.place, !!hint])
  // Shown on arrival, and again whenever the player seems to be wondering.
  const lost = app.host.idle > 14 && app.host.idle < 45
  if (lost && hint && !app.sky && !app.view && !app.line && app.game.playRate < 1) return <p class="hint">{hint}</p>
  if (app.sky || app.view || need >= 3 || !hint || app.line || seen === app.place) return null
  return <p class="hint">{hint}</p>
}

function Toast() {
  const t = app.toast
  if (!t) return null
  return <div class="toast" key={t.t} role="status"><b>{t.title}</b><span>{t.text}</span></div>
}

function Welcome() {
  const a = app.away!
  const s = app.game.s
  const close = () => { app.away = null; redraw() }
  return (
    <div class="veil" onClick={close}>
      <div class="modal" onClick={(e) => e.stopPropagation()}>
        <h2>{s.cycle > 1 ? 'Still dreaming' : 'It kept going without you'}</h2>
        <p class="note">You were away for {time(a.real)}.</p>
        <p class="haul">+{num(a.energy, s.settings.sci)} <small>energy</small></p>
        {a.hours > 0.1 && <p class="note">{a.hours.toFixed(1)} lost hours saved.</p>}
        <Button kind="main" onClick={close}>Continue</Button>
      </div>
    </div>
  )
}
