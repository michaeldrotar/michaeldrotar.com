import { clamp, uid } from '../core/util';
import { FAMILIES, TAGS, masteryLevel } from '../data/families';
import { MATS, MAT_IDS, addCost, canPay, isFree, scale } from '../data/materials';
import { MAPS, MAX_THREAT } from '../data/maps';
import { CHASSIS, CHASSIS_LIST, PARTS, PART_LIST } from '../data/parts';
import { PAINTS, PROJECTS, type Project } from '../data/projects';
import { SKILL, skillCost } from '../data/skills';
import { COMMS } from '../data/story';
import { SYNERGIES, SYNERGY } from '../data/synergies';
import type { Cost, Mat, SlotType, Tag } from '../data/types';
import { computeBuild, markOf, skillMeta } from './build';
import { MAX_MARK, SAVE_VERSION, type MapRecord, type Mech, type PartInst, type RunResult, type Save, type Settlement } from './model';

/* ───────── new game ───────── */
export interface StarterKit { id: string; name: string; role: string; blurb: string; chassis: string; parts: Record<string, string>; icon: string; paint: number }
export const STARTERS: StarterKit[] = [
  { id: 'gunner', name: 'The Gunner', role: 'Ranged, quick', icon: 'cannon', chassis: 'rivet', paint: 0, blurb: 'Two rivet guns and a rocket pod. Keep your distance and keep moving.', parts: { head: 'optic', armL: 'rivetgun', armR: 'rivetgun', shoL: 'missilepod', back: 'jumpjets', legs: 'strider', mod1: 'm_loader' } },
  { id: 'brawler', name: 'The Brawler', role: 'Close, tough', icon: 'mailed-fist', chassis: 'pugil', paint: 1, blurb: 'A fist, a saw and a shield. Walk in, stay in, come out last.', parts: { head: 'foreman', armL: 'pilefist', armR: 'buzzsaw', shoR: 'shieldproj', legs: 'treads', mod1: 'm_plating' } },
  { id: 'tinkerer', name: 'The Tinkerer', role: 'Drones and turrets', icon: 'delivery-drone', chassis: 'tinker', paint: 3, blurb: 'Drones, a turret and an arc welder. Let the machines do the shooting.', parts: { head: 'optic', armR: 'arcwelder', shoL: 'dronebay', shoR: 'turretkit', back: 'fixer', legs: 'spiderkit', mod1: 'm_dynamo' } },
];
const learnable = new Set([...PROJECTS.map((p) => p.teaches), ...TAGS.flatMap((t) => FAMILIES[t].mastery.map((m) => m.bp).filter(Boolean) as string[])]);
/** Designs every builder starts with: the simple ones nothing else teaches. */
export const STARTING_BLUEPRINTS = [...PART_LIST.filter((p) => p.tier === 1).map((p) => p.id), ...CHASSIS_LIST.filter((c) => c.tier === 1).map((c) => 'c:' + c.id)].filter((id) => !learnable.has(id));
export const makePart = (def: string): PartInst => ({ uid: uid(), def, dura: 1 });
const NAMES = ['Old Faithful', 'Second Mortgage', 'Bent Axle', 'Tuesday', 'Loose Bolt', 'Grandma', 'The Deposit', 'Big Wrench', 'Overtime', 'Good Enough', 'Rust Bucket', 'Halfway', 'Low Gear', 'Patience', 'Hay Season', 'The Estimate', 'Dent', 'Night Shift', 'Mule', 'Last Payment'];
export const randomName = () => NAMES[Math.floor(Math.random() * NAMES.length)];
export const newMech = (chassis: string, name: string, paint = 0): Mech => { const p = PAINTS[paint]; return { uid: uid(), name, chassis, hull: 1, parts: Object.fromEntries(CHASSIS[chassis].slots.map((s) => [s.key, null])), paint: { a: p.a, b: p.b, c: p.c }, runs: 0, kills: 0 }; };
export function newSave(slot: number, kit: StarterKit, callsign: string): Save {
  const mech = newMech(kit.chassis, 'Old Faithful', kit.paint); for (const k in kit.parts) mech.parts[k] = makePart(kit.parts[k]);
  const s: Save = {
    v: SAVE_VERSION, slot, callsign, created: Date.now(), playtime: 0, mats: { scrap: 80, bio: 0, crystal: 0, shard: 0, apex: 0 }, valor: 0, insight: 0, skills: {}, mechs: [mech], active: mech.uid, inv: [], blueprints: [...STARTING_BLUEPRINTS], marks: {},
    synergies: SYNERGIES.filter((x) => x.known).map((x) => x.id), paints: PAINTS.slice(0, 6).map((p) => p.id), mastery: Object.fromEntries(TAGS.map((t) => [t, 0])) as Record<Tag, number>, count: {}, projects: [], maps: {}, comms: [], unread: [], fresh: [],
  };
  comm(s, 'start'); return s;
}
export const activeMech = (s: Save): Mech => s.mechs.find((m) => m.uid === s.active) ?? s.mechs[0];
export const frameSlots = (s: Save) => 2 + skillMeta(s).frames;
export function comm(s: Save, when: string) { for (const c of COMMS) if (c.when === when && !s.comms.includes(c.id)) { s.comms.push(c.id); s.unread.push(c.id); } }

/* ───────── materials ───────── */
export const pay = (s: Save, c: Cost) => { for (const m of MAT_IDS) s.mats[m] -= c[m] ?? 0; };
export const gain = (s: Save, c: Cost) => { for (const m of MAT_IDS) s.mats[m] += Math.round(c[m] ?? 0); };
const costOf = (id: string): Cost => (id.startsWith('c:') ? CHASSIS[id.slice(2)].cost : PARTS[id].cost);
export const tierOf = (id: string) => (id.startsWith('c:') ? CHASSIS[id.slice(2)].tier : PARTS[id].tier);
export const nameOf = (id: string): string => (id.startsWith('c:') ? CHASSIS[id.slice(2)].name : id.startsWith('s:') ? SYNERGY[id.slice(2)].name : id.startsWith('p:') ? PAINTS.find((p) => p.id === id.slice(2))!.name + ' paint' : PARTS[id].name);
/** Broken things cost half their price to restore; worn things cost in proportion. */
const mend = (id: string, dura: number): Cost => (dura >= 1 ? {} : scale(costOf(id), dura <= 0 ? 0.5 : (1 - dura) * 0.35));
export const repairCost = (i: PartInst) => mend(i.def, i.dura);
export const mechRepairCost = (m: Mech): Cost => Object.values(m.parts).reduce((c, i) => (i ? addCost(c, repairCost(i)) : c), mend('c:' + m.chassis, m.hull));
export const damaged = (m: Mech) => m.hull < 1 || Object.values(m.parts).some((i) => i && i.dura < 1);
/** Repairs what it can afford, broken things first. Returns false if anything is left. */
export function repairMech(s: Save, m: Mech): boolean {
  const jobs = [{ dura: m.hull, cost: mend('c:' + m.chassis, m.hull), done: () => { m.hull = 1; } }, ...Object.values(m.parts).filter((i): i is PartInst => !!i).map((i) => ({ dura: i.dura, cost: repairCost(i), done: () => { i.dura = 1; } }))].filter((j) => j.dura < 1).sort((a, b) => a.dura - b.dura);
  let all = true; for (const j of jobs) if (canPay(s.mats, j.cost)) { pay(s, j.cost); j.done(); } else all = false; return all;
}

/* ───────── parts ───────── */
export type MountState = 'ready' | 'broken' | 'make' | 'locked';
/** What it takes to get this design onto a mount: a spare off the shelf, a repair, or building one. */
export function mountInfo(s: Save, id: string): { state: MountState; cost: Cost; spare?: PartInst } {
  const spares = s.inv.filter((i) => i.def === id).sort((a, b) => b.dura - a.dura); const spare = spares[0];
  if (spare && spare.dura > 0) return { state: 'ready', cost: {}, spare }; if (spare) return { state: 'broken', cost: repairCost(spare), spare };
  return { state: s.blueprints.includes(id) ? 'make' : 'locked', cost: costOf(id) };
}
export function unmount(s: Save, m: Mech, slot: string) { const old = m.parts[slot]; if (old) s.inv.push(old); m.parts[slot] = null; }
/** Pick a slot, pick a part: builds or repairs it on the way if needed. */
export function mount(s: Save, m: Mech, slot: string, id: string): boolean {
  const i = mountInfo(s, id); if (i.state === 'locked' || !canPay(s.mats, i.cost)) return false; pay(s, i.cost);
  let part = i.spare; if (part) { s.inv.splice(s.inv.indexOf(part), 1); if (part.dura <= 0) part.dura = 1; } else { part = makePart(id); count(s, 'built'); }
  unmount(s, m, slot); m.parts[slot] = part; return true;
}
export const markCost = (s: Save, id: string): Cost | null => { const k = markOf(s, id); return k >= MAX_MARK ? null : scale(costOf(id), 0.6 + 0.6 * k); };
/** Improves the design itself: every copy, now and later, is better. */
export function improve(s: Save, id: string): boolean { const c = markCost(s, id); if (!c || !canPay(s.mats, c)) return false; pay(s, c); s.marks[id] = markOf(s, id) + 1; return true; }
export const partsFor = (type: SlotType) => PART_LIST.filter((p) => p.slot === type);

/* ───────── mechs ───────── */
export function buildFrame(s: Save, id: string): Mech | null {
  const c = costOf('c:' + id); if (!s.blueprints.includes('c:' + id) || s.mechs.length >= frameSlots(s) || !canPay(s.mats, c)) return null; pay(s, c); const m = newMech(id, randomName(), Math.floor(Math.random() * 6)); s.mechs.push(m); s.active = m.uid; return m;
}
export function dismantle(s: Save, m: Mech) { if (s.mechs.length < 2) return false; for (const k in m.parts) unmount(s, m, k); s.mechs = s.mechs.filter((x) => x !== m); gain(s, scale(CHASSIS[m.chassis].cost, m.hull > 0 ? 0.5 : 0.25)); if (s.active === m.uid) s.active = s.mechs[0].uid; return true; }
/** Moves everything that fits from one mech to another. */
export function moveParts(s: Save, from: Mech, to: Mech) { for (const x of CHASSIS[to.chassis].slots) { if (to.parts[x.key]) continue; const k = from.parts[x.key] ? x.key : Object.keys(from.parts).find((q) => from.parts[q] && PARTS[from.parts[q]!.def].slot === x.type); if (!k || !from.parts[k]) continue; to.parts[x.key] = from.parts[k]; from.parts[k] = null; } }
export const canDeploy = (m: Mech, s: Save) => m.hull > 0 && computeBuild(m, s).weapons.length > 0;
/** Nobody is ever stuck: with nothing that can fight and no way to fix it, the yard gives you a junker. */
export function needsJunker(s: Save) {
  if (s.mechs.some((m) => canDeploy(m, s))) return false;
  return !s.mechs.some((m) => { const frame = m.hull > 0 ? {} : mend('c:' + m.chassis, 0); return PART_LIST.some((p) => (p.slot === 'arm' || p.slot === 'shoulder') && m.parts && CHASSIS[m.chassis].slots.some((x) => x.type === p.slot) && (() => { const i = Object.values(m.parts).find((q) => q?.def === p.id); const c = i ? repairCost(i) : mountInfo(s, p.id).state === 'locked' ? null : mountInfo(s, p.id).cost; return c && canPay(s.mats, addCost(frame, c)); })()); });
}
/** Takes the place of a wrecked junker, never of a mech somebody built. */
export function giveJunker(s: Save) { const m = newMech('junker', randomName(), 4); for (const [k, d] of Object.entries({ head: 'optic', armL: 'rivetgun', armR: 'pilefist', legs: 'treads' })) m.parts[k] = makePart(d); for (const w of s.mechs.filter((x) => x.hull <= 0 && x.chassis === 'junker')) { for (const k in w.parts) unmount(s, w, k); s.mechs = s.mechs.filter((x) => x !== w); } s.mechs.push(m); s.active = m.uid; return m; }

/* ───────── learning ───────── */
export const count = (s: Save, k: string, n = 1) => { s.count[k] = (s.count[k] ?? 0) + n; };
export function learn(s: Save, id: string): boolean {
  if (id.startsWith('s:')) { const k = id.slice(2); if (s.synergies.includes(k)) return false; s.synergies.push(k); } else if (id.startsWith('p:')) { const k = id.slice(2); if (s.paints.includes(k)) return false; s.paints.push(k); } else { if (s.blueprints.includes(id)) return false; s.blueprints.push(id); s.fresh.push(id); }
  return true;
}
export const projectProgress = (s: Save, p: Project) => Math.min(p.goal, s.count[p.key] ?? 0);
/** Closest to done first. */
export const openProjects = (s: Save) => PROJECTS.filter((p) => !s.projects.includes(p.id)).sort((a, b) => projectProgress(s, b) / b.goal - projectProgress(s, a) / a.goal || tierOfTeach(a.teaches) - tierOfTeach(b.teaches));
export const tierOfTeach = (id: string) => (/^[sp]:/.test(id) ? 2 : tierOf(id));
export const canTrain = (s: Save, id: string) => { const n = SKILL[id], r = s.skills[id] ?? 0; return r < n.max && (!n.req || (s.skills[n.req] ?? 0) > 0) && s[n.tree === 'combat' ? 'valor' : 'insight'] >= skillCost(n, r); };
export function train(s: Save, id: string): boolean { if (!canTrain(s, id)) return false; const n = SKILL[id], r = s.skills[id] ?? 0; s[n.tree === 'combat' ? 'valor' : 'insight'] -= skillCost(n, r); s.skills[id] = r + 1; return true; }

/* ───────── fronts ───────── */
export const record = (s: Save, id: string): MapRecord => s.maps[id] ?? { wins: 0, runs: 0, threat: 0, best: 0 };
export const mapOpen = (s: Save, id: string) => { const m = MAPS.find((x) => x.id === id)!; return !m.needs || record(s, m.needs).wins > 0; };
export const maxThreat = (s: Save, id: string) => Math.min(MAX_THREAT, record(s, id).threat + 1);
export const nextMap = (s: Save) => [...MAPS].reverse().find((m) => mapOpen(s, m.id))!.id;

/* ───────── after a run ───────── */
export function settle(s: Save, run: RunResult, rnd = Math.random): Settlement {
  const m = activeMech(s), meta = skillMeta(s), b = computeBuild(m, s), def = MAPS.find((x) => x.id === run.map)!; const r = record(s, run.map); const lost: string[] = [], broken: string[] = []; const hard = (1 + (def.difficulty - 1) * 0.22) * (1 + (run.threat - 1) * 0.25);
  // Counters first: projects and mastery read them.
  for (const k in run.counts) count(s, k, run.counts[k]); count(s, 'runs'); count(s, 'kills', run.kills); if (run.won) { count(s, 'win.' + run.map); s.count.threat = Math.max(s.count.threat ?? 0, run.threat); if (b.weapons.length === 1) count(s, 'solo'); if (b.weapons.length >= 5) count(s, 'five'); }
  const good = run.quests.filter((q) => q.won); for (const q of good) { count(s, 'quest'); count(s, 'quest.' + q.type); } if (good.length >= 4) count(s, 'flawless');
  if (run.bossDown) { count(s, 'boss'); count(s, 'boss.' + def.boss); }
  const minutes = run.time / 60; const valor = Math.round((minutes * 4 + run.kills / 12 + (run.counts.elite ?? 0) * 4 + (run.bossDown ? 60 : 0)) * hard); let insight = Math.round((good.length * 25 + minutes * 1.5) * hard);
  const mats = run.won ? run.mats : scale(run.mats, 0.6); if (run.bossDown) mats.apex = (mats.apex ?? 0) + 1; gain(s, mats);
  // Wear, or worse.
  const strain = clamp((run.hurt / Math.max(1, b.hull)) * 0.05, 0.03, 0.4) * (1 - meta.wear); const wear = (d: number) => Math.max(0, d - strain * (0.5 + rnd())); let worn = 0;
  if (run.won) { m.hull = wear(m.hull); for (const i of Object.values(m.parts)) if (i && i.dura > 0) { const a = i.dura; i.dura = wear(a); worn += a - i.dura; if (i.dura <= 0) broken.push(i.def); } }
  else { m.hull = 0; for (const k in m.parts) { const i = m.parts[k]; if (!i || i.dura <= 0) continue; if (rnd() < 0.4 - meta.salvage) { lost.push(i.def); m.parts[k] = null; } else { i.dura = 0; broken.push(i.def); } } count(s, 'lost'); }
  m.runs++; m.kills += run.kills;
  // Mastery: one point per part of the family per minute, half again for a win.
  const learned: string[] = []; const got = (id: string) => { if (learn(s, id)) learned.push(id); }; const mastery: Settlement['mastery'] = [];
  for (const t of TAGS) { if (!b.tags[t]) continue; const from = s.mastery[t] ?? 0, to = from + Math.round(b.tags[t] * minutes * (run.won ? 1.5 : 1)); if (to === from) continue; s.mastery[t] = to; mastery.push({ tag: t, from, to }); const a = masteryLevel(from).level, z = masteryLevel(to).level; for (let l = a; l < z; l++) { const x = FAMILIES[t].mastery[l]; if (x.bp) got(x.bp); if (x.synergy) got('s:' + x.synergy); comm(s, 'firstmastery'); } }
  const projects: string[] = []; for (const p of PROJECTS) if (!s.projects.includes(p.id) && (s.count[p.key] ?? 0) >= p.goal) { s.projects.push(p.id); projects.push(p.id); insight += p.insight; got(p.teaches); comm(s, 'firstproject'); }
  s.valor += valor; s.insight += insight;
  const before = MAPS.filter((x) => mapOpen(s, x.id)).length; s.maps[run.map] = { wins: r.wins + (run.won ? 1 : 0), runs: r.runs + 1, threat: run.won ? Math.max(r.threat, run.threat) : r.threat, best: Math.max(r.best, run.time) }; const after = MAPS.filter((x) => mapOpen(s, x.id)); const opened = after.length > before ? after[after.length - 1].id : null;
  comm(s, 'firstrun'); if (run.won) { comm(s, 'win:' + run.map); if (run.threat >= 2) comm(s, 'threat2'); if (run.threat >= 5) comm(s, 'threat5'); } else { comm(s, 'firstloss'); if (s.count.lost >= 3) comm(s, 'wrecked'); }
  return { run, valor, insight, mats, lost, broken, worn, mastery, learned, projects, opened };
}
export { MATS, isFree }; export type { Mat };
