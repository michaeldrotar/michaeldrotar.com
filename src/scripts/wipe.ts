import { $$, CALM } from './dom'

// The page changes all at once: inside a circle that bursts out of the pointer,
// or behind two folds of the logo's ribbon when there's no pointer.
// The page's edge and the folds are the same kind of animation on the same clock,
// so they can't drift apart.

export interface Circle {
  x: number
  y: number
  radius?: number
}

/** Eases in, then holds its speed to the end. */
const PACE = 'cubic-bezier(.4, .06, .72, .72)'

const root = document.documentElement
const folds = $$('.fold')
let latest = 0

export const canWipe = !CALM && 'startViewTransition' in document
export const wiping = () => root.classList.contains('wipe')

function tidy() {
  root.classList.remove('wipe')
  for (const fold of folds) fold.style.cssText = ''
}

/** Runs `change`, and shows what it did behind a moving edge. */
export function wipe(
  change: () => void,
  color: string,
  { from, back = false }: { from?: Circle | undefined; back?: boolean },
  done: () => void,
) {
  const mine = ++latest
  tidy()
  if (!canWipe || document.hidden) {
    change()
    return done()
  }
  root.classList.add('wipe')
  const transition = document.startViewTransition(() => {
    change()
    if (from || mine !== latest) return
    folds.forEach((fold, i) => {
      const shade = i ? `color-mix(in srgb, ${color} 48%, #100408)` : color
      fold.style.cssText = `display: block; background: ${shade}; view-transition-name: fold${i}`
    })
  })
  const move = (what: string, start: string, end: string) =>
    root.animate(
      { clipPath: [start, end] },
      {
        duration: from ? 750 : 1000,
        easing: PACE,
        fill: 'both',
        pseudoElement: `::view-transition-new(${what})`,
      },
    )
  transition.ready
    .then(() => (from ? burstOpen(from, move) : unroll(back, move)))
    .catch(() => {}) // a newer change took over
  transition.finished
    .catch(() => {})
    .then(() => {
      if (mine !== latest) return
      tidy()
      done()
    })
}

type Move = (what: string, start: string, end: string) => void

function burstOpen({ x, y, radius = 0 }: Circle, move: Move) {
  const farthest = Math.hypot(
    Math.max(x, root.clientWidth - x),
    Math.max(y, innerHeight - y),
  )
  const circle = (size: number) => `circle(${size}px at ${x}px ${y}px)`
  move('root', circle(radius), circle(farthest + 2))
}

function unroll(back: boolean, move: Move) {
  const width = root.clientWidth
  const slant = innerHeight * 0.375
  const fold = Math.max(70, width * 0.1)
  const far = width + slant * 3
  const strip = (left: number, right: number) =>
    `polygon(${left}px 0, ${right}px 0, ${right + slant}px 100%, ${left + slant}px 100%)`
  const start = back ? width + fold * 1.55 : -slant - fold * 1.55
  const end = back ? -slant - fold * 0.35 : width + fold * 0.35

  if (back) move('root', strip(start, far + width), strip(end, far + width))
  else move('root', strip(-far, start), strip(-far, end))
  for (const [i, offset] of (back ? [-1.5, -0.68] : [0.5, -0.32]).entries()) {
    const at = (edge: number) =>
      strip(edge + offset * fold, edge + (offset + 1) * fold)
    move(`fold${i}`, at(start), at(end))
  }
}
