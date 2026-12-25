import { describe, expect, it } from 'vitest';
import { ABILITIES } from '../src/data/abilities';
import { EVENTS } from '../src/data/events';
import { PART_LIST } from '../src/data/parts';
import { REGIONS, type MissionType } from '../src/data/world';
import { makePart } from '../src/game/economy';
import { applyEffects } from '../src/game/nodes';
import { danger, enemyLevel, makeOperation, reachable } from '../src/game/operation';
import { STARTERS, activeMech, applyMission, newSave } from '../src/game/progress';
import { CAST_IDS } from '../src/sim/abilities';
import { botStep } from '../src/sim/bot';
import { World } from '../src/sim/world';

const setup = (region = 'rust', threat = 1, kit = 1, seed = 7) => { const s = newSave(1, STARTERS[kit], 'Tester'); s.count.ops = 1; const op = (s.op = makeOperation(s, region, threat, 'normal', seed)); return { s, op }; };
const strong = (s: ReturnType<typeof setup>['s'], mark: number) => { const m = activeMech(s)!; m.mark = mark; for (const p of Object.values(m.parts)) if (p) p.mark = mark; };
const play = (w: World, secs: number) => { const st = { t: 0, mineAfter: false }; while (!w.over && w.t < secs) { botStep(w, st); w.step(); w.fx.length = 0; w.op.pending = 0; } };

describe('operations', () => {
  it('always offer a route from the first stop to the boss', () => {
    for (let seed = 1; seed < 150; seed++) { const { op } = setup('mire', 3, 1, seed); let guard = 0; while (guard++ < 20) { const o = reachable(op); if (!o.length) break; op.at = o[seed % o.length].id; } expect(op.nodes[op.at].type).toBe('boss'); }
  });
  it('rise in danger with threat and with region', () => {
    const d = (region: string, threat: number) => danger(enemyLevel({ region, threat }, 0)); expect(d('rust', 0)).toBeLessThan(d('rust', 1)); expect(d('rust', 1)).toBeLessThan(d('rust', 2)); expect(REGIONS.map((r) => d(r.id, 1))).toEqual(REGIONS.map((r) => d(r.id, 1)).sort((a, b) => a - b));
  });
});

describe('missions', () => {
  it.each<MissionType>(['holdout', 'rupture', 'harvest', 'frontline', 'escort', 'hunt', 'boss'])('%s can be won and pays out', (type) => {
    const { s, op } = setup(); strong(s, 14); const w = new World(s, op, { ...op.nodes[0], type, elite: false }); play(w, 600); const r = w.report();
    expect(r.won).toBe(true); expect(Object.keys(r.mats).length).toBeGreaterThan(0); expect(r.scrip).toBeGreaterThan(0); expect(r.xp).toBeGreaterThan(0);
  });
  it('destroys a mech that is badly outmatched', () => { const { s, op } = setup('hollow'); const w = new World(s, op, { ...op.nodes[0], type: 'gauntlet' }); play(w, 300); expect(w.over).toBe('dead'); });
  it('carries battle damage back to the workshop', () => {
    const { s, op } = setup(); const w = new World(s, op, { ...op.nodes[0], type: 'harvest' }); w.step(); w.me.hp = w.me.maxHp * 0.4; w.parts.armL.hp = 0; w.parts.armL.broken = true; w.finish('left'); applyMission(s, op, w.report()); const m = activeMech(s)!; expect(m.hull).toBeCloseTo(0.4, 1); expect(m.parts.armL!.dura).toBe(0);
  });
  it('opens the next region and threat after the first boss', () => {
    const { s, op } = setup(); strong(s, 14); const w = new World(s, op, { ...op.nodes[0], type: 'boss' }); play(w, 400); applyMission(s, op, w.report()); expect(s.regions.mire.open).toBe(true); expect(s.regions.rust.threat).toBe(2);
  });
});

describe('abilities', () => {
  it('exist for every part that names one', () => { expect(PART_LIST.filter((p) => p.ability && (!ABILITIES[p.ability] || !CAST_IDS.includes(p.ability))).map((p) => p.id)).toEqual([]); });
  it('can all be cast without breaking the battle', () => {
    for (const id of CAST_IDS) { const { s, op } = setup(); const w = new World(s, op, { ...op.nodes[0], type: 'holdout' }); for (let i = 0; i < 120; i++) w.step(); w.bar[0] = { ...w.bar[0], id, cd: 0, broken: false }; w.energy = 999; w.cast(0, 4, 4); for (let i = 0; i < 240; i++) { w.step(); w.fx.length = 0; } expect(Number.isFinite(w.me.hp + w.me.x + w.me.z), id).toBe(true); }
  });
});

describe('events', () => {
  it('apply every outcome cleanly', () => {
    for (const e of EVENTS) { expect(e.choices.some((c) => !c.need), `${e.id} has a free way out`).toBe(true); for (const c of e.choices) for (const r of c.results) { const { s, op } = setup(); op.at = 0; op.loot = [makePart('drill', 1)]; applyEffects(s, op, r.fx); expect(Object.values(s.mats).every((n) => n >= 0 && Number.isFinite(n)), e.id).toBe(true); } }
  });
});
