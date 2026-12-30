import { PAUSE, PLAY } from '../data/icons'
import {
  describe,
  pageStyle,
  picture,
  visitLabel,
  WORLDS,
  type World,
} from '../data/worlds'
import { $, $$, CALM, setStyle } from './dom'
import { play as sound } from './sound'
import { canWipe, wipe, wiping, type Circle } from './wipe'

/** Seconds on each world. */
const STAY = 6

const site = $('.site')
const stage = $('.stage')
const names = $('.names')
const visit = $<HTMLAnchorElement>('#visit')
const pauseButton = $('#auto')

export let current: World = WORLDS[0]!

/** One button stops and starts everything that moves by itself. */
let moving = !CALM
/** Whether it goes to the next world by itself. */
let touring = false
let spent = 0
let inView = true
const holds: (() => boolean)[] = []
const listeners: (() => void)[] = []

export const worldOf = (element: HTMLElement) =>
  WORLDS.find(({ id }) => id === element.dataset['id'])!

const neighbor = (distance: number) =>
  WORLDS[(WORLDS.indexOf(current) + distance + WORLDS.length) % WORLDS.length]!

const videoOf = ({ id }: World) =>
  stage.querySelector<HTMLVideoElement>(`.world[data-id=${id}] video`)

/** Calls back whenever another world is shown. */
export const onShow = (listener: () => void) => listeners.push(listener)
/** The slideshow waits while any of these is true. */
export const holdWhile = (hold: () => boolean) => holds.push(hold)

// Clips

const stopOf = (video: HTMLVideoElement) => Number(video.dataset['stop'])
const isDone = (video: HTMLVideoElement) =>
  video.currentTime >= stopOf(video) - 0.05

export function playClip(video: HTMLVideoElement | null) {
  if (video && moving && !isDone(video)) video.play().catch(() => {})
}

/** Holds a clip at the moment it should end on. */
function stopClips() {
  for (const video of $$<HTMLVideoElement>('video[data-stop]', stage)) {
    if (video.paused || video.currentTime < stopOf(video)) continue
    video.pause()
    if (video.currentTime > stopOf(video) + 0.2)
      video.currentTime = stopOf(video)
  }
}

// Changing worlds

function show(world: World) {
  current = world
  spent = 0
  setStyle(document.documentElement, pageStyle(world))
  for (const other of $$('.world', stage)) {
    const on = other.dataset['id'] === world.id
    other.classList.toggle('on', on)
    const video = other.querySelector('video')
    if (!on) video?.pause()
    else if (video?.dataset['stop']) {
      video.preload = 'auto'
      video.currentTime = moving ? 0 : stopOf(video)
    }
  }
  for (const button of $$('button', names)) {
    const on = button.dataset['id'] === world.id
    button.classList.toggle('on', on)
    button.ariaPressed = `${on}`
    button.style.setProperty('--t', touring ? '0' : '1')
  }
  $('#about').innerHTML = describe(world)
  visit.href = world.url
  visit.ariaLabel = visitLabel(world)
  for (const listener of listeners) listener()
}

export function enter(
  world: World,
  how: { from?: Circle | undefined; back?: boolean } = {},
) {
  if (world === current) return
  current = world
  spent = 0
  const change = () => {
    show(world)
    if (names.contains(document.activeElement))
      $(`[data-id=${world.id}]`, names).focus({ preventScroll: true })
  }
  wipe(change, world.look.accent, how, () => playClip(videoOf(current)))
}

/** What the arrows do. */
export function step(direction: 1 | -1) {
  setTouring(false)
  if (canWipe) sound('swipe', direction)
  else sound('click')
  enter(neighbor(direction), { back: direction < 0 })
}

// Moving and pausing

export function setTouring(on: boolean) {
  touring = on
  if (on) return
  for (const button of $$('button', names)) button.style.setProperty('--t', '1')
}

export function setMoving(on: boolean) {
  moving = on
  spent = 0
  setTouring(on && !CALM)
  site.classList.toggle('still', !on)
  pauseButton.innerHTML = on ? PAUSE : PLAY
  pauseButton.ariaLabel = on ? 'Pause all motion' : 'Play all motion'
  for (const image of $$<HTMLImageElement>('.world img', stage)) {
    const { image: animated, stillImage } = worldOf(image.parentElement!)
    image.src = (on ? animated : stillImage)!
  }
  if (!on) {
    for (const video of $$<HTMLVideoElement>('video', stage)) video.pause()
    return
  }
  const video = videoOf(current)
  if (video && isDone(video)) video.currentTime = 0
  playClip(video)
}

export const toggleMoving = () => setMoving(!moving)
export const clipHtml = (world: World) => picture(world, moving)

/** Stays a moment longer, so that a catch can be enjoyed. */
export function linger() {
  spent = Math.min(spent, STAY - 1.5)
}

export function tour(seconds: number) {
  stopClips()
  const waiting =
    !touring ||
    !inView ||
    wiping() ||
    names.querySelector(':focus-visible') ||
    scrollY >= innerHeight * 0.25 ||
    holds.some((hold) => hold())
  if (waiting) return
  spent += seconds
  $('.on', names).style.setProperty('--t', `${Math.min(1, spent / STAY)}`)
  const next = videoOf(neighbor(1))
  if (spent > STAY - 3 && next && next.preload !== 'auto') next.preload = 'auto'
  if (spent > STAY) enter(neighbor(1))
}

export function startSlideshow() {
  pauseButton.addEventListener('click', toggleMoving)
  new IntersectionObserver(
    ([entry]) => {
      inView = entry!.intersectionRatio > 0.3
      if (inView) playClip(videoOf(current))
      else videoOf(current)?.pause()
    },
    { threshold: [0, 0.3, 0.6] },
  ).observe(names)
  setMoving(moving)
  show(current)
  // Get the pictures and fonts ready, so nothing loads in the middle of a change.
  addEventListener('load', async () => {
    for (const { image, look } of WORLDS) {
      document.fonts.load(`${look.weight} 1em ${look.font}`).catch(() => {})
      if (!image) continue
      const early = new Image()
      early.src = image
      await early.decode().catch(() => {})
    }
  })
}
