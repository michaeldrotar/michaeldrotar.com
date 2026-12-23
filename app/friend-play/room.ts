export const roomCapacity = 4
export const signalLimit = 24_000

export type Member = { id: string; seat: number }
export type Signal = { from: string } & ({ sdp: string } | { relay: true })
export type Room = {
  self: Member
  hostId: string
  members: Member[]
  signals: Signal[]
}
export type RoomResponse = Room | { status: 'full' | 'expired' | 'left' }
