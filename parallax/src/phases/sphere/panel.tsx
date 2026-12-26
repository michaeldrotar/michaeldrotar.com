import type { ComponentChildren } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import { num } from '../../core/format'
import { rgbCss } from '../../gfx/gfx'
import { app, redraw, useLive } from '../../ui/app'
import { Button, Section, Stat } from '../../ui/kit'
import {
  GRID, KINDS, build, compare, count, known, levelCost, lineThrough, move, place, radius, raise, shine, size, sphereEngine, swapCost, withMove, withPanel,
  type Kind, type SphereState,
} from './engine'
import './panel.css'

/** A small sign for each panel, drawn in a box from −10 to 10. */
const SIGN: Record<Kind, ComponentChildren> = {
  collector: <><circle r="3.6" fill="currentColor" stroke="none" /><path d="M0-8.5V-6M0 8.5V6M-7.4-4.2-5.2-3M7.4 4.2 5.2 3M-7.4 4.2-5.2 3M7.4-4.2 5.2-3" /></>,
  foundry: <><path d="M0-7.5 6.5-3.7V3.7L0 7.5-6.5 3.7V-3.7Z" /><path d="M-6.5-3.7 0 0 6.5-3.7M0 0V7.5" /></>,
  mirror: <><path d="M-6 6 6-6" stroke-width="3.2" /><path d="M-7-3H-1M1 1V7" /></>,
  radiator: <path d="M-5-7C-8-3-2-1-5 3S-5 7-5 7M0-7C-3-3 3-1 0 3S0 7 0 7M5-7C2-3 8-1 5 3S5 7 5 7" />,
  relay: <><circle cx="-6" r="2.3" /><circle cx="6" r="2.3" /><path d="M-3.7 0H3.7" /></>,
  lens: <><path d="M0-8C4.5-4 4.5 4 0 8-4.5 4-4.5-4 0-8Z" /><path d="M-9 0H-5.5M5.5 0H9" /></>,
}
export const Sign = ({ kind, size: s = 22 }: { kind: Kind; size?: number }) => (
  <svg class="sphere-sign" width={s} height={s} viewBox="-10 -10 20 20" style={{ color: rgbCss(KINDS[kind].color) }} aria-hidden="true">{SIGN[kind]}</svg>
)

/** ×1.24, with a third digit where the change is small. */
const times = (v: number) => (v > 1e4 ? '×' + num(v) : '×' + (Math.abs(v - 1) < 0.0995 ? v.toFixed(3) : v < 100 ? v.toFixed(2) : num(v)))
const tone = (v: number) => (v > 1.0004 ? 'good' : v < 0.9996 ? 'bad' : '')

const HEX = [0, 1, 2, 3, 4, 5].map((k) => {
  const a = ((k + 0.5) * Math.PI) / 3
  return [Math.cos(a), Math.sin(a)]
})
const hex = (x: number, y: number, r: number) => HEX.map(([a, b]) => `${(x + a * r).toFixed(1)},${(y + b * r).toFixed(1)}`).join(' ')
/** Drawing units between neighbouring cells. */
const U = 40

export function SpherePanel() {
  useLive(4)
  const g = app.game
  const l = g.engine()!.l as SphereState
  const n = size(g)
  const R = radius(g)
  const [at, setAt] = useState(-1)
  const [moving, setMoving] = useState(false)
  const [near, setNear] = useState(false)
  const tray = useRef<HTMLDivElement>(null)
  const grid = useRef<SVGSVGElement>(null)
  const pick = at < n ? at : -1
  const glow = shine(g, l)
  const kinds = known(g)
  const sci = g.s.settings.sci
  const here = pick >= 0 ? l.cells[pick] ?? null : null
  const done = () => { g.touch(); redraw() }

  // Keep the chosen cell in sight above the tray.
  useEffect(() => {
    const body = grid.current?.closest('.body')
    const cell = grid.current?.querySelector('.sphere-on')?.getBoundingClientRect()
    if (!body || !cell || !tray.current) return
    const top = body.getBoundingClientRect().top
    const bottom = tray.current.getBoundingClientRect().top
    if (cell.bottom + 8 > bottom) body.scrollBy({ top: cell.bottom + 24 - bottom, behavior: 'smooth' })
    else if (cell.top - 8 < top) body.scrollBy({ top: cell.top - 24 - top, behavior: 'smooth' })
  }, [pick])

  const tap = (i: number) => {
    if (moving && pick >= 0) {
      if (i !== pick) { move(l, pick, i); done() }
      setMoving(false)
      setAt(i)
    } else setAt(i === pick ? -1 : i)
  }

  const reached = pick >= 0 && here ? touches(l, pick, here, n) : []
  const eye = near && pick >= 0 ? place(GRID[pick].q, GRID[pick].r) : { x: 0, y: 0 }
  const span = near ? 3 : R
  const w = (2 * span + 1.15) * U
  const h = (Math.sqrt(3) * span + 1.3) * U
  const move_ = moving && pick >= 0

  return (
    <>
      <div>
        <Stat label="Output" value={'×' + num(sphereEngine.output(g, l), sci)} hint="Energy multiplier from the shell" />
        <Stat label="Lattice" value={<>{num(l.lattice, sci)} <span class="sphere-rate">+{num(sphereEngine.material!.rate(g, l), sci)}/s</span></>} hint="Spend lattice to build and upgrade panels" />
      </div>

      <div class="sphere-map">
        <svg ref={grid} viewBox={`${eye.x * U - w / 2} ${eye.y * U - h / 2} ${w} ${h}`} class={`sphere-grid ${near ? 'sphere-near' : ''}`} role="group" aria-label="The shell, seen from above">
          <defs>
            <radialGradient id="sphere-sun"><stop offset="0" stop-color="#fff0b8" /><stop offset="0.45" stop-color="#ffc24a" /><stop offset="1" stop-color="#ff9a1f" stop-opacity="0" /></radialGradient>
          </defs>
          <circle r={U * 1.5} fill="url(#sphere-sun)" opacity="0.28" />
          <circle r={U * 0.44} fill="url(#sphere-sun)" />
          {GRID.slice(0, n).map((c, i) => {
            const k = l.cells[i] ?? null
            const p = place(c.q, c.r)
            const x = p.x * U
            const y = p.y * U
            const heat = k === 'collector' || k === 'foundry' ? 1 - glow.ease[i] : 0
            const change = move_ && i !== pick && (k || here) ? compare(g, l, withMove(l, pick, i)).output : 0
            const name = `${k ? KINDS[k].name : 'Empty cell'}, ring ${c.ring}`
            return (
              <g key={i} class={`sphere-cell ${k ? '' : 'sphere-empty'} ${i === pick ? 'sphere-on' : ''} ${reached.includes(i) ? 'sphere-reached' : ''}`} style={{ color: k ? rgbCss(KINDS[k].color) : undefined }}
                role="button" tabIndex={0} aria-label={name} aria-pressed={i === pick} onClick={() => tap(i)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(i) } }}>
                <polygon points={hex(x, y, U * 0.55)} class="sphere-hex" />
                {heat > 0.04 && <polygon points={hex(x, y, U * 0.47)} class="sphere-heat" style={{ opacity: Math.min(1, heat * 1.15) }} />}
                {k && <g transform={`translate(${x} ${y}) scale(${change ? 0.7 : 0.95}) translate(0 ${change ? -7 : 0})`}>{SIGN[k]}</g>}
                {change > 0 && <text x={x} y={y + (k ? 12 : 3)} class={tone(change)}>{times(change).replace(/(\.\d\d)\d$/, '$1')}</text>}
              </g>
            )
          })}
        </svg>
        {R > 3 && <Button kind="quiet" onClick={() => setNear(!near)}>{near ? 'Whole shell' : 'Closer'}</Button>}
      </div>

      {pick < 0 && <p class="note">Tap a cell to build. Red edges mean the panel is hot and produces less.</p>}

      {pick >= 0 && (
        <div class="sphere-tray" ref={tray}>
          <div class="row">
            <div class="grow">
              <b>{here ? KINDS[here].name : 'Empty cell'}</b>
              <div class="sphere-small">{move_ ? 'Tap a destination. Numbers show the change in output.' : describe(here, glow.ease[pick], glow.light[pick])}</div>
            </div>
            {here && <Button onClick={() => setMoving(!moving)}>{moving ? 'Cancel' : 'Move'}</Button>}
            {here && !moving && <Button label="Remove panel" title={`Gives back ${num(-swapCost(g, l, pick, null), sci)} lattice`} onClick={() => { build(g, l, pick, null); done() }}>Remove</Button>}
          </div>
          {!moving && (
            <div class="sphere-kinds">
              {kinds.filter((k) => k !== here).map((k) => {
                const c = compare(g, l, withPanel(l, pick, k))
                const cost = swapCost(g, l, pick, k)
                return (
                  <button type="button" key={k} class="btn sphere-kind" disabled={cost > l.lattice} title={KINDS[k].text} onClick={() => { if (build(g, l, pick, k)) done() }}>
                    <span class="sphere-name"><Sign kind={k} size={18} />{KINDS[k].name}</span>
                    <span class={tone(c.output)}>{times(c.output)} output</span>
                    <span class={tone(c.lattice)}>{times(c.lattice)} lattice</span>
                    <span class="price">{cost > 0 ? num(cost, sci) : `${num(-cost, sci)} back`}</span>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      )}

      {g.has('d.architect') && (
        <label class="row sphere-switch">
          <span class="grow">
            <b>Architects</b>
            <span class="sphere-small">Each hour they build in empty cells and upgrade panels. Your layout stays in place.</span>
          </span>
          <input type="checkbox" checked={l.architect} onChange={() => { l.architect = !l.architect; done() }} />
        </label>
      )}

      <Section title="Levels" aside="apply to every panel of that kind">
        {kinds.map((k) => {
          const have = count(l, k)
          const up = compare(g, l, l.cells, { ...l.level, [k]: (l.level[k] ?? 0) + 1 })
          const cost = levelCost(g, l, k)
          return (
            <div class="sphere-level" key={k}>
              <Sign kind={k} size={26} />
              <div class="grow">
                <div><b>{KINDS[k].name}</b> <span class="sphere-small">level {(l.level[k] ?? 0) + 1} · {have} built</span></div>
                <div class="sphere-small">{KINDS[k].text}</div>
                {have > 0 && (
                  <div class="sphere-gain">
                    {tone(up.output) && <span class={tone(up.output)}>{times(up.output)} output </span>}
                    {tone(up.lattice) && <span class={tone(up.lattice)}>{times(up.lattice)} lattice</span>}
                  </div>
                )}
              </div>
              <Button repeat disabled={!have || cost > l.lattice} label={`${KINDS[k].gain}, ${num(cost, sci)} lattice`} onClick={() => { if (raise(g, l, k)) done() }}>
                <span class="price">{num(cost, sci)}</span>
              </Button>
            </div>
          )
        })}
      </Section>
    </>
  )
}

/** Cells that a panel does something for. */
function touches(l: SphereState, i: number, k: Kind, n: number): number[] {
  if (k === 'lens') return lineThrough(i, n)
  if (k === 'collector' || k === 'foundry') return []
  const out: number[] = []
  for (let d = 0; d < 6; d++) {
    let j = GRID[i].next[d]
    while (j >= 0 && j < n && l.cells[j] === 'relay') j = GRID[j].next[d]
    if (j >= 0 && j < n && (k === 'relay' || l.cells[j] === 'collector' || l.cells[j] === 'foundry')) out.push(j)
  }
  return out
}

function describe(k: Kind | null, ease: number, light: number) {
  if (!k) return 'Choose a panel to build.'
  if (k === 'collector' || k === 'foundry') return `Light ${num(light)}. ${ease > 0.96 ? 'Cool, at full strength.' : `Heat holds it to ${Math.round(ease * 100)}%.`}`
  if (k === 'lens') return 'Doubles collectors along the marked line.'
  if (k === 'relay') return 'Links the marked panels.'
  return k === 'mirror' ? 'Lights the marked panels.' : 'Cools the marked panels.'
}
