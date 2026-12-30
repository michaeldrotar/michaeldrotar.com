import { $ } from './dom'
import { drawPeek, startNames } from './names'
import { drawParticles } from './particles'
import { startSections } from './sections'
import { startSlideshow, step, toggleMoving, tour } from './slideshow'
import { startSound, toggleSound } from './sound'
import { startToys } from './toys'
import { wiping } from './wipe'

function onKey(event: KeyboardEvent) {
  if (event.metaKey || event.ctrlKey || event.altKey) return
  if (event.key === 'ArrowRight') step(1)
  if (event.key === 'ArrowLeft') step(-1)
  if (event.repeat && event.key !== ' ') return
  if (event.key.toLowerCase() === 'm') toggleSound()
  if (event.key !== ' ' || event.shiftKey) return
  // Space still presses a button, except the name of the world that is already open.
  const focused = document.activeElement
  if (focused?.closest('button') && !focused.matches('.names .on')) return
  event.preventDefault()
  if (!event.repeat) toggleMoving()
}

const PAD_BUTTONS: [number, () => void][] = [
  [0, () => $('#visit').click()],
  [12, () => step(-1)],
  [13, () => step(1)],
  [14, () => step(-1)],
  [15, () => step(1)],
]
const held = new Set<number>()
let hasPad = false

function readPads() {
  const pads = navigator.getGamepads()
  for (const [button, press] of PAD_BUTTONS) {
    const down = pads.some((pad) => pad?.buttons[button]?.pressed)
    if (down && !held.has(button)) press()
    if (down) held.add(button)
    else held.delete(button)
  }
}

let last = 0
function tick(now: number) {
  requestAnimationFrame(tick)
  const seconds = Math.min(0.05, (now - last) / 1000)
  last = now
  if (hasPad) readPads()
  tour(seconds)
  if (wiping()) return
  drawPeek(seconds)
  drawParticles(seconds)
}

startToys()
startNames()
startSlideshow()
startSound()
startSections()
addEventListener('keydown', onKey)
addEventListener('gamepadconnected', () => {
  hasPad = true
})
requestAnimationFrame(tick)
