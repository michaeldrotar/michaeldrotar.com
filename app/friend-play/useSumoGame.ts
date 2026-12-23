import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { RollbackMatch } from './rollback'
import type { InputBatch } from './rollback'
import { physicsStep } from './sumo'
import type { PlayerInput, Role } from './sumo'

const packetInterval = 1000 / 40

export function useSumoGame({
  role,
  connected,
  predict,
  remoteInput,
  sendInputs,
  readInput,
}: {
  role: Role
  connected: boolean
  predict: boolean
  remoteInput: RefObject<InputBatch | undefined>
  sendInputs: (batch: InputBatch) => void
  readInput: () => PlayerInput
}) {
  const match = useRef<RollbackMatch>()
  const lastBatch = useRef<InputBatch>()
  const lastRollback = useRef(0)
  const [view, setView] = useState<{
    frame: ReturnType<RollbackMatch['frame']>
    waiting: boolean
    lastRollback: number
  }>()

  useEffect(() => {
    if (!connected) return
    const game = (match.current ??= new RollbackMatch(role))
    let previousTime = performance.now()
    let lastSent = -Infinity
    let elapsed = 0
    let waiting = false
    let animation: number

    function simulate(time: number) {
      const batch = remoteInput.current
      if (batch && batch !== lastBatch.current) {
        lastBatch.current = batch
        const replayed = game.receive(batch)
        if (replayed) lastRollback.current = replayed
      }

      elapsed += Math.max(0, Math.min((time - previousTime) / 1000, 0.08))
      previousTime = time
      let sampled = false
      while (elapsed >= physicsStep) {
        game.sample(readInput)
        waiting = !game.step(predict)
        sampled = true
        elapsed -= physicsStep
      }
      // Catch up on a small number of buffered ticks when a network stall clears.
      if (sampled && !waiting && game.step(predict)) game.step(predict)

      if (time - lastSent >= packetInterval) {
        sendInputs(game.batch())
        lastSent = time
      }
      setView({
        frame: game.frame(),
        waiting,
        lastRollback: lastRollback.current,
      })
      animation = window.requestAnimationFrame(simulate)
    }

    animation = window.requestAnimationFrame(simulate)
    return () => window.cancelAnimationFrame(animation)
  }, [connected, predict, readInput, remoteInput, role, sendInputs])

  return view
}
