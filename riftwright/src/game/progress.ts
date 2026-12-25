import { RNG, clamp, hash, uid } from '../core/util';
import { ACHIEVEMENTS } from '../data/achievements';
import { DOCTRINES, TAGS } from '../data/doctrines';
import { ENEMY_LIST } from '../data/enemies';
import { MATS, MAT_IDS, addCost, canPay, scaleCost } from '../data/materials';
import { CHASSIS, CHASSIS_LIST, PARTS, PART_LIST } from '../data/parts';
import { MASTERY_COST, SKILL } from '../data/skills';
import { COMMS } from '../data/story';
import type { Cost, Mat, Tag } from '../data/types';
import { MISSIONS, REGIONS, REGION, type MissionType } from '../data/world';
import { computeBuild, doctrineLevel, skillMeta } from './build';
import { blueprintPool, bpName, bpTier, buildCost, makePart, markCap, newMech, partValue, repairCost, rollBuildQuality, rollLootQuality, scrapYield, upgradeCost, PAINTS } from './economy';
import type { Contract, Mech, Operation, PartInst, Save, ShopItem } from './model';
import { PATROL, rewardMult } from './operation';

export type Toast = { kind: 'level' | 'bp' | 'ach' | 'info' | 'warn' | 'doctrine' | 'contract'; title: string; text?: string };
/** Queue the UI drains; keeps this module free of DOM concerns. */
export const toasts: Toast[] = [];
const say = (t: Toast) => { toasts.push(t); if (toasts.length > 40) toasts.shift(); };

/* ───────── new game ───────── */
export interface StarterKit { id: string; name: string; role: string; blurb: string; chassis: string; parts: Record<string, string>; icon: string }
export const STARTERS: StarterKit[] = [
  { id: 'gunner', name: 'The Gunner', role: 'Ranged, mobile', icon: 'cannon', chassis: 'rivet', blurb: 'Rivet guns, a rocket pod and a sidestep. Keep your distance and keep moving.', parts: { head: 'optic', armL: 'rivetgun', armR: 'rivetgun', shoL: 'missilepod', back: 'jumpjets', legs: 'strider', mod1: 'm_loader' } },
  { id: 'brawler', name: 'The Brawler', role: 'Melee, tough', icon: 'mailed-fist', chassis: 'pugil', blurb: 'A fist, a saw and a shield. Walk in, stay in, come out last.', parts: { head: 'foreman', armL: 'pilefist', armR: 'buzzsaw', shoR: 'shieldproj', legs: 'treads', mod1: 'm_plating' } },
  { id: 'tinkerer', name: 'The Tinkerer', role: 'Summoner', icon: 'delivery-drone', chassis: 'tinker', blurb: 'Drones, a turret and a wand to point them with. Let the machines take the hits.', parts: { head: 'optic', armR: 'baton', shoL: 'dronebay', shoR: 'turretkit', back: 'auxreactor', legs: 'spiderkit', mod1: 'm_dynamo' } },
];
export const SAVE_VERSION = 1;
export function newSave(slot: number, kit: StarterKit, callsign: string): Save {
  const mats = Object.fromEntries(MAT_IDS.map((m) => [m, 0])) as Record<Mat, number>;
  Object.assign(mats, { fer: 60, cop: 40, chi: 10, ich: 20 });
  const mech = newMech(kit.chassis, 'Old Faithful', 1, PAINTS[kit.id === 'gunner' ? 0 : kit.id === 'brawler' ? 1 : 3]);
  for (const k in kit.parts) mech.parts[k] = makePart(kit.parts[k], 1);
  const s: Save = {
    v: SAVE_VERSION, slot, callsign, created: Date.now(), playtime: 0, mats, scrip: 60, level: 1, xp: 0, sp: 1, skills: {}, mechs: [mech], active: mech.uid, inv: [],
    blueprints: [...PART_LIST.filter((p) => p.bp === 'start').map((p) => p.id), ...CHASSIS_LIST.filter((c) => c.bp === 'start').map((c) => 'c:' + c.id)],
    regions: Object.fromEntries(REGIONS.map((r, i) => [r.id, { open: i === 0, threat: 1, best: 0, clears: 0 }])),
    doctrine: Object.fromEntries(TAGS.map((t) => [t, 0])) as Record<Tag, number>, contracts: [], achievements: [], count: {}, codex: {}, shop: { stock: [], key: -1 }, comms: [], unread: [],
    rigs: [null], surge: { region: 'rust', mat: 'cop' }, op: null, daily: { day: '', done: false }, gauntlet: 0, tutorial: 0, seenBp: [], paints: PAINTS.slice(0, 6).map((p) => p.id),
  };
  refillContracts(s); restock(s); comm(s, 'start');
  return s;
}
export const activeMech = (s: Save) => s.mechs.find((m) => m.uid === s.active);
export const bayCount = (s: Save) => 3 + skillMeta(s).bays;
export const rigCount = (s: Save) => 1 + skillMeta(s).rigs;

export const count = (s: Save, k: string, n = 1) => { s.count[k] = (s.count[k] ?? 0) + n; };
export const pay = (s: Save, c: Cost) => { for (const k in c) s.mats[k as Mat] -= c[k as Mat]!; };
export const gain = (s: Save, c: Cost) => { for (const k in c) s.mats[k as Mat] += Math.round(c[k as Mat]!); };

/* ───────── experience ───────── */
export const xpNeed = (l: number) => Math.round(70 + 34 * l + 3.2 * Math.pow(l, 1.7));
export function addXp(s: Save, n: number) {
  s.xp += Math.round(n * (1 + skillMeta(s).xp));
  while (s.xp >= xpNeed(s.level)) {
    s.xp -= xpNeed(s.level); s.level++; s.sp += 2; say({ kind: 'level', title: `Builder level ${s.level}`, text: '+2 skill points' });
    if (s.level === 20) comm(s, 'level20'); if (s.level === 40) comm(s, 'level40');
  }
}
export function comm(s: Save, when: string) { for (const c of COMMS) if (c.when === when && !s.comms.includes(c.id)) { s.comms.push(c.id); s.unread.push(c.id); } }
export function learnBp(s: Save, id: string): boolean {
  if (s.blueprints.includes(id)) return false;
  s.blueprints.push(id); s.seenBp.push(id); say({ kind: 'bp', title: 'Blueprint learned', text: bpName(id) }); return true;
}
export function addDoctrine(s: Save, tags: { id: Tag; tier: number }[], n: number) {
  for (const t of tags) if (t.tier > 0) {
    const a = doctrineLevel(s.doctrine[t.id]).level; s.doctrine[t.id] += Math.round(n * (0.5 + t.tier * 0.5)); const b = doctrineLevel(s.doctrine[t.id]).level;
    for (let l = a + 1; l <= b; l++) {
      say({ kind: 'doctrine', title: `${DOCTRINES[t.id].name} mastery ${l}`, text: '+1% damage while this doctrine is active' });
      const rw = DOCTRINES[t.id].reward[l]; if (rw) learnBp(s, CHASSIS[rw] ? 'c:' + rw : rw);
    }
  }
}

/* ───────── workshop actions ───────── */
export function fabricate(s: Save, id: string): PartInst | Mech | null {
  const r = new RNG(Math.random() * 2 ** 31);
  if (id.startsWith('c:')) {
    const def = CHASSIS[id.slice(2)]; const c = buildCost(s, def);
    if (!canPay(s.mats, c) || s.mechs.length >= bayCount(s)) return null;
    pay(s, c); const m = newMech(def.id, def.name, rollBuildQuality(s, r), PAINTS[r.int(0, 5)]); s.mechs.push(m);
    if (def.id !== 'junker') { addXp(s, 40 * def.tier * def.tier); count(s, 'built'); count(s, 'chassis'); progress(s, 'build', def.id); }
    return m;
  }
  const def = PARTS[id]; const c = buildCost(s, def);
  if (!canPay(s.mats, c)) return null;
  pay(s, c); const p = makePart(id, rollBuildQuality(s, r)); s.inv.push(p); addXp(s, 14 * def.tier * def.tier); count(s, 'built'); if (p.q >= 3) count(s, 'masterwork'); progress(s, 'build', id); checkAchievements(s);
  return p;
}
export function upgradePart(s: Save, i: PartInst) {
  const c = upgradeCost(s, PARTS[i.def], i.mark); if (i.mark >= markCap(s) || i.dura <= 0 || !canPay(s.mats, c)) return false;
  pay(s, c); i.mark++; addXp(s, 8 * PARTS[i.def].tier * i.mark); count(s, 'upgrades'); progress(s, 'upgrade', i.def); s.count.maxMark = Math.max(s.count.maxMark ?? 1, i.mark); checkAchievements(s); return true;
}
export function upgradeChassis(s: Save, m: Mech) {
  const c = upgradeCost(s, CHASSIS[m.chassis], m.mark); if (m.mark >= markCap(s) || m.hull <= 0 || m.chassis === 'junker' || !canPay(s.mats, c)) return false;
  pay(s, c); m.mark++; addXp(s, 14 * CHASSIS[m.chassis].tier * m.mark); count(s, 'upgrades'); progress(s, 'upgrade', m.chassis); return true;
}
/** Wrecked items need a weld; quality 0..1 decides how much permanent scarring is left behind. */
export function repairItem(s: Save, item: { part?: PartInst; mech?: Mech }, weld = 0.5) {
  const def = item.part ? PARTS[item.part.def] : CHASSIS[item.mech!.chassis]; const mark = item.part?.mark ?? item.mech!.mark; const d = item.part?.dura ?? item.mech!.hull;
  if (d >= 1) return false;
  const c = repairCost(s, def, mark, d); if (!canPay(s.mats, c)) return false;
  pay(s, c);
  const t = item.part ?? item.mech!;
  if (d <= 0) { t.scar = Math.min(0.75, t.scar + (0.24 - 0.2 * weld) * (1 - skillMeta(s).scarResist)); count(s, 'restored'); addXp(s, 20 * def.tier); }
  if (item.part) item.part.dura = 1; else item.mech!.hull = 1;
  addXp(s, 3 * def.tier); count(s, 'repairs'); return true;
}
export const partScrap = (s: Save, i: PartInst): Cost => i.junk ? {} : scrapYield(s, PARTS[i.def], i.mark, i.dura);
export function scrapPart(s: Save, uidv: string) {
  const k = s.inv.findIndex((p) => p.uid === uidv); if (k < 0) return null;
  const y = partScrap(s, s.inv[k]); s.inv.splice(k, 1); gain(s, y); count(s, 'scrapped'); addXp(s, 4); progress(s, 'scrap', ''); return y;
}
export function scrapMech(s: Save, m: Mech) {
  const y = m.chassis === 'junker' ? {} : scrapYield(s, CHASSIS[m.chassis], m.mark, m.hull);
  for (const k in m.parts) if (m.parts[k]) s.inv.push(m.parts[k]!);
  s.mechs = s.mechs.filter((x) => x !== m); if (s.active === m.uid) s.active = s.mechs[0]?.uid ?? ''; gain(s, y); count(s, 'scrapped'); return y;
}
export function learnSkill(s: Save, id: string) {
  const k = SKILL[id]; const rank = s.skills[id] ?? 0; const c = k?.cost ?? 1;
  if (!k) { if (s.sp < MASTERY_COST) return false; s.sp -= MASTERY_COST; s.skills[id] = rank + 1; return true; }
  if (rank >= k.max || s.sp < c || !skillReady(s, id)) return false;
  s.sp -= c; s.skills[id] = rank + 1; if (id === 'tier2') comm(s, 'tier2');
  while (s.rigs.length < rigCount(s)) s.rigs.push(null);
  checkAchievements(s); return true;
}
export const skillReady = (s: Save, id: string) => { const k = SKILL[id]; return !k.req.length || k.req.some((r) => (s.skills[r] ?? 0) > 0); };

/* ───────── contracts ───────── */
export function refillContracts(s: Save) {
  const r = new RNG(Math.random() * 2 ** 31); const open = REGIONS.filter((x) => s.regions[x.id].open); const top = open[open.length - 1]; const lvl = top.level + (s.regions[top.id].best ?? 0) * 2;
  while (s.contracts.length < 4) {
    const f = 1 + lvl * 0.13; const kinds = ['kill', 'mission', 'harvest', 'doctrine', 'elite', 'build', 'clean', 'faction', 'upgrade'];
    const kind = r.pick(kinds.filter((k) => !s.contracts.some((c) => c.kind === k)));
    const c: Contract = { id: uid(), kind, text: '', icon: 'scroll-unfurled', goal: 1, have: 0, key: '', scrip: Math.round(55 * f * r.range(0.8, 1.3)), mats: {}, xp: Math.round(60 * f), bp: r.chance(0.18) };
    const reg = r.pick(open);
    if (kind === 'kill') { const e = r.pick(ENEMY_LIST.filter((x) => x.minLevel <= lvl + 1 && reg.factions[x.faction] !== undefined || x.id === 'skitter')); c.key = e.id; c.goal = Math.max(4, Math.round(70 / e.cost / 1.5)); c.text = `Destroy ${c.goal} ${e.name}s`; c.icon = 'crosshair'; }
    if (kind === 'faction') { const fac = r.pick(Object.keys(reg.factions)); c.key = fac; c.goal = 140; c.text = `Destroy 140 ${{ brood: 'Brood', choir: 'Choir', husk: 'Husk' }[fac as 'brood']} aliens`; c.icon = 'alien-skull'; }
    if (kind === 'mission') { const m = r.pick(['holdout', 'rupture', 'harvest', 'frontline', 'escort', 'hunt'] as MissionType[]); c.key = m; c.goal = 2; c.text = `Win 2 ${MISSIONS[m].name} missions`; c.icon = MISSIONS[m].icon; }
    if (kind === 'harvest') { const m = r.weighted(Object.keys(reg.ores) as Mat[], (x) => reg.ores[x]!); c.key = m; c.goal = Math.round(190 / Math.sqrt(MATS[m].value)); c.text = `Extract ${c.goal} ${MATS[m].name}`; c.icon = 'war-pick'; }
    if (kind === 'doctrine') { const t = r.pick(TAGS); c.key = t; c.goal = 3; c.text = `Win 3 missions with ${DOCTRINES[t].name} active`; c.icon = DOCTRINES[t].icon; c.xp *= 1.5; }
    if (kind === 'elite') { c.goal = 8; c.text = 'Kill 8 champions'; c.icon = 'crowned-skull'; }
    if (kind === 'build') { c.goal = 3; c.text = 'Fabricate 3 items'; c.icon = 'anvil-impact'; }
    if (kind === 'upgrade') { c.goal = 3; c.text = 'Raise 3 marks'; c.icon = 'upgrade'; }
    if (kind === 'clean') { c.goal = 3; c.text = 'Win 3 missions without losing a part'; c.icon = 'winged-shield'; }
    const m = r.weighted(Object.keys(reg.ores) as Mat[], (x) => reg.ores[x]!); c.mats[m] = Math.round((44 * f) / MATS[m].value); c.xp = Math.round(c.xp);
    s.contracts.push(c);
  }
}
export function progress(s: Save, kind: string, key: string, n = 1) { for (const c of s.contracts) if (c.kind === kind && (!c.key || c.key === key)) c.have = Math.min(c.goal, c.have + n); }
export function claimContract(s: Save, id: string) {
  const c = s.contracts.find((x) => x.id === id); if (!c || c.have < c.goal) return false;
  s.scrip += c.scrip; gain(s, c.mats); addXp(s, c.xp); count(s, 'contracts');
  if (c.bp) { const pool = blueprintPool(s, topTier(s)); if (pool.length) learnBp(s, new RNG(Math.random() * 1e9).pick(pool)); }
  s.contracts = s.contracts.filter((x) => x !== c); refillContracts(s); checkAchievements(s); say({ kind: 'contract', title: 'Contract paid', text: `${c.scrip} Scrip` }); return true;
}
export function dropContract(s: Save, id: string) { if (s.scrip < 10) return; s.scrip -= 10; s.contracts = s.contracts.filter((x) => x.id !== id); refillContracts(s); }
export const topTier = (s: Save) => clamp(1 + REGIONS.filter((r) => s.regions[r.id].open).length * 0.6 | 0, 1, 4);

/* ───────── market ───────── */
export function restock(s: Save) { s.shop = { stock: makeStock(s, new RNG(Math.random() * 2 ** 31), 1), key: (s.count.nodes ?? 0) }; }
export function makeStock(s: Save, r: RNG, markup: number): ShopItem[] {
  const disc = (1 - skillMeta(s).shop) * markup; const tt = topTier(s); const out: ShopItem[] = [];
  const shopBps = [...PART_LIST.filter((p) => p.bp === 'shop' && p.tier <= tt && !s.blueprints.includes(p.id)).map((p) => p.id), ...CHASSIS_LIST.filter((c) => c.bp === 'shop' && c.tier <= tt + 1 && !s.blueprints.includes('c:' + c.id)).map((c) => 'c:' + c.id)];
  const bps = r.sample([...shopBps, ...shopBps, ...blueprintPool(s, tt)], 5).filter((x, i, a) => a.indexOf(x) === i).slice(0, 2);
  for (const b of bps) out.push({ id: uid(), kind: 'bp', bp: b, price: Math.round((b.startsWith('c:') ? 130 : 75) * Math.pow(bpTier(b), 1.5) * disc) });
  const pool = PART_LIST.filter((p) => p.tier <= tt && p.bp !== 'boss' && p.bp !== 'mastery');
  for (let i = 0; i < 4; i++) { const p = makePart(r.pick(pool).id, Math.max(1, rollLootQuality(r, 0.6)), 1 + r.int(0, Math.min(2, tt - 1)), r); out.push({ id: uid(), kind: 'part', part: p, price: Math.round(partValue(p) * 0.85 * disc) }); }
  const mats = MAT_IDS.filter((m) => m !== 'apx' && MATS[m].tier <= tt + 1);
  for (const m of r.sample(mats, 4)) { const n = Math.round(60 / MATS[m].value * r.range(0.7, 1.3)); out.push({ id: uid(), kind: 'mat', mat: m, n, price: Math.round(n * MATS[m].value * 0.95 * disc) }); }
  return out;
}
export function buy(s: Save, it: ShopItem, op: Operation | null): boolean {
  const scrip = s.scrip + (op?.scrip ?? 0); if (it.sold || scrip < it.price) return false;
  let p = it.price; if (op) { const u = Math.min(op.scrip, p); op.scrip -= u; p -= u; } s.scrip -= p; it.sold = true; count(s, 'bought');
  if (it.kind === 'bp') learnBp(s, it.bp!); if (it.kind === 'part') (op ? op.loot : s.inv).push(it.part!); if (it.kind === 'mat') { if (op) op.cargo = addCost(op.cargo, { [it.mat!]: it.n }); else s.mats[it.mat!] += it.n!; }
  return true;
}
export const sellPrice = (i: PartInst) => i.junk ? 1 : Math.max(2, Math.round(partValue(i) * 0.22));
export function sellPart(s: Save, id: string) { const k = s.inv.findIndex((p) => p.uid === id); if (k < 0) return; s.scrip += sellPrice(s.inv[k]); s.inv.splice(k, 1); count(s, 'sold'); }

/** Brack swaps any surplus for common stock at half its value. Rare materials still have to be found. */
export const TRADE_FOR = MAT_IDS.filter((m) => MATS[m].tier <= 2);
export const tradeQuote = (give: Mat, get: Mat, lots = 1) => { const v = 60 * lots; return { give: Math.ceil(v / MATS[give].value), get: Math.max(1, Math.floor((v * 0.5) / MATS[get].value)) }; };
export function trade(s: Save, give: Mat, get: Mat, lots = 1): boolean {
  const q = tradeQuote(give, get, lots); if (give === get || !TRADE_FOR.includes(get) || s.mats[give] < q.give) return false;
  s.mats[give] -= q.give; s.mats[get] += q.get; return true;
}

/* ───────── missions and operations ───────── */
export interface MissionReport {
  type: MissionType; won: boolean; elite: boolean; time: number; kills: Record<string, number>; elites: number; mats: Cost; loot: PartInst[]; bps: string[]; scrip: number; xp: number;
  hull: number; parts: Record<string, number>; partsBroken: number; downed: boolean; wave: number; boss: boolean; raised: number;
}
export function applyMission(s: Save, op: Operation, rep: MissionReport) {
  const mech = s.mechs.find((m) => m.uid === op.mech)!; const b = computeBuild(mech, s, op.boons); const meta = skillMeta(s);
  op.cargo = addCost(op.cargo, rep.mats); op.loot.push(...rep.loot); op.scrip += rep.scrip; op.kills += Object.values(rep.kills).reduce((a, c) => a + c, 0); op.time += rep.time; op.resolved = true; op.partsLost += rep.partsBroken;
  for (const id of rep.bps) learnBp(s, id);
  let total = 0; for (const k in rep.kills) { s.codex[k] = (s.codex[k] ?? 0) + rep.kills[k]; total += rep.kills[k]; progress(s, 'kill', k, rep.kills[k]); const e = ENEMY_LIST.find((x) => x.id === k); if (e) progress(s, 'faction', e.faction, rep.kills[k]); }
  count(s, 'kills', total); count(s, 'elites', rep.elites); count(s, 'nodes'); count(s, 'raised', rep.raised); mech.kills += total; progress(s, 'elite', '', rep.elites); if (rep.raised) comm(s, 'thrall');
  for (const m in rep.mats) { count(s, 'mats', rep.mats[m as Mat]); progress(s, 'harvest', m, rep.mats[m as Mat]); }
  addXp(s, rep.xp);
  mech.hull = clamp(rep.hull); for (const k in rep.parts) if (mech.parts[k]) mech.parts[k]!.dura = clamp(rep.parts[k]);
  if (rep.won) {
    count(s, 'won'); count(s, 'won:' + rep.type); progress(s, 'mission', rep.type); if (!rep.partsBroken) { progress(s, 'clean', ''); count(s, 'clean'); }
    for (const d of b.doctrines) if (d.tier > 0) progress(s, 'doctrine', d.id);
    addDoctrine(s, b.doctrines, (18 + total * 0.12) * (rep.boss ? 3 : 1) * (1 + op.threat * 0.1));
    const heal = 0.08 + meta.opHeal; if (mech.hull > 0) mech.hull = Math.min(1, mech.hull + heal);
    for (const k in mech.parts) { const p = mech.parts[k]; if (p && p.dura > 0) p.dura = Math.min(1, p.dura + heal); }
    if (rep.boss) bossWin(s, op);
  }
  runRigs(s); if (((s.count.nodes ?? 0) - s.shop.key) >= 5) restock(s);
  if (rep.type === 'gauntlet') { op.bestWave = rep.wave; s.gauntlet = Math.max(s.gauntlet, rep.wave); }
  checkAchievements(s);
}
function bossWin(s: Save, op: Operation) {
  op.bossDown = true; const reg = s.regions[op.region]; const id = REGION[op.region].boss; const patrol = op.threat === PATROL; const first = reg.clears === 0 && !patrol; if (!patrol) reg.clears++; count(s, 'bosses'); count(s, 'boss:' + id);
  const r = new RNG(Math.random() * 2 ** 31);
  if (op.threat >= reg.threat) { reg.threat = op.threat + 1; reg.best = op.threat; s.sp += 1; say({ kind: 'info', title: `Threat ${reg.threat} unlocked`, text: `${REGION[op.region].name} · +1 skill point` }); }
  if (first) { s.sp += 2; const i = REGIONS.findIndex((x) => x.id === op.region); const nx = REGIONS[i + 1]; if (nx && !s.regions[nx.id].open) { s.regions[nx.id].open = true; say({ kind: 'info', title: `${nx.name} is open`, text: 'New region on the war table' }); } comm(s, 'boss:' + id); }
  if (op.threat >= 5) comm(s, 'threat5'); if (op.threat >= 10) comm(s, 'threat10');
  const bossBps = [...PART_LIST.filter((p) => p.bp === 'boss').map((p) => p.id), ...CHASSIS_LIST.filter((c) => c.bp === 'boss').map((c) => 'c:' + c.id)].filter((x) => !s.blueprints.includes(x));
  const rich = REGION[op.region].level + op.threat * 2;
  if (!patrol && bossBps.length && r.chance(rich >= 14 ? 0.55 : rich >= 9 ? 0.28 : 0.06)) learnBp(s, r.pick(bossBps));
  const pool = blueprintPool(s, Math.max(2, topTier(s))); if (pool.length && (!patrol || r.chance(0.3))) learnBp(s, r.pick(pool));
  if (first && pool.length > 1) learnBp(s, r.pick(blueprintPool(s, Math.max(2, topTier(s)))) ?? pool[0]);
}
/** New builders get their wreck towed home: nothing is lost for good before this level. */
export const TOW_LEVEL = 6;
export interface OpResult { success: boolean; downed: boolean; cargo: Cost; lostCargo: Cost; scrip: number; loot: PartInst[]; lost: PartInst[]; wrecked: PartInst[]; chassisWrecked: boolean; towed: boolean; bossDown: boolean; time: number; kills: number; mech: string; wave: number }
export function finishOperation(s: Save, downed: boolean): OpResult {
  const op = s.op!; const mech = s.mechs.find((m) => m.uid === op.mech)!; const meta = skillMeta(s); const r = new RNG(Math.random() * 2 ** 31);
  const res: OpResult = { success: op.bossDown, downed, cargo: op.cargo, lostCargo: {}, scrip: op.scrip, loot: op.loot, lost: [], wrecked: [], chassisWrecked: false, towed: false, bossDown: op.bossDown, time: op.time, kills: op.kills, mech: mech.name, wave: op.bestWave };
  mech.ops++; count(s, 'ops'); s.op = null;
  if (downed) {
    const keep = Math.min(1, 0.4 + meta.cargoSafe); res.cargo = scaleCost(op.cargo, keep); res.lostCargo = scaleCost(op.cargo, 1 - keep); res.scrip = Math.round(op.scrip * keep); res.loot = op.loot.filter(() => r.chance(keep));
    count(s, 'losses'); res.towed = s.level < TOW_LEVEL && mech.chassis !== 'junker'; const pLost = res.towed ? 0 : Math.max(0.03, 0.4 - meta.recover);
    for (const k in mech.parts) { const p = mech.parts[k]; if (!p) continue;
      if (r.chance(p.dura <= 0 ? pLost : pLost * 0.35)) { res.lost.push(p); mech.parts[k] = null; }
      else { const d = p.dura <= 0 || r.chance(0.4) ? 0 : p.dura * r.range(0.15, 0.6); if (d <= 0) res.wrecked.push(p); p.dura = d; } }
    if (mech.chassis === 'junker' || res.towed || r.chance(meta.chassisSave)) mech.hull = 0.12; else { mech.hull = 0; res.chassisWrecked = true; }
    comm(s, 'firstloss');
  } else for (const k in mech.parts) { const p = mech.parts[k]; if (p && p.dura <= 0) res.wrecked.push(p); }
  gain(s, res.cargo); s.scrip += res.scrip; s.inv.push(...res.loot);
  if (op.kind === 'daily' && op.bossDown) { s.daily.done = true; s.sp += 1; count(s, 'dailies'); say({ kind: 'info', title: 'Daily anomaly closed', text: '+1 skill point' }); }
  comm(s, 'firstop'); rollSurge(s); checkAchievements(s);
  // A builder is never without something that walks.
  if (!s.mechs.length) grantJunker(s);
  return res;
}
const JUNK = { head: 'optic', armL: 'rivetgun', armR: 'drill', shoL: 'missilepod', legs: 'strider' };
const junkMark = (s: Save) => Math.min(8, 1 + Math.floor(s.level / 5));
const junkPart = (s: Save, id: string): PartInst => ({ ...makePart(id, 0, junkMark(s)), affixes: [], junk: true });
export function grantJunker(s: Save) {
  if (s.mechs.some((m) => m.chassis === 'junker')) return false;
  const m = newMech('junker', randomJunk(), 0, PAINTS[7]); s.mechs.push(m); patchJunker(s, m); if (!s.active) s.active = m.uid; return true;
}
const randomJunk = () => ['Heap', 'Oops', 'Rustbucket', 'Leftovers', 'Better Than Walking'][Math.floor(Math.random() * 5)];
/** Free patch for the junker, so a broke builder can always sortie. It keeps pace with the builder's level, and its loose parts are worth nothing. */
export function patchJunker(s: Save, m: Mech) { m.hull = 1; m.scar = 0; m.mark = junkMark(s); for (const [k, d] of Object.entries(JUNK)) { const p = m.parts[k]; if (!p || p.dura <= 0) m.parts[k] = junkPart(s, d); else if (p.junk) { p.dura = 1; p.mark = m.mark; } } }

function rollSurge(s: Save) { const r = new RNG(Math.random() * 2 ** 31); const open = REGIONS.filter((x) => s.regions[x.id].open); const reg = r.pick(open); s.surge = { region: reg.id, mat: r.pick(Object.keys(reg.ores) as Mat[]) }; }
export const rigOutput = (s: Save, region: string, mat: Mat) => { const reg = REGION[region]; return Math.max(1, Math.round((reg.ores[mat]! * 2.1 * (1 + 0.06 * s.regions[region].best) * (1 + skillMeta(s).rigYield)) / Math.sqrt(MATS[mat].value))); };
export function runRigs(s: Save) { for (const r of s.rigs) if (r) s.mats[r.mat] += rigOutput(s, r.region, r.mat); }

export const todayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function dailySpec(s: Save) {
  const day = todayKey(); if (s.daily.day !== day) s.daily = { day, done: false };
  const seed = hash('rift' + day); const r = new RNG(seed); const open = REGIONS.filter((x) => s.regions[x.id].open); const reg = r.pick(open);
  return { day, seed, region: reg.id, threat: Math.max(2, s.regions[reg.id].threat) };
}

export function checkAchievements(s: Save) {
  for (const a of ACHIEVEMENTS) if (!s.achievements.includes(a.id) && a.have(s) >= a.goal) {
    s.achievements.push(a.id); s.scrip += a.scrip; if (a.sp) s.sp += a.sp; if (a.paint && !s.paints.includes(a.paint)) s.paints.push(a.paint);
    say({ kind: 'ach', title: a.name, text: [a.scrip ? `+${a.scrip} Scrip` : '', a.sp ? `+${a.sp} skill point${a.sp > 1 ? 's' : ''}` : '', a.paint ? 'New paint' : ''].filter(Boolean).join(' · ') });
  }
}
export { rewardMult };
