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
    <div className="pointer-events-none absolute inset-x-5 bottom-6 z-20 hidden items-center justify-between [@media(any-pointer:coarse)]:flex">
      <div
        role="group"
        aria-label="Touch movement pad"
        className="pointer-events-auto relative size-32 touch-none select-none rounded-full border-2 border-white/20 bg-neutral-900/50 text-neutral-300"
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
            className="size-10 rounded-full bg-white/60 shadow-sm"
            style={{ transform: `translate(${stick.x}px, ${stick.y}px)` }}
          />
        </div>
      </div>
      <button
        type="button"
        aria-label="Hold to charge, release to dash"
        aria-pressed={held && canDash}
        aria-disabled={!canDash}
        className={`pointer-events-auto size-24 touch-none select-none rounded-full border-2 text-base font-bold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500 ${held && canDash ? 'border-red-300 bg-red-600' : 'border-red-400/50 bg-red-700/70'} ${canDash ? '' : 'opacity-60'}`}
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
  )
}
