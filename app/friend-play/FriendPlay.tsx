'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { FaBars, FaTimes } from 'react-icons/fa'
import { buttonVariants } from '@/components/Button/buttonVariants'
import { Arena } from './Arena'
import { playerName, randomName } from './names'
import { dashChargeSeconds } from './sumo'
import { useFriendConnection } from './useFriendConnection'

export function FriendPlay() {
  const [delay, setDelay] = useState(0)
  const [predict, setPredict] = useState(true)
  const [name, setName] = useState('')
  const menu = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    let saved: string | null = null
    try {
      saved = sessionStorage.getItem('friend-play-name')
    } catch {}
    setName(playerName.safeParse(saved).data ?? randomName())
  }, [])
  const connection = useFriendConnection(delay)
  const { status, self, hostId, rtt, path, canJoin } = connection
  const active = status === 'hosting' || status === 'connected'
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

  function rename(next: string) {
    setName(next)
    try {
      sessionStorage.setItem('friend-play-name', next)
    } catch {}
  }

  return (
    <>
      <Arena
        key={`${hostId}-${self?.id}`}
        connection={connection}
        predict={predict}
        name={name}
        onRename={rename}
      />

      <div className="absolute right-3 top-3 z-20 flex flex-col-reverse items-end gap-2 sm:right-5 sm:top-5 sm:flex-row sm:items-center">
        <span
          role="status"
          className="flex max-w-28 items-center gap-2 text-xs font-medium text-neutral-300 sm:max-w-none sm:text-sm"
        >
          <span
            aria-hidden="true"
            className={`size-2 shrink-0 rounded-full ${active ? 'bg-emerald-500' : status === 'failed' ? 'bg-red-500' : 'bg-neutral-400'}`}
          />
          {statusText}
        </span>
        <button
          type="button"
          aria-label="Open menu"
          aria-haspopup="dialog"
          className="grid size-11 place-items-center rounded-xl bg-neutral-900/80 shadow-lg ring-1 ring-white/10 backdrop-blur hover:bg-neutral-800"
          onClick={() => menu.current?.showModal()}
        >
          <FaBars aria-hidden="true" />
        </button>
      </div>

      <dialog
        ref={menu}
        aria-labelledby="menu-title"
        className="w-[min(26rem,calc(100vw-1.5rem))] rounded-2xl bg-neutral-900 p-0 text-white shadow-2xl ring-1 ring-white/10 backdrop:bg-black/60"
        // Move focus off the menu button so Space dashes instead of reopening it.
        onClose={() => document.getElementById('arena')?.focus()}
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close()
        }}
      >
        <div className="space-y-5 p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 id="menu-title" className="text-2xl font-black">
              Friend Play
            </h2>
            <button
              type="button"
              aria-label="Close menu"
              className="grid size-11 place-items-center rounded-xl hover:bg-white/10"
              onClick={() => menu.current?.close()}
            >
              <FaTimes aria-hidden="true" />
            </button>
          </div>

          <ul className="list-disc space-y-1.5 pl-5 text-sm text-neutral-300">
            <li>
              Knock players off the platform to score. If several of you drove
              the hit, the point is split by impact.
            </li>
            <li>
              Hold dash to brace, then release with a direction to burst. Let go
              near {dashChargeSeconds} seconds for a perfect charge.
            </li>
            <li>
              After a fall, your block stays anchored until its countdown ends.
            </li>
            <li>Send this page to friends. Everyone joins the same arena.</li>
          </ul>

          <div className="space-y-3 border-t border-white/10 pt-4 text-sm font-medium">
            {status === 'connected' && (
              <p className="flex justify-between gap-2 tabular-nums">
                <span>Connection</span>
                <span title="Slowest connected peer round-trip time">
                  {path && `${path} · `}
                  {rtt === undefined ? '—' : `${rtt} ms`}
                </span>
              </p>
            )}
            <label htmlFor="network-delay" className="flex justify-between">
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
              className="w-full accent-red-500"
            />
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={predict}
                onChange={(event) => setPredict(event.currentTarget.checked)}
                className="rounded border-neutral-600 bg-transparent text-red-500 focus:ring-red-500"
              />
              Predict guest input
            </label>
          </div>

          <div className="flex gap-3 border-t border-white/10 pt-5">
            {!canJoin && (
              <button
                type="button"
                className={buttonVariants({ appearance: 'outline' })}
                onClick={() => {
                  connection.leave()
                  menu.current?.close()
                }}
              >
                Leave arena
              </button>
            )}
            <Link href="/" className={buttonVariants({ appearance: 'ghost' })}>
              Exit to site
            </Link>
          </div>
        </div>
      </dialog>
    </>
  )
}
