import { randomUUID } from 'node:crypto'
import { sql } from '@vercel/postgres'
import { z } from 'zod'
import { roomCapacity, signalLimit } from '../../../friend-play/room'
import type { Member, RoomResponse, Signal } from '../../../friend-play/room'

type Lease = Member & { token: string; seen: number }
type RoomState = { members: Lease[]; signals: (Signal & { to: string })[] }

const leaseMs = 45_000
const roomKey = `sumo-v1:${process.env.NODE_ENV === 'production' && process.env.VERCEL_ENV === 'production' ? 'production' : process.env.VERCEL_URL ?? 'local'}`
const credentials = z.object({ token: z.uuid() })
const requestSchema = z.discriminatedUnion('action', [
  credentials.extend({ action: z.literal('join') }),
  credentials.extend({
    action: z.literal('poll'),
    ready: z.array(z.uuid()).max(roomCapacity),
  }),
  credentials.extend({ action: z.literal('leave') }),
  credentials.extend({
    action: z.literal('signal'),
    hostId: z.uuid(),
    to: z.uuid(),
    sdp: z.string().startsWith('v=0').max(signalLimit),
  }),
])

let setup: Promise<unknown> | undefined
function prepareRoom() {
  return (setup ??= (async () => {
    await sql`
      CREATE TABLE IF NOT EXISTS friend_play_rooms (
        room_key text PRIMARY KEY,
        version bigint NOT NULL DEFAULT 0,
        state jsonb NOT NULL DEFAULT '{"members":[],"signals":[]}'::jsonb
      )
    `
    await sql`
      INSERT INTO friend_play_rooms (room_key) VALUES (${roomKey})
      ON CONFLICT DO NOTHING
    `
  })().catch((error) => {
    setup = undefined
    throw error
  }))
}

function publicMember({ id, seat }: Lease): Member {
  return { id, seat }
}

function changeRoom(
  state: RoomState,
  request: z.infer<typeof requestSchema>,
  now: number,
): RoomResponse {
  const previousHost = state.members[0]?.id
  state.members = state.members.filter(
    (member) =>
      now - member.seen < leaseMs &&
      !(request.action === 'leave' && member.token === request.token),
  )
  const active = new Set(state.members.map(({ id }) => id))
  state.signals =
    state.members[0]?.id === previousHost
      ? state.signals.filter(
          ({ from, to }) => active.has(from) && active.has(to),
        )
      : []

  if (request.action === 'leave') return { status: 'left' }

  let self = state.members.find(({ token }) => token === request.token)
  if (!self && request.action === 'join') {
    if (state.members.length >= roomCapacity) return { status: 'full' }
    const taken = new Set(state.members.map(({ seat }) => seat))
    let seat = 0
    while (taken.has(seat)) seat++
    self = { id: randomUUID(), token: request.token, seat, seen: now }
    state.members.push(self)
  }
  if (!self) return { status: 'expired' }
  self.seen = now
  const hostId = state.members[0].id
  if (request.action === 'poll') {
    const ready = new Set(request.ready)
    // The host keeps leases alive for peers it hears from over WebRTC.
    if (self.id === hostId) {
      for (const member of state.members) {
        if (ready.has(member.id)) member.seen = now
      }
    }
    state.signals = state.signals.filter(
      ({ from, to }) =>
        !(to === self.id && ready.has(from)) &&
        !(self.id === hostId && from === hostId && ready.has(to)),
    )
  }

  if (
    request.action === 'signal' &&
    request.hostId === hostId &&
    request.to !== self.id &&
    (self.id === hostId || request.to === hostId) &&
    active.has(request.to)
  ) {
    state.signals = state.signals.filter(
      ({ from, to }) => from !== self.id || to !== request.to,
    )
    state.signals.push({ from: self.id, to: request.to, sdp: request.sdp })
  }

  return {
    self: publicMember(self),
    hostId,
    members: state.members.map(publicMember),
    signals: state.signals
      .filter(({ to }) => to === self.id)
      .map(({ from, sdp }) => ({ from, sdp })),
  }
}

export async function POST(request: Request) {
  const origin = request.headers.get('origin')
  if (
    request.headers.get('sec-fetch-site') === 'cross-site' ||
    (origin &&
      origin !== new URL(request.url).origin &&
      origin !== `https://${request.headers.get('host')}` &&
      origin !== `http://${request.headers.get('host')}`)
  ) {
    return new Response(null, { status: 403 })
  }
  try {
    const body = await request.text()
    if (body.length > signalLimit * 2)
      return new Response(null, { status: 413 })
    const parsed = requestSchema.safeParse(JSON.parse(body))
    if (!parsed.success) return new Response(null, { status: 400 })

    await prepareRoom()
    // Serialize updates across function instances, including simultaneous joins.
    for (let attempt = 0; attempt < 10; attempt++) {
      const { rows } = await sql<{ version: string; state: RoomState }>`
        SELECT version, state FROM friend_play_rooms WHERE room_key = ${roomKey}
      `
      const { version, state } = rows[0]
      const response = changeRoom(state, parsed.data, Date.now())
      const result = await sql`
        UPDATE friend_play_rooms SET state = ${JSON.stringify(state)}::jsonb,
          version = version + 1
        WHERE room_key = ${roomKey} AND version = ${version}
      `
      if (result.rowCount) return Response.json(response)
    }
  } catch (error) {
    if (error instanceof SyntaxError) return new Response(null, { status: 400 })
    console.error('Friend Play room unavailable', (error as Error).name)
  }
  return new Response(null, { status: 503 })
}
