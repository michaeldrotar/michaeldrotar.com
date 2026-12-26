import { useState } from 'preact/hooks'
import { mult, num } from '../../core/format'
import { rgbCss } from '../../gfx/gfx'
import { app, redraw, useLive } from '../../ui/app'
import { Button, Section, Stat } from '../../ui/kit'
import { ballsInPlay, BEATS, BEAT_IDS, known, levelCost, loopEngine, play, slots, why, worth as worthOf, type Beat, type LoopState } from './engine'
import './panel.css'

export function LoopPanel() {
  useLive(10)
  const g = app.game
  const l = g.engine(4)!.l as LoopState
  const n = slots(g)
  const [at, setAt] = useState<number | null>(null)
  const now = play(g, l)
  const out = loopEngine.output(g, l)
  const sounding = (app.host.scene as { beat?: number } | null)?.beat
  const have = known(g)
  const change = (i: number, b: Beat | null) => {
    const ring = [...l.ring]
    ring[i] = b
    return worthOf(play(g, l, ring).total / Math.max(1e-9, now.total))
  }
  /** What one more level would do for the ring as it stands. */
  const stronger = (b: Beat) => worthOf(play(g, { ...l, level: { ...l.level, [b]: (l.level[b] ?? 0) + 1 } }).total / Math.max(1e-9, now.total))
  const set = (i: number, b: Beat | null) => {
    l.ring[i] = b
    app.sound.note(BEAT_IDS.indexOf(b ?? 'pulse') + 2, { vol: 0.4 })
    g.touch()
    redraw()
  }
  const R = 104
  return (
    <>
      <div class="loop-ring">
        <svg viewBox="-150 -150 300 300" role="group" aria-label="The loop">
          <circle r={R} class="loop-track" />
          <path d={`M -5 ${-R - 40} h 10 l -5 9 z`} class="loop-start" />
          {Array.from({ length: n }, (_, i) => {
            const a = (i / n) * Math.PI * 2 - Math.PI / 2
            const x = Math.cos(a) * R
            const y = Math.sin(a) * R
            const b = l.ring[i]
            const r = n > 12 ? 18 : 21
            return (
              <g key={i} class={`loop-slot ${at === i ? 'on' : ''} ${sounding === i ? 'now' : ''}`} transform={`translate(${x} ${y})`} role="button" tabindex={0} aria-label={`Beat ${i + 1}, ${b ? BEATS[b].name : 'empty'}, worth ${now.beats[i].toFixed(1)}`} onClick={() => setAt(at === i ? null : i)} onKeyDown={(e) => {
                const pick = have[+e.key - 1]
                if (pick) set(i, pick), setAt(i)
                else if (e.key === 'Enter' || e.key === ' ') setAt(at === i ? null : i)
                else return
                e.preventDefault()
              }}>
                <circle r={r} style={{ stroke: b ? rgbCss(BEATS[b].color) : undefined }} />
                {b ? <Glyph b={b} /> : <text class="loop-plus">+</text>}
                <text class="loop-worth" x={-Math.cos(a) * 41} y={-Math.sin(a) * 36} style={{ fill: b ? rgbCss(BEATS[b].color) : undefined }}>{worth(now.beats[i])}</text>
              </g>
            )
          })}
          <text class="loop-total" y="-2">{mult(out)}</text>
          <text class="loop-small" y="20">energy</text>
        </svg>
      </div>
      {at !== null && at < n ? (
        <Section title={`Beat ${at + 1} of ${n}`} aside="change in output">
          <div class="loop-pick">
            {have.map((b, key) => {
              const k = change(at, b)
              const same = l.ring[at] === b
              return (
                <button class={`btn ${same ? 'main' : ''}`} aria-pressed={same} onClick={() => set(at, same ? null : b)}>
                  <svg viewBox="-14 -14 28 28" width="26" height="26" style={{ color: rgbCss(BEATS[b].color) }}><Glyph b={b} /></svg>
                  <span class="grow"><b>{BEATS[b].name} <kbd>{key + 1}</kbd></b><small>{why(g, l, at, b)}</small></span>
                  {!same && <em class={k > 1.005 ? 'good' : k < 0.995 ? 'bad' : 'note'}>{mult(k)}</em>}
                </button>
              )
            })}
          </div>
        </Section>
      ) : (
        <p class="note">Each hit plays the next beat, clockwise from the arrow. The numbers show what each beat is worth. Tap a beat to change it.</p>
      )}
      <Section title="Strengthen a beat" aside={`${num(l.tempo)} tempo · ${num(loopEngine.material!.rate(g, l) * g.pace() * 60)} a minute`}>
        <p class="note">Tempo gathers by itself. Spend it to strengthen every beat of one kind.</p>
        {have.filter((b) => b !== 'mirror').map((b) => {
          const cost = levelCost(l, b)
          const used = l.ring.slice(0, n).includes(b)
          return (
            <div class="row" key={b}>
              <svg viewBox="-14 -14 28 28" width="22" height="22" style={{ color: rgbCss(BEATS[b].color) }}><Glyph b={b} /></svg>
              <span class="grow">{BEATS[b].name} <span class="note">{l.level[b] ?? 0}</span></span>
              <span class={used ? 'good' : 'note'}>{used ? mult(stronger(b)) : 'not in the ring'}</span>
              <Button repeat disabled={l.tempo < cost} label={`Strengthen ${BEATS[b].name} for ${num(cost)} tempo`} onClick={() => {
                if (l.tempo < levelCost(l, b)) return
                l.tempo -= levelCost(l, b)
                l.level[b] = (l.level[b] ?? 0) + 1
                g.touch()
                redraw()
              }}><span class="price">{num(cost)}</span></Button>
            </div>
          )
        })}
      </Section>
      <Stat label="Balls in play" value={`${ballsInPlay(g)}`} hint="More balls mean more hits. New ones join over time" />
      <Stat label="Tempo gain" value={`+${Math.round((Object.values(l.level).reduce((a, b) => a + b, 0) * 0.012) / 0.05 * 100)}%`} hint="Every beat you strengthen adds to this bonus" />
    </>
  )
}

const worth = (v: number) => (v < 0.05 ? '0' : v < 10 ? v.toFixed(1) : num(v))

function Glyph({ b }: { b: Beat }) {
  const p = { fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' } as const
  const c = rgbCss(BEATS[b].color)
  return (
    <g style={{ color: c }}>
      {b === 'pulse' && <circle r="6" fill={c} />}
      {b === 'quick' && <path d="M-7 -7L0 0L-7 7M1 -7L8 0L1 7" {...p} />}
      {b === 'split' && <path d="M-8 0H-1L7 -7M-1 0L7 7" {...p} />}
      {b === 'charge' && <path d="M2 -9L-5 1H1L-2 9L6 -2H0Z" fill={c} />}
      {b === 'hush' && <path d="M-7 0H7" {...p} />}
      {b === 'echo' && <path d="M-6 0A1 1 0 0 1 -5 0M-3 -5A7 7 0 0 1 -3 5M2 -8A11 11 0 0 1 2 8" {...p} />}
      {b === 'chord' && <path d="M-6 7V-3M0 7V-7M6 7V-3" {...p} />}
      {b === 'mirror' && <path d="M0 -9V9M-4 -5L-9 0L-4 5M4 -5L9 0L4 5" {...p} />}
      {b === 'prism' && <path d="M0 -8L8 6H-8Z" {...p} />}
    </g>
  )
}
