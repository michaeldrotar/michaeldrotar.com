import { picture } from '../data/worlds'
import { $, CALM, setStyle } from './dom'
import {
  current,
  enter,
  holdWhile,
  playClip,
  setTouring,
  step,
  worldOf,
} from './slideshow'
import { play as sound } from './sound'
import { justDrew } from './toys'

// Pointing at a name shows a glimpse of its world next to the pointer, and
// changes nothing until the name is picked.

const RADIUS = 105
const stage = $('.stage')
const names = $('.names')
const glass = $('.peek')
const spot = { x: 0, y: 0, toX: 0, toY: 0, scale: 0, speed: 0 }
let peeking: string | null = null

function stopPeeking() {
  peeking = null
}

function peek(event: PointerEvent) {
  const button = (event.target as Element).closest('button')
  if (!button || event.pointerType !== 'mouse') return stopPeeking()
  const world = worldOf(button)
  if (world === current) return stopPeeking()
  const area = stage.getBoundingClientRect()
  const name = $('b', button).getBoundingClientRect()
  const middle = name.top + name.height / 2
  const besidePointer = event.clientX - area.left + 60
  const besideName = name.right - area.left + 135
  spot.toX =
    Math.min(area.width - 125, Math.max(besideName, besidePointer)) +
    (event.clientX - name.left) * 0.06
  spot.toY = middle - area.top + (event.clientY - middle) * 0.5
  if (peeking === world.id) return
  if (!peeking) Object.assign(spot, { x: spot.toX, y: spot.toY })
  peeking = world.id
  setStyle(glass, { '--pc': world.look.accent })
  glass.innerHTML = picture(world)
  playClip(glass.querySelector('video'))
  spot.scale = Math.min(spot.scale, 0.55)
}

/** Moves the glimpse after the pointer, on a spring. */
export function drawPeek(seconds: number) {
  const follow = Math.min(1, seconds * 13)
  spot.x += (spot.toX - spot.x) * follow
  spot.y += (spot.toY - spot.y) * follow
  spot.speed +=
    (((peeking ? 1 : 0) - spot.scale) * 320 - spot.speed * 22) * seconds
  spot.scale = Math.max(0, spot.scale + spot.speed * seconds)
  const scale = CALM ? Number(!!peeking) : spot.scale
  glass.style.visibility = spot.scale > 0.02 ? 'visible' : 'hidden'
  glass.style.transform = `translate(${spot.x}px, ${spot.y}px) scale(${scale}) rotate(${(spot.toY - spot.y) * 0.12}deg)`
}

/** The new world grows out of its glimpse if there is one, or else out of the pointer. */
function origin(id: string, { clientX, clientY }: MouseEvent) {
  if (peeking === id) {
    const area = stage.getBoundingClientRect()
    return {
      x: spot.x + area.left,
      y: spot.y + area.top,
      radius: RADIUS * Math.min(1, spot.scale),
    }
  }
  // A key press is a click without a place.
  return clientX ? { x: clientX, y: clientY } : undefined
}

export function startNames() {
  holdWhile(() => !!peeking)
  names.addEventListener('click', (event) => {
    const button = (event.target as Element).closest('button')
    if (!button || (event.detail && justDrew())) return
    const world = worldOf(button)
    const from = origin(world.id, event)
    stopPeeking()
    setTouring(false)
    if (world !== current) sound('click')
    enter(world, { from })
    spot.scale = spot.speed = 0
    glass.style.visibility = 'hidden'
  })
  names.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    step(event.key === 'ArrowDown' ? 1 : -1)
  })
  if (!matchMedia('(hover: hover)').matches) return
  names.addEventListener('pointermove', peek)
  names.addEventListener('pointerleave', stopPeeking)
}
