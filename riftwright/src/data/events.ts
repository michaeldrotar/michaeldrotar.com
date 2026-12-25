import type { Mat } from './types';

/** Outcome grammar: each effect is applied in order; amounts scale with level where noted. */
export type Effect =
  | { t: 'mat'; m: Mat; n: number } | { t: 'scrip'; n: number } | { t: 'hull'; n: number } | { t: 'part'; n: number } | { t: 'boon'; n: number }
  | { t: 'xp'; n: number } | { t: 'gear'; tier: number } | { t: 'bp' } | { t: 'fight' } | { t: 'reroll'; n: number };
export interface Choice { label: string; hint: string; need?: { m?: Mat; n?: number; scrip?: number; tag?: string }; results: { p: number; text: string; fx: Effect[] }[] }
export interface GameEvent { id: string; title: string; icon: string; text: string; choices: Choice[] }

export const EVENTS: GameEvent[] = [
  { id: 'crash', title: 'Downed Courier', icon: 'rocket-flight', text: 'A supply lifter lies on its side, engines ticking as they cool. Half the crates are still sealed. The other half are humming.', choices: [
    { label: 'Open the sealed crates', hint: 'Safe salvage', results: [{ p: 1, text: 'Spare stock and spools of cable. Boring. Lovely.', fx: [{ t: 'mat', m: 'fer', n: 26 }, { t: 'mat', m: 'cop', n: 18 }] }] },
    { label: 'Open the humming ones', hint: 'Better loot, might bite', results: [{ p: 0.6, text: 'Alien tech, packed by someone who never got to deliver it.', fx: [{ t: 'mat', m: 'xen', n: 5 }, { t: 'mat', m: 'ich', n: 14 }] }, { p: 0.4, text: 'The hum was a fuse. You keep most of your mech.', fx: [{ t: 'hull', n: -0.14 }, { t: 'mat', m: 'xen', n: 2 }] }] }] },
  { id: 'hermit', title: 'The Bolt Collector', icon: 'crab', text: 'An old welder has built a house out of dead mechs. They offer tea, and a look under your plating.', choices: [
    { label: 'Trade ferrite for repairs', hint: '-20 Ferrite, repair 35%', need: { m: 'fer', n: 20 }, results: [{ p: 1, text: 'They work fast and hum the whole time.', fx: [{ t: 'mat', m: 'fer', n: -20 }, { t: 'hull', n: 0.35 }, { t: 'part', n: 0.35 }] }] },
    { label: 'Ask about their best machine', hint: 'Gain an upgrade pick', results: [{ p: 1, text: 'Three hours later you know a great deal about flywheels.', fx: [{ t: 'boon', n: 1 }] }] },
    { label: 'Drink the tea', hint: 'Builder experience', results: [{ p: 1, text: 'It tastes of copper and good advice.', fx: [{ t: 'xp', n: 60 }] }] }] },
  { id: 'nest', title: 'Sleeping Nest', icon: 'spider-eye', text: 'A brood clutch, dormant in the shade. Whatever laid it left in a hurry and left a lot behind.', choices: [
    { label: 'Harvest quietly', hint: 'Chitin and ichor, some risk', results: [{ p: 0.7, text: 'You are out before the first egg twitches.', fx: [{ t: 'mat', m: 'chi', n: 30 }, { t: 'mat', m: 'ich', n: 26 }] }, { p: 0.3, text: 'They wake. You leave with armfuls, and passengers.', fx: [{ t: 'mat', m: 'chi', n: 22 }, { t: 'part', n: -0.18 }] }] },
    { label: 'Burn it', hint: 'Builder experience', results: [{ p: 1, text: 'One less thing for the next crew.', fx: [{ t: 'xp', n: 45 }, { t: 'mat', m: 'sin', n: 3 }] }] }] },
  { id: 'choirstone', title: 'Singing Stone', icon: 'crystal-growth', text: 'A pillar of black glass hums in a key your teeth can hear. Your instruments agree on nothing.', choices: [
    { label: 'Touch it', hint: 'A strong upgrade at a price', results: [{ p: 1, text: 'Your reactor learns a new note. Your hull forgets a few old ones.', fx: [{ t: 'boon', n: 1 }, { t: 'boon', n: 1 }, { t: 'hull', n: -0.2 }] }] },
    { label: 'Chip off a piece', hint: 'Psi Nodes', results: [{ p: 1, text: 'It stops singing. That is somehow worse.', fx: [{ t: 'mat', m: 'psi', n: 5 }, { t: 'mat', m: 'lum', n: 10 }] }] },
    { label: 'Walk away', hint: 'Nothing happens', results: [{ p: 1, text: 'You hum it for the rest of the day.', fx: [] }] }] },
  { id: 'militia', title: 'Stranded Militia', icon: 'rally-the-troops', text: 'Nine people, one truck, no fuel. They have a crate they were told not to open and they have clearly opened it.', choices: [
    { label: 'Give them copperline', hint: '-15 Copperline, gain Scrip', need: { m: 'cop', n: 15 }, results: [{ p: 1, text: 'They pay in Scrip and enormous gratitude.', fx: [{ t: 'mat', m: 'cop', n: -15 }, { t: 'scrip', n: 90 }] }] },
    { label: 'Escort them out', hint: 'Lose some hull, gain a part', results: [{ p: 1, text: 'It is a long walk under fire. They insist you take the crate.', fx: [{ t: 'hull', n: -0.12 }, { t: 'gear', tier: 0 }] }] }] },
  { id: 'reactor', title: 'Leaking Reactor', icon: 'nuclear', text: 'An abandoned pump station. Its core is venting blue light and, more importantly, power.', choices: [
    { label: 'Siphon it', hint: 'Upgrade pick, hull damage', results: [{ p: 0.75, text: 'Everything glows for a while. Useful things glow longer.', fx: [{ t: 'boon', n: 1 }, { t: 'hull', n: -0.08 }] }, { p: 0.25, text: 'It lets go all at once.', fx: [{ t: 'hull', n: -0.22 }, { t: 'mat', m: 'lum', n: 12 }] }] },
    { label: 'Shut it down', hint: 'Experience and salvage', results: [{ p: 1, text: 'Textbook. You would frame the textbook if you still had it.', fx: [{ t: 'xp', n: 70 }, { t: 'mat', m: 'cop', n: 20 }] }] }] },
  { id: 'graveyard', title: 'Mech Graveyard', icon: 'tombstone', text: 'A dozen frames, still standing where they stopped. Someone painted names on all of them.', choices: [
    { label: 'Salvage respectfully', hint: 'A part, maybe damaged', results: [{ p: 1, text: 'You leave the name plate. You take the rest.', fx: [{ t: 'gear', tier: 0 }] }] },
    { label: 'Strip everything', hint: 'Lots of material', results: [{ p: 1, text: 'Nobody says anything about it on the radio.', fx: [{ t: 'mat', m: 'fer', n: 50 }, { t: 'mat', m: 'tit', n: 12 }, { t: 'mat', m: 'cop', n: 18 }] }] },
    { label: 'Raise a hand to them', hint: 'Only if the dead know you', need: { tag: 'grave' }, results: [{ p: 1, text: 'Something in the third row raises one back.', fx: [{ t: 'boon', n: 1 }, { t: 'mat', m: 'ich', n: 30 }] }] }] },
  { id: 'tinkerer', title: 'Roadside Mechanic', icon: 'mechanic-garage', text: '"I can make that faster or I can make that last. Pick one, I close at six."', choices: [
    { label: 'Faster', hint: '60 Scrip: upgrade pick', need: { scrip: 60 }, results: [{ p: 1, text: 'It rattles now, but it rattles quickly.', fx: [{ t: 'scrip', n: -60 }, { t: 'boon', n: 1 }] }] },
    { label: 'Last', hint: '40 Scrip: repair everything 40%', need: { scrip: 40 }, results: [{ p: 1, text: 'Solid work. You check twice, out of habit.', fx: [{ t: 'scrip', n: -40 }, { t: 'hull', n: 0.4 }, { t: 'part', n: 0.4 }] }] },
    { label: 'Compare notes', hint: 'Free: a reroll', results: [{ p: 1, text: 'Professional courtesy.', fx: [{ t: 'reroll', n: 1 }] }] }] },
  { id: 'rift', title: 'A Small Rift', icon: 'portal', text: 'No bigger than a door. On the other side, a room full of someone else\'s inventory.', choices: [
    { label: 'Reach in', hint: 'Unpredictable', results: [{ p: 0.45, text: 'You pull out something wonderful by the handle.', fx: [{ t: 'gear', tier: 1 }] }, { p: 0.35, text: 'You pull out shards.', fx: [{ t: 'mat', m: 'rif', n: 7 }] }, { p: 0.2, text: 'Something pulls back.', fx: [{ t: 'part', n: -0.3 }] }] },
    { label: 'Collapse it', hint: 'Rift Shards', results: [{ p: 1, text: 'It closes with a sound like a held breath.', fx: [{ t: 'mat', m: 'rif', n: 4 }, { t: 'xp', n: 30 }] }] }] },
  { id: 'plans', title: 'Flooded Archive', icon: 'armor-blueprint', text: 'A design bureau, three floors under water. The drawers on the top floor are dry.', choices: [
    { label: 'Search the drawers', hint: 'Chance of a blueprint', results: [{ p: 0.6, text: 'Under a stack of tax forms: actual drawings.', fx: [{ t: 'bp' }] }, { p: 0.4, text: 'Mostly tax forms.', fx: [{ t: 'xp', n: 50 }] }] },
    { label: 'Take the filing cabinets', hint: 'Ferrite', results: [{ p: 1, text: 'Good steel, those.', fx: [{ t: 'mat', m: 'fer', n: 44 }] }] }] },
  { id: 'gambler', title: 'Pit League Bookie', icon: 'dice-six-faces-five', text: '"Double or nothing on whether that arm stays on. I like your odds. I like mine more."', choices: [
    { label: 'Bet 50 Scrip', hint: '55% to double it', need: { scrip: 50 }, results: [{ p: 0.55, text: 'The arm stays on.', fx: [{ t: 'scrip', n: 60 }] }, { p: 0.45, text: 'It was a trick question.', fx: [{ t: 'scrip', n: -50 }] }] },
    { label: 'Sell your story', hint: '+30 Scrip', results: [{ p: 1, text: 'They will exaggerate it. Good.', fx: [{ t: 'scrip', n: 30 }] }] }] },
  { id: 'vent', title: 'Warm Ground', icon: 'lava', text: 'The rock here is soft with heat. It would take ten minutes to anneal your plating, if nothing shows up.', choices: [
    { label: 'Anneal the plating', hint: 'Restore parts', results: [{ p: 0.8, text: 'Nothing shows up.', fx: [{ t: 'part', n: 0.5 }] }, { p: 0.2, text: 'Something shows up.', fx: [{ t: 'part', n: 0.3 }, { t: 'hull', n: -0.15 }] }] },
    { label: 'Mine it hot', hint: 'Rare ore, hull damage', results: [{ p: 1, text: 'You will be finding slag in your joints for weeks.', fx: [{ t: 'mat', m: 'emb', n: 5 }, { t: 'mat', m: 'tit', n: 12 }, { t: 'hull', n: -0.1 }] }] }] },
  { id: 'child', title: 'The Lookout', icon: 'spyglass', text: 'A kid with a radio has been calling out alien movements for three days straight. Nobody told them to stop.', choices: [
    { label: 'Listen to the log', hint: 'Rerolls and experience', results: [{ p: 1, text: 'Better intelligence than anything headquarters sends.', fx: [{ t: 'reroll', n: 1 }, { t: 'xp', n: 40 }] }] },
    { label: 'Give them a ride home', hint: '+70 Scrip from a grateful town', results: [{ p: 1, text: 'They pick the callsign. You are now "Biscuit".', fx: [{ t: 'scrip', n: 70 }] }] }] },
  { id: 'sap', title: 'Weeping Machine', icon: 'amber-mosquito', text: 'A husk kneels in the road, leaking coolant. It is not attacking. It is holding something out to you.', choices: [
    { label: 'Take it', hint: 'Xenotech', results: [{ p: 0.8, text: 'It powers down as soon as you do. Finished, maybe.', fx: [{ t: 'mat', m: 'xen', n: 7 }] }, { p: 0.2, text: 'It was holding a grenade.', fx: [{ t: 'hull', n: -0.18 }] }] },
    { label: 'Repair it', hint: '-12 Copperline', need: { m: 'cop', n: 12 }, results: [{ p: 1, text: 'It walks beside you for an hour, then teaches you something.', fx: [{ t: 'mat', m: 'cop', n: -12 }, { t: 'boon', n: 1 }, { t: 'xp', n: 40 }] }] }] },
];
