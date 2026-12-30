import { toyIcon } from '../data/icons'
import { toyStyle, WORLDS, type World } from '../data/worlds'
import { $, $$, CALM, center, random, setStyle } from './dom'
import { burst, GAP, trail } from './particles'
import {
  current,
  enter,
  holdWhile,
  linger,
  onShow,
  setTouring,
  worldOf,
} from './slideshow'
import { play as sound, poke } from './sound'

// Every world has one thing to catch, and does something when it's poked or drawn on.

const site = $('.site')
const stage = $('.stage')
const token = $('.token')
const slots = $('.slots')
const caught = new Set<World>()

/** A place in the window, as a place on the stage. */
const onStage = (x: number, y: number) => {
  const { left, top } = stage.getBoundingClientRect()
  return [x - left, y - top] as const
}

function hint() {
  const { kind } = current.toy
  const count = `${caught.size} of ${WORLDS.length} caught.`
  if (caught.size === WORLDS.length)
    return 'You caught them all. Thanks for looking around.'
  if (caught.has(current)) return `${count} There’s one in every world.`
  if (caught.size) return `${count} This world has a ${kind}.`
  return `Catch the ${kind}. There’s something in every world.`
}

function drawTray() {
  for (const slot of $$('button', slots)) {
    const world = worldOf(slot)
    slot.ariaCurrent = `${world === current}`
    slot.ariaLabel = `${world.name}: ${world.toy.kind}, ${caught.has(world) ? 'caught' : 'not caught yet'}`
  }
  $('#hint').textContent = hint()
}

function drawToken() {
  const { kind } = current.toy
  token.hidden = caught.has(current)
  token.innerHTML = `${toyIcon(kind)}<span class="sr">Catch the ${kind}</span>`
  setStyle(token, toyStyle(current))
}

// Catching

function grab({ byKey = false } = {}) {
  if (token.hidden) return
  const world = current
  const from = center(token)
  const slot = $(`[data-id=${world.id}]`, slots)
  const to = center(slot)
  burst(world, ...onStage(from.x, from.y), 34)
  caught.add(world)
  sound('caught', caught.size)
  token.hidden = true
  linger()
  drawTray()
  $('.found').textContent = `${caught.size} of ${WORLDS.length} caught.`
  if (byKey) slot.focus({ preventScroll: true })

  const land = () => {
    slot.classList.add('full')
    if (caught.size === WORLDS.length) celebrate()
  }
  if (CALM) return land()
  const flyer = document.createElement('div')
  flyer.className = 'flyer'
  flyer.innerHTML = toyIcon(world.toy.kind)
  site.append(flyer)
  const top = Math.min(from.y, to.y) - 70
  flyer
    .animate(
      [
        { transform: `translate(${from.x}px, ${from.y}px) scale(1)` },
        {
          transform: `translate(${(from.x + to.x) / 2}px, ${top}px) scale(1.7) rotate(-160deg)`,
          offset: 0.45,
        },
        {
          transform: `translate(${to.x}px, ${to.y}px) scale(.75) rotate(-360deg)`,
        },
      ],
      { duration: 750, easing: 'cubic-bezier(.4, 0, .4, 1)' },
    )
    .finished.catch(() => {})
    .then(() => {
      flyer.remove()
      land()
    })
}

function celebrate() {
  site.classList.add('party')
  setTimeout(() => site.classList.remove('party'), 3000)
  sound('all')
  if (CALM) return
  const { clientWidth: width, clientHeight: height } = stage
  sweepRibbons(width, height)
  WORLDS.forEach((world, i) =>
    setTimeout(
      () =>
        burst(world, random(0.2, 0.9) * width, random(0.15, 0.8) * height, 26),
      500 + i * 170,
    ),
  )
}

/** A ribbon in every world's color crosses the stage. */
function sweepRibbons(width: number, height: number) {
  const slant = height * 0.375
  const wide = width * 0.1
  $$('.band', stage).forEach((band, i) => {
    band.style.cssText = `width: ${wide + slant}px; background: ${WORLDS[i]!.look.accent}; clip-path: polygon(0 0, ${wide}px 0, ${wide + slant}px 100%, ${slant}px 100%); z-index: ${20 - i}`
    const behind = (i * 0.82 - 0.5) * wide
    band.animate(
      {
        transform: [
          `translateX(${-slant - wide * 2 - behind}px)`,
          `translateX(${width + wide * 8 - behind}px)`,
        ],
        visibility: ['visible', 'visible'],
      },
      { duration: 2100, easing: 'cubic-bezier(.5, .05, .4, 1)' },
    )
  })
}

// Drawing

interface Drag {
  pointer: number
  /** The last mark, and the last place the pointer was. */
  x: number
  y: number
  lastX: number
  lastY: number
  marks: number
}
let drag: Drag | null = null
let drew = false

/** Whether the press that just ended was a drag. One that starts on a name draws, and doesn't pick it. */
export const justDrew = () => drew

/** Catches it if the pointer's last move passed through it, however fast it went. */
function catchOnTheWay({ lastX, lastY }: Drag, x: number, y: number) {
  if (token.hidden) return
  const middle = center(token)
  const [tokenX, tokenY] = onStage(middle.x, middle.y)
  const [dx, dy] = [x - lastX, y - lastY]
  const along =
    ((tokenX - lastX) * dx + (tokenY - lastY) * dy) / (dx * dx + dy * dy || 1)
  const nearest = Math.max(0, Math.min(1, along))
  const distance = Math.hypot(
    lastX + dx * nearest - tokenX,
    lastY + dy * nearest - tokenY,
  )
  if (distance < token.offsetWidth / 2 + 6) grab()
}

function press(event: PointerEvent) {
  const target = event.target as Element
  const onToken = event.pointerType === 'mouse' && target.closest('.token')
  const onName = target.closest('.names button')
  if (event.button) return
  if (!onToken && !onName && target.closest('button, a')) return
  const [x, y] = onStage(event.clientX, event.clientY)
  drag = { pointer: event.pointerId, x, y, lastX: x, lastY: y, marks: 0 }
  drew = false
  if (onToken) grab()
  else if (!onName) {
    burst(current, x, y)
    poke(current.toy.kind)
  }
}

function draw(event: PointerEvent) {
  if (event.pointerId !== drag?.pointer) return
  const [x, y] = onStage(event.clientX, event.clientY)
  catchOnTheWay(drag, x, y)
  drag.lastX = x
  drag.lastY = y
  const gap = GAP[current.toy.kind]
  for (;;) {
    const [dx, dy] = [x - drag.x, y - drag.y]
    const distance = Math.hypot(dx, dy)
    if (distance < gap) break
    drag.x += (dx / distance) * gap
    drag.y += (dy / distance) * gap
    trail(current, drag.x, drag.y, Math.atan2(dy, dx), drag.marks++)
    poke(current.toy.kind, 0.6)
  }
}

function release() {
  drew = !!drag && drag.marks > 1
  drag = null
}

export function startToys() {
  onShow(() => {
    drawToken()
    drawTray()
  })
  holdWhile(() => !!drag)
  stage.addEventListener('pointerdown', press)
  addEventListener('pointermove', draw)
  addEventListener('pointerup', release)
  addEventListener('pointercancel', release)
  // Dragging over the page shouldn't select its text.
  stage.addEventListener('mousedown', (event) => {
    if ((event.target as Element).closest('button, a, p, h1')) return
    event.preventDefault()
    if (document.activeElement instanceof HTMLElement)
      document.activeElement.blur()
  })
  token.addEventListener('click', ({ detail }) => grab({ byKey: !detail }))
  slots.addEventListener('click', (event) => {
    const slot = (event.target as Element).closest('button')
    if (!slot) return
    const world = worldOf(slot)
    const { x, y } = center(slot)
    setTouring(false)
    if (world !== current) {
      sound('click')
      enter(world, { from: { x, y } })
    } else if (caught.has(world)) {
      poke(world.toy.kind)
      burst(world, ...onStage(x, y))
    } else if (!CALM) token.animate({ scale: [1, 1.7, 1, 1.7, 1] }, 900)
  })
}
