import type { PhaseId } from '../core/types'

/** What to do in each phase, in as few words as it takes. `play` has a version for keys. */
export interface GuideDef { play: string; keys: string; build: string; aim: string }

export const GUIDE: Record<PhaseId, GuideDef> = {
  1: {
    play: 'Move so the ball finds you.',
    keys: 'Arrow keys or WASD move your paddle.',
    build: 'Each hit gives you energy. Spend it to light a star.',
    aim: 'Keep sending it back.',
  },
  2: {
    play: 'Meet the ball. Moving drains the light in your paddle. Stand still to refill it. If you turn red, you have to rest.',
    keys: 'Arrow keys or WASD move your paddle.',
    build: 'Hits and points earn energy. Light stars to improve your paddle and bring motes to the court.',
    aim: 'Finish two constellations, then open the gate in the sky.',
  },
  3: {
    play: 'Keep the rally going with the Other. Long rallies earn more per hit. Aim for the motes.',
    keys: 'Arrow keys or WASD move your paddle.',
    build: 'Light stars to help the Other keep up or give your paddle a magnetic field.',
    aim: 'Finish two constellations here, then open the gate.',
  },
  4: {
    play: 'The paddles play on their own. Hold to pull balls through sparks for extra energy. Pulling costs nothing. Catch several in a row for more.',
    keys: 'Aim with the arrow keys or WASD. Hold Space to pull.',
    build: 'When a ball hits either paddle, it plays the next beat and earns what it’s worth. Some beats help the ones that follow. Spend tempo to strengthen beats.',
    aim: 'Fill the ring. Try Quicken near the start.',
  },
  5: {
    play: 'Slide your shield around the ring to catch balls that escape.',
    keys: 'Steer with the left and right arrows or A and D.',
    build: 'Fit modules into the ring. Move them for free or spend flux to strengthen them. Higher drive speeds up the balls, but more slip through.',
    aim: 'Add paddles to keep more balls in. Adjust the drive for peak output.',
  },
  6: {
    play: 'Drop orbs into orbit. Two of the same size merge into a bigger one.',
    keys: 'Left and right aim. Space drops an orb. Up swaps it if unlocked.',
    build: 'Spend dust on matter. Pebbles make grains, and grains make dust.',
    aim: 'When growth slows, collapse the cloud. The density you keep helps the next cloud grow faster.',
  },
  7: {
    play: 'Turn the mirrors until light reaches every flower.',
    keys: 'Arrow keys choose a mirror. Space turns it.',
    build: 'Spend lattice on panels. Collectors turn light into energy. Foundries make more lattice.',
    aim: 'Keep collectors out of the shade. Put radiators beside hot panels.',
  },
  8: {
    play: 'Hold to breathe in. Let go to breathe out. Touch the embers with the star’s rim.',
    keys: 'Hold and release Space.',
    build: 'Share pressure among the shells. Each feeds the next. Dredge ash for Metal to strengthen the shells.',
    aim: 'Let the layers settle before you dredge.',
  },
  9: {
    play: 'Sweep the gas into a knot, then let go. If it is thick enough, a star forms.',
    keys: 'Arrow keys or WASD sweep the gas.',
    build: 'Send waves of ejecta to a nebula. When a wave lands, you’ll see how many of the six parts matched.',
    aim: 'Test with short waves. Send long ones when the mix is close.',
  },
  10: {
    play: 'Drag back and let go to throw light. Gather the little lights along the way.',
    keys: 'Hold Space and aim with the arrow keys. Let go to throw.',
    build: 'The deeper you orbit, the faster time passes outside. Spend spin on a tether to resist the tide.',
    aim: 'Give your constellations to the dark one by one. Then fall in.',
  },
}

/** What a constellation is for, before it has a name. */
export const ABOUT: Record<string, string> = {
  Lyr: 'Your paddle', Cas: 'Points and motes', UMi: 'Aim', Del: 'Reach',
  Gem: 'The Other', Cyg: 'Motes', CrB: 'Long rallies', Aql: 'Hits and magnetism',
  Boo: 'A strong last beat', Dra: 'New beats', Aur: 'Beats in a row', Sge: 'Pull and sparks',
  Peg: 'Fast balls', Cep: 'Matching sides', Crt: 'Containment', Ara: 'Flux and resonance', Sct: 'Your shield',
  Eri: 'Falling matter', Tau: 'Quick collapses', Leo: 'One great cloud', Lep: 'Orbs and comets',
  Sgr: 'Mirrors and lenses', Vir: 'Fields of collectors', Lib: 'Close to the star', CrA: 'Playing and comets', Tri: 'Collectors in threes',
  Sco: 'Pressure', Hya: 'Dredging', CMa: 'A bright surface', Phe: 'Breathing', CMi: 'Comets',
  Pav: 'Many nebulae', Vel: 'Long waves', Col: 'Scouting',
  Oph: 'Deep orbits', Ser: 'Flares', Crv: 'Throwing light', Cru: 'Mass',
  UMa: 'Déjà vu', Ori: 'Shadow', Cet: 'Tides', Aqr: 'Ascendants', Hor: 'Lost hours', And: 'Companions', Psc: 'Filaments', Car: 'What you keep',
}
