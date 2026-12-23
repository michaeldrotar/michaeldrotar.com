import type { Metadata } from 'next'
import { FriendPlay } from './FriendPlay'

export const metadata: Metadata = {
  title: 'Friend Play',
  description: 'A drop-in multiplayer sumo game.',
}

export default function FriendPlayPage() {
  return (
    <main
      data-immersive
      className="dark fixed inset-0 overflow-hidden bg-neutral-950 text-white [color-scheme:dark]"
    >
      <h1 className="sr-only">Friend Play</h1>
      <FriendPlay />
    </main>
  )
}
