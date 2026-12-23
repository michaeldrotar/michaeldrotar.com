import { useCallback, useEffect, useRef } from 'react'
import type { KeyboardEvent } from 'react'
import {
  blockSize,
  boardSize,
  dashChargeSeconds,
  fieldHeight,
  fallTicks,
  fullChargeTicks,
  input,
  isPerfectCharge,
  isTurtled,
  neutral,
  physicsStep,
} from './sumo'
import type { PlayerInput } from './sumo'
import type { useFriendConnection } from './useFriendConnection'
import { useSumoGame } from './useSumoGame'

const colors = ['bg-red-500', 'bg-sky-500', 'bg-lime-500', 'bg-violet-500']
const movement = new Map([
  ['a', input.left],
  ['arrowleft', input.left],
  ['d', input.right],
  ['arrowright', input.right],
  ['w', input.up],
  ['arrowup', input.up],
  ['s', input.down],
  ['arrowdown', input.down],
])

function buttons(keys: Map<string, PlayerInput>) {
  let state = neutral
  for (const button of Array.from(keys.values())) state |= button
  return state
}

export function Arena({
  connection,
  predict,
}: {
  connection: ReturnType<typeof useFriendConnection>
  predict: boolean
}) {
  const playerId = connection.self?.id
  const keys = useRef(new Map<string, PlayerInput>())
  const dashEdges = useRef<PlayerInput[]>([])
  const clearKeys = useCallback(() => {
    keys.current.clear()
    dashEdges.current = []
  }, [])
  const readInput = useCallback(
    () => dashEdges.current.shift() ?? buttons(keys.current),
    [],
  )
  const frame = useSumoGame({ connection, predict, readInput })
  const local = frame?.fighters.find(({ id }) => id === playerId)
  const countdown = Math.ceil((local?.spawn ?? 0) * physicsStep)
  const canDash = Boolean(local && !local.spawn && !local.fall)

  useEffect(() => {
    window.addEventListener('blur', clearKeys)
    return () => {
      window.removeEventListener('blur', clearKeys)
      clearKeys()
    }
  }, [clearKeys])

  useEffect(() => {
    if (canDash) return
    dashEdges.current = []
    for (const [key, value] of Array.from(keys.current)) {
      if (value === input.dash) keys.current.delete(key)
    }
  }, [canDash])

  function handleKey(event: KeyboardEvent<HTMLDivElement>) {
    if (!local) return
    const key = event.key.toLowerCase()
    const dashKey = key === 'shift' || key === ' '
    const button = dashKey ? input.dash : movement.get(key)
    if (button === undefined) return
    const identity = event.code || key
    const previous = buttons(keys.current)

    if (event.type === 'keyup') {
      keys.current.delete(identity)
    } else {
      if (event.altKey || event.ctrlKey || event.metaKey) return
      event.preventDefault()
      if (event.repeat || (dashKey && !canDash)) return
      keys.current.set(identity, button)
    }

    const next = buttons(keys.current)
    if (dashKey && (previous ^ next) & input.dash && canDash) {
      // Preserve a tap whose press and release both land between simulation steps.
      dashEdges.current.push(next)
    }
  }

  return (
    <>
      <div
        role="group"
        aria-label="Sumo arena controls"
        aria-describedby="arena-controls"
        tabIndex={local ? 0 : undefined}
        onKeyDown={handleKey}
        onKeyUp={handleKey}
        onBlur={clearKeys}
        style={{ aspectRatio: `100 / ${fieldHeight}` }}
        className="relative isolate flex items-center justify-center overflow-hidden rounded-lg border border-neutral-700 bg-neutral-950 bg-[radial-gradient(ellipse_at_center,#292936,transparent_75%)] focus-visible:ring-2 focus-visible:ring-red-500"
      >
        <div
          aria-hidden="true"
          style={{ width: `${boardSize}%` }}
          className="absolute aspect-square rounded-sm border-2 border-neutral-400/70 bg-neutral-700 bg-[repeating-linear-gradient(0deg,transparent_0_11.8%,#fff1_12%,transparent_12.5%)] shadow-[0_8px_0_#262626,0_18px_35px_#000c]"
        >
          <div className="absolute inset-[13%] rounded-full border-2 border-neutral-300/35" />
          <div className="absolute inset-y-[44%] left-1/2 border-l border-neutral-300/55" />
        </div>
        {frame?.fighters.map((fighter) => {
          const { id, seat, x, y, chargeTicks, releaseTicks, perfect, burst } =
            fighter
          const depth = fighter.fall / fallTicks
          const charging = !fighter.fall && chargeTicks > 0
          const perfectWindow = charging && isPerfectCharge(chargeTicks)
          const perfectRelease = !fighter.fall && releaseTicks > 0 && perfect
          const glow =
            perfectWindow || perfectRelease
              ? 'brightness-150 drop-shadow-[0_0_0.55rem_#facc15]'
              : !fighter.fall && (isTurtled(fighter) || releaseTicks || burst)
                ? 'brightness-125 drop-shadow-[0_0_0.35rem_#e0f2fe]'
                : ''
          return (
            <div
              aria-hidden="true"
              key={id}
              className="absolute aspect-square -translate-x-1/2 -translate-y-1/2"
              style={{
                width: `${blockSize}%`,
                left: `${x}%`,
                top: `${(y / fieldHeight) * 100}%`,
              }}
            >
              <div
                className={`size-full rounded-[22%] border border-white/30 [box-shadow:inset_0_-0.3rem_0_#0004,0_0.15rem_0.4rem_#0008] ${colors[seat]} ${id === playerId ? 'ring-2 ring-white' : ''} ${glow}`}
                style={{
                  transform: `scale(${1 - depth * 0.88})`,
                  opacity: 1 - depth,
                }}
              />
              {fighter.spawn > 0 && !fighter.fall && (
                <span className="pointer-events-none absolute inset-0 grid place-items-center text-base font-black leading-none text-white [text-shadow:0_1px_4px_#000] sm:text-2xl">
                  {Math.ceil(fighter.spawn * physicsStep)}
                </span>
              )}
              {charging && (
                <div className="absolute inset-x-0 -top-2.5 h-1.5 overflow-hidden rounded-full bg-black/70 ring-1 ring-white/50">
                  <div
                    className={`h-full ${perfectWindow ? 'bg-yellow-300' : 'bg-sky-100'}`}
                    style={{
                      width: `${Math.min(1, chargeTicks / fullChargeTicks) * 100}%`,
                    }}
                  />
                </div>
              )}
              {perfectRelease && (
                <span className="absolute bottom-full left-1/2 mb-1 -translate-x-1/2 whitespace-nowrap rounded bg-neutral-950/85 px-1.5 text-sm font-bold text-yellow-200">
                  Perfect!
                </span>
              )}
            </div>
          )
        })}
        <div
          role="status"
          className="pointer-events-none absolute z-10 text-center text-white"
        >
          {!local ? (
            <p className="rounded-md bg-neutral-950/90 px-4 py-2 text-sm font-semibold">
              {connection.status === 'full'
                ? 'Waiting for an open spot'
                : connection.status === 'left'
                  ? 'Join the arena to play'
                  : 'Waiting for the arena…'}
            </p>
          ) : local.fall ? (
            <span className="sr-only">You fell. Respawning shortly.</span>
          ) : countdown ? (
            <span className="sr-only">Your block is ready in {countdown}</span>
          ) : (
            <span className="sr-only">Your block is ready</span>
          )}
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm">
        <p
          id="arena-controls"
          className="text-neutral-600 dark:text-neutral-300"
        >
          Focus the arena and move with <strong>WASD</strong> or the{' '}
          <strong>arrow keys</strong>. Hold <strong>Space</strong> or{' '}
          <strong>Shift</strong> to brace and move at half speed. Release with a
          direction to dash, or release in place to stay braced briefly. Time
          the release near {dashChargeSeconds} seconds for a perfect charge.
        </p>
        {local && (
          <span className="inline-flex items-center gap-2 text-sm">
            <span
              aria-hidden="true"
              className={`size-2.5 rounded-sm ring-1 ring-neutral-500 ring-offset-1 dark:ring-neutral-200 dark:ring-offset-neutral-800 ${colors[local.seat]}`}
            />
            Your block
          </span>
        )}
      </div>
    </>
  )
}
