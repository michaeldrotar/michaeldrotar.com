import type { ComponentChildren } from 'preact'
import { useEffect, useRef } from 'preact/hooks'
import type { RGB } from '../gfx/gfx'
import { rgbCss } from '../gfx/gfx'

/** Press and hold to repeat, for anything a player will want many of. */
export function Button({ onClick, disabled, children, title, kind = '', repeat, label, on }: {
  onClick: () => void
  disabled?: boolean
  children: ComponentChildren
  title?: string
  kind?: '' | 'main' | 'quiet' | 'warn'
  repeat?: boolean
  label?: string
  /** For a button that switches something on and off. */
  on?: boolean
}) {
  const timer = useRef(0)
  const fn = useRef(onClick)
  fn.current = onClick
  const stop = () => clearTimeout(timer.current)
  useEffect(() => stop, [])
  useEffect(() => { if (disabled) stop() }, [disabled])
  const start = () => {
    if (!repeat) return
    let wait = 380
    const again = () => {
      fn.current()
      wait = Math.max(45, wait * 0.8)
      timer.current = window.setTimeout(again, wait)
    }
    timer.current = window.setTimeout(again, wait)
  }
  return (
    <button type="button" class={`btn ${kind}`} disabled={disabled} title={title} aria-label={label} aria-pressed={on} onClick={onClick} onPointerDown={start} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}>
      {children}
    </button>
  )
}

export function Bar({ value, tint, label }: { value: number; tint?: RGB; label?: string }) {
  return (
    <div class="bar" role="progressbar" aria-label={label} aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100}>
      <i style={{ width: `${Math.min(1, Math.max(0, value)) * 100}%`, background: tint ? rgbCss(tint) : undefined }} />
    </div>
  )
}

/** A named number in a row. */
export function Stat({ label, value, hint }: { label: string; value: ComponentChildren; hint?: string }) {
  return (
    <div class="stat" title={hint}>
      <span>{label}</span>
      <b>{value}</b>
    </div>
  )
}

export function Slider({ value, min = 0, max = 1, step = 0.01, onInput, label }: { value: number; min?: number; max?: number; step?: number; onInput: (v: number) => void; label: string }) {
  return <input type="range" class="slider" aria-label={label} value={value} min={min} max={max} step={step} onInput={(e) => onInput(+(e.target as HTMLInputElement).value)} />
}

export function Section({ title, aside, children }: { title: string; aside?: ComponentChildren; children: ComponentChildren }) {
  return (
    <section class="sec">
      <header>
        <h3>{title}</h3>
        {aside && <span class="aside">{aside}</span>}
      </header>
      {children}
    </section>
  )
}
