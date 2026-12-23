import { useEffect, useRef, useState } from 'react'
import {
  advanceArena,
  copyArena,
  neutral,
  physicsStep,
  spawnFighter,
} from './sumo'
import type { ArenaState, PlayerInput } from './sumo'
import { inputHistoryLimit, replayInputs } from './rollback'
import type { Snapshot } from './rollback'
import type { useFriendConnection } from './useFriendConnection'

const networkInterval = 4
const inputTimeout = 60
const stepMs = physicsStep * 1000

type RemoteInput = { ack: number; value: PlayerInput; lastInputTick: number }

export function useSumoGame({
  connection,
  predict,
  name,
  readInput,
}: {
  connection: ReturnType<typeof useFriendConnection>
  predict: boolean
  name: string
  readInput: () => PlayerInput
}) {
  const [frame, setFrame] = useState<ArenaState>()
  const prediction = useRef(predict)
  prediction.current = predict
  const displayName = useRef(name)
  displayName.current = name
  const { session, self, hostId } = connection
  const playerId = self?.id

  useEffect(() => {
    const network = session.current
    if (!network || !playerId || !hostId) return
    const hosting = playerId === hostId
    const remotes = new Map<string, RemoteInput>()
    const inputs: Record<string, PlayerInput> = {}
    const pending: PlayerInput[] = []
    let snapshot: Snapshot | undefined
    let arena: ArenaState = {
      fighters: [],
      seed: Math.floor(Math.random() * 2 ** 32),
    }
    let tick = 0
    let sequence = 0
    let predicted = prediction.current

    function hostStep() {
      const members = network?.room?.members
      if (!network || !members || network.room?.hostId !== hostId) return
      const active = members
        .filter(({ id }) => id === playerId || network.isReady(id))
        .sort((first, second) => first.seat - second.seat)
      const activeIds = new Set(active.map(({ id }) => id))
      arena.fighters = arena.fighters.filter(({ id }) => activeIds.has(id))
      for (const id of Array.from(remotes.keys())) {
        if (!activeIds.has(id)) {
          remotes.delete(id)
          delete inputs[id]
        }
      }

      for (const member of active) {
        const { id } = member
        let fighter = arena.fighters.find((fighter) => fighter.id === id)
        if (!fighter) {
          fighter = spawnFighter(arena, {
            ...member,
            score: network.scores.get(id) ?? 0,
          })
          arena.fighters.push(fighter)
        }
        if (id === playerId) {
          fighter.name = displayName.current || undefined
          inputs[id] = readInput()
          continue
        }

        const control = remotes.get(id) ?? {
          ack: 0,
          value: neutral,
          lastInputTick: 0,
        }
        remotes.set(id, control)
        const batch = network.inputs.get(id)
        if (batch) {
          fighter.name = batch.name
          const next = Math.max(control.ack + 1, batch.sequence)
          const value = batch.inputs[next - batch.sequence]
          if (value !== undefined) {
            control.ack = next
            control.value = value
            control.lastInputTick = tick
          }
        }
        inputs[id] =
          tick - control.lastInputTick < inputTimeout ? control.value : neutral
      }

      advanceArena(arena, inputs)
      if (tick % networkInterval === 0) {
        for (const [id, peer] of Array.from(network.peers)) {
          const remote = remotes.get(id)
          if (remote) {
            network.send(peer, {
              type: 'snapshot',
              tick,
              ack: remote.ack,
              arena,
              inputs,
            })
          }
        }
      }
    }

    function guestStep() {
      const newest = network?.snapshot
      if (
        !playerId ||
        !hostId ||
        !network ||
        network.room?.hostId !== hostId ||
        !newest
      )
        return
      if (newest !== snapshot || predicted !== prediction.current) {
        snapshot = newest
        const start = sequence - pending.length + 1
        pending.splice(0, Math.max(0, newest.ack - start + 1))
        predicted = prediction.current
        arena = predicted
          ? replayInputs(newest, playerId, pending)
          : copyArena(newest.arena)
      }
      if (!arena.fighters.some(({ id }) => id === playerId)) return
      const value = readInput()
      pending.push(value)
      sequence++
      if (pending.length > inputHistoryLimit) pending.shift()
      if (predicted)
        advanceArena(arena, { ...newest.inputs, [playerId]: value })
      const peer = network.peers.get(hostId)
      if (peer && tick % networkInterval === 0) {
        network.send(peer, {
          type: 'inputs',
          name: displayName.current || undefined,
          sequence: sequence - pending.length + 1,
          inputs: pending,
        })
      }
    }

    let previous = performance.now()
    let accumulator = 0
    let animation: number
    function step(now: number) {
      accumulator += Math.min(now - previous, 100)
      previous = now
      const hadSteps = accumulator >= stepMs
      while (accumulator >= stepMs) {
        accumulator -= stepMs
        tick++
        if (hosting) hostStep()
        else guestStep()
      }
      // Whoever hosts next, or sees a player reconnect, resumes these scores.
      for (const { id, score } of arena.fighters) network?.scores.set(id, score)
      if (hadSteps && arena.fighters.length && !document.hidden)
        setFrame(copyArena(arena))
    }

    function render(now: number) {
      if (!document.hidden) step(Math.max(now, previous))
      animation = requestAnimationFrame(render)
    }

    animation = requestAnimationFrame(render)
    const background = window.setInterval(() => {
      if (document.hidden) step(performance.now())
    }, 25)
    return () => {
      cancelAnimationFrame(animation)
      window.clearInterval(background)
    }
  }, [hostId, playerId, readInput, session])

  return frame
}
