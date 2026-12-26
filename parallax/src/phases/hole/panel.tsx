import { useMemo, useState } from 'preact/hooks'
import { mult, num, pct, time } from '../../core/format'
import { CON, Game, SKY } from '../../core/game'
import { app, redraw, useLive } from '../../ui/app'
import { fall } from '../../ui/director'
import { Bar, Button, Section, Slider, Stat } from '../../ui/kit'
import {
  BURN, LOOSE, PARTS, PART_IDS, buy, canHold, env, flare, flareHours, flareLift, fromDepth, holds, kept, look, partCost, preview, spinRate, toDepth, worth, type HoleState,
} from './engine'
import './panel.css'

export function HolePanel() {
  useLive(4)
  const g = app.game
  const l = g.engine(10)!.l as HoleState
  return (
    <>
      {g.canFall ? <Fall /> : <Give />}
      <Disc l={l} />
      <Depth l={l} />
      <Parts l={l} />
    </>
  )
}

const done = () => {
  app.game.touch()
  redraw()
}

/** What giving up a constellation changes, found by trying it on a copy. */
function trial(g: Game, id: string) {
  const s = structuredClone(g.s)
  const before = new Game(structuredClone(g.s))
  s.mass *= g.swallowGain(id)
  s.swallowed.push(id)
  s.ascendant = s.ascendant.filter((x) => x !== id)
  s.filaments = s.filaments.filter((f) => !f.includes(id))
  const after = new Game(s)
  before.now = after.now = g.now
  const by = (f: (x: Game) => number) => f(after) / f(before)
  return { energy: by((x) => x.rate()), pace: by((x) => x.stat('pace')), play: by((x) => x.stat('active')) }
}

function Give() {
  const g = app.game
  const s = g.s
  const [picked, pick] = useState('')
  const [all, setAll] = useState(false)
  const left = g.edible()
  // The hole's own stars go last.
  const others = left.filter((id) => CON[id].phase !== 10)
  const list = (others.length ? others : left).map((id) => ({ id, gain: g.swallowGain(id) })).sort((a, b) => b.gain - a.gain)
  const id = list.some((x) => x.id === picked) ? picked : list[0]?.id
  const change = useMemo(() => (id ? trial(g, id) : null), [id, s.swallowed.length, g.starCount])
  if (!id || !change) return null
  const cost = g.swallowCost()
  const short = cost - s.energy
  const shown = all ? list : list.slice(0, 3)
  if (!shown.some((x) => x.id === id)) shown.push(list.find((x) => x.id === id)!)
  const lost = [
    change.pace < 0.995 && `time flows ${mult(change.pace)}`,
    change.play < 0.995 && `playing pays ${mult(change.play)}`,
  ].filter(Boolean)
  return (
    <Section title="Give it to the dark" aside={left.length === 1 ? 'the last one' : `${left.length} left in the sky`}>
      <div class="hole-give">
        <div class="hole-list" role="radiogroup" aria-label="Constellation to give up">
          {shown.map((x) => (
            <button type="button" key={x.id} class="hole-row" role="radio" aria-checked={x.id === id} onClick={() => pick(x.id)}>
              {SKY[x.id].name}
              <span>mass {mult(x.gain)}</span>
            </button>
          ))}
          {list.length > 3 && (
            <button type="button" class="hole-row" onClick={() => setAll(!all)}>
              <span>{all ? 'Show fewer' : `Show all ${list.length}`}</span>
            </button>
          )}
        </div>
        <p class="hole-quote">{CON[id].title}</p>
        <p class="note">
          Its light goes out and its weight stays. Energy <b class={change.energy >= 1 ? 'good' : 'bad'}>{mult(change.energy)}</b>
          {lost.length > 0 && <>, {lost.join(', ')}</>}.
        </p>
        <Bar value={s.energy / cost} label="Energy towards the price" />
        <div class="hole-wide">
          <Button kind="main" disabled={short > 0} onClick={() => { if (g.swallow(id)) pick(''); redraw() }}>
            Let {SKY[id].name} fall · <span class="price">{num(cost, s.settings.sci)}</span>
          </Button>
        </div>
        {short > 0 && <p class="note">Enough energy in about {time(short / Math.max(1e-300, g.rate() * g.pace()))}.</p>}
      </div>
    </Section>
  )
}

function Fall() {
  const g = app.game
  const n = g.echoGain()
  const left = g.s.dark.includes('white') ? Math.floor(g.stat('keep')) - g.s.keep.length : 0
  return (
    <div class="hole-fall">
      <p>The sky is empty. There is one thing left to give.</p>
      {left > 0 && <p class="note">You can still choose {left} {left === 1 ? 'constellation' : 'constellations'} in the sky to stay lit.</p>}
      <Button onClick={fall}>Fall</Button>
      <p class="note">You wake at the beginning with <span class="price">{n} {n === 1 ? 'echo' : 'echoes'}</span>. This is not the end.</p>
    </div>
  )
}

function Depth({ l }: { l: HoleState }) {
  const g = app.game
  const e = env(g)
  const u = toDepth(e, l.r)
  const x = look(e, l.level, l.r, l.flare.left > 0 ? l.flare.k : 0)
  const held = holds(g, l)
  const N = 48
  const curve = (aim: 'light' | 'spin') => {
    const v = Array.from({ length: N + 1 }, (_, i) => worth(e, l.level, fromDepth(e, i / N), aim))
    const top = Math.max(...v)
    return v.map((y, i) => `${i ? 'L' : 'M'}${(i / N) * 100} ${38 - 34 * (y / top)}`).join('')
  }
  const now = kept(x.strain) / kept(l.strain)
  return (
    <Section title="Your orbit" aside={`time ${mult(x.stretch)}`}>
      <p class="note">Deeper, time outside runs faster and the tide pulls harder.</p>
      <div>
        <svg class="hole-chart" viewBox="0 0 100 40" preserveAspectRatio="none" role="img" aria-label="Output and spin at every depth, once the orbit has settled">
          <path class="hole-spin" d={curve('spin')} />
          <path class="hole-light" d={curve('light')} />
          <line class="hole-here" x1={u * 100} x2={u * 100} y1="0" y2="40" />
        </svg>
        <div class="hole-depth">
          <Slider label="Depth of your orbit" value={u} step={0.005} onInput={(v) => { l.r = fromDepth(e, v); l.hold = false; done() }} />
        </div>
        <div class="hole-key"><span>far out</span><span><i />output</span><span><i class="spin" />spin</span><span>deepest</span></div>
      </div>
      <Stat label="Worn by the tide" value={Math.abs(x.strain - l.strain) < 0.01 ? pct(l.strain) : `${pct(l.strain)}, settling at ${pct(x.strain)}`} hint="Wear takes output and spin away. It heals when you climb." />
      <Stat label="Output from here" value={Math.abs(now - 1) < 0.005 ? 'settled' : `will go ${mult(now)}`} />
      {canHold(g) && (
        <>
          <button type="button" class="hole-toggle" aria-pressed={l.hold} onClick={() => { l.hold = !l.hold; done() }}>
            Hold the best safe depth <b>{l.hold ? 'on' : 'off'}</b>
          </button>
          {held && (
            <div class="hole-pair" role="group" aria-label="Best depth for">
              <button type="button" class="btn" aria-pressed={l.aim === 'light'} onClick={() => { l.aim = 'light'; done() }}>Best for output</button>
              <button type="button" class="btn" aria-pressed={l.aim === 'spin'} onClick={() => { l.aim = 'spin'; done() }}>Best for spin</button>
            </div>
          )}
        </>
      )}
    </Section>
  )
}

function Parts({ l }: { l: HoleState }) {
  const g = app.game
  const sci = g.s.settings.sci
  return (
    <Section title="Built around it" aside={`${num(l.spin, sci)} spin, +${num(spinRate(g, l) * g.pace(), sci)}/s`}>
      <div>
        {PART_IDS.map((p) => {
          const c = partCost(l, p)
          const k = preview(g, l, p)
          return (
            <div class="hole-part" key={p}>
              <h4>{PARTS[p].name}<em>{l.level[p]}</em></h4>
              <Button repeat disabled={l.spin < c} label={`Raise ${PARTS[p].name}, ${num(c, sci)} spin`} onClick={() => { if (buy(l, p)) { app.sound.note(1 + PART_IDS.indexOf(p) * 2, { vol: 0.22 }); done() } }}>
                <span class="price">{num(c, sci)}</span>
              </Button>
              <p>
                {PARTS[p].text}
                <br />
                <span class="hole-effect"><Change k={k.out} of="output" /><Change k={k.spin} of="spin" /></span>
              </p>
            </div>
          )
        })}
      </div>
    </Section>
  )
}
const Change = ({ k, of }: { k: number; of: string }) => (Math.abs(k - 1) < 0.0015 ? null : <i class={k > 1 ? 'good' : 'bad'}>{fine(k)} {of}</i>)
/** Small steps need a third digit to show at all. */
const fine = (k: number) => (Math.abs(k - 1) < 0.02 ? `×${k.toFixed(3)}` : mult(k))

function Disc({ l }: { l: HoleState }) {
  const g = app.game
  const pace = g.pace()
  const sci = g.s.settings.sci
  const got = spinRate(g, l) * flareHours(l) * 3600
  const full = l.fill >= 0.999
  return (
    <Section title="The disc" aside={full ? 'full' : `full in ${time(((1 - l.fill) * 6 * 3600) / pace)}`}>
      <Bar value={l.fill} label="How full the disc is" />
      <p class="note">
        {l.flare.left > 0
          ? `Burning: output ${mult(flareLift(l.flare.k))} for ${time(l.flare.left / pace)}, and the tide lets go a little. A good time to go deep.`
          : 'It fills by itself. A full disc gives far more than a half-full one.'}
      </p>
      <div class="hole-wide">
        <Button kind={full ? 'main' : ''} disabled={l.fill < 0.05} onClick={() => { flare(g, l); app.sound.chime(3, 4, 0.4); done() }}>
          Release · {num(got, sci)} spin, {mult(flareLift(l.fill ** 1.6))} for {time(BURN / pace)}
        </Button>
      </div>
      <button type="button" class="hole-toggle" aria-pressed={l.loose} onClick={() => { l.loose = !l.loose; done() }}>
        <span>Let it go by itself when full, for {pct(LOOSE)} of its worth</span> <b>{l.loose ? 'on' : 'off'}</b>
      </button>
    </Section>
  )
}
