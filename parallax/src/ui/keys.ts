import { PANELS } from '../phases'
import { app, redraw, show, toggleSky } from './app'
import { hasSaved, spendSaved } from './saved'
import { skyKey } from './skyview'

const awake = () => app.game.s.phase > 1 || (app.game.s.count.hits ?? 0) >= 2

/** One key for every place in the interface. The guide lists them. */
export const HOTKEYS: { code: string; key: string; name: string; on: () => boolean; go: () => void }[] = [
  { code: 'KeyE', key: 'E', name: 'Sky', on: () => app.game.conOpen('Lyr') || app.game.s.phase > 1, go: toggleSky },
  { code: 'KeyR', key: 'R', name: 'Panel', on: () => !!PANELS[app.game.s.phase], go: () => { show('panel'); if (app.view === 'panel') focusFirst('.panel .body') } },
  { code: 'KeyT', key: 'T', name: 'Spend saved time', on: hasSaved, go: () => { app.away = null; spendSaved() } },
  { code: 'KeyP', key: 'P', name: 'Star powers', on: () => app.game.forks().length > 0, go: () => show('build') },
  { code: 'KeyC', key: 'C', name: 'Comets', on: () => app.game.s.comet.n > 0, go: () => show('comet') },
  { code: 'KeyJ', key: 'J', name: 'Journal', on: awake, go: () => show('journal') },
  { code: 'KeyM', key: 'M', name: 'Dream', on: () => app.game.s.cycle > 1, go: () => show('dream') },
  { code: 'KeyO', key: 'O', name: 'Settings', on: awake, go: () => show('settings') },
  { code: 'KeyH', key: 'H', name: 'Guide', on: awake, go: () => show('guide') },
]

/** Keys that every control of the interface answers to. */
export const CONTROLS = 'button:not(:disabled), a[href], input, select, textarea, [tabindex="0"]'

function focusFirst(root: string) {
  // Once it has been drawn.
  setTimeout(() => (document.querySelector(root)?.querySelector(CONTROLS) as HTMLElement | null)?.focus(), 50)
}

const WAY: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }

/** Move the focus to the nearest control that way. */
function step(root: Element, [dx, dy]: [number, number]) {
  const all = [...root.querySelectorAll<HTMLElement>(CONTROLS)].filter((e) => e.getClientRects().length)
  const from = all.find((e) => e === document.activeElement)
  if (!from) return (all.find((e) => !e.closest('header')) ?? all[0])?.focus()
  const a = from.getBoundingClientRect()
  let best: HTMLElement | null = null
  let low = Infinity
  for (const e of all) {
    if (e === from) continue
    const b = e.getBoundingClientRect()
    const x = (b.left + b.right - a.left - a.right) / 2
    const y = (b.top + b.bottom - a.top - a.bottom) / 2
    const along = x * dx + y * dy
    // Controls that overlap across the way count as straight ahead.
    const aside = dx ? Math.max(0, Math.max(a.top, b.top) - Math.min(a.bottom, b.bottom)) + Math.abs(y) * 0.3 : Math.max(0, Math.max(a.left, b.left) - Math.min(a.right, b.right)) + Math.abs(x) * 0.3
    if (along < 4) continue
    const cost = along + aside * 2.5
    if (cost < low) {
      low = cost
      best = e
    }
  }
  if (!best) return void ([root, ...root.querySelectorAll('.body')].forEach((e) => e.scrollBy(0, dy * 140)))
  best.focus()
  best.scrollIntoView({ block: 'nearest' })
}

/** Returns true if the key was used. */
export function press(e: KeyboardEvent): boolean {
  const el = e.target as HTMLElement
  const typing = el instanceof HTMLTextAreaElement
  const modal = document.querySelector('.modal')
  const focused = el !== document.body && el.matches?.(':focus-visible')
  if (e.code === 'Escape') {
    if (typing) return el.blur(), true
    if (app.away) return (app.away = null), redraw(), true
    if (modal) return show(null), true
    if (focused) return el.blur(), true
    if (app.sky) return skyKey(e) || (toggleSky(), true)
    if (app.view) return show(null), true
    return app.host.key(e.code, true)
  }
  if (typing || app.hush) return false
  const hot = HOTKEYS.find((h) => h.code === e.code)
  if (hot && hot.on() && (!app.away || hot.key === 'T')) {
    if (!e.repeat) hot.go()
    return true
  }
  const way = WAY[e.code]
  const sideways = way && way[0] !== 0 && el instanceof HTMLInputElement && el.type === 'range'
  if (modal || (focused && el.closest('.panel, .sky-card, .chart, .haul'))) {
    if (way && !sideways && !(el instanceof HTMLSelectElement)) return step(modal ?? el.closest('.panel, .sky-card, .chart, .haul')!, way), true
    if (e.code === 'Enter' && modal && !focused) return modal.querySelector<HTMLElement>('.btn.main')?.click(), true
    // The scene goes on beside an open panel, and letters still steer it.
    return !modal && !app.sky && e.code.startsWith('Key') && app.host.key(e.code, true)
  }
  // A focused button takes its own Enter and Space.
  if (focused && (e.code === 'Enter' || e.code === 'Space')) return false
  if (app.sky) return skyKey(e)
  return app.host.key(e.code, true)
}
