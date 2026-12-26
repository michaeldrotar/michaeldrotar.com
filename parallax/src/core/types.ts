import type { Game } from './game'

export type PhaseId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10

/**
 * The part of a phase that keeps running without the player. Free of DOM and
 * rendering, deterministic, and correct for any size of `dt`.
 */
export interface Engine<L = any> {
  init(): L
  /** Advance by `dt` game seconds, from a frame to several hours. */
  tick(g: Game, l: L, dt: number): void
  /** Multiplier on the phase's base energy. 1 when untouched, growing without steps. */
  output(g: Game, l: L): number
  /** One round of sensible upkeep: spend, build, collapse, retune. */
  bot(g: Game, l: L): void
  /** The phase's own material, shown in the HUD. */
  material?: { name: string; amount(l: L): number; rate(g: Game, l: L): number }
}
