/** Plays a whole campaign with simple choices, to check progression: tsx scripts/campaign.ts <starter> <seconds> */
import { CHASSIS, CHASSIS_LIST, PARTS, PART_LIST } from '../src/data/parts';
import { MASTERIES, SKILLS } from '../src/data/skills';
import { EVENTS } from '../src/data/events';
import { MATS, MAT_IDS, canPay } from '../src/data/materials';
import { REGIONS, type MissionType } from '../src/data/world';
import { computeBuild } from '../src/game/build';
import { buildCost, markCap, maxTier, repairCost, upgradeCost } from '../src/game/economy';
import type { Mech, Save } from '../src/game/model';
import { applyEffects, canAfford, draft, fieldFunds, fieldPatch, fieldPay, openCache, takeBoon } from '../src/game/nodes';
import { danger, enemyLevel, makeOperation, reachable } from '../src/game/operation';
import { STARTERS, activeMech, applyMission, bayCount, buy, claimContract, fabricate, finishOperation, grantJunker, learnSkill, newSave, patchJunker, refillContracts, repairItem, restock, scrapMech, scrapPart, skillReady, upgradeChassis, upgradePart, sellPart, trade } from '../src/game/progress';
import { World } from '../src/sim/world';
import { botStep } from '../src/sim/bot';

const kit = STARTERS[+(process.argv[2] ?? 0)]; const budget = +(process.argv[3] ?? 50) * 1000; const s: Save = newSave(1, kit, 'bot'); refillContracts(s); restock(s); const T0 = Date.now();
const rate = (m: Mech) => { const b = computeBuild(m, s); return b.draw > b.powerCap || !b.weapons.length ? 0 : b.rating * (1 - b.overload * 0.5) * Math.min(1, b.speed / 4.5); };
const want = ['thrift', 'tier2', 'hull', 'dmg', 'armor', 'marks', 'quality', 'integ', 'rate', 'tier3', 'upcost', 'marks2', 'tier4', 'power', 'load'];
function workshop() {
  for (const c of [...s.contracts]) if (c.have >= c.goal) claimContract(s, c.id);
  for (let g = 0; s.sp > 0 && g < 60; g++) { const n = SKILLS.filter((k) => skillReady(s, k.id) && (s.skills[k.id] ?? 0) < k.max && (k.cost ?? 1) <= s.sp).sort((a, b) => (want.includes(a.id) ? want.indexOf(a.id) : 99) - (want.includes(b.id) ? want.indexOf(b.id) : 99))[0]; if (!n) { const m = MASTERIES[g % MASTERIES.length]; if (!learnSkill(s, m.id)) { if (s.sp < 3 || g > 40) break; } continue; } learnSkill(s, n.id); }
  for (const it of s.shop.stock) if (it.kind === 'bp' ? s.scrip >= it.price : it.kind === 'mat' && s.scrip > 250 + it.price) buy(s, it, null);
  for (const m of s.mechs) { if (m.chassis === 'junker') patchJunker(s, m); else if (m.hull < 1 && canPay(s.mats, repairCost(s, CHASSIS[m.chassis], m.mark, m.hull))) repairItem(s, { mech: m }); for (const p of Object.values(m.parts)) if (p && p.dura < 1 && canPay(s.mats, repairCost(s, PARTS[p.def], p.mark, p.dura))) repairItem(s, { part: p }); }
  if (s.mechs.length >= bayCount(s)) { const w = s.mechs.filter((x) => x.chassis !== 'junker' && (x.hull <= 0 || CHASSIS[x.chassis].tier < maxTier(s))).sort((a, b) => CHASSIS[a.chassis].tier - CHASSIS[b.chassis].tier || a.hull - b.hull)[0]; if (w) scrapMech(s, w); }
  if (s.mechs.length < bayCount(s)) for (const c of [...CHASSIS_LIST].reverse()) { const id = 'c:' + c.id; const top = Math.max(...s.mechs.filter((m) => m.hull > 0 && m.chassis !== 'junker').map((m) => CHASSIS[m.chassis].tier), 0); if (c.id !== 'junker' && s.blueprints.includes(id) && c.tier <= maxTier(s) && c.tier > top && canPay(s.mats, buildCost(s, c))) { fabricate(s, id); break; } }
  for (const need of ['fer', 'cop'] as const) for (const g of MAT_IDS) for (let i = 0; i < 40 && s.mats[need] < 260 && s.mats[g] > (MATS[g].tier > 2 ? 60 : 300); i++) if (!trade(s, g, need)) break;
  const live = s.mechs.filter((m) => m.hull > 0); if (!live.some((x) => x.hull > 0.4 && computeBuild(x, s).weapons.length)) { const j = s.mechs.find((x) => x.chassis === 'junker'); if (j) patchJunker(s, j); else grantJunker(s); } const rich = s.mats.fer > 160 && s.mats.cop > 80; const fit = s.mechs.filter((x) => x.chassis !== 'junker' && x.hull > 0.4 && (rich || computeBuild(x, s).weapons.length)).sort((a, b) => CHASSIS[b.chassis].tier - CHASSIS[a.chassis].tier || b.mark - a.mark); const best = fit[0] ?? s.mechs.find((x) => x.chassis === 'junker') ?? s.mechs.filter((x) => x.hull > 0)[0]; s.active = best.uid; const m = best;
  for (const o of s.mechs) if (o !== m) for (const k in o.parts) if (o.parts[k]) { s.inv.push(o.parts[k]!); o.parts[k] = null; }
  const saving = m.chassis === 'junker'; for (let pass = 0; pass < (saving ? 1 : 3); pass++) for (const sl of CHASSIS[m.chassis].slots) { let r = rate(m); for (const p of s.inv.filter((x) => PARTS[x.def].slot === sl.type && x.dura > 0)) { const old = m.parts[sl.key]; m.parts[sl.key] = p; const n = rate(m); if (n > r * 1.01 || (!old && n >= r)) { r = n; s.inv = s.inv.filter((x) => x !== p); if (old) s.inv.push(old); } else m.parts[sl.key] = old; } const old = m.parts[sl.key]; let pick: string | null = null; if (!saving) for (const d of PART_LIST) if (d.slot === sl.type && s.blueprints.includes(d.id) && d.tier <= maxTier(s) && canPay(s.mats, buildCost(s, d))) { m.parts[sl.key] = { uid: 'x', def: d.id, mark: 1, q: 1, affixes: [], dura: 1, scar: 0 }; const n = rate(m); if (n > r * 1.06 || (!old && n >= r)) { r = n; pick = d.id; } } m.parts[sl.key] = old; if (pick) { const p = fabricate(s, pick) as NonNullable<typeof old>; s.inv = s.inv.filter((x) => x !== p); m.parts[sl.key] = p; if (old) s.inv.push(old); } }
  for (let i = 0; i < 6 && !saving; i++) { for (const p of Object.values(m.parts)) if (p && p.mark < markCap(s) && canPay(s.mats, upgradeCost(s, PARTS[p.def], p.mark))) upgradePart(s, p); if (m.chassis !== 'junker' && m.mark < markCap(s) && canPay(s.mats, upgradeCost(s, CHASSIS[m.chassis], m.mark))) upgradeChassis(s, m); }
  for (const p of [...s.inv]) if (s.inv.length > 14) (PARTS[p.def].tier > 1 ? scrapPart : sellPart)(s, p.uid); return m;
}
let ops = 0, dead = 0; const log: string[] = [];
while (Date.now() - T0 < budget) {
  const m = workshop(); const r = rate(m); let pick = { region: 'rust', threat: 0 }, bestL = -9; for (const reg of REGIONS) { const q = s.regions[reg.id]; if (!q.open) continue; for (let t = 0; t <= q.threat; t++) { const l = enemyLevel({ region: reg.id, threat: t }, 0); if (r > danger(l) * 1.1 && l > bestL) { bestL = l; pick = { region: reg.id, threat: t }; } } }
  const op = (s.op = makeOperation(s, pick.region, pick.threat, 'normal', Math.floor(Math.random() * 1e9))); let down = false; const fights: string[] = [];
  while (!op.bossDown && !down) {
    const o = reachable(op); if (!o.length) break; const n = o.sort((a, b) => (a.type === 'workshop' ? -1 : 0) - (b.type === 'workshop' ? -1 : 0) || Number(a.elite) - Number(b.elite))[0]; op.at = n.id; op.visited.push(n.id); if (m.hull < 0.3 && !op.resolved) break;
    if (n.type === 'workshop') { fieldPatch(s); const c = repairCost(s, CHASSIS[m.chassis], m.mark, m.hull); if (m.chassis !== 'junker' && canPay(fieldFunds(s, op), c)) { fieldPay(s, op, c); m.hull = 1; } for (const p of Object.values(m.parts)) if (p && p.dura < 1) { const k = repairCost(s, PARTS[p.def], p.mark, p.dura); if (canPay(fieldFunds(s, op), k)) { fieldPay(s, op, k); p.dura = 1; } } } else if (n.type === 'event') { const e = EVENTS.find((x) => x.id === n.event) ?? EVENTS[0]; const c = e.choices.find((x) => canAfford(s, op, x.need))!; applyEffects(s, op, c.results[0].fx); } else if (n.type === 'cache') openCache(s, op, n.seed); else if (n.type !== 'trader') {
      const w = new World(s, op, n); const st = { t: 0, mineAfter: true }; while (!w.over && w.t < 300) { botStep(w, st); w.step(); w.fx.length = 0; while (op.pending > 0) { const d = draft(s, op); if (!d.length) { op.pending = 0; break; } takeBoon(s, op, d[0]); w.rebuild(); } } if (!w.over) w.finish('left'); const rep = w.report(); applyMission(s, op, rep); fights.push((n.type as MissionType).slice(0, 4) + (rep.downed ? 'X' : rep.won ? '+' : '-')); down = rep.downed; }
    if (!down && m.hull < 0.35 && !op.bossDown) { fights.push('home'); break; }
  }
  const res = finishOperation(s, down); ops++; if (down) dead++; log.push(`${String(ops).padStart(3)} ${pick.region}${pick.threat} L${bestL.toFixed(0)} ${CHASSIS[m.chassis].name} mk${m.mark} r${r | 0} lvl${s.level} ${fights.join(' ')} ${res.bossDown ? 'BOSS' : ''} bps ${s.blueprints.length} mats ${Object.entries(s.mats).filter(([, v]) => v).map(([k, v]) => k + Math.round(v)).join(' ')} scrip ${s.scrip | 0}`);
}
console.log(kit.id, 'ops', ops, 'downed', dead, 'regions', REGIONS.filter((r) => s.regions[r.id].clears).map((r) => `${r.id}:${s.regions[r.id].best}`).join(' '), 'level', s.level, 'time in battle', Math.round((s.count.kills ?? 0)), 'kills'); console.log(log.join('\n'));
void activeMech;
