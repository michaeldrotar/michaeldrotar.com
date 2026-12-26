import { useRef } from 'preact/hooks'
import { mult, num, time } from '../../core/format'
import { rgbCss } from '../../gfx/gfx'
import { app, redraw, useLive } from '../../ui/app'
import { Bar, Button, Section } from '../../ui/kit'
import {
  BLOOM, blooms, canSend, ELEMENTS, elementsOf, feed, feedCost, flying, forecast, gainFrom, hungry, known, LENGTHS, MIXES, NEBULAE, need, novaEngine,
  PARTS, recall, right, send, slots, speed, waveCost, waveTime, wind, type NovaState,
} from './engine'
import './panel.css'

const SHORT = ['H', 'O', 'S', 'He']
/** The wave being put together, kept while the panel is closed. */
const draft = { to: 0, len: 0, parts: {} as Record<number, number[]> }

/** Counts of each element as six parts in a row, and back. */
const spread = (mix: readonly number[]) => mix.flatMap((n, e) => Array<number>(n).fill(e))
const count = (parts: number[]) => ELEMENTS.map((_, e) => parts.filter((p) => p === e).length)
const words = (mix: readonly number[]) => mix.map((n, e) => (n ? `${n} ${ELEMENTS[e].name.toLowerCase()}` : '')).filter(Boolean).join(', ')
/** Late gains are small; never round one away to nothing. */
const gain = (n: number) => (n >= 1.01 ? mult(n) : n >= 1.0005 ? `×${n.toFixed(3)}` : 'under ×1.001')
const color = (e: number) => ({ '--el': rgbCss(ELEMENTS[e].color) })

function Dots({ mix }: { mix: readonly number[] }) {
  return <span class="nova-dots" role="img" aria-label={words(mix)}>{spread(mix).map((e) => <i style={color(e)} />)}</span>
}

export function NovaPanel() {
  useLive(4)
  const top = useRef<HTMLDivElement>(null)
  const g = app.game
  const l = g.engine()!.l as NovaState
  const sci = g.s.settings.sci
  const act = (f: () => unknown) => () => {
    f()
    g.touch()
    redraw()
  }
  if (!l.neb.length) return <p class="note">The gas is still too bright to see through.</p>

  const to = Math.min(draft.to, l.neb.length - 1)
  const n = l.neb[to]
  const kinds = elementsOf(to)
  const last = n.tried.at(-1)?.mix
  const parts = (draft.parts[to] ??= spread(known(n) ?? last ?? [2, 2, 2, 0]))
  const mix = count(parts)
  const pick = (i: number) => {
    draft.to = i
    top.current?.scrollIntoView({ block: 'start', behavior: g.s.settings.calm ? 'auto' : 'smooth' })
    redraw()
  }
  const out = flying(l)
  const there = out.find((w) => w.to === to)
  const free = slots(g) - out.length
  const cost = waveCost(l, to, draft.len)
  const see = forecast(l, to, mix, draft.len)
  const could = n.pool.some((m) => right(MIXES[m], mix) === PARTS)
  const flow = novaEngine.material!.rate(g, l)
  const next = BLOOM.find((x) => x > n.lv)
  const light = see.lo === see.hi ? gain(see.gainHi) : `${gain(see.gainLo)} to ${gain(see.gainHi)}`
  const price = feedCost(l, to)

  return (
    <>
      <div ref={top} class="sec">
        <Section title={free > 0 ? (free === 1 ? 'One wave to send' : `${free} waves to send`) : 'Every wave is out'} aside={`${num(flow * 3600, sci)} ejecta an hour`}>
          <p class="note">Each nebula wants its own mix of six parts. Guess it, send a wave, and see how many were right. The closer the mix, the brighter it burns.</p>
          <div class="nova-grid" role="group" aria-label="Nebula">
            {l.neb.map((x, i) => {
              const w = l.waves.find((q) => q.to === i)
              const away = w && w.got === undefined
              return (
                <button type="button" class="nova-chip" aria-pressed={i === to} onClick={() => { draft.to = i; redraw() }}>
                  {NEBULAE[i].name}
                  <small class={w && !away && w.hit === PARTS ? 'good' : ''}>{away ? time(w.dur - w.t).split(' ')[0] + ' left' : w ? `${w.hit} of 6 right` : x.lv ? `level ${x.lv}` : 'unlit'}</small>
                  {away && <Bar value={w.t / w.dur} label={`Wave to ${NEBULAE[i].name}`} />}
                </button>
              )
            })}
          </div>
          <div class="nova-mix" role="group" aria-label="Mix, six parts">
            {parts.map((e, i) => (
              <button type="button" class="nova-pip" style={color(e)} aria-label={`Part ${i + 1}, ${ELEMENTS[e].name}. Tap to change`} onClick={() => { parts[i] = (e + 1) % kinds; redraw() }}>{SHORT[e]}</button>
            ))}
          </div>
          <div class="row">
            <span class="grow note">
              {n.pool.length === 1
                ? could ? <span class="good">This is exactly what {NEBULAE[to].name} wants.</span> : 'You already know what it wants.'
                : could ? `This could be it. ${n.pool.length} mixes still fit.` : <>Not quite it, going by earlier waves.</>}
            </span>
            {!could && <Button kind="quiet" onClick={() => { draft.parts[to] = spread(MIXES[n.pool[Math.floor(Math.random() * n.pool.length)]]); redraw() }}>{n.pool.length === 1 ? 'Use it' : 'Try one that fits'}</Button>}
          </div>
          {n.pool.length === 1 && n.tried.length > 0 ? null : n.tried.length > 0 ? (
            <div class="nova-tried">
              {n.tried.slice(-4).map((t) => <div><Dots mix={t.mix} /><span class={t.hit === PARTS ? 'good' : ''}>{t.hit} of 6 right</span></div>)}
            </div>
          ) : <p class="note">{n.lv >= BLOOM[2] ? 'It bloomed, and its taste shifted by one part.' : 'Tap the parts to change them. When the wave lands you learn how many were right.'}</p>}
          <div class="nova-len" role="group" aria-label="Length">
            {LENGTHS.map((x, i) => (
              <button type="button" class={`btn ${i === draft.len ? 'on' : ''}`} aria-pressed={i === draft.len} onClick={() => { draft.len = i; redraw() }}>{x.name}<small>{time(waveTime(g, l, i))}</small></button>
            ))}
          </div>
          {there ? (
            <div class="row">
              <span class="grow note">On its way with <Dots mix={there.mix} /><br />Lands in {time(there.dur - there.t)}</span>
              <Button title="What it has done so far stays, and the rest of its price comes back" onClick={act(() => recall(g, l, there))}>Call back</Button>
            </div>
          ) : (
            <button type="button" class="btn main nova-send" disabled={!canSend(g, l, to, draft.len)} onClick={act(() => send(g, l, to, mix, draft.len))}>
              <span>{free <= 0 ? 'Every wave is out' : l.ejecta < cost ? `Enough in ${time((cost - l.ejecta) / flow)}` : `Send · ${light} output`}</span>
              <span class="price">{num(cost, sci)}</span>
            </button>
          )}
          {!there && <p class="note">{draft.len === 0 ? 'Short waves are the quickest way to ask.' : 'Long waves bring more in all, but only a good match holds its strength that far.'}</p>}
          {g.has('n.auto') && (
            <label class="nova-check">
              <input type="checkbox" checked={l.auto} onChange={act(() => (l.auto = !l.auto))} />
              Send each wave out again when it lands
            </label>
          )}
        </Section>

        <div class="card">
          <div class="stat"><b>{NEBULAE[to].name}, level {n.lv}</b><span>{next ? `blooms at ${next}` : 'in full bloom'}</span></div>
          <Bar value={n.xp / need(n.lv)} label="Growth to the next level" />
          <p class="note">{n.lv ? `${NEBULAE[to].trait(blooms(n.lv))}.` : 'Dark for now. The first wave will light it.'}</p>
          {n.lv > 0 && (
            <button type="button" class="btn nova-send" disabled={!hungry(n) || l.ejecta < price} onClick={act(() => feed(l, to))}>
              <span>{hungry(n) ? `Feed · ${gain(gainFrom(l, to, n.lv, n.fed + 1))} output` : 'Full until its next level'}</span>
              <span class="price">{hungry(n) ? num(price, sci) : ''}</span>
            </button>
          )}
        </div>
      </div>

      <Section title="Nebulae">
        {l.neb.map((x, i) => {
          const c = feedCost(l, i)
          return (
            <div class="nova-neb">
              <button type="button" class="nova-name" onClick={() => pick(i)}>
                <b>{NEBULAE[i].name}</b>
                <span class="aside">{x.lv ? `level ${x.lv}` : 'unlit'}{x.hit !== undefined ? ` · ${x.hit} of 6 right` : ''}{x.pool.length === 1 ? ' · known' : ''}</span>
              </button>
              {x.lv > 0 && (
                <Button repeat disabled={!hungry(x) || l.ejecta < c} onClick={act(() => feed(l, i))}>
                  {hungry(x) ? <>Feed {gain(gainFrom(l, i, x.lv, x.fed + 1))} <span class="price">{num(c, sci)}</span></> : 'Full'}
                </Button>
              )}
              {x.lv > 0 && <span class="note">{NEBULAE[i].trait(blooms(x.lv))}</span>}
            </div>
          )
        })}
        <p class="note">Waves travel at {mult(speed(g, l))} speed. Every bloom makes all waves stronger, {mult(wind(l))} so far. A nebula can be fed once for each level.</p>
      </Section>
    </>
  )
}
