import type { Game } from '../../core/game'
import type { Engine } from '../../core/types'

/**
 * The remnant: waves of ejecta sent out to nebulae. Every nebula has a taste,
 * a mix of six parts, and says after each wave how many parts were right.
 * Finding the mix, then trusting it with long waves, is the whole art.
 */
export type RGB = readonly [number, number, number]
export type Mix = readonly number[]

export const PARTS = 6
export const ELEMENTS: { name: string; color: RGB }[] = [
  { name: 'Hydrogen', color: [1, 0.2, 0.36] },
  { name: 'Oxygen', color: [0.1, 0.78, 0.8] },
  { name: 'Sulphur', color: [1, 0.58, 0.14] },
  { name: 'Helium', color: [0.58, 0.32, 1] },
]
export const LENGTHS = [
  { name: 'Short', hours: 1 / 3 },
  { name: 'Long', hours: 3 },
  { name: 'Very long', hours: 12 },
]

/** `n` is how many times the nebula has bloomed. */
export interface NebulaDef { name: string; trait: (n: number) => string }
const p = (n: number, each: number) => `${Math.round(n * each * 100)}%`
export const NEBULAE: NebulaDef[] = [
  { name: 'Crab', trait: (n) => `Its pulsar drives every wave ${p(n, 0.05)} faster` },
  { name: 'Veil', trait: (n) => `Short waves give ${p(n, 0.2)} more growth` },
  { name: 'Orion', trait: (n) => `${p(n, 0.15)} more ejecta` },
  { name: 'Helix', trait: (n) => `Orion and Lagoon shine ${p(n, 0.2)} brighter` },
  { name: 'Lagoon', trait: (n) => `Waves cost ${Math.round((1 - 0.92 ** n) * 100)}% less` },
  { name: 'Eagle', trait: (n) => `Feeding a nebula costs ${Math.round((1 - 0.94 ** n) * 100)}% less` },
  { name: 'Carina', trait: (n) => `Perfect matches give ${p(n, 0.12)} more growth` },
  { name: 'Rosette', trait: (n) => `Everything shines ${p(n, 0.01)} brighter for each nebula in bloom` },
  { name: 'Ring', trait: (n) => `The faintest nebula receives ${p(n, 0.06)} of every wave` },
  { name: 'Trifid', trait: (n) => `Waves with at least three elements give ${p(n, 0.1)} more growth` },
  { name: 'Horsehead', trait: (n) => `Very long waves give ${p(n, 0.1)} more growth` },
  { name: 'Tarantula', trait: (n) => `Shines ${p(n, 0.05)} brighter for each nebula in bloom` },
]

export interface Nebula {
  /** Grown by waves. */
  lv: number
  xp: number
  /** Fed with ejecta. */
  fed: number
  /** Mixes that still fit everything learned, as indices into MIXES. */
  pool: number[]
  /** What was tried since the taste last changed, newest last. */
  tried: { mix: number[]; hit: number }[]
  /** Parts right in the last wave. */
  hit?: number
}
export interface Wave {
  to: number
  mix: number[]
  len: number
  /** Seconds travelled, and in all. */
  t: number
  dur: number
  /** Landed: growth it brought. The slot is free again. */
  got?: number
  hit?: number
}
export interface NovaState {
  ejecta: number
  neb: Nebula[]
  waves: Wave[]
  /** Let finished waves set out again, once the star for it is lit. */
  auto: boolean
  /** Waves landed, ever. */
  landed: number
  /** Seconds since the upkeep bot last looked in, so that it sends waves long enough to last. */
  since: number
}

/** The numbers that set the pace of the phase. */
const K = {
  need: 2.4, needUp: 1.18, level: 1.06,
  wave: 60, waveUp: 1.42,
  feed: 40000, feedUp: 1.6, fed: 1.42,
  flow: 1e-5, flowPow: 0.97, light: 0.3, far: 1.06, out: 0.44, wind: 0.1,
}

/** Every way to share six parts among four elements; the first 28 hold no helium. */
export const MIXES: Mix[] = []
for (let he = 0; he <= PARTS; he++)
  for (let h = 0; h <= PARTS - he; h++) for (let o = 0; o <= PARTS - he - h; o++) MIXES.push([h, o, PARTS - he - h - o, he])
const ALL = MIXES.map((_, i) => i)
const PLAIN = ALL.slice(0, 28)
/** The first nebulae are older than helium and take none. */
export const elementsOf = (i: number) => (i < 4 ? 3 : 4)

export const right = (a: Mix, b: Mix) => {
  let n = 0
  for (let k = 0; k < 4; k++) n += Math.min(a[k], b[k])
  return n
}

const hash = (a: number, b: number, c: number) => {
  let h = Math.imul(a + 1, 374761393) ^ Math.imul(b + 7, 668265263) ^ Math.imul(c + 3, 1274126177)
  h = Math.imul(h ^ (h >>> 13), 1103515245)
  return (h ^ (h >>> 16)) >>> 0
}

/** Levels at which a nebula blooms again. */
export const BLOOM = [1, 5, 10, 18, 28, 40, 54, 70, 88, 108]
export const blooms = (lv: number) => {
  let n = 0
  while (n < BLOOM.length && lv >= BLOOM[n]) n++
  return n
}
/** From the third bloom on, blooming shifts one part of the taste. */
const shifts = (lv: number) => Math.max(0, blooms(lv) - 2)

/** What a nebula wants. Hidden from the player. */
export function taste(g: Game, l: NovaState, i: number): Mix {
  const life = g.s.cycle
  const n = elementsOf(i)
  const of = n === 3 ? PLAIN : ALL
  const t = [...MIXES[of[hash(i, 0, life) % of.length]]]
  const times = shifts(l.neb[i].lv)
  for (let k = 1; k <= times; k++) {
    let a = hash(i, k, life) % n
    while (!t[a]) a = (a + 1) % n
    const b = (a + 1 + (hash(i, k, life + 50) % (n - 1))) % n
    t[a]--
    t[b]++
  }
  return t
}

/** Mixes one part away from any in the pool. */
function around(i: number, pool: number[]): number[] {
  const all = i < 4 ? PLAIN : ALL
  return all.filter((m) => pool.some((q) => right(MIXES[m], MIXES[q]) === PARTS - 1))
}

export const reach = (g: Game) => Math.min(NEBULAE.length, Math.floor(g.stat('n.nebulae')))
export const slots = (g: Game) => Math.max(1, Math.floor(g.stat('n.waves')))
export const known = (n: Nebula) => (n.pool.length === 1 ? MIXES[n.pool[0]] : null)
export const flying = (l: NovaState) => l.waves.filter((w) => w.got === undefined)
export const repeats = (g: Game, l: NovaState) => l.auto && g.has('n.auto')

const bloomOf = (l: NovaState, i: number) => (l.neb[i] ? blooms(l.neb[i].lv) : 0)
/** Every bloom, anywhere, strengthens all waves. */
export const wind = (l: NovaState) => 1 + K.wind * l.neb.reduce((n, x) => n + blooms(x.lv), 0)
const inBloom = (l: NovaState) => l.neb.reduce((n, x) => n + (x.lv > 0 ? 1 : 0), 0)

const FIT = [0.2, 0.28, 0.4, 0.56, 0.76, 1, 1.45]
/** Growth a wave brings when `hit` of its six parts are right. */
export function growth(g: Game, l: NovaState, to: number, mix: Mix, len: number, hit: number): number {
  const h = LENGTHS[len].hours
  // Long waves lose strength on the way, unless they carry the right things.
  let v = FIT[hit] * h ** (0.8 + 0.28 * (hit / PARTS) ** 2)
  if (len === 0) v *= (1 + 0.2 * bloomOf(l, 1)) * g.stat('n.short')
  if (len === 2) v *= (1 + 0.1 * bloomOf(l, 10)) * g.stat('n.long')
  if (hit === PARTS) v *= (1 + 0.12 * bloomOf(l, 6)) * g.stat('n.match')
  if (mix.filter((x) => x > 0).length >= 3) v *= 1 + 0.1 * bloomOf(l, 9)
  return (v * wind(l)) / 1.09 ** to
}
/** Growth needed for the next level. */
export const need = (lv: number) => (lv ? K.need * K.needUp ** lv : 0.14)
export function levelAfter(n: Nebula, xp: number): { lv: number; xp: number } {
  let lv = n.lv
  xp += n.xp
  while (lv < 300 && xp >= need(lv)) xp -= need(lv++)
  return { lv, xp }
}

export const speed = (g: Game, l: NovaState) => g.stat('n.speed') * (1 + 0.05 * bloomOf(l, 0))
export const waveTime = (g: Game, l: NovaState, len: number) => (LENGTHS[len].hours * 3600) / speed(g, l)
export const waveCost = (l: NovaState, to: number, len: number) =>
  K.wave * LENGTHS[len].hours ** 0.85 * K.waveUp ** (l.neb[to]?.lv ?? 0) * 0.92 ** bloomOf(l, 4)
export const feedCost = (g: Game, l: NovaState, i: number) => K.feed * K.far ** i * K.feedUp ** (l.neb[i]?.fed ?? 0) * 0.94 ** bloomOf(l, 5) * g.stat('n.feed')

/** Light of one nebula, before what the stars add. */
export function light(g: Game, l: NovaState, i: number, lv = l.neb[i].lv, fed = l.neb[i].fed): number {
  if (lv <= 0) return 0
  const n = inBloom(l)
  let v = K.light * K.far ** i * lv * K.level ** lv * K.fed ** fed
  if (i === 2 || i === 4) v *= 1 + 0.2 * bloomOf(l, 3)
  if (i === 11) v *= 1 + 0.05 * bloomOf(l, 11) * n
  return v * (1 + (0.01 * bloomOf(l, 7) + g.stat('n.bloom')) * n)
}
export function total(g: Game, l: NovaState): number {
  let v = 1
  for (let i = 0; i < l.neb.length; i++) v += light(g, l, i)
  return v
}
/** Output multiplier if nebula `i` had this level and this much feeding. */
export const gainFrom = (g: Game, l: NovaState, i: number, lv: number, fed: number) => {
  const t = total(g, l)
  return ((t + light(g, l, i, lv, fed) - light(g, l, i)) / t) ** K.out
}

const rate = (g: Game, l: NovaState) => K.flow * total(g, l) ** K.flowPow * (1 + 0.15 * bloomOf(l, 2)) * g.stat('local')

function grow(l: NovaState, i: number, xp: number) {
  const n = l.neb[i]
  const was = shifts(n.lv)
  Object.assign(n, levelAfter(n, xp))
  const by = shifts(n.lv) - was
  if (!by) return
  for (let k = 0; k < by; k++) n.pool = around(i, n.pool)
  n.tried = []
}

function land(g: Game, l: NovaState, w: Wave) {
  const n = l.neb[w.to]
  const hit = right(w.mix, taste(g, l, w.to))
  w.hit = n.hit = hit
  w.got = growth(g, l, w.to, w.mix, w.len, hit)
  n.pool = n.pool.filter((m) => right(MIXES[m], w.mix) === hit)
  if (!n.tried.some((t) => t.hit === hit && right(t.mix, w.mix) === PARTS)) n.tried = [...n.tried, { mix: w.mix, hit }].slice(-8)
  l.landed++
  grow(l, w.to, w.got)
  const echo = bloomOf(l, 8) * 0.06
  if (echo) {
    let low = 0
    for (let i = 1; i < l.neb.length; i++) if (light(g, l, i) < light(g, l, low)) low = i
    grow(l, low, w.got * echo)
  }
}

/** Sending waves to a nebula one at a time keeps every one of them a question. */
export function canSend(g: Game, l: NovaState, to: number, len: number): boolean {
  const f = flying(l)
  return to < l.neb.length && f.length < slots(g) && !f.some((w) => w.to === to) && l.ejecta >= waveCost(l, to, len)
}
export function send(g: Game, l: NovaState, to: number, mix: Mix, len: number): boolean {
  if (!canSend(g, l, to, len) || right(mix, mix) !== PARTS) return false
  l.ejecta -= waveCost(l, to, len)
  // Forget what landed here before, then the oldest landings.
  l.waves = l.waves.filter((w) => w.got === undefined || w.to !== to)
  while (l.waves.length >= slots(g)) l.waves.splice(l.waves.findIndex((w) => w.got !== undefined), 1)
  l.waves.push({ to, mix: [...mix], len, t: 0, dur: waveTime(g, l, len) })
  return true
}
/** Bring a wave home early: what it has done so far stays, the rest of its price comes back. */
export function recall(g: Game, l: NovaState, w: Wave) {
  if (w.got !== undefined || !l.waves.includes(w)) return
  const k = Math.min(1, w.t / w.dur)
  l.waves = l.waves.filter((x) => x !== w)
  l.ejecta += waveCost(l, w.to, w.len) * (1 - k)
  grow(l, w.to, growth(g, l, w.to, w.mix, w.len, right(w.mix, taste(g, l, w.to))) * k)
}
/** A nebula can only be fed as often as waves have made room for: once a level. */
export const hungry = (n: Nebula) => n.fed < n.lv
export function feed(g: Game, l: NovaState, i: number): boolean {
  const c = feedCost(g, l, i)
  if (!l.neb[i] || !hungry(l.neb[i]) || l.ejecta < c) return false
  l.ejecta -= c
  l.neb[i].fed++
  return true
}

/** Growth to expect from what is known: the same twice once the mix has been tried or worked out. */
export function forecast(g: Game, l: NovaState, to: number, mix: Mix, len: number) {
  let lo = PARTS
  let hi = 0
  for (const m of l.neb[to].pool) {
    const r = right(MIXES[m], mix)
    lo = Math.min(lo, r)
    hi = Math.max(hi, r)
  }
  const lv = (hit: number) => levelAfter(l.neb[to], growth(g, l, to, mix, len, hit))
  const a = lv(lo)
  const b = lv(hi)
  const fed = l.neb[to].fed
  return { lo, hi, from: a, to: b, gainLo: gainFrom(g, l, to, a.lv, fed), gainHi: gainFrom(g, l, to, b.lv, fed) }
}

export const novaEngine: Engine<NovaState> = {
  init: () => ({ ejecta: 400, neb: [], waves: [], auto: true, landed: 0, since: 0 }),
  tick(g, l, dt) {
    for (let i = l.neb.length; i < reach(g); i++) l.neb.push({ lv: 0, xp: 0, fed: 0, pool: [...(i < 4 ? PLAIN : ALL)], tried: [] })
    l.since += dt
    // From landing to landing, since each one changes the flow of ejecta.
    for (let k = 0; k < 5000 && dt > 0; k++) {
      let step = dt
      const r = rate(g, l)
      const again = repeats(g, l)
      for (const w of l.waves) {
        if (w.got === undefined) step = Math.min(step, w.dur - w.t)
        else if (again) step = Math.min(step, Math.max(0, (waveCost(l, w.to, w.len) - l.ejecta) / r) + 1e-6)
      }
      step = Math.max(0, step)
      l.ejecta = Math.min(1e60, l.ejecta + r * step)
      dt -= step
      for (const w of [...l.waves]) {
        if (w.got === undefined) {
          w.t += step
          if (w.t >= w.dur - 1e-6) land(g, l, w)
        }
        if (w.got !== undefined && again) send(g, l, w.to, w.mix, w.len)
      }
    }
  },
  output: (g, l) => total(g, l) ** K.out * g.stat('n.yield'),
  bot(g, l) {
    if (!l.neb.length) return
    const rare = l.since > 18000
    l.since = 0
    // Take back repeats of a mix already known to be wrong.
    for (const w of flying(l)) if (w.t < w.dur * 0.3 && !l.neb[w.to].pool.some((m) => right(MIXES[m], w.mix) === PARTS)) recall(g, l, w)
    for (let k = flying(l).length; k < slots(g); k++) {
      let best = 0
      let pick: [number, Mix, number] | null = null
      for (let i = 0; i < l.neb.length; i++) {
        const n = l.neb[i]
        const mix = MIXES[n.pool[n.pool.length >> 1]]
        // Ask with short waves, answer with long ones.
        const len = n.pool.length === 1 ? 2 : rare ? 2 : n.pool.length < 6 ? 1 : 0
        if (!canSend(g, l, i, len)) continue
        const hit = n.pool.length === 1 ? PARTS : 3.5
        const to = levelAfter(n, growth(g, l, i, mix, len, Math.floor(hit)))
        const v = (gainFrom(g, l, i, to.lv + to.xp / need(to.lv), hungry(n) ? n.fed : n.fed + to.lv - n.lv + to.xp / need(to.lv)) - 1) / LENGTHS[len].hours + (n.pool.length > 1 ? 0.02 : 0)
        if (v > best) {
          best = v
          pick = [i, mix, len]
        }
      }
      if (!pick) break
      send(g, l, ...pick)
    }
    for (let k = 0; k < 20; k++) {
      let best = 0
      let at = -1
      for (let i = 0; i < l.neb.length; i++) {
        const v = hungry(l.neb[i]) ? (gainFrom(g, l, i, l.neb[i].lv, l.neb[i].fed + 1) - 1) / feedCost(g, l, i) : 0
        if (v > best) {
          best = v
          at = i
        }
      }
      if (at < 0 || !feed(g, l, at)) break
    }
  },
  material: { name: 'Ejecta', amount: (l) => l.ejecta, rate },
}
