/** Every number the stars can change. `u` marks a unit; `less` means lower is better. */
export interface StatDef {
  label: string
  base: number
  u?: '%' | 's'
  less?: boolean
}

const d = (label: string, base = 1, extra: Partial<StatDef> = {}): StatDef => ({ label, base, ...extra })

export const STATS = {
  energy: d('All energy'),
  local: d('Material gained'),
  active: d('Rewards from playing', 1, { u: '%' }),
  pace: d('Flow of time'),
  comet: d('Comet frequency', 1, { u: '%' }),
  comets: d('Comets that wait for you', 3),
  gift: d('Comet gifts', 1, { u: '%' }),

  speed: d('Paddle speed'),
  stamina: d('Stamina'),
  recovery: d('Recovery'),
  size: d('Paddle length'),
  control: d('Control of the angle', 0.1, { u: '%' }),
  hit: d('Energy per hit'),
  ballSpeed: d('Ball speed'),
  score: d('Energy for passing the far side'),
  read: d('Length of foresight'),
  lunge: d('Lunge strength'),
  clean: d('Still-hit bonus', 1.5),
  balls: d('Balls in play', 1),

  other: d("The Other's speed"),
  otherSize: d("The Other's length"),
  otherHit: d("Energy from the Other's hits", 0, { u: '%' }),
  rallyPow: d('Rally growth'),
  rallyCap: d('Longest rally that counts'),
  rallyKeep: d('Rally kept after a miss', 0, { u: '%' }),
  moteRate: d('Mote frequency'),
  motePow: d('Mote strength'),

  'l.slots': d('Beats in the loop', 4),
  'l.pow': d('Beat strength'),
  'l.tempo': d('Tempo'),
  pull: d('Your pull'),
  spark: d('Sparks'),

  'r.slots': d('Ring segments', 6),
  'r.paddle': d('Paddle containment'),
  'r.balls': d('Balls in the ring', 3),
  'r.speed': d('Ball speed in the ring'),
  'r.collect': d('Collector yield'),
  'r.shield': d('Your shield'),

  'a.tier': d('Matter gathered'),
  'a.tiers': d('Kinds of matter', 3),
  'a.cost': d('Price of matter', 1, { less: true }),
  'a.density': d('Density from collapse'),
  'a.auto': d('Kinds gathered for you', 0),
  'a.core': d('Core heat'),
  'a.drop': d('Size of what you drop'),

  'd.radius': d('Reach of the sphere', 2),
  'd.collect': d('Collector yield'),
  'd.mirror': d('Mirror strength'),
  'd.cool': d('Cooling'),
  'd.foundry': d('Foundry output'),
  'd.cost': d('Price of panels', 1, { less: true }),

  'g.pressure': d('Pressure to share', 6),
  'g.burn': d('Burning speed'),
  'g.yield': d('Energy from fusion'),
  'g.iron': d('Weight of iron', 1, { less: true }),
  'g.dredge': d('Metal from dredging'),
  'g.shells': d('Burning shells', 2),
  'g.breath': d('Depth of breath'),

  'n.waves': d('Waves at once', 2),
  'n.speed': d('Wave speed'),
  'n.yield': d('Light from nebulae'),
  'n.nebulae': d('Nebulae in reach', 4),
  'n.brush': d('Width of your hand'),

  'h.mass': d('Mass from swallowing'),
  'h.dilation': d('Stretching of time'),
  'h.depth': d('Depth you can reach'),
  'h.tide': d('Resistance to the tide'),
  'h.photon': d('Lights per throw', 1),

  shadow: d('Shadow'),
  tide: d('Height of the tide'),
  ascend: d('Ascendant constellations', 0),
  filaments: d('Filaments', 0),
  filament: d('Filament strength'),
  hours: d('Lost hours kept', 1),
  companion: d('Bond with your companion'),
  keep: d('Constellations that stay lit', 0),
  echo: d('Echoes at the end'),
} satisfies Record<string, StatDef>

export type StatName = keyof typeof STATS

/** Abilities and parts that a star switches on. */
export const FLAGS = {
  clean: 'Hold still as the ball lands and the hit is worth more',
  read: 'You begin to see where the ball will land',
  lunge: 'When the ball is out of reach, you lunge for it',
  motes: 'Quick motes drift onto the court',
  split: 'Split motes: the ball becomes two for a while',
  charge: 'Charge motes: the ball carries a store of energy, spent over its next hits',
  lantern: 'Lantern motes: the ball slows and every hit is worth double',
  prism: 'Prism motes: the next hits scatter into many colours, each worth triple',
  otherAim: 'The Other starts sending the ball where you can reach it',

  'l.split': 'New beat, Split: one more ball for the rest of the loop',
  'l.charge': 'New beat, Charge: worth more the longer since the last one',
  'l.hush': 'New beat, Hush: silent, and the next beat is worth four times as much',
  'l.echo': 'New beat, Echo: repeats the beat before it',
  'l.chord': 'New beat, Chord: stronger beside its own kind',
  'l.mirror': 'New beat, Mirror: becomes whatever sits across the ring',
  'l.prism': 'New beat, Prism: grows with every different beat in the loop',

  'r.splitter': 'New module, Splitter: more balls, more pressure',
  'r.collector': 'New module, Collector: multiplies its neighbours',
  'r.damper': 'New module, Damper: strengthens the paddles beside it',
  'r.capacitor': 'New module, Capacitor: stores what would have escaped',
  'r.resonator': 'New module, Resonator: echoes the module across the ring',
  'r.governor': 'The governor holds the drive at its best setting for you',

  'a.autoCollapse': 'The cloud collapses by itself when the time is right',
  'a.swap': 'Hold one orb back and swap it when you need it',

  'd.mirrors': 'New panel, Mirror: throws its light on every collector beside it',
  'd.radiator': 'New panel, Radiator: carries heat away from its neighbours',
  'd.relay': 'New panel, Relay: joins the panels on either side as if they touched',
  'd.architect': 'The architects build for you, wherever there is room',
  'd.lens': 'New panel, Lens: doubles a straight line of collectors',

  'g.balance': 'The shells share out the pressure by themselves',
  'g.flash': 'Helium flash: a held breath lights the whole shell',
  'n.auto': 'Waves set out again by themselves',
  'h.orbit': 'The orbit holds itself as deep as it safely can',
} as const

export type FlagName = keyof typeof FLAGS

/** Things a star's strength can depend on. */
export const DRIVERS = {
  stars: 'for each star lit',
  cons: 'for each finished constellation',
  firsts: 'for each First',
  log: 'for each digit of energy ever gathered',
  mastery: 'for each level of mastery',
  rally: 'for each doubling of your longest rally',
  comets: 'for each comet met, less for each after',
  days: 'for each day of this life, less for each after',
  cycle: 'for each life lived',
  filaments: 'for each filament',
} as const

export type DriverName = keyof typeof DRIVERS
