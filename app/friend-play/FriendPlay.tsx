'use client'

import { useRef, useState } from 'react'
import { buttonVariants } from '@/components/Button/buttonVariants'
import { Arena } from './Arena'
import { useFriendConnection } from './useFriendConnection'
import type { Role } from './sumo'

const fieldClass =
  'mt-2 block h-24 w-full rounded-md border-neutral-300 bg-neutral-50 font-mono text-xs focus:border-red-500 focus:ring-red-500 dark:border-neutral-700 dark:bg-neutral-900'

function SignalOutput({ label, value }: { label: string; value: string }) {
  const field = useRef<HTMLTextAreaElement>(null)
  const [feedback, setFeedback] = useState('')

  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setFeedback('Copied to clipboard.')
    } catch {
      field.current?.focus()
      field.current?.select()
      setFeedback('Text selected. Use your device’s copy shortcut.')
    }
  }

  return (
    <div>
      <label htmlFor="outgoing-signal" className="text-sm font-semibold">
        {label}
      </label>
      <textarea
        id="outgoing-signal"
        className={fieldClass}
        ref={field}
        value={value}
        readOnly
        spellCheck={false}
      />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="button"
          className={buttonVariants({ size: 'sm' })}
          onClick={copy}
        >
          Copy {label.toLowerCase()}
        </button>
        <span
          role="status"
          className="text-xs text-neutral-600 dark:text-neutral-300"
        >
          {feedback}
        </span>
      </div>
    </div>
  )
}

export function FriendPlay() {
  const [role, setRole] = useState<Role>('host')
  const [incoming, setIncoming] = useState('')
  const [delay, setDelay] = useState(0)
  const [predict, setPredict] = useState(true)
  const connection = useFriendConnection(delay)
  const { phase, localSignal, error, rtt, path } = connection
  const isHost = role === 'host'
  const connected = phase === 'connected'
  const playing = connected || phase === 'reconnecting'
  const finished = phase === 'closed' || phase === 'failed'
  const needsSignal =
    (phase === 'idle' && !isHost) || (phase === 'sharing' && isHost)
  const status = {
    idle: 'Ready to set up',
    gathering: 'Gathering network candidates…',
    sharing: isHost ? 'Invite ready' : 'Answer ready',
    connecting: 'Connecting…',
    connected: 'Connected',
    reconnecting: 'Reconnecting…',
    closed: 'Disconnected',
    failed: 'Connection failed',
  }[phase]

  function reset() {
    setIncoming('')
    connection.reset()
  }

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
                className={`size-2 rounded-full ${connected ? 'bg-emerald-500' : finished ? 'bg-red-500' : 'bg-neutral-400'}`}
              />
              {status}
            </span>
            {connected && path && (
              <span
                className="text-neutral-600 dark:text-neutral-300"
                title="WebRTC connection path"
              >
                {path}
              </span>
            )}
            <span
              className="min-w-20 text-right tabular-nums text-neutral-600 dark:text-neutral-300"
              title="Ping round-trip time"
            >
              RTT {rtt === undefined ? '—' : `${rtt} ms`}
            </span>
          </div>
        </div>
        <Arena
          key={`${role}-${playing}`}
          role={role}
          playing={playing}
          connected={connected}
          predict={predict}
          remoteInput={connection.remoteInput}
          sendInputs={connection.sendInputs}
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
            Predict ahead with rollback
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

        {phase === 'idle' && (
          <div
            role="group"
            aria-label="Choose a role"
            className="flex flex-wrap gap-2"
          >
            {(['host', 'guest'] as const).map((choice) => (
              <button
                key={choice}
                type="button"
                aria-pressed={role === choice}
                className={buttonVariants({
                  appearance: role === choice ? 'solid' : 'outline',
                })}
                onClick={() => {
                  if (choice === role) return
                  reset()
                  setRole(choice)
                }}
              >
                {choice === 'host' ? 'Host' : 'Join'}
              </button>
            ))}
          </div>
        )}

        {phase === 'idle' && isHost && (
          <div className="space-y-3">
            <p className="text-sm">
              Create an invite and send it to your friend.
            </p>
            <button
              type="button"
              className={buttonVariants()}
              onClick={() => void connection.start('host', '')}
            >
              Create invite
            </button>
          </div>
        )}

        {phase === 'gathering' && (
          <p className="text-sm">
            Keep this tab open while WebRTC gathers network candidates.
          </p>
        )}

        {phase === 'sharing' && localSignal && (
          <>
            <p className="text-sm">
              {isHost
                ? 'Send the invite to your friend. Ask them to choose Join and send back their answer.'
                : 'Send the answer to your friend so they can connect. Keep this tab open.'}
            </p>
            <SignalOutput
              label={isHost ? 'Invite' : 'Answer'}
              value={localSignal}
            />
          </>
        )}

        {needsSignal && (
          <form
            onSubmit={(event) => {
              event.preventDefault()
              if (isHost) void connection.acceptAnswer(incoming)
              else void connection.start('guest', incoming)
            }}
          >
            <label htmlFor="incoming-signal" className="text-sm font-semibold">
              {isHost ? 'Answer from your friend' : 'Invite from your friend'}
            </label>
            <textarea
              id="incoming-signal"
              className={fieldClass}
              placeholder={
                isHost ? 'Paste the answer here' : 'Paste the invite here'
              }
              spellCheck={false}
              value={incoming}
              onChange={(event) => setIncoming(event.target.value)}
            />
            <button
              type="submit"
              className={buttonVariants({ className: 'mt-3' })}
              disabled={!incoming.trim()}
            >
              {isHost ? 'Connect' : 'Create answer'}
            </button>
          </form>
        )}

        {phase === 'connecting' && (
          <p className="text-sm">
            Waiting for a direct connection to your friend.
          </p>
        )}
        {phase === 'reconnecting' && (
          <p className="text-sm">
            The connection was interrupted. The arena will resume if it comes
            back.
          </p>
        )}
        {finished && (
          <p className="text-sm">
            To play again, start over on both devices and exchange fresh codes.
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-red-700 dark:text-red-300">
            {error}
          </p>
        )}

        {phase !== 'idle' && (
          <button
            type="button"
            className={buttonVariants({ appearance: 'outline', size: 'sm' })}
            onClick={playing ? connection.disconnect : reset}
          >
            {playing ? 'Disconnect' : finished ? 'Start over' : 'Cancel setup'}
          </button>
        )}

        <p className="border-t border-neutral-200 pt-4 text-sm text-neutral-600 dark:border-neutral-700 dark:text-neutral-300">
          The browsers try a direct connection first. A TURN relay can carry the
          match when a direct connection is blocked.
        </p>
      </section>
    </div>
  )
}
