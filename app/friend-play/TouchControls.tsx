import { useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { input, neutral } from './sumo'
import type { PlayerInput } from './sumo'

export function TouchControls({
  canDash,
  onMove,
  onDash,
}: {
  canDash: boolean
  onMove: (direction: PlayerInput) => void
  onDash: (held: boolean) => void
}) {
  const moving = useRef<number>()
  const charging = useRef<number>()
  const [stick, setStick] = useState({ x: 0, y: 0 })
  const [held, setHeld] = useState(false)

  function steer(event: PointerEvent<HTMLDivElement>) {
    if (moving.current !== event.pointerId) return
    const { left, top, width, height } =
      event.currentTarget.getBoundingClientRect()
    const x = event.clientX - left - width / 2
    const y = event.clientY - top - height / 2
    const distance = Math.hypot(x, y)
    const scale = distance > 30 ? 30 / distance : 1
    setStick({ x: x * scale, y: y * scale })
    const threshold = Math.max(9, distance * 0.38)
    const direction =
      (x > threshold ? input.right : x < -threshold ? input.left : neutral) |
      (y > threshold ? input.down : y < -threshold ? input.up : neutral)
    onMove(direction)
  }

  function endSteer(event: PointerEvent<HTMLDivElement>) {
    if (moving.current !== event.pointerId) return
    moving.current = undefined
    setStick({ x: 0, y: 0 })
    onMove(neutral)
  }

  function release(event: PointerEvent<HTMLButtonElement>) {
    if (charging.current !== event.pointerId) return
    charging.current = undefined
    setHeld(false)
    onDash(false)
  }

  return (
    <div className="mt-3 hidden [@media(any-pointer:coarse)]:block">
      <div className="flex items-center justify-between gap-5 rounded-lg border border-neutral-200 bg-neutral-50 px-4 py-3 dark:border-neutral-700 dark:bg-neutral-900">
        <div
          role="group"
          aria-label="Touch movement pad"
          className="relative size-28 touch-none select-none rounded-full border-2 border-neutral-300 bg-white text-neutral-600 dark:border-neutral-600 dark:bg-neutral-800 dark:text-neutral-300"
          onPointerDown={(event) => {
            if (moving.current !== undefined) return
            event.preventDefault()
            moving.current = event.pointerId
            event.currentTarget.setPointerCapture(event.pointerId)
            steer(event)
          }}
          onPointerMove={steer}
          onPointerUp={endSteer}
          onPointerCancel={endSteer}
          onLostPointerCapture={endSteer}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1 -translate-x-1/2"
          >
            ↑
          </span>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2"
          >
            ↓
          </span>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2"
          >
            ←
          </span>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2"
          >
            →
          </span>
          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            <span
              className="size-10 rounded-full bg-neutral-500 shadow-sm"
              style={{ transform: `translate(${stick.x}px, ${stick.y}px)` }}
            />
          </div>
        </div>
        <button
          type="button"
          aria-label="Hold to charge, release to dash"
          aria-pressed={held && canDash}
          aria-disabled={!canDash}
          className={`size-20 touch-none select-none rounded-full border-2 text-base font-bold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500 ${held && canDash ? 'border-red-300 bg-red-600' : 'border-red-700 bg-red-800'} ${canDash ? '' : 'opacity-60'}`}
          onPointerDown={(event) => {
            if (!canDash || charging.current !== undefined) return
            event.preventDefault()
            charging.current = event.pointerId
            event.currentTarget.setPointerCapture(event.pointerId)
            setHeld(true)
            onDash(true)
          }}
          onPointerUp={release}
          onPointerCancel={release}
          onLostPointerCapture={release}
        >
          Dash
        </button>
      </div>
      <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-300">
        Drag the pad to steer. Hold Dash to brace, then release to burst.
      </p>
    </div>
  )
}
