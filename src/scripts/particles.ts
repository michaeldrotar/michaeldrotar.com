import type { Toy, World } from '../data/worlds'
import { $, CALM, random } from './dom'

// What flies off when a world is poked, and the trail that dragging leaves.
// Each world has its own kind.

interface Particle {
  kind: Toy
  color: string
  x: number
  y: number
  /** Speed, in pixels a second. */
  vx: number
  vy: number
  size: number
  angle: number
  spin: number
  /** Seconds until it appears, that it has left, and that it started with. */
  wait: number
  life: number
  span: number
}

const PARTY = ['#fff', '#ffe28a', '#7fd8ff', '#ff9ec7', '#ffd23f']
const WINDOW_LIGHT = '#ffeeb0'
const MOST = 700
/** From one paw print to the next, and from the middle to each side. */
const STRIDE = 38
const STRADDLE = 13

/** How far a drag goes before it leaves another one. */
export const GAP: Record<Toy, number> = {
  house: 15,
  star: 13,
  bell: 17,
  bolt: 11,
  comet: 10,
  coin: 13,
  paw: STRIDE,
  ring: 38,
}

const canvas = $<HTMLCanvasElement>('#fx')
const c = canvas.getContext('2d')!
let particles: Particle[] = []
let drawn = false

const particle = (
  { look, toy }: World,
  x: number,
  y: number,
  life: number,
  rest: Partial<Particle> = {},
): Particle => ({
  kind: toy.kind,
  color: look.accent,
  x,
  y,
  vx: 0,
  vy: 0,
  size: 15,
  angle: 0,
  spin: 0,
  wait: 0,
  life,
  span: life,
  ...rest,
})

/** Which color the nth one has. */
function colorOf({ look, toy }: World, n: number) {
  if (toy.kind === 'coin') return look.ink
  if (toy.kind === 'house')
    return [look.accent, look.accent, look.ink, WINDOW_LIGHT][n % 4]!
  return n % 3 ? look.accent : PARTY[n % 5]!
}

export function burst(world: World, x: number, y: number, count = 16) {
  if (CALM) return
  const { kind } = world.toy
  if (kind === 'paw') return walk(world, x, y, count > 16)
  if (kind === 'ring') {
    for (let i = 0; i < 4; i++)
      particles.push(particle(world, x, y, 0.9, { size: 20, wait: i * 0.13 }))
    return
  }
  const coin = kind === 'coin'
  for (let i = 0; i < count; i++) {
    const angle = random(0, Math.PI * 2)
    const speed = coin ? random(20, 210) : random(90, 480)
    const life = coin ? random(1.2, 2.2) : random(0.9, 2)
    particles.push(
      particle(world, x, y, life, {
        color: colorOf(world, i),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (kind === 'bolt' ? 160 : 0),
        size: random(4, 13),
        angle,
        spin: random(-5, 5),
      }),
    )
  }
}

/** Paw prints: two for a poke, and a short walk for a catch. */
function walk(world: World, x: number, y: number, far: boolean) {
  const heading = far ? random(-0.5, 0.5) : -Math.PI / 2
  for (let i = 0; i < (far ? 7 : 2); i++) {
    const along = (i - 0.5) * STRIDE
    const side = i % 2 ? STRADDLE : -STRADDLE
    particles.push(
      particle(
        world,
        x + Math.cos(heading) * along - Math.sin(heading) * side,
        y + Math.sin(heading) * along + Math.cos(heading) * side,
        2.2,
        { angle: heading + Math.PI / 2, wait: i * 0.13 },
      ),
    )
  }
}

/** The nth mark of a drag that is heading this way. */
export function trail(
  world: World,
  x: number,
  y: number,
  heading: number,
  n: number,
) {
  if (CALM) return
  // Rings still to come from the press are dropped once it becomes a drag.
  if (n === 0)
    particles = particles.filter((p) => p.wait <= 0 || p.kind === 'paw')
  const drift = () => random(-22, 22)
  const ahead = random(60, 260)
  const loose = {
    vx: drift(),
    vy: drift(),
    size: random(4, 11),
    angle: random(0, 6),
    spin: random(-3, 3),
  }
  const add = (life: number, rest: Partial<Particle>, atX = x, atY = y) =>
    particles.push(particle(world, atX, atY, life, rest))
  const { kind } = world.toy

  if (kind === 'paw') {
    const side = n % 2 ? STRADDLE : -STRADDLE
    add(
      2.6,
      { angle: heading + Math.PI / 2 },
      x - Math.sin(heading) * side,
      y + Math.cos(heading) * side,
    )
  } else if (kind === 'ring') add(0.9, {})
  else if (kind === 'coin')
    add(
      random(2.2, 3),
      { ...loose, vx: 0, vy: 0, color: world.look.ink, size: random(5, 13) },
      x + random(-5, 5),
      y + random(-5, 5),
    )
  else if (kind === 'comet')
    add(random(1.1, 1.9), {
      ...loose,
      color: trailColor(world, n),
      vx: Math.cos(heading) * ahead + random(-50, 50),
      vy: Math.sin(heading) * ahead + random(-50, 50),
    })
  else if (kind === 'bolt')
    add(random(0.9, 1.5), {
      ...loose,
      color: trailColor(world, n),
      vx: random(-190, 190),
      vy: random(-330, -60),
      size: 9,
    })
  else add(random(1.1, 1.9), { ...loose, color: trailColor(world, n) })
  if (particles.length > MOST) particles.shift()
}

function trailColor(world: World, n: number) {
  const { accent, ink } = world.look
  if (world.toy.kind === 'house')
    return [accent, ink, accent, WINDOW_LIGHT][n % 4]!
  return n % 3 ? accent : PARTY[(n / 3) % 4]!
}

/** How each kind moves, besides going straight on. */
const MOVES: Partial<
  Record<Toy, (p: Particle, seconds: number, w: number, h: number) => void>
> = {
  star(p, _, width, height) {
    if (p.x < 0 || p.x > width) p.vx *= -1
    if (p.y < 0 || p.y > height) p.vy *= -1
  },
  bolt(p, seconds) {
    p.vy += 900 * seconds
  },
  bell(p, seconds) {
    p.vx *= 0.96
    p.vy = p.vy * 0.96 + 60 * seconds
    p.x += Math.sin(p.angle) * 1.2
  },
  coin(p) {
    p.vx *= 0.82
    p.vy *= 0.82
  },
  house(p, seconds) {
    p.vx *= 0.955
    p.vy = p.vy * 0.955 - 26 * seconds
  },
}

const TURN = Math.PI * 2
const PADS: [x: number, y: number, rx: number, ry: number][] = [
  [-7, -1, 2.5, 3.2],
  [-2.7, -6.5, 2.5, 3.5],
  [2.7, -6.5, 2.5, 3.5],
  [7, -1, 2.5, 3.2],
  [0, 5, 6, 4.8],
]

function fillEllipse(x: number, y: number, rx: number, ry: number, angle = 0) {
  c.beginPath()
  c.ellipse(x, y, rx, ry, angle, 0, TURN)
  c.fill()
}

function streak(p: Particle, left: number, width: number, length: number) {
  c.lineWidth = width
  c.lineCap = 'round'
  c.beginPath()
  c.moveTo(0, 0)
  c.lineTo(-p.vx * length * left, -p.vy * length * left)
  c.stroke()
}

/** Draws one around 0, 0. `left` goes from 1 to 0 as it fades. */
const SHAPES: Record<Toy, (p: Particle, left: number) => void> = {
  star({ size }) {
    const { globalAlpha } = c
    c.globalAlpha = globalAlpha * 0.28
    fillEllipse(0, 0, size * 1.9, size * 1.9)
    c.globalAlpha = globalAlpha
    fillEllipse(0, 0, size * 0.7, size * 0.7)
  },
  bell({ size, angle }) {
    c.rotate(angle)
    for (let i = 0; i < 5; i++) {
      c.rotate(TURN / 5)
      fillEllipse(0, -size * 0.8, size * 0.5, size * 0.75)
    }
    c.fillStyle = '#ffd23f'
    fillEllipse(0, 0, size * 0.42, size * 0.42)
  },
  bolt(p, left) {
    streak(p, left, 4.5, 0.09)
  },
  comet(p, left) {
    streak(p, left, p.size * 0.8, 0.13)
  },
  house({ size, angle }) {
    c.rotate(angle)
    c.beginPath()
    c.moveTo(-size * 0.8, -size * 0.65)
    c.lineTo(size * 0.7, -size * 0.85)
    c.lineTo(size * 0.9, size * 0.7)
    c.lineTo(-size * 0.6, size * 0.8)
    c.fill()
  },
  coin({ size, angle }) {
    fillEllipse(0, 0, size, size * 0.8, angle)
  },
  ring(_, left) {
    const grown = (1 - left) * 90
    c.lineWidth = 7 * left + 1
    c.beginPath()
    c.roundRect(
      -34 - grown,
      -22 - grown,
      68 + grown * 2,
      44 + grown * 2,
      20 + grown * 0.5,
    )
    c.stroke()
  },
  paw({ size, angle }) {
    c.rotate(angle)
    c.scale(size / 12, size / 12)
    for (const pad of PADS) fillEllipse(...pad)
  },
}

function fitCanvas(width: number, height: number) {
  const density = Math.min(2, devicePixelRatio)
  const [w, h] = [Math.round(width * density), Math.round(height * density)]
  if (canvas.width === w && canvas.height === h) return
  canvas.width = w
  canvas.height = h
  c.setTransform(density, 0, 0, density, 0, 0)
}

export function drawParticles(seconds: number) {
  const { clientWidth: width, clientHeight: height } = canvas
  fitCanvas(width, height)
  if (!particles.length && !drawn) return
  c.clearRect(0, 0, width, height)
  particles = particles.filter(({ life }) => life > 0)
  drawn = particles.length > 0
  for (const p of particles) {
    p.wait -= seconds
    if (p.wait > 0) continue
    p.life -= seconds
    p.x += p.vx * seconds
    p.y += p.vy * seconds
    p.angle += p.spin * seconds
    MOVES[p.kind]?.(p, seconds, width, height)
    const left = Math.max(0, p.life / p.span)
    c.save()
    c.globalAlpha = Math.min(1, left * 2.4)
    c.fillStyle = c.strokeStyle = p.color
    c.translate(p.x, p.y)
    SHAPES[p.kind](p, left)
    c.restore()
  }
}
