import type { PhaseId } from './types'

export interface Save {
  v: 1
  /** Which price list the energy was earned under. */
  era: number
  created: number
  /** Wall-clock time of the last tick, for time away. */
  last: number
  energy: number
  /** Energy gathered this life, and in all lives. */
  total: number
  allTime: number
  /** Game seconds lived this life and in this phase. */
  tau: number
  phaseTau: number
  phase: PhaseId
  cycle: number
  /** Star id → rank. Gates are stored as `gate.N`. */
  stars: Record<string, number>
  /** Double stars: which side is chosen. */
  choice: Record<string, number>
  /** Private state of each phase's engine. */
  local: Partial<Record<PhaseId, any>>
  /** Rate carried over from the phases before. */
  legacy: number
  /** Recent hand-made energy per second, before automation. */
  avg: number
  log: string[]
  firsts: string[]
  mastery: Partial<Record<PhaseId, number>>
  comet: { n: number; next: number; seen: number }
  /** Seconds away that are still to be spent. */
  saved: number
  gifts: { id: string; until: number }[]
  /** Fraction off the next star, from a comet. */
  discount: number
  count: Record<string, number>
  // Black hole
  swallowed: string[]
  mass: number
  // Second life
  echoes: number
  echoTotal: number
  dark: string[]
  shadow: number
  crossed: boolean
  reflected: string[]
  tideHold: { level: number; until: number; ready: number }
  ascendant: string[]
  companion: PhaseId | 0
  bond: Partial<Record<PhaseId, number>>
  filaments: [string, string][]
  keep: string[]
  settings: { sound: number; music: number; sci: boolean; calm: boolean; quality: number; keys: boolean }
}

export const fresh = (now = Date.now()): Save => ({
  v: 1, era: 2, created: now, last: now, energy: 0, total: 0, allTime: 0, tau: 0, phaseTau: 0, phase: 1, cycle: 1,
  stars: {}, choice: {}, local: {}, legacy: 0, avg: 0, log: [], firsts: [], mastery: {},
  comet: { n: 0, next: 0, seen: 0 }, saved: 0, gifts: [], discount: 0, count: {},
  swallowed: [], mass: 1,
  echoes: 0, echoTotal: 0, dark: [], shadow: 0, crossed: false, reflected: [], tideHold: { level: 0, until: 0, ready: 0 },
  ascendant: [], companion: 0, bond: {}, filaments: [], keep: [],
  settings: { sound: 0.7, music: 0.5, sci: false, calm: false, quality: 1, keys: false },
})

/** Set when the last save could not be read and was put aside. */
export let unread = false

const KEY = 'parallax.save'
let slot = KEY
/** Keep previews away from the real save. */
export const useSlot = (name: string) => void (slot = `${KEY}.${name}`)

export function store(s: Save) {
  try {
    localStorage.setItem(slot, JSON.stringify(s))
    return true
  } catch {
    return false
  }
}

export function load(): Save | null {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(slot)
    return raw ? revive(raw) : null
  } catch {
    // Never let a new game overwrite a save that could not be read.
    try {
      unread = !!raw
      if (raw) localStorage.setItem(`${slot}.unread`, raw)
    } catch {}
    return null
  }
}

export function clear() {
  try {
    localStorage.removeItem(slot)
  } catch {}
}

export function revive(json: string): Save {
  const s = JSON.parse(json)
  if (s?.v !== 1 || typeof s.energy !== 'number' || !s.stars) throw new Error('Not a Parallax save')
  const base = fresh()
  const { hours, ...rest } = s
  // Saves from before all time away was kept counted some of it in hours.
  return { ...base, ...(hours ? { saved: hours * 3600 } : {}), ...rest, era: s.era ?? 1, settings: { ...base.settings, ...s.settings } }
}

const HEAD = 'PARALLAX1.'
export const encode = (s: Save) => HEAD + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(s))))
export function decode(code: string): Save {
  const t = code.trim()
  if (!t.startsWith(HEAD)) throw new Error('Not a Parallax save')
  return revive(new TextDecoder().decode(Uint8Array.from(atob(t.slice(HEAD.length)), (c) => c.charCodeAt(0))))
}
