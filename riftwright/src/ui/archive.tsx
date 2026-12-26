import { useState } from 'preact/hooks';
import { BOSSES, ENEMY_LIST } from '../data/enemies';
import { FAMILIES, MASTERY_NEED, TAGS, masteryLevel, type MasteryLevel } from '../data/families';
import { describe } from '../data/flags';
import { MAPS } from '../data/maps';
import { BOSS_NAMES, COMMS, FAMILY_LINES, FRONTS, SPEAKERS } from '../data/story';
import { SYNERGIES, SYNERGY_NEED, TRAIT } from '../data/synergies';
import type { DmgType, Faction, Tag } from '../data/types';
import { computeBuild } from '../game/build';
import { activeMech } from '../game/workshop';
import { AlienPic, Bar, DMG, Empty, Icon, LearnPic, Plate, Progress, kindOf, known, nameOf, teacher, usePick, count } from './kit';
import { G, click } from './state';

const VIEWS = { families: 'Families', synergies: 'Synergies', bestiary: 'Bestiary', radio: 'Radio log' }; type View = keyof typeof VIEWS;
export function Archive() {
  const [v, set] = useState<View>('families'); const V = { families: Families, synergies: Synergies, bestiary: Bestiary, radio: RadioLog }[v];
  return <Plate class="archive"><header><h2>Archive</h2><div class="seg">{(Object.keys(VIEWS) as View[]).map((k) => <button type="button" key={k} data-first={(v === k && k !== 'families') || undefined} class={v === k ? 'on' : ''} aria-pressed={v === k} onClick={() => { click(); set(k); }}>{VIEWS[k]}</button>)}</div></header><V key={v} /></Plate>;
}

/* ───────── families ───────── */
const reward = (m: MasteryLevel) => m.bp ?? (m.synergy ? 's:' + m.synergy : null);
function Families() {
  const s = G.save!, b = computeBuild(activeMech(s), s); const best = [...TAGS].sort((x, y) => b.tags[y] - b.tags[x] || (s.mastery[y] ?? 0) - (s.mastery[x] ?? 0))[0]; const [t, pick] = usePick<Tag>(best); const F = FAMILIES[t], pts = s.mastery[t] ?? 0, m = masteryLevel(pts), count = b.tags[t], max = m.level >= MASTERY_NEED.length;
  const Step = ({ i }: { i: number }) => { const x = F.mastery[i], got = i < m.level, id = reward(x), have = id && known(s, id); return <li class={`${got ? 'got' : ''} ${i === m.level ? 'next' : ''}`}><i>{i + 1}</i>{id ? <><LearnPic id={id} hidden={!have} /><span>{have ? nameOf(id) : kindOf(id)}</span></> : <span class="bonus">{x.family ? `${F.name} parts ${Math.round(x.family * 100)}% stronger` : describe(x.stats).join(', ')}</span>}</li>; };
  return <div class="families"><nav>{TAGS.map((x) => { const l = masteryLevel(s.mastery[x] ?? 0); return <button type="button" key={x} data-first={x === t || undefined} class={x === t ? 'on' : ''} style={{ '--c': FAMILIES[x].color }} {...pick(x, () => click())}><Icon n={FAMILIES[x].icon} /><span><b>{FAMILIES[x].name}</b><Bar v={l.need ? l.into / l.need : 1} c={FAMILIES[x].color} /></span><em>{l.level}</em></button>; })}</nav>
    <div class="scroll fam" style={{ '--c': F.color }}><div class="hero"><Icon n={F.icon} /><div><h1>{F.name}</h1><p>{F.blurb}</p></div></div>
      <section class="together"><h3>Mounted together</h3><p class="dim">Parts of one family on the same mech help each other. {activeMech(s).name} carries <b>{count}</b>.</p><ul>{F.sets.map((x) => <li key={x.need} class={count >= x.need ? 'on' : ''}><b>{x.need}</b><span>{describe(x.stats, x.flags).join('. ')}</span><em>{count >= x.need ? <><Icon n="check-mark" />Active</> : `${x.need - count} more`}</em></li>)}</ul></section>
      <section class="mastery"><h3>Mastery</h3><p class="dim">What you have learned by using them. Each {F.name} part earns 1 point for every minute it fights, 1.5 when you win. You keep it for good.</p><div class="level"><b>{m.level}</b><Bar v={max ? 1 : m.into / m.need} c={F.color} label={max ? 'Nothing left to learn' : `${m.into} of ${m.need} points to level ${m.level + 1}`} /></div>
        <div class="track"><div><h4>Helps every mech</h4><ol>{[0, 1].map((i) => <Step key={i} i={i} />)}</ol></div><div><h4>Helps {F.name} builds</h4><ol>{[2, 3, 4, 5, 6, 7, 8, 9].map((i) => <Step key={i} i={i} />)}</ol></div></div>{m.level > 0 && <p class="line">{FAMILY_LINES[t]}</p>}</section></div></div>;
}

/* ───────── synergies ───────── */
function Synergies() {
  const s = G.save!; const T = ({ t }: { t: keyof typeof TRAIT }) => <span class="trait"><Icon n={TRAIT[t].icon} />{TRAIT[t].name}</span>;
  return <div class="scroll"><p class="lead">During a run, give {SYNERGY_NEED} bonuses to each of two parts that match a pair below, and the synergy can turn up as an upgrade.</p><div class="syns">{[...SYNERGIES].sort((a, b) => +s.synergies.includes(b.id) - +s.synergies.includes(a.id)).map((x) => { const on = s.synergies.includes(x.id), t = on ? null : teacher(s, 's:' + x.id); return <div key={x.id} class={'syn ' + (on ? 'on' : '')} tabIndex={0}><LearnPic id={'s:' + x.id} hidden={!on} /><div>{on ? <><b>{x.name}</b><p class="pair"><T t={x.a} />+<T t={x.b} /></p><p>{describe(undefined, x.flags).join('. ')}</p></> : <><b>{t?.text ?? 'Nobody knows yet'}</b>{t && <Progress have={t.have} goal={t.goal} />}</>}</div></div>; })}</div></div>;
}

/* ───────── bestiary ───────── */
const FACTION: Record<Faction, string> = { brood: 'The Brood', husk: 'The Husk', choir: 'The Choir' };
function Bestiary() {
  const s = G.save!; const Marks = ({ weak, tough }: { weak?: DmgType; tough?: DmgType }) => <p class="marks">{weak && <span class="up"><Icon n="broken-shield" />Weak to {DMG[weak]}</span>}{tough && <span class="bad"><Icon n="checked-shield" />Resists {DMG[tough]}</span>}</p>;
  return <div class="scroll">{(Object.keys(FACTION) as Faction[]).map((f) => <section key={f} class="beasts"><h3>{FACTION[f]}</h3><div>{ENEMY_LIST.filter((e) => e.faction === f).map((e) => { const n = s.count['kill.' + e.id] ?? 0; return <article key={e.id} tabIndex={0} class={n ? '' : 'unseen'}><AlienPic id={e.id} hidden={!n} />{n ? <div><b>{e.name}</b><small>{count(n)} killed</small><p>{e.desc}</p><Marks weak={e.weak} tough={e.tough} /></div> : <div><b>Not met yet</b></div>}</article>; })}
    {Object.values(BOSSES).filter((x) => x.faction === f).map((x) => { const n = s.count['boss.' + x.id] ?? 0, map = MAPS.find((q) => q.boss === x.id); return <article key={x.id} tabIndex={0} class={'boss ' + (n ? '' : 'unseen')}><AlienPic id={x.id} hidden={!n} />{n ? <div><b>{BOSS_NAMES[x.id]}</b><small>{map && FRONTS[map.id].boss.title}</small><p>Beaten {n > 1 ? `${n} times` : 'once'}.</p><Marks weak={x.weak} /></div> : <div><b>Something big</b><p>{map && `Waits at ${map.name}.`}</p></div>}</article>; })}</div></section>)}</div>;
}

/* ───────── radio ───────── */
function RadioLog() {
  const s = G.save!, list = s.comms.map((id) => COMMS.find((c) => c.id === id)).filter((c) => !!c).reverse();
  return <div class="scroll log">{list.map((c) => { const w = SPEAKERS[c.who]; return <article key={c.id} tabIndex={0} style={{ '--c': w.color }}><Icon n={w.icon} c={w.color} /><div><b>{w.name}</b> <small>{w.role}</small><p>{c.text}</p></div></article>; })}{!list.length && <Empty icon="pocket-radio">Nothing on the air yet.</Empty>}</div>;
}
