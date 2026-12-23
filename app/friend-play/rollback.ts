import { z } from 'zod'
import { playerName } from './names'
import { roomCapacity } from './room'
import { advanceArena, copyArena } from './sumo'
import type { ArenaState, PlayerInput } from './sumo'

export const inputHistoryLimit = 120
const tick = z.number().int().nonnegative()
const input = tick.max(31)
const fighter = z.object({
  id: z.uuid(),
  name: playerName.optional(),
  seat: tick.max(roomCapacity - 1),
  score: z.number().nonnegative().default(0),
  knocks: z
    .record(z.uuid(), z.object({ x: z.number(), y: z.number() }))
    .default({}),
  x: z.number(),
  y: z.number(),
  vx: z.number(),
  vy: z.number(),
  aimX: z.number(),
  aimY: z.number(),
  chargeTicks: tick,
  releaseTicks: tick,
  perfect: z.boolean(),
  burst: z.number(),
  spawn: tick,
  fall: tick,
})

export const packetSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('inputs'),
    name: playerName.optional(),
    sequence: tick.max(Number.MAX_SAFE_INTEGER - inputHistoryLimit),
    inputs: z.array(input).min(1).max(inputHistoryLimit),
  }),
  z.object({
    type: z.literal('snapshot'),
    tick,
    ack: tick,
    arena: z.object({
      fighters: z.array(fighter).max(roomCapacity),
      seed: tick.max(0xffffffff),
    }),
    inputs: z.record(z.uuid(), input),
  }),
  z.object({ type: z.literal('ping'), time: z.number() }),
  z.object({ type: z.literal('pong'), time: z.number() }),
])
export type Packet = z.infer<typeof packetSchema>
export type InputBatch = Extract<Packet, { type: 'inputs' }>
export type Snapshot = Extract<Packet, { type: 'snapshot' }>

export function replayInputs(
  snapshot: Snapshot,
  playerId: string,
  pending: PlayerInput[],
): ArenaState {
  const arena = copyArena(snapshot.arena)
  const inputs = { ...snapshot.inputs }
  for (const input of pending) {
    inputs[playerId] = input
    advanceArena(arena, inputs)
  }
  return arena
}
