import { useCallback, useEffect, useRef } from 'react'
import type { KeyboardEvent, RefObject } from 'react'
import { blockSize, boardSize, fieldHeight, input, neutral } from './sumo'
import type { PlayerInput, Role } from './sumo'
import type { InputBatch } from './rollback'
import { useSumoGame } from './useSumoGame'

const colors = { host: 'bg-red-500', guest: 'bg-sky-500' }
const directionButtons = input.left | input.right | input.up | input.down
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
  role,
  playing,
  connected,
  predict,
  remoteInput,
  sendInputs,
}: {
  role: Role
  playing: boolean
  connected: boolean
  predict: boolean
  remoteInput: RefObject<InputBatch | undefined>
  sendInputs: (batch: InputBatch) => void
}) {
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
  const game = useSumoGame({
    role,
    connected,
    predict,
    remoteInput,
    sendInputs,
    readInput,
  })

  useEffect(() => {
    if (!connected) return
    window.addEventListener('blur', clearKeys)
    return () => {
      window.removeEventListener('blur', clearKeys)
      clearKeys()
    }
  }, [clearKeys, connected])

  const other = role === 'host' ? 'guest' : 'host'
  const sides = [role, other] as const
  const frame = playing ? game?.frame : undefined
  const fallen = frame?.fallen
  const round = frame?.round
  useEffect(() => {
    dashEdges.current = []
  }, [fallen, round])
  const result =
    fallen === 'both'
      ? 'Both fell!'
      : fallen === role
        ? 'You fell!'
        : 'You win!'

  function handleKey(event: KeyboardEvent<HTMLDivElement>) {
    if (!connected) return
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
      if (
        event.repeat ||
        (dashKey &&
          (!frame ||
            frame.countdown ||
            fallen ||
            !(previous & directionButtons)))
      )
        return
      keys.current.set(identity, button)
    }

    const next = buttons(keys.current)
    if (
      dashKey &&
      (previous ^ next) & input.dash &&
      frame &&
      !frame.countdown &&
      !fallen
    ) {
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
        tabIndex={connected ? 0 : undefined}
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
        {frame &&
          sides.map((player) => {
            const { x, y, windup, burst } = frame[player]
            const falling = fallen === player || fallen === 'both'
            const depth = falling ? frame.fall : 0
            return (
              <div
                aria-hidden="true"
                key={`${frame.round}-${player}`}
                className="absolute aspect-square -translate-x-1/2 -translate-y-1/2"
                style={{
                  width: `${blockSize}%`,
                  left: `${x}%`,
                  top: `${(y / fieldHeight) * 100}%`,
                }}
              >
                <div
                  className={`size-full rounded-[22%] border border-white/30 [box-shadow:inset_0_-0.3rem_0_#0004,0_0.15rem_0.4rem_#0008] ${colors[player]} ${player === role ? 'ring-2 ring-white' : ''} ${windup && !fallen ? 'brightness-150 drop-shadow-[0_0_0.45rem_#facc15]' : burst && !fallen ? 'brightness-125' : ''}`}
                  style={{
                    transform: `scale(${1 - depth * 0.88})`,
                    opacity: 1 - depth,
                  }}
                />
              </div>
            )
          })}
        <div
          role="status"
          className="pointer-events-none absolute z-10 text-center text-white"
        >
          {!frame ? (
            <p className="rounded-md bg-neutral-950/90 px-4 py-2 text-sm font-semibold">
              {playing ? 'Waiting for the board…' : 'Connect to enter the ring'}
            </p>
          ) : frame.countdown ? (
            <p
              className="rounded-lg bg-neutral-950/85 px-4 py-2 text-4xl font-black tabular-nums sm:text-6xl"
              aria-label={`Round starts in ${frame.countdown}`}
            >
              {frame.countdown}
            </p>
          ) : fallen ? (
            <p className="rounded-lg bg-neutral-950/85 px-4 py-2 text-xl font-bold sm:text-3xl">
              {result}
            </p>
          ) : (
            <span className="sr-only">Round in play</span>
          )}
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm">
        <p
          id="arena-controls"
          className="text-neutral-600 dark:text-neutral-300"
        >
          Focus the arena and move with <strong>WASD</strong> or the{' '}
          <strong>arrow keys</strong>. Hold a direction and press{' '}
          <strong>Space</strong> or <strong>Shift</strong> to wind up a dash.
          Hold for 0.1 seconds for full range, or release early for a shorter
          burst.
        </p>
        {playing && (
          <div className="flex gap-4">
            {sides.map((player) => (
              <span key={player} className="inline-flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className={`size-2.5 rounded-sm ${colors[player]} ${player === role ? 'ring-1 ring-neutral-700 ring-offset-1 dark:ring-neutral-200 dark:ring-offset-neutral-800' : ''}`}
                />
                {player === role ? 'You' : 'Friend'}
              </span>
            ))}
          </div>
        )}
      </div>
      {playing && game && (game.waiting || game.lastRollback > 0) && (
        <p className="mt-3 text-sm text-neutral-600 dark:text-neutral-300">
          {game.waiting
            ? 'Waiting for the other player’s input…'
            : `Last rollback: ${game.lastRollback} ${game.lastRollback === 1 ? 'tick' : 'ticks'}`}
        </p>
      )}
    </>
  )
}
