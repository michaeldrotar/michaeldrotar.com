import { cost } from './materials';
import type { ChassisDef, PartDef, PStats, SlotDef, SlotType, Tag, WeaponDef, Flags } from './types';

type Extra = { stats?: PStats; flags?: Flags; weapon?: WeaponDef; ability?: string; icon?: string; bp?: PartDef['bp'] };
const P: PartDef[] = [];
const part = (
  slot: SlotType, tier: 1 | 2 | 3 | 4, id: string, name: string, tags: string, c: string,
  load: number, draw: number, integ: number, desc: string, x: Extra = {},
) => P.push({ slot, tier, id, name, tags: tags.split(' ').filter(Boolean) as Tag[], cost: cost(c), load, draw, integ, desc, bp: 'drop', ...x });

/* ───────────── ARMS ───────────── */
part('arm', 1, 'rivetgun', 'Rivet Gun', 'works siege', 'fer30 cop12', 9, 4, 70, 'A construction rivet driver with the safety filed off. Quick, honest, cheap to replace.',
  { bp: 'start', weapon: { kind: 'gun', dt: 'kin', dmg: 6, rate: 2.9, range: 10, speed: 34, spread: 0.05 } });
part('arm', 1, 'scattergun', 'Scattergun', 'brawl', 'fer36 cop10', 11, 4, 80, 'Seven pellets of loose scrap. Devastating when you are close enough to regret it.',
  { bp: 'start', weapon: { kind: 'gun', dt: 'kin', dmg: 3.4, rate: 0.95, range: 6.8, speed: 32, pellets: 7, spread: 0.36, knock: 1.2 } });
part('arm', 1, 'pilefist', 'Pile Fist', 'brawl', 'fer42 cop8', 13, 4, 110, 'A hydraulic fist. Knocks lighter aliens off their feet.',
  { bp: 'start', ability: 'haymaker', weapon: { kind: 'melee', dt: 'kin', dmg: 17, rate: 1.05, range: 3.2, arc: 1.5, knock: 3 } });
part('arm', 1, 'buzzsaw', 'Buzzsaw', 'brawl works', 'fer34 cop16', 11, 6, 90, 'Fast circular saw that chews through everything in a wide sweep.',
  { bp: 'start', weapon: { kind: 'melee', dt: 'kin', dmg: 6.6, rate: 2.9, range: 3, arc: 2.1, mine: 0.3 } });
part('arm', 1, 'arcwelder', 'Arc Welder', 'arcane hive', 'fer20 cop30', 8, 7, 65, 'Shop welder run at triple voltage. The arc jumps between nearby targets.',
  { bp: 'start', ability: 'chainarc', weapon: { kind: 'chain', dt: 'arc', dmg: 8, rate: 1.25, range: 8.5, chain: 2 } });
part('arm', 1, 'blowtorch', 'Blowtorch', 'arcane works', 'fer24 cop22', 8, 6, 65, 'Short cone of flame. Sets targets burning.',
  { bp: 'start', weapon: { kind: 'cone', dt: 'therm', dmg: 2.4, rate: 5, range: 5.6, arc: 0.7, status: 'burn', statusAmt: 0.35 } });
part('arm', 1, 'scrapshield', 'Scrap Bulwark', 'aegis', 'fer52 cop6', 16, 3, 190, 'A door. A very thick door. Reduces damage from the front.',
  { bp: 'start', ability: 'shieldwall', stats: { armor: 6 }, flags: { frontGuard: 0.18 }, weapon: { kind: 'melee', dt: 'kin', dmg: 12, rate: 0.85, range: 2.9, arc: 1.3, knock: 2 } });
part('arm', 1, 'baton', 'Swarm Baton', 'hive', 'fer18 cop28', 6, 6, 60, 'Signal wand. Whatever it paints, your machines tear apart.',
  { bp: 'start', ability: 'focusfire', stats: { summon: 0.12 }, weapon: { kind: 'homing', dt: 'arc', dmg: 9, rate: 1.1, range: 9.5, speed: 20 } });
part('arm', 1, 'drill', 'Mining Drill', 'works brawl', 'fer38 cop14', 12, 5, 100, 'Chews ore fast and does not much care whether the ore is alive.',
  { bp: 'start', stats: { harvest: 0.25 }, weapon: { kind: 'melee', dt: 'kin', dmg: 7.5, rate: 2.2, range: 2.9, arc: 0.9, mine: 1 } });

part('arm', 2, 'autocannon', 'Autocannon', 'siege', 'fer60 tit18 cop20', 17, 9, 110, 'Belt-fed 40 mm. Steady, punchy, long legs.',
  { bp: 'shop', weapon: { kind: 'gun', dt: 'kin', dmg: 15, rate: 1.8, range: 11.5, speed: 40, spread: 0.03, size: 1.3 } });
part('arm', 2, 'breaker', 'Breaker Hammer', 'brawl', 'fer90 tit22 chi20', 24, 8, 170, 'Demolition hammer. Every swing lands on a crowd, not a target.',
  { ability: 'slam', weapon: { kind: 'melee', dt: 'kin', dmg: 44, rate: 0.68, range: 3.7, arc: 2.6, knock: 3.5 } });
part('arm', 2, 'cryojet', 'Cryo Sprayer', 'arcane', 'fer40 tit14 lum20 res12', 13, 11, 90, 'Coolant cone. Slows, then freezes solid.',
  { ability: 'flashfreeze', weapon: { kind: 'cone', dt: 'cryo', dmg: 4, rate: 5, range: 6.8, arc: 0.6, status: 'chill', statusAmt: 0.16 } });
part('arm', 2, 'pulselaser', 'Pulse Laser', 'arcane siege', 'cop40 lum30 tit10', 12, 13, 85, 'Continuous beam that gets hotter the longer it stays on one target.',
  { weapon: { kind: 'beam', dt: 'therm', dmg: 2.7, rate: 8, range: 10.5, ramp: 1.4 } });
part('arm', 2, 'plasmacaster', 'Plasma Caster', 'arcane', 'cop36 lum24 ich30', 15, 13, 95, 'Lobs unstable orbs that splash on impact.',
  { weapon: { kind: 'gun', dt: 'therm', dmg: 20, rate: 1.05, range: 10.5, speed: 21, splash: 2.4, size: 2 } });
part('arm', 2, 'spitter', 'Bile Projector', 'grave arcane', 'res30 ich40 chi24', 13, 9, 95, 'A Brood gland in a steel jacket. Corrodes armor off anything it touches.',
  { ability: 'acidpool', weapon: { kind: 'lob', dt: 'bio', dmg: 17, rate: 1.05, range: 10, speed: 17, splash: 2, status: 'corrode', statusAmt: 1 } });
part('arm', 2, 'harpoon', 'Grapple Harpoon', 'brawl shade', 'fer56 tit16 sin8', 16, 8, 120, 'Barbed line on a dockyard winch. Bring them to you.',
  { ability: 'hook', weapon: { kind: 'gun', dt: 'kin', dmg: 25, rate: 0.95, range: 8.5, speed: 38, pierce: 1, size: 1.4 } });
part('arm', 2, 'nanitefist', 'Nanite Gauntlet', 'grave hive', 'cop30 ich40 sin10 lum10', 12, 11, 95, 'Seeds its victims with nanites. Some of them get back up, on your side.',
  { ability: 'infest', stats: { summon: 0.1 }, weapon: { kind: 'homing', dt: 'bio', dmg: 14, rate: 1.4, range: 8.5, speed: 18, raise: 0.12 } });
part('arm', 2, 'reaperclaw', 'Reaper Claw', 'brawl grave', 'chi50 sin16 fer40', 17, 7, 140, 'Brood scythe-limb wired to a hydraulic elbow. Drinks what it cuts.',
  { ability: 'rend', weapon: { kind: 'melee', dt: 'bio', dmg: 19, rate: 1.6, range: 3.5, arc: 1.8, leech: 0.06 } });

part('arm', 3, 'thresher', 'Thresher Gatling', 'siege', 'tit60 xen14 cop50 fer90', 29, 17, 170, 'Six barrels. Spins up to an absurd rate of fire while the trigger stays down.',
  { ability: 'overheat', weapon: { kind: 'gun', dt: 'kin', dmg: 8.6, rate: 4.4, range: 11, speed: 42, spread: 0.08, ramp: 1.1 } });
part('arm', 3, 'railspike', 'Railspike', 'siege shade', 'tit50 lum40 xen18', 27, 21, 130, 'Accelerates a tungsten spike through a whole line of aliens.',
  { ability: 'railshot', weapon: { kind: 'gun', dt: 'kin', dmg: 64, rate: 0.55, range: 15, speed: 80, pierce: 6, size: 1.7 } });
part('arm', 3, 'plasmablade', 'Plasma Blade', 'shade brawl', 'lum40 xen16 cry14', 18, 18, 130, 'A sheet of contained plasma. Silent until it is not.',
  { ability: 'bladerush', stats: { crit: 0.08 }, weapon: { kind: 'melee', dt: 'therm', dmg: 31, rate: 1.7, range: 3.9, arc: 2.2 } });
part('arm', 3, 'pilebunker', 'Pilebunker', 'brawl siege', 'tit70 fer120 emb12', 34, 14, 230, 'One explosive stake. One target. One very short conversation.',
  { ability: 'bunkershot', weapon: { kind: 'melee', dt: 'kin', dmg: 98, rate: 0.55, range: 3.9, arc: 0.8, knock: 5 } });
part('arm', 3, 'aegismaul', 'Aegis Maul', 'aegis brawl', 'tit60 lum34 psi8', 28, 15, 240, 'Blessed by a very superstitious welder. Each hit patches your own plating.',
  { ability: 'sanctify', stats: { healing: 0.1 }, weapon: { kind: 'melee', dt: 'arc', dmg: 48, rate: 0.95, range: 3.6, arc: 2, heal: 0.006 } });
part('arm', 3, 'cryolance', 'Cryolance', 'arcane siege', 'cry34 lum30 tit30', 20, 19, 120, 'Freezing beam that shatters whatever it finishes.',
  { flags: { shatter: 1 }, weapon: { kind: 'beam', dt: 'cryo', dmg: 4.4, rate: 8, range: 11.5, ramp: 1, status: 'chill', statusAmt: 0.05 } });
part('arm', 3, 'embermaw', 'Ember Maw', 'arcane brawl', 'emb34 tit30 cop60', 23, 17, 160, 'Breathes a wall of liquid emberite.',
  { stats: { therm: 0.1 }, flags: { wildfire: 1 }, weapon: { kind: 'cone', dt: 'therm', dmg: 8, rate: 5, range: 7.6, arc: 0.85, status: 'burn', statusAmt: 0.4 } });

part('arm', 4, 'voidscepter', 'Void Scepter', 'arcane grave', 'vgl24 psi30 rif30', 24, 26, 170, 'Bolts of nothing that hunt on their own. Do not look at the tip.',
  { bp: 'boss', ability: 'voidrift', weapon: { kind: 'homing', dt: 'void', dmg: 44, rate: 1.7, range: 12, speed: 21, pierce: 2, size: 1.5 } });
part('arm', 4, 'sunbreaker', 'Sunbreaker', 'aegis arcane', 'apx1 emb50 lum80 tit60', 38, 27, 300, 'A hammer with a small star in it. The star is angry.',
  { bp: 'boss', ability: 'sunfall', weapon: { kind: 'melee', dt: 'therm', dmg: 108, rate: 0.8, range: 4.3, arc: 2.6, splash: 3, knock: 3, status: 'burn', statusAmt: 0.5 } });
part('arm', 4, 'worldsaw', 'Worldsaw', 'brawl works', 'apx1 xen60 tit120', 40, 25, 320, 'Cut from the teeth of the Maw. Mines mountains, removes legs.',
  { bp: 'boss', ability: 'whirl', stats: { harvest: 0.4 }, weapon: { kind: 'melee', dt: 'kin', dmg: 26, rate: 4, range: 4, arc: 2.8, leech: 0.03, mine: 2 } });
part('arm', 4, 'singer', 'Choirsong Rail', 'shade siege', 'apx1 psi40 lum90', 26, 28, 180, 'Every shot is a note. Every fourth note is fatal.',
  { bp: 'boss', ability: 'railshot', flags: { fourthShot: 1 }, stats: { crit: 0.12 }, weapon: { kind: 'gun', dt: 'void', dmg: 70, rate: 0.95, range: 15.5, speed: 90, pierce: 8, size: 1.8 } });

/* ───────────── SHOULDERS ───────────── */
part('shoulder', 1, 'missilepod', 'Missile Pod', 'siege', 'fer28 cop22', 10, 6, 55, 'Eight dumb rockets, one dumb target area.', { bp: 'start', ability: 'missiles' });
part('shoulder', 1, 'dronebay', 'Drone Bay', 'hive', 'fer26 cop30', 11, 8, 60, 'Launches gun drones that orbit you and shoot whatever you shoot.', { bp: 'start', ability: 'drones', stats: { summonCap: 1 } });
part('shoulder', 1, 'turretkit', 'Turret Kit', 'hive works siege', 'fer40 cop20', 12, 6, 60, 'Folds out into a sentry gun.', { bp: 'start', ability: 'turret' });
part('shoulder', 1, 'shieldproj', 'Shield Projector', 'aegis', 'fer24 cop28', 9, 7, 70, 'Wraps the mech in a temporary shield.', { bp: 'start', ability: 'barrier', stats: { shield: 25 } });
part('shoulder', 1, 'minelayer', 'Mine Layer', 'works siege', 'fer32 cop18', 11, 5, 60, 'Scatters proximity mines behind you.', { ability: 'mines' });
part('shoulder', 1, 'decoy', 'Decoy Launcher', 'shade', 'fer18 cop30', 7, 6, 45, 'Inflatable mech. Surprisingly convincing to a skitterling.', { ability: 'decoy' });
part('shoulder', 2, 'mortar', 'Siege Mortar', 'siege', 'fer70 tit16 cop20', 20, 9, 85, 'Slow shell, large hole, long fire.', { bp: 'shop', ability: 'mortar' });
part('shoulder', 2, 'swarmrack', 'Swarm Rack', 'siege hive', 'fer50 cop50 lum12', 16, 12, 75, 'Micro-missiles that pick their own targets.', { ability: 'swarm' });
part('shoulder', 2, 'teslacoil', 'Tesla Coil', 'arcane', 'cop60 lum20', 14, 13, 80, 'Zaps anything that wanders close. Vent it for a big discharge.', { ability: 'teslaburst', flags: { teslaAura: 1 } });
part('shoulder', 2, 'menderbay', 'Mender Bay', 'aegis hive', 'cop50 res30 lum10', 14, 11, 80, 'Launches a repair drone that welds you back together mid-fight.', { ability: 'mender', stats: { healing: 0.1 } });
part('shoulder', 2, 'frostnova', 'Frost Emitter', 'arcane aegis', 'lum24 tit14 res20', 13, 11, 80, 'Flash-freezes everything around you.', { ability: 'frostnova' });
part('shoulder', 2, 'flakbattery', 'Flak Battery', 'aegis siege', 'fer60 tit20 cop24', 18, 9, 110, 'Shoots incoming projectiles out of the air.', { ability: 'flakburst', flags: { flak: 1 } });
part('shoulder', 2, 'warhorn', 'War Horn', 'brawl aegis', 'fer50 chi40 sin8', 15, 6, 120, 'Everything on the field now hates you specifically.', { ability: 'warhorn', stats: { armor: 6 } });
part('shoulder', 2, 'acidcask', 'Acid Cask', 'grave arcane', 'ich50 res30 chi20', 14, 8, 75, 'Throws a drum of refined bile.', { ability: 'acidcask' });
part('shoulder', 2, 'dockarm', 'Dock Manipulator', 'works', 'fer60 cop30 tit10', 16, 7, 100, 'A second pair of hands. Mines while you fight and hands you what falls.', { ability: 'scavenge', stats: { harvest: 0.3, magnet: 2 } });
part('shoulder', 3, 'gravwell', 'Gravity Well', 'arcane grave', 'rif16 lum40 xen12', 22, 20, 110, 'Folds space into a point. Everything nearby falls in.', { ability: 'gravwell' });
part('shoulder', 3, 'bladehalo', 'Blade Halo', 'brawl shade', 'tit60 xen14 sin14', 22, 14, 130, 'Saw blades on a magnetic orbit.', { ability: 'bladehalo', flags: { orbitals: 2 } });
part('shoulder', 3, 'prism', 'Prism Battery', 'arcane siege', 'lum70 cry20 xen10', 23, 22, 100, 'A sweeping cutting laser fired from the shoulder.', { ability: 'prismbeam' });
part('shoulder', 3, 'locusthive', 'Locust Hive', 'hive grave', 'chi90 ich80 sin24 xen8', 21, 15, 120, 'Uncaps a hive. The locusts do not live long, but they live loudly.', { ability: 'locusts', stats: { summon: 0.12 } });
part('shoulder', 3, 'reclaimer', 'Reclaimer Obelisk', 'grave', 'psi14 ich90 rif10', 22, 18, 130, 'Broadcasts a waking signal to the recently dead.', { ability: 'reclaim', stats: { summonCap: 1 } });
part('shoulder', 3, 'judgement', 'Judgement Lance', 'aegis arcane', 'lum60 psi14 tit40', 24, 20, 130, 'Calls down a pillar of light. It hurts them. It mends you.', { ability: 'judgement' });
part('shoulder', 3, 'dome', 'Barrier Dome', 'aegis works', 'tit50 lum40 rif10', 25, 19, 150, 'Plants a dome no enemy projectile can cross.', { ability: 'dome', stats: { shield: 50 } });
part('shoulder', 4, 'meteor', 'Meteor Uplink', 'siege arcane', 'vgl20 emb50 xen40', 32, 28, 150, 'A phone line to something in orbit that throws rocks.', { bp: 'boss', ability: 'meteorstorm' });
part('shoulder', 4, 'broodcrown', 'Brood Sovereign Sac', 'hive grave', 'apx1 chi200 sin50', 30, 20, 200, 'It still thinks it is a queen. Let it.', { bp: 'boss', ability: 'broodcall', stats: { summon: 0.25, summonCap: 2 } });

/* ───────────── HEADS ───────────── */
part('head', 1, 'optic', 'Basic Optic', 'works', 'fer16 cop14', 4, 2, 45, 'One lens, mostly clean.', { bp: 'start', stats: { range: 0.05, crit: 0.03 } });
part('head', 1, 'foreman', 'Foreman Helm', 'works', 'fer24 cop10', 5, 2, 60, 'Hard hat for a six-ton worker. Improves yields and pickup reach.', { bp: 'start', stats: { harvest: 0.2, magnet: 2.5 } });
part('head', 1, 'visor', 'Targeting Visor', 'shade siege', 'fer14 cop26', 4, 4, 40, 'Marks a priority target to take extra damage.', { ability: 'mark', stats: { crit: 0.06 } });
part('head', 2, 'crown', 'Command Crown', 'hive', 'cop50 lum16 tit8', 7, 8, 60, 'More antennae, more friends.', { ability: 'rally', stats: { summonCap: 1, summon: 0.12 } });
part('head', 2, 'berserker', 'Berserker Grille', 'brawl', 'fer50 chi40 sin10', 9, 6, 95, 'Bypasses every limiter in the chassis for a few loud seconds.', { ability: 'rampage', stats: { melee: 0.1 } });
part('head', 2, 'ramskull', 'Ram Skull', 'brawl aegis', 'chi60 fer50 tit10', 13, 5, 140, 'Carapace horn bolted to a reinforced neck.', { ability: 'ramcharge', stats: { armor: 5 } });
part('head', 2, 'siegescope', 'Siege Scope', 'siege', 'tit18 lum16 cop20', 7, 7, 55, 'Hold still and it doubles your confidence.', { flags: { stationary: 1 }, stats: { range: 0.1 } });
part('head', 2, 'deathmask', 'Death Mask', 'grave shade', 'chi50 ich50 sin12', 8, 7, 80, 'Half a skull, half a radio. The dead hear it.', { flags: { raise: 0.06 }, stats: { leech: 0.015, summon: 0.08 }, ability: 'fear' });
part('head', 3, 'oracle', 'Oracle Array', 'arcane', 'lum50 psi12 cry12', 10, 15, 75, 'Predicts the next four seconds. Resets your cooldowns when it is wrong.', { ability: 'overclock', stats: { haste: 0.12, energy: 30 } });
part('head', 3, 'psimask', 'Psi Mask', 'grave arcane', 'psi24 ich70 rif8', 10, 16, 80, 'A Choir face on a machine. Talks aliens into switching sides.', { ability: 'dominate', stats: { void: 0.12 } });
part('head', 3, 'halo', 'Halo Beacon', 'aegis', 'lum60 tit30 psi8', 11, 15, 110, 'Seals the mech in light. Nothing gets in.', { ability: 'divineseal', stats: { healing: 0.2, shield: 40 } });
part('head', 3, 'chimera', 'Chimera Core Mask', 'shift', 'sin24 xen16 tit30', 11, 13, 100, 'Rewrites itself each time you change shape.', { flags: { formSurge: 1 }, stats: { hullPct: 0.05, speedPct: 0.04 }, ability: 'morphBeast' });
part('head', 4, 'sovereign', 'Sovereign Visage', 'arcane shade', 'apx1 vgl20 psi40', 14, 24, 160, 'It was looking at the planet. Now it looks where you tell it.', { bp: 'boss', ability: 'timestop', stats: { haste: 0.15, crit: 0.1, abil: 0.15 } });

/* ───────────── BACKS ───────────── */
part('back', 1, 'auxreactor', 'Auxiliary Reactor', 'arcane works', 'fer30 cop26', 14, 0, 70, 'More power for more parts.', { bp: 'start', stats: { powerCap: 22, energyRegen: 1.2, energy: 20 } });
part('back', 1, 'jumpjets', 'Jump Jets', 'shade brawl', 'fer28 cop28', 11, 6, 60, 'Leap over the problem and land on a different one.', { bp: 'start', ability: 'leap' });
part('back', 1, 'fixer', 'Repair Rig', 'aegis works', 'fer34 cop20', 12, 6, 80, 'Articulated welding arms that patch hull and parts mid-battle.', { bp: 'start', ability: 'selfrepair', stats: { repair: 0.6 } });
part('back', 1, 'ammorack', 'Ammo Rack', 'siege', 'fer36 cop16', 13, 3, 60, 'Fire faster. Try not to get hit in it.', { bp: 'shop', stats: { atkSpd: 0.14 } });
part('back', 2, 'nanitehive', 'Nanite Hive', 'grave hive', 'cop40 ich50 lum14', 15, 12, 85, 'A cloud that eats aliens and spits out repairs.', { ability: 'nanitecloud', stats: { repair: 0.5 } });
part('back', 2, 'cloak', 'Cloak Generator', 'shade', 'lum30 cop40 res16', 11, 13, 65, 'Bends light. Your first strike from stealth hits very hard.', { ability: 'cloak', stats: { speedPct: 0.04 } });
part('back', 2, 'capacitor', 'Capacitor Bank', 'arcane', 'cop60 lum24', 15, 4, 70, 'Dump everything into the next ability.', { ability: 'surge', stats: { energy: 60, energyRegen: 1.5 } });
part('back', 2, 'overdrive', 'Overdrive Turbine', 'shade shift', 'fer50 tit20 cop30', 15, 9, 80, 'Runs hot and very, very quickly.', { ability: 'overdrive', stats: { speedPct: 0.06 } });
part('back', 2, 'siegeframe', 'Siege Frame', 'shift siege', 'fer100 tit26 cop24', 23, 10, 140, 'Transforms the mech into an anchored artillery platform.', { ability: 'morphSiege' });
part('back', 2, 'cargo', 'Cargo Sled', 'works', 'fer80 cop20 res14', 14, 2, 120, 'If it is not bolted down, it is yours.', { stats: { harvest: 0.35, magnet: 3, loadCap: 12 } });
part('back', 3, 'blinkdrive', 'Blink Drive', 'shade arcane', 'rif18 lum40 xen10', 15, 18, 75, 'Steps through a rift of your own.', { ability: 'blink' });
part('back', 3, 'silo', 'Missile Silo', 'siege', 'tit60 fer130 emb14', 34, 18, 150, 'The neighborhood will be notified by the explosions.', { ability: 'barrage' });
part('back', 3, 'forge', 'Assembly Forge', 'hive works', 'tit50 xen20 cop80', 32, 20, 150, 'Builds a full-size golem in the middle of a battle.', { ability: 'golem', stats: { summonCap: 1, summon: 0.1 } });
part('back', 3, 'beastframe', 'Beast Frame', 'shift brawl', 'sin30 tit50 chi90', 24, 14, 170, 'Drops to all fours. Faster, meaner, closer.', { ability: 'morphBeast' });
part('back', 3, 'skyframe', 'Skimmer Frame', 'shift shade', 'lum50 xen18 tit30', 18, 17, 110, 'Folds into a strike craft that ignores terrain.', { ability: 'morphSky' });
part('back', 3, 'leechtank', 'Soul Still', 'grave aegis', 'ich120 psi12 sin20', 22, 14, 140, 'Distills kills into hull plating.', { ability: 'siphon', flags: { regenHull: 0.004 }, stats: { leech: 0.02 } });
part('back', 4, 'phoenix', 'Phoenix Core', 'aegis shift', 'apx1 emb60 lum60', 26, 20, 200, 'The first death does not count.', { bp: 'boss', flags: { phoenix: 1 }, stats: { hullPct: 0.1 }, ability: 'novaburst' });
part('back', 4, 'stormengine', 'Storm Engine', 'arcane shade', 'apx1 cry50 cop150', 28, 24, 170, 'Keeps a thunderstorm on a leash.', { bp: 'boss', ability: 'storm', stats: { arc: 0.15, haste: 0.08 } });
part('back', 4, 'necropolis', 'Necropolis Drive', 'grave', 'vgl30 psi40 ich200', 34, 24, 220, 'There is an army inside. There is always an army inside.', { bp: 'mastery', ability: 'armydead', stats: { summonCap: 2, summon: 0.2 } });

/* ───────────── LEGS ───────────── */
part('legs', 1, 'strider', 'Strider Legs', 'shade shift', 'fer36 cop14', 10, 3, 120, 'Two legs, good balance, a quick sidestep.', { bp: 'start', ability: 'sidestep', stats: { loadCap: 60, speed: 6.8, mobile: 0.5 } });
part('legs', 1, 'treads', 'Tread Base', 'siege aegis', 'fer60 cop12', 16, 3, 180, 'Slow, stable and strong. Full accuracy on the move.', { bp: 'start', ability: 'bulldoze', stats: { loadCap: 95, speed: 5.4, mobile: 1, armor: 4 } });
part('legs', 1, 'spiderkit', 'Tripod Kit', 'hive works', 'fer44 cop20', 12, 4, 140, 'Three legs from three different cranes.', { bp: 'start', ability: 'brace', stats: { loadCap: 75, speed: 6, mobile: 0.7 } });
part('legs', 2, 'raptor', 'Raptor Legs', 'shade brawl', 'fer60 tit20 sin8', 14, 7, 140, 'Reverse-jointed sprinters with a mean pounce.', { ability: 'pounce', stats: { loadCap: 75, speed: 8.2, mobile: 0.6, dodge: 0.05 } });
part('legs', 2, 'quad', 'Quad Walker', 'siege works', 'fer100 tit24 cop20', 22, 6, 240, 'Four pillars. Bracing turns recoil into range.', { bp: 'shop', ability: 'brace', stats: { loadCap: 135, speed: 5.6, mobile: 0.85, armor: 5 } });
part('legs', 2, 'hoverskirt', 'Hover Skirt', 'arcane shift', 'cop50 lum24 res20', 12, 11, 120, 'Drifts over hazards and laughs at mud.', { ability: 'boost', flags: { hover: 1 }, stats: { loadCap: 80, speed: 7.4, mobile: 0.9 } });
part('legs', 3, 'crawler', 'Hex Crawler', 'hive grave', 'tit50 chi80 xen12', 24, 12, 280, 'Six legs, zero hesitation. Immune to slows.', { ability: 'skitter', flags: { slowImmune: 1 }, stats: { loadCap: 160, speed: 6.8, mobile: 0.9, armor: 4 } });
part('legs', 3, 'gyrowheel', 'Gyrowheel', 'shade works', 'tit46 xen16 emb14', 20, 13, 190, 'One wheel. No brakes. The floor is briefly on fire.', { ability: 'drift', stats: { loadCap: 115, speed: 9.6, mobile: 0.75 } });
part('legs', 3, 'stompers', 'Titan Stompers', 'brawl aegis', 'tit90 fer180 sin20', 36, 12, 420, 'The ground files a complaint with every step.', { ability: 'quake', stats: { loadCap: 210, speed: 5.4, mobile: 0.6, armor: 12, hullPct: 0.06 } });
part('legs', 3, 'mutalegs', 'Mutable Limbs', 'shift', 'sin40 xen20 tit40', 22, 13, 230, 'Never quite the same number of joints twice.', { ability: 'boost', flags: { formShield: 0.12 }, stats: { loadCap: 135, speed: 7.2, mobile: 0.8 } });
part('legs', 4, 'phasestriders', 'Phase Striders', 'shade arcane', 'vgl22 rif40 lum60', 20, 22, 240, 'Half of each step happens somewhere else.', { bp: 'boss', ability: 'phasewalk', flags: { hover: 1 }, stats: { loadCap: 160, speed: 8.6, mobile: 0.9, dodge: 0.08 } });
part('legs', 4, 'colossuslegs', 'Walking Foundry', 'works aegis', 'apx1 tit160 emb40', 46, 16, 600, 'A factory floor that happens to walk.', { bp: 'boss', ability: 'quake', stats: { loadCap: 300, speed: 5.6, mobile: 1, armor: 16, repair: 0.8 } });

/* ───────────── MODULES ───────────── */
const mod = (tier: 1 | 2 | 3 | 4, id: string, name: string, tags: string, c: string, draw: number, desc: string, x: Extra) =>
  part('mod', tier, id, name, tags, c, 2 + tier, draw, 0, desc, x);
mod(1, 'm_plating', 'Weld-On Plating', 'aegis', 'fer40', 0, '+12% hull and +5 armor.', { bp: 'start', stats: { hullPct: 0.12, armor: 5 }, icon: 'armor-upgrade' });
mod(1, 'm_loader', 'Autoloader', 'siege', 'fer20 cop20', 3, '+12% attack speed.', { bp: 'start', stats: { atkSpd: 0.12 }, icon: 'machine-gun-magazine' });
mod(1, 'm_dynamo', 'Dynamo', 'arcane', 'cop32', 0, '+1.5 energy per second and +25 energy.', { bp: 'start', stats: { energyRegen: 1.5, energy: 25 }, icon: 'battery-pack' });
mod(1, 'm_sieve', 'Ore Sieve', 'works', 'fer20 cop14', 1, '+25% harvest yield, +1.5 pickup reach.', { bp: 'start', stats: { harvest: 0.25, magnet: 1.5 }, icon: 'gold-mine' });
mod(1, 'm_relay', 'Drone Relay', 'hive', 'cop30 ich10', 3, '+1 summon cap.', { bp: 'shop', stats: { summonCap: 1 }, icon: 'radar-dish' });
mod(1, 'm_servo', 'Servo Tuning', 'shade', 'fer18 cop20', 2, '+7% speed, +4% dodge.', { bp: 'shop', stats: { speedPct: 0.07, dodge: 0.04 }, icon: 'gears' });
mod(1, 'm_spikes', 'Contact Spikes', 'brawl', 'fer30 chi16', 1, 'Return 25% of melee damage taken and gain +8% melee damage.', { stats: { thorns: 0.25, melee: 0.08 }, icon: 'spiked-armor' });
mod(1, 'm_hotshot', 'Hot Loads', 'arcane siege', 'cop24 res10', 3, 'Attacks have a 20% chance to ignite.', { flags: { burnHit: 0.2 }, icon: 'flaming-arrow' });
mod(1, 'm_spare', 'Spare Parts Bin', 'works aegis', 'fer40 cop10', 0, 'The first part destroyed each battle is re-mounted at 40% after 8 seconds.', { flags: { spareParts: 1 }, stats: { integ: 0.1 }, icon: 'toolbox' });
mod(2, 'm_split', 'Split Chamber', 'siege', 'tit16 lum14', 7, 'Guns fire 1 extra projectile at 55% damage.', { flags: { multishot: 1 }, icon: 'triple-scratches' });
mod(2, 'm_ricochet', 'Ricochet Tips', 'siege shade', 'tit20 cop20', 5, 'Projectiles bounce to 1 more target.', { flags: { ricochet: 1 }, icon: 'arrow-wings' });
mod(2, 'm_shock', 'Shock Primer', 'arcane', 'cop40 lum16', 6, '18% chance on hit to arc lightning to 3 targets.', { flags: { shockHit: 0.18 }, icon: 'lightning-arc' });
mod(2, 'm_frost', 'Coolant Rounds', 'arcane', 'lum16 res16', 5, 'Attacks chill targets.', { flags: { chillHit: 0.08 }, icon: 'frozen-arrow' });
mod(2, 'm_bile', 'Bile Coating', 'grave', 'ich40 chi20', 4, '25% chance on hit to corrode armor.', { flags: { corrodeHit: 0.25 }, icon: 'acid' });
mod(2, 'm_boom', 'Corpse Detonator', 'grave', 'ich36 sin8', 5, 'Slain enemies explode for 12% of their hull.', { flags: { corpseBoom: 0.12 }, icon: 'skull-crack' });
mod(2, 'm_raise', 'Waking Signal', 'grave hive', 'ich30 lum12 sin8', 6, '10% chance to raise a slain enemy as a thrall.', { flags: { raise: 0.1 }, icon: 'raise-zombie' });
mod(2, 'm_vamp', 'Vampiric Coils', 'grave brawl', 'sin14 ich30', 6, '+3% of damage dealt repairs hull.', { stats: { leech: 0.03 }, icon: 'vampire-dracula' });
mod(2, 'm_moment', 'Flywheel', 'brawl shade', 'tit20 fer40', 3, 'Moving charges your next hit for up to +120% damage.', { flags: { momentum: 1 }, icon: 'big-gear' });
mod(2, 'm_retal', 'Static Hull', 'aegis arcane', 'cop40 tit10', 4, 'Being hit discharges lightning at nearby enemies.', { flags: { retaliate: 1 }, icon: 'lightning-dissipation' });
mod(2, 'm_castshield', 'Flux Buffer', 'aegis arcane', 'lum20 cop30', 5, 'Spending energy grants 60% of it as shield.', { flags: { castShield: 0.6 }, icon: 'shield-reflect' });
mod(2, 'm_pack', 'Pack Protocol', 'hive', 'cop40 lum16', 5, 'Summons attack 25% faster and hit 10% harder.', { flags: { dronePack: 0.25 }, stats: { summon: 0.1 }, icon: 'wolf-howl' });
mod(2, 'm_kamikaze', 'Volatile Shells', 'hive siege', 'fer40 cop20 ich20', 3, 'Summons explode when destroyed.', { flags: { droneExplode: 1 }, icon: 'mine-explosion' });
mod(2, 'm_ambush', 'Ambush Logic', 'shade', 'lum14 sin10', 4, '+45% damage to enemies above 85% hull.', { flags: { ambush: 0.45 }, icon: 'backstab' });
mod(2, 'm_dashdmg', 'Afterburn', 'shade shift', 'cop30 res20 tit10', 4, 'Mobility abilities blast enemies along the way.', { flags: { dashDamage: 1 }, icon: 'sprint' });
mod(2, 'm_shift', 'Fluid Couplings', 'shift', 'sin12 tit16', 4, 'Changing form releases a shockwave and grants +20% damage for 5 s.', { flags: { formSurge: 1 }, stats: { haste: 0.05 }, icon: 'mecha-mask' });
mod(2, 'm_minerage', 'Dig Fever', 'works brawl', 'fer50 cop20', 2, 'Mining grants a stacking damage buff.', { flags: { mineRage: 1 }, stats: { harvest: 0.15 }, icon: 'war-pick' });
mod(3, 'm_exec', 'Mercy Protocol', 'shade grave', 'xen10 sin16', 6, 'Hits instantly finish non-boss enemies below 12% hull.', { flags: { execute: 0.12 }, icon: 'guillotine' });
mod(3, 'm_giant', 'Giantslayer Core', 'siege brawl', 'xen12 tit40', 6, '+30% damage to elites and bosses.', { flags: { giantSlayer: 0.3 }, icon: 'giant' });
mod(3, 'm_echo', 'Echo Lattice', 'arcane', 'lum40 rif8 psi6', 11, 'Abilities have a 22% chance to cast again for free.', { flags: { echo: 0.22 }, icon: 'echo-ripples' });
mod(3, 'm_refund', 'Kill Clock', 'shade arcane', 'xen10 lum30', 8, 'Kills shave 0.35 s off every cooldown.', { flags: { killRefund: 0.35 }, icon: 'sands-of-time' });
mod(3, 'm_nova', 'Cold Heart', 'arcane aegis', 'cry20 lum20', 9, 'Releases a frost nova every 8 seconds.', { flags: { autoNova: 1 }, icon: 'ice-spell-cast' });
mod(3, 'm_laststand', 'Last Stand Circuit', 'brawl aegis', 'emb12 tit40', 4, 'Below 35% hull: +40% damage and 30% less damage taken.', { flags: { lastStand: 1 }, icon: 'mineral-heart' });
mod(3, 'm_droneleech', 'Symbiote Link', 'hive grave', 'sin24 xen10', 8, 'Summons repair you for 6% of the damage they deal.', { flags: { droneLeech: 0.06 }, icon: 'linked-rings' });
mod(3, 'm_shatter', 'Shatterpoint', 'arcane brawl', 'cry24 xen8', 7, 'Killing a chilled enemy shatters it into shards.', { flags: { shatter: 1 }, stats: { cryo: 0.1 }, icon: 'shattered-heart' });
mod(3, 'm_glass', 'Glass Reactor', 'arcane siege', 'emb16 lum40', -12, '+28% damage, +12 power, -25% hull.', { stats: { dmg: 0.28, hullPct: -0.25 }, icon: 'glass-heart' });
mod(3, 'm_wildfire', 'Wildfire', 'arcane', 'emb20 res40', 7, 'Burning enemies spread fire when they die.', { flags: { wildfire: 1, burnHit: 0.12 }, icon: 'burning-forest' });
mod(3, 'm_shieldburst', 'Nova Capacitor', 'aegis', 'lum40 tit30', 7, 'When your shield breaks it explodes. +60 shield.', { flags: { shieldBurst: 1 }, stats: { shield: 60 }, icon: 'shield-bash' });
mod(3, 'm_plague', 'Plague Engine', 'grave', 'ich90 psi8', 8, 'Corroded enemies take damage over time and spread it.', { flags: { plague: 1, corrodeHit: 0.1 }, icon: 'plague-doctor-profile' });
mod(4, 'm_meteor', 'Debris Magnet', 'siege arcane', 'vgl10 emb30', 12, 'A meteor hits a random enemy every 9 seconds.', { bp: 'mastery', flags: { meteor: 1 }, icon: 'meteor-impact' });
mod(4, 'm_critchain', 'Resonant Edge', 'shade', 'vgl12 lum60', 11, 'Critical hits arc to 2 more targets for half damage.', { bp: 'mastery', flags: { critChain: 2 }, stats: { crit: 0.08 }, icon: 'crossed-slashes' });
mod(4, 'm_legion', 'Legion Kernel', 'hive', 'vgl12 xen40', 14, '+3 summon cap, +20% summon strength.', { bp: 'mastery', stats: { summonCap: 3, summon: 0.2 }, icon: 'spectre-m4' });
mod(4, 'm_titan', 'Titan Heart', 'brawl aegis', 'apx1 tit80', 8, '+30% hull, +15 armor, regenerate 0.5% hull per second.', { bp: 'mastery', stats: { hullPct: 0.3, armor: 15 }, flags: { regenHull: 0.005 }, icon: 'heart-organ' });
mod(4, 'm_protean', 'Protean Lattice', 'shift', 'vgl10 sin50', 10, 'Forms grant a 15% hull shield. +25% ability haste.', { bp: 'mastery', flags: { formShield: 0.15 }, stats: { haste: 0.25 }, icon: 'dna2' });
mod(4, 'm_midas', 'Midas Governor', 'works', 'apx1 cop200', 4, '+60% harvest, +20% luck. Every 60 materials picked up grants +1% damage this battle.', { bp: 'mastery', stats: { harvest: 0.6, luck: 0.2 }, flags: { hoard: 1 }, icon: 'gold-bar' });

export const PARTS: Record<string, PartDef> = Object.fromEntries(P.map((p) => [p.id, p]));
export const PART_LIST = P;

/* ───────────── CHASSIS ───────────── */
const slotLabels: Record<string, string> = {
  head: 'Head', armL: 'Left Arm', armR: 'Right Arm', armL2: 'Lower Left Arm', armR2: 'Lower Right Arm',
  shoL: 'Left Shoulder', shoR: 'Right Shoulder', shoL2: 'Left Rail', shoR2: 'Right Rail',
  back: 'Back', back2: 'Second Back', legs: 'Legs', mod1: 'Module 1', mod2: 'Module 2', mod3: 'Module 3', mod4: 'Module 4', mod5: 'Module 5',
};
const typeOf = (k: string): SlotType => k.startsWith('arm') ? 'arm' : k.startsWith('sho') ? 'shoulder' : k.startsWith('back') ? 'back' : k.startsWith('mod') ? 'mod' : (k as SlotType);
const slots = (s: string): SlotDef[] => s.split(' ').map((key) => ({ key, type: typeOf(key), label: slotLabels[key] }));

const C: ChassisDef[] = [
  { id: 'junker', name: 'Junker', tier: 1, tag: 'works', role: 'Last resort', bp: 'start', scale: 0.88, cost: {}, slots: slots('head armL armR shoL legs mod1'),
    desc: 'Whatever was left in the yard, welded into the shape of a mech. Always free, never good.', trait: 'Free to rebuild. Cannot be scrapped.',
    stats: { hull: 270, armor: 10, energy: 90, energyRegen: 4.5, powerCap: 36, loadCap: 30 } },
  { id: 'rivet', name: 'Rivet', tier: 1, tag: 'works', role: 'All-rounder', bp: 'start', scale: 1, cost: cost('fer90 cop40'), slots: slots('head armL armR shoL back legs mod1'),
    desc: 'Dockyard loader frame. No weaknesses worth mentioning, no surprises either.', trait: '+8% attack speed.',
    stats: { hull: 290, armor: 12, energy: 100, energyRegen: 5, powerCap: 42, loadCap: 34, atkSpd: 0.08 } },
  { id: 'pugil', name: 'Pugil', tier: 1, tag: 'brawl', role: 'Brawler', bp: 'start', scale: 1.04, cost: cost('fer120 cop24'), slots: slots('head armL armR shoR legs mod1 mod2'),
    desc: 'Prize-fighter from the pit leagues. Wants to be hugged by things it can hit.', trait: '+15% melee damage, 2% melee leech.',
    stats: { hull: 370, armor: 18, energy: 80, energyRegen: 4, powerCap: 38, loadCap: 40, melee: 0.15, leech: 0.01 } },
  { id: 'tinker', name: 'Tinker', tier: 1, tag: 'hive', role: 'Summoner', bp: 'start', scale: 0.92, cost: cost('fer60 cop70'), slots: slots('head armR shoL shoR back legs mod1'),
    desc: 'Field engineer frame with more drone clamps than sense.', trait: '+1 summon cap, +15% summon strength.',
    stats: { hull: 245, armor: 8, energy: 125, energyRegen: 6.5, powerCap: 46, loadCap: 32, summonCap: 1, summon: 0.15 } },
  { id: 'bulwark', name: 'Bulwark', tier: 2, tag: 'aegis', role: 'Paladin', bp: 'shop', scale: 1.16, cost: cost('fer240 tit60 cop60'), slots: slots('head armL armR shoL shoR back legs mod1 mod2'),
    desc: 'Civil-defense chassis. Built to stand in a doorway until everyone else is out.', trait: '+20% healing received, +60 shield.',
    stats: { hull: 540, armor: 30, energy: 120, energyRegen: 6, powerCap: 74, loadCap: 78, healing: 0.2, shield: 60 } },
  { id: 'heron', name: 'Heron', tier: 2, tag: 'arcane', role: 'Artillerist', bp: 'shop', scale: 1.06, cost: cost('fer120 lum60 cop110'), slots: slots('head armR shoL shoR back legs mod1 mod2 mod3'),
    desc: 'Tall survey walker turned gun platform. All reach, no chin.', trait: '+20% ability damage, +10% range.',
    stats: { hull: 360, armor: 14, energy: 180, energyRegen: 9, powerCap: 92, loadCap: 58, abil: 0.2, range: 0.1 } },
  { id: 'shrike', name: 'Shrike', tier: 2, tag: 'shade', role: 'Assassin', bp: 'drop', scale: 0.95, cost: cost('tit70 cop90 sin20'), slots: slots('head armL armR back legs mod1 mod2 mod3'),
    desc: 'Courier frame stripped to the wire. Leaves before the noise does.', trait: '+12% speed, +10% crit chance.',
    stats: { hull: 330, armor: 12, energy: 130, energyRegen: 7, powerCap: 72, loadCap: 52, speedPct: 0.12, crit: 0.1 } },
  { id: 'brood', name: 'Broodframe', tier: 2, tag: 'grave', role: 'Necromancer', bp: 'drop', scale: 1.1, cost: cost('chi140 ich110 fer120 sin14'), slots: slots('head armL shoL shoR back back2 legs mod1 mod2'),
    desc: 'Half salvage, half autopsy. The Brood hesitate when they see it.', trait: '8% chance to raise slain enemies. +1 summon cap.',
    stats: { hull: 410, armor: 16, energy: 160, energyRegen: 8, powerCap: 82, loadCap: 68, summonCap: 1 }, flags: { raise: 0.08 } },
  { id: 'proteus', name: 'Proteus', tier: 3, tag: 'shift', role: 'Transformer', bp: 'drop', scale: 1.12, cost: cost('tit150 xen50 sin40 cop160'), slots: slots('head armL armR shoL back legs mod1 mod2 mod3'),
    desc: 'Three machines that share a pilot. Cycle between Siege, Beast and Skimmer.', trait: 'Built-in transform. Forms are 25% stronger.', ability: 'proteus',
    stats: { hull: 600, armor: 26, energy: 170, energyRegen: 9, powerCap: 112, loadCap: 104 } },
  { id: 'colossus', name: 'Colossus', tier: 3, tag: 'brawl', role: 'Juggernaut', bp: 'drop', scale: 1.38, cost: cost('fer520 tit190 emb30'), slots: slots('head armL armR armL2 armR2 shoL shoR legs mod1 mod2'),
    desc: 'Four arms, because two were not solving the problem.', trait: '+25 armor. Four arms.',
    stats: { hull: 940, armor: 58, energy: 120, energyRegen: 6, powerCap: 126, loadCap: 180, speedPct: -0.08 } },
  { id: 'choirframe', name: 'Cantor', tier: 3, tag: 'arcane', role: 'Archmage', bp: 'drop', scale: 1.1, cost: cost('lum170 psi40 cry40 cop140'), slots: slots('head armR shoL shoR shoL2 shoR2 back legs mod1 mod2 mod3'),
    desc: 'Four shoulder rails around a tuned resonance core. It hums before it kills.', trait: '+25% ability damage, +15% haste.',
    stats: { hull: 500, armor: 20, energy: 270, energyRegen: 14, powerCap: 160, loadCap: 106, abil: 0.25, haste: 0.15 } },
  { id: 'foundry', name: 'Foundry', tier: 3, tag: 'works', role: 'Factory', bp: 'mastery', scale: 1.28, cost: cost('fer420 tit120 cop240 xen40'), slots: slots('head armL armR shoL shoR back back2 legs mod1 mod2 mod3'),
    desc: 'A workshop with a cockpit. Digs, builds and defends its own hole.', trait: '+35% harvest. +2 summon cap. Repairs 1 integrity/s on every part.',
    stats: { hull: 760, armor: 36, energy: 180, energyRegen: 9, powerCap: 142, loadCap: 170, harvest: 0.35, summonCap: 2, repair: 1 } },
  { id: 'seraph', name: 'Seraph', tier: 4, tag: 'aegis', role: 'Exemplar', bp: 'boss', scale: 1.3, cost: cost('apx2 lum260 tit240 psi60'), slots: slots('head armL armR shoL shoR back back2 legs mod1 mod2 mod3 mod4'),
    desc: 'Somebody finally built the poster.', trait: 'Once per battle, at 25% hull: 4 s of total immunity. +25% healing.', flags: { autoSeal: 1 },
    stats: { hull: 1040, armor: 52, energy: 240, energyRegen: 13, powerCap: 210, loadCap: 200, healing: 0.25, shield: 160 } },
  { id: 'revenant', name: 'Revenant', tier: 4, tag: 'grave', role: 'Lich', bp: 'boss', scale: 1.24, cost: cost('apx2 ich420 psi70 vgl30 sin90'), slots: slots('head armL armR shoL shoR shoL2 back back2 legs mod1 mod2 mod3 mod4'),
    desc: 'It died in the first wave. It did not find that persuasive.', trait: 'Regenerates 0.6% hull per second. 12% raise chance. +2 summon cap.', flags: { raise: 0.12, regenHull: 0.006 },
    stats: { hull: 860, armor: 34, energy: 260, energyRegen: 14, powerCap: 215, loadCap: 185, summonCap: 2, summon: 0.2 } },
  { id: 'leviathan', name: 'Leviathan', tier: 4, tag: 'siege', role: 'Titan', bp: 'boss', scale: 1.55, cost: cost('apx3 fer1200 tit420 xen110 emb80'), slots: slots('head armL armR armL2 armR2 shoL shoR shoL2 shoR2 back legs mod1 mod2 mod3'),
    desc: 'A battleship that disagrees with the ocean.', trait: '+20% damage, +15% range. Enormous.',
    stats: { hull: 1450, armor: 74, energy: 240, energyRegen: 12, powerCap: 240, loadCap: 300, dmg: 0.2, range: 0.15, speedPct: -0.1 } },
  { id: 'wraith', name: 'Riftwalker', tier: 4, tag: 'shade', role: 'Phantom', bp: 'mastery', scale: 1.04, cost: cost('apx2 vgl60 rif90 lum160'), slots: slots('head armL armR shoL back back2 legs mod1 mod2 mod3 mod4 mod5'),
    desc: 'Built around a stable rift the size of a fist.', trait: '+15% dodge, +20% crit damage, five modules.',
    stats: { hull: 680, armor: 26, energy: 260, energyRegen: 15, powerCap: 215, loadCap: 135, dodge: 0.15, critDmg: 0.2, crit: 0.1, speedPct: 0.1 } },
];
export const CHASSIS: Record<string, ChassisDef> = Object.fromEntries(C.map((c) => [c.id, c]));
export const CHASSIS_LIST = C;
export const SLOT_LABEL: Record<SlotType, string> = { head: 'Head', arm: 'Arm', shoulder: 'Shoulder', back: 'Back', legs: 'Legs', mod: 'Module' };
