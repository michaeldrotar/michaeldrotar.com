import { describe, expect, it } from 'vitest';
import { decode, encode, exportCode, importCode } from '../src/core/save';
import { costValue } from '../src/data/materials';
import { CHASSIS, CHASSIS_LIST, PART_LIST, PARTS } from '../src/data/parts';
import { SKILLS } from '../src/data/skills';
import { computeBuild } from '../src/game/build';
import { buildCost, makePart, newMech, repairCost, scrapYield } from '../src/game/economy';
import { STARTERS, TOW_LEVEL, activeMech, fabricate, finishOperation, grantJunker, learnSkill, newSave, patchJunker, partScrap, repairItem, trade, tradeQuote, upgradePart } from '../src/game/progress';
import { makeOperation } from '../src/game/operation';

const fresh = (kit = 0) => newSave(1, STARTERS[kit], 'Tester');
const rich = () => { const s = fresh(); for (const k in s.mats) s.mats[k as 'fer'] = 9999; return s; };

describe('starting out', () => {
  it.each(STARTERS.map((k, i) => [k.name, i] as const))('%s is ready to deploy', (_, i) => {
    const s = fresh(i); const b = computeBuild(activeMech(s)!, s);
    expect(b.issues).toEqual([]); expect(b.weapons.length).toBeGreaterThan(0); expect(b.abilities.length).toBeGreaterThan(0);
  });
});

describe('building', () => {
  it('spends the listed cost and stores the part', () => {
    const s = rich(); const c = buildCost(s, PARTS.rivetgun); const p = fabricate(s, 'rivetgun')!;
    expect(s.mats.fer).toBe(9999 - c.fer!); expect(s.inv).toContain(p);
  });
  it('refuses when material is short', () => { const s = fresh(); s.mats.fer = 0; expect(fabricate(s, 'rivetgun')).toBeNull(); expect(s.inv).toHaveLength(0); });
  it('makes a part stronger when its mark goes up', () => {
    const s = rich(); const m = activeMech(s)!; const before = computeBuild(m, s).dps; expect(upgradePart(s, m.parts.armL!)).toBe(true); expect(computeBuild(m, s).dps).toBeGreaterThan(before);
  });
  it('gives different chassis different slots and prices', () => {
    expect(new Set(CHASSIS_LIST.map((c) => c.slots.map((x) => x.key).join())).size).toBeGreaterThan(8);
    expect(new Set(CHASSIS_LIST.map((c) => costValue(c.cost))).size).toBeGreaterThan(8);
  });
});

describe('repair and scrap', () => {
  it('never returns more than was spent, on any item', () => {
    const s = fresh(); for (const d of [...PART_LIST, ...CHASSIS_LIST]) if (costValue(d.cost)) expect(costValue(scrapYield(s, d, 1, 1))).toBeLessThan(costValue(buildCost(s, d)));
  });
  it('costs more the worse the damage, and a wreck most of all', () => {
    const s = fresh(); const at = (d: number) => costValue(repairCost(s, CHASSIS.colossus, 1, d)); expect(at(0.8)).toBeLessThan(at(0.3)); expect(at(0.3)).toBeLessThan(at(0));
  });
  it('leaves less scarring after a good weld', () => {
    const scar = (w: number) => { const s = rich(); const p = makePart('rivetgun', 1); p.dura = 0; repairItem(s, { part: p }, w); expect(p.dura).toBe(1); return p.scar; };
    expect(scar(1)).toBeLessThan(scar(0));
  });
  it('gives nothing for Junker parts, which are free', () => { const s = fresh(); grantJunker(s); const j = s.mechs.find((m) => m.chassis === 'junker')!; expect(partScrap(s, j.parts.armL!)).toEqual({}); });
  it('restores a beaten Junker for free', () => {
    const s = fresh(); grantJunker(s); const j = s.mechs.find((m) => m.chassis === 'junker')!; j.hull = 0; for (const k in j.parts) if (j.parts[k]) j.parts[k]!.dura = 0; const mats = { ...s.mats }; patchJunker(s, j);
    expect(j.hull).toBe(1); expect(computeBuild(j, s).issues).toEqual([]); expect(s.mats).toEqual(mats);
  });
  it('swaps surplus at a loss and never into rare material', () => {
    const s = rich(); const q = tradeQuote('chi', 'fer'); expect(trade(s, 'chi', 'fer')).toBe(true); expect(s.mats.fer).toBe(9999 + q.get); expect(q.get).toBeLessThan(q.give); expect(trade(s, 'chi', 'vgl')).toBe(false);
  });
});

describe('losing a mech', () => {
  const lose = (level: number) => { const s = fresh(1); s.level = level; s.op = makeOperation(s, 'rust', 1, 'normal', 5); s.op.cargo = { fer: 100 }; const n = Object.values(activeMech(s)!.parts).filter(Boolean).length; const before = s.mats.fer; const r = finishOperation(s, true); return { s, r, n, got: s.mats.fer - before }; };
  it('is softened for new builders', () => { const { s, r } = lose(1); expect(r.towed).toBe(true); expect(r.lost).toEqual([]); expect(s.mechs[0].hull).toBeGreaterThan(0); });
  it('wrecks the frame and costs cargo for everyone else, but never skills or blueprints', () => {
    const { s, r, got } = lose(TOW_LEVEL); expect(r.chassisWrecked).toBe(true); expect(s.mechs[0].hull).toBe(0); expect(got).toBeLessThan(100); expect(got).toBeGreaterThan(0); expect(s.level).toBe(TOW_LEVEL); expect(s.blueprints.length).toBeGreaterThan(10);
  });
});

describe('builder skills', () => {
  it('can all be learned in some order', () => {
    const s = fresh(); s.sp = 1e6; for (let i = 0; i < 40; i++) for (const k of SKILLS) while (learnSkill(s, k.id)); expect(SKILLS.filter((k) => (s.skills[k.id] ?? 0) < k.max).map((k) => k.id)).toEqual([]);
  });
  it('make building cheaper and scrap worth more', () => {
    const a = fresh(), b = fresh(); b.sp = 1e6; for (let i = 0; i < 40; i++) for (const k of SKILLS) learnSkill(b, k.id);
    expect(costValue(buildCost(b, PARTS.railspike))).toBeLessThan(costValue(buildCost(a, PARTS.railspike))); expect(costValue(scrapYield(b, PARTS.railspike, 1, 1))).toBeGreaterThan(costValue(scrapYield(a, PARTS.railspike, 1, 1)));
  });
});

describe('saves', () => {
  it('survive storage and export unchanged', () => { const s = fresh(); s.callsign = 'Zoë ⚙'; s.mechs.push(newMech('bulwark', 'Two')); expect(decode(encode(s))).toEqual(s); expect(importCode(exportCode(s))).toEqual(s); });
  it('reject damaged codes', () => { expect(importCode(exportCode(fresh()).slice(0, -9))).toBeNull(); expect(importCode('hello')).toBeNull(); });
});
