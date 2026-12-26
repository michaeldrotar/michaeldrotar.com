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
  control: d('Control over your shot', 0.1, { u: '%' }),
  hit: d('Energy per hit'),
  ballSpeed: d('Ball speed'),
  score: d('Energy per point scored'),
  read: d('Ball path preview'),
  lunge: d('Lunge strength'),
  magnet: d('Paddle magnetism'),
  clean: d('Bonus for standing still', 1.5),
  balls: d('Balls in play', 1),

  other: d("The Other's speed"),
  otherSize: d("The Other's length"),
  otherStamina: d("The Other's stamina"),
  otherHit: d("Energy from the Other's hits", 0, { u: '%' }),
  rallyPow: d('Rally bonus'),
  rallyCap: d('Rally bonus limit'),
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
  'a.auto': d('Kinds bought automatically', 0),
  'a.core': d('Core heat'),
  'a.drop': d('Orb size'),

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
  'n.brush': d('Width of each stroke'),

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
  clean: 'Stand still when you hit the ball to earn more energy',
  read: 'See where the ball will land',
  lunge: 'Move towards a distant ball to lunge for it',
  magnet: 'Your paddle draws nearby balls towards it',
  motes: 'Quicken motes speed up the ball and boost its next 4 hits',
  split: 'Split motes turn one ball into two for a while',
  charge: 'Charge motes make the ball’s next 6 hits worth at least 2.5 times as much',
  lantern: 'Lantern motes slow the ball. Its next 4 hits earn at least double',
  prism: 'Prism motes give the ball at least triple energy for its next 4 hits',
  otherAim: 'The Other starts sending the ball where you can reach it',

  'l.split': 'Split brings more balls into play for the rest of the loop',
  'l.charge': 'Charge grows stronger with each beat since the last Charge',
  'l.hush': 'Hush falls silent and quadruples the next beat',
  'l.echo': 'Echo repeats the previous beat',
  'l.chord': 'Chord is stronger beside another Chord',
  'l.mirror': 'Mirror copies the beat opposite it',
  'l.prism': 'Prism strengthens the loop for each kind of beat in it',

  'r.splitter': 'The Splitter adds balls and raises pressure',
  'r.collector': 'The Collector boosts energy from both neighbouring segments',
  'r.damper': 'The Damper strengthens the paddles beside it',
  'r.capacitor': 'The Capacitor recovers some of the energy that escapes',
  'r.resonator': 'The Resonator copies the module opposite it',
  'r.governor': 'The governor holds the drive at its best setting for you',

  'a.autoCollapse': 'Set the cloud to collapse when its growth slows',
  'a.swap': 'Hold one orb back and swap it when you need it',

  'd.mirrors': 'Mirrors light nearby collectors and foundries',
  'd.radiator': 'Radiators cool neighbouring panels',
  'd.relay': 'Relays link the panels on opposite sides',
  'd.architect': 'Architects fill empty cells and upgrade panels for you',
  'd.lens': 'A lens doubles the output of collectors in a line',

  'g.balance': 'Let the shells balance their own pressure',
  'g.flash': 'Hold a full breath to set off a helium flash',
  'n.auto': 'Send waves again automatically when they land',
  'h.orbit': 'Set your orbit to favour output or spin',
} as const

export type FlagName = keyof typeof FLAGS

/** Things a star's strength can depend on. */
export const DRIVERS = {
  stars: 'for each star lit',
  cons: 'for each finished constellation',
  firsts: 'for each First',
  log: 'for each tenfold rise in lifetime energy',
  mastery: 'for each level of mastery',
  rally: 'for each doubling of your longest rally',
  comets: 'for the first comet, then less for each new one',
  days: 'for the first day of this life, then less each day',
  cycle: 'for each past life',
  filaments: 'for each filament',
} as const

export type DriverName = keyof typeof DRIVERS
