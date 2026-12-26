import { useState } from 'preact/hooks'
import { mult, num, pct } from '../../core/format'
import { rgbCss } from '../../gfx/gfx'
import { app, redraw, useLive } from '../../ui/app'
import { Button, Section, Slider } from '../../ui/kit'
import {
  MODS, MOD_IDS, across, bestDrive, contained, driveOf, governed, ifLevelled, ifPlaced, ifSwapped, known, levelCost, levelUp, power, reactorEngine, slots, survey, yieldAt,
  type Mod, type ReactorState,
} from './engine'
import './panel.css'

const OUTER = 138
const INNER = 94
const MID = 117

export function ReactorPanel() {
  useLive(4)
  const g = app.game
  const l = g.engine(5)!.l as ReactorState
  const n = slots(g)
  const [at, setAt] = useState<number | null>(null)
  const [swap, setSwap] = useState(false)
  const r = survey(g, l)
  const drive = driveOf(g, l, r)
  const best = bestDrive(r)
  const out = yieldAt(r, drive)
  const peak = yieldAt(r, best)
  const gov = governed(g, l)
  const have = known(g)
  const top = Math.max(...r.worth)
  const picked = at !== null && at < n ? at : null

  const changed = (note: number) => {
    app.sound.note(note, { vol: 0.35 })
    g.touch()
    redraw()
  }
  const place = (m: Mod | null) => {
    l.ring[picked!] = m
    changed(m ? MOD_IDS.indexOf(m) + 2 : 0)
  }
  const tap = (i: number) => {
    if (swap && picked !== null && i !== picked) {
      const a = l.ring[picked] ?? null
      l.ring[picked] = l.ring[i] ?? null
      l.ring[i] = a
      setSwap(false)
      setAt(i)
      return changed(4)
    }
    setSwap(false)
    setAt(picked === i ? null : i)
  }

  const w = 360 / n
  return (
    <>
      <svg class="reactor-ring" viewBox="-141 -141 282 282" role="group" aria-label="The ring">
        {Array.from({ length: n }, (_, i) => {
          const m = l.ring[i] ?? null
          const mid = i * w - 90
          const [x, y] = polar(mid, MID)
          const col = m ? rgbCss(MODS[m].color) : undefined
          const k = swap && picked !== null && i !== picked ? ifSwapped(g, l, picked, i) : 0
          return (
            <g
              key={i} role="button" tabIndex={0} style={{ '--c': col }}
              class={`reactor-seg ${m ? '' : 'empty'} ${picked === i ? 'on' : ''}`}
              aria-label={`Segment ${i + 1}, ${m ? MODS[m].name : 'empty'}`} aria-pressed={picked === i}
              onClick={() => tap(i)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), tap(i))}
            >
              <path class="reactor-hit" d={wedge(mid - w / 2, mid + w / 2, INNER - 22, OUTER + 2)} />
              <path class="reactor-cell" d={wedge(mid - w / 2 + 1.1, mid + w / 2 - 1.1, INNER, OUTER)} />
              <path class="reactor-worth" d={wedge(mid - w / 2 + 2, mid + w / 2 - 2, INNER - 5 - 12 * (r.worth[i] / top), INNER - 4)} />
              {k ? (
                <text class={`reactor-swap ${tone(k)}`} x={x} y={y}>{mult(k)}</text>
              ) : m ? (
                <g transform={`translate(${x} ${y})`}><Glyph m={m} /></g>
              ) : (
                <path class="reactor-plus" d={`M${x - 6} ${y}h12M${x} ${y - 6}v12`} />
              )}
            </g>
          )
        })}
        {l.ring.slice(0, n).map((m, i) => {
          if (m !== 'resonator') return null
          const [x0, y0] = polar(i * w - 90, 70)
          const [x1, y1] = polar(across(i, n) * w - 90, 70)
          return <path key={i} class="reactor-echo" d={`M${x0} ${y0}L${x1} ${y1}`} />
        })}
        <g class="reactor-hub">
          <circle r="55" />
          <text y="-25">energy</text>
          <text class="reactor-big" y="-3">{mult(out)}</text>
          <text y="21">{pct(contained(r, drive))} held in</text>
        </g>
      </svg>

      {picked !== null ? (
        <Section title={swap ? 'Choose a segment to swap with' : l.ring[picked] ? `${MODS[l.ring[picked]!].name} here now` : 'An empty segment'} aside={<Button kind="quiet" onClick={() => setSwap(!swap)}>{swap ? 'Cancel' : 'Swap'}</Button>}>
          {!swap && (
            <>
              <div class="reactor-pick">
                {have.map((m) => {
                  const same = l.ring[picked] === m
                  const k = same ? 1 : ifPlaced(g, l, picked, m)
                  return (
                    <button key={m} type="button" class={`reactor-opt ${same ? 'on' : ''}`} style={{ '--c': rgbCss(MODS[m].color) }} onClick={() => place(same ? null : m)}>
                      <svg viewBox="-14 -14 28 28" aria-hidden="true"><Glyph m={m} /></svg>
                      <span>{MODS[m].name}</span>
                      <b class={same ? '' : tone(k)}>{same ? 'remove' : mult(k)}</b>
                    </button>
                  )
                })}
              </div>
              {l.ring[picked] && <p class="note">{MODS[l.ring[picked]!].text}</p>}
              <p class="note">Rearranging is free. Changes are shown with the drive at its best.</p>
            </>
          )}
        </Section>
      ) : (
        l.ring.slice(0, n).some((m) => !m) && <p class="note">Tap an empty segment to put something in it.</p>
      )}

      <Section title="Drive" aside={`${pct(drive)}`}>
        <Curve at={drive} f={(d) => yieldAt(r, d) / peak} held={(d) => contained(r, d)} />
        <div class="reactor-slide">
          <Slider label="Drive" value={drive} onInput={(v) => { l.drive = v; l.gov = false; g.touch(); redraw() }} />
        </div>
        <p class="note">
          {gov ? 'The governor holds the drive at its best.' : out > peak * 0.995 ? <span class="good">As good as it gets, until something changes.</span> : <>More drive, more speed, and fewer held in (dotted). <b class="good">{mult(peak / Math.max(out, peak * 1e-3))}</b> at the top of the curve.</>}
        </p>
        {g.has('r.governor') && (
          <Button onClick={() => { l.drive = drive; l.gov = !l.gov; changed(3) }}>{gov ? 'Take the drive yourself' : 'Let the governor hold it'}</Button>
        )}
      </Section>

      <Section title="Strengthen" aside={`${num(l.flux)} flux, ${num(reactorEngine.material!.rate(g, l) * g.pace())}/s`}>
        <div class="reactor-levels">
          {have.map((m) => {
            const lv = l.level[m] ?? 0
            const used = l.ring.slice(0, n).includes(m)
            const cost = levelCost(l, m)
            return (
              <div key={m} class={`reactor-level ${used ? '' : 'idle'}`} style={{ '--c': rgbCss(MODS[m].color) }}>
                <svg viewBox="-14 -14 28 28" aria-hidden="true"><Glyph m={m} /></svg>
                <div class="grow">
                  <span>{MODS[m].name} <small>level {lv}</small></span>
                  <small>{mult(power(lv))} {MODS[m].level}</small>
                </div>
                <Button repeat disabled={l.flux < cost} label={`Strengthen ${MODS[m].name}`} onClick={() => levelUp(l, m) && changed(lv % 8)}>
                  <span class="price">{num(cost)}</span>
                  <small>{used ? <span class="good">{mult3(ifLevelled(g, l, m))}</span> : 'not in use'}</small>
                </Button>
              </div>
            )
          })}
        </div>
        {have.length < MOD_IDS.length && <p class="note">Something else may fit here.</p>}
      </Section>
    </>
  )
}

const tone = (k: number) => (k > 1.004 ? 'good' : k < 0.996 ? 'bad' : '')
/** One level is a few percent, so show enough digits to compare. */
const mult3 = (k: number) => '×' + k.toFixed(3)

const polar = (deg: number, r: number) => [Math.cos((deg * Math.PI) / 180) * r, Math.sin((deg * Math.PI) / 180) * r].map((v) => +v.toFixed(2))
function wedge(a: number, b: number, r0: number, r1: number) {
  const [x0, y0] = polar(a, r1)
  const [x1, y1] = polar(b, r1)
  const [x2, y2] = polar(b, r0)
  const [x3, y3] = polar(a, r0)
  return `M${x0} ${y0}A${r1} ${r1} 0 0 1 ${x1} ${y1}L${x2} ${y2}A${r0} ${r0} 0 0 0 ${x3} ${y3}Z`
}

/** Energy against drive, with the present setting on it. */
function Curve({ at, f, held }: { at: number; f: (d: number) => number; held: (d: number) => number }) {
  const W = 300
  const H = 64
  const y = (v: number) => +(H - 4 - v * (H - 14)).toFixed(1)
  const N = 48
  const pts = Array.from({ length: N + 1 }, (_, i) => `${((i / N) * W).toFixed(1)} ${y(f(i / N))}`)
  const keep = Array.from({ length: N + 1 }, (_, i) => `${((i / N) * W).toFixed(1)} ${y(held(i / N))}`)
  return (
    <svg class="reactor-curve" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Energy at each drive setting">
      <path class="fill" d={`M0 ${H}L${pts.join('L')}L${W} ${H}Z`} />
      <path class="held" d={`M${keep.join('L')}`} />
      <path class="edge" d={`M${pts.join('L')}`} />
      <path class="now" d={`M${at * W} ${H}V${y(f(at))}`} />
      <path class="dot" d={`M${at * W} ${y(f(at))}h.01`} />
    </svg>
  )
}

function Glyph({ m }: { m: Mod }) {
  const d: Record<Mod, string> = {
    paddle: 'M4 -8V8M-7 0h.01',
    accel: 'M-8 -6L-2 0L-8 6M0 -6L6 0L0 6',
    splitter: 'M-8 0H-2L6 -6M-2 0L6 6',
    collector: 'M-8 -7L-3 0L-8 7M8 -7L3 0L8 7M0 0h.01',
    damper: 'M-9 0C-7 -8 -5 -8 -3 0S1 6 3 0S7 -3 9 0',
    capacitor: 'M-9 0H-3M-3 -7V7M3 -7V7M3 0H9',
    resonator: 'M0 0h.01M-4 -5A6.5 6.5 0 0 0 -4 5M4 -5A6.5 6.5 0 0 1 4 5M-8 -8A11 11 0 0 0 -8 8M8 -8A11 11 0 0 1 8 8',
  }
  return <path class={`reactor-glyph ${m}`} d={d[m]} />
}
