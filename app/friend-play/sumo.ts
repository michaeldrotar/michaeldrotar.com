export type Role = 'host' | 'guest'
export type Vector = { x: number; y: number }
export type Dash = { id: number; direction: Vector }
export type PlayerInput = { direction: Vector; dash?: Dash }
type FighterFrame = Vector & { dashCooldown: number }
type Body = FighterFrame & { vx: number; vy: number; lastDashId: number }
type Fallen = Role | 'both' | null

export const fieldHeight = 64
export const boardSize = 48
export const blockSize = 7
export const dashRecharge = 0.9
export const neutral: PlayerInput = { direction: { x: 0, y: 0 } }

const dashDuration = 0.14
const fallDuration = 1.2
const center = { x: 50, y: fieldHeight / 2 }

export type RoundFrame = {
  round: number
  host: FighterFrame
  guest: FighterFrame
  countdown: number
  fallen: Fallen
  fall: number
}

type Round = RoundFrame & { host: Body; guest: Body }

export function startRound(round = 1): Round {
  const spawn = (offset: number): Body => ({
    x: center.x + offset,
    y: center.y,
    vx: 0,
    vy: 0,
    dashCooldown: 0,
    lastDashId: -1,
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

export function roundFrame({
  round,
  host,
  guest,
  countdown,
  fallen,
  fall,
}: Round): RoundFrame {
  return {
    round,
    host: fighterFrame(host),
    guest: fighterFrame(guest),
    countdown: Math.ceil(countdown),
    fallen,
    fall: Math.min(1, fall / fallDuration),
  }
}

function fighterFrame({ x, y, dashCooldown }: Body): FighterFrame {
  return { x, y, dashCooldown }
}

export function isDashing({ dashCooldown }: FighterFrame) {
  return dashCooldown > dashRecharge - dashDuration
}

function drift(body: Body, seconds: number) {
  body.x += body.vx * seconds
  body.y += body.vy * seconds
}

function accelerate(
  body: Body,
  { direction, dash }: PlayerInput,
  seconds: number,
) {
  body.dashCooldown = Math.max(0, body.dashCooldown - seconds)
  if (dash && dash.id > body.lastDashId) {
    body.lastDashId = dash.id
    const length = Math.hypot(dash.direction.x, dash.direction.y)
    if (!body.dashCooldown && length) {
      const impulse = 78 / length
      body.vx += dash.direction.x * impulse
      body.vy += dash.direction.y * impulse
      body.dashCooldown = dashRecharge
    }
  }

  const dashing = isDashing(body)
  const acceleration =
    ((dashing ? 28 : 120) * seconds) /
    Math.max(1, Math.hypot(direction.x, direction.y))
  const drag = Math.exp(-(dashing ? 1.4 : 3.25) * seconds)
  body.vx = (body.vx + direction.x * acceleration) * drag
  body.vy = (body.vy + direction.y * acceleration) * drag
  drift(body, seconds)
}

function collide(host: Body, guest: Body) {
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

  // Equal masses exchange momentum perpendicular to the contact face.
  const closingSpeed = (host.vx - guest.vx) * nx + (host.vy - guest.vy) * ny
  const impulse = Math.max(0, closingSpeed) * 0.72
  host.vx -= nx * impulse
  host.vy -= ny * impulse
  guest.vx += nx * impulse
  guest.vy += ny * impulse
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
  seconds: number,
) {
  if (round.countdown > 0) {
    round.countdown = Math.max(0, round.countdown - seconds)
    return round
  }

  if (round.fallen) {
    round.fall += seconds
    if (round.fallen !== 'guest') drift(round.host, seconds * 0.15)
    if (round.fallen !== 'host') drift(round.guest, seconds * 0.15)
    return round.fall >= fallDuration ? startRound(round.round + 1) : round
  }

  accelerate(round.host, hostInput, seconds)
  accelerate(round.guest, guestInput, seconds)
  collide(round.host, round.guest)

  const hostOff = offBoard(round.host)
  const guestOff = offBoard(round.guest)
  if (hostOff || guestOff) {
    round.fallen = hostOff && guestOff ? 'both' : hostOff ? 'host' : 'guest'
  }
  return round
}

function isFighterFrame(fighter: FighterFrame | undefined) {
  return Boolean(
    fighter &&
      Number.isFinite(fighter.x) &&
      Number.isFinite(fighter.y) &&
      Number.isFinite(fighter.dashCooldown) &&
      fighter.dashCooldown >= 0 &&
      fighter.dashCooldown <= dashRecharge,
  )
}

export function isRoundFrame(
  frame: RoundFrame | undefined,
): frame is RoundFrame {
  return Boolean(
    frame &&
      Number.isSafeInteger(frame.round) &&
      frame.round > 0 &&
      Number.isInteger(frame.countdown) &&
      frame.countdown >= 0 &&
      frame.countdown <= 3 &&
      isFighterFrame(frame.host) &&
      isFighterFrame(frame.guest) &&
      Number.isFinite(frame.fall) &&
      frame.fall >= 0 &&
      frame.fall <= 1 &&
      (frame.fallen === null ||
        frame.fallen === 'host' ||
        frame.fallen === 'guest' ||
        frame.fallen === 'both'),
  )
}
