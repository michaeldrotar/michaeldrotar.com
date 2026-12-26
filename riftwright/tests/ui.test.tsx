// @vitest-environment happy-dom
import { render } from 'preact';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { STARTERS, newSave, partsFor } from '../src/game/workshop';
import { Home, goStation } from '../src/ui/home';
import { moveFocus } from '../src/ui/nav';
import { G, useG } from '../src/ui/state';

vi.mock('../src/audio/audio', () => ({ audio: { play: () => { }, apply: () => { }, vol: {}, mood: '' } }));

const wait = () => new Promise((r) => setTimeout(r, 60));
const press = async (selector: string) => { const e = document.querySelector<HTMLElement>(selector); expect(e, selector).toBeTruthy(); e!.click(); await wait(); };
const App = () => { useG(); return <Home />; };
/** An arm the new workshop can make but does not have. */
const design = () => partsFor('arm').find((d) => G.save!.blueprints.includes(d.id) && !Object.values(G.save!.mechs[0].parts).some((p) => p?.def === d.id) && !G.save!.inv.some((p) => p.def === d.id) && Object.keys(d.cost).length)!;

beforeEach(async () => { G.save = newSave(1, STARTERS[0], 'Test'); G.save.unread = []; goStation('bay'); render(<App />, document.body); await wait(); });
afterEach(() => { render(null, document.body); document.body.innerHTML = ''; });

it('makes and mounts a part that has not been built yet', async () => {
  const s = G.save!, d = design(); s.mats = { scrap: 999, bio: 999, crystal: 999, shard: 999, apex: 999 };
  await press('[data-slot=armL]'); await press(`[data-part="${d.id}"]`);
  expect(s.mechs[0].parts.armL?.def).toBe(d.id); expect(s.mats.scrap).toBe(999 - (d.cost.scrap ?? 0));
});

it('leaves the mech alone when the materials are missing', async () => {
  const s = G.save!, d = design(), before = s.mechs[0].parts.armL?.def; s.mats = { scrap: 0, bio: 0, crystal: 0, shard: 0, apex: 0 };
  await press('[data-slot=armL]'); await press(`[data-part="${d.id}"]`);
  expect(s.mechs[0].parts.armL?.def).toBe(before);
});

it('moves focus to the nearest button in the direction pressed', () => {
  render(null, document.body); document.body.innerHTML = '<main data-scope><button id="a"></button><button id="b"></button><button id="c"></button></main>';
  const at: Record<string, [number, number]> = { a: [0, 0], b: [200, 10], c: [0, 100] };
  for (const [id, [x, y]] of Object.entries(at)) document.getElementById(id)!.getBoundingClientRect = () => new DOMRect(x, y, 100, 40);
  document.getElementById('a')!.focus();
  moveFocus('right'); expect(document.activeElement?.id).toBe('b');
  moveFocus('left'); expect(document.activeElement?.id).toBe('a');
  moveFocus('down'); expect(document.activeElement?.id).toBe('c');
});
