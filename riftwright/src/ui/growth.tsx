import { useState } from 'preact/hooks';
import { PARTS } from '../data/parts';
import { PROJECT, type Project } from '../data/projects';
import { GROUPS, SKILL, SKILLS, skillCost, skillText, type SkillNode, type Tree } from '../data/skills';
import type { Save } from '../game/model';
import { canTrain, openProjects, projectProgress, train } from '../game/workshop';
import { input } from '../core/input';
import { Btn, Empty, Icon, LearnPic, Pips, Plate, Progress, kindOf, nameOf, taskOf, usePick, count } from './kit';
import { G, act, click } from './state';

/* ───────── training ───────── */
const PURSE: Record<Tree, { key: 'valor' | 'insight'; name: string; icon: string; from: string; title: string }> = {
  combat: { key: 'valor', name: 'Valor', icon: 'medal', from: 'Earned by fighting', title: 'Combat' }, workshop: { key: 'insight', name: 'Insight', icon: 'light-bulb', from: 'Earned from quests and Projects', title: 'Workshop' },
};
/** Skills in the order they unlock each other, with how deep each one sits. */
const chain = (group: string): { n: SkillNode; depth: number }[] => { const all = SKILLS.filter((x) => x.group === group); const walk = (req: string | undefined, depth: number): { n: SkillNode; depth: number }[] => all.filter((x) => x.req === req).flatMap((n) => [{ n, depth }, ...walk(n.id, depth + 1)]); return walk(undefined, 0); };
function Half({ s, tree, first }: { s: Save; tree: Tree; first?: boolean }) {
  const P = PURSE[tree]; const groups = GROUPS[tree].map((g) => ({ g, list: chain(g.id) })); const start = groups.flatMap((g) => g.list).find((x) => canTrain(s, x.n.id))?.n.id ?? groups[0].list[0].n.id;
  const [at, pick] = usePick(start), n = SKILL[at], r = s.skills[at] ?? 0, full = r >= n.max, need = n.req && !(s.skills[n.req] ?? 0) ? SKILL[n.req].name : null, short = skillCost(n, r) - s[P.key]; const go = (id: string) => (canTrain(s, id) ? act(() => train(s, id), 'skill') : click('error'));
  return <Plate class={'half ' + tree}><header><div><h2>{P.title}</h2><small>{P.from}</small></div><p class="purse"><Icon n={P.icon} /><b>{count(s[P.key])}</b> {P.name}</p></header>
    <div class="groups">{groups.map(({ g, list }) => <section key={g.id}><h3>{g.name}</h3><p class="dim">{g.blurb}</p>{list.map(({ n: x, depth }) => { const k = s.skills[x.id] ?? 0, shut = !!x.req && !(s.skills[x.req] ?? 0), max = k >= x.max; return <button type="button" key={x.id} data-first={(first && x.id === start) || undefined} style={{ '--d': depth }} class={`skill ${depth ? 'child' : ''} ${k ? 'has' : ''} ${max ? 'max' : ''} ${shut ? 'shut' : ''} ${canTrain(s, x.id) ? 'can' : ''} ${at === x.id ? 'at' : ''}`} aria-disabled={!canTrain(s, x.id)} {...pick(x.id, () => go(x.id))}><Icon n={shut ? 'padlock' : x.icon} /><span><b>{x.name}</b><Pips n={k} of={x.max} /></span><em>{max ? <Icon n="check-mark" /> : count(skillCost(x, k))}</em></button>; })}</section>)}</div>
    <footer><Icon n={n.icon} /><div><h3>{n.name}</h3>{r > 0 && <p>Now: {skillText(n, r)}</p>}{!full && <p class="up">{r ? 'Next' : 'First rank'}: {skillText(n, r + 1)}</p>}</div>{full ? <p class="dim">Mastered</p> : need ? <p class="bad"><Icon n="padlock" />Needs {need}</p> : short > 0 ? <p class="bad">{count(short)} {P.name} short</p> : input.device === 'touch' ? <Btn kind="go" snd="skill" onClick={() => go(at)}>Train, {count(skillCost(n, r))}</Btn> : <p class="cost2">{count(skillCost(n, r))} {P.name}</p>}</footer></Plate>;
}
export function Training() {
  const s = G.save!; const [side, set] = useState<Tree>('combat');
  return <div class={'training show-' + side}><div class="seg sides">{(['combat', 'workshop'] as const).map((t) => <button type="button" key={t} class={side === t ? 'on' : ''} onClick={() => { click(); set(t); }}>{PURSE[t].title}</button>)}</div><Half s={s} tree="combat" first /><Half s={s} tree="workshop" /></div>;
}

/* ───────── projects ───────── */
const KINDS = { all: 'All', weapon: 'Weapons', ability: 'Heads, backs and legs', mod: 'Modules', frame: 'Frames and paint', synergy: 'Synergies' }; type Kind = keyof typeof KINDS;
const kind = (id: string): Kind => (id.startsWith('s:') ? 'synergy' : /^[cp]:/.test(id) ? 'frame' : PARTS[id].weapon || PARTS[id].slot === 'arm' || PARTS[id].slot === 'shoulder' ? 'weapon' : PARTS[id].slot === 'mod' ? 'mod' : 'ability');
export function Projects() {
  const s = G.save!; const [f, set] = useState<Kind | 'done'>('all'); const openOnes = openProjects(s), done = [...s.projects].reverse().map((id) => PROJECT[id]).filter(Boolean); const list = f === 'done' ? done : openOnes.filter((p) => f === 'all' || kind(p.teaches) === f);
  const Card = ({ p, first }: { p: Project; first: boolean }) => { const fin = f === 'done', have = projectProgress(s, p); return <div class={'proj ' + (fin ? 'done' : have > 0 ? 'going' : '')} tabIndex={0} data-first={first || undefined}><LearnPic id={p.teaches} hidden={!fin} /><div><small>{fin ? nameOf(p.teaches) : kindOf(p.teaches)}</small><b>{taskOf(p.id)}</b>{fin ? <p class="up"><Icon n="check-mark" />Learned</p> : <Progress have={have} goal={p.goal} />}</div><em title="Insight when it is done"><Icon n="light-bulb" />{p.insight}</em></div>; };
  return <Plate class="projects"><header><div><h2>Projects</h2><small>Long jobs that teach you to build something new. All of them count at once.</small></div><div class="seg">{([...Object.keys(KINDS), 'done'] as (Kind | 'done')[]).map((k) => { const n = k === 'done' ? done.length : k === 'all' ? openOnes.length : openOnes.filter((p) => kind(p.teaches) === k).length; return <button type="button" key={k} class={f === k ? 'on' : ''} aria-pressed={f === k} onClick={() => { click(); set(k); }}>{k === 'done' ? 'Done' : KINDS[k]} <i>{n}</i></button>; })}</div></header>
    <div class="scroll plan-grid" key={f}>{list.map((p, i) => <Card key={p.id} p={p} first={!i} />)}{!list.length && <Empty icon="armor-blueprint">{f === 'done' ? 'Nothing finished yet. The closest ones are first in the list.' : 'You have worked out every one of these.'}</Empty>}</div></Plate>;
}
