import { RNG, clamp } from '../core/util';
import { BOON } from '../data/boons';
import type { Effect } from '../data/events';
import { MATS, addCost } from '../data/materials';
import { PARTS, PART_LIST } from '../data/parts';
import type { Cost, Mat } from '../data/types';
import { computeBuild, skillMeta } from './build';
import { blueprintPool, bpName, makePart, repairCost, rollLootQuality } from './economy';
import { QUALITY, type Operation, type PartInst, type Save } from './model';
import { enemyLevel, rewardMult, rollBoons } from './operation';
import { addXp, learnBp, topTier } from './progress';

/** Materials usable in the field: what is in the hold, then what is in stores. */
export const fieldFunds = (s: Save, op: Operation): Cost => { const o: Cost = { ...s.mats }; for (const k in op.cargo) o[k as Mat] = (o[k as Mat] ?? 0) + op.cargo[k as Mat]!; return o; };
export const fieldPay = (s: Save, op: Operation, c: Cost) => { for (const k in c) { const m = k as Mat; let n = c[m]!; const u = Math.min(op.cargo[m] ?? 0, n); if (u) op.cargo[m] = op.cargo[m]! - u; n -= u; s.mats[m] = Math.max(0, s.mats[m] - n); } };
export const opMech = (s: Save) => s.mechs.find((m) => m.uid === s.op!.mech)!;
export const canAfford = (s: Save, op: Operation, need?: { m?: Mat; n?: number; scrip?: number; tag?: string }) => {
  if (!need) return true; if (need.m && (fieldFunds(s, op)[need.m] ?? 0) < need.n!) return false; if (need.scrip && s.scrip + op.scrip < need.scrip) return false;
  if (need.tag && !computeBuild(opMech(s), s, op.boons).tags[need.tag as 'grave']) return false; return true;
};
const gear = (s: Save, op: Operation, bonus: number, r: RNG): PartInst => { const pool = PART_LIST.filter((p) => p.tier <= Math.min(4, topTier(s) + (r.chance(0.2 + bonus * 0.3) ? 1 : 0)) && p.bp !== 'boss' && p.bp !== 'mastery'); return makePart(r.weighted(pool, (p) => p.tier * p.tier).id, rollLootQuality(r, 0.5 + bonus), 1 + r.int(0, Math.min(3, Math.floor(op.threat / 2))), r, r.range(0.55, 1)); };
export interface Line { text: string; good: boolean; icon: string; color?: string }
/** Applies an event outcome and reports what changed. */
export function applyEffects(s: Save, op: Operation, fx: Effect[], r = new RNG(Math.random() * 2 ** 31)): Line[] {
  const out: Line[] = []; const mech = opMech(s); const layer = op.at >= 0 ? op.nodes[op.at].layer : 0; const k = (1 + enemyLevel(op, layer) * 0.05) * rewardMult(op);
  for (const e of fx) switch (e.t) {
    case 'mat': { const n = e.n > 0 ? Math.max(1, Math.round(e.n * k)) : e.n; if (n > 0) op.cargo = addCost(op.cargo, { [e.m]: n }); else fieldPay(s, op, { [e.m]: -n }); out.push({ text: `${n > 0 ? '+' : ''}${n} ${MATS[e.m].name}`, good: n > 0, icon: MATS[e.m].icon, color: MATS[e.m].color }); break; }
    case 'scrip': { const n = e.n > 0 ? Math.round(e.n * k) : e.n; if (n > 0) op.scrip += n; else { const u = Math.min(op.scrip, -n); op.scrip -= u; s.scrip = Math.max(0, s.scrip + n + u); } out.push({ text: `${n > 0 ? '+' : ''}${n} Scrip`, good: n > 0, icon: 'cog' }); break; }
    case 'hull': mech.hull = clamp(mech.hull + e.n, 0.08, 1); out.push({ text: `Hull ${e.n > 0 ? '+' : ''}${Math.round(e.n * 100)}%`, good: e.n > 0, icon: 'metal-plate' }); break;
    case 'part': for (const p of Object.values(mech.parts)) if (p && p.dura > 0) p.dura = clamp(p.dura + e.n, 0.05, 1); out.push({ text: `All parts ${e.n > 0 ? '+' : ''}${Math.round(e.n * 100)}% integrity`, good: e.n > 0, icon: 'gears' }); break;
    case 'boon': op.pending += e.n; out.push({ text: 'Upgrade pick', good: true, icon: 'upgrade' }); break;
    case 'xp': { const n = Math.round(e.n * k); addXp(s, n); out.push({ text: `+${n} builder XP`, good: true, icon: 'open-book' }); break; }
    case 'gear': { const p = gear(s, op, e.tier, r); op.loot.push(p); out.push({ text: `${QUALITY[p.q]} ${PARTS[p.def].name}`, good: true, icon: 'open-treasure-chest' }); break; }
    case 'bp': { const pool = blueprintPool(s, topTier(s)); if (pool.length) { const id = r.pick(pool); learnBp(s, id); out.push({ text: `Blueprint: ${bpName(id)}`, good: true, icon: 'armor-blueprint' }); } else { op.scrip += 80; out.push({ text: '+80 Scrip', good: true, icon: 'cog' }); } break; }
    case 'reroll': op.rerolls += e.n; out.push({ text: `+${e.n} reroll`, good: true, icon: 'dice-six-faces-five' }); break;
    case 'fight': break;
  }
  return out;
}
/** A supply cache: ore, tech and one part. */
export function openCache(s: Save, op: Operation, seed: number): Line[] { const r = new RNG(seed); const m = op.nodes[op.at].mat; return applyEffects(s, op, [{ t: 'mat', m, n: Math.round(46 / MATS[m].value) }, { t: 'mat', m: r.pick(['xen', 'rif', 'psi', 'tit'] as Mat[]), n: 4 }, { t: 'gear', tier: 1 }, { t: 'scrip', n: 40 }], r); }
/** Free field patch when a workshop is first entered. */
export const FIELD_PATCH = 0.2;
export function fieldPatch(s: Save) { const m = opMech(s); if (m.hull > 0) m.hull = Math.min(1, m.hull + FIELD_PATCH); for (const p of Object.values(m.parts)) if (p && p.dura > 0) p.dura = Math.min(1, p.dura + FIELD_PATCH); }
export const fieldRepairCost = (s: Save, def: Parameters<typeof repairCost>[1], mark: number, dura: number) => repairCost(s, def, mark, dura);
/** Current draft; rolled once so closing the game never rerolls it. */
export function draft(s: Save, op: Operation): string[] { if (!op.offer.length) op.offer = rollBoons(s, op); return op.offer; }
export function reroll(s: Save, op: Operation) { if (op.rerolls <= 0) return false; op.rerolls--; op.offer = rollBoons(s, op); return true; }
export function takeBoon(s: Save, op: Operation, id: string) { if (op.pending <= 0 || !op.offer.includes(id)) return false; op.pending--; op.offer = []; op.boons[id] = (op.boons[id] ?? 0) + 1; if (id === 'b_hull') { const m = opMech(s); if (m.hull > 0) m.hull = Math.min(1, m.hull + 0.1); } return true; }
export const boonName = (id: string) => BOON[id]?.name ?? id;
export const weldHelp = (s: Save) => skillMeta(s).weld;
