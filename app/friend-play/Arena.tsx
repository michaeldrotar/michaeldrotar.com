import { useCallback, useEffect, useRef } from 'react'
import { buttonVariants } from '@/components/Button/buttonVariants'
import { seatColors } from './colors'
import { Scoreboard } from './Scoreboard'
import {
  blockSize,
  boardSize,
  fieldHeight,
  fallTicks,
  input,
  isPerfectCharge,
  isTurtled,
  neutral,
  physicsStep,
  releaseEffectTicks,
} from './sumo'
import type { PlayerInput } from './sumo'
import type { useFriendConnection } from './useFriendConnection'
import { useSumoGame } from './useSumoGame'
import { TouchControls } from './TouchControls'

// Fit the platform to the screen with room around it for falls and overlays.
const worldWidth = `min(${10_000 / (boardSize + 6)}cqw, ${10_000 / (boardSize + 12)}cqh)`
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
  name,
  onRename,
}: {
  connection: ReturnType<typeof useFriendConnection>
  predict: boolean
  name: string
  onRename: (name: string) => void
}) {
  const { status, failure, canJoin, join } = connection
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
  const frame = useSumoGame({ connection, predict, name, readInput })
  const local = frame?.fighters.find(({ id }) => id === playerId)
  const countdown = Math.ceil((local?.spawn ?? 0) * physicsStep)
  const playing = Boolean(local)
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

  const setButton = useCallback(
    (identity: string, button: PlayerInput) => {
      const previous = buttons(keys.current)
      if (button) keys.current.set(identity, button)
      else keys.current.delete(identity)

      const next = buttons(keys.current)
      if ((previous ^ next) & input.dash && canDash) {
        // Preserve a tap whose press and release both land between simulation steps.
        dashEdges.current.push(next)
      }
    },
    [canDash],
  )

  useEffect(() => {
    if (!playing) return
    function handleKey(event: KeyboardEvent) {
      const key = event.key.toLowerCase()
      const dashKey = key === 'shift' || key === ' '
      const button = dashKey ? input.dash : movement.get(key)
      if (button === undefined) return
      const identity = event.code || key
      if (event.type === 'keyup') return setButton(identity, neutral)
      if (event.altKey || event.ctrlKey || event.metaKey) return
      const target = event.target as Element
      if (target.closest('input, dialog')) return
      if (key === ' ' && target.closest('button')) return
      event.preventDefault()
      if (event.repeat || (dashKey && !canDash)) return
      setButton(identity, button)
    }
    window.addEventListener('keydown', handleKey)
    window.addEventListener('keyup', handleKey)
    return () => {
      window.removeEventListener('keydown', handleKey)
      window.removeEventListener('keyup', handleKey)
    }
  }, [canDash, playing, setButton])

  return (
    <div
      id="arena"
      role="group"
      aria-label="Sumo arena"
      aria-describedby="arena-controls"
      tabIndex={-1}
      className="absolute inset-0 isolate grid select-none place-items-center overflow-hidden bg-[radial-gradient(circle_at_center,#34344a,#0a0a0f_70%)] outline-none [container-type:size]"
    >
      <div
        aria-hidden="true"
        style={{ width: worldWidth, aspectRatio: `100 / ${fieldHeight}` }}
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 [container-type:size]"
      >
        <div
          style={{ width: `${boardSize}%` }}
          className="absolute left-1/2 top-1/2 aspect-square -translate-x-1/2 -translate-y-1/2 rounded-[1cqw] bg-gradient-to-b from-slate-600 to-slate-700 shadow-[inset_0_0_0_0.3cqw_#94a3b8,0_1.4cqw_0_#1e293b,0_3cqw_5cqw_#000c]"
        >
          <div className="absolute inset-[13%] rounded-full border-[0.35cqw] border-neutral-300/30" />
          <div className="absolute inset-y-[44%] left-[46%] right-[46%] border-x-[0.35cqw] border-neutral-300/50" />
        </div>
        {frame?.fighters.map((fighter) => {
          const { id, seat, x, y, chargeTicks, releaseTicks, perfect, burst } =
            fighter
          const depth = fighter.fall / fallTicks
          const perfectWindow =
            !fighter.fall && chargeTicks > 0 && isPerfectCharge(chargeTicks)
          const flash =
            !fighter.fall && perfect ? releaseTicks / releaseEffectTicks : 0
          const glow = perfectWindow
            ? 'brightness-150 drop-shadow-[0_0_0.55rem_#facc15]'
            : !fighter.fall && (isTurtled(fighter) || releaseTicks || burst)
              ? 'brightness-125 drop-shadow-[0_0_0.35rem_#e0f2fe]'
              : ''
          return (
            <div
              key={id}
              className="absolute aspect-square -translate-x-1/2 -translate-y-1/2"
              style={{
                width: `${blockSize}%`,
                left: `${x}%`,
                top: `${(y / fieldHeight) * 100}%`,
              }}
            >
              <div
                className={`size-full rounded-[22%] border border-white/30 [box-shadow:inset_0_-0.8cqw_0_#0004,0_0.5cqw_1cqw_#0008] ${seatColors[seat]} ${id === playerId ? 'outline outline-2 outline-white' : ''} ${glow}`}
                style={{
                  transform: `scale(${1 - depth * 0.88})`,
                  opacity: 1 - depth,
                  filter: flash
                    ? `brightness(${1.4 + flash * 0.8}) drop-shadow(0 0 ${0.35 + flash * 0.9}rem #facc15) drop-shadow(0 0 ${flash * 0.5}rem #fef08a)`
                    : undefined,
                }}
              />
              {fighter.spawn > 0 && !fighter.fall && (
                <span className="pointer-events-none absolute inset-0 grid place-items-center text-[4cqw] font-black leading-none [text-shadow:0_1px_4px_#000]">
                  {Math.ceil(fighter.spawn * physicsStep)}
                </span>
              )}
            </div>
          )
        })}
      </div>

      {local ? (
        <p role="status" className="sr-only">
          {local.fall
            ? 'You fell. Respawning shortly.'
            : countdown
              ? `Your block is ready in ${countdown}`
              : 'Your block is ready'}
        </p>
      ) : (
        <div className="z-10 mx-4 max-w-sm space-y-4 rounded-2xl bg-neutral-900/90 px-6 py-5 text-center font-semibold shadow-2xl ring-1 ring-white/10 backdrop-blur">
          <p role="status">
            {status === 'full'
              ? 'The arena is full. You’ll join automatically when a place opens.'
              : status === 'failed'
                ? failure ?? 'Couldn’t connect to the arena.'
                : status === 'left'
                  ? 'You left the arena.'
                  : 'Entering the arena…'}
          </p>
          {canJoin && (
            <button type="button" className={buttonVariants()} onClick={join}>
              Join arena
            </button>
          )}
        </div>
      )}

      {frame && (
        <Scoreboard
          fighters={frame.fighters}
          playerId={playerId}
          name={name}
          onRename={onRename}
        />
      )}
      {local && (
        <TouchControls
          canDash={canDash}
          onMove={(direction) => setButton('touch-move', direction)}
          onDash={(held) =>
            setButton('touch-dash', held && canDash ? input.dash : neutral)
          }
        />
      )}
      <p
        id="arena-controls"
        className="pointer-events-none absolute bottom-3 z-10 px-4 text-center text-sm text-neutral-300 [@media(any-pointer:coarse)]:sr-only"
      >
        <strong>WASD</strong> or <strong>arrows</strong> to move · Hold{' '}
        <strong>Space</strong> or <strong>Shift</strong> to charge, release to
        dash
      </p>
    </div>
  )
}
