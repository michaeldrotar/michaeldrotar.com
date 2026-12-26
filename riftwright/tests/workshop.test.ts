import { describe, expect, it } from 'vitest';
import { decode, exportCode, importCode } from '../src/core/save';
import { PARTS, PART_LIST } from '../src/data/parts';
import { PROJECTS } from '../src/data/projects';
import { computeBuild } from '../src/game/build';
import type { RunResult } from '../src/game/model';
import { STARTERS, activeMech, canDeploy, giveJunker, improve, makePart, mapOpen, mount, mountInfo, needsJunker, newMech, newSave, repairCost, repairMech, settle, train, unmount } from '../src/game/workshop';

const fresh = (kit = 0) => newSave(1, STARTERS[kit], 'Test');
const rich = () => { const s = fresh(); s.mats = { scrap: 999, bio: 999, crystal: 999, shard: 999, apex: 999 }; return s; };
const ran = (o: Partial<RunResult> = {}): RunResult => ({ map: 'farm', threat: 1, won: true, time: 1260, kills: 900, quests: [], bossDown: true, hurt: 200, level: 30, mats: { scrap: 100 }, counts: {}, best: [], picks: [], ...o });

it.each(STARTERS.map((k, i) => [k.name, i] as const))('%s can fight and has an ability', (_, i) => {
  const s = fresh(i); expect(canDeploy(activeMech(s), s)).toBe(true); expect(computeBuild(activeMech(s), s).abilities.length).toBeGreaterThan(0);
});

describe('the bay', () => {
  it('puts the part it replaces on the shelf, and takes it back for free', () => {
    const s = rich(), m = activeMech(s); mount(s, m, 'armL', 'scattergun'); expect(s.inv.map((p) => p.def)).toEqual(['rivetgun']);
    const scrap = s.mats.scrap; mount(s, m, 'armL', 'rivetgun'); expect(m.parts.armL?.def).toBe('rivetgun'); expect(s.mats.scrap).toBe(scrap);
  });
  it('repairs a broken spare on the way to the mount', () => {
    const s = rich(), m = activeMech(s); s.inv.push({ ...makePart('scattergun'), dura: 0 }); const cost = mountInfo(s, 'scattergun').cost.scrap!; expect(cost).toBeLessThan(PARTS.scattergun.cost.scrap!);
    mount(s, m, 'armL', 'scattergun'); expect(m.parts.armL?.dura).toBe(1); expect(s.mats.scrap).toBe(999 - cost);
  });
  it('will not make a design the builder has not learned', () => {
    const s = rich(), locked = PART_LIST.find((p) => p.slot === 'arm' && !s.blueprints.includes(p.id))!; expect(mount(s, activeMech(s), 'armL', locked.id)).toBe(false);
  });
  it('gives no bonus for a broken part', () => { const s = fresh(), m = activeMech(s), before = computeBuild(m, s).weapons.length; m.parts.armL!.dura = 0; expect(computeBuild(m, s).weapons.length).toBe(before - 1); });
  it('makes one weapon stronger for every weapon mount left empty', () => {
    const s = fresh(), m = activeMech(s), dps = () => computeBuild(m, s).dps; unmount(s, m, 'shoL'); unmount(s, m, 'armR'); const one = dps(); mount(s, m, 'armR', 'rivetgun'); expect(dps()).toBeLessThan(one * 2);
  });
  it('improves every copy of a design at once', () => { const s = rich(), m = activeMech(s), before = computeBuild(m, s).dps; expect(improve(s, 'rivetgun')).toBe(true); expect(computeBuild(m, s).dps).toBeGreaterThan(before); });
  it('repairs broken things first when materials are short', () => {
    const s = fresh(), m = activeMech(s); m.parts.armL!.dura = 0; m.parts.armR!.dura = 0.9; s.mats.scrap = Math.ceil(PARTS.rivetgun.cost.scrap! * 0.5); repairMech(s, m); expect(m.parts.armL!.dura).toBe(1);
  });
});

it('spends Valor on combat training and Insight on workshop training', () => {
  const s = fresh(); s.valor = 500; expect(train(s, 'reroll')).toBe(false); expect(train(s, 'dmg')).toBe(true); expect(s.valor).toBeLessThan(500); s.insight = 500; expect(train(s, 'reroll')).toBe(true); expect(s.insight).toBeLessThan(500);
});

describe('coming home', () => {
  it('opens the next front after a win, with everything still aboard', () => {
    const s = fresh(); expect(mapOpen(s, 'mesa')).toBe(false); const r = settle(s, ran()); expect(r.opened).toBe('mesa'); expect(mapOpen(s, 'mesa')).toBe(true); expect(r.lost).toEqual([]); expect(activeMech(s).hull).toBeLessThan(1); expect(canDeploy(activeMech(s), s)).toBe(true);
  });
  it('breaks the mech after a loss and leaves some of its parts behind', () => {
    const s = fresh(); let n = 0; const r = settle(s, ran({ won: false, bossDown: false }), () => (n++ % 2 ? 0.9 : 0.1)); const m = activeMech(s); expect(canDeploy(m, s)).toBe(false); expect(r.lost.length).toBeGreaterThan(0); expect(r.broken.length).toBeGreaterThan(0); expect(Object.values(m.parts).filter(Boolean)).toHaveLength(r.broken.length); expect(mapOpen(s, 'mesa')).toBe(false);
  });
  it('teaches a design when its project is done, once', () => {
    const s = fresh(), p = PROJECTS.find((q) => q.key === 'elite')!; const r = settle(s, ran({ counts: { elite: p.goal } })); expect(r.learned).toContain(p.teaches); expect(settle(s, ran({ counts: { elite: p.goal } })).learned).not.toContain(p.teaches);
  });
  it('earns mastery for the families that were mounted', () => { const s = fresh(1), r = settle(s, ran()); expect(r.mastery.map((m) => m.tag)).toContain('brawl'); expect(r.mastery.map((m) => m.tag)).not.toContain('grave'); });
  it('hands out a junker only when nothing can be made to fight', () => {
    const s = fresh(); settle(s, ran({ won: false, bossDown: false }), () => 0.1); s.mats.scrap = 0; expect(needsJunker(s)).toBe(true); giveJunker(s); expect(canDeploy(activeMech(s), s)).toBe(true); expect(needsJunker(s)).toBe(false);
  });
});

it('breaks a part that is never repaired', () => { const s = fresh(), m = activeMech(s); let n = 0; while (m.parts.armL!.dura > 0 && n++ < 200) settle(s, ran()); expect(m.parts.armL!.dura).toBe(0); expect(computeBuild(m, s).weapons.map((w) => w.slot)).not.toContain('armL'); });
it('asks for a heart to restore a broken masterwork, not to touch it up', () => { const part = makePart('singer'); expect(repairCost({ ...part, dura: 0.97 }).apex).toBeUndefined(); expect(repairCost({ ...part, dura: 0 }).apex).toBe(1); });
it('finds room for a junker when every bay holds a bare frame', () => { const s = fresh(); s.mechs = [newMech('rivet', 'a'), newMech('rivet', 'b'), newMech('rivet', 'c')]; s.active = s.mechs[0].uid; s.mats.scrap = 0; expect(needsJunker(s)).toBe(true); giveJunker(s); expect(canDeploy(activeMech(s), s)).toBe(true); expect(s.mechs.map((m) => m.name)).toEqual(expect.arrayContaining(['a', 'b', 'c'])); });

describe('saves', () => {
  it('survives a trip through a code', () => { const s = fresh(2); s.callsign = 'Ærø'; expect(importCode(exportCode(s))).toEqual(s); expect(importCode('RW1.nonsense')).toBeNull(); });
  it('brings a workshop over from the first version of the game', () => {
    const old = { v: 1, slot: 2, callsign: 'Vet', created: 5, playtime: 60, level: 5, mats: { fer: 40, cop: 10, chi: 8 }, scrip: 100, inv: [{ uid: 'b', def: 'buzzsaw', mark: 1, dura: 1 }, { uid: 'c', def: 'gone', mark: 1, dura: 1 }], blueprints: ['mortar'], doctrine: {}, regions: { rust: { clears: 2 } }, active: 'm', mechs: [{ uid: 'm', name: 'Duke', chassis: 'rivet', hull: 0.5, mark: 1, ops: 3, kills: 9, paint: { a: '#111', b: '#222', c: '#333' }, parts: { armL: { uid: 'a', def: 'rivetgun', mark: 5, dura: 0.4 } } }] };
    const s = decode(JSON.stringify(old))!; const m = activeMech(s); expect(m.name).toBe('Duke'); expect(m.parts.armL).toMatchObject({ def: 'rivetgun', dura: 0.4 }); expect(s.marks.rivetgun).toBe(3); expect(s.inv.map((p) => p.def)).toEqual(['buzzsaw']); expect(s.mats.scrap).toBe(100); expect(s.blueprints).toContain('mortar'); expect(s.valor).toBeGreaterThan(0); expect(mapOpen(s, 'mesa')).toBe(true);
  });
});
