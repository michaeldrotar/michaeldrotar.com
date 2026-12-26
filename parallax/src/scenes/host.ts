import type { Sound } from '../audio/sound'
import type { Game } from '../core/game'
import { num } from '../core/format'
import type { PhaseId } from '../core/types'
import type { Gfx, Rect, RGB } from '../gfx/gfx'
import { FACTORIES } from '../phases'
import { PHASES, type Pointer, type Scene, type SceneCtx } from './scene'

interface Floater { s: string; x: number; y: number; t: number; life: number; c: RGB; size: number; e?: number }

/** Runs the scene on screen: time, input, fades and floating numbers. */
export class Host {
  scene: Scene | null = null
  place: PhaseId = 1
  /** Something drawn instead of the scene, such as the sky. */
  overlay: { update(dt: number): void; draw(g: Gfx): void; pointer?(p: Pointer): void; wheel?(d: number, x: number, y: number): void; pinch?(k: number, x: number, y: number): void } | null = null
  private floats: Floater[] = []
  private fade = 0
  private next: PhaseId | null = null
  private t = 0
  private fingers = new Map<number, { x: number; y: number }>()
  private ctx: SceneCtx
  free: Rect = { left: 0, top: 0, right: 1, bottom: 1 }
  /** A dialog is open over the scene. */
  covered = false
  private wasAway = false
  /** Pointers that the scene has been told are down. */
  private pressed = new Set<number>()
  /** Seconds since the player last touched the scene. */
  idle = 0

  constructor(public game: Game, public gfx: Gfx, public sound: Sound) {
    const host = this
    this.ctx = {
      get game() { return host.game },
      gfx, sound,
      get place() { return host.place },
      get idle() { return host.idle },
      get away() { return host.away },
      get level() { return host.game.mastery(host.place) },
      get calm() { return host.game.s.settings.calm },
      touch: matchMedia('(pointer: coarse)').matches,
      reward: (sec, x, y, color) => {
        const e = host.game.reward(sec, host.place)
        // Nothing floats up over the sky.
        if (e <= 0 || host.overlay) return
        const p = gfx.toScreen(x, y)
        // Gains that come close together count up as one.
        const near = this.floats.find((f) => f.e && f.t < 0.55 && Math.hypot(f.x - p.x, f.y - p.y) < 130)
        if (near) {
          near.e! += e
          near.s = '+' + num(near.e!, host.game.s.settings.sci)
          near.t = Math.min(near.t, 0.25)
        } else {
          this.say('+' + num(e, host.game.s.settings.sci), x, y, color)
          this.floats.at(-1)!.e = e
        }
      },
      say: (text, x, y, color, size) => this.say(text, x, y, color, size),
    }
  }

  /** The scene goes on without the player. */
  get away() {
    return !!this.overlay || this.covered
  }

  say(s: string, x: number, y: number, c: RGB = [1, 0.9, 0.7], size = 14) {
    if (this.overlay) return
    const p = this.gfx.toScreen(x, y)
    if (this.floats.length > 24) this.floats.shift()
    this.floats.push({ s, x: p.x, y: p.y, t: 0, life: 1.3, c, size })
  }

  /** Show a phase's scene, through darkness. */
  go(p: PhaseId, now = false) {
    if (now || !this.scene) {
      this.scene?.leave?.()
      this.place = p
      this.scene = FACTORIES[p](this.ctx)
      this.scene.enter?.()
      this.sound.play(p)
      this.floats = []
      this.next = null
      this.fade = now ? 1 : 0
    } else this.next = p
  }

  /** Nothing but darkness, until `go`. */
  leave() {
    this.scene?.leave?.()
    this.scene = null
    this.next = null
    this.fade = 0
  }

  /** Move to a phase whose scene carries straight on from this one. */
  glide(p: PhaseId) {
    this.place = p
    this.sound.play(p)
  }

  frame(dt: number) {
    dt = Math.min(dt, 0.05)
    this.t += dt
    this.idle = this.wasAway && !this.away ? 0 : this.idle + dt
    this.wasAway = this.away
    const g = this.gfx
    g.resize()
    g.free = this.free
    if (this.next) {
      this.fade -= dt / 1.1
      if (this.fade <= 0) {
        const p = this.next
        this.next = null
        this.leave()
        this.go(p)
      }
    } else this.fade = Math.min(1, this.fade + dt / 1.6)
    g.begin(this.t)
    g.fade = this.fade
    g.fadeTo = [0, 0, 0]
    g.vignette = 1
    g.bloom = 0.55
    if (this.scene) {
      this.sound.near = this.overlay ? 0.45 : 1
      this.scene.update(dt)
      this.sound.near = 1
    }
    if (this.overlay) {
      this.overlay.update(dt)
      this.overlay.draw(g)
    } else if (this.scene) {
      this.scene.draw(g)
      const { cam, mid } = g
      g.look(0, 0, 1, 0, 0)
      for (const f of this.floats) {
        f.t += dt
        const k = f.t / f.life
        g.text(f.s, f.x, f.y - 8 - 34 * (1 - (1 - k) ** 2), f.size, f.c, Math.min(1, (1 - k) * 2), 'center', 500)
      }
      this.floats = this.floats.filter((f) => f.t < f.life)
      // Pointers and rewards arrive between frames, in the scene's own coordinates.
      g.look(cam.x, cam.y, cam.s, mid.x, mid.y)
    }
    g.end()
  }

  listen(el: HTMLElement) {
    const send = (e: PointerEvent, type: Pointer['type']) => {
      if (!this.overlay) this.idle = 0
      this.ctx.touch = e.pointerType !== 'mouse'
      const target = this.overlay ?? this.scene
      // The sky opened with a pointer still down: the scene must not hold on to it.
      if (this.overlay && this.pressed.delete(e.pointerId)) {
        const w = this.gfx.toWorld(e.clientX, e.clientY)
        this.scene?.pointer?.({ type: 'cancel', x: w.x, y: w.y, sx: e.clientX, sy: e.clientY, held: false, touch: e.pointerType !== 'mouse', alt: false })
      }
      if (!this.overlay) type === 'down' ? this.pressed.add(e.pointerId) : type !== 'move' && this.pressed.delete(e.pointerId)
      if (!target?.pointer) return
      // Steering by keys: the mouse is for the interface, and for holding and pressing where a phase needs that.
      if (!this.overlay && this.game.s.settings.keys && e.pointerType === 'mouse' && (this.place < 4 || (type === 'move' && !e.buttons))) return
      const w = this.gfx.toWorld(e.clientX, e.clientY)
      const f = this.fingers.get(e.pointerId)
      target.pointer({ type, x: w.x, y: w.y, sx: e.clientX, sy: e.clientY, held: e.pointerType !== 'mouse' || (e.buttons & 3) > 0, touch: e.pointerType !== 'mouse', alt: e.shiftKey || (e.buttons & 2) > 0 || (!!f && [...this.fingers.keys()][0] !== e.pointerId) })
    }
    el.addEventListener('pointerdown', (e) => {
      this.sound.unlock()
      try { el.setPointerCapture(e.pointerId) } catch {}
      this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      send(e, 'down')
    })
    el.addEventListener('pointermove', (e) => {
      const f = this.fingers.get(e.pointerId)
      if (f && this.fingers.size === 2 && this.overlay?.pinch) {
        const o = [...this.fingers.entries()].find(([id]) => id !== e.pointerId)![1]
        const a = Math.hypot(f.x - o.x, f.y - o.y)
        const b = Math.hypot(e.clientX - o.x, e.clientY - o.y)
        if (a > 8 && b > 8) this.overlay.pinch(b / a, (e.clientX + o.x) / 2, (e.clientY + o.y) / 2)
        this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
        return
      }
      if (f) this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      send(e, 'move')
    })
    const up = (type: 'up' | 'cancel') => (e: PointerEvent) => {
      send(e, type)
      this.fingers.delete(e.pointerId)
    }
    el.addEventListener('pointerup', up('up'))
    el.addEventListener('pointercancel', up('cancel'))
    el.addEventListener('contextmenu', (e) => e.preventDefault())
    el.addEventListener('wheel', (e) => { e.preventDefault(); this.overlay?.wheel?.(e.deltaY, e.clientX, e.clientY) }, { passive: false })
  }

  key(code: string, down: boolean) {
    // Every scene hears WASD as arrows.
    code = { KeyW: 'ArrowUp', KeyA: 'ArrowLeft', KeyS: 'ArrowDown', KeyD: 'ArrowRight' }[code] ?? code
    if (!this.overlay) this.idle = 0
    this.sound.unlock()
    // Always let go of a key, even with the sky open over the scene.
    return (!down || !this.overlay) && !!this.scene?.key?.(code, down)
  }

  get tint() {
    return PHASES[this.place].tint
  }
}
