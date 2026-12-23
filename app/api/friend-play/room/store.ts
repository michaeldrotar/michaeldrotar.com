import { sql } from '@vercel/postgres'
import type { Member, Signal } from '../../../friend-play/room'

export type Lease = Member & { token: string; seen: number }
export type RoomState = {
  members: Lease[]
  signals: (Signal & { to: string })[]
}

export const leaseMs = 45_000
export const roomKey = `sumo-v1:${process.env.NODE_ENV === 'production' && process.env.VERCEL_ENV === 'production' ? 'production' : process.env.VERCEL_URL ?? 'local'}`

export function matchesOrigin(request: Request, origin: string) {
  const host = request.headers.get('host')
  if (
    origin === new URL(request.url).origin ||
    origin === `https://${host}` ||
    origin === `http://${host}`
  )
    return true
  if (process.env.NODE_ENV !== 'development') return false
  if (request.headers.get('sec-fetch-site') === 'same-origin') return true
  // Vercel's development proxy replaces the host and port behind the upgrade.
  return /^http:\/\/(?:127\.0\.0\.1|localhost|\[::1\]):\d+$/.test(origin)
}

export async function readRoom() {
  const { rows } = await sql<{ version: string; state: RoomState }>`
    SELECT version, state FROM friend_play_rooms WHERE room_key = ${roomKey}
  `
  return rows[0]
}
