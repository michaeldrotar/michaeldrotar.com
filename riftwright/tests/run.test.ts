import { describe, expect, it } from 'vitest';
import { MAPS } from '../src/data/maps';
import { MILESTONES } from '../src/data/upgrades';
import { STARTERS, activeMech, makePart, newMech, newSave } from '../src/game/workshop';
import { makeSlotted, useAbility } from '../src/sim/abilities';
import { Obstacles } from '../src/sim/grid';
import { makeMap } from '../src/sim/map';
import { Unit } from '../src/sim/unit';
import { World, idle, type Input } from '../src/sim/world';

const run = (map = 'farm', kit = 0) => { const s = newSave(1, STARTERS[kit], 'Test'); return new World(activeMech(s), s, { map, threat: 1, seed: 7 }); };
/** A run with no portals, so only what a test puts there can happen. */
const quiet = (kit = 0) => { const w = run('farm', kit); w.dir.step = () => { }; w.arms.length = 0; return w; };
const go = (w: World, secs: number, i: Partial<Input> = {}) => { for (let n = 0; n < secs * 60; n++) w.step({ ...idle(), ...i }); };

describe.each(MAPS.map((m) => [m.name, m.id]))('%s', (_, id) => {
  it.each([1, 2, 3, 4, 5, 6])('has a way from every portal and quest site to the base (seed %i)', (seed) => {
    const s = newSave(1, STARTERS[0], 'Test'), w = new World(activeMech(s), s, { map: id, threat: 1, seed }); expect(w.map.portals.length).toBeGreaterThan(2);
    for (const p of [...w.map.portals, ...w.map.sites]) expect(w.nav.dir(w.toBase, p.x, p.z, { x: 0, z: 0 }), `${p.x},${p.z}`).toBe(true);
  });
});
it('keeps your farm the same every time, and shuffles the jungle', () => {
  const at = (id: string, seed: number) => JSON.stringify(makeMap(id, seed).solids.map((s) => [s.x, s.z])); expect(at('farm', 1)).toBe(at('farm', 2)); expect(at('jungle', 1)).not.toBe(at('jungle', 2)); expect(at('jungle', 3)).toBe(at('jungle', 3));
});

describe('collision', () => {
  /** Walks the mech east between two walls that leave `gap` metres. Returns how far it got. */
  const squeeze = (gap: number) => { const w = quiet(), me = w.me, x = me.x; for (const s of [-1, 1]) w.map.solids.push({ id: 'wall', kind: 'wall', x: x + 6, z: me.z + s * (gap / 2 + 2), hw: 2, hd: 2, r: 0, h: 3, rot: 0, v: 0 }); w.obs = new Obstacles(w.map); go(w, 3, { mx: 1 }); return me.x - x; };
  it('lets the mech through a gap barely wider than it is, and not through a narrower one', () => { const width = quiet().me.r * 2; expect(squeeze(width + 0.1)).toBeGreaterThan(9); expect(squeeze(width - 0.2)).toBeLessThan(6); });
});

describe('aliens', () => {
  const attack = (dodge: boolean) => { const w = quiet(), me = w.me; w.foe('husk', me.x + 1.8, me.z, {}); let saw = false; for (let n = 0; n < 240 && me.hp === me.max; n++) { const u = w.units.find((q) => q.kind === 'foe')!; if (u.wind > 0) saw = true; w.step({ ...idle(), mx: saw && dodge ? -1 : 0 }); if (saw && dodge && u.wind <= 0) break; } return { saw, hurt: me.max - me.hp }; };
  it('wind up, then hit a mech that stays', () => { const r = attack(false); expect(r.saw).toBe(true); expect(r.hurt).toBeGreaterThan(0); });
  it('miss a mech that walks away in time', () => { const r = attack(true); expect(r.saw).toBe(true); expect(r.hurt).toBe(0); });
  it('do no harm by touch alone', () => { const w = quiet(), me = w.me; const u = w.foe('husk', me.x + 1, me.z, {}); u.cd = 1e9; go(w, 2); expect(me.hp).toBe(me.max); });
});

describe('upgrades', () => {
  const offered = () => { const w = quiet(); w.draft.gain(w.draft.need); go(w, 0.5); return w; };
  it('arrive with a level and leave the fight running', () => { const w = offered(); expect(w.draft.offer!.cards).toHaveLength(3); const t = w.t; go(w, 1); expect(w.t).toBeGreaterThan(t + 0.9); expect(w.draft.offer).toBeTruthy(); });
  it('are taken once and make room for the next', () => { const w = offered(); w.step({ ...idle(), pick: 1 }); expect(w.draft.offer).toBeNull(); expect(w.draft.picks.size).toBe(1); });
  it('can be rerolled while rerolls last', () => { const w = offered(), had = w.draft.rerolls; const before = w.draft.offer!.cards.map((c) => c.key); w.step({ ...idle(), reroll: true }); expect(w.draft.rerolls).toBe(had - 1); expect(w.draft.offer!.cards.map((c) => c.key)).not.toEqual(before); w.draft.rerolls = 0; const last = w.draft.offer; w.step({ ...idle(), reroll: true }); expect(w.draft.offer).toBe(last); });
  it('cannot be rerolled when a quest reward has nothing else to offer', () => { const w = quiet(); w.draft.core(); go(w, 0.5); const had = w.draft.rerolls; w.step({ ...idle(), reroll: true }); expect(w.draft.rerolls).toBe(had); });
  it('give a weapon its first special bonus at the first milestone, not before', () => {
    const w = run(), a = w.arms.find((x) => x.part === 'rivetgun')!, shots = a.cur.count ?? 1; a.add('dmg', 0.1, MILESTONES[0] - 1); expect(a.cur.count ?? 1).toBe(shots); a.add('dmg', 0.1); expect(a.cur.count).toBe(shots + 1);
  });
});

describe('weapons', () => {
  it.each([['scattergun', 8, 'burn'], ['baton', 8, 'shock'], ['drill', 4, 'corrode']] as const)('%s does what its milestone says', (part, n, status) => { const s = newSave(1, STARTERS[0], 'Test'), m = activeMech(s); m.parts.armL = makePart(part); const w = new World(m, s, { map: 'farm', threat: 1, seed: 1 }), a = w.arms.find((x) => x.part === part)!; a.add('dmg', 0.1, n); expect(a.cur.status).toBe(status); });
  it('blades reach an enemy pressed up against the mech', () => { const s = newSave(1, STARTERS[0], 'Test'), m = newMech('bulwark', 'x'); m.parts.shoL = makePart('bladehalo'); const w = new World(m, s, { map: 'farm', threat: 1, seed: 1 }); w.dir.step = () => { }; const u = w.foe('husk', w.me.x + 1.4, w.me.z, {}); u.hp = u.max = 1e6; u.speed = 0; go(w, 4); expect(u.hp).toBeLessThan(1e6); });
  it('count twice when two of the same are mounted', () => { const s = newSave(1, STARTERS[0], 'Test'), m = newMech('bulwark', 'x'); m.parts.shoL = makePart('bladehalo'); m.parts.shoR = makePart('bladehalo'); const w = new World(m, s, { map: 'farm', threat: 1, seed: 1 }); w.dir.step = () => { }; for (let i = 0; i < 4; i++) { const u = w.foe('husk', w.me.x + 4.4, w.me.z, {}); u.hp = u.max = 1e6; u.speed = 0; } go(w, 3); expect(w.arms.every((a) => a.dealt > 0)).toBe(true); });
});

describe('quests', () => {
  it('count a singer that was won over instead of killed', () => { const w = quiet(); w.dir.begin('ritual', { x: w.me.x + 6, z: w.me.z }); const q = w.dir.quest!; w.abs.push(makeSlotted({ id: 'dominate', slot: 'x', pow: 1, tags: [], icon: '' }, 0)); go(w, 0.1); expect(useAbility(w, w.abs.length - 1)).toBe(true); expect(q.done).toBe(1); });
  it('never let a champion leave the ground it stomps on', () => { const w = quiet(); w.me.max = w.me.hp = 1e9; const u = w.foe('stalker', w.me.x + 5, w.me.z, { elite: true }); u.tag = 'champion'; u.hp = u.max = 1e9; let top = 0; for (let i = 0; i < 1800; i++) { w.step(idle()); w.me.hp = w.me.max; top = Math.max(top, Math.hypot(u.x - u.px, u.z - u.pz) * 60); } expect(top).toBeLessThan(60); });
});

describe('the end of a run', () => {
  it('stays a loss when the boss dies right after the mech', () => { const w = run(); w.arms.length = 0; w.t = 1199.9; go(w, 4); w.hurtMe(1e9, 'kin'); expect(w.over).toBe('dead'); w.dir.bossDown(w.dir.boss!); expect(w.over).toBe('dead'); });
  it('comes when the mech goes down', () => { const w = quiet(); w.strike(w.units.find((u) => u.team === 1) ?? new Unit('foe', 0, 0), w.me, 1e6, 'kin'); go(w, 0.1); expect(w.over).toBe('dead'); });
  it('comes when the base falls', () => { const w = quiet(); w.hurtAlly(w.base, 1e9); go(w, 0.1); expect(w.over).toBe('base'); });
  it('is a win once the boss is dead', () => { const w = run(); w.t = 1199.9; w.arms.length = 0; go(w, 4); expect(w.dir.boss).toBeTruthy(); for (let i = 0; i < 40 && !w.over; i++) { w.hit(w.dir.boss!, 1e9, { dt: 'kin' }); go(w, 0.5); w.me.hp = w.me.max; } expect(w.over).toBe('won'); });
});
