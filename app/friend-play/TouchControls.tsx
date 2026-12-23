import { useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { input, neutral } from './sumo'
import type { PlayerInput, Vector } from './sumo'

const padRadius = 64
const stickTravel = 30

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
  const center = useRef<Vector>({ x: 0, y: 0 })
  const [pad, setPad] = useState<{ center: Vector; stick: Vector }>()
  const [held, setHeld] = useState(false)

  function touchPoint(event: PointerEvent<HTMLDivElement>): Vector {
    const { left, top } = event.currentTarget.getBoundingClientRect()
    return { x: event.clientX - left, y: event.clientY - top }
  }

  function startSteer(event: PointerEvent<HTMLDivElement>) {
    if (moving.current !== undefined) return
    event.preventDefault()
    // Close the name editor, which the prevented touch would leave focused.
    document.getElementById('arena')?.focus()
    moving.current = event.pointerId
    event.currentTarget.setPointerCapture(event.pointerId)
    center.current = touchPoint(event)
    setPad({ center: center.current, stick: { x: 0, y: 0 } })
  }

  function steer(event: PointerEvent<HTMLDivElement>) {
    if (moving.current !== event.pointerId) return
    const point = touchPoint(event)
    let x = point.x - center.current.x
    let y = point.y - center.current.y
    const distance = Math.hypot(x, y)
    if (distance > stickTravel) {
      // Trail the finger so turning back responds right away.
      x *= stickTravel / distance
      y *= stickTravel / distance
      center.current = { x: point.x - x, y: point.y - y }
    }
    setPad({ center: center.current, stick: { x, y } })
    const threshold = Math.max(9, Math.hypot(x, y) * 0.38)
    const direction =
      (x > threshold ? input.right : x < -threshold ? input.left : neutral) |
      (y > threshold ? input.down : y < -threshold ? input.up : neutral)
    onMove(direction)
  }

  function endSteer(event: PointerEvent<HTMLDivElement>) {
    if (moving.current !== event.pointerId) return
    moving.current = undefined
    setPad(undefined)
    onMove(neutral)
  }

  function release(event: PointerEvent<HTMLButtonElement>) {
    if (charging.current !== event.pointerId) return
    charging.current = undefined
    setHeld(false)
    onDash(false)
  }

  return (
    <div className="hidden [@media(any-pointer:coarse)]:contents">
      <div
        role="group"
        aria-label="Touch movement pad"
        className="absolute inset-y-0 left-0 z-10 w-1/2 touch-none select-none"
        onPointerDown={startSteer}
        onPointerMove={steer}
        onPointerUp={endSteer}
        onPointerCancel={endSteer}
        onLostPointerCapture={endSteer}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-6 left-5 size-32 rounded-full border-2 border-white/20 bg-neutral-900/50 text-neutral-300"
          style={
            pad && {
              left: pad.center.x - padRadius,
              top: pad.center.y - padRadius,
            }
          }
        >
          <span className="absolute left-1/2 top-1 -translate-x-1/2">↑</span>
          <span className="absolute bottom-1 left-1/2 -translate-x-1/2">↓</span>
          <span className="absolute left-2 top-1/2 -translate-y-1/2">←</span>
          <span className="absolute right-2 top-1/2 -translate-y-1/2">→</span>
          <div className="absolute inset-0 grid place-items-center">
            <span
              className="size-10 rounded-full bg-white/60 shadow-sm"
              style={
                pad && {
                  transform: `translate(${pad.stick.x}px, ${pad.stick.y}px)`,
                }
              }
            />
          </div>
        </div>
      </div>
      <button
        type="button"
        aria-label="Hold to charge, release to dash"
        aria-pressed={held && canDash}
        aria-disabled={!canDash}
        className={`absolute bottom-10 right-5 z-20 size-24 touch-none select-none rounded-full border-2 text-base font-bold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500 ${held && canDash ? 'border-red-300 bg-red-600' : 'border-red-400/50 bg-red-700/70'} ${canDash ? '' : 'opacity-60'}`}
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
