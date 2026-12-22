import { useCallback, useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, RefObject } from 'react'
import {
  advanceRound,
  blockSize,
  boardSize,
  dashRecharge,
  fieldHeight,
  isDashing,
  neutral,
  roundFrame,
  startRound,
} from './sumo'
import type { Dash, PlayerInput, Role, RoundFrame } from './sumo'
import type { GameMessage, RemoteInput } from './useFriendConnection'

const colors = { host: 'bg-red-500', guest: 'bg-sky-500' }
const movementKeys = new Set([
  'w',
  'a',
  's',
  'd',
  'arrowup',
  'arrowleft',
  'arrowdown',
  'arrowright',
])
const physicsStep = 1 / 120
const packetInterval = 40
type DashRequest = { round: number; dash: Dash }

function direction(keys: Set<string>) {
  const pressed = (letter: string, arrow: string) =>
    Number(keys.has(letter) || keys.has(arrow))
  return {
    x: pressed('d', 'arrowright') - pressed('a', 'arrowleft'),
    y: pressed('s', 'arrowdown') - pressed('w', 'arrowup'),
  }
}

function playerInput(
  keys: Set<string>,
  request: DashRequest | undefined,
  round: number,
): PlayerInput {
  return {
    direction: direction(keys),
    // Repeat a press briefly on the lossy channel. The host consumes each ID once.
    dash:
      request?.round === round && performance.now() - request.dash.id < 400
        ? request.dash
        : undefined,
  }
}

export function Arena({
  role,
  playing,
  connected,
  remoteFrame,
  remoteInput,
  sendGame,
}: {
  role: Role
  playing: boolean
  connected: boolean
  remoteFrame: RoundFrame | undefined
  remoteInput: RefObject<RemoteInput | undefined>
  sendGame: (message: GameMessage) => void
}) {
  const world = useRef<ReturnType<typeof startRound>>()
  const [hostFrame, setHostFrame] = useState(() => roundFrame(startRound()))
  const keys = useRef(new Set<string>())
  const dashRequest = useRef<DashRequest>()
  const clearKeys = useCallback(() => {
    keys.current.clear()
    dashRequest.current = undefined
  }, [])
  const guestRound =
    remoteFrame && !remoteFrame.countdown && !remoteFrame.fallen
      ? remoteFrame.round
      : undefined

  const sendGuestInput = useCallback(
    (round: number) => {
      sendGame({
        type: 'input',
        round,
        input: playerInput(keys.current, dashRequest.current, round),
      })
    },
    [sendGame],
  )

  useEffect(() => {
    if (!connected) return
    window.addEventListener('blur', clearKeys)
    return () => {
      window.removeEventListener('blur', clearKeys)
      clearKeys()
    }
  }, [clearKeys, connected])

  useEffect(() => {
    if (!connected || role !== 'guest' || guestRound === undefined) return
    const sendInput = () => sendGuestInput(guestRound)
    sendInput()
    const timer = window.setInterval(sendInput, packetInterval)
    return () => window.clearInterval(timer)
  }, [connected, guestRound, role, sendGuestInput])

  useEffect(() => {
    if (!connected || role !== 'host') return

    let round = world.current ?? startRound()
    let previousTime = performance.now()
    let lastSent = -Infinity
    let elapsed = 0
    let animation: number

    function simulate(time: number) {
      const input = remoteInput.current
      const localInput = playerInput(
        keys.current,
        dashRequest.current,
        round.round,
      )
      elapsed += Math.max(0, Math.min((time - previousTime) / 1000, 0.08))
      previousTime = time

      while (elapsed >= physicsStep) {
        const guestInput =
          input?.round === round.round && time - input.receivedAt < 500
            ? input.input
            : neutral
        round = advanceRound(round, localInput, guestInput, physicsStep)
        elapsed -= physicsStep
      }
      world.current = round

      const snapshot = roundFrame(round)
      setHostFrame(snapshot)
      if (time - lastSent >= packetInterval) {
        sendGame({ type: 'frame', frame: snapshot })
        lastSent = time
      }
      animation = window.requestAnimationFrame(simulate)
    }

    animation = window.requestAnimationFrame(simulate)
    return () => window.cancelAnimationFrame(animation)
  }, [connected, remoteInput, role, sendGame])

  const other = role === 'host' ? 'guest' : 'host'
  const sides = [role, other] as const
  const frame = playing
    ? role === 'host'
      ? hostFrame
      : remoteFrame
    : undefined
  const fallen = frame?.fallen
  const dashCooldown = frame?.[role].dashCooldown ?? 0
  const result =
    fallen === 'both'
      ? 'Both fell!'
      : fallen === role
        ? 'You fell!'
        : 'You win!'

  function handleKey(event: KeyboardEvent<HTMLDivElement>) {
    const key = event.key.toLowerCase()
    if (!connected) return
    if (event.type === 'keyup') {
      keys.current.delete(key)
      return
    }
    if (event.altKey || event.ctrlKey || event.metaKey) return

    if (movementKeys.has(key)) {
      event.preventDefault()
      keys.current.add(key)
    } else if (
      key === 'shift' &&
      !event.repeat &&
      frame &&
      !frame.countdown &&
      !frame.fallen
    ) {
      const aim = direction(keys.current)
      if (!aim.x && !aim.y) return
      dashRequest.current = {
        round: frame.round,
        dash: { id: performance.now(), direction: aim },
      }
      if (role === 'guest') sendGuestInput(frame.round)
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
            const { x, y } = frame[player]
            const falling = fallen === player || fallen === 'both'
            const depth = falling ? frame.fall : 0
            return (
              <div
                aria-hidden="true"
                key={`${frame.round}-${player}`}
                className={`absolute aspect-square -translate-x-1/2 -translate-y-1/2 ${role === 'guest' ? 'motion-safe:transition-[left,top] motion-safe:duration-75 motion-safe:ease-linear' : ''}`}
                style={{
                  width: `${blockSize}%`,
                  left: `${x}%`,
                  top: `${(y / fieldHeight) * 100}%`,
                }}
              >
                <div
                  className={`size-full rounded-[22%] border border-white/30 [box-shadow:inset_0_-0.3rem_0_#0004,0_0.15rem_0.4rem_#0008] ${colors[player]} ${player === role ? 'ring-2 ring-white' : ''} ${isDashing(frame[player]) && !fallen ? 'brightness-150' : ''}`}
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
          <strong>arrow keys</strong>. Hold a direction and tap{' '}
          <strong>Shift</strong> to dash.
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
      {frame && !frame.countdown && !fallen && (
        <div className="mt-3 flex items-center gap-3 text-sm text-neutral-600 dark:text-neutral-300">
          <span>{dashCooldown ? 'Dash recharging' : 'Dash ready'}</span>
          <progress
            aria-label="Dash charge"
            max={dashRecharge}
            value={dashRecharge - dashCooldown}
            className="w-24 accent-red-500"
          />
        </div>
      )}
    </>
  )
}
