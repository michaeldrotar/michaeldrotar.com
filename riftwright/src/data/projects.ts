import { ENEMIES } from './enemies';
import { MAP } from './maps';
import { FAMILIES } from './families';
import type { Tag } from './types';

/** A long-term goal that teaches the builder something. `teaches` is a part id, 'c:' + chassis, 's:' + synergy or 'p:' + paint. */
export interface Project { id: string; teaches: string; key: string; goal: number; insight: number }
const P: Project[] = [];
const add = (tier: 1 | 2 | 3 | 4, lines: string) => { for (const l of lines.trim().split('\n')) { const [teaches, key, goal] = l.trim().split(/\s+/); P.push({ id: teaches, teaches, key, goal: +goal, insight: [0, 15, 30, 50, 80][tier] }); } };
/* key is a counter kept by game/progress; see projectText for what each one means. */
add(1, `
minelayer portal 300
decoy dash 40
visor elite 5
m_spikes kind.melee 400
m_relay tag.hive 300
m_servo move 6000
m_spare quest 3
p:oxide kills 1000`);
add(2, `
autocannon kind.gun 1200
breaker kind.melee 1200
cryojet runs 3
pulselaser elite 15
plasmacaster dt.therm 1200
spitter kill.spitter 150
harpoon kill.carapace 25
nanitefist dt.bio 300
reaperclaw kill.stalker 80
mortar kind.lob 800
swarmrack quest 6
teslacoil dt.arc 900
menderbay healed 2500
frostnova status.chill 500
flakbattery kill.needler 120
warhorn hurt 2500
acidcask kill.burster 200
dockarm quest.supplies 3
crown summons 600
berserker solo 1
ramskull boss.gorehorn 1
siegescope milestone 6
deathmask faction.brood 4000
nanitehive kill.broodmother 5
cloak quest.runner 2
capacitor abilities 150
overdrive move 20000
siegeframe quest.defend 3
cargo quest.supplies 2
raptor dash 200
quad win.mesa 1
hoverskirt win.jungle 1
c:bulwark win.farm 1
c:heron kind.beam 200
c:shrike crits 2500
c:brood boss.queen 1
m_split milestone 10
m_ricochet kind.gun 3000
m_shock dt.arc 2000
m_frost status.chill 1500
m_bile status.corrode 800
m_boom kind.lob 2500
m_raise raised 60
m_vamp healed 6000
m_moment dash 350
m_retal hurt 8000
m_castshield shielded 3000
m_pack summons 2500
m_kamikaze kill.burster 500
m_ambush crits 5000
m_dashdmg abilities 400
m_shift forms 20
m_minerage portal 2000
s:critChain five 1`);
add(3, `
thresher kind.gun 8000
railspike quest.champion 5
plasmablade crits 9000
pilebunker boss.winter 1
aegismaul shielded 9000
cryolance win.tundra 1
embermaw status.burn 6000
gravwell quest.ritual 5
bladehalo kind.melee 9000
prism kind.beam 3000
locusthive summons 6000
reclaimer raised 400
judgement healed 20000
dome quest.defend 8
oracle abilities 1200
psimask faction.choir 3000
halo flawless 4
chimera forms 60
blinkdrive kill.blinkfiend 200
silo dt.therm 12000
forge faction.husk 6000
beastframe kill.stalker 500
skyframe quest.runner 6
leechtank boss 8
crawler tag.hive 8000
gyrowheel move 90000
stompers hurt 25000
mutalegs quest.hold 6
c:proteus quest.stronghold 6
c:colossus boss.saint 1
c:choirframe boss.kestrel 1
m_exec elite 150
m_giant boss 5
m_echo synergy 12
m_refund kills 40000
m_nova status.chill 9000
m_laststand close 5
m_droneleech tag.grave 8000
m_shatter dt.cryo 6000
m_glass mastered 5
m_wildfire status.burn 12000
m_shieldburst shielded 20000
m_plague status.corrode 9000
s:meteor synergy 5`);
add(4, `
sunbreaker boss.prism 1
singer boss.sovereign 1
sovereign boss.sovereign 3
phasestriders win.hollow 1
m_meteor mastered 15
p:sov threat 5`);
export const PROJECTS = P;
export const PROJECT: Record<string, Project> = Object.fromEntries(P.map((p) => [p.id, p]));

const DT: Record<string, string> = { kin: 'kinetic', therm: 'thermal', arc: 'arc', cryo: 'cryo', void: 'void', bio: 'bio' };
const KIND: Record<string, string> = { gun: 'guns', melee: 'melee weapons', lob: 'launchers', beam: 'beams' };
const STATUS: Record<string, string> = { burn: 'burning', chill: 'chilled', corrode: 'corroded' };
const QUEST: Record<string, string> = { defend: 'Hold a building against raiders', supplies: 'Recover a supply drop', ritual: 'Stop a summoning', stronghold: 'Break a nest', hold: 'Hold a point', runner: 'Catch a runner', champion: 'Kill a champion' };
const n = (v: number) => v.toLocaleString('en-US');
/** The task, in one line. Bosses are named by whoever displays it, so this takes a lookup. */
export function projectText(p: Project, bossName: (id: string) => string): string {
  const [k, x] = p.key.split('.'); const g = p.goal, times = g > 1 ? ` ${n(g)} times` : '';
  switch (k) {
    case 'kills': return `Kill ${n(g)} aliens`; case 'kill': return `Kill ${n(g)} ${ENEMIES[x].name}s`; case 'faction': return `Kill ${n(g)} aliens of the ${x[0].toUpperCase() + x.slice(1)}`;
    case 'elite': return `Kill ${n(g)} elites`; case 'kind': return `Kill ${n(g)} aliens with ${KIND[x]}`; case 'dt': return `Kill ${n(g)} aliens with ${DT[x]} damage`; case 'tag': return `Kill ${n(g)} aliens with ${FAMILIES[x as Tag].name} parts`;
    case 'status': return `Kill ${n(g)} aliens while they are ${STATUS[x]}`; case 'portal': return `Kill ${n(g)} aliens right next to a portal`; case 'summons': return `Let drones, turrets and thralls kill ${n(g)} aliens`; case 'raised': return `Raise ${n(g)} aliens as thralls`;
    case 'boss': return x ? `Defeat ${bossName(x)}${times}` : `Defeat ${n(g)} bosses`; case 'win': return `Win at ${MAP[x].name}${times}`; case 'runs': return `Finish ${n(g)} runs`; case 'quest': return x ? `${QUEST[x]}${times}` : `Complete ${n(g)} quests`; case 'flawless': return `Complete all four quests in one run${times}`;
    case 'milestone': return `Reach ${n(g)} weapon milestones`; case 'mastered': return `Take a weapon to its third milestone${times}`; case 'synergy': return `Activate ${n(g)} synergies`; case 'solo': return `Win with only one weapon mounted${times}`; case 'five': return `Win with five or more weapons mounted${times}`; case 'close': return `Come back above half hull after dropping below 15%${times}`;
    case 'dash': return `Use a movement ability ${n(g)} times`; case 'abilities': return `Use ${n(g)} abilities`; case 'forms': return `Change shape ${n(g)} times`; case 'crits': return `Land ${n(g)} critical hits`; case 'move': return `Walk ${n(g)} meters in battle`; case 'healed': return `Repair ${n(g)} hull in battle`; case 'shielded': return `Absorb ${n(g)} damage with shields`; case 'hurt': return `Take ${n(g)} damage and live with it`;
    case 'threat': return `Win any front at threat ${g}`;
  }
  return p.key;
}
export const PAINTS = [
  { id: 'hazard', name: 'Yard Yellow', a: '#d99a1e', b: '#3a3d42', c: '#ffb347' }, { id: 'ox', name: 'Barn Red', a: '#a8382a', b: '#e2d5b8', c: '#ffcf6b' }, { id: 'patina', name: 'Patina', a: '#4f8f7b', b: '#4a4038', c: '#9ff0d0' }, { id: 'cobalt', name: 'Tractor Blue', a: '#2f64a8', b: '#d8d2c0', c: '#7fd0ff' },
  { id: 'bone', name: 'Whitewash', a: '#d8cfb8', b: '#5a4a3c', c: '#ff8a4a' }, { id: 'olive', name: 'Militia Olive', a: '#6a7040', b: '#2e2f28', c: '#f2e07a' }, { id: 'oxide', name: 'Oxide', a: '#8a4a30', b: '#6b6a68', c: '#ff6a3a' }, { id: 'sov', name: 'Hollow', a: '#3a2466', b: '#1c1a24', c: '#d79bff' },
];
