import { useState } from 'preact/hooks'
import { mult, num, pct, time } from '../../core/format'
import { rgbCss } from '../../gfx/gfx'
import { app, redraw, useLive } from '../../ui/app'
import { Button, Section, Slider } from '../../ui/kit'
import { autoKinds, BATCH, buy, collapse, drive, fall, gain, gatheringEngine, heat, herding, KINDS, kinds, pace, pack, power, price, quote, step as stepUp, type GatheringState } from './engine'
import './panel.css'

const AMOUNTS = [1, 10, 1000] as const

export function GatheringPanel() {
  useLive(4)
  const [amount, setAmount] = useState<number>(1)
  const g = app.game
  const x = g.engine(6)
  if (!x) return null
  const l = x.l as GatheringState
  const sci = g.s.settings.sci
  const n = kinds(g)
  const auto = autoKinds(g)
  const act = (f: () => void) => () => {
    f()
    g.touch()
    redraw()
  }

  const more = gain(g, l)
  const now = pace(g, l)
  const share = l.best > 0 ? now / l.best : 0
  const hotter = heat(g, l.density + more, l.peak) / heat(g, l.density, l.peak)
  const turning = Math.abs(l.spin - l.want) > 0.02
  const old = time(l.age)
  const advice =
    more < 0.5 ? 'Too thin to collapse yet'
    : share >= 0.9995 ? `${old} · Still climbing. Wait a little.`
    : share > 0.97 ? `${old} · Near the peak`
    : `${old} · Past the peak`

  return (
    <>
      <Section title="Collapse" aside={l.density > 0 && `${num(l.density, sci)} density · kinds ${mult(drive(l.density))}`}>
        <div class="card">
          <Curve l={l} />
          <div class="gathering-line">
            <span>{advice}</span>
            <span class="gathering-num">{num(now * 3600, sci)} an hour</span>
          </div>
          <Button kind="main" disabled={more < 0.5} onClick={act(() => collapse(g, l))}>
            <span class="gathering-fall">
              <b>Collapse</b>
              <span>+{num(more, sci)} density · +{hotter < 1.1 ? ((hotter - 1) * 100).toFixed(1) : num((hotter - 1) * 100)}% output</span>
            </span>
          </Button>
          {l.collapses < 3 && <p class="note">Collapse resets dust and matter. You keep the density, so the next cloud grows faster and the core burns hotter.</p>}
        </div>
      </Section>

      <Section title={`${num(gatheringEngine.material!.rate(g, l), sci)} dust a second`} aside={
        <span class="gathering-seg" role="group" aria-label="How many to buy">
          {AMOUNTS.map((a) => (
            <button type="button" aria-pressed={amount === a} onClick={() => setAmount(a)}>{a === 1000 ? 'Max' : `×${a}`}</button>
          ))}
        </span>
      }>
        <div class="gathering-kinds">
          {KINDS.slice(0, n).map((kind, i) => {
            const q = quote(g, l, i, amount)
            const whole = amount === 1000 ? Math.max(1, q.n) : amount
            const cost = amount === 1000 && q.n ? q.cost : (price(g, l, i) * (kind.ratio ** whole - 1)) / (kind.ratio - 1)
            const can = amount === 1000 ? q.n > 0 : q.n === amount
            const herded = l.herd === i
            const step = l.bought[i] % BATCH
            const makes = l.own[i] * power(g, l, i)
            return (
              <div class="gathering-kind" key={kind.name}>
                <button type="button" class="gathering-who" aria-pressed={herded} onClick={act(() => (l.herd = i))} aria-label={`Drive the ${kind.name.toLowerCase()}`}>
                  <i style={{ background: rgbCss(kind.color) }} />
                  <span class="gathering-name">
                    <b>{kind.name}</b>
                    <span>{num(l.own[i], sci)}</span>
                    {herded && <em>{mult(herding(g))}</em>}
                  </span>
                  <span class="gathering-makes">{num(makes, sci)} {i ? KINDS[i - 1].name.toLowerCase() : 'dust'}/s</span>
                  <span class="gathering-pips" title={`${BATCH - step} more and each makes ${mult(stepUp(g))}`}>
                    <i style={{ width: `${(100 * step) / BATCH}%` }} />
                  </span>
                </button>
                <Button repeat disabled={!can} label={`Buy ${whole} ${kind.name.toLowerCase()}`} onClick={act(() => { if (amount === 1000 || quote(g, l, i, amount).n === amount) buy(g, l, i, amount) })}>
                  <span class="gathering-buy">
                    <span>+{whole}</span>
                    <span class="price">{num(cost, sci)}</span>
                  </span>
                </Button>
              </div>
            )
          })}
        </div>
        <p class="note">Buy {BATCH} of a kind to make it {mult(stepUp(g))} as fast. Tap a kind for a {mult(herding(g))} boost. Grains make dust. Pebbles make grains, and so on.</p>
      </Section>

      <Section title="Spin" aside={turning ? 'shifting gradually' : 'steady'}>
        <div class="gathering-spin">
          <Slider label="Spin, from falling fast to packing tight" value={l.want} step={0.05} onInput={(v) => act(() => (l.want = v))()} />
          <i style={{ left: `calc(8px + (100% - 16px) * ${l.spin})` }} />
        </div>
        <div class="gathering-ends">
          <span><b>Fall fast</b>every kind {mult(fall(g, l.spin))}{turning && ` → ${mult(fall(g, l.want))}`}</span>
          <span><b>Pack tight</b>density gained {mult(pack(g, l.spin))}{turning && ` → ${mult(pack(g, l.want))}`}</span>
        </div>
      </Section>

      {(auto > 0 || g.has('a.autoCollapse')) && (
        <Section title="Automatic controls">
          {auto > 0 && (
            <Toggle on={l.autoBuy} set={(v) => act(() => (l.autoBuy = v))()} title="Gather" text={auto >= n ? 'Every kind is bought for you' : auto === 1 ? 'Grains are bought for you' : `The lowest ${auto} kinds are bought for you`} />
          )}
          {g.has('a.autoCollapse') && (
            <>
              <Toggle on={l.autoCollapse} set={(v) => act(() => (l.autoCollapse = v))()} title="Collapse" text={`When density gain falls to ${pct(l.patience)} of its peak`} />
              {l.autoCollapse && (
                <div>
                  <Slider label="Patience before a collapse" value={1 - l.patience} min={0.01} max={0.3} onInput={(v) => act(() => (l.patience = 1 - v))()} />
                  <div class="gathering-ends"><span>Sooner</span><span>Later</span></div>
                </div>
              )}
            </>
          )}
        </Section>
      )}
    </>
  )
}

function Toggle({ on, set, title, text }: { on: boolean; set: (v: boolean) => void; title: string; text: string }) {
  return (
    <button type="button" class="gathering-toggle" role="switch" aria-checked={on} onClick={() => set(!on)}>
      <span><b>{title}</b>{text}</span>
      <i />
    </button>
  )
}

/** Density an hour over this cloud's life: it climbs, turns over and sinks. */
function Curve({ l }: { l: GatheringState }) {
  const w = 300
  const h = 46
  const pts = l.trail
  const end = Math.max(1, l.age / l.every)
  const top = l.best || 1
  const at = (i: number, v: number) => `${((i / end) * (w - 10)).toFixed(1)} ${(h - 4 - (v / top) * (h - 14)).toFixed(1)}`
  const now = pts.length ? pace(app.game, l) : 0
  const line = [...pts.map((v, i) => at(i, v)), at(end, now)].join(' L')
  const [cx, cy] = at(end, now).split(' ')
  return (
    <div class="gathering-curve">
      <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Density per hour since the last collapse">
        <path d={`M0 ${h - 4} L${line} L${cx} ${h - 4} Z`} fill="var(--tint)" opacity="0.14" />
        <path d={`M${line}`} fill="none" stroke="var(--tint)" stroke-width="1.8" stroke-linejoin="round" />
        <circle cx={cx} cy={cy} r="3.6" fill="var(--gold)" />
      </svg>
    </div>
  )
}
