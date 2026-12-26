import { DRIVERS, FLAGS, STATS, type DriverName, type FlagName, type StatName } from '../data/stats'
import { pct } from './format'

export type Effect =
  | { flag: FlagName }
  | { stat: StatName; op: '*' | '+'; v: number; per?: DriverName }

export interface StarFx {
  ranks: number
  /** One entry normally; two for a double star. */
  options: Effect[][]
}

function one(src: string): Effect {
  const s = src.trim()
  if (s[0] === '!') {
    const flag = s.slice(1) as FlagName
    if (!(flag in FLAGS)) throw new Error(`Unknown flag ${s}`)
    return { flag }
  }
  const m = s.match(/^([\w.]+)([*+])([\d.]+)(?:@(\w+))?$/)
  if (!m || !(m[1] in STATS) || (m[4] && !(m[4] in DRIVERS))) throw new Error(`Bad effect "${s}"`)
  return { stat: m[1] as StatName, op: m[2] as '*' | '+', v: +m[3], per: m[4] as DriverName | undefined }
}

const cache = new Map<string, StarFx>()
export function parse(src: string): StarFx {
  let r = cache.get(src)
  if (!r) {
    const m = src.match(/^(.*?)(?: x(\d))?$/)!
    r = { ranks: +(m[2] ?? 1), options: m[1].split('|').map((o) => o.split(';').map(one)) }
    cache.set(src, r)
  }
  return r
}

export function describe(e: Effect, rank = 1): string {
  if ('flag' in e) return FLAGS[e.flag]
  const d = STATS[e.stat] as { label: string; u?: string; less?: boolean }
  if (e.op === '+') return `${d.label} +${d.u === '%' ? pct(e.v * rank) : trimmed(e.v * rank)}${e.per ? ' ' + DRIVERS[e.per] : ''}`
  if (e.per) return `${d.label} +${trimmed((e.v - 1) * 100 * rank)}% ${DRIVERS[e.per]}`
  const m = e.v ** rank
  return m < 1 ? `${d.label} −${Math.round((1 - m) * 100)}%` : m < 2 ? `${d.label} +${Math.round((m - 1) * 100)}%` : `${d.label} ×${trimmed(m)}`
}

const trimmed = (n: number) => String(Math.round(n * 100) / 100)
