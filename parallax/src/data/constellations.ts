/**
 * What every star does.
 *
 * Each constellation lists its stars' effects in the order they are reached.
 * Effects: `stat*1.2` multiplies, `stat+1` adds, `!flag` switches something on,
 * `@driver` scales with a count, `A | B` is a double star that offers a choice,
 * and ` x3` lets the star be brightened three times.
 *
 * `from` is the gate or constellation it grows out of; `at` is when in its
 * phase (0 to 1) its first star comes within reach.
 */
export interface ConDef {
  id: string
  phase: number
  from: string
  at: number
  title: string
  bonus: string
  fx: string[]
  /** Set for constellations that only exist in later lives. */
  dream?: string
}

const c = (id: string, phase: number, from: string, at: number, title: string, bonus: string, fx: string[], dream?: string): ConDef => ({
  id, phase, from, at, title, bonus, fx, dream,
})

export const CONSTELLATIONS: ConDef[] = [
  // The Dark and the Court
  c('Lyr', 2, 'gate.1', 0, 'The first thing you hear is a note.', 'energy*1.5', [
    'speed*1.5', 'stamina*1.4', 'hit*1.5', 'speed*1.3', 'recovery*1.4', 'hit*1.6',
  ]),
  c('Cas', 2, 'gate.1', 0.12, 'A seat to wait in. A light to wait by.', 'energy*1.5', [
    'hit*1.5', 'ballSpeed*1.2', 'score*2', '!clean', 'hit*1.6',
  ]),
  c('UMi', 2, 'gate.1', 0.2, 'The one that never moves, so the rest can.', 'energy*1.4; control+0.1', [
    'size*1.2', 'control+0.2', '!read', 'control+0.2', 'size*1.2', 'read*1.8', 'control+0.2',
  ]),
  c('Del', 2, 'Lyr', 0.35, 'Small, quick, and very sure.', 'energy*1.4; speed*1.25', [
    'speed*1.25', '!lunge', 'stamina*1.35', 'recovery*1.4', 'lunge*1.5',
  ]),

  // The Rally
  c('Gem', 3, 'gate.2', 0, 'Two, facing the same way at last.', 'energy*2; rallyKeep+0.2', [
    'other*1.25', 'otherSize*1.25', 'otherHit+0.5', 'other*1.25', 'rallyPow*1.15 x2', '!otherAim', 'other*1.3', 'otherSize*1.25',
    'rallyKeep+0.2', 'otherHit+0.5', 'rallyPow*1.2 x2', 'other*1.4',
  ]),
  c('Cyg', 3, 'gate.2', 0.03, 'It crosses the whole sky without landing.', 'motePow*1.4; energy*1.5', [
    '!motes', 'moteRate*1.3', '!split', 'motePow*1.25', '!charge', 'moteRate*1.3', '!lantern', 'motePow*1.25 x2', '!prism',
  ]),
  c('CrB', 3, 'Gem', 0.25, 'A crown for whoever keeps going.', 'energy*2', [
    'rallyCap*2', 'rallyPow*1.2', 'energy*1.3 x2', 'rallyCap*2', 'energy*1.05@rally', 'rallyKeep+0.2', 'rallyCap*2',
  ]),
  c('Aql', 3, 'Cyg', 0.35, 'Carrying fire, and not for itself.', 'balls+1; energy*1.3', [
    'hit*1.4 x2', 'speed*1.25', 'ballSpeed*1.12', 'stamina*1.5', 'clean*1.4', 'hit*1.5 x2', 'ballSpeed*1.12', 'energy*1.5 | rallyPow*1.5',
  ]),

  // The Loop
  c('Boo', 4, 'gate.3', 0, 'Someone has to walk the sky around.', 'energy*2; l.tempo*1.2', [
    'energy*1.25 x2', 'l.tempo*1.15 x2', 'energy*1.3 x2', 'l.pow*1.15 x2', 'energy*1.06@cons', 'local*1.3', 'energy*1.3 x2', 'comet+0.1',
    'l.tempo*1.2', 'energy*1.5', 'local*1.3', 'energy*1.5 | active+0.2',
  ]),
  c('Dra', 4, 'gate.3', 0.02, 'It coils so that the end can find the beginning.', 'l.slots+1; energy*1.5', [
    'l.slots+1', '!l.split', 'l.slots+1', 'energy*1.25', '!l.charge', 'l.slots+1', '!l.hush', 'l.pow*1.2 x2', 'l.slots+1', '!l.echo',
    'l.slots+1', '!l.chord', 'l.slots+2', '!l.mirror', '!l.prism',
  ]),
  c('Aur', 4, 'Boo', 0.15, 'Hands on the reins, then hands off them.', 'local*1.5; energy*1.5', [
    'local*1.25 x2', 'energy*1.25 x2', 'l.pow*1.2', 'local*1.3 x2', 'energy*1.01@stars', 'l.pow*1.2 x2', 'local*1.4', 'l.tempo*1.2', 'energy*1.5',
  ]),
  c('Sge', 4, 'Dra', 0.25, 'It was never thrown. It was drawn.', 'active+0.08', [
    'pull*1.4', 'spark*1.3', 'active+0.05', 'spark*1.3',
  ]),

  // The Reactor
  c('Peg', 5, 'gate.4', 0, 'It was born running.', 'energy*3', [
    'r.balls+1', 'energy*1.3 x2', 'r.speed*1.15 x3', '!r.splitter', 'energy*1.3 x2', 'r.balls+1', 'r.speed*1.2 x2', 'energy*1.06@cons',
    'r.balls+2', 'energy*1.3 x2', 'r.speed*1.25', 'energy*1.5', 'r.balls+2', 'energy*1.5 | r.speed*1.3',
  ]),
  c('Cep', 5, 'gate.4', 0.03, 'A house drawn by a child: four walls and a roof.', 'r.slots+1; energy*2', [
    'r.slots+1', '!r.collector', 'r.paddle*1.2 x2', 'r.slots+1', 'r.collect*1.25 x3', '!r.capacitor', 'r.slots+1', 'r.collect*1.3 x2', 'r.slots+1', '!r.resonator',
  ]),
  c('Crt', 5, 'Cep', 0.12, 'Everything you pour in, it keeps.', 'r.paddle*1.5; energy*1.5', [
    'r.paddle*1.25 x3', '!r.damper', 'local*1.3 x2', 'r.paddle*1.3 x2', 'energy*1.3 x2', '!r.governor', 'local*1.4', 'r.paddle*1.4', 'energy*1.5',
  ]),
  c('Ara', 5, 'Peg', 0.2, 'An altar, and smoke going up.', 'local*2', [
    'local*1.3 x3', 'energy*1.008@stars', 'gift+0.1', 'energy*1.3 x2', 'comet+0.1', 'local*1.3 x2', 'local*1.5',
  ]),
  c('Sct', 5, 'Crt', 0.35, 'For the ones that get away.', 'active+0.06; r.shield*1.25', [
    'r.shield*1.25', 'active+0.05', 'r.shield*1.25', 'active+0.05',
  ]),

  // The Gathering
  c('Eri', 6, 'gate.5', 0, 'The long river. Everything in it is falling.', 'energy*5', [
    'a.tier*1.25 x3', 'energy*1.3 x2', 'a.tiers+1', 'a.tier*1.3 x3', 'a.cost*0.9 x2', 'energy*1.3 x2', 'a.auto+1', 'a.tier*1.3 x3',
    'a.tiers+1', 'energy*1.05@cons', 'a.auto+1', 'a.cost*0.88 x2', 'a.tier*1.4 x2', 'energy*1.35 x2', 'a.tiers+1', 'a.auto+1',
    'a.tier*1.4 x2', 'energy*1.4 x2', 'a.cost*0.85 x2', 'a.auto+2', 'a.tier*1.5 x2', 'energy*1.5', 'a.tiers+1', 'a.tier*1.6 x2',
    'energy*1.5 x2', 'a.auto+2', 'energy*2 | a.tier*2',
  ]),
  c('Tau', 6, 'gate.5', 0.05, 'Head down. Heavier with every step.', 'a.density*2; energy*2', [
    'a.density*1.2 x3', 'energy*1.3 x2', 'a.density*1.25 x2', 'local*1.3 x2', 'energy*1.006@stars', 'a.density*1.3 x2', '!a.autoCollapse',
    'energy*1.4 x2', 'a.density*1.3 x2', 'local*1.4', 'energy*1.5', 'a.density*1.5',
  ]),
  c('Leo', 6, 'Eri', 0.2, 'A warmth with teeth.', 'a.core*1.5; energy*2', [
    'a.core*1.2 x3', 'energy*1.3 x2', 'a.core*1.25 x2', 'energy*1.03@log', 'a.core*1.3 x2', 'energy*1.4 x2', 'a.core*1.3 x2', 'energy*1.5', 'a.core*1.5 | local*1.6',
  ]),
  c('Lep', 6, 'Tau', 0.3, 'Always underfoot. Always a little ahead.', 'active+0.06; comets+1', [
    'a.drop*1.2', 'comet+0.1', 'active+0.04', '!a.swap', 'gift+0.1', 'a.drop*1.2', 'energy*1.002@mastery', 'active+0.04', 'comet+0.1', 'a.drop*1.25', 'gift+0.15',
  ]),

  // The Sphere
  c('Sgr', 7, 'gate.6', 0, 'It aims at the middle of everything.', 'energy*6; d.collect*1.5', [
    'd.collect*1.25 x3', '!d.mirrors', 'energy*1.3 x2', 'd.collect*1.25 x3', 'd.radius+1', 'd.mirror*1.25 x2', 'energy*1.3 x3', 'd.collect*1.3 x3',
    '!d.relay', 'energy*1.05@cons', 'd.mirror*1.3 x2', 'energy*1.35 x2', 'd.collect*1.3 x3', '!d.lens', 'd.mirror*1.3 x2', 'energy*1.4 x2',
    'd.collect*1.4 x2', 'd.radius+1', 'd.mirror*1.4 x2', 'd.collect*1.4 x2', 'energy*1.5 x2', 'd.collect*1.5 x2', 'energy*1.5 x2', 'd.mirror*1.5', 'energy*2 | d.collect*2',
  ]),
  c('Vir', 7, 'gate.6', 0.04, 'What you sow in the light comes back as light.', 'd.foundry*2; energy*2', [
    'd.foundry*1.25 x3', 'd.cost*0.9 x2', 'local*1.3 x2', 'energy*1.3 x2', 'd.foundry*1.3 x3', 'd.cost*0.9 x2', '!d.architect', 'd.radius+1',
    'energy*1.005@stars', 'local*1.4 x2', 'd.cost*0.85 x2', 'd.foundry*1.5 x2', 'energy*1.5',
  ]),
  c('Lib', 7, 'Vir', 0.15, 'Take as much as you give back.', 'd.cool*1.5; energy*2', [
    '!d.radiator', 'd.cool*1.25 x3', 'energy*1.35 x2', 'd.cool*1.3 x2', 'energy*1.4 x2', 'd.cool*1.4 x2',
  ]),
  c('CrA', 7, 'Sgr', 0.25, 'The other crown. This one is for patience.', 'active+0.06; energy*2', [
    'active+0.04', 'gift+0.1', 'energy*1.03@log', 'comet+0.1', 'active+0.04', 'energy*1.002@mastery', 'gift+0.15', 'energy*1.5',
  ]),
  c('Tri', 7, 'Lib', 0.4, 'Three points hold a surface still.', 'd.mirror*1.5; energy*2', [
    'local*1.4 x2', 'energy*1.4 x2', 'energy*1.05@comets',
  ]),

  // The Red Giant
  c('Sco', 8, 'gate.7', 0, 'Red at the heart, and going slowly.', 'energy*8', [
    'g.burn*1.25 x3', 'g.pressure+1 x2', 'energy*1.35 x2', 'g.shells+1', 'g.burn*1.3 x3', 'g.yield*1.3 x3', 'g.pressure+1 x2', 'energy*1.05@cons',
    'g.shells+1', 'g.yield*1.35 x3', 'g.burn*1.4 x2', 'g.shells+1', 'g.yield*1.5 x2', 'g.shells+1',
  ]),
  c('Hya', 8, 'gate.7', 0.03, 'Cut one off. Two more begin.', 'g.dredge*2; energy*3', [
    'g.dredge*1.25 x3', 'energy*1.35 x2', 'local*1.3 x2', 'g.dredge*1.25 x3', 'g.iron*0.9 x2', 'energy*1.4 x2', 'g.pressure+1 x2', 'g.dredge*1.3 x2',
    'energy*1.005@stars', 'g.iron*0.88 x2', 'local*1.4 x2', 'g.pressure+2', 'energy*1.4 x2', 'g.dredge*1.4 x2', 'g.iron*0.85 x2', 'energy*1.5 x2', 'g.pressure+2', 'energy*2 | g.dredge*2',
  ]),
  c('CMa', 8, 'Sco', 0.2, 'The brightest thing left, following close.', 'g.yield*2', [
    'g.yield*1.25 x3', '!g.balance', 'energy*1.35 x3', 'g.burn*1.3 x2', 'energy*1.03@log', 'g.yield*1.3 x3', 'gift+0.15', 'energy*1.4 x2', 'g.burn*1.4 x2', 'comet+0.1', 'energy*1.5',
  ]),
  c('Phe', 8, 'Hya', 0.3, 'It already knows how this ends.', 'active+0.08; energy*2', [
    'g.breath*1.2', 'active+0.04', '!g.flash', 'g.breath*1.25', 'active+0.04', 'energy*1.002@mastery',
  ]),
  c('CMi', 8, 'CMa', 0.45, 'The small one waits outside.', 'comets+1; energy*1.5', ['comet+0.15', 'gift+0.2']),

  // Supernova
  c('Pav', 9, 'gate.8', 0, 'Open, all at once.', 'energy*5; n.waves+1', [
    'n.yield*1.3 x2', 'n.nebulae+2', 'energy*1.4 x2', 'n.waves+1', 'n.yield*1.35 x2', 'n.nebulae+2', 'energy*1.4 x2', 'n.yield*1.4 x2', 'n.nebulae+2', 'energy*2 | n.speed*1.4',
  ]),
  c('Vel', 9, 'gate.8', 0.05, 'Sails, and finally a wind.', 'n.speed*1.3; energy*2', [
    'n.speed*1.2 x2', 'energy*1.4 x2', '!n.auto', 'n.speed*1.2 x2', 'n.waves+1', 'local*1.4 x2', 'n.speed*1.25', 'energy*1.5',
  ]),
  c('Col', 9, 'Pav', 0.2, 'Sent out to see if there is anywhere to land.', 'active+0.08; n.nebulae+2', [
    'n.brush*1.25', 'active+0.04', 'energy*1.002@mastery', 'n.brush*1.25', 'active+0.05',
  ]),

  // The Black Hole
  c('Oph', 10, 'gate.9', 0, 'Holding the serpent, held by it.', 'energy*5', [
    'h.mass*1.03 x2', 'energy*1.4 x3', 'h.depth*1.2 x2', 'h.dilation*1.2 x3', 'energy*1.4 x3', 'h.mass*1.03 x2', 'h.depth*1.2 x2', 'energy*1.5 x2',
    'h.dilation*1.25 x3', '!h.orbit', 'h.mass*1.04 x2', 'energy*1.5 x2', 'h.depth*1.25 x2', 'h.dilation*1.3 x2', 'energy*1.5 x2', 'energy*2 | h.dilation*1.5',
  ]),
  c('Ser', 10, 'Oph', 0.15, 'It has its own tail in its mouth.', 'h.tide*1.5; energy*2', [
    'h.tide*1.25 x3', 'energy*1.4 x2', 'h.tide*1.3 x2', 'local*1.4 x2', 'h.tide*1.4', 'energy*1.5',
  ]),
  c('Crv', 10, 'Oph', 0.25, 'It remembers every face.', 'active+0.08; energy*2', [
    'h.photon+1', 'active+0.04', 'h.photon+1', 'energy*1.002@mastery', 'h.photon+1',
  ]),
  c('Cru', 10, 'Ser', 0.4, 'The last way to tell which way is down.', 'h.mass*1.08', [
    'h.mass*1.03 x2', 'energy*1.5 x2', 'h.mass*1.04', 'energy*2',
  ]),

  // What only a second life can see. `at` runs across the whole life.
  c('UMa', 2, 'dark.memory', 0.01, 'You could find the way from here with your eyes shut.', 'energy*2; pace*1.1', [
    'speed*1.5; hit*2', 'energy*1.25', 'l.slots+1', 'energy*1.25', 'comet+0.1', 'r.slots+1', 'energy*1.3', 'local*1.25', 'pace*1.05', 'energy*1.05@cycle',
    'a.tiers+1', 'energy*1.3', 'gift+0.1', 'd.radius+1', 'energy*1.4', 'local*1.3', 'g.pressure+2', 'energy*1.4', 'n.waves+1', 'pace*1.08',
  ], 'memory'),
  c('Ori', 2, 'dark.far', 0.02, 'He was always standing on the far side.', 'shadow*2; energy*3', [
    'shadow*1.25', 'energy*1.25', 'shadow*1.25', 'energy*1.03@log', 'local*1.25', 'shadow*1.3', 'energy*1.3', 'active+0.04', 'shadow*1.3', 'energy*1.3', 'l.pow*1.4', 'r.collect*1.4',
    'shadow*1.3', 'energy*1.4', 'a.core*1.5', 'shadow*1.4', 'energy*1.4', 'd.collect*1.6', 'shadow*1.4', 'g.yield*1.6', 'energy*1.5', 'n.yield*1.6', 'energy*2 | shadow*2',
  ], 'far'),
  c('Cet', 3, 'dark.tides', 0.04, 'It rises, and the water has nowhere to go.', 'tide*1.5; energy*2', [
    'tide*1.2', 'energy*1.25', 'tide*1.2', 'active+0.04', 'energy*1.3', 'tide*1.25', 'local*1.3', 'comet+0.1', 'energy*1.3', 'tide*1.25', 'active+0.05', 'energy*1.4', 'tide*1.3', 'pace*1.08',
  ], 'tides'),
  c('Aqr', 3, 'dark.ascend', 0.05, 'Pouring, and never empty.', 'ascend+1; energy*2', [
    'energy*1.25', 'ascend+1', 'energy*1.03@cons', 'local*1.3', 'energy*1.3', 'gift+0.1', 'ascend+1', 'energy*1.3', 'active+0.04', 'energy*1.03@cons', 'local*1.3', 'energy*1.4', 'ascend+1', 'pace*1.05', 'energy*1.5',
  ], 'ascend'),
  c('Hor', 3, 'dark.hours', 0.06, 'Every hour you were not here is still here.', 'hours*1.5; pace*1.1', [
    'hours*1.25', 'pace*1.04', 'hours*1.25', 'energy*1.05@days', 'hours*1.3', 'pace*1.05',
  ], 'hours'),
  c('And', 4, 'dark.companion', 0.08, 'Another whole sky, leaning closer.', 'companion*1.5; energy*3', [
    'companion*1.2', 'energy*1.3', 'local*1.3', 'companion*1.2', 'energy*1.3', 'active+0.04', 'companion*1.25', 'energy*1.4', 'gift+0.1', 'local*1.4', 'companion*1.25', 'energy*1.4',
    'comets+1', 'companion*1.3', 'energy*1.5', 'pace*1.06', 'energy*2 | companion*1.5',
  ], 'companion'),
  c('Psc', 4, 'dark.filaments', 0.1, 'Two fish and the cord between them.', 'filaments+2; energy*3', [
    'filaments+1', 'filament*1.2', 'energy*1.3', 'filaments+1', 'filament*1.2', 'energy*1.02@filaments', 'filaments+1', 'local*1.3', 'filament*1.2', 'energy*1.3', 'filaments+1', 'energy*1.02@filaments',
    'filament*1.25', 'energy*1.4', 'filaments+1', 'active+0.04', 'filament*1.25', 'energy*1.4', 'filaments+1', 'pace*1.05', 'filament*1.3', 'energy*1.5',
  ], 'filaments'),
  c('Car', 5, 'dark.white', 0.12, 'The keel of a ship that is still sailing.', 'keep+2; energy*4', [
    'keep+1', 'energy*1.3', 'echo*1.1', 'keep+1', 'energy*1.4', 'pace*1.05', 'keep+1', 'local*1.4', 'energy*1.4', 'echo*1.1', 'keep+1', 'energy*1.5', 'pace*1.05', 'keep+1', 'energy*1.5', 'echo*1.15', 'energy*3',
  ], 'white'),
]

export interface GateDef {
  /** The phase this gate opens. */
  to: number
  name: string
  text: string
  /** Finished constellations of the current phase needed first. */
  need: number
}

export const GATES: GateDef[] = [
  { to: 3, name: 'Stop counting', text: 'What if neither of you misses?', need: 2 },
  { to: 4, name: 'Muscle memory', text: 'Your body knows this now. Let it.', need: 2 },
  { to: 5, name: 'Close the ring', text: 'The others have heard the rhythm. Make room for them.', need: 2 },
  { to: 6, name: 'Let them touch', text: 'So many, so fast, so close. Stop keeping them apart.', need: 3 },
  { to: 7, name: 'Ignition', text: 'It is heavy enough. It only needs one more push.', need: 2 },
  { to: 8, name: 'The last of the hydrogen', text: 'You have used everything it was given.', need: 3 },
  { to: 9, name: 'Iron', text: 'It cannot hold itself up any more. Neither of you can stop this.', need: 3 },
  { to: 10, name: 'What is left', text: 'In the middle of all that light there is something that gives none back.', need: 2 },
]

export interface DarkStar {
  id: string
  name: string
  cost: number
  after?: string
  text: string
  con: string
}

/** Bought with echoes. Each changes the rules and opens a constellation. */
export const DARK_STARS: DarkStar[] = [
  { id: 'memory', name: 'Déjà vu', cost: 1, con: 'UMa', text: 'The paddle plays by itself from the very first ball, and you can walk back into any place you remember.' },
  { id: 'far', name: 'The far side', cost: 2, after: 'memory', con: 'Ori', text: 'Cross the court. From there you gather Shadow, which reflects any star you own and makes it stronger.' },
  { id: 'tides', name: 'Tides', cost: 2, after: 'memory', con: 'Cet', text: 'A moon. High water lifts what happens without you, low water lifts what you do yourself, and you can hold it still.' },
  { id: 'ascend', name: 'Ascendant', cost: 3, after: 'far', con: 'Aqr', text: 'Raise a finished constellation above the rest. Everything in it grows stronger.' },
  { id: 'hours', name: 'Lost hours', cost: 3, after: 'tides', con: 'Hor', text: 'Time you spend away is also saved. Spend it whenever you like.' },
  { id: 'companion', name: 'Companion', cost: 4, after: 'ascend', con: 'And', text: 'Bring one earlier phase along. It keeps working beside you and learns as it goes.' },
  { id: 'filaments', name: 'Dark matter', cost: 5, after: 'hours', con: 'Psc', text: 'Tie finished constellations together. Longer threads are stronger, and threads may not cross.' },
  { id: 'white', name: 'White hole', cost: 6, after: 'companion', con: 'Car', text: 'Some of what falls in comes out again. Choose constellations that stay lit, at their faintest, into the next life.' },
]
