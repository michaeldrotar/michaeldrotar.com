import { tierCost } from './materials';
import type { ChassisDef, Flags, Milestone, PartDef, PStats, SlotDef, SlotType, Tag, Terrain, WeaponDef } from './types';

type Extra = { stats?: PStats; flags?: Flags; weapon?: WeaponDef; ability?: string; icon?: string; milestones?: PartDef['milestones']; grip?: Terrain[] };
const P: PartDef[] = [];
const ICON: Record<SlotType, string> = { head: 'cyber-eye', arm: 'mechanical-arm', shoulder: 'missile-launcher', back: 'battery-pack', legs: 'robot-leg', mod: 'processor' };
const part = (slot: SlotType, tier: 1 | 2 | 3 | 4, id: string, name: string, tags: string, weight: number, desc: string, x: Extra = {}) => {
  const t = tags.split(' ') as Tag[]; P.push({ slot, tier, id, name, tags: t, weight, desc, cost: tierCost(tier, t[0], slot === 'mod' ? 0.6 : 1), icon: ICON[slot], ...x });
};
/** "Name|What it does|count+2 dmg*1.3" */
const ms = (...s: [string, string, string]) => s.map((t) => {
  const [name, text, ops] = t.split('|'); const m: Milestone = { name, text };
  for (const o of ops.split(' ')) { const r = /^([a-z]+)([+*])([\d.-]+)$/i.exec(o); if (!r) throw new Error('bad milestone ' + t); const k = r[1] as keyof WeaponDef; if (r[2] === '+') (m.add ??= {})[k] = +r[3]; else (m.mul ??= {})[k] = +r[3]; }
  return m;
}) as [Milestone, Milestone, Milestone];

/* ───────────── ARMS ───────────── */
part('arm', 1, 'rivetgun', 'Rivet Gun', 'works siege', 9, 'A construction rivet driver with the safety filed off. Quick, honest, cheap to replace.', { icon: 'nails',
  weapon: { kind: 'gun', aim: 'near', dt: 'kin', dmg: 7, rate: 3, range: 13, speed: 34, spread: 0.05, count: 1 },
  milestones: ms('Double Feed|Fires two rivets at once|count+1', 'Through-Rivets|Rivets pass through 3 aliens|pierce+3 dmg*1.25', 'Storm of Rivets|Twice the rate of fire and one more rivet|rate*2 count+1') });
part('arm', 1, 'scattergun', 'Scattergun', 'brawl siege', 11, 'Seven pellets of loose scrap. Devastating when you are close enough to regret it.', { icon: 'shotgun',
  weapon: { kind: 'gun', aim: 'near', dt: 'kin', dmg: 5.6, rate: 1.1, range: 8.5, speed: 32, count: 7, spread: 0.42, knock: 1.4 },
  milestones: ms('Double Barrel|Six more pellets|count+6', 'Dragon Shells|Pellets set aliens on fire|status+1 amt+0.35 dmg*1.3', 'Breach Load|Pellets pierce and hit twice as hard|pierce+2 dmg*2') });
part('arm', 1, 'pilefist', 'Pile Fist', 'brawl', 13, 'A hydraulic fist. Knocks lighter aliens off their feet.', { icon: 'mailed-fist',
  weapon: { kind: 'melee', aim: 'near', dt: 'kin', dmg: 26, rate: 1.15, range: 4.4, arc: 1.7, knock: 3 },
  milestones: ms('Haymaker|Every third punch hits for triple|nth+3', 'Shockwave|Punches burst on impact|splash+2.6 dmg*1.25', 'Freight Fist|Twice the damage, and it stuns|dmg*2 stun+0.6') });
part('arm', 1, 'buzzsaw', 'Buzzsaw', 'brawl works', 11, 'Fast circular saw that chews through everything in a wide sweep.', { icon: 'circular-saw',
  weapon: { kind: 'melee', aim: 'near', dt: 'kin', dmg: 7.5, rate: 3.2, range: 4, arc: 2.3 },
  milestones: ms('Wider Blade|Cuts all the way around you|arc*2.6', 'Bone Teeth|Repairs you for 3% of its damage|leech+0.03 dmg*1.4', 'Runaway Motor|Twice the speed, longer reach|rate*2 range*1.3') });
part('arm', 1, 'arcwelder', 'Arc Welder', 'arcane hive', 8, 'Shop welder run at triple voltage. The arc jumps between nearby targets.', { icon: 'lightning-arc',
  weapon: { kind: 'chain', aim: 'near', dt: 'arc', dmg: 21, rate: 1.8, range: 11, chain: 4 },
  milestones: ms('Long Lead|Jumps to 3 more aliens|chain+3', 'Overload|Shocked aliens stop for a moment|stun+0.45 dmg*1.3', 'Thunderhead|Two arcs at once, each stronger|count+1 dmg*1.5') });
part('arm', 1, 'blowtorch', 'Blowtorch', 'arcane works', 8, 'Short cone of flame. Sets targets burning.', { icon: 'flamethrower',
  weapon: { kind: 'cone', aim: 'fresh', dt: 'therm', dmg: 2.8, rate: 5, range: 7, arc: 0.75, status: 'burn', amt: 0.4 },
  milestones: ms('Wide Nozzle|A much wider flame|arc*1.8', 'White Heat|Longer flame, twice the burn|range*1.35 amt*2', 'Everything Burns|Double damage, and the ground stays lit|dmg*2 pool+0.35') });
part('arm', 1, 'scrapshield', 'Scrap Bulwark', 'aegis', 16, 'A door. A very thick door.', { icon: 'shield-bash', stats: { armor: 6, resist: 0.05 },
  weapon: { kind: 'melee', aim: 'near', dt: 'kin', dmg: 26, rate: 0.95, range: 4, arc: 1.7, knock: 3.4 },
  milestones: ms('Slammed Door|Wider bash that stuns|arc*1.5 stun+0.5', 'Ringing Steel|Every bash gives you a small shield|shield+5 dmg*1.4', 'Closing Time|Bashes throw everything back, hard|knock*2.5 dmg*2 splash+2') });
part('arm', 1, 'baton', 'Swarm Baton', 'hive', 6, 'Signal wand. Whatever it paints, your machines tear apart.', { icon: 'convergence-target', stats: { summon: 0.12 },
  weapon: { kind: 'homing', aim: 'big', dt: 'arc', dmg: 21, rate: 1.5, range: 13, speed: 20, count: 1 },
  milestones: ms('Triplets|Three bolts instead of one|count+2', 'Painted|Bolts shock what they hit|status+3 amt+0.5 dmg*1.3', 'Grand Finale|Bolts burst on impact and hit harder|splash+2 dmg*1.7') });
part('arm', 1, 'drill', 'Mining Drill', 'works brawl', 12, 'Meant for ore. Does not much care whether the ore is alive.', { icon: 'drill',
  weapon: { kind: 'melee', aim: 'big', dt: 'kin', dmg: 10, rate: 2.5, range: 3.9, arc: 1, ramp: 0.8 },
  milestones: ms('Core Bit|Longer, and corrodes armor|range*1.35 status+4 amt+1', 'Deep Bore|Ramps up much higher on one target|ramp+1.6', 'Strike the Mother Lode|Double damage in a wider arc|dmg*2 arc*1.6') });

part('arm', 2, 'autocannon', 'Autocannon', 'siege', 17, 'Belt-fed 40 mm. Steady, punchy, long legs.', { icon: 'cannon',
  weapon: { kind: 'gun', aim: 'big', dt: 'kin', dmg: 23, rate: 1.9, range: 15, speed: 40, spread: 0.03, size: 1.3, count: 1 },
  milestones: ms('High Explosive|Shells burst on impact|splash+2.2', 'Twin Mount|Fires two shells|count+1', 'Fortress Gun|Double damage, longer reach|dmg*2 range*1.25') });
part('arm', 2, 'breaker', 'Breaker Hammer', 'brawl', 24, 'Demolition hammer. Every swing lands on a crowd, not a target.', { icon: 'thor-hammer',
  weapon: { kind: 'melee', aim: 'pack', dt: 'kin', dmg: 56, rate: 0.75, range: 5, arc: 2.6, knock: 3.5 },
  milestones: ms('Ground Slam|Hits all the way around and stuns|arc*2.5 stun+0.5', 'Aftershock|A second shockwave follows each swing|splash+3.5', 'Demolition|Double damage, much faster|dmg*2 rate*1.4') });
part('arm', 2, 'cryojet', 'Cryo Sprayer', 'arcane', 13, 'Coolant cone. Slows, then freezes solid.', { icon: 'ice-spear',
  weapon: { kind: 'cone', aim: 'fresh', dt: 'cryo', dmg: 4.4, rate: 5, range: 8.5, arc: 0.7, status: 'chill', amt: 0.16 },
  milestones: ms('Fan Nozzle|A much wider spray|arc*1.8', 'Deep Freeze|Frozen aliens stay frozen twice as long|freeze+1 dmg*1.4', 'Absolute Zero|Double damage and reach|dmg*2 range*1.4') });
part('arm', 2, 'pulselaser', 'Pulse Laser', 'arcane siege', 12, 'Continuous beam that gets hotter the longer it stays on one target.', { icon: 'laser-turret',
  weapon: { kind: 'beam', aim: 'big', dt: 'therm', dmg: 3.7, rate: 8, range: 14, ramp: 1.4, count: 1 },
  milestones: ms('Split Lens|Two beams on two targets|count+1', 'Burn Through|The beam passes through everything in line|pierce+20', 'Sunlance|Ramps twice as high, double damage|ramp*2 dmg*2') });
part('arm', 2, 'plasmacaster', 'Plasma Caster', 'arcane', 15, 'Lobs unstable orbs that splash on impact.', { icon: 'plasma-bolt',
  weapon: { kind: 'gun', aim: 'pack', dt: 'therm', dmg: 28, rate: 1.15, range: 13, speed: 21, splash: 2.6, size: 2, count: 1 },
  milestones: ms('Unstable Core|Much bigger blasts|splash*1.6', 'Triple Cast|Three orbs in a fan|count+2 spread+0.3', 'Small Suns|Double damage, and blasts leave fire|dmg*2 pool+0.4') });
part('arm', 2, 'spitter', 'Bile Projector', 'grave arcane', 13, 'A Brood gland in a steel jacket. Corrodes armor off anything it touches.', { icon: 'acid-blob',
  weapon: { kind: 'lob', aim: 'fresh', dt: 'bio', dmg: 20, rate: 1.1, range: 13, speed: 17, splash: 2.2, status: 'corrode', amt: 1, count: 1 },
  milestones: ms('Puddles|Leaves acid on the ground|pool+0.4', 'Second Gland|Two more globs each time|count+2', 'Melt|Double damage, corrodes twice as fast|dmg*2 amt*2') });
part('arm', 2, 'harpoon', 'Grapple Harpoon', 'brawl shade', 16, 'Barbed line on a dockyard winch. Bring them to you.', { icon: 'harpoon-chain',
  weapon: { kind: 'gun', aim: 'big', dt: 'kin', dmg: 44, rate: 1.1, range: 13, speed: 38, pierce: 1, size: 1.4, pull: 2.5, count: 1 },
  milestones: ms('Barbed|Always a critical hit on healthy aliens|crit+0.5', 'Longline|Pierces 5 aliens and drags them all|pierce+4 pull*1.6', 'Whaler|Three harpoons, each stronger|count+2 spread+0.25 dmg*1.3') });
part('arm', 2, 'nanitefist', 'Nanite Gauntlet', 'grave hive', 12, 'Seeds its victims with nanites. Some of them get back up, on your side.', { icon: 'raise-zombie', stats: { summon: 0.1 },
  weapon: { kind: 'homing', aim: 'weak', dt: 'bio', dmg: 22, rate: 1.6, range: 12, speed: 18, raise: 0.14, count: 1 },
  milestones: ms('Two Hands|Two swarms at once|count+1', 'Persuasive|Twice the chance to raise the dead|raise*2 dmg*1.3', 'Good Morning|Double damage; one kill in two gets up|dmg*2 raise+0.22') });
part('arm', 2, 'reaperclaw', 'Reaper Claw', 'brawl grave', 17, 'Brood scythe-limb wired to a hydraulic elbow. Drinks what it cuts.', { icon: 'claw-slashes',
  weapon: { kind: 'melee', aim: 'weak', dt: 'bio', dmg: 24, rate: 1.7, range: 4.7, arc: 1.9, leech: 0.03 },
  milestones: ms('Long Limb|Longer reach, wider cut|range*1.3 arc*1.4', 'Thirst|Repairs twice as much|leech*2 dmg*1.25', 'Harvest|Double damage; finishes the nearly dead|dmg*2 execute+0.2') });

part('arm', 3, 'thresher', 'Thresher Gatling', 'siege', 29, 'Six barrels. Spins up to an absurd rate of fire.', { icon: 'minigun',
  weapon: { kind: 'gun', aim: 'near', dt: 'kin', dmg: 12, rate: 5.6, range: 15, speed: 42, spread: 0.1, ramp: 1, count: 1 },
  milestones: ms('Hot Barrels|Spins up twice as far|ramp*2', 'Tracer Rounds|Bullets pierce and ignite|pierce+2 status+1 amt+0.2', 'Lead Weather|Double the bullets|count+1 spread+0.08 dmg*1.2') });
part('arm', 3, 'railspike', 'Railspike', 'siege shade', 27, 'Accelerates a tungsten spike through a whole line of aliens.', { icon: 'bullet-impacts',
  weapon: { kind: 'gun', aim: 'big', dt: 'kin', dmg: 92, rate: 0.6, range: 20, speed: 80, pierce: 6, size: 1.7, count: 1 },
  milestones: ms('Hairline|+30% critical chance|crit+0.3', 'Capacitor Bank|Fires much faster|rate*1.6', 'Through the World|Pierces everything, double damage|pierce+40 dmg*2') });
part('arm', 3, 'plasmablade', 'Plasma Blade', 'shade brawl', 18, 'A sheet of contained plasma. Silent until it is not.', { icon: 'energy-sword', stats: { crit: 0.08 },
  weapon: { kind: 'melee', aim: 'near', dt: 'therm', dmg: 40, rate: 1.8, range: 5.2, arc: 2.3 },
  milestones: ms('Flashing Edge|+25% critical chance|crit+0.25', 'Dancing Blade|Cuts all the way around, faster|arc*2.7 rate*1.25', 'Sheet Lightning|Double damage, much longer|dmg*2 range*1.4') });
part('arm', 3, 'pilebunker', 'Pilebunker', 'brawl siege', 34, 'One explosive stake. One target. One very short conversation.', { icon: 'spiral-thrust',
  weapon: { kind: 'melee', aim: 'big', dt: 'kin', dmg: 120, rate: 0.6, range: 5, arc: 0.9, knock: 5 },
  milestones: ms('Blast Stake|The stake explodes|splash+3', 'Second Stake|Fires twice as often|rate*1.8', 'Last Word|Double damage; stuns even giants|dmg*2 stun+1.2') });
part('arm', 3, 'aegismaul', 'Aegis Maul', 'aegis brawl', 28, 'Blessed by a very superstitious welder. Each hit patches your own plating.', { icon: 'flanged-mace', stats: { healing: 0.1 },
  weapon: { kind: 'melee', aim: 'pack', dt: 'arc', dmg: 58, rate: 1, range: 4.9, arc: 2.2, heal: 1.2 },
  milestones: ms('Blessed Weld|Each hit repairs more|heal*2', 'Radiance|Swings burst with light|splash+3 dmg*1.2', 'Sermon|Double damage, and each swing shields you|dmg*2 shield+10') });
part('arm', 3, 'cryolance', 'Cryolance', 'arcane siege', 20, 'Freezing beam that shatters whatever it finishes.', { icon: 'frozen-arrow', flags: { shatter: 1 },
  weapon: { kind: 'beam', aim: 'big', dt: 'cryo', dmg: 5.6, rate: 8, range: 15, ramp: 1, status: 'chill', amt: 0.05, count: 1 },
  milestones: ms('Forked Lance|Two beams on two targets|count+1', 'Permafrost|Freezes twice as fast, and longer|amt*2 freeze+0.8', 'Glacier Line|Passes through everything, double damage|pierce+20 dmg*2') });
part('arm', 3, 'embermaw', 'Ember Maw', 'arcane brawl', 23, 'Breathes a wall of liquid emberite.', { icon: 'dragon-breath', stats: { therm: 0.1 },
  weapon: { kind: 'cone', aim: 'pack', dt: 'therm', dmg: 9.5, rate: 5, range: 9.5, arc: 0.9, status: 'burn', amt: 0.45 },
  milestones: ms('Wide Jaw|A much wider breath|arc*1.8', 'Slag|The ground keeps burning|pool+0.4', 'Dragon|Double damage and longer reach|dmg*2 range*1.35') });

part('arm', 4, 'voidscepter', 'Void Scepter', 'arcane grave', 24, 'Bolts of nothing that hunt on their own. Do not look at the tip.', { icon: 'orb-wand',
  weapon: { kind: 'homing', aim: 'big', dt: 'void', dmg: 54, rate: 1.8, range: 16, speed: 21, pierce: 2, size: 1.5, count: 1 },
  milestones: ms('Three Wishes|Three bolts|count+2', 'Hungry|Bolts pull aliens in as they pass|pull+2 pierce+3', 'Nothing At All|Double damage, and it bursts|dmg*2 splash+2.5') });
part('arm', 4, 'sunbreaker', 'Sunbreaker', 'aegis arcane', 38, 'A hammer with a small star in it. The star is angry.', { icon: 'sunbeams',
  weapon: { kind: 'melee', aim: 'pack', dt: 'therm', dmg: 140, rate: 0.9, range: 5.8, arc: 2.8, splash: 3, knock: 3, status: 'burn', amt: 0.5 },
  milestones: ms('Corona|Much bigger blasts|splash*1.7', 'Daybreak|Swings faster and heals you|rate*1.5 heal+2', 'Supernova|Double damage, burning ground|dmg*2 pool+0.5') });
part('arm', 4, 'worldsaw', 'Worldsaw', 'brawl works', 40, 'Cut from the teeth of the Maw. Fells mountains, removes legs.', { icon: 'spinning-blades',
  weapon: { kind: 'melee', aim: 'near', dt: 'kin', dmg: 34, rate: 4.2, range: 5.6, arc: 2.8, leech: 0.012 },
  milestones: ms('Worldspin|Cuts all the way around you|arc*2.5', 'Deep Teeth|Tears armor away, hits harder|status+4 amt+1 dmg*1.4', 'Continental|Double damage, enormous reach|dmg*2 range*1.35') });
part('arm', 4, 'singer', 'Choirsong Rail', 'shade siege', 26, 'Every shot is a note. Every fourth note is fatal.', { icon: 'crystal-shine', stats: { crit: 0.12 },
  weapon: { kind: 'gun', aim: 'big', dt: 'void', dmg: 80, rate: 1, range: 21, speed: 90, pierce: 8, size: 1.8, nth: 4, count: 1 },
  milestones: ms('Harmony|Two notes at once|count+1 spread+0.1', 'Allegro|Sings much faster|rate*1.6', 'Requiem|Double damage, pierces everything|dmg*2 pierce+40') });

/* ───────────── SHOULDERS ───────────── */
part('shoulder', 1, 'missilepod', 'Missile Pod', 'siege', 10, 'Dumb rockets for the densest crowd in reach.', { icon: 'missile-swarm',
  weapon: { kind: 'lob', aim: 'pack', dt: 'therm', dmg: 15, rate: 0.34, range: 17, speed: 20, splash: 2.4, count: 4 },
  milestones: ms('Full Rack|Four more rockets|count+4', 'Heavy Warheads|Bigger blasts, more damage|splash*1.4 dmg*1.4', 'Saturation|Reloads twice as fast and burns the ground|rate*2 pool+0.3') });
part('shoulder', 1, 'dronebay', 'Drone Bay', 'hive', 11, 'Gun drones that circle you and shoot what they like.', { icon: 'delivery-drone',
  weapon: { kind: 'drone', aim: 'near', dt: 'kin', dmg: 11, rate: 1.8, range: 12, count: 3, dur: 60 },
  milestones: ms('Third Wing|Two more drones|count+2', 'Shared Targeting|Drones hit harder and faster|dmg*1.4 rate*1.3', 'Air Force|Three more drones, double damage|count+3 dmg*2') });
part('shoulder', 1, 'turretkit', 'Turret Kit', 'works hive siege', 12, 'Folds out into a sentry gun wherever you happen to be.', { icon: 'sentry-gun',
  weapon: { kind: 'turret', aim: 'near', dt: 'kin', dmg: 21, rate: 0.13, range: 14, count: 1, dur: 20 },
  milestones: ms('Spare Kit|Drops two at a time|count+1', 'Belt-Fed|Turrets last longer and hit harder|dur*1.5 dmg*1.5', 'Gun Line|Twice as often, double damage|rate*2 dmg*2') });
part('shoulder', 1, 'shieldproj', 'Shield Projector', 'aegis', 9, 'Wraps the mech in a shield every few seconds.', { icon: 'shield',
  weapon: { kind: 'ward', aim: 'self', dt: 'arc', dmg: 0, rate: 0.12, range: 0, shield: 24 },
  milestones: ms('Quick Charge|Recharges much faster|rate*1.6', 'Repulse|Each new shield blasts aliens back|boom+40 splash+5 knock+4', 'Bastion|Double shield|shield*2') });
part('shoulder', 1, 'minelayer', 'Mine Layer', 'works siege', 11, 'Leaves proximity mines wherever you have been.', { icon: 'land-mine',
  weapon: { kind: 'mines', aim: 'self', dt: 'therm', dmg: 44, rate: 0.65, range: 0, splash: 2.6, count: 1, dur: 20 },
  milestones: ms('Scatter|Two mines at a time|count+1', 'Shaped Charges|Bigger blasts, more damage|splash*1.35 dmg*1.5', 'Minefield|Three more, double damage|count+3 dmg*2') });
part('shoulder', 1, 'decoy', 'Decoy Launcher', 'shade', 7, 'Inflatable mech. Surprisingly convincing to a skitterling.', { icon: 'target-dummy',
  weapon: { kind: 'turret', aim: 'self', dt: 'therm', dmg: 0, rate: 0.09, range: 12, count: 1, dur: 6, boom: 70, splash: 4, pull: 1 },
  milestones: ms('Party Trick|Two decoys|count+1', 'Overpressure|Much bigger bang|boom*1.8 splash*1.3', 'Crowd Pleaser|Twice as often, double bang|rate*2 boom*2') });
part('shoulder', 2, 'mortar', 'Siege Mortar', 'siege', 20, 'Slow shell, large hole, long fire.', { icon: 'mortar',
  weapon: { kind: 'lob', aim: 'pack', dt: 'therm', dmg: 90, rate: 0.36, range: 22, speed: 15, splash: 4, count: 1, pool: 0.15 },
  milestones: ms('Bracketing|Fires three shells|count+2', 'Bunker Shells|Bigger, harder|splash*1.3 dmg*1.4', 'Rolling Barrage|Twice as often; the ground burns longer|rate*2 pool+0.35') });
part('shoulder', 2, 'swarmrack', 'Swarm Rack', 'siege hive', 16, 'Micro-missiles that pick their own targets.', { icon: 'rocket',
  weapon: { kind: 'homing', aim: 'near', dt: 'therm', dmg: 13, rate: 0.5, range: 17, speed: 19, splash: 1.3, count: 6 },
  milestones: ms('Overfull|Five more missiles|count+5', 'Nose Cones|Bigger blasts, more damage|splash*1.6 dmg*1.3', 'Locust Protocol|Reloads twice as fast, hits harder|rate*2 dmg*1.3') });
part('shoulder', 2, 'teslacoil', 'Tesla Coil', 'arcane', 14, 'Zaps anything that wanders close.', { icon: 'lightning-dissipation',
  weapon: { kind: 'chain', aim: 'near', dt: 'arc', dmg: 15, rate: 1.9, range: 7, chain: 1, count: 1 },
  milestones: ms('Tall Coil|Longer reach, one more jump|range*1.5 chain+1', 'Three Prongs|Two more arcs|count+2', 'Storm Coil|Double damage and jumps|dmg*2 chain+3') });
part('shoulder', 2, 'menderbay', 'Mender Bay', 'aegis hive', 14, 'A repair drone that welds you back together mid-fight.', { icon: 'health-capsule', stats: { healing: 0.1 },
  weapon: { kind: 'mender', aim: 'self', dt: 'arc', dmg: 0, rate: 0.5, range: 0, heal: 2.6 },
  milestones: ms('Second Opinion|Repairs 60% more|heal*1.6', 'Field Dressing|Works faster; also grants shield|rate*1.4 shield+3', 'Full Service|Double repair|heal*2') });
part('shoulder', 2, 'frostnova', 'Frost Emitter', 'arcane aegis', 13, 'Flash-freezes everything around you.', { icon: 'ice-spell-cast',
  weapon: { kind: 'nova', aim: 'self', dt: 'cryo', dmg: 34, rate: 0.22, range: 7, status: 'chill', amt: 0.6 },
  milestones: ms('Cold Front|Much larger|range*1.45', 'Hard Freeze|Freezes everything it touches|amt+0.5 freeze+0.6', 'Ice Age|Twice as often, double damage|rate*2 dmg*2') });
part('shoulder', 2, 'flakbattery', 'Flak Battery', 'aegis siege', 18, 'Shoots incoming projectiles out of the air. Aliens too.', { icon: 'bombing-run', flags: { flak: 1 },
  weapon: { kind: 'gun', aim: 'near', dt: 'kin', dmg: 11, rate: 2.2, range: 11, speed: 40, splash: 1.7, spread: 0.1, count: 1 },
  milestones: ms('Quad Mount|Two more barrels|count+2 spread+0.12', 'Proximity Fuse|Bigger bursts|splash*1.7 dmg*1.2', 'Iron Rain|Double rate of fire, more damage|rate*2 dmg*1.3') });
part('shoulder', 2, 'warhorn', 'War Horn', 'brawl aegis', 15, 'Loud enough to push.', { icon: 'hunting-horn', stats: { armor: 6 },
  weapon: { kind: 'nova', aim: 'self', dt: 'kin', dmg: 30, rate: 0.26, range: 7.5, knock: 6 },
  milestones: ms('Second Note|Sounds much more often|rate*1.7', 'Brown Note|Stuns what it hits|stun+0.9 dmg*1.3', 'Last Trumpet|Double damage, much larger|dmg*2 range*1.35') });
part('shoulder', 2, 'acidcask', 'Acid Cask', 'grave arcane', 14, 'Throws drums of refined bile.', { icon: 'barrel-leak',
  weapon: { kind: 'lob', aim: 'pack', dt: 'bio', dmg: 30, rate: 0.36, range: 16, speed: 16, splash: 3.2, status: 'corrode', amt: 1, pool: 0.5, count: 1 },
  milestones: ms('Two Drums|Throws one more|count+1', 'Concentrate|Pools hurt twice as much|pool*2', 'Chemical Spill|Bigger, stronger, more often|splash*1.4 dmg*1.6 rate*1.4') });
part('shoulder', 2, 'dockarm', 'Dock Manipulator', 'works', 16, 'A second pair of hands. Picks things up, and throws them.', { icon: 'cargo-crane', stats: { magnet: 0.5 },
  weapon: { kind: 'lob', aim: 'big', dt: 'kin', dmg: 56, rate: 0.65, range: 14, speed: 22, splash: 1.8, knock: 2, count: 1 },
  milestones: ms('Both Hands|Throws two at a time|count+1', 'Engine Blocks|Heavier things, bigger splash|dmg*1.6 splash*1.4', 'Moving Day|Twice as often, and it stuns|rate*2 stun+0.8') });
part('shoulder', 3, 'gravwell', 'Gravity Well', 'arcane grave', 22, 'Folds space into a point. Everything nearby falls in.', { icon: 'black-hole-bolas',
  weapon: { kind: 'well', aim: 'pack', dt: 'void', dmg: 20, rate: 0.18, range: 16, splash: 6, dur: 3, pull: 8, count: 1 },
  milestones: ms('Collapse|Ends in a blast|boom+120', 'Heavier|Larger, lasts longer|splash*1.3 dur*1.5', 'Two Body Problem|Opens two wells, double damage|count+1 dmg*2') });
part('shoulder', 3, 'bladehalo', 'Blade Halo', 'brawl shade', 22, 'Saw blades on a magnetic orbit.', { icon: 'circular-sawblade',
  weapon: { kind: 'orbit', aim: 'self', dt: 'kin', dmg: 44, rate: 2.8, range: 4.4, count: 3 },
  milestones: ms('More Blades|Two more blades|count+2', 'Wide Orbit|Larger circle, more damage|range*1.35 dmg*1.3', 'Sawmill|Three more, double damage|count+3 dmg*2') });
part('shoulder', 3, 'prism', 'Prism Battery', 'arcane siege', 23, 'A cutting laser that goes through the whole queue.', { icon: 'laser-burst',
  weapon: { kind: 'beam', aim: 'pack', dt: 'therm', dmg: 7.5, rate: 8, range: 18, pierce: 40, count: 1 },
  milestones: ms('Refraction|A second beam|count+1', 'Focused|+60% damage, longer|dmg*1.6 range*1.2', 'Spectrum|Two more beams|count+2') });
part('shoulder', 3, 'locusthive', 'Locust Hive', 'hive grave', 21, 'The locusts do not live long, but they live loudly.', { icon: 'bee', stats: { summon: 0.12 },
  weapon: { kind: 'drone', aim: 'near', dt: 'bio', dmg: 12, rate: 2, range: 14, count: 5, dur: 12 },
  milestones: ms('Overcrowded|Four more locusts|count+4', 'Venom|Bites corrode, and hurt more|status+4 amt+0.4 dmg*1.4', 'Plague Year|Five more, double damage|count+5 dmg*2') });
part('shoulder', 3, 'reclaimer', 'Reclaimer Obelisk', 'grave', 22, 'Broadcasts a waking signal to the recently dead.', { icon: 'dread-skull', stats: { summon: 0.1 },
  weapon: { kind: 'strike', aim: 'weak', dt: 'bio', dmg: 38, rate: 0.8, range: 16, splash: 1.8, raise: 0.3, count: 1 },
  milestones: ms('Louder|Two signals at once|count+1', 'Roll Call|Larger; raises more|splash*1.4 raise+0.25', 'Everyone Up|Double damage, twice as often|dmg*2 rate*2') });
part('shoulder', 3, 'judgement', 'Judgement Lance', 'aegis arcane', 24, 'Calls down a pillar of light. It hurts them. It mends you.', { icon: 'pierced-heart',
  weapon: { kind: 'strike', aim: 'big', dt: 'arc', dmg: 105, rate: 0.45, range: 18, splash: 2.6, heal: 1, count: 1 },
  milestones: ms('Two Witnesses|A second pillar|count+1', 'Mercy|Heals more, and shields|heal*2 shield+4', 'Verdict|Double damage, much larger|dmg*2 splash*1.4') });
part('shoulder', 3, 'dome', 'Barrier Dome', 'aegis works', 25, 'A serious shield, on a serious timer.', { icon: 'lightning-dome',
  weapon: { kind: 'ward', aim: 'self', dt: 'arc', dmg: 0, rate: 0.085, range: 0, shield: 70 },
  milestones: ms('Fast Coils|Recharges much faster|rate*1.6', 'Backlash|Each new dome blasts aliens away|boom+110 splash+7 knock+5', 'Cathedral|Double shield|shield*2') });
part('shoulder', 4, 'meteor', 'Meteor Uplink', 'siege arcane', 32, 'A phone line to something in orbit that throws rocks.', { icon: 'meteor-impact',
  weapon: { kind: 'strike', aim: 'pack', dt: 'therm', dmg: 190, rate: 0.4, range: 22, splash: 4.4, count: 1 },
  milestones: ms('Party Line|Two more meteors|count+2', 'Bigger Rocks|Larger and harder|splash*1.35 dmg*1.4', 'Extinction|Twice as often; everything burns|rate*2 pool+0.4') });
part('shoulder', 4, 'broodcrown', 'Brood Sovereign Sac', 'hive grave', 30, 'It still thinks it is a queen. Let it.', { icon: 'spider-alt', stats: { summon: 0.25 },
  weapon: { kind: 'drone', aim: 'near', dt: 'bio', dmg: 26, rate: 1.2, range: 14, count: 4, dur: 25, size: 2 },
  milestones: ms('Clutch|Three more thralls|count+3', 'Royal Jelly|Thralls hit harder and faster|dmg*1.5 rate*1.3', 'Long Live|Four more, double damage|count+4 dmg*2') });

/* ───────────── HEADS ───────────── */
part('head', 1, 'optic', 'Basic Optic', 'works', 4, 'One lens, mostly clean.', { stats: { radar: 22, crit: 0.04 }, icon: 'cyber-eye' });
part('head', 1, 'foreman', 'Foreman Helm', 'works', 5, 'Hard hat for a six-ton worker.', { stats: { radar: 16, magnet: 0.4, armor: 3 }, icon: 'mining-helmet' });
part('head', 1, 'visor', 'Targeting Visor', 'shade siege', 4, 'Picks the ugliest one in the room.', { ability: 'mark', stats: { radar: 28, crit: 0.05 }, icon: 'targeting' });
part('head', 2, 'crown', 'Command Crown', 'hive', 7, 'More antennae, more friends.', { ability: 'rally', stats: { radar: 24, summon: 0.15 }, icon: 'radar-dish' });
part('head', 2, 'berserker', 'Berserker Grille', 'brawl', 9, 'Bypasses every limiter in the chassis for a few loud seconds.', { ability: 'rampage', stats: { radar: 12, melee: 0.12 }, icon: 'enrage' });
part('head', 2, 'ramskull', 'Ram Skull', 'brawl aegis', 13, 'Carapace horn bolted to a reinforced neck.', { ability: 'ramcharge', stats: { radar: 12, armor: 6 }, icon: 'bull-horns' });
part('head', 2, 'siegescope', 'Siege Scope', 'siege', 7, 'Sees the whole field, and has opinions about it.', { flags: { stationary: 1 }, stats: { radar: 46, range: 0.12 }, icon: 'spyglass' });
part('head', 2, 'deathmask', 'Death Mask', 'grave shade', 8, 'Half a skull, half a radio. The dead hear it.', { flags: { raise: 0.05 }, stats: { radar: 20, leech: 0.005 }, ability: 'fear', icon: 'skull-signet' });
part('head', 3, 'oracle', 'Oracle Array', 'arcane', 10, 'Predicts the next four seconds.', { ability: 'overclock', stats: { radar: 38, haste: 0.15 }, icon: 'all-seeing-eye' });
part('head', 3, 'psimask', 'Psi Mask', 'grave arcane', 10, 'A Choir face on a machine. Talks aliens into switching sides.', { ability: 'dominate', stats: { radar: 28, void: 0.15 }, icon: 'puppet' });
part('head', 3, 'halo', 'Halo Beacon', 'aegis', 11, 'Seals the mech in light. Nothing gets in.', { ability: 'divineseal', stats: { radar: 24, healing: 0.2, shield: 25 }, icon: 'winged-shield' });
part('head', 3, 'chimera', 'Chimera Core Mask', 'shift', 11, 'Rewrites itself each time you change shape.', { flags: { formSurge: 1 }, stats: { radar: 22, hullPct: 0.06, speedPct: 0.04 }, ability: 'morphBeast', icon: 'mecha-mask' });
part('head', 4, 'sovereign', 'Sovereign Visage', 'arcane shade', 14, 'It was looking at the planet. Now it looks where you tell it.', { ability: 'timestop', stats: { radar: 60, haste: 0.15, crit: 0.12 }, icon: 'stopwatch' });

/* ───────────── BACKS ───────────── */
part('back', 1, 'auxreactor', 'Auxiliary Reactor', 'arcane works', 14, 'More power for everything.', { stats: { haste: 0.15, dmg: 0.06 }, icon: 'battery-pack' });
part('back', 1, 'jumpjets', 'Jump Jets', 'shade brawl', 11, 'Leap over the problem and land on a different one.', { ability: 'leap', icon: 'jump-across' });
part('back', 1, 'fixer', 'Repair Rig', 'aegis works', 12, 'Articulated welding arms that patch the hull mid-battle.', { ability: 'selfrepair', stats: { repair: 0.6 }, icon: 'auto-repair' });
part('back', 1, 'ammorack', 'Ammo Rack', 'siege', 13, 'Fire faster. Try not to get hit in it.', { stats: { rate: 0.15 }, icon: 'machine-gun-magazine' });
part('back', 2, 'nanitehive', 'Nanite Hive', 'grave hive', 15, 'A cloud that eats aliens and spits out repairs.', { ability: 'nanitecloud', stats: { repair: 0.5 }, icon: 'dust-cloud' });
part('back', 2, 'cloak', 'Cloak Generator', 'shade', 11, 'Bends light. Your first strike from stealth hits very hard.', { ability: 'cloak', stats: { speedPct: 0.05 }, icon: 'invisible' });
part('back', 2, 'capacitor', 'Capacitor Bank', 'arcane', 15, 'Dump everything into the next few seconds.', { ability: 'surge', stats: { haste: 0.1 }, icon: 'electric' });
part('back', 2, 'overdrive', 'Overdrive Turbine', 'shade shift', 15, 'Runs hot and very, very quickly.', { ability: 'overdrive', stats: { speedPct: 0.06 }, icon: 'sprint' });
part('back', 2, 'siegeframe', 'Siege Frame', 'shift siege', 23, 'Transforms the mech into an artillery platform.', { ability: 'morphSiege', stats: { hullPct: 0.05 }, icon: 'siege-tower' });
part('back', 2, 'cargo', 'Cargo Sled', 'works', 6, 'If it is not bolted down, it is yours.', { stats: { carry: 40, magnet: 0.6, hullPct: 0.06 }, icon: 'cardboard-box' });
part('back', 3, 'blinkdrive', 'Blink Drive', 'shade arcane', 15, 'Steps through a rift of your own.', { ability: 'blink', stats: { dodge: 0.04 }, icon: 'teleport' });
part('back', 3, 'silo', 'Missile Silo', 'siege', 34, 'The neighborhood will be notified by the explosions.', { ability: 'barrage', stats: { area: 0.1 }, icon: 'missile-launcher' });
part('back', 3, 'forge', 'Assembly Forge', 'hive works', 32, 'Builds a full-size golem in the middle of a battle.', { ability: 'golem', stats: { summon: 0.15 }, icon: 'robot-golem' });
part('back', 3, 'beastframe', 'Beast Frame', 'shift brawl', 24, 'Drops to all fours. Faster, meaner, closer.', { ability: 'morphBeast', stats: { melee: 0.1 }, icon: 'wolverine-claws' });
part('back', 3, 'skyframe', 'Skimmer Frame', 'shift shade', 18, 'Folds into a strike craft that ignores the ground.', { ability: 'morphSky', stats: { speedPct: 0.05 }, icon: 'jet-fighter' });
part('back', 3, 'leechtank', 'Soul Still', 'grave aegis', 22, 'Distills kills into hull plating.', { ability: 'siphon', stats: { repair: 1, leech: 0.008 }, icon: 'soul-vessel' });
part('back', 4, 'phoenix', 'Phoenix Core', 'aegis shift', 26, 'The first death does not count.', { flags: { phoenix: 1 }, stats: { hullPct: 0.1 }, ability: 'novaburst', icon: 'fire-ring' });
part('back', 4, 'stormengine', 'Storm Engine', 'arcane shade', 28, 'Keeps a thunderstorm on a leash.', { ability: 'storm', stats: { arc: 0.2, haste: 0.1 }, icon: 'lightning-storm' });
part('back', 4, 'necropolis', 'Necropolis Drive', 'grave', 34, 'There is an army inside. There is always an army inside.', { ability: 'armydead', flags: { extraSummon: 1 }, stats: { summon: 0.25 }, icon: 'tombstone' });

/* ───────────── LEGS ───────────── */
part('legs', 1, 'strider', 'Strider Legs', 'shade shift', 10, 'Two legs, good balance, a quick sidestep.', { ability: 'sidestep', stats: { carry: 60, speed: 7.2 }, grip: ['mud'], icon: 'robot-leg' });
part('legs', 1, 'treads', 'Tread Base', 'siege aegis', 16, 'Slow, stable and strong. Loves bad roads.', { ability: 'bulldoze', stats: { carry: 95, speed: 6.2, armor: 5 }, grip: ['sand', 'mud'], icon: 'tank-tread' });
part('legs', 1, 'spiderkit', 'Tripod Kit', 'hive works', 12, 'Three legs from three different cranes. One of them always finds a grip.', { ability: 'brace', stats: { carry: 75, speed: 6.6 }, grip: ['ice', 'sand'], icon: 'spider-bot' });
part('legs', 2, 'raptor', 'Raptor Legs', 'shade brawl', 14, 'Reverse-jointed sprinters with a mean pounce.', { ability: 'pounce', stats: { carry: 75, speed: 8, dodge: 0.05 }, grip: ['sand'], icon: 'boot-stomp' });
part('legs', 2, 'quad', 'Quad Walker', 'siege works', 22, 'Four spiked pillars. Nothing tips it over, least of all ice.', { ability: 'brace', stats: { carry: 140, speed: 6.3, armor: 6, hullPct: 0.05 }, grip: ['ice', 'mud'], icon: 'anchor' });
part('legs', 2, 'hoverskirt', 'Hover Skirt', 'arcane shift', 12, 'Drifts over hazards and laughs at mud. Do not ask it to stop on ice.', { ability: 'boost', stats: { carry: 80, speed: 7.7 }, grip: ['sand', 'mud', 'lava'], icon: 'tornado-discs' });
part('legs', 3, 'crawler', 'Hex Crawler', 'hive grave', 24, 'Six legs, zero hesitation.', { ability: 'skitter', stats: { carry: 160, speed: 7.2, armor: 5 }, grip: ['sand', 'mud', 'ice'], icon: 'maggot' });
part('legs', 3, 'gyrowheel', 'Gyrowheel', 'shade works', 20, 'One wheel. No brakes. The floor is briefly on fire.', { ability: 'drift', stats: { carry: 115, speed: 9.2 }, grip: ['sand', 'lava'], icon: 'tire-tracks' });
part('legs', 3, 'stompers', 'Titan Stompers', 'brawl aegis', 36, 'The ground files a complaint with every step.', { ability: 'quake', stats: { carry: 220, speed: 6.2, armor: 12, hullPct: 0.1 }, grip: ['mud', 'lava'], icon: 'earth-crack' });
part('legs', 3, 'mutalegs', 'Mutable Limbs', 'shift', 22, 'Never quite the same number of joints twice.', { ability: 'boost', stats: { carry: 135, speed: 7.6, hullPct: 0.05 }, grip: ['mud', 'ice', 'lava'], icon: 'dna2' });
part('legs', 4, 'phasestriders', 'Phase Striders', 'shade arcane', 20, 'Half of each step happens somewhere else.', { ability: 'phasewalk', stats: { carry: 165, speed: 8.8, dodge: 0.08 }, grip: ['sand', 'mud', 'ice', 'lava'], icon: 'ghost' });
part('legs', 4, 'colossuslegs', 'Walking Foundry', 'works aegis', 46, 'A factory floor that happens to walk.', { ability: 'quake', stats: { carry: 320, speed: 6.4, armor: 18, repair: 1.2, hullPct: 0.12 }, grip: ['sand', 'mud', 'ice', 'lava'], icon: 'factory' });

/* ───────────── MODULES ───────────── */
const mod = (tier: 1 | 2 | 3 | 4, id: string, name: string, tags: string, icon: string, desc: string, x: Extra) => part('mod', tier, id, name, tags, 2 + tier, desc, { ...x, icon });
mod(1, 'm_plating', 'Weld-On Plating', 'aegis', 'armor-upgrade', 'More metal between you and them.', { stats: { hullPct: 0.12, armor: 5 } });
mod(1, 'm_loader', 'Autoloader', 'siege', 'gears', 'Feeds itself. You just walk.', { stats: { rate: 0.12 } });
mod(1, 'm_dynamo', 'Dynamo', 'arcane', 'battery-pack', 'Spins while you move, and you never stop moving.', { stats: { haste: 0.12, power: 0.1 } });
mod(1, 'm_sieve', 'Scrap Magnet', 'works', 'magnet', 'Everything comes to you. Everything.', { stats: { magnet: 0.6 } });
mod(1, 'm_relay', 'Drone Relay', 'hive', 'radio-tower', 'One more pair of propellers.', { flags: { extraSummon: 1 } });
mod(1, 'm_servo', 'Servo Tuning', 'shade', 'big-gear', 'Oil, patience and a smaller hammer.', { stats: { speedPct: 0.07, dodge: 0.04 } });
mod(1, 'm_spikes', 'Contact Spikes', 'brawl', 'spiked-armor', 'For anyone who insists on hugging.', { stats: { thorns: 0.3, melee: 0.08 } });
mod(1, 'm_hotshot', 'Hot Loads', 'arcane siege', 'flaming-arrow', 'A little something extra in every shell.', { flags: { burnHit: 0.18 } });
mod(1, 'm_spare', 'Tire Chains', 'works aegis', 'crossed-chains', 'Not elegant. Neither is a ditch.', { flags: { sureFooted: 1 }, stats: { armor: 3 } });
mod(2, 'm_split', 'Split Chamber', 'siege', 'triple-scratches', 'Two for the price of one and a bit.', { flags: { splitShot: 1 } });
mod(2, 'm_ricochet', 'Long Barrel', 'siege shade', 'arrow-wings', 'If they cannot reach you, that is a you-win.', { stats: { range: 0.18, crit: 0.05 } });
mod(2, 'm_shock', 'Shock Primer', 'arcane', 'lightning-arc', 'Loose wiring, on purpose.', { flags: { shockHit: 0.14 } });
mod(2, 'm_frost', 'Coolant Rounds', 'arcane', 'frozen-arrow', 'Slows them down enough to think about it.', { flags: { chillHit: 0.08 } });
mod(2, 'm_bile', 'Bile Coating', 'grave', 'acid', 'Smells exactly how you would expect.', { flags: { corrodeHit: 0.25 } });
mod(2, 'm_boom', 'Corpse Detonator', 'grave', 'skull-crack', 'Waste not.', { flags: { corpseBoom: 0.14 } });
mod(2, 'm_raise', 'Waking Signal', 'grave hive', 'raise-zombie', 'Somebody has to get up and help.', { flags: { raise: 0.08 } });
mod(2, 'm_vamp', 'Vampiric Coils', 'grave brawl', 'vampire-dracula', 'It goes in, and it stays in.', { stats: { leech: 0.012 } });
mod(2, 'm_moment', 'Flywheel', 'brawl shade', 'gyroscope', 'Keep moving. Then hit something.', { flags: { momentum: 1 } });
mod(2, 'm_retal', 'Static Hull', 'aegis arcane', 'lightning-dissipation', 'Do not touch the paint.', { flags: { retaliate: 1 } });
mod(2, 'm_castshield', 'Flux Buffer', 'aegis arcane', 'shield-reflect', 'Catches what the reactor spills.', { stats: { shield: 30, shieldPct: 0.15 } });
mod(2, 'm_pack', 'Pack Protocol', 'hive', 'wolf-howl', 'They hunt better together.', { stats: { summon: 0.25 } });
mod(2, 'm_kamikaze', 'Volatile Shells', 'hive siege', 'mine-explosion', 'Retirement plan for drones.', { flags: { droneExplode: 1 } });
mod(2, 'm_ambush', 'Ambush Logic', 'shade', 'backstab', 'The first hit is the one they remember.', { flags: { ambush: 0.4 } });
mod(2, 'm_dashdmg', 'Afterburn', 'shade shift', 'rocket-thruster', 'Leaving is also an attack.', { flags: { dashBlast: 1 } });
mod(2, 'm_shift', 'Fluid Couplings', 'shift', 'wire-coil', 'Changing shape with feeling.', { flags: { formSurge: 1 }, stats: { haste: 0.08 } });
mod(2, 'm_minerage', 'Kill Zone Sensor', 'works siege', 'radar-sweep', 'Knows where they come out. Waits there.', { flags: { killZone: 0.3 } });
mod(3, 'm_exec', 'Mercy Protocol', 'shade grave', 'guillotine', 'Short, and mostly kind.', { flags: { execute: 0.12 } });
mod(3, 'm_giant', 'Giantslayer Core', 'siege brawl', 'giant', 'The bigger they are, the more there is to hit.', { stats: { big: 0.3 } });
mod(3, 'm_echo', 'Echo Lattice', 'arcane', 'echo-ripples', 'Says everything twice, sometimes.', { flags: { echo: 0.25 } });
mod(3, 'm_refund', 'Kill Clock', 'shade arcane', 'sands-of-time', 'Every one of them buys you a moment.', { flags: { killRefund: 0.12 } });
mod(3, 'm_nova', 'Cold Heart', 'arcane aegis', 'snowflake-2', 'Beats once every eight seconds.', { flags: { autoNova: 1 } });
mod(3, 'm_laststand', 'Last Stand Circuit', 'brawl aegis', 'mineral-heart', 'Wakes up when you are nearly out.', { flags: { lastStand: 1 } });
mod(3, 'm_droneleech', 'Symbiote Link', 'hive grave', 'linked-rings', 'They eat, you eat.', { flags: { droneLeech: 0.02 } });
mod(3, 'm_shatter', 'Shatterpoint', 'arcane brawl', 'shattered-heart', 'Cold things break.', { flags: { shatter: 1 }, stats: { cryo: 0.12 } });
mod(3, 'm_glass', 'Glass Reactor', 'arcane siege', 'glass-heart', 'Do not drop.', { stats: { dmg: 0.28, hullPct: -0.25 } });
mod(3, 'm_wildfire', 'Wildfire', 'arcane', 'burning-forest', 'It spreads. That is the whole idea.', { flags: { wildfire: 1, burnHit: 0.12 } });
mod(3, 'm_shieldburst', 'Nova Capacitor', 'aegis', 'bright-explosion', 'Break it and find out.', { flags: { shieldBurst: 1 }, stats: { shield: 40 } });
mod(3, 'm_plague', 'Plague Engine', 'grave', 'plague-doctor-profile', 'One sick alien is a start.', { flags: { plague: 1, corrodeHit: 0.12 } });
mod(4, 'm_meteor', 'Debris Magnet', 'siege arcane', 'falling-boulder', 'Things fall near you. Mostly on them.', { flags: { meteor: 1 } });
mod(4, 'm_critchain', 'Resonant Edge', 'shade', 'crossed-slashes', 'A good cut travels.', { flags: { critChain: 2 }, stats: { crit: 0.08 } });
mod(4, 'm_legion', 'Legion Kernel', 'hive', 'spectre-m4', 'Standing orders for a standing army.', { flags: { extraSummon: 2 }, stats: { summon: 0.25 } });
mod(4, 'm_titan', 'Titan Heart', 'brawl aegis', 'heart-organ', 'Beats slowly. Has never stopped.', { stats: { hullPct: 0.3, armor: 15, repair: 1.5 } });
mod(4, 'm_protean', 'Protean Lattice', 'shift', 'atomic-slashes', 'Every shape at once, nearly.', { stats: { haste: 0.3, dur: 0.3, hullPct: 0.1 } });
mod(4, 'm_midas', 'Master Key', 'works', 'anvil-impact', 'Fits every machine you have ever built.', { stats: { dmg: 0.15, rate: 0.1, magnet: 0.5, area: 0.1 } });

export const PARTS: Record<string, PartDef> = Object.fromEntries(P.map((p) => [p.id, p]));
export const PART_LIST = P;

/* ───────────── CHASSIS ───────────── */
/** The mech faces the player, so its own right side is on the left of the screen. Mounts are named the way they are seen. */
export const SLOT_NAME: Record<string, string> = {
  head: 'Head', armR: 'Left arm', armL: 'Right arm', armR2: 'Lower left arm', armL2: 'Lower right arm', shoR: 'Left shoulder', shoL: 'Right shoulder', shoR2: 'Left rail', shoL2: 'Right rail',
  back: 'Back', back2: 'Second back', legs: 'Legs', mod1: 'Module 1', mod2: 'Module 2', mod3: 'Module 3', mod4: 'Module 4', mod5: 'Module 5',
};
const typeOf = (k: string): SlotType => k.startsWith('arm') ? 'arm' : k.startsWith('sho') ? 'shoulder' : k.startsWith('back') ? 'back' : k.startsWith('mod') ? 'mod' : (k as SlotType);
const slots = (s: string): SlotDef[] => s.split(' ').map((key) => ({ key, type: typeOf(key), label: SLOT_NAME[key] }));
const frame = (tier: 1 | 2 | 3 | 4, id: string, name: string, tag: Tag, role: string, scale: number, sl: string, desc: string, trait: string, stats: PStats, x: { flags?: Flags; ability?: string; free?: boolean } = {}): ChassisDef =>
  ({ id, name, tier, tag, role, scale, slots: slots(sl), desc, trait, stats, flags: x.flags, ability: x.ability, cost: x.free ? {} : tierCost(tier, tag, 2) });
const C: ChassisDef[] = [
  frame(1, 'junker', 'Junker', 'works', 'Last resort', 0.88, 'head armL armR shoL legs mod1', 'Whatever was left in the yard, welded into the shape of a mech.', 'Always free to rebuild.', { hull: 260, armor: 8, carry: 30 }, { free: true }),
  frame(1, 'rivet', 'Rivet', 'works', 'All-rounder', 1, 'head armL armR shoL back legs mod1', 'Dockyard loader frame. No weaknesses worth mentioning, no surprises either.', '+8% fire rate.', { hull: 300, armor: 10, carry: 34, rate: 0.08 }),
  frame(1, 'pugil', 'Pugil', 'brawl', 'Brawler', 1.04, 'head armL armR shoR legs mod1 mod2', 'Prize-fighter from the pit leagues. Wants to be hugged by things it can hit.', '+15% melee damage. Thick hull.', { hull: 390, armor: 16, carry: 40, melee: 0.15, leech: 0.004 }),
  frame(1, 'tinker', 'Tinker', 'hive', 'Summoner', 0.92, 'head armR shoL shoR back legs mod1', 'Field engineer frame with more drone clamps than sense.', '+20% summon strength.', { hull: 300, armor: 10, carry: 32, summon: 0.2 }),
  frame(2, 'bulwark', 'Bulwark', 'aegis', 'Paladin', 1.16, 'head armL armR shoL shoR back legs mod1 mod2', 'Civil-defense chassis. Built to stand in a doorway until everyone else is out.', '+20% repair received, +40 shield.', { hull: 480, armor: 24, carry: 78, healing: 0.2, shield: 40 }),
  frame(2, 'heron', 'Heron', 'arcane', 'Artillerist', 1.06, 'head armR shoL shoR back legs mod1 mod2 mod3', 'Tall survey walker turned gun platform. All reach, no chin.', '+15% area, +10% range.', { hull: 350, armor: 12, carry: 58, area: 0.15, range: 0.1 }),
  frame(2, 'shrike', 'Shrike', 'shade', 'Assassin', 0.95, 'head armL armR back legs mod1 mod2 mod3', 'Courier frame stripped to the wire. Leaves before the noise does.', '+10% speed, +10% critical chance.', { hull: 330, armor: 10, carry: 52, speedPct: 0.1, crit: 0.1 }),
  frame(2, 'brood', 'Broodframe', 'grave', 'Necromancer', 1.1, 'head armL shoL shoR back back2 legs mod1 mod2', 'Half salvage, half autopsy. The Brood hesitate when they see it.', '6% of kills get back up on your side.', { hull: 400, armor: 14, carry: 68, summon: 0.1 }, { flags: { raise: 0.06 } }),
  frame(3, 'proteus', 'Proteus', 'shift', 'Transformer', 1.12, 'head armL armR shoL back legs mod1 mod2 mod3', 'Three machines that share a pilot.', 'Built-in shape change: siege, beast, skimmer.', { hull: 540, armor: 20, carry: 104 }, { ability: 'proteus' }),
  frame(3, 'colossus', 'Colossus', 'brawl', 'Juggernaut', 1.38, 'head armL armR armL2 armR2 shoL shoR legs mod1 mod2', 'Four arms, because two were not solving the problem.', 'Four arms and a very thick hull. Slow.', { hull: 780, armor: 40, carry: 180, speedPct: -0.08 }),
  frame(3, 'choirframe', 'Cantor', 'arcane', 'Archmage', 1.1, 'head armR shoL shoR shoL2 shoR2 back legs mod1 mod2 mod3', 'Four shoulder rails around a tuned resonance core. It hums before it kills.', '+20% area, +15% ability recharge.', { hull: 470, armor: 16, carry: 106, area: 0.2, haste: 0.15 }),
  frame(3, 'foundry', 'Foundry', 'works', 'Factory', 1.28, 'head armL armR shoL shoR back back2 legs mod1 mod2 mod3', 'A workshop with a cockpit. Digs in, builds, and defends its own hole.', '+25% summon strength. Repairs itself.', { hull: 640, armor: 28, carry: 170, summon: 0.25, repair: 1.5 }),
  frame(4, 'seraph', 'Seraph', 'aegis', 'Exemplar', 1.3, 'head armL armR shoL shoR back back2 legs mod1 mod2 mod3 mod4', 'Somebody finally built the poster.', 'Once per run at 25% hull: 4 s of immunity.', { hull: 860, armor: 40, carry: 200, healing: 0.25, shield: 90 }, { flags: { autoSeal: 1 } }),
  frame(4, 'revenant', 'Revenant', 'grave', 'Lich', 1.24, 'head armL armR shoL shoR shoL2 back back2 legs mod1 mod2 mod3 mod4', 'It died in the first wave. It did not find that persuasive.', '10% of kills get up. Repairs itself.', { hull: 740, armor: 28, carry: 185, summon: 0.2, repair: 2.5 }, { flags: { raise: 0.1 } }),
  frame(4, 'leviathan', 'Leviathan', 'siege', 'Titan', 1.55, 'head armL armR armL2 armR2 shoL shoR shoL2 shoR2 back legs mod1 mod2 mod3', 'A battleship that disagrees with the ocean.', 'Eight weapon mounts. Enormous, and slow.', { hull: 1150, armor: 54, carry: 300, range: 0.12, speedPct: -0.12 }),
  frame(4, 'wraith', 'Riftwalker', 'shade', 'Phantom', 1.04, 'head armL armR shoL back back2 legs mod1 mod2 mod3 mod4 mod5', 'Built around a stable rift the size of a fist.', '+15% dodge, +15% critical chance, five modules.', { hull: 600, armor: 20, carry: 135, dodge: 0.15, crit: 0.15, speedPct: 0.08 }),
];
export const CHASSIS: Record<string, ChassisDef> = Object.fromEntries(C.map((c) => [c.id, c]));
export const CHASSIS_LIST = C;
export const SLOT_LABEL: Record<SlotType, string> = { head: 'Head', arm: 'Arm', shoulder: 'Shoulder', back: 'Back', legs: 'Legs', mod: 'Module' };
export const isWeaponSlot = (t: SlotType) => t === 'arm' || t === 'shoulder';
