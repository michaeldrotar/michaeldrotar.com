import type { Metadata } from 'next'
import { FriendPlay } from './FriendPlay'

export const metadata: Metadata = {
  title: 'Friend Play',
  description: 'A drop-in multiplayer sumo game.',
}

export default function FriendPlayPage() {
  return (
    <main className="mx-auto max-w-7xl px-6 pb-12">
      <hgroup className="mb-8">
        <h1 className="text-4xl font-bold tracking-tight">Friend Play</h1>
        <p className="mt-2 text-neutral-600 dark:text-neutral-300">
          Push your friends off the platform. Open this page to join the arena.
          No accounts required.
        </p>
      </hgroup>
      <FriendPlay />
    </main>
  )
}
