import type { QuestType } from './maps';
import type { Tag } from './types';

export interface Speaker { id: string; name: string; role: string; color: string; icon: string }
export const SPEAKERS: Record<string, Speaker> = {
  oda: { id: 'oda', name: 'Oda Marsh', role: 'Dispatch', color: '#f2b622', icon: 'pocket-radio' },
  brack: { id: 'brack', name: 'Brack', role: 'Scrapyard', color: '#c8855a', icon: 'dwarf-face' },
  venn: { id: 'venn', name: 'Dr. Ilse Venn', role: 'Xenology', color: '#7de06b', icon: 'microscope' },
  tamp: { id: 'tamp', name: 'TAMPER', role: 'Workshop drone', color: '#5fe0c5', icon: 'vintage-robot' },
  sov: { id: 'sov', name: '???', role: 'Unknown carrier', color: '#c18bff', icon: 'all-seeing-eye' },
  nell: { id: 'nell', name: 'Nell Halloway', role: 'Neighbor', color: '#f3d68d', icon: 'wheat' },
  paz: { id: 'paz', name: 'Paz Orr', role: 'Station engineer', color: '#80cfff', icon: 'astronaut-helmet' },
};

export interface Comm { id: string; who: string; when: string; text: string }
export const COMMS: Comm[] = [
  { id: 'radio', who: 'oda', when: 'start', text: "Dispatch to workshop. Two clicks if you can hear me over that grinder. Good. There's a rift open on your farm. I've got a long list of people who can build a mech and exactly one with a working crane." },
  { id: 'yard', who: 'brack', when: 'start', text: "Took the lock off the yard. Anything you can get through your gate is yours. If it won't fit, I'll come over and widen the gate." },
  { id: 'bench', who: 'tamp', when: 'firstrun', text: 'THE MECH IS TEMPORARY. YOU ARE NOT. SPEND VALOR ON COMBAT TRAINING AND INSIGHT ON WORKSHOP TRAINING. THIS UNIT HAS CLEARED A SPACE ON THE BENCH FOR REPAIRS.' },
  { id: 'loss', who: 'oda', when: 'firstloss', text: "I saw the feed cut out. Give me those two clicks again, would you? Thanks. I know you're sitting safe in the workshop. I like to hear it." },
  { id: 'plans', who: 'venn', when: 'firstproject', text: "I sent you a question and you sent back a blueprint. Do keep the bit with the pencil marks. That's where I can see how you figured it out. I've got another Project for you." },
  { id: 'hands', who: 'brack', when: 'firstmastery', text: "Saw you reach for a wrench before the rattle started. Used to take me half a morning to find that rattle." },
  { id: 'heart', who: 'venn', when: 'win:farm', text: "I've got Karrak's heart in your wash tub. It's still beating. I think you can build with it. May I have the other tub?" },
  { id: 'seed', who: 'nell', when: 'win:farm', text: "It's Nell, over the ridge. We got the stock out. Can't move the grain and there's a year's seed in there for both our places. Could you bring that thing over?" },
  { id: 'nine', who: 'oda', when: 'win:mesa', text: "Camp Nine heard the whole business on Nell's fence wire. The militia wants to know how soon you can get a mech into the jungle. I said I'd let you get the chaff out first." },
  { id: 'silence', who: 'oda', when: 'win:jungle', text: "Every morning at six I get the snow depth from Hoarfrost Garrison. Every morning for eleven years, including the summers. It's been three days. See if you can raise them." },
  { id: 'bearings', who: 'brack', when: 'win:tundra', text: "I sold them the bearings for Old Winter. Thirty years on duty. Somebody took it apart last week and put it back together wrong. Found a furnace mark inside the race." },
  { id: 'offensive', who: 'oda', when: 'win:tundra', text: "We traced the mark to the Cinder Foundry. First time I've ever called a builder before the rift opened. We're going in." },
  { id: 'collection', who: 'venn', when: 'win:foundry', text: "Those husks have serial numbers. I matched twelve to mechs we lost on the ground. The Saint kept the hinges, the hydraulics, even the grease. She grew a nervous system around them." },
  { id: 'freight', who: 'paz', when: 'win:foundry', text: "Kestrel Station here. We just caught the last load out of that foundry. It's cutting its way out of the freight bay. Can you get that landing craft up to orbit?" },
  { id: 'crossing', who: 'paz', when: 'win:station', text: "We've got power to the dish again. I can hold the rift steady long enough to get you through. There's a whole world of glass on the far side. You ought to hear it when the sun comes up." },
  { id: 'invitation', who: 'sov', when: 'win:glass', text: 'you took apart my voice. that is fine. i have others. come and see where the doors are made. bring your best one. i will bring mine.' },
  { id: 'source', who: 'venn', when: 'win:glass', text: "I followed the last note down through the glass. Every rift we've ever recorded starts in the same cavity. I've marked the Hollow on your chart. Oda wants the channel to herself for this one." },
  { id: 'closed', who: 'oda', when: 'win:hollow', text: "The big one's shut. I'm crying on an open channel and I don't care. We've still got smaller rifts all over the map, and they're getting worse. Take the morning. I'll call when the coffee's on." },
  { id: 'gate', who: 'brack', when: 'win:hollow', text: "There are kids in the yard building little copies of your mech out of cans. One of them put a crane on the back so it can build another one. Thought you'd like to know." },
  { id: 'deeper', who: 'venn', when: 'threat2', text: "I keep a set of jaws from each front. Same species, same age, same feed. The latest batch can bite clean through the drawer I kept them in." },
  { id: 'others', who: 'sov', when: 'threat5', text: 'my apologies. we have been taking turns on the radio. how many of you are there?' },
  { id: 'third', who: 'tamp', when: 'wrecked', text: 'THREE MECHS LOST. THIS UNIT HAS RETAINED A SMALL PIECE OF EACH. PLEASE DO NOT USE THE MAGNET ON THE TOP SHELF.' },
];

export interface Line { who: string; text: string }
export interface QuestText { name: string; goal: string; start: Line; win: Line; fail: Line }
export interface FrontText {
  tagline: string;
  brief: string;
  open: Line;
  portal: string[];
  baseHurt: string[];
  low: string[];
  quests: Partial<Record<QuestType, QuestText>>;
  boss: { title: string; warn: Line; intro: Line; phase2: Line; phase3: Line; down: Line };
  win: string;
  lose: string;
}

export const BOSS_NAMES: Record<string, string> = {
  maw: 'Karrak', gorehorn: 'Gorehorn', queen: 'Ysh', winter: 'Old Winter',
  saint: 'Furnace Saint', kestrel: 'Kestrel', prism: 'Aurelith', sovereign: 'The Sovereign',
};

const voice = (who: string) => (text: string): Line => ({ who, text });
const oda = voice('oda');
const brack = voice('brack');
const venn = voice('venn');
const tamp = voice('tamp');
const sov = voice('sov');
const nell = voice('nell');
const paz = voice('paz');

export const FRONTS: Record<string, FrontText> = {
  farm: {
    tagline: 'You built the house. Keep it standing.',
    brief: 'A rift has opened between your fields. Get a mech out of the workshop and keep the Brood off your farmhouse.',
    open: oda("I can see your whole farm from here. You've got company in the rows."),
    portal: ['Rift opening on your land.', 'More Brood coming through the fence.'],
    baseHurt: ["They're up on your porch.", 'Farmhouse taking hits. Get back to the yard.'],
    low: ['Hull nearly gone. Give yourself some room.', 'I can see daylight through your mech.'],
    quests: {
      defend: {
        name: 'Barn Raising', goal: 'Protect the barn until time runs out.',
        start: brack("Raiders at the barn. Took eight of us to lift that ridge beam."),
        win: brack('Still straight. Always did like that barn.'),
        fail: brack("I'll get the same eight back out there."),
      },
      supplies: {
        name: 'Loose Hardware', goal: 'Touch every crate before time runs out.',
        start: tamp('CRATES OF FASTENERS SCATTERED ACROSS FARM. RAIN EXPECTED.'),
        win: tamp('ALL CRATES RECOVERED. SORTING BY THREAD PITCH.'),
        fail: tamp('REMAINING BOLTS WILL REQUIRE OIL AND PATIENCE.'),
      },
      ritual: {
        name: 'The Well Stones', goal: 'Kill all singers before the summoning finishes.',
        start: oda("They're singing in a circle. I can hear it through your well pipe."),
        win: oda("Just the pump now. It's still knocking."),
        fail: oda('Something big came up with the well water.'),
      },
      champion: {
        name: 'Fence Breaker', goal: 'Kill the champion hunting your mech.',
        start: nell("Big one's after you. That's our boundary fence wrapped round its legs."),
        win: nell("Leave the wire. I'll get it off once the legs quit twitching."),
        fail: nell("I'll pen the stock till that brute's gone."),
      },
    },
    boss: {
      title: 'The Maw Below',
      warn: oda('Your fence posts are going under, one at a time.'),
      intro: venn("Karrak. I had the proportions all wrong. That's entirely mouth."),
      phase2: brack("There goes the plow I lost last spring. Between the back teeth."),
      phase3: oda("It's tearing up half your topsoil trying to get at you."),
      down: nell('Felt that one through the kitchen floor.'),
    },
    win: 'The farmhouse stands. You can hear the pump knocking from the workshop again.',
    lose: 'The Brood took the yard. The crane still turns, and Brack is coming up the lane.',
  },
  mesa: {
    tagline: 'Two farms depend on one grain store.',
    brief: 'The Halloways have their whole harvest under one roof. Cross the sand and hold the grain store for Nell.',
    open: nell("Mind the soft sand. That's where we left the first tractor."),
    portal: ['Fresh rift over the mesa.', "Another opening on Nell's spread."],
    baseHurt: ["They're tearing into the grain store.", "Grain's spilling out. Get back to the store."],
    low: ['Easy in that sand. Your hull is giving out.', "You're down to the frame out there."],
    quests: {
      defend: {
        name: 'The Family Table', goal: 'Protect the Halloway farmhouse until time runs out.',
        start: nell("They're at the house. Dad's still getting down the cellar steps."),
        win: nell("He's down. Wants to know if you can stay for supper."),
        fail: nell("Dad's clear. We'll eat out on the steps for a while."),
      },
      supplies: {
        name: 'Spring Wheat', goal: 'Touch every crate before time runs out.',
        start: nell("Seed truck tipped. Those crates hold next spring's wheat."),
        win: nell("That's enough to sow both places come spring."),
        fail: nell("We'll plant the bottom acres first. They take less seed."),
      },
      ritual: {
        name: 'Dinner Bell', goal: 'Kill all singers before the summoning finishes.',
        start: nell("That stone circle's got our dinner bell ringing. We took the clapper out."),
        win: nell("Quiet now. I'll have to call Dad in myself."),
        fail: nell('Whatever came to dinner just flattened our smokehouse.'),
      },
      stronghold: {
        name: 'Water Rights', goal: 'Destroy the nest. Each tower destroyed weakens it.',
        start: nell("They've nested over the spring. Our troughs are running dry."),
        win: nell('Water all the way down to the last trough.'),
        fail: nell("I'll haul water from your place till we clear that nest."),
      },
      runner: {
        name: 'The Red Tin', goal: 'Kill the thief before it escapes.',
        start: nell("Thief's running off with Dad's red tin. His hearing aids are in there."),
        win: nell("Both still work. He heard what I said about his driving."),
        fail: nell("Gone. Get close to Dad when you're talking to him."),
      },
      champion: {
        name: 'Cattle Guard', goal: 'Kill the champion hunting your mech.',
        start: nell("That brute chasing you took three calves last night."),
        win: nell("I can put the calves back out on grass."),
        fail: nell("It's still loose. We'll drive the herd over to yours."),
      },
    },
    boss: {
      title: 'The Ridge Bull',
      warn: nell('Dust coming up over the ridge. Whole herd, by the look of it.'),
      intro: nell('Just the one. Gorehorn.'),
      phase2: oda('Camp Nine can hear those hooves on the radio.'),
      phase3: nell("Head down like that, he'd go through a grain truck."),
      down: nell("Dad's gone out with a tape measure. Wants those horns over the gate."),
    },
    win: 'Nell measures out your share of the seed. She slips a warm loaf into the sack.',
    lose: 'The Halloways got across the ridge with what they could carry. Nell kept a sack of seed back.',
  },
  jungle: {
    tagline: 'The militia asked for the builder from the grain store.',
    brief: 'Camp Nine runs the radio net for every post in the jungle. Keep the Brood away from the command tent.',
    open: oda("Camp Nine, here's your mechanic. Somebody get that cable up out of the mud."),
    portal: ['New rift under the canopy.', 'Birds just lifted off. Another rift under them.'],
    baseHurt: ['Raiders on the command tent.', "They're through the canvas. Cover the radio crew."],
    low: ['Hull failing. Keep clear of the mud.', "Camp Nine, give that mech room. It's coming apart."],
    quests: {
      defend: {
        name: 'Dry Beds', goal: 'Protect the longhouse until time runs out.',
        start: oda("Wounded in the longhouse. They're still carrying stretchers out the back."),
        win: oda('Last stretcher clear. Medic says you can have her dry socks.'),
        fail: oda('Roof went in. Medics are counting heads under the tarps.'),
      },
      supplies: {
        name: 'Fever Season', goal: 'Touch every crate before time runs out.',
        start: oda('Pilot dropped the fever medicine wide. Half the camp needs a dose.'),
        win: oda('Enough for the night patrol too.'),
        fail: oda("Medic's splitting doses till the next flight."),
      },
      ritual: {
        name: 'Roll Call', goal: 'Kill all singers before the summoning finishes.',
        start: oda("Singers at the stones are reading out my duty roster. Don't answer."),
        win: oda("That's better. I'll call the names myself."),
        fail: oda("Something answered. It's bigger than the longhouse."),
      },
      stronghold: {
        name: 'Mail Road', goal: 'Destroy the nest. Each tower destroyed weakens it.',
        start: brack("Nest cut off the mail truck. My sister drives that route."),
        win: brack('Truck made it through. She says you missed a pothole.'),
        fail: brack("She'll sit tight. Got a good book in the cab."),
      },
      hold: {
        name: 'Under the Canopy', goal: 'Stay inside the circle until the uplink finishes.',
        start: oda('Patrol lost in the rain. Let me bounce their signal off your hull.'),
        win: oda("Found them. They're a hundred yards from the cook tent."),
        fail: oda("Lost the signal. I'll have the cook ring his triangle."),
      },
      runner: {
        name: 'Call Signs', goal: 'Kill the thief before it escapes.',
        start: oda("Little thief got my codebook. That's every jungle frequency in one pocket."),
        win: oda('Book recovered. Bit of mud on the vowels.'),
        fail: oda('Changing call signs. Wake up the night shift.'),
      },
      champion: {
        name: 'The Camp Cook', goal: 'Kill the champion hunting your mech.',
        start: venn("The giant tracking you ate the field kitchen. I can hear cutlery."),
        win: venn('Splendid. Tell the cook I can recover most of the spoons.'),
        fail: oda("Cook's got a new stove going. Keep that thing away from it."),
      },
    },
    boss: {
      title: 'The Broodqueen',
      warn: venn('Every egg in my sample case just turned to face Camp Nine.'),
      intro: venn("Ysh. The whole jungle is one nest, and here's Mother."),
      phase2: oda('Even the ones in the latrine trench are answering her.'),
      phase3: venn("She's listening now. Who on earth gives orders to a queen?"),
      down: oda("Queen's down. Somebody's still singing on her frequency."),
    },
    win: 'The jungle posts check in one by one. Oda keeps a tally on the back of a coffee filter.',
    lose: 'Camp Nine goes off the air. The patrols string wire through the trees and start calling each other.',
  },
  tundra: {
    tagline: 'Three mornings without a snow report.',
    brief: 'Hoarfrost Garrison has gone quiet and its machines are out on the ice. Hold the bunker while Dispatch tries the buried lines.',
    open: oda('Hoarfrost, this is Marsh again. Tap the pipe if you can hear me.'),
    portal: ['Ice opening under a new rift.', 'Another rift on the shelf.'],
    baseHurt: ["They're pounding on the bunker.", 'Bunker door buckling. Get back there.'],
    low: ['Hull cracking in the cold.', "You're leaking oil all over the ice. Break clear."],
    quests: {
      defend: {
        name: 'Last Flight Out', goal: 'Protect the hangar until time runs out.',
        start: oda('Raiders headed for the hangar. Rescue crew needs time to warm the engines.'),
        win: oda('Skis up. First load of people on the way home.'),
        fail: oda("Hangar's down. Rescue crew is breaking out the sleds."),
      },
      supplies: {
        name: 'Night Heat', goal: 'Touch every crate before time runs out.',
        start: brack('Those crates hold stove bricks. Lived a winter up there on six.'),
        win: brack('Stack them by the bunks. They hold heat till dawn.'),
        fail: brack("They'll have to shut one bunkroom and double up."),
      },
      stronghold: {
        name: 'Below the Ice', goal: 'Destroy the nest. Each tower destroyed weakens it.',
        start: oda("Nest has roots in the air shaft. Bunker's getting stuffy."),
        win: oda('Vent fans turning. I can hear a whole room coughing.'),
        fail: oda("Shaft's blocked. They're down to the bottles now."),
      },
      hold: {
        name: 'Buried Line', goal: 'Stay inside the circle until the uplink finishes.',
        start: oda("There's copper under that ice. Hold there while I patch in."),
        win: oda('Got a voice. Six feet of snow, she says.'),
        fail: oda('Just a hum. Keep the handset off the hook, Hoarfrost.'),
      },
      runner: {
        name: 'Dog Tags', goal: 'Kill the thief before it escapes.',
        start: oda("Thief's carrying a string of tags. I need those names for the families."),
        win: oda("Got the names. I'll make the calls myself."),
        fail: oda("We'll go through the bunk lists by hand."),
      },
      champion: {
        name: 'Icebreaker', goal: 'Kill the champion hunting your mech.',
        start: brack("That brute on your tail tore up the sled road. People need it."),
        win: brack("Plow crew's heading out. They'll have a lane clear by dark."),
        fail: brack("Sleds will have to go the long way round the shelf."),
      },
    },
    boss: {
      title: 'Warden of the Shelf',
      warn: brack("I'd know that bad knee anywhere. Hear the double knock?"),
      intro: brack("Old Winter. Built to guard this shelf. Still thinks that's what it's doing."),
      phase2: oda("I'm sending the stand-down code. It used to salute."),
      phase3: brack("That sound's new. Somebody's put a second drive in there."),
      down: brack('Thirty years in the cold. You can come in now.'),
    },
    win: 'At six sharp the bunker calls in the snow depth. Oda writes it down in the usual column.',
    lose: 'Snow covers the tracks to the bunker. Dispatch leaves the line open all night.',
  },
  foundry: {
    tagline: 'Somebody has been putting our wrecks back on their feet.',
    brief: 'This is where they rebuilt Old Winter. Break the anchors to weaken the Furnace Saint before she comes off shift.',
    open: brack("Look at the intake rack. I know half those frames by their welds."),
    portal: ['Rift opening on the furnace floor.', 'New rift. More husks coming off the line.'],
    baseHurt: ["They're cutting into the landing craft.", 'Landing craft taking hits near the fuel tanks.'],
    low: ['Hull nearly gone. Keep off the hot slag.', "You're about due for that intake rack. Pull clear."],
    quests: {
      supplies: {
        name: "Maker's Marks", goal: 'Touch every crate before time runs out.',
        start: brack('Crates full of brass nameplates. We can tell the yards where everything went.'),
        win: brack("There's my old stamp. Backwards R and all."),
        fail: brack("Rest went in the melt. We'll go by the welds."),
      },
      ritual: {
        name: 'Second Shift', goal: 'Kill all singers before the summoning finishes.',
        start: venn('The singers are waking up a whole vat of spare muscle.'),
        win: venn("It's gone limp. Could you bring me a bucketful?"),
        fail: venn('Oh, lovely. The whole vat grew a spine.'),
      },
      stronghold: {
        name: 'Slag Run', goal: 'Destroy the nest. Each tower destroyed weakens it.',
        start: brack("Nest plugged the spillway. Hot slag's backing up toward our ground crew."),
        win: brack("There she goes. Crew's got a dry place to stand again."),
        fail: brack("Spillway's gone. Crew's climbing the gantries."),
      },
      hold: {
        name: 'Shipping Ledger', goal: 'Stay inside the circle until the uplink finishes.',
        start: oda("Hold over the loading scales. I want a copy of their freight records."),
        win: oda('Every outbound load weighs the same. Right down to the ounce.'),
        fail: oda('Scales reset. All I got was the weight of your mech.'),
      },
      runner: {
        name: 'The Pattern Thief', goal: 'Kill the thief before it escapes.',
        start: tamp('FLEEING UNIT HAS SCANNED YOUR JOINTS. THIS DESIGN IS FOR YOUR USE ONLY.'),
        win: tamp('SCAN DESTROYED. YOUR LEFT KNEE REMAINS UNIQUE.'),
        fail: tamp('SCAN DELIVERED. EXPECT THE SAME SQUEAK IN FUTURE MODELS.'),
      },
      champion: {
        name: 'Yard Dog', goal: 'Kill the champion hunting your mech.',
        start: brack("That brute chased my tow crew under the scales. Now it's after you."),
        win: brack("Crew's out. They want to know if you need a tow."),
        fail: brack("Crew's staying under the scales till that thing moves on."),
      },
    },
    boss: {
      title: 'Mother of Husks',
      warn: oda('Every hammer in the place just stopped.'),
      intro: venn('The Furnace Saint. She stitches the nerves into the frames herself.'),
      phase2: brack("Those are our hands she's working with. Look at the thumbs."),
      phase3: venn("She's running out of parts. Now she's drawing on her own body."),
      down: brack('All right. Cut the power and let the poor things cool.'),
    },
    win: 'For the first time in years the foundry misses a shipment. Brack walks the rows with a pencil and a list.',
    lose: 'The furnaces keep drawing air. Brack puts another line in his ledger and leaves room to cross it out.',
  },
  station: {
    tagline: 'The last shipment made it into orbit.',
    brief: 'A load of husks has broken loose aboard Kestrel Station. Keep the reactor running so Paz can open a route through the rift.',
    open: paz('Welcome to Kestrel. That ice on the deck used to be our drinking water.'),
    portal: ['Rift inside the pressure hull.', 'Another rift on the station. Watch the deck.'],
    baseHurt: ['Reactor casing taking hits.', "They're into the reactor jacket. Get them off."],
    low: ["Your hull's nearly gone. Watch the ice.", 'Mech coming apart. Loose steel on deck.'],
    quests: {
      defend: {
        name: 'Greenhouse Six', goal: 'Protect the lab until time runs out.',
        start: paz("Protect the lab. Those algae tanks make half the air up here."),
        win: paz("Still bubbling. I'll tell the crew they can breathe easy."),
        fail: paz("Lost the tanks. We're on chemical scrubbers."),
      },
      supplies: {
        name: 'Patch Kits', goal: 'Touch every crate before time runs out.',
        start: paz('Dock crew scattered the patch kits when they blew the hatch.'),
        win: paz('Got the kits. Hand me the big roll of silver tape.'),
        fail: paz("Short on patches. We'll seal off the empty cabins."),
      },
      ritual: {
        name: 'Open Channel', goal: 'Kill all singers before the summoning finishes.',
        start: paz("They're singing through the docking beacons. Something just asked for clearance."),
        win: paz('Beacons clear. Regular traffic can resume when my hands stop shaking.'),
        fail: paz('It came aboard without an airlock.'),
      },
      stronghold: {
        name: 'Slow Spin', goal: 'Destroy the nest. Each tower destroyed weakens it.',
        start: paz("Nest on a steering jet. We're drifting off course."),
        win: paz("Jet's free. Bringing the farm side of the planet back into view."),
        fail: paz("We're still drifting. I'll fire the tugs in pairs."),
      },
      hold: {
        name: 'Weather Window', goal: 'Stay inside the circle until the uplink finishes.',
        start: nell("Can you get us the station forecast? We've got hay down."),
        win: nell("Three dry days. I'll get the baler running."),
        fail: nell("Lost the picture. Dad'll have to go by his knee."),
      },
      runner: {
        name: 'The Spare Key', goal: 'Kill the thief before it escapes.',
        start: paz("Thief took my master key. Every bunk on Kestrel opens with that."),
        win: paz("Got it. I'm welding a bigger handle on it."),
        fail: paz('All hands, slide the bolts on your doors.'),
      },
      champion: {
        name: 'Hull Walker', goal: 'Kill the champion hunting your mech.',
        start: paz("That big one's been walking on our roof for weeks. Now it wants you."),
        win: paz('Night shift might finally get some sleep.'),
        fail: paz("I'll call the welders inside till that thing's dead."),
      },
    },
    boss: {
      title: 'The Dockmaster',
      warn: paz('Bay doors opening. I pulled those fuses myself.'),
      intro: paz("Kestrel. Our first tug. They built the station around her."),
      phase2: brack("Foundry's been at her. That's fresh muscle under the plating."),
      phase3: paz("She's drawing on the emergency bus. Hang on, we're losing lights."),
      down: paz('Tug off the bus. Look down a second. You can see home.'),
    },
    win: 'The station rolls into daylight under its own power. Paz swings the dish toward the singing.',
    lose: 'The crew goes to battery power. Far below, Nell watches a familiar light wink out.',
  },
  glass: {
    tagline: 'A whole world humming in the key of your welder.',
    brief: 'The voice that gave the Broodqueen orders sings through these fields. Shatter the anchors to weaken Aurelith.',
    open: venn("Listen to the sand underfoot. Every grain knows a different verse."),
    portal: ['New rift ringing through the glass.', 'Another opening. Hear that high note?'],
    baseHurt: ["Choir's on the landing craft.", 'Landing struts cracking. Get back to the craft.'],
    low: ['Your hull is ringing like cracked glass.', 'Hull nearly gone. Get off the soft sand.'],
    quests: {
      supplies: {
        name: 'Field Recordings', goal: 'Touch every crate before time runs out.',
        start: venn("My recorders landed hard. The crates should still have a day's song inside."),
        win: venn('Wonderful. I can hear the glass growing between notes.'),
        fail: venn("Lost the dawn chorus. I'll ask Paz what reached the dish."),
      },
      ritual: {
        name: 'The Lullaby', goal: 'Kill all singers before the summoning finishes.',
        start: venn("The singers are hatching something. That tune raised every grub in my lab."),
        win: venn("Shell's gone quiet. I should dearly love to open it."),
        fail: venn("It's out. At that size it must have eaten the others."),
      },
      stronghold: {
        name: 'Dead Air', goal: 'Destroy the nest. Each tower destroyed weakens it.',
        start: paz("That nest is singing straight into our dish. I can't hear the crew."),
        win: paz("Crew's back on the line. All talking at once, as usual."),
        fail: paz('Still deaf up here. Switching to signal lamps.'),
      },
      hold: {
        name: 'Tuning Fork', goal: 'Stay inside the circle until the uplink finishes.',
        start: venn('Rest your weight on that glass. I want to measure the change in pitch.'),
        win: venn('Down a whole octave. These fields can feel you walking.'),
        fail: venn('Lost the low notes in the vibration from your feet.'),
      },
      runner: {
        name: 'Stolen Voice', goal: 'Kill the thief before it escapes.',
        start: oda("That runner just called the farm in my voice. Stop it, please."),
        win: oda("Thanks. I'd hate to hear what it had to say."),
        fail: oda("If I call twice, trust the one who can't carry a tune."),
      },
      champion: {
        name: 'The Bell Ringer', goal: 'Kill the champion hunting your mech.',
        start: brack("Big one's matching your engine note. It's rattling tools off my wall back home."),
        win: brack('Tools are still. Been years since I swept behind that bench.'),
        fail: brack("Still rattling. I'll lay the sharp ones flat."),
      },
    },
    boss: {
      title: 'The Prism Cantor',
      warn: oda('All the little voices just took a breath together.'),
      intro: venn("Aurelith. All those throats and only one set of lungs."),
      phase2: paz("I can hear it through my teeth with the headset off."),
      phase3: venn('The glass is splitting along the notes. So is Aurelith.'),
      down: oda("Quiet on every band. Wait. Someone's asking for the workshop."),
    },
    win: 'The last note runs down into the glass. Something deep below gives two clicks on your radio.',
    lose: 'The fields keep singing. Paz holds the dish steady all the way back to the workshop.',
  },
  hollow: {
    tagline: 'Every door opens here first.',
    brief: 'The Sovereign is building a door wide enough to swallow your farm. Break the anchors and take on the builder.',
    open: sov('welcome. i left room by the bench for your crane.'),
    portal: ['New door opening in the Hollow.', 'Another rift. I can see our side through it.'],
    baseHurt: ["They're taking the landing craft apart.", 'Landing craft under fire. Keep our way home open.'],
    low: ["Hull's almost gone. Stay with me, workshop.", 'I hear metal tearing over the radio. Pull clear.'],
    quests: {
      ritual: {
        name: 'House Call', goal: 'Kill all singers before the summoning finishes.',
        start: sov('the singers have your address. may we send someone to help with the harvest?'),
        win: oda('Singers down. The corn outside my window just stopped moving.'),
        fail: oda("Big one through. Keep it on that side of the door."),
      },
      stronghold: {
        name: 'The Model Farm', goal: 'Destroy the nest. Each tower destroyed weakens it.',
        start: oda("That nest is laid out like your yard. They've even got the crooked fence."),
        win: oda('Copy gone. I checked out the window. Ours is still here.'),
        fail: sov('thank you. we were unsure where the barn went.'),
      },
      hold: {
        name: 'Party Line', goal: 'Stay inside the circle until the uplink finishes.',
        start: oda('Hold there. I can get every front on one wire through your mech.'),
        win: oda('Farm, Nine, Hoarfrost, Kestrel. Everybody can hear you now.'),
        fail: oda("Couldn't tie the lines together. You've still got me."),
      },
      runner: {
        name: 'Return Address', goal: 'Kill the thief before it escapes.',
        start: oda("The thief has our flight recorder. That's the route back to Kestrel."),
        win: oda('Recorder smashed. Paz can sleep in her bunk tonight.'),
        fail: oda('Kestrel, move off that orbit. They know the way.'),
      },
      champion: {
        name: 'The Apprentice', goal: 'Kill the champion hunting your mech.',
        start: sov('this one learned by taking your machines apart. may it try another?'),
        win: sov('i see. we left too little play in the joints.'),
        fail: sov('it would like to keep your hands. is that permitted?'),
      },
    },
    boss: {
      title: 'That Which Opens',
      warn: oda("I'm getting two clicks from every rift at once."),
      intro: sov('you brought your best one. as promised, here is mine.'),
      phase2: sov('when yours breaks you build another. where do you keep the pattern?'),
      phase3: sov('oh. you keep it in the part that stays home.'),
      down: oda('Workshop, give me two clicks. Please. There you are.'),
    },
    win: 'The great door closes. Back on the farm, you wipe the grit off the bench and lay out the next set of parts.',
    lose: 'The door stays open. Oda waits on the line until she hears the grinder start up again.',
  },
};

export const FAMILY_LINES: Record<Tag, string> = {
  hive: 'You can pick out one bad bearing in a sky full of drones.',
  grave: 'You know which nerve to pinch to get a dead thing back on its feet.',
  aegis: 'You hear the shield take the blow and know exactly how much time the weld needs.',
  brawl: 'A good punch starts in the heel. You build the heel first.',
  arcane: 'You can smell the difference between a storm coming on and a coil about to burn out.',
  siege: 'You know where the shell will land by how far the carriage rolls back.',
  shade: 'At full speed you can still pick out the soft seam under a plate.',
  shift: 'You leave room inside each machine for the next shape it wants to take.',
  works: 'You walk a field once and know where every turret and mine ought to go.',
};

export const TIPS: string[] = [
  'Your weapons pick their own targets and fire while you move.',
  'You can bring up to four abilities. You decide when to use them.',
  'On defense, some aliens head straight for your base.',
  'Pick up the experience enemies drop to level up.',
  'You get three upgrade choices per level. Keep moving while you pick.',
  'Some upgrades help the whole mech. Others improve one mounted part.',
  'A weapon earns a milestone at 4, 8 and 12 bonuses.',
  'A synergy can appear once both matching parts have three bonuses each.',
  'Quests start at 2, 5, 10 and 15 minutes.',
  'The boss arrives at 20 minutes. Expect three phases.',
  'Check your parts between runs. Even a winning mech comes home worn.',
  'Fighting earns Valor. Spend it on combat training.',
  'Quests and Projects earn Insight for workshop training.',
  'Finish Projects to learn blueprints for new builds.',
];
