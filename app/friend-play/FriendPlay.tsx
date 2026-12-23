'use client'

import { useState } from 'react'
import { buttonVariants } from '@/components/Button/buttonVariants'
import { Arena } from './Arena'
import { roomCapacity } from './room'
import { useFriendConnection } from './useFriendConnection'

export function FriendPlay() {
  const [delay, setDelay] = useState(0)
  const [predict, setPredict] = useState(true)
  const connection = useFriendConnection(delay)
  const { status, self, hostId, players, rtt, path, failure } = connection
  const active = status === 'hosting' || status === 'connected'
  const canJoin = status === 'left' || status === 'failed'
  const statusText = {
    joining: 'Joining…',
    hosting: 'Waiting for players',
    connecting: 'Connecting…',
    connected: 'Connected',
    full: 'Arena full',
    retrying: 'Reconnecting…',
    failed: 'Connection failed',
    left: 'Left arena',
  }[status]

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(20rem,1fr)]">
      <section
        aria-labelledby="arena-title"
        className="min-w-0 rounded-lg border border-neutral-200 p-4 dark:border-neutral-700 sm:p-6"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 id="arena-title" className="text-2xl font-bold">
            Sumo arena
          </h2>
          <div className="flex flex-wrap items-center gap-3 text-xs font-medium">
            <span
              role="status"
              className="inline-flex items-center gap-2 rounded-full bg-neutral-100 px-3 py-1 dark:bg-neutral-700"
            >
              <span
                aria-hidden="true"
                className={`size-2 rounded-full ${active ? 'bg-emerald-500' : status === 'failed' ? 'bg-red-500' : 'bg-neutral-400'}`}
              />
              {statusText}
            </span>
            {players > 0 && (
              <span>
                {players}/{roomCapacity} players
              </span>
            )}
          </div>
        </div>

        <Arena
          key={`${hostId}-${self?.id}`}
          connection={connection}
          predict={predict}
        />

        <div className="mt-5 border-t border-neutral-200 pt-4 dark:border-neutral-700">
          <label
            htmlFor="network-delay"
            className="flex justify-between gap-2 text-sm font-medium"
          >
            Simulated outgoing delay{' '}
            <span className="tabular-nums">{delay} ms</span>
          </label>
          <input
            id="network-delay"
            type="range"
            min={0}
            max={250}
            step={25}
            value={delay}
            aria-valuetext={`${delay} milliseconds`}
            onChange={(event) => setDelay(event.currentTarget.valueAsNumber)}
            className="mt-2 w-full accent-red-500 sm:max-w-64"
          />
          <label className="mt-3 flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={predict}
              onChange={(event) => setPredict(event.currentTarget.checked)}
              className="rounded border-neutral-300 text-red-500 focus:ring-red-500 dark:border-neutral-600"
            />
            Predict guest input
          </label>
        </div>
      </section>

      <section
        aria-labelledby="connection-title"
        className="space-y-4 rounded-lg border border-neutral-200 p-4 dark:border-neutral-700 sm:p-6"
      >
        <h2 id="connection-title" className="text-2xl font-bold">
          Connection
        </h2>
        <p className="text-sm">
          {status === 'full'
            ? 'This arena has four players. You’ll join automatically when a place opens.'
            : status === 'failed'
              ? failure ?? 'Couldn’t connect to the arena. Try joining again.'
              : 'Send this page to friends to play together. Everyone joins the same arena.'}
        </p>
        {status === 'connected' && (
          <p className="text-sm tabular-nums text-neutral-600 dark:text-neutral-300">
            {path && <span className="mr-3">{path}</span>}
            <span title="Slowest connected peer round-trip time">
              RTT {rtt === undefined ? '—' : `${rtt} ms`}
            </span>
          </p>
        )}
        <button
          type="button"
          className={buttonVariants({ appearance: 'outline', size: 'sm' })}
          onClick={canJoin ? connection.join : connection.leave}
        >
          {canJoin ? 'Join arena' : 'Leave arena'}
        </button>
        <p className="border-t border-neutral-200 pt-4 text-sm text-neutral-600 dark:border-neutral-700 dark:text-neutral-300">
          When you fall, your block returns to a clear spot and stays anchored
          until your countdown ends.
        </p>
      </section>
    </div>
  )
}
