import { useState } from 'react'
import { FaCheck, FaPen } from 'react-icons/fa'
import { seatColors } from './colors'
import { maxNameLength, playerName } from './names'
import type { Fighter } from './sumo'

export function Scoreboard({
  fighters,
  playerId,
  name,
  onRename,
}: {
  fighters: Pick<Fighter, 'id' | 'name' | 'seat' | 'score'>[]
  playerId?: string
  name: string
  onRename: (name: string) => void
}) {
  return (
    <ul
      aria-label="Scoreboard"
      className="absolute left-3 top-3 z-20 w-56 rounded-xl bg-neutral-900/80 p-1.5 text-sm shadow-lg ring-1 ring-white/10 backdrop-blur sm:left-5 sm:top-5 sm:text-base landscape:w-[clamp(11rem,50vw-40vh-1.5rem,16rem)]"
    >
      {fighters.map(({ id, name: fighterName, seat, score }) => {
        const own = id === playerId
        const points = Math.round(score * 10) / 10
        return (
          <li key={id} className="flex min-h-8 items-center gap-2 px-1.5">
            <span
              aria-hidden="true"
              className={`size-4 shrink-0 rounded ${seatColors[seat]} ${own ? 'ring-2 ring-white' : ''}`}
            />
            {own ? (
              <NameEditor name={name} onRename={onRename} />
            ) : (
              <span className="min-w-0 flex-1 truncate">
                {fighterName ?? `Player ${seat + 1}`}
              </span>
            )}
            <span className="min-w-5 text-right text-lg font-black tabular-nums">
              {points}
              <span className="sr-only">
                {points === 1 ? ' point' : ' points'}
              </span>
            </span>
          </li>
        )
      })}
    </ul>
  )
}

function NameEditor({
  name,
  onRename,
}: {
  name: string
  onRename: (name: string) => void
}) {
  const [draft, setDraft] = useState<string>()
  const [invalid, setInvalid] = useState(false)

  function edit(next?: string) {
    setDraft(next)
    setInvalid(false)
  }

  function save() {
    const next = playerName.safeParse(draft)
    if (next.success) {
      onRename(next.data)
      edit()
    }
    return next.success
  }

  if (draft === undefined)
    return (
      <button
        type="button"
        aria-label={`Change your name, ${name}`}
        className="flex min-h-9 min-w-0 flex-1 items-center gap-2 rounded-md text-left font-bold hover:text-neutral-300"
        onClick={() => edit(name)}
      >
        <span className="truncate">{name}</span>
        <FaPen aria-hidden="true" className="size-3 shrink-0 opacity-60" />
      </button>
    )

  return (
    <form
      className="flex min-w-0 flex-1 flex-wrap items-center"
      onSubmit={(event) => {
        event.preventDefault()
        setInvalid(!save())
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') edit()
      }}
    >
      <input
        aria-label="Your name"
        aria-invalid={invalid}
        aria-describedby={invalid ? 'name-error' : undefined}
        className="h-9 min-w-0 flex-1 rounded-md border-white/20 bg-neutral-950 px-2 text-base"
        autoFocus
        autoComplete="off"
        value={draft}
        maxLength={maxNameLength}
        onChange={(event) => edit(event.target.value)}
        onBlur={save}
      />
      <button
        type="submit"
        aria-label="Save name"
        className="grid size-9 shrink-0 place-items-center rounded-md hover:bg-white/10"
      >
        <FaCheck aria-hidden="true" />
      </button>
      {invalid && (
        <p id="name-error" role="alert" className="w-full py-1 text-sm">
          Use 1 to {maxNameLength} characters.
        </p>
      )}
    </form>
  )
}
