/**
 * What every star does.
 *
 * Each constellation lists its stars' effects in the order they are reached.
 * Effects: `stat*1.2` multiplies, `stat+1` adds, `!flag` switches something on,
 * `@driver` scales with a count, `A | B` is a double star that offers a choice
 * and helps in every later phase too, and ` x3` lets the star be brightened three times.
 *
 * Every constellation is a way to play its phase, and its stars and bonus pull
 * the same way. What a star is worth should depend on what the player has
 * built, so plain energy is rare and small. `npm run choices` measures it.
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
  c('Lyr', 2, 'gate.1', 0, 'The first thing you hear is a note.', 'hit*1.6', [
    'speed*1.5', 'stamina*1.4', 'hit*1.5', 'speed*1.3', 'recovery*1.4', 'hit*1.6',
  ]),
  c('Cas', 2, 'gate.1', 0.04, 'A seat to wait in. A light to wait by.', 'score*2; hit*1.2', [
    'hit*1.5', '!motes', 'score*2', '!split', 'hit*1.6',
  ]),
  c('UMi', 2, 'gate.1', 0.2, 'One star holds still. The whole sky turns on it.', 'control+0.2; hit*1.3', [
    'size*1.2', 'control+0.2', '!read', 'control+0.2', 'size*1.2', 'read*1.8', 'control+0.2',
  ]),
  c('Del', 2, 'Lyr', 0.35, 'A small leap clear of the water.', 'speed*1.25; clean*1.4', [
    'speed*1.25', '!lunge', 'stamina*1.35', 'recovery*1.4', '!clean',
  ]),

  // The Rally
  c('Gem', 3, 'gate.2', 0, 'Two, facing the same way at last.', 'other*1.5; otherHit+0.5', [
    'otherStamina*1.5', 'other*1.4', 'otherHit+0.5', 'size*1.15', 'rallyPow*1.15 x2', '!otherAim', 'otherStamina*1.6', 'other*1.4', 'rallyKeep+0.2',
    'otherHit+0.5', 'rallyPow*1.2 x2', 'otherStamina*1.3',
  ]),
  c('Cyg', 3, 'gate.2', 0.03, 'It crosses the whole sky without landing.', 'motePow*1.5; moteRate*1.4', [
    '!charge', 'moteRate*1.3', '!lantern', 'motePow*1.25', '!prism', 'moteRate*1.3', 'motePow*1.25', 'moteRate*1.3 x2', 'motePow*1.4',
  ]),
  c('CrB', 3, 'Gem', 0.25, 'A crown for whoever keeps going.', 'rallyPow*1.5; rallyKeep+0.2', [
    'rallyCap*2', 'hit*1.5', 'rallyPow*1.15 x2', 'rallyCap*2', 'energy*1.05@rally', 'rallyKeep+0.2', 'rallyCap*2',
  ]),
  c('Aql', 3, 'Cyg', 0.12, 'It brings fire home in its claws.', 'balls+1', [
    'hit*1.4 x2', '!magnet', 'speed*1.25', 'stamina*1.5', 'clean*1.4', 'hit*1.5 x2', 'magnet*1.6', 'hit*1.5; local*1.4 | rallyPow*1.5; active*1.4',
  ]),

  // The Loop
  c('Boo', 4, 'gate.3', 0, 'Someone has to walk the sky around.', 'l.quick*1.4; l.last*1.6', [
    'l.quick*1.2 x2', 'l.last*1.2 x2', 'local*1.25', 'l.charge*1.15 x2', 'l.hush*1.15 x2', 'local*1.3', 'l.quick*1.25 x2', 'l.slots+1', 'l.last*1.3',
    'l.charge*1.3', 'l.split*1.3', 'local*1.5 | active*1.6',
  ]),
  c('Dra', 4, 'gate.3', 0.02, 'One more turn and its nose will touch its tail.', 'l.slots+1; l.kinds+0.05', [
    'l.slots+1', '!l.split', 'l.slots+1', 'l.kinds+0.03', '!l.charge', 'l.slots+1', '!l.hush', 'l.split*1.25 x2', 'l.slots+1', '!l.echo', 'l.slots+1',
    '!l.chord', 'l.slots+2', '!l.mirror', '!l.prism',
  ]),
  c('Aur', 4, 'Boo', 0.15, 'The reins hang loose in your hands.', 'l.twin+0.35; l.chord*1.8', [
    'l.pulse*1.3 x2', 'l.twin+0.1 x2', 'local*1.25', 'l.echo*1.3 x2', 'l.slots+1', 'l.chord*1.3 x2', 'l.hush*1.3', 'l.twin+0.15 x2', 'l.pulse*1.4',
  ]),
  c('Sge', 4, 'Dra', 0.25, 'The bow has let it go.', 'active+0.08; spark*1.3', [
    'pull*1.4', 'spark*1.3', 'active+0.05', 'spark*1.3',
  ]),

  // The Reactor
  c('Peg', 5, 'gate.4', 0, 'It was born running.', 'r.accel*1.4; r.speed*1.15', [
    'r.balls+1', 'r.accel*1.12 x2', 'r.speed*1.1 x2', '!r.splitter', 'r.accel*1.15 x2', 'r.balls+1', 'r.split*1.25 x2', 'energy*1.03@cons',
    'r.balls+2', 'r.accel*1.18 x2', 'r.speed*1.12', 'r.split*1.4', 'r.balls+2', 'local*1.5 | active*1.6',
  ]),
  c('Cep', 5, 'gate.4', 0.03, 'A house the way a child draws one.', 'r.slots+1; r.across+0.5', [
    'r.slots+1', '!r.collector', 'r.across+0.2 x2', 'r.slots+1', 'r.collect*1.25 x2', '!r.capacitor', 'r.slots+1', 'r.across+0.25 x2', 'r.slots+1',
    '!r.resonator',
  ]),
  c('Crt', 5, 'Cep', 0.12, 'It keeps every drop.', 'r.paddle*1.5; r.back*1.4', [
    'r.paddle*1.2 x2', '!r.damper', 'local*1.3', 'r.damp*1.3 x2', 'r.back*1.2 x2', '!r.governor', 'r.paddle*1.25 x2', 'r.damp*1.4', 'r.back*1.3',
  ]),
  c('Ara', 5, 'Peg', 0.2, 'A thin line of smoke rises from the altar.', 'local*1.6; r.collect*1.5', [
    'local*1.25 x2', 'r.cost*0.9 x2', 'gift+0.1', 'r.echo*1.15 x2', 'comet+0.1', 'r.cost*0.85 x2', 'local*1.4 | gift*1.4',
  ]),
  c('Sct', 5, 'Crt', 0.35, 'For the ones that get away.', 'active+0.06; r.shield*1.25', [
    'r.shield*1.25', 'active+0.05', 'r.shield*1.25', 'active+0.05',
  ]),

  // The Gathering
  c('Eri', 6, 'gate.5', 0, 'The long river. Everything in it is falling.', 'a.fall*1.5; a.herd*1.5', [
    'a.tier*1.2 x2', 'a.herd*1.5 x2', 'a.tiers+1', 'a.tier*1.25 x2', 'a.cost*0.9 x2', 'a.fall*1.15 x2', 'a.auto+1', 'a.tier*1.25 x2', 'a.tiers+1',
    'energy*1.03@cons', 'a.auto+1', 'a.cost*0.88 x2', 'a.step*1.08 x2', 'a.herd*1.5 x2', 'a.tiers+1', 'a.auto+1', 'a.tier*1.3 x2', 'a.fall*1.2 x2',
    'a.cost*0.85 x2', 'a.auto+2', 'a.step*1.1 x2', 'local*1.5', 'a.tiers+1', 'a.tier*1.4 x2', 'a.herd*1.6 x2', 'a.auto+2',
    'a.tier*2; local*1.3 | gift*2',
  ]),
  c('Tau', 6, 'gate.5', 0.05, 'Head down. Heavier with every step.', 'a.pack*1.5; a.seed+3', [
    'a.density*1.15 x2', 'a.pack*1.2 x2', 'a.seed+1', 'a.settle*0.9 x2', 'energy*1.003@stars', 'a.density*1.2 x2', '!a.autoCollapse',
    'a.pack*1.25 x2', 'a.seed+2 x2', 'a.settle*0.8', 'local*1.4', 'a.density*1.3 x2',
  ]),
  c('Leo', 6, 'Eri', 0.2, 'A warmth with teeth.', 'a.peak*1.4', [
    'a.peak*1.12 x2', 'a.core*1.08 x2', 'a.herd*1.2 x2', 'a.peak*1.15 x2', 'local*1.3', 'a.core*1.1 x2', 'a.step*1.1 x2', 'a.peak*1.18 x2',
    'local*1.6 | active*1.5',
  ]),
  c('Lep', 6, 'Tau', 0.3, 'Always underfoot. Always a little ahead.', 'active+0.06; comets+1', [
    'a.drop*1.2', 'comet+0.1', 'active+0.04', '!a.swap', 'gift+0.1', 'a.drop*1.2', 'energy*1.002@mastery', 'active+0.04', 'comet+0.1', 'a.drop*1.25',
    'gift+0.15',
  ]),

  // The Sphere
  c('Sgr', 7, 'gate.6', 0, 'The arrow points to the heart of the galaxy.', 'd.mirror*1.4; d.lens*1.3', [
    'd.collect*1.15 x2', '!d.mirrors', 'd.mirror*1.15 x2', 'd.lone+0.1 x2', 'd.radius+1', 'd.mirror*1.15 x2', 'd.shade*0.85 x2', 'd.outer*1.15 x2',
    '!d.relay', 'energy*1.03@cons', 'd.relay*1.15 x2', 'd.lone+0.15 x2', 'd.outer*1.15 x2', '!d.lens', 'd.lens*1.12 x2', 'd.mirror*1.15 x2',
    'd.outer*1.2 x2', 'd.radius+1', 'd.relay*1.2 x2', 'd.lens*1.15 x2', 'd.shade*0.8 x2', 'd.lone+0.2 x2', 'd.mirror*1.2 x2', 'd.lens*1.2',
    'gift*2 | active*1.8',
  ]),
  c('Vir', 7, 'gate.6', 0.04, 'What you sow in the light comes back as light.', 'd.foundry*1.6; d.crowd+0.12', [
    'd.foundry*1.2 x2', 'd.cost*0.9 x2', 'd.crowd+0.05 x2', 'local*1.3 x2', 'd.foundry*1.25 x2', 'd.cost*0.9 x2', '!d.architect', 'd.radius+1',
    'energy*1.003@stars', 'd.crowd+0.08 x2', 'd.cost*0.85 x2', 'd.foundry*1.4 x2', 'local*1.5',
  ]),
  c('Lib', 7, 'Vir', 0.15, 'Take as much as you give back.', 'd.cool*1.4; d.inner*1.3', [
    '!d.radiator', 'd.cool*1.2 x2', 'd.inner*1.1 x2', 'd.cool*1.25 x2', 'd.inner*1.15 x2', 'd.cool*1.3 x2',
  ]),
  c('CrA', 7, 'Sgr', 0.25, 'The other crown. This one is for patience.', 'active+0.06; gift+0.25', [
    'active+0.04', 'gift+0.1', 'gift+0.02@comets', 'comet+0.1', 'active+0.04', 'energy*1.002@mastery', 'gift+0.15', 'comet+0.15',
  ]),
  c('Tri', 7, 'Lib', 0.4, 'Three points hold a surface still.', 'd.trio+0.5', [
    'd.trio+0.15 x2', 'local*1.4 x2', 'd.trio+0.25 x2',
  ]),

  // The Red Giant
  c('Sco', 8, 'gate.7', 0, 'A slow red pulse at its heart.', 'g.focus*1.5; g.pressure+3', [
    'g.burn*1.2 x2', 'g.pressure+1 x2', 'g.focus*1.2 x2', 'g.shells+1', 'g.burn*1.25 x2', 'g.deep*1.2 x2', 'g.pressure+1 x2', 'energy*1.03@cons',
    'g.shells+1', 'g.focus*1.25 x2', 'g.burn*1.3 x2', 'g.shells+1', 'g.deep*1.3 x2', 'g.shells+1',
  ]),
  c('Hya', 8, 'gate.7', 0.03, 'Lose a head and two more grow.', 'g.fresh+0.2; g.settle*0.6', [
    'g.dredge*1.2 x2', 'g.fresh+0.08 x2', 'local*1.3 x2', 'g.dredge*1.25 x2', 'g.iron*0.9 x2', 'g.settle*0.9 x2', 'g.pressure+1 x2',
    'g.dredge*1.3 x2', 'energy*1.003@stars', 'g.iron*0.88 x2', 'g.fresh+0.1 x2', 'g.pressure+2', 'g.settle*0.85 x2', 'g.dredge*1.4 x2',
    'g.iron*0.85 x2', 'local*1.4 x2', 'g.pressure+2', 'local*1.8 | gift*2',
  ]),
  c('CMa', 8, 'Sco', 0.2, 'The brightest thing left, following close.', 'g.top*1.8; g.ash+0.1', [
    'g.top*1.2 x2', '!g.balance', 'g.ash+0.05 x2', 'g.burn*1.25 x2', 'g.iron*0.9 x2', 'g.top*1.25 x2', 'gift+0.15', 'g.ash+0.08 x2', 'g.yield*1.3 x2',
    'comet+0.1', 'g.top*1.4',
  ]),
  c('Phe', 8, 'Hya', 0.3, 'It already knows how this ends.', 'active+0.08; g.breath*1.25', [
    'g.breath*1.2', 'active+0.04', '!g.flash', 'g.breath*1.25', 'active+0.04', 'energy*1.002@mastery',
  ]),
  c('CMi', 8, 'CMa', 0.45, 'The small one waits outside.', 'comets+1; gift+0.2', [
    'comet+0.15', 'gift+0.2',
  ]),

  // Supernova
  c('Pav', 9, 'gate.8', 0, 'The tail opens. A hundred eyes.', 'n.waves+1; n.bloom+0.08', [
    'n.bloom+0.02 x2', 'n.nebulae+2', 'n.feed*0.9 x2', 'n.waves+1', 'n.bloom+0.03 x2', 'n.nebulae+2', 'n.feed*0.85 x2', 'n.match*1.2 x2',
    'n.nebulae+2', 'gift*2 | active*1.8',
  ]),
  c('Vel', 9, 'gate.8', 0.05, 'Sails, and finally a wind.', 'n.speed*1.3; n.long*1.5', [
    'n.speed*1.15 x2', 'n.long*1.25 x2', '!n.auto', 'n.speed*1.2 x2', 'n.waves+1', 'local*1.4 x2', 'n.match*1.3', 'n.long*1.4',
  ]),
  c('Col', 9, 'Pav', 0.2, 'Sent out to see if there is anywhere to land.', 'n.nebulae+2; n.short*1.8', [
    'n.brush*1.25', 'active+0.04', 'n.short*1.4', 'n.brush*1.25', 'active+0.05',
  ]),

  // The Black Hole
  c('Oph', 10, 'gate.9', 0, 'Holding the serpent, held by it.', 'h.dilation*1.3; h.clock+8', [
    'h.mass*1.03 x2', 'h.clock+3 x2', 'h.depth*1.2 x2', 'h.dilation*1.15 x2', 'h.lens+3 x2', 'h.mass*1.03 x2', 'h.depth*1.2 x2', 'h.clock+4 x2',
    'h.dilation*1.2 x2', '!h.orbit', 'h.mass*1.04 x2', 'h.lens+4 x2', 'h.depth*1.25 x2', 'h.dilation*1.25 x2', 'h.jet+2 x2', 'local*1.8 | active*1.8',
  ]),
  c('Ser', 10, 'Oph', 0.15, 'It has its own tail in its mouth.', 'h.tide*1.4; h.flare*1.3', [
    'h.tide*1.25 x2', 'h.flare*1.15 x2', 'h.disc+4 x2', 'local*1.4 x2', 'h.tide*1.4 x2', 'h.flare*1.25',
  ]),
  c('Crv', 10, 'Oph', 0.25, 'It remembers every face.', 'active+0.08; h.lens+5', [
    'h.photon+1', 'active+0.04', 'h.photon+1', 'energy*1.002@mastery', 'h.photon+1',
  ]),
  c('Cru', 10, 'Ser', 0.4, 'You still know which way is south.', 'h.mass*1.08; h.whole*1.5', [
    'h.near*1.25 x2', 'h.mass*1.03 x2', 'h.near*1.4', 'h.whole*1.5',
  ]),

  // What only a second life can see. `at` runs across the whole life.
  c('UMa', 2, 'dark.memory', 0.01, 'Your eyes are shut. You know the way.', 'pace*1.1; local*1.5', [
    'speed*1.5; hit*2', 'hit*1.4; motePow*1.3', 'l.slots+1', 'rallyPow*1.4', 'comet+0.1', 'r.slots+1', 'l.kinds+0.04', 'local*1.25', 'pace*1.05',
    'energy*1.05@cycle', 'a.tiers+1', 'a.seed+3', 'gift+0.1', 'd.radius+1', 'd.lens*1.4', 'local*1.3', 'g.pressure+2', 'g.focus*1.4', 'n.waves+1',
    'pace*1.08',
  ], 'memory'),
  c('Ori', 2, 'dark.far', 0.02, 'He was always standing on the far side.', 'shadow*2; reflect*1.5', [
    'shadow*1.25', 'hit*1.4', 'shadow*1.25', 'comet+0.1', 'local*1.25', 'shadow*1.3', 'l.mirror*1.5', 'active+0.04', 'shadow*1.3', 'r.echo*1.5',
    'r.across+0.25', 'reflect*1.2', 'shadow*1.3', 'a.herd*1.5', 'a.peak*1.5', 'shadow*1.4', 'd.mirror*1.5', 'd.relay*1.3', 'shadow*1.4', 'g.deep*1.6',
    'n.match*1.5', 'reflect*1.3', 'local*1.8 | shadow*2',
  ], 'far'),
  c('Cet', 3, 'dark.tides', 0.04, 'It rises, and the water has nowhere to go.', 'tide*1.5', [
    'tide*1.2', 'high*1.2', 'tide*1.2', 'active+0.04', 'low*1.3', 'tide*1.25', 'local*1.3', 'comet+0.1', 'high*1.25', 'tide*1.25', 'active+0.05',
    'low*1.4', 'tide*1.3', 'pace*1.08',
  ], 'tides'),
  c('Aqr', 3, 'dark.ascend', 0.05, 'The water pours on. The jar is still full.', 'ascend+1; rise*1.5', [
    'rise*1.15', 'ascend+1', 'energy*1.03@cons', 'local*1.3', 'rise*1.15', 'gift+0.1', 'ascend+1', 'rise*1.2', 'active+0.04', 'energy*1.03@cons',
    'local*1.3', 'rise*1.2', 'ascend+1', 'pace*1.05', 'rise*1.25',
  ], 'ascend'),
  c('Hor', 3, 'dark.hours', 0.06, 'Every hour you were not here is still here.', 'hours*1.5; pace*1.1', [
    'hours*1.25', 'pace*1.04', 'hours*1.25', 'energy*1.05@days', 'hours*1.3', 'pace*1.05',
  ], 'hours'),
  c('And', 4, 'dark.companion', 0.08, 'Another whole sky, leaning closer.', 'companion*1.5; bond*2', [
    'companion*1.2', 'bond*1.3', 'local*1.3', 'companion*1.2', 'bond*1.3', 'active+0.04', 'companion*1.25', 'comet+0.1', 'gift+0.1', 'local*1.4',
    'companion*1.25', 'bond*1.5', 'comets+1', 'companion*1.3', 'gift+0.2', 'pace*1.06', 'local*1.8 | companion*1.5',
  ], 'companion'),
  c('Psc', 4, 'dark.filaments', 0.1, 'Each fish feels the other tug.', 'filaments+2; filament*1.5', [
    'filaments+1', 'filament*1.2', 'local*1.04@filaments', 'filaments+1', 'filament*1.2', 'gift+0.02@filaments', 'filaments+1', 'local*1.3',
    'filament*1.2', 'active+0.01@filaments', 'filaments+1', 'energy*1.02@filaments', 'filament*1.25', 'local*1.05@filaments', 'filaments+1',
    'active+0.04', 'filament*1.25', 'gift+0.03@filaments', 'filaments+1', 'pace*1.05', 'filament*1.3', 'energy*1.03@filaments',
  ], 'filaments'),
  c('Car', 5, 'dark.white', 0.12, 'The keel of a ship that is still sailing.', 'keep+2; echo*1.1', [
    'keep+1', 'local*1.06@kept', 'echo*1.1', 'keep+1', 'active+0.02@kept', 'pace*1.05', 'keep+1', 'local*1.4', 'gift+0.03@kept', 'echo*1.1', 'keep+1',
    'local*1.08@kept', 'pace*1.05', 'keep+1', 'energy*1.03@kept', 'echo*1.15', 'energy*1.05@kept',
  ], 'white'),
]

export interface GateDef {
  /** The phase this gate opens. */
  to: number
  name: string
  text: string
  /** In plain words, what opening it changes. */
  gives: string
  /** Finished constellations of the current phase needed first. */
  need: number
}

export const GATES: GateDef[] = [
  { to: 3, name: 'Stop counting', gives: 'You and the Other play together. Longer rallies earn more energy.', text: 'What if neither of you misses?', need: 2 },
  { to: 4, name: 'Muscle memory', gives: 'Your paddle plays on its own. Every hit earns energy, and time away is saved for you to spend.', text: 'Let go and see if the rally stops.', need: 2 },
  { to: 5, name: 'Close the ring', gives: 'The court curls into a ring. Fit it with paddles and other modules.', text: 'The others have heard the rhythm. Make room for them.', need: 2 },
  { to: 6, name: 'Let them touch', gives: 'The balls merge. You gather matter around a core.', text: 'Two balls brush past each other. Let them come closer.', need: 3 },
  { to: 7, name: 'Ignition', gives: 'The core becomes a star, and you build a shell around it.', text: 'It is heavy enough. It only needs one more push.', need: 2 },
  { to: 8, name: 'The last of the hydrogen', gives: 'The star swells into a red giant, burning in layers.', text: 'It has used up the fuel it was born with.', need: 3 },
  { to: 9, name: 'Iron', gives: 'The star explodes. You gather the gas into new stars.', text: 'The star can no longer hold its own weight.', need: 3 },
  { to: 10, name: 'What is left', gives: 'A black hole. It grows heavier with each constellation you give it.', text: 'In the middle of all that light there is something that gives none back.', need: 2 },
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
  { id: 'memory', name: 'Déjà vu', cost: 1, con: 'UMa', text: 'The paddle can play on its own from the first ball. Revisit earlier phases and earn progress where you are now.' },
  { id: 'far', name: 'The far side', cost: 2, after: 'memory', con: 'Ori', text: 'Cross the court to gather shadow. Spend it to strengthen lit stars that can be reflected.' },
  { id: 'tides', name: 'Tides', cost: 2, after: 'memory', con: 'Cet', text: 'High tide speeds up time. Low tide rewards you for playing. You can hold either tide in place.' },
  { id: 'ascend', name: 'Ascendant', cost: 3, after: 'far', con: 'Aqr', text: 'Raise a finished constellation to strengthen its bonuses.' },
  { id: 'hours', name: 'Lost hours', cost: 3, after: 'tides', con: 'Hor', text: 'From The Loop on, each hour away saves more than an hour.' },
  { id: 'companion', name: 'Companion', cost: 4, after: 'ascend', con: 'And', text: 'Take an earlier phase with you. Its bonus grows the longer you stay together.' },
  { id: 'filaments', name: 'Dark matter', cost: 5, after: 'hours', con: 'Psc', text: 'Tie finished constellations together for more energy. Longer filaments give more. They cannot cross.' },
  { id: 'white', name: 'White hole', cost: 6, after: 'companion', con: 'Car', text: 'Some of what falls in comes out again. Choose which constellations stay faintly lit in your next life.' },
]
