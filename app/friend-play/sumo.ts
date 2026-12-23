export type Vector = { x: number; y: number }
export type PlayerInput = number

export const input = { left: 1, right: 2, up: 4, down: 8, dash: 16 }
export const neutral = 0
export const physicsStep = 1 / 120
export const dashChargeSeconds = 0.5
export const fieldHeight = 64
export const boardSize = 48
export const blockSize = 7

export const fullChargeTicks = Math.round(dashChargeSeconds / physicsStep)
export const releaseEffectTicks = 24
const perfectWindowTicks = 5
const turtleSpeed = 0.5
const perfectBonus = 1.25
const dashSpeed = 78
const fullDashDistance = 24.8
export const fallTicks = Math.round(1.2 / physicsStep)
export const spawnTicks = Math.round(3 / physicsStep)
// Precomputed for one 120 Hz step so both peers use the same damping value.
const damping = 0.9732801314671757
// Slower motion than this earns no credit.
const knockFloor = 0.1
const center = { x: 50, y: fieldHeight / 2 }

export type Body = Vector & {
  vx: number
  vy: number
  aimX: number
  aimY: number
  chargeTicks: number
  releaseTicks: number
  perfect: boolean
  burst: number
}

export type Fighter = Body & {
  id: string
  name?: string
  seat: number
  score: number
  // The part of this fighter's velocity that each other player caused.
  knocks: Record<string, Vector>
  spawn: number
  fall: number
}

export type ArenaState = { fighters: Fighter[]; seed: number }
export type ArenaInputs = Partial<Record<string, PlayerInput>>

export function copyArena(state: ArenaState): ArenaState {
  return {
    ...state,
    fighters: state.fighters.map((fighter) => ({ ...fighter })),
  }
}

export function spawnFighter(
  state: ArenaState,
  member: Pick<Fighter, 'id' | 'seat' | 'name' | 'score'>,
) {
  // Each point is clear of the edge and at least a block width from its neighbors.
  // At most three other fighters can occupy the grid.
  const spacing = blockSize + 1
  const radius = 2
  const width = radius * 2 + 1
  state.seed = (Math.imul(state.seed, 1664525) + 1013904223) >>> 0
  const start = state.seed % (width * width)
  for (let offset = 0; offset < width * width; offset++) {
    const point = (start + offset) % (width * width)
    const x = center.x + ((point % width) - radius) * spacing
    const y = center.y + (Math.floor(point / width) - radius) * spacing
    if (
      state.fighters.some(
        (fighter) =>
          fighter.id !== member.id &&
          !fighter.fall &&
          Math.abs(fighter.x - x) < spacing &&
          Math.abs(fighter.y - y) < spacing,
      )
    )
      continue

    return {
      id: member.id,
      name: member.name,
      seat: member.seat,
      score: member.score,
      knocks: {},
      x,
      y,
      vx: 0,
      vy: 0,
      aimX: 0,
      aimY: 0,
      chargeTicks: 0,
      releaseTicks: 0,
      perfect: false,
      burst: 0,
      spawn: spawnTicks,
      fall: 0,
    } satisfies Fighter
  }
  throw new Error('No clear spawn point')
}

function scaleVelocity(body: Fighter, factor: number) {
  body.vx *= factor
  body.vy *= factor
  const knocks: Fighter['knocks'] = {}
  for (const [id, { x, y }] of Object.entries(body.knocks)) {
    if (Math.hypot(x, y) * factor > knockFloor)
      knocks[id] = { x: x * factor, y: y * factor }
  }
  body.knocks = knocks
}

// Splits a fighter's speed toward (nx, ny) between the players driving it there.
function drivers(body: Fighter, boost: Vector, nx: number, ny: number) {
  const speeds: Record<string, number> = {}
  let own = (body.vx + boost.x) * nx + (body.vy + boost.y) * ny
  for (const [id, { x, y }] of Object.entries(body.knocks)) {
    const speed = x * nx + y * ny
    own -= speed
    if (speed > knockFloor) speeds[id] = speed
  }
  if (own > knockFloor) speeds[body.id] = own
  return speeds
}

const sum = (speeds: Record<string, number>) =>
  Object.values(speeds).reduce((total, speed) => total + speed, 0)

function drift(body: Body, seconds: number) {
  body.x += body.vx * seconds
  body.y += body.vy * seconds
}

export function isPerfectCharge(ticks: number) {
  return Math.abs(ticks - fullChargeTicks) <= perfectWindowTicks
}

export function isTurtled(body: Body) {
  return (
    body.chargeTicks > 0 || (body.releaseTicks > 0 && !body.aimX && !body.aimY)
  )
}

function releaseCharge(body: Fighter, x: number, y: number, length: number) {
  body.perfect = isPerfectCharge(body.chargeTicks)
  body.releaseTicks = releaseEffectTicks
  body.burst = length
    ? fullDashDistance *
      Math.min(1, body.chargeTicks / fullChargeTicks) *
      (body.perfect ? perfectBonus : 1)
    : 0
  body.chargeTicks = 0
  body.aimX = length ? x / length : 0
  body.aimY = length ? y / length : 0
  if (!length) scaleVelocity(body, 0)
}

function move(body: Fighter, buttons: PlayerInput): Vector {
  const seconds = physicsStep
  const x =
    Number(Boolean(buttons & input.right)) -
    Number(Boolean(buttons & input.left))
  const y =
    Number(Boolean(buttons & input.down)) - Number(Boolean(buttons & input.up))
  const length = x && y ? Math.SQRT2 : Math.abs(x || y)
  body.releaseTicks = Math.max(0, body.releaseTicks - 1)
  if (buttons & input.dash) {
    if (!body.chargeTicks) {
      if (!isTurtled(body)) scaleVelocity(body, turtleSpeed)
      body.releaseTicks = 0
      body.burst = 0
    }
    body.chargeTicks = Math.min(
      body.chargeTicks + 1,
      fullChargeTicks + perfectWindowTicks + 1,
    )
  } else if (body.chargeTicks) {
    releaseCharge(body, x, y, length)
  }

  const drive = isTurtled(body) ? 120 * turtleSpeed : body.burst ? 28 : 120
  const acceleration = (drive * seconds) / Math.max(1, length)
  body.vx += x * acceleration
  body.vy += y * acceleration
  scaleVelocity(body, damping)
  drift(body, seconds)

  const speed = body.burst ? dashSpeed * (body.perfect ? perfectBonus : 1) : 0
  const travel = Math.min(body.burst, speed * seconds)
  body.burst -= travel
  body.x += body.aimX * travel
  body.y += body.aimY * travel
  return {
    x: body.aimX * (travel / seconds),
    y: body.aimY * (travel / seconds),
  }
}

function inverseMass(body: Fighter) {
  if (body.spawn) return 0
  if (!isTurtled(body)) return 1
  return 1 / (body.perfect && !body.chargeTicks ? 2 * perfectBonus : 2)
}

function collide(
  host: Fighter,
  guest: Fighter,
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
  const hostInverseMass = inverseMass(host)
  const guestInverseMass = inverseMass(guest)
  const combinedInverseMass = hostInverseMass + guestInverseMass
  if (!combinedInverseMass) return
  const overlap = Math.min(overlapX, overlapY) / combinedInverseMass
  host.x -= nx * overlap * hostInverseMass
  host.y -= ny * overlap * hostInverseMass
  guest.x += nx * overlap * guestInverseMass
  guest.y += ny * overlap * guestInverseMass

  const closingSpeed =
    (host.vx + hostBoost.x - guest.vx - guestBoost.x) * nx +
    (host.vy + hostBoost.y - guest.vy - guestBoost.y) * ny
  if (closingSpeed <= 0) return

  // An anchored fighter causes the whole rebound off it. Otherwise whoever
  // drove the two together shares the credit for the impact.
  const anchored = [host, guest].find(({ spawn }) => spawn)
  const causes = anchored
    ? { [anchored.id]: closingSpeed }
    : drivers(host, hostBoost, nx, ny)
  if (!anchored) {
    for (const [id, speed] of Object.entries(
      drivers(guest, guestBoost, -nx, -ny),
    ))
      causes[id] = (causes[id] ?? 0) + speed
  }
  const totalCause = sum(causes)

  const dashImpact =
    hostBoost.x * nx + hostBoost.y * ny > 0 ||
    guestBoost.x * nx + guestBoost.y * ny < 0
  // Dash impacts add energy to the rebound so the attacker bounces back too.
  const restitution = dashImpact ? 1.5 : 0.44
  const impulse = (closingSpeed * (1 + restitution)) / combinedInverseMass
  for (const [body, boost, inverseWeight] of [
    [host, hostBoost, -hostInverseMass],
    [guest, guestBoost, guestInverseMass],
  ] as const) {
    if (boost.x * body.aimX + boost.y * body.aimY > 0) {
      body.vx += boost.x
      body.vy += boost.y
      body.burst = 0
      boost.x = 0
      boost.y = 0
    }
    body.vx += inverseWeight * nx * impulse
    body.vy += inverseWeight * ny * impulse
    body.knocks = { ...body.knocks }
    for (const [id, speed] of Object.entries(causes)) {
      if (id === body.id) continue
      const push = (inverseWeight * impulse * speed) / totalCause
      const { x, y } = body.knocks[id] ?? { x: 0, y: 0 }
      body.knocks[id] = { x: x + nx * push, y: y + ny * push }
    }
  }
}

// Points outward past each edge the body has crossed.
function overEdge(body: Body): Vector {
  const beyond = (offset: number) =>
    Math.abs(offset) > boardSize / 2 ? Math.sign(offset) : 0
  return { x: beyond(body.x - center.x), y: beyond(body.y - center.y) }
}

function scoreFall(
  state: ArenaState,
  fallen: Fighter,
  boost: Vector,
  edge: Vector,
) {
  const { [fallen.id]: own = 0, ...pushes } = drivers(
    fallen,
    boost,
    edge.x,
    edge.y,
  )
  const pushed = sum(pushes)
  // Nobody scores when a player mostly carried themselves over the edge.
  if (pushed <= own) return
  for (const fighter of state.fighters)
    fighter.score += (pushes[fighter.id] ?? 0) / pushed
}

export function advanceArena(state: ArenaState, inputs: ArenaInputs) {
  const active: { fighter: Fighter; boost: Vector }[] = []
  for (const fighter of state.fighters) {
    if (fighter.fall) {
      drift(fighter, physicsStep * 0.15)
      if (++fighter.fall >= fallTicks) {
        Object.assign(fighter, spawnFighter(state, fighter))
        active.push({ fighter, boost: { x: 0, y: 0 } })
      }
      continue
    }

    const boost = fighter.spawn
      ? { x: 0, y: 0 }
      : move(fighter, inputs[fighter.id] ?? neutral)
    active.push({ fighter, boost })
  }

  for (let i = 0; i < active.length; i++) {
    const first = active[i]
    for (let j = i + 1; j < active.length; j++) {
      const second = active[j]
      collide(first.fighter, second.fighter, first.boost, second.boost)
    }
  }

  for (const { fighter, boost } of active) {
    if (fighter.spawn) {
      fighter.spawn--
      continue
    }
    const edge = overEdge(fighter)
    if (edge.x || edge.y) {
      fighter.fall = 1
      scoreFall(state, fighter, boost, edge)
    }
  }
}
