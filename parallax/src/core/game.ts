import { CONSTELLATIONS, DARK_STARS, GATES, type ConDef } from '../data/constellations'
import { STATS, type DriverName, type FlagName, type StatName } from '../data/stats'
import sky from '../data/sky.gen.json'
import table from '../data/costs.gen.json'
import { ENGINES } from '../phases/engines'
import { FEAT, FEATS } from '../data/feats'
import { FIRSTS } from '../data/firsts'
import { parse, type Effect } from './effects'
import { fresh, type Save } from './save'
import type { PhaseId } from './types'

export interface SkyStar { x: number; y: number; mag: number; bv: number; name: string }
export interface SkyCon { name: string; x: number; y: number; r: number; stars: SkyStar[]; edges: [number, number][] }
export const SKY = sky as unknown as Record<string, SkyCon>
export const CON: Record<string, ConDef> = Object.fromEntries(CONSTELLATIONS.map((c) => [c.id, c]))
export interface Prices { cost: Record<string, number[]>; gate: Record<string, number>; base: Record<string, number>; swallow: number[]; end: Record<string, number> }
/** One price list per life; the last one serves every life after it. */
export const PRICES = table as Prices[]

const ADJ: Record<string, number[][]> = {}
for (const c of CONSTELLATIONS) {
  ADJ[c.id] = SKY[c.id].stars.map(() => [])
  for (const [a, b] of SKY[c.id].edges) {
    ADJ[c.id][a].push(b)
    ADJ[c.id][b].push(a)
  }
}
export const neighbours = (con: string, i: number) => ADJ[con][i]

/** Which phase each long-run companion helps, and with what. */
export const COMPANIONS: Partial<Record<PhaseId, { stat: StatName; per: number; text: string }>> = {
  2: { stat: 'active', per: 0.04, text: 'Plays beside you and increases your rewards for playing' },
  4: { stat: 'local', per: 0.12, text: 'Keeps the beat and brings in more material' },
  5: { stat: 'energy', per: 0.06, text: 'Burns quietly beside you for extra energy' },
  6: { stat: 'gift', per: 0.15, text: 'Draws larger gifts from passing comets' },
  7: { stat: 'energy', per: 0.05, text: 'Shares its light with you for extra energy' },
  8: { stat: 'pace', per: 0.01, text: 'With each breath, time runs a little faster' },
  9: { stat: 'shadow', per: 0.2, text: 'Casts a long shadow so you gather more of it' },
}

/** Rewards from playing are paid as seconds of progress. This many per second is an hour for a day. */
export const FULL_PLAY = 24
const HOUR = 3600
const TIDE = 12 * HOUR * 1000

export type GameEvent =
  | { type: 'star'; id: string; rank: number }
  | { type: 'constellation'; id: string }
  | { type: 'phase'; to: PhaseId }
  | { type: 'first'; id: string }
  | { type: 'feat'; text: string }
  | { type: 'swallow'; id: string }
  | { type: 'reborn'; echoes: number }
  | { type: 'change' }

export type Goal = { kind: 'star'; con: string; i: number; cost: number } | { kind: 'gate'; cost: number }

/** Seconds away that simply pass. Anything longer is saved. */
export const BRIEF = 300

export interface Away { real: number; energy: number; saved: number }

export class Game {
  s: Save
  /** Wall clock; replaceable so that years can pass in a test. */
  now: () => number = Date.now
  private listeners: ((e: GameEvent) => void)[] = []
  private vals = new Map<string, number>()
  private flags = new Set<string>()
  private age = 0
  private dirty = true
  private paid = 0
  /** Seconds of progress earned per second of play lately. */
  playRate = 0
  private rateCache = -1

  constructor(s: Save = fresh()) {
    this.s = s
    this.refresh()
    if (s.era < 2) this.convert()
  }

  /** Bring energy earned under older, higher prices into line: enough for the next star, at a rate that suits the phase. */
  private convert() {
    const s = this.s
    s.era = 2
    s.energy = Math.min(s.energy, ...this.goals().map((x) => x.cost))
    s.legacy = Math.min(s.legacy, 2 * (this.prices.base[s.phase] ?? 1))
    this.touch()
  }

  on(f: (e: GameEvent) => void) {
    this.listeners.push(f)
    return () => void (this.listeners = this.listeners.filter((x) => x !== f))
  }
  emit(e: GameEvent) {
    for (const f of this.listeners) f(e)
  }

  // ── Stats ────────────────────────────────────────────────────────────────

  stat(name: StatName): number {
    if (this.dirty) this.refresh()
    return this.vals.get(name) ?? STATS[name].base
  }
  has(flag: FlagName): boolean {
    if (this.dirty) this.refresh()
    return this.flags.has(flag)
  }
  touch() {
    this.dirty = true
    this.rateCache = -1
  }

  driver(d: DriverName): number {
    const s = this.s
    switch (d) {
      case 'stars': return CONSTELLATIONS.reduce((n, c) => (c.phase === s.phase && !c.dream ? n + c.fx.filter((_, i) => s.stars[`${c.id}.${i}`]).length : n), 0)
      case 'cons': return this.finished.filter((id) => CON[id].phase === s.phase && !CON[id].dream).length
      case 'firsts': return s.firsts.length
      case 'log': return Math.log10(1 + s.allTime)
      case 'mastery': return Object.keys(s.mastery).reduce((n, k) => n + this.mastery(+k as PhaseId), 0)
      case 'rally': return Math.log2(1 + (s.count.bestRally ?? 0))
      case 'comets': return Math.sqrt(s.comet.seen)
      case 'days': return Math.sqrt(s.tau / 86400)
      case 'cycle': return s.cycle - 1
      case 'filaments': return s.filaments.length
      case 'kept': return s.keep.length
    }
  }

  starCount = 0
  finished: string[] = []

  private refresh() {
    this.dirty = false
    this.rateCache = -1
    const s = this.s
    const add = new Map<string, number>()
    const mul = new Map<string, number>()
    this.flags.clear()
    this.starCount = 0
    this.finished = []
    for (const c of CONSTELLATIONS) {
      if (this.asleep(c.id)) continue
      let whole = !s.swallowed.includes(c.id)
      for (let i = 0; i < c.fx.length; i++) {
        const lit = s.stars[`${c.id}.${i}`]
        if (lit) this.starCount++
        else whole = false
      }
      if (whole) this.finished.push(c.id)
    }
    const apply = (list: Effect[], rank: number, power = 1) => {
      for (const e of list) {
        if ('flag' in e) this.flags.add(e.flag)
        else {
          const n = e.per ? this.driver(e.per) : 1
          // Whole things, such as one more slot, cannot be a little stronger.
          if (e.op === '+') add.set(e.stat, (add.get(e.stat) ?? 0) + e.v * n * rank * (e.v < 1 ? power : 1))
          else mul.set(e.stat, (mul.get(e.stat) ?? 1) * (e.per ? 1 + (e.v - 1) * n * rank : e.v ** rank) ** power)
        }
      }
    }
    // What strengthens other stars has to be known before them.
    const early = (k: StatName) => {
      let m = 1
      for (const c of CONSTELLATIONS) {
        if (!c.dream || this.asleep(c.id)) continue
        const lit = c.fx.filter((_, i) => s.stars[`${c.id}.${i}`])
        if (this.finished.includes(c.id)) lit.push(c.bonus)
        for (const f of lit) for (const e of parse(f).options[0]) if ('stat' in e && e.stat === k) m *= e.v
      }
      return m
    }
    const [rise, reflect] = [early('rise'), early('reflect')]
    for (const c of CONSTELLATIONS) {
      if (this.asleep(c.id)) continue
      const gone = s.swallowed.includes(c.id)
      const up = s.ascendant.includes(c.id) && this.finished.includes(c.id) ? 1 + 0.15 * rise : 1
      for (let i = 0; i < c.fx.length; i++) {
        const id = `${c.id}.${i}`
        if (!s.stars[id]) continue
        const fx = parse(c.fx[i])
        const rank = Math.min(s.stars[id], fx.ranks)
        let list = fx.options[s.choice[id] ?? 0]
        // A swallowed star keeps its weight and loses its use.
        if (gone) list = list.filter((e) => 'stat' in e && e.stat === 'energy')
        apply(list, rank, up * (s.reflected.includes(id) ? 1 + 0.3 * reflect : 1))
      }
      if (gone || this.finished.includes(c.id)) {
        let list = parse(c.bonus).options[0]
        if (gone) list = list.filter((e) => 'stat' in e && e.stat === 'energy')
        apply(list, 1, up)
      }
    }
    const bump = (k: StatName, m: number) => mul.set(k, (mul.get(k) ?? 1) * m)
    bump('energy', 1 + 0.02 * s.firsts.length)
    bump('energy', this.featPower())
    if (s.companion && COMPANIONS[s.companion]) {
      const c = COMPANIONS[s.companion]!
      if (c.stat === 'active' || c.stat === 'gift') add.set(c.stat, (add.get(c.stat) ?? 0) + c.per * this.bond(s.companion) * (mul.get('companion') ?? 1))
      else bump(c.stat, 1 + c.per * this.bond(s.companion) * (mul.get('companion') ?? 1))
    }
    for (const [a, b] of s.filaments) if (this.finished.includes(a) && this.finished.includes(b)) bump('energy', this.filamentPower(a, b, mul.get('filament') ?? 1))
    if (s.dark.includes('ascend')) add.set('ascend', (add.get('ascend') ?? 0) + 1)
    if (s.dark.includes('filaments')) add.set('filaments', (add.get('filaments') ?? 0) + 2)
    if (s.dark.includes('white')) add.set('keep', (add.get('keep') ?? 0) + 2)
    this.vals.clear()
    for (const k in STATS) {
      const base = STATS[k as StatName].base
      this.vals.set(k, (base + (add.get(k) ?? 0)) * (mul.get(k) ?? 1))
    }
  }

  /** Kept from the last life, but its part of the sky has not come round yet. It does nothing until then. */
  asleep(con: string): boolean {
    return CON[con].phase > this.s.phase && con !== 'Lyr'
  }

  /** What everything costs in this life. */
  get prices(): Prices {
    return PRICES[Math.min(this.s.cycle, PRICES.length) - 1]
  }

  // ── Energy and time ──────────────────────────────────────────────────────

  get auto() {
    return this.s.phase >= 4
  }
  /** The first phases play themselves in later lives. */
  get remembers() {
    return this.s.dark.includes('memory')
  }

  engine(p: PhaseId = this.s.phase) {
    const e = ENGINES[p]
    if (!e) return null
    const l = (this.s.local[p] ??= e.init())
    return { e, l }
  }

  /** Energy per game second. */
  rate(): number {
    if (this.rateCache >= 0 && !this.dirty) return this.rateCache
    const s = this.s
    let r: number
    if (!this.auto) r = s.avg
    else {
      const x = this.engine()!
      const base = this.prices.base[s.phase] ?? 1
      r = base * this.stat('energy') * Math.max(0, x.e.output(this, x.l)) * (s.phase === 10 ? s.mass : 1) + s.legacy
      if (s.crossed) r *= 0.35
    }
    this.rateCache = r
    return r
  }

  /** The lasting part of `pace`: what stars and echoes give, without tides and gifts. Playing is paid by it too. */
  get flow() {
    return this.stat('pace') * (1 + 0.35 * this.s.echoTotal)
  }

  /** How many game seconds pass per real second. */
  pace(): number {
    const s = this.s
    const now = this.now()
    let p = this.flow
    if (s.gifts.some((g) => g.id === 'rush' && g.until > now)) p *= 3
    if (s.dark.includes('tides')) p *= 1 + 0.5 * this.stat('tide') * this.stat('high') * Math.max(0, this.tide())
    return p
  }

  /** −1 low water to 1 high water. */
  tide(now = this.now()): number {
    if (this.s.tideHold.until > now) return this.s.tideHold.level
    return Math.sin((now / TIDE) * Math.PI * 2)
  }

  private advance(tau: number) {
    if (tau <= 0) return
    const s = this.s
    s.tau += tau
    s.phaseTau += tau
    if (s.companion) {
      const before = Math.floor(this.bond(s.companion))
      s.bond[s.companion] = (s.bond[s.companion] ?? 0) + tau * this.stat('bond')
      if (Math.floor(this.bond(s.companion)) !== before) this.touch()
    }
    if (s.crossed) s.shadow += this.shadowRate() * tau
    if (!this.auto) return
    const x = this.engine()!
    x.e.tick(this, x.l, tau)
    this.rateCache = -1
    this.gain(this.rate() * tau)
  }

  /** Let real seconds pass. Call every frame. */
  tick(real: number) {
    if (this.dirty) this.refresh()
    this.age += real
    if (this.age > 1) {
      this.age = 0
      this.settle()
      this.touch()
      this.checkFirsts()
    }
    this.advance(real * this.pace())
    this.playRate += (this.paid / Math.max(real, 1e-3) - this.playRate) * (1 - Math.exp(-real / 20))
    this.paid = 0
    const now = this.now()
    this.s.last = now
    if (this.s.phase >= 3 || this.s.cycle > 1) this.comets(now)
  }

  /** Nothing may last longer than it should, whatever the clock has done. */
  private settle() {
    const s = this.s
    const now = this.now()
    s.tideHold.until = Math.min(s.tideHold.until, now + 3 * HOUR * 1000)
    s.tideHold.ready = Math.min(s.tideHold.ready, now + 9 * HOUR * 1000)
    s.gifts = s.gifts.filter((g) => g.until > now)
    for (const g of s.gifts) g.until = Math.min(g.until, now + 0.5 * this.stat('gift') * HOUR * 1000)
  }

  gain(e: number) {
    if (!(e > 0)) return
    const s = this.s
    s.energy = Math.min(1e300, s.energy + e)
    s.total = Math.min(1e300, s.total + e)
    s.allTime = Math.min(1e300, s.allTime + e)
  }

  /**
   * Pay the player for playing: `sec` seconds of progress. Returns the energy,
   * for showing on screen. Sustained good play should come to about 20 a second;
   * much beyond FULL_PLAY pays less and less.
   */
  reward(sec: number, place: PhaseId = this.s.phase): number {
    const s = this.s
    const now = this.now()
    let m = this.stat('active')
    if (s.gifts.some((g) => g.id === 'play' && g.until > now)) m *= 2
    if (s.dark.includes('tides')) m *= 1 + 0.5 * this.stat('tide') * this.stat('low') * Math.max(0, -this.tide())
    if (this.playRate > FULL_PLAY) sec *= FULL_PLAY / this.playRate
    this.paid += sec
    s.mastery[place] = (s.mastery[place] ?? 0) + sec
    s.count.played = (s.count.played ?? 0) + sec / FULL_PLAY
    const before = s.energy
    this.advance(sec * m * this.flow)
    return s.energy - before
  }

  /** Energy earned directly by a hit, before automation. */
  hit(e: number, dtAvg: number): number {
    const v = e * this.stat('energy') * this.flow
    this.gain(v)
    this.s.avg += (v / Math.max(dtAvg, 0.1) - this.s.avg) * 0.08
    return v
  }

  mastery(p: PhaseId = this.s.phase): number {
    return Math.floor(Math.sqrt((this.s.mastery[p] ?? 0) / 4000))
  }

  /** Time away. From the Loop on, all but a moment of it is saved for the player to spend. */
  away(now = this.now()): Away {
    const s = this.s
    const real = Math.max(0, (now - s.last) / 1000)
    const out: Away = { real, energy: 0, saved: 0 }
    s.last = now
    if (real < 1) return out
    const e0 = s.energy
    if (this.auto && real > BRIEF) {
      out.saved = real * (s.dark.includes('hours') ? 1 + 0.34 * this.stat('hours') : 1)
      s.saved += out.saved
    } else if (this.auto) this.leap(real * this.steady)
    else if (s.avg > 0) this.gain(s.avg * (this.remembers ? 1 : 0.25) * Math.min(real, 8 * HOUR))
    s.gifts = s.gifts.filter((g) => g.until > now)
    this.comets(now)
    out.energy = s.energy - e0
    this.touch()
    return out
  }

  /** How fast saved time runs: the middle of the tides and without gifts, so that no moment is a bad one to spend it. */
  private get steady() {
    return this.flow * (this.s.dark.includes('tides') ? 1 + (0.5 * this.stat('tide') * this.stat('high')) / Math.PI : 1)
  }

  /** The next price that is still out of reach. */
  private ahead(): number {
    const e = this.s.energy
    const eats = this.s.phase === 10 && this.edible().length ? [this.swallowCost()] : []
    return Math.min(...this.goals().map((g) => g.cost).concat(eats).filter((c) => c > e))
  }

  /** Saved seconds that would earn the price `to`, or bring the next star within reach, at the present rate. */
  until(to = this.ahead()): number {
    return (to - this.s.energy) / Math.max(1e-9, this.rate() * this.steady)
  }

  /** Spend saved time. Stops early, and returns true, when there is enough for `goal`: by default, for anything new. */
  spend(sec: number, goal = this.ahead()): boolean {
    const s = this.s
    sec = Math.min(sec, s.saved)
    if (!this.auto || !(sec > 0)) return false
    const n = Math.min(200, Math.ceil(sec / 60))
    for (let i = 0; i < n && s.energy < goal; i++) {
      s.saved = Math.max(0, s.saved - sec / n)
      this.advance((sec / n) * this.steady)
    }
    if (s.saved < 1) s.saved = 0
    this.touch()
    return s.energy >= goal
  }

  // ── Stars ────────────────────────────────────────────────────────────────

  rank(id: string) {
    return this.s.stars[id] ?? 0
  }

  /** 'lit', 'open' (can be bought when affordable), 'near' (glimpsed), or null (dark). */
  starState(con: string, i: number): 'lit' | 'open' | 'near' | null {
    const s = this.s
    if (s.stars[`${con}.${i}`]) return 'lit'
    if (!this.conOpen(con)) return null
    const adj = ADJ[con][i]
    if (i === 0 || adj.some((n) => s.stars[`${con}.${n}`])) return 'open'
    if (adj.some((n) => n === 0 || ADJ[con][n].some((k) => s.stars[`${con}.${k}`]))) return 'near'
    return null
  }

  conOpen(id: string): boolean {
    const c = CON[id]
    const s = this.s
    if (c.from.startsWith('dark.')) return s.dark.includes(c.from.slice(5)) && s.phase >= c.phase
    if (c.phase > s.phase && id !== 'Lyr' && !s.stars[`${id}.0`]) return false
    if (c.from.startsWith('gate.')) return c.from === 'gate.1' ? (s.count.hits ?? 0) >= 4 || s.phase > 1 : !!s.stars[c.from]
    // A constellation grows from any lit star far enough along the one before it.
    const lit = CON[c.from].fx.reduce((n, _, i) => n + (s.stars[`${c.from}.${i}`] ? 1 : 0), 0)
    return lit >= Math.min(3, Math.ceil(CON[c.from].fx.length / 3))
  }

  cost(id: string): number {
    const r = this.rank(id)
    const c = this.prices.cost[id]?.[r]
    return c === undefined ? Infinity : c * (1 - this.s.discount)
  }

  maxed(id: string): boolean {
    const [con, i] = id.split('.')
    return this.rank(id) >= parse(CON[con].fx[+i]).ranks
  }

  canBuy(id: string): boolean {
    const [con, i] = id.split('.')
    const st = this.starState(con, +i)
    return (st === 'open' || st === 'lit') && !this.s.swallowed.includes(con) && !this.maxed(id) && this.s.energy >= this.cost(id)
  }

  /** Every star that could be lit right now. */
  affordable(): string[] {
    const out: string[] = []
    for (const c of CONSTELLATIONS) for (let i = 0; i < c.fx.length; i++) if (this.canBuy(`${c.id}.${i}`)) out.push(`${c.id}.${i}`)
    return out
  }

  /** Seconds until something can be afforded, at the present rate. */
  wait(cost: number): number {
    return Math.max(0, cost - this.s.energy) / Math.max(1e-9, this.rate() * (this.auto ? this.pace() : 1))
  }

  /** Everything that energy could buy next, whether or not there is enough yet. */
  goals(): Goal[] {
    const out: Goal[] = []
    for (const c of CONSTELLATIONS) {
      if (this.s.swallowed.includes(c.id) || this.asleep(c.id)) continue
      for (let i = 0; i < c.fx.length; i++) {
        const st = this.starState(c.id, i)
        const cost = this.cost(`${c.id}.${i}`)
        if ((st === 'open' || st === 'lit') && !this.maxed(`${c.id}.${i}`)) out.push({ kind: 'star', con: c.id, i, cost })
      }
    }
    const gate = this.gate()
    if (gate?.ready) out.push({ kind: 'gate', cost: gate.cost })
    return out
  }

  buy(id: string): boolean {
    if (!this.canBuy(id)) return false
    const s = this.s
    s.energy -= this.cost(id)
    s.discount = 0
    s.stars[id] = this.rank(id) + 1
    const con = id.split('.')[0]
    const had = this.finished.includes(con)
    this.touch()
    this.refresh()
    this.emit({ type: 'star', id, rank: s.stars[id] })
    if (!had && this.finished.includes(con)) this.emit({ type: 'constellation', id: con })
    this.emit({ type: 'change' })
    return true
  }

  /** Lit double stars: each lets the player choose between two effects. */
  forks(): string[] {
    const out: string[] = []
    for (const c of CONSTELLATIONS)
      if (!this.asleep(c.id) && !this.s.swallowed.includes(c.id))
        c.fx.forEach((f, i) => parse(f).options.length > 1 && this.rank(`${c.id}.${i}`) && out.push(`${c.id}.${i}`))
    return out
  }
  choose(id: string, side: number) {
    this.s.choice[id] = side
    this.touch()
    this.emit({ type: 'change' })
  }

  /** The gate out of this phase, if there is one. */
  gate() {
    const g = GATES.find((x) => x.to === this.s.phase + 1)
    if (!g) return null
    const done = CONSTELLATIONS.filter((c) => !c.dream && c.phase === this.s.phase && this.finished.includes(c.id)).length
    return { ...g, id: `gate.${g.to - 1}`, cost: this.prices.gate[g.to] ?? Infinity, done, ready: done >= g.need }
  }

  openGate(): boolean {
    const g = this.gate()
    if (!g || !g.ready || this.s.energy < g.cost) return false
    this.s.energy -= g.cost
    this.enter(g.to as PhaseId)
    return true
  }

  enter(p: PhaseId) {
    const s = this.s
    // The new phase starts from a full rate, even if the player is across the court.
    if (p >= 4) s.legacy = this.rate() / (s.crossed ? 0.35 : 1) / this.featPower()
    s.stars[`gate.${p - 1}`] = 1
    s.phase = p
    s.phaseTau = 0
    if (ENGINES[p]) s.local[p] = ENGINES[p]!.init()
    this.touch()
    this.emit({ type: 'phase', to: p })
    this.emit({ type: 'change' })
  }

  /** 0 to 1: how far through this phase the player is. Scenes age by it. */
  progress(): number {
    const s = this.s
    if (s.phase === 1) return Math.min(1, (s.count.hits ?? 0) / 10)
    if (s.phase === 10) return Math.min(1, s.swallowed.length / Math.max(1, this.edible().length + s.swallowed.length))
    let have = 0
    let all = 0
    for (const c of CONSTELLATIONS)
      if (c.phase === s.phase && !c.dream)
        c.fx.forEach((f, i) => {
          all += parse(f).ranks
          have += this.rank(`${c.id}.${i}`)
        })
    return all ? have / all : 0
  }

  // ── The black hole ───────────────────────────────────────────────────────

  /** Constellations that could still be swallowed. What a second life opened does not fall. */
  edible(): string[] {
    return CONSTELLATIONS.filter((c) => !c.dream && !this.s.swallowed.includes(c.id) && this.rank(`${c.id}.0`)).map((c) => c.id)
  }
  swallowCost(): number {
    const t = this.prices.swallow
    const n = this.s.swallowed.length
    return (t[Math.min(n, t.length - 1)] ?? 0) * (1 - this.s.discount)
  }
  /** How much heavier the hole grows. Finished figures, near ones and old ones pull hardest. */
  swallowGain(id: string): number {
    const c = CON[id]
    const s = this.s
    let g = 1.06 + 0.006 * c.fx.filter((_, i) => s.stars[`${id}.${i}`]).length
    if (this.finished.includes(id)) g += 0.06 * this.stat('h.whole')
    const last = s.swallowed.at(-1)
    if (last) {
      const d = Math.hypot(SKY[id].x - SKY[last].x, SKY[id].y - SKY[last].y)
      g += 0.14 * this.stat('h.near') * Math.max(0, 1 - d / 55)
    }
    return 1 + (g - 1) * (1 + (this.stat('h.mass') - 1) * 2)
  }
  swallow(id: string): boolean {
    const s = this.s
    if (s.phase !== 10 || !this.edible().includes(id) || s.energy < this.swallowCost()) return false
    const own = CONSTELLATIONS.filter((c) => c.phase === 10 && !c.dream).map((c) => c.id)
    // The hole's own stars go last.
    if (own.includes(id) && this.edible().some((e) => !own.includes(e))) return false
    s.energy -= this.swallowCost()
    s.discount = 0
    s.mass *= this.swallowGain(id)
    s.swallowed.push(id)
    s.ascendant = s.ascendant.filter((x) => x !== id)
    s.filaments = s.filaments.filter((f) => !f.includes(id))
    this.touch()
    this.emit({ type: 'swallow', id })
    this.emit({ type: 'change' })
    return true
  }

  get canFall() {
    return this.s.phase === 10 && this.edible().length === 0
  }

  echoGain(): number {
    const s = this.s
    const dream = CONSTELLATIONS.filter((c) => c.dream && this.finished.includes(c.id)).length
    return Math.floor((6 + Math.floor(s.firsts.length / 12) + dream * 1.5 + Math.min(6, s.cycle - 1)) * this.stat('echo'))
  }

  /** Fall in, and wake up. */
  fall(): boolean {
    if (!this.canFall) return false
    const s = this.s
    const got = this.echoGain()
    const next = fresh(this.now())
    const kept: Save['stars'] = {}
    for (const id of s.keep.slice(0, Math.floor(this.stat('keep'))))
      for (const k in s.stars) if (k.startsWith(id + '.')) kept[k] = 1
    Object.assign(next, {
      created: s.created, cycle: s.cycle + 1, allTime: s.allTime, log: s.log, firsts: s.firsts, mastery: s.mastery,
      comet: s.comet, count: { ...Object.fromEntries(Object.entries(s.count).filter(([k]) => !k.startsWith('feat.'))), hits: 0, falls: (s.count.falls ?? 0) + 1 },
      echoes: s.echoes + got, echoTotal: s.echoTotal + got, dark: s.dark, saved: s.saved, bond: s.bond, companion: s.companion,
      keep: s.keep, stars: kept, choice: s.choice, tideHold: s.tideHold, shadow: s.shadow, settings: s.settings,
    } satisfies Partial<Save>)
    this.s = next
    this.touch()
    next.keep = next.keep.slice(0, Math.floor(this.stat('keep')))
    this.emit({ type: 'reborn', echoes: got })
    this.emit({ type: 'change' })
    return true
  }

  // ── What later lives add ─────────────────────────────────────────────────

  darkOpen(id: string): boolean {
    const d = DARK_STARS.find((x) => x.id === id)!
    return this.s.cycle > 1 && !this.s.dark.includes(id) && (!d.after || this.s.dark.includes(d.after))
  }
  buyDark(id: string): boolean {
    const d = DARK_STARS.find((x) => x.id === id)!
    if (!this.darkOpen(id) || this.s.echoes < d.cost) return false
    this.s.echoes -= d.cost
    this.s.dark.push(id)
    this.touch()
    this.emit({ type: 'star', id: `dark.${id}`, rank: 1 })
    this.emit({ type: 'change' })
    return true
  }

  /** Shadow per game second while on the far side. */
  shadowRate() {
    return (this.s.phase / HOUR) * this.stat('shadow')
  }
  /** Whether reflecting a star would strengthen anything: some only switch something on. */
  reflectable(id: string): boolean {
    const [con, i] = id.split('.')
    return parse(CON[con].fx[+i]).options.some((o) => o.some((e) => 'stat' in e && (e.op === '*' || e.v < 1)))
  }
  reflectCost() {
    return 10 * 3 ** this.s.reflected.length
  }
  reflect(id: string): boolean {
    const s = this.s
    if (!s.dark.includes('far') || !s.stars[id] || id.startsWith('gate') || !this.reflectable(id) || s.reflected.includes(id) || s.shadow < this.reflectCost()) return false
    s.shadow -= this.reflectCost()
    s.reflected.push(id)
    this.touch()
    this.emit({ type: 'change' })
    return true
  }

  toggleAscendant(id: string): boolean {
    const s = this.s
    if (s.ascendant.includes(id)) s.ascendant = s.ascendant.filter((x) => x !== id)
    else if (this.finished.includes(id) && s.ascendant.length < Math.floor(this.stat('ascend'))) s.ascendant.push(id)
    else return false
    this.touch()
    this.emit({ type: 'change' })
    return true
  }

  toggleKeep(id: string): boolean {
    const s = this.s
    if (s.keep.includes(id)) s.keep = s.keep.filter((x) => x !== id)
    else if (s.dark.includes('white') && s.keep.length < Math.floor(this.stat('keep'))) s.keep.push(id)
    else return false
    this.emit({ type: 'change' })
    return true
  }

  filamentPower(a: string, b: string, pow = this.stat('filament')) {
    const d = Math.hypot(SKY[a].x - SKY[b].x, SKY[a].y - SKY[b].y)
    return 1 + (d / 60) * 0.15 * pow
  }
  /** Why two constellations cannot be tied, or null if they can. */
  filamentBlock(a: string, b: string): string | null {
    const s = this.s
    if (a === b) return 'Choose another constellation'
    if (!this.finished.includes(a) || !this.finished.includes(b)) return 'Finish both constellations first'
    if (s.filaments.some((f) => f.includes(a) && f.includes(b))) return 'These two are already tied'
    if (s.filaments.length >= Math.floor(this.stat('filaments'))) return 'No filaments left'
    for (const id of [a, b]) if (s.filaments.filter((f) => f.includes(id)).length >= 2) return `${SKY[id].name} already holds two filaments`
    for (const [p, q] of s.filaments) {
      if ([p, q].some((x) => x === a || x === b)) continue
      if (cross(SKY[a], SKY[b], SKY[p], SKY[q])) return 'That would cross another filament'
    }
    return null
  }
  tie(a: string, b: string): boolean {
    if (this.filamentBlock(a, b)) return false
    this.s.filaments.push([a, b])
    this.touch()
    this.emit({ type: 'change' })
    return true
  }
  untie(i: number) {
    this.s.filaments.splice(i, 1)
    this.touch()
    this.emit({ type: 'change' })
  }

  bond(p: PhaseId) {
    return Math.log2(1 + (this.s.bond[p] ?? 0) / (6 * HOUR))
  }
  setCompanion(p: PhaseId | 0) {
    this.s.companion = p
    this.touch()
    this.emit({ type: 'change' })
  }

  holdTide(level: number): boolean {
    const h = this.s.tideHold
    const now = this.now()
    if (!this.s.dark.includes('tides') || h.ready > now) return false
    this.s.tideHold = { level, until: now + 3 * HOUR * 1000, ready: now + 9 * HOUR * 1000 }
    this.touch()
    this.emit({ type: 'change' })
    return true
  }

  /** Advance a long stretch in steps small enough for the engines. */
  leap(tau: number) {
    const n = Math.max(1, Math.min(200, Math.ceil(tau / 60)))
    for (let i = 0; i < n; i++) this.advance(tau / n)
    this.touch()
  }

  // ── Comets and Firsts ────────────────────────────────────────────────────

  private comets(now: number) {
    const c = this.s.comet
    const gap = (8 * HOUR * 1000) / this.stat('comet')
    if (!c.next) c.next = now + 10 * 60 * 1000
    if (c.next - now > gap) c.next = now + gap
    const cap = Math.floor(this.stat('comets'))
    while (c.next <= now && c.n < cap) {
      c.n++
      c.next += gap
    }
    if (c.n >= cap && c.next <= now) c.next = now + gap
  }

  gifts() {
    const p = this.stat('gift')
    const h = p
    const list = [
      { id: 'leap', name: 'A shortcut', text: `Advance by ${fmtH(h)} now` },
      { id: 'rush', name: 'A tailwind', text: `Time runs three times as fast for ${fmtH(0.5 * p)}` },
      { id: 'play', name: 'A spark', text: `Playing earns double for ${fmtH(0.5 * p)}` },
      { id: 'star', name: 'A closer star', text: `The next star costs ${Math.round(Math.min(0.75, 0.35 * p) * 100)}% less` },
    ]
    return this.auto ? list : list.filter((g) => g.id !== 'leap' && g.id !== 'rush').concat({ id: 'burst', name: 'A flare', text: 'Gain ten minutes’ worth of energy now' })
  }

  /** Three gifts to choose from for the comet that is waiting. */
  cometOffer() {
    const all = this.gifts()
    const skip = this.s.comet.seen % all.length
    return all.length > 3 ? all.filter((_, i) => i !== skip) : all
  }

  takeComet(gift: string): boolean {
    const s = this.s
    if (s.comet.n < 1) return false
    s.comet.n--
    s.comet.seen++
    const p = this.stat('gift')
    const now = this.now()
    if (gift === 'leap') this.leap(p * HOUR * this.pace())
    if (gift === 'burst') this.gain(s.avg * 600)
    if (gift === 'star') s.discount = Math.min(0.75, 0.35 * p)
    if (gift === 'rush' || gift === 'play') s.gifts = [...s.gifts.filter((g) => g.id !== gift), { id: gift, until: now + 0.5 * p * HOUR * 1000 }]
    this.touch()
    this.emit({ type: 'change' })
    return true
  }

  /** This phase's goals for playing by hand, and how far along each one is. */
  feats() {
    return FEATS.filter((f) => f.phase === this.s.phase).map((f) => ({ ...f, have: this.s.count[f.id] ?? 0 }))
  }
  featPower() {
    return 1 + FEAT * this.feats().filter((f) => f.have >= f.goal).length
  }
  private reached(key: string, was: number) {
    if (!key.startsWith('feat.')) return
    for (const f of this.feats())
      if (f.id === key && was < f.goal && f.have >= f.goal) {
        this.touch()
        this.emit({ type: 'feat', text: f.text })
      }
  }

  checkFirsts() {
    for (const f of FIRSTS)
      if (!this.s.firsts.includes(f.id) && f.done(this)) {
        this.s.firsts.push(f.id)
        this.touch()
        this.emit({ type: 'first', id: f.id })
      }
  }

  bump(key: string, n = 1) {
    const was = this.s.count[key] ?? 0
    this.s.count[key] = was + n
    this.reached(key, was)
  }
  best(key: string, n: number) {
    const was = this.s.count[key] ?? 0
    if (n <= was) return
    this.s.count[key] = n
    this.reached(key, was)
  }
}

const fmtH = (h: number) => (h < 1 ? `${Math.round(h * 60)}m` : `${Math.round(h * 10) / 10}h`)

type P = { x: number; y: number }
function cross(a: P, b: P, c: P, d: P) {
  const o = (p: P, q: P, r: P) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x))
  return o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b)
}
