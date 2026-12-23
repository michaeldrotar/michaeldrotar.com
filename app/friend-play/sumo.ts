export type Role = 'host' | 'guest'
export type Vector = { x: number; y: number }
export type PlayerInput = number

export const input = { left: 1, right: 2, up: 4, down: 8, dash: 16 }
export const neutral = 0
export const physicsStep = 1 / 120
export const fieldHeight = 64
export const boardSize = 48
export const blockSize = 7

const windupTicks = 12
const windupSpeed = 15
const dashSpeed = 78
const fullDashDistance = 24.8
const fallDuration = 1.2
// Precomputed for one 120 Hz step so both peers use the same damping value.
const damping = 0.9732801314671757
const center = { x: 50, y: fieldHeight / 2 }

type Body = Vector & {
  vx: number
  vy: number
  aimX: number
  aimY: number
  dashHeld: boolean
  windup: number
  burst: number
}

export type Round = {
  round: number
  host: Body
  guest: Body
  countdown: number
  fallen: Role | 'both' | null
  fall: number
}

export function startRound(round = 1): Round {
  const spawn = (offset: number): Body => ({
    x: center.x + offset,
    y: center.y,
    vx: 0,
    vy: 0,
    aimX: 0,
    aimY: 0,
    dashHeld: false,
    windup: 0,
    burst: 0,
  })

  return {
    round,
    host: spawn(-12),
    guest: spawn(12),
    countdown: 3,
    fallen: null,
    fall: 0,
  }
}

export function copyRound(state: Round): Round {
  return { ...state, host: { ...state.host }, guest: { ...state.guest } }
}

export function roundFrame(state: Round) {
  return {
    ...copyRound(state),
    countdown: Math.ceil(state.countdown),
    fall: Math.min(1, state.fall / fallDuration),
  }
}

function drift(body: Body, seconds: number) {
  body.x += body.vx * seconds
  body.y += body.vy * seconds
}

function releaseDash(body: Body, heldTicks: number) {
  body.burst = (heldTicks / windupTicks) * fullDashDistance
  body.windup = 0
}

function move(body: Body, buttons: PlayerInput): Vector {
  const seconds = physicsStep
  const x =
    Number(Boolean(buttons & input.right)) -
    Number(Boolean(buttons & input.left))
  const y =
    Number(Boolean(buttons & input.down)) - Number(Boolean(buttons & input.up))
  const length = x && y ? Math.SQRT2 : Math.abs(x || y)
  const held = Boolean(buttons & input.dash)
  if (held && !body.dashHeld && length) {
    body.aimX = x / length
    body.aimY = y / length
    const forwardSpeed = Math.max(0, body.vx * body.aimX + body.vy * body.aimY)
    body.vx -= body.aimX * forwardSpeed
    body.vy -= body.aimY * forwardSpeed
    body.windup = 1
    body.burst = 0
  } else if (body.windup && !held) {
    releaseDash(body, body.windup - 1)
  }
  body.dashHeld = held

  const committed = body.windup > 0 || body.burst > 0
  const acceleration = ((committed ? 28 : 120) * seconds) / Math.max(1, length)
  body.vx = (body.vx + x * acceleration) * damping
  body.vy = (body.vy + y * acceleration) * damping
  drift(body, seconds)

  let extraSpeed = 0
  if (body.windup) {
    extraSpeed = -windupSpeed
    if (body.windup === windupTicks) releaseDash(body, windupTicks)
    else body.windup++
  } else if (body.burst) {
    extraSpeed = Math.min(dashSpeed, body.burst / seconds)
    body.burst = Math.max(0, body.burst - extraSpeed * seconds)
  }

  const boost = { x: body.aimX * extraSpeed, y: body.aimY * extraSpeed }
  body.x += boost.x * seconds
  body.y += boost.y * seconds
  return boost
}

function collide(
  host: Body,
  guest: Body,
  hostBoost: Vector,
  guestBoost: Vector,
) {
  const dx = guest.x - host.x
  const dy = guest.y - host.y
  const overlapX = blockSize - Math.abs(dx)
  const overlapY = blockSize - Math.abs(dy)
  if (overlapX <= 0 || overlapY <= 0) return

  const horizontal = overlapX <= overlapY
  const nx = horizontal ? Math.sign(dx) || 1 : 0
  const ny = horizontal ? 0 : Math.sign(dy) || 1
  const overlap = Math.min(overlapX, overlapY) / 2
  host.x -= nx * overlap
  host.y -= ny * overlap
  guest.x += nx * overlap
  guest.y += ny * overlap

  const closingSpeed =
    (host.vx + hostBoost.x - guest.vx - guestBoost.x) * nx +
    (host.vy + hostBoost.y - guest.vy - guestBoost.y) * ny
  if (closingSpeed <= 0) return

  // Transfer the burst into ordinary momentum on impact.
  const impulse = closingSpeed * 0.72
  for (const [body, boost, sign] of [
    [host, hostBoost, -1],
    [guest, guestBoost, 1],
  ] as const) {
    if (boost.x * body.aimX + boost.y * body.aimY > 0) {
      body.vx += boost.x
      body.vy += boost.y
      body.burst = 0
    }
    body.vx += sign * nx * impulse
    body.vy += sign * ny * impulse
  }
}

function offBoard(body: Body) {
  return (
    Math.abs(body.x - center.x) > boardSize / 2 ||
    Math.abs(body.y - center.y) > boardSize / 2
  )
}

export function advanceRound(
  round: Round,
  hostInput: PlayerInput,
  guestInput: PlayerInput,
) {
  if (round.countdown > 0) {
    round.countdown = Math.max(0, round.countdown - physicsStep)
    return round
  }

  if (round.fallen) {
    round.fall += physicsStep
    if (round.fallen !== 'guest') drift(round.host, physicsStep * 0.15)
    if (round.fallen !== 'host') drift(round.guest, physicsStep * 0.15)
    return round.fall >= fallDuration ? startRound(round.round + 1) : round
  }

  const hostBoost = move(round.host, hostInput)
  const guestBoost = move(round.guest, guestInput)
  collide(round.host, round.guest, hostBoost, guestBoost)

  const hostOff = offBoard(round.host)
  const guestOff = offBoard(round.guest)
  if (hostOff || guestOff) {
    round.fallen = hostOff && guestOff ? 'both' : hostOff ? 'host' : 'guest'
  }
  return round
}

export function isPlayerInput(value: number): value is PlayerInput {
  return Number.isInteger(value) && value >= 0 && value < 32
}
