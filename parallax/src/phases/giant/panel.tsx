import { mult, num, pct } from '../../core/format'
import { rgbCss } from '../../gfx/gfx'
import { app, redraw, useLive } from '../../ui/app'
import { Bar, Button, Section, Slider } from '../../ui/kit'
import { useState } from 'preact/hooks'
import {
  after, balancing, better, buy, compare, cost, dredge, ELEMENTS, flow, forSale, giantEngine, haul, LEVEL, lift, SETTLE, settled, shells, spare, UPS,
  type Buy, type GiantState,
} from './engine'
import './panel.css'

const ROW = 60
const sci = () => app.game.s.settings.sci
const done = () => { app.game.touch(); redraw() }

export function GiantPanel() {
  useLive(4)
  const g = app.game
  const l = g.engine(8)!.l as GiantState
  return (
    <>
      <Dredge l={l} />
      <Layers l={l} />
      <Section title="Spend Metal" aside={`${num(l.metal, sci())} held`}>
        <div class="giant-list">
          {forSale(g, l).map((b) => <Offer key={b} l={l} b={b} />)}
        </div>
      </Section>
    </>
  )
}

function Dredge({ l }: { l: GiantState }) {
  const g = app.game
  const n = shells(g)
  const [pick, setPick] = useState(6)
  const depth = pick > n ? 6 : pick
  const got = haul(g, l, depth)
  const dip = giantEngine.output(g, after(l, depth)) / giantEngine.output(g, l)
  const calm = l.calm / (l.calm + SETTLE)
  const mood = l.calm < 0.35 * SETTLE ? 'The layers are still settling' : l.calm < SETTLE ? 'Settling. Waiting lifts more' : 'A good moment. The layers refill in a few hours'
  return (
    <div class="card giant-dredge">
      <div class="row">
        <div class="grow">
          <b class="giant-haul">+{num(got, sci())}</b> Metal
          <div class="note">Output dips to {mult(dip)}</div>
        </div>
        <Button kind="main" disabled={l.calm < 60} onClick={() => { dredge(g, l, depth); done() }}>Dredge</Button>
      </div>
      <Bar value={calm} label="How far the layers have settled" />
      <div class="row giant-mood"><span class={l.calm >= SETTLE ? 'good' : ''}>{mood}</span></div>
      <div class="giant-depth" role="group" aria-label="How deep to dredge">
        <span>Down to</span>
        {[...Array(n).keys(), 5].filter((k, i, a) => a.indexOf(k) === i).map((k) => {
          const d = k === 5 ? 6 : k + 1
          return (
            <button key={k} class={d === depth ? 'on' : ''} aria-pressed={d === depth} aria-label={`${ELEMENTS[k + 1].name}, ${num(haul(g, l, d), sci())} Metal`} onClick={() => setPick(d)} style={{ '--el': rgbCss(ELEMENTS[k + 1].color) }}>
              {ELEMENTS[k + 1].sign}
            </button>
          )
        })}
      </div>
      {l.up.pulse > 0 && (
        <label class="giant-pulse">
          <span>{l.pulse > 0 ? `By itself every ${l.pulse} hours` : 'Never by itself'}</span>
          <Slider label="Hours between dredges" min={0} max={24} step={1} value={l.pulse} onInput={(v) => { l.pulse = v; redraw() }} />
        </label>
      )}
    </div>
  )
}

function Layers({ l }: { l: GiantState }) {
  const g = app.game
  const n = shells(g)
  const free = spare(g, l)
  const auto = balancing(g, l)
  const now = flow(g, l)
  const rest = settled(g, l)
  const most = Math.max(...now.burnt)
  const move = (k: number, by: number) => {
    // Taking hold of one shell means taking hold of them all.
    if (g.has('g.balance')) l.hand = true
    l.p[k] += by
    done()
  }
  const shifted = (k: number, by: number) => compare(g, l, l.p.map((x, i) => (i === k ? Math.max(0, x + by) : x)))
  const h = ROW * n + 54
  const deep = 640
  return (
    <Section title="Pressure" aside={free > 0 ? <b class="giant-free">{free} to place</b> : 'all placed'}>
      <div class="giant-star" style={{ height: `${h}px` }}>
        <svg viewBox={`0 0 336 ${h}`} preserveAspectRatio="none" aria-hidden="true">
          {[...Array(n + 1).keys()].map((k) => (
            <circle key={k} cx="168" cy={k * ROW + 10 + deep} r={deep} class={k === n ? 'core' : ''} style={k === n ? undefined : { fill: `hsl(${5 + k * 3.4} ${68 + k * 3}% ${11 + k * 3.4}%)` }} />
          ))}
          {now.burnt.slice(0, n).map((f, k) => f > 0 && (
            <line key={k} x1="13" x2="13" y1={k * ROW + 48} y2={(k + 1) * ROW + 22} stroke={rgbCss(ELEMENTS[k + 1].color)} stroke-width={1.5 + 4.5 * Math.sqrt(f / most)} class="giant-stream" />
          ))}
        </svg>
        {[...Array(n).keys()].map((k) => {
          const use = now.room[k] > 0 ? now.burnt[k] / now.room[k] : 0
          const kept = now.into[k] > 0 ? now.burnt[k] / now.into[k] : 1
          const need = rest.room[k] > 0 ? rest.burnt[k] / rest.room[k] : 0
          const state = l.p[k] === 0 ? ['bad', 'dark'] : use < 0.55 * Math.min(1, need) + 0.05 && k > 0 ? ['', 'filling'] : k > 0 && need < 0.6 ? ['bad', 'starving'] : k > 0 && kept < 0.66 ? ['warm', 'ash piling up'] : ['good', 'burning well']
          return (
            <div class="giant-shell" key={k} style={{ top: `${k * ROW}px`, height: `${ROW}px` }}>
              <div class="grow">
                <div class="giant-name">{ELEMENTS[k].name} <i>→ {ELEMENTS[k + 1].name.toLowerCase()}</i></div>
                <div class={`giant-state ${state[0]}`}><span class="giant-use"><i style={{ width: pct(Math.min(1, use)) }} /></span>{state[1]}</div>
              </div>
              <button aria-label={`Less pressure on ${ELEMENTS[k].name}`} disabled={l.p[k] < 1} onClick={() => move(k, -1)}>−<small>{l.p[k] ? mult(shifted(k, -1)) : ''}</small></button>
              <b>{l.p[k]}</b>
              <button aria-label={`More pressure on ${ELEMENTS[k].name}`} disabled={free < 1 && !auto} onClick={() => free > 0 && move(k, 1)}>+<small>{mult(shifted(k, 1))}</small></button>
            </div>
          )
        })}
        <div class="giant-core" style={{ top: `${ROW * n}px` }}>Iron core, holding the light at {pct(lift(g, l))}</div>
      </div>
      {g.has('g.balance') && (
        <div class="row giant-auto">
          <span class="note grow">{auto ? 'The shells share it by themselves' : 'You share it by hand'}</span>
          <Button onClick={() => { l.hand = !l.hand; done() }}>{auto ? 'Take over' : 'Let them share'}</Button>
        </div>
      )}
    </Section>
  )
}

function Offer({ l, b }: { l: GiantState; b: Buy }) {
  const g = app.game
  const price = cost(l, b)
  const shell = typeof b === 'number'
  const level = shell ? l.shell[b] : l.up[b]
  const effect = b === 'convection' ? '×1.1 Metal' : b === 'wind' ? `×${((1.25 + 0.25 * level) / (1 + 0.25 * level)).toFixed(2)} drift, lighter iron` : b === 'pulse' ? 'Dredges for you' : `${mult(better(g, l, b))} output`
  return (
    <div class="giant-offer">
      <div class="grow">
        <div>{shell ? `${ELEMENTS[b].name} shell` : UPS[b].name}{level > 0 && b !== 'pulse' && <em>{level}</em>}</div>
        <div class="note">{shell ? `Can burn ${mult(LEVEL)} as much` : UPS[b].text}</div>
      </div>
      <Button repeat disabled={l.metal < price} label={`${shell ? ELEMENTS[b].name + ' shell' : UPS[b].name}, ${num(price)} Metal, ${effect}`} onClick={() => { if (buy(l, b)) done() }}>
        <span class="price">{num(price, sci())}</span>
        <small>{effect}</small>
      </Button>
    </div>
  )
}
