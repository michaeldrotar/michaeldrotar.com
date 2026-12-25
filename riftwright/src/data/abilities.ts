import type { AbilityDef } from './types';

const A: AbilityDef[] = [];
/** v entries written as "40*" scale with part power and damage stats. */
const ab = (
  id: string, name: string, icon: string, kind: AbilityDef['kind'], aim: AbilityDef['aim'], cd: number, cost: number,
  v: (number | string)[], desc: string, x: Partial<AbilityDef> = {},
) => A.push({
  id, name, icon, kind, aim, cd, cost, desc,
  v: v.map((n) => typeof n === 'string' ? parseFloat(n) : n), scaled: v.map((n) => typeof n === 'string'), ...x,
});

// Arms
ab('haymaker', 'Haymaker', 'mailed-fist', 'offense', 'dir', 7, 18, ['70*', 0.9], 'Lunge forward and punch for {1} damage, stunning for {2} s.', { range: 5, dt: 'kin' });
ab('chainarc', 'Chain Arc', 'lightning-arc', 'offense', 'unit', 7, 24, ['42*', 6], 'Lightning strikes for {1} and jumps between up to {2} enemies.', { range: 11, dt: 'arc' });
ab('shieldwall', 'Shield Wall', 'shield-reflect', 'defense', 'self', 11, 20, [3, 70], 'For {1} s take {2}% less damage from the front and reflect projectiles.');
ab('focusfire', 'Focus Fire', 'convergence-target', 'summon', 'unit', 9, 15, ['30*', 50, 6], 'Strike a target for {1}. Summons swarm it and deal {2}% more damage to it for {3} s.', { range: 13, dt: 'arc' });
ab('slam', 'Ground Slam', 'hammer-drop', 'offense', 'self', 8, 28, ['85*', 0.8], 'Smash the ground for {1} damage and stun for {2} s.', { radius: 5.2, dt: 'kin' });
ab('flashfreeze', 'Flash Freeze', 'frozen-block', 'offense', 'dir', 10, 30, ['55*', 1.8], 'Blast a cone for {1} and freeze everything in it for {2} s.', { range: 8.5, dt: 'cryo' });
ab('acidpool', 'Bile Pool', 'acid', 'offense', 'point', 9, 26, ['22*', 6], 'Leave a corrosive pool dealing {1} per second for {2} s.', { range: 11, radius: 3.6, dt: 'bio' });
ab('hook', 'Reel In', 'harpoon-chain', 'offense', 'dir', 8, 18, ['60*', 0.8], 'Harpoon the first enemy hit for {1}, drag it to you and stun it for {2} s.', { range: 15, dt: 'kin' });
ab('infest', 'Infest', 'maggot', 'summon', 'point', 11, 34, ['48*', 6], 'Infest an area for {1} damage over {2} s. Victims that die infested rise as thralls.', { range: 11, radius: 4, dt: 'bio' });
ab('rend', 'Rend', 'claw-slashes', 'offense', 'dir', 6.5, 20, ['62*', 2], 'Slash a wide arc for {1} and repair {2}% hull per enemy hit.', { range: 5, dt: 'bio' });
ab('overheat', 'Overheat', 'gunshot', 'offense', 'self', 16, 35, [5, 90], 'For {1} s your weapons fire {2}% faster.');
ab('railshot', 'Overcharged Shot', 'bullet-impacts', 'offense', 'dir', 11, 42, ['230*'], 'Charge briefly, then fire a slug that pierces everything in a line for {1}.', { range: 26, dt: 'kin' });
ab('bladerush', 'Blade Rush', 'light-sabers', 'mobility', 'dir', 7, 24, ['88*'], 'Dash through enemies, cutting each for {1}.', { range: 8, dt: 'therm' });
ab('bunkershot', 'Bunker Shot', 'spiral-thrust', 'offense', 'dir', 10, 34, ['300*', 1.2], 'Detonate the stake: {1} damage in a short line, stun for {2} s and recoil backward.', { range: 5.5, dt: 'kin' });
ab('sanctify', 'Sanctify', 'holy-grail', 'defense', 'self', 13, 36, ['26*', 6, 3], 'Bless the ground for {2} s: enemies burn for {1} per second, you repair {3}% hull per second.', { radius: 5, dt: 'arc' });
ab('voidrift', 'Void Orb', 'orb-direction', 'offense', 'dir', 12, 48, ['60*'], 'Launch a slow orb that pulses {1} void damage twice a second.', { range: 18, radius: 4, dt: 'void' });
ab('sunfall', 'Sunfall', 'sunbeams', 'offense', 'point', 14, 55, ['340*', 3], 'Leap and land like a falling star for {1}. Burning ground lingers for {2} s.', { range: 10, radius: 6, dt: 'therm' });
ab('whirl', 'Worldspin', 'spinning-blades', 'offense', 'self', 12, 45, ['54*', 3.5], 'Spin for {2} s, dealing {1} four times a second around you while moving freely.', { radius: 5, dt: 'kin' });
// Shoulders
ab('missiles', 'Rocket Salvo', 'missile-swarm', 'offense', 'point', 8, 24, ['21*', 8], '{2} rockets saturate an area for {1} each.', { range: 14, radius: 3.8, dt: 'therm' });
ab('drones', 'Launch Drones', 'delivery-drone', 'summon', 'self', 10, 30, [2], 'Launch {1} gun drones. They fight until destroyed.');
ab('turret', 'Deploy Turret', 'sentry-gun', 'summon', 'point', 12, 30, [22], 'Deploy a sentry turret for {1} s.', { range: 6 });
ab('barrier', 'Barrier', 'shield', 'defense', 'self', 10, 25, ['80*', 6], 'Gain a {1} shield for {2} s.');
ab('mines', 'Scatter Mines', 'land-mine', 'offense', 'point', 9, 24, ['58*', 5], 'Scatter {2} mines that explode for {1}.', { range: 7, radius: 2.4, dt: 'therm' });
ab('decoy', 'Decoy', 'target-dummy', 'defense', 'point', 13, 22, ['50*', 6], 'Deploy a decoy that draws enemies for {2} s, then bursts for {1}.', { range: 9, radius: 4, dt: 'kin' });
ab('mortar', 'Siege Shell', 'mortar', 'offense', 'point', 9, 32, ['135*'], 'A heavy shell lands after a short delay for {1} and sets the area burning.', { range: 18, radius: 4.4, dt: 'therm' });
ab('swarm', 'Micro-Missiles', 'rocket', 'offense', 'self', 9, 32, ['25*', 12], '{2} homing missiles seek nearby enemies for {1} each.', { range: 14, dt: 'therm' });
ab('teslaburst', 'Overload', 'electric', 'offense', 'self', 9, 34, ['95*', 0.7], 'Discharge for {1} around you and shock for {2} s.', { radius: 6.2, dt: 'arc' });
ab('mender', 'Launch Mender', 'health-capsule', 'summon', 'self', 18, 34, [24], 'Launch a repair drone that restores hull and parts for {1} s.');
ab('frostnova', 'Frost Nova', 'ice-spell-cast', 'offense', 'self', 11, 32, ['60*', 2], 'Freeze everything around you for {2} s and deal {1}.', { radius: 6.4, dt: 'cryo' });
ab('flakburst', 'Flak Curtain', 'bombing-run', 'defense', 'self', 12, 28, ['60*', 4], 'For {2} s destroy all projectiles near you, dealing {1} per second to enemies in range.', { radius: 6.5, dt: 'kin' });
ab('warhorn', 'War Horn', 'hunting-horn', 'defense', 'self', 14, 24, [4, 40], 'Taunt all nearby enemies for {1} s and gain {2}% damage reduction.', { radius: 13 });
ab('acidcask', 'Acid Cask', 'barrel-leak', 'offense', 'point', 9, 28, ['64*', '18*', 5], 'Burst for {1}, corrode armor and leave a pool dealing {2} per second for {3} s.', { range: 13, radius: 4, dt: 'bio' });
ab('scavenge', 'Scavenge', 'magnet', 'defense', 'self', 14, 20, [6, 3], 'Pull in every pickup on the map. Each one repairs {2} hull and a sliver of a part.');
ab('gravwell', 'Singularity', 'black-hole-bolas', 'offense', 'point', 14, 48, ['34*', 3], 'Drag enemies into a point for {2} s, dealing {1} per second, then collapse for triple.', { range: 14, radius: 7, dt: 'void' });
ab('bladehalo', 'Blade Halo', 'circular-saw', 'offense', 'self', 13, 36, ['30*', 7], 'Six extra blades orbit you for {2} s, cutting for {1} per pass.', { radius: 3.6, dt: 'kin' });
ab('prismbeam', 'Prism Sweep', 'laser-burst', 'offense', 'dir', 12, 46, ['120*', 1.6], 'Sweep a cutting laser across the field for {1} per second over {2} s.', { range: 17, dt: 'therm' });
ab('locusts', 'Loose Locusts', 'bee', 'summon', 'self', 13, 40, [9, 12], 'Release {1} locusts that live for {2} s.');
ab('reclaim', 'Reclaim', 'raise-zombie', 'summon', 'point', 11, 42, [5], 'Raise up to {1} recent corpses in the area as thralls.', { range: 15, radius: 9 });
ab('judgement', 'Judgement', 'pierced-heart', 'offense', 'point', 11, 44, ['170*', 4], 'A pillar of light hits for {1} and repairs {2}% hull per enemy struck.', { range: 14, radius: 4.2, dt: 'arc' });
ab('dome', 'Barrier Dome', 'lightning-dome', 'defense', 'self', 20, 44, [8], 'Plant a dome that blocks enemy projectiles for {1} s. You repair 2% hull per second inside.', { radius: 6.5 });
ab('meteorstorm', 'Meteor Storm', 'meteor-impact', 'offense', 'point', 22, 80, ['165*', 10], 'Call {2} meteors on a wide area for {1} each.', { range: 22, radius: 9, dt: 'therm' });
ab('broodcall', 'Brood Call', 'spider-alt', 'summon', 'self', 18, 60, [6, '70*'], 'Birth {1} thralls at once and pulse {2} damage around you.', { radius: 7, dt: 'bio' });
// Heads
ab('mark', 'Mark Target', 'targeting', 'offense', 'unit', 10, 12, [35, 7], 'The target takes {1}% more damage for {2} s.', { range: 17 });
ab('rally', 'Rally', 'rally-the-troops', 'summon', 'self', 14, 26, [6, 60], 'Repair all summons fully. For {1} s they attack {2}% faster.');
ab('rampage', 'Rampage', 'enrage', 'offense', 'self', 15, 20, [6, 45, 25], 'For {1} s gain {2}% attack speed and {3}% speed. Kills extend it.');
ab('ramcharge', 'Ram', 'bull-horns', 'mobility', 'dir', 9, 24, ['95*', 1], 'Charge forward, dealing {1}, shoving enemies aside and stunning for {2} s.', { range: 11, dt: 'kin' });
ab('fear', 'Dread Signal', 'skull-signet', 'defense', 'self', 14, 26, [2.5, '28*'], 'Nearby enemies flee for {1} s and take {2} damage.', { radius: 8, dt: 'void' });
ab('overclock', 'Overclock', 'time-trap', 'offense', 'self', 32, 20, [5], 'Reset all other cooldowns. Abilities cost half for {1} s.');
ab('dominate', 'Dominate', 'puppet', 'summon', 'unit', 16, 46, [18], 'Seize a non-boss enemy. It fights for you for {1} s.', { range: 12 });
ab('divineseal', 'Seal of Light', 'winged-shield', 'defense', 'self', 24, 40, [2.5, 12], 'Become immune to damage for {1} s and repair {2}% hull.');
ab('morphBeast', 'Beast Form', 'wolverine-claws', 'form', 'self', 14, 20, [12, 45], 'For {1} s: +{2}% attack speed, +30% speed, 6% leech, but weapon range is cut to 5.');
ab('timestop', 'Stillness', 'stopwatch', 'offense', 'self', 30, 70, [3.5], 'Everything but you stops for {1} s.', { radius: 26 });
// Backs
ab('leap', 'Rocket Leap', 'jump-across', 'mobility', 'point', 9, 22, ['48*'], 'Leap to a point, landing for {1} damage.', { range: 11, radius: 3.6, dt: 'therm' });
ab('selfrepair', 'Emergency Weld', 'auto-repair', 'defense', 'self', 16, 30, [16, 25], 'Repair {1}% hull and {2}% of your most damaged part.');
ab('nanitecloud', 'Nanite Cloud', 'dust-cloud', 'offense', 'self', 13, 36, ['26*', 7], 'A cloud follows you for {2} s: {1} damage per second to enemies, 1% hull per second to you.', { radius: 5, dt: 'bio' });
ab('cloak', 'Cloak', 'invisible', 'defense', 'self', 16, 28, [5, 200], 'Vanish for {1} s. Your next hit deals {2}% more damage.');
ab('surge', 'Surge', 'lightning-dissipation', 'offense', 'self', 13, 0, [100, 40], 'Your next ability deals {1}% more damage. Instantly restore {2} energy.');
ab('overdrive', 'Overdrive', 'sprint', 'mobility', 'self', 13, 22, [5, 55], 'Gain {2}% speed for {1} s and fire at full rate while moving.');
ab('morphSiege', 'Siege Form', 'cannon', 'form', 'self', 14, 20, [12, 45], 'For {1} s: +{2}% damage, +50% range, attacks splash, 30% less damage taken. You move at 25% speed.');
ab('blink', 'Blink', 'teleport', 'mobility', 'point', 7, 24, ['40*'], 'Teleport and burst for {1} where you land.', { range: 10, radius: 3, dt: 'void' });
ab('barrage', 'Full Barrage', 'missile-launcher', 'offense', 'point', 18, 62, ['46*', 20], '{2} heavy missiles walk across a wide area for {1} each.', { range: 20, radius: 7, dt: 'therm' });
ab('golem', 'Assemble Golem', 'robot-golem', 'summon', 'point', 30, 60, [40], 'Assemble a hulking golem that taunts and smashes for {1} s.', { range: 6 });
ab('morphSky', 'Skimmer Form', 'jet-fighter', 'form', 'self', 14, 20, [10, 60], 'For {1} s: +{2}% speed, fly over terrain, 25% dodge, fire at full rate while moving.');
ab('siphon', 'Soul Siphon', 'soul-vessel', 'defense', 'self', 14, 38, ['55*', 2.5], 'Drain nearby enemies for {1} and repair {2}% hull for each.', { radius: 8, dt: 'void' });
ab('novaburst', 'Ember Nova', 'fire-ring', 'offense', 'self', 13, 45, ['180*'], 'Erupt for {1} and ignite everything nearby.', { radius: 7.5, dt: 'therm' });
ab('storm', 'Unleash Storm', 'lightning-storm', 'offense', 'self', 20, 70, ['58*', 8], 'For {2} s lightning hits enemies near you for {1}, five times a second.', { radius: 12, dt: 'arc' });
ab('armydead', 'Army of the Lost', 'dread-skull', 'summon', 'self', 34, 90, [12, 20], 'Raise {1} thralls around you for {2} s, ignoring your summon cap.');
// Legs
ab('sidestep', 'Sidestep', 'dodging', 'mobility', 'dir', 5, 12, [0.35], 'Quick dash. You cannot be hit for {1} s.', { range: 5.5 });
ab('bulldoze', 'Bulldoze', 'bulldozer', 'mobility', 'dir', 9, 16, ['42*'], 'Plow forward, dealing {1} and pushing enemies along.', { range: 8, dt: 'kin' });
ab('brace', 'Brace', 'anchor', 'defense', 'self', 12, 14, [5, 35, 30], 'Anchor for {1} s: {2}% less damage taken and {3}% more range and attack speed. Moving cancels it.');
ab('pounce', 'Pounce', 'boot-stomp', 'mobility', 'point', 6.5, 16, ['52*', 0.5], 'Leap onto enemies for {1} and stun for {2} s.', { range: 9, radius: 2.8, dt: 'kin' });
ab('boost', 'Boost', 'rocket-thruster', 'mobility', 'dir', 6, 14, [30], 'Slide quickly and gain {1}% speed for 2 s.', { range: 8 });
ab('skitter', 'Skitter', 'spider-bot', 'mobility', 'self', 10, 16, [3, 40], 'For {1} s gain {2}% speed, walk through enemies and take 25% less damage.');
ab('drift', 'Burnout', 'tire-tracks', 'mobility', 'dir', 6, 16, ['30*', 4], 'Drift forward, leaving fire that burns for {1} per second for {2} s.', { range: 11, dt: 'therm' });
ab('quake', 'Quake Stomp', 'earth-crack', 'offense', 'self', 10, 30, ['110*', 1.2], 'Stomp for {1}. Enemies are slowed to a crawl for 3 s and stunned for {2} s.', { radius: 7, dt: 'kin' });
ab('phasewalk', 'Phase Walk', 'ghost', 'mobility', 'self', 10, 26, [2.5, 40], 'For {1} s you are untouchable, {2}% faster and pass through everything.');
// Chassis
ab('proteus', 'Shift Form', 'mecha-mask', 'form', 'self', 6, 12, [0], 'Cycle Siege, Beast and Skimmer. Each form lasts until you shift again.');

export const ABILITIES: Record<string, AbilityDef> = Object.fromEntries(A.map((a) => [a.id, a]));

export const describeAbility = (d: AbilityDef, power = 1) =>
  d.desc.replace(/\{(\d)\}/g, (_, i) => { const k = +i - 1; const n = d.v[k] * (d.scaled[k] ? power : 1); return n >= 10 ? String(Math.round(n)) : String(Math.round(n * 10) / 10); });
