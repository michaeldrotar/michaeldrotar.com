// @vitest-environment happy-dom
import { render } from 'preact';
import { expect, it } from 'vitest';
import { BOON } from '../src/data/boons';
import { makeOperation } from '../src/game/operation';
import { STARTERS, newSave } from '../src/game/progress';
import { Draft } from '../src/ui/op';
import { G } from '../src/ui/state';

const settle = () => new Promise((r) => setTimeout(r, 60));

it('shows the new upgrades after a reroll and lets you take one', async () => {
  const s = (G.save = newSave(1, STARTERS[1], 'Tester')); const op = (s.op = makeOperation(s, 'rust', 1, 'normal', 7)); op.pending = 1; op.rerolls = 1;
  const root = document.body.appendChild(document.createElement('div')); const picked: string[] = []; render(<Draft onPick={(id) => picked.push(id)} />, root); await settle();
  const cards = () => [...root.querySelectorAll<HTMLButtonElement>('.bcard')]; const reroll = [...root.querySelectorAll('button')].find((b) => b.textContent!.includes('Reroll'))!;
  reroll.click(); await settle();
  expect(reroll.textContent).toContain('(0)');
  expect(cards().map((c) => c.querySelector('h3')!.textContent)).toEqual(op.offer.map((id) => BOON[id].name));
  const want = op.offer[2]; cards()[2].click();
  expect(op.boons[want]).toBe(1); expect(picked).toEqual([want]);
});
