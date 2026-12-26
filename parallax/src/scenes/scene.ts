import type { Game } from '../core/game'
import type { PhaseId } from '../core/types'
import type { Gfx, RGB } from '../gfx/gfx'
import type { Sound } from '../audio/sound'

export interface Pointer {
  type: 'down' | 'move' | 'up' | 'cancel'
  /** World position under the current camera. */
  x: number
  y: number
  /** Screen position in CSS pixels. */
  sx: number
  sy: number
  /** Held down (always true for a finger that is touching). */
  held: boolean
  touch: boolean
  /** Second finger, right button or Shift. */
  alt: boolean
}

export interface SceneCtx {
  game: Game
  gfx: Gfx
  sound: Sound
  /**
   * Pay for good play in seconds of progress and float the amount at a world
   * position. Steady, skilful play should come to about 20 seconds a second.
   */
  reward(sec: number, x: number, y: number, color?: RGB): void
  /** Float a few words at a world position. */
  say(text: string, x: number, y: number, color?: RGB, size?: number): void
  /** The phase this scene is showing; earlier than the game's own when revisiting. */
  place: PhaseId
  /** Mastery of this scene, from 0; rises quickly at first, about 12 after months. */
  level: number
  /** Seconds since the player last did anything here. */
  idle: number
  /** The sky or a dialog covers the scene. It goes on, but the player cannot steer. */
  away: boolean
  /** The player asked for less motion. */
  calm: boolean
  /** Most recent input was a finger. */
  touch: boolean
}

export interface Scene {
  /** One line telling the player what to do, shown the first few times. */
  hint: string
  enter?(): void
  leave?(): void
  /** Called every frame, dt at most 0.05 s. */
  update(dt: number): void
  draw(g: Gfx): void
  pointer?(p: Pointer): void
  /** `code` is KeyboardEvent.code. Return true if used. */
  key?(code: string, down: boolean): boolean
  /** Play out the end of everything. Returns how many seconds it takes. */
  end?(): number
}

export type SceneFactory = (ctx: SceneCtx) => Scene

export interface PhaseInfo {
  id: PhaseId
  name: string
  /** Colour used for this phase across the interface. */
  tint: RGB
  /** What the build panel is called. */
  panelName?: string
}

export const PHASES: Record<PhaseId, PhaseInfo> = {
  1: { id: 1, name: 'The Dark', tint: [0.75, 0.8, 1] },
  2: { id: 2, name: 'The Court', tint: [0.6, 0.78, 1] },
  3: { id: 3, name: 'The Rally', tint: [0.3, 0.95, 0.8] },
  4: { id: 4, name: 'The Loop', tint: [0.62, 0.5, 1], panelName: 'Loop' },
  5: { id: 5, name: 'The Reactor', tint: [0.2, 0.8, 1], panelName: 'Ring' },
  6: { id: 6, name: 'The Gathering', tint: [1, 0.55, 0.25], panelName: 'Cloud' },
  7: { id: 7, name: 'The Sphere', tint: [1, 0.78, 0.3], panelName: 'Shell' },
  8: { id: 8, name: 'The Red Giant', tint: [1, 0.32, 0.18], panelName: 'Shells' },
  9: { id: 9, name: 'Supernova', tint: [0.85, 0.4, 1], panelName: 'Remnant' },
  10: { id: 10, name: 'The Black Hole', tint: [1, 0.72, 0.5], panelName: 'Horizon' },
}
