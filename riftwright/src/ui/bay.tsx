import { Fragment } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { ABILITIES } from '../data/abilities';
import { FAMILIES, TAGS } from '../data/families';
import { describe } from '../data/flags';
import { canPay } from '../data/materials';
import { CHASSIS, CHASSIS_LIST, PARTS, isWeaponSlot } from '../data/parts';
import { PAINTS } from '../data/projects';
import type { ChassisDef, PartDef, StatKey } from '../data/types';
import { FOCUS, computeBuild, markOf, markPower, markStat, type Build } from '../game/build';
import { MAX_MARK, type Mech, type Save } from '../game/model';
import { activeMech, buildFrame, damaged, dismantle, frameSlots, improve, markCost, mechRepairCost, mount, mountInfo, moveParts, partsFor, pay, randomName, repairCost, unmount, type MountState } from '../game/workshop';
import { roman } from '../core/util';
import { input } from '../core/input';
import { AB_KEYS, AbilityInfo, Bar, Btn, CostList, Icon, Key, Mark, Pic, Plate, Progress, SLOT_ICON, Tag, Window, abilityOf, count, leave, conditionText, duraColor, slotName, slotType, teacher, thumb, usePick, weaponLine, weaponRate } from './kit';
import { Radio, RepairAll } from './home';
import { useBack, useFirstFocus, useTabs } from './nav';
import { G, act, click, modal, refresh } from './state';

/* Every mount has one place on this screen, whatever the frame. The four rows most frames use come first. */
const LEFT = ['head', 'shoR', 'armR', 'legs', 'shoR2', 'armR2'], RIGHT = ['back', 'shoL', 'armL', 'back2', 'shoL2', 'armL2'], MODS = ['mod1', 'mod2', 'mod3', 'mod4', 'mod5'];
const ORDER = [...LEFT, ...RIGHT, ...MODS];
/** The place to come back to when a panel closes. */
let last = 'frame';
const open = (key: string | null) => { if (key) last = key; G.slot = key; G.preview = null; if (G.hangar) G.hangar.focusSlot = key === 'frame' ? null : key; refresh(); };
const has = (m: Mech, key: string) => CHASSIS[m.chassis].slots.some((x) => x.key === key);

function Slot({ m, k, s }: { m: Mech; k: string; s: Save }) {
  if (!has(m, k)) return <span class="gap" />; const p = m.parts[k], d = p && PARTS[p.def], on = G.slot === k, glow = (v: string | null) => { if (G.hangar && !G.slot) G.hangar.focusSlot = v && !v.startsWith('back') ? v : null; };
  return <button type="button" data-slot={k} data-first={last === k || undefined} class={`slot ${on ? 'on' : ''} ${d ? '' : 'none'} ${p && p.dura <= 0 ? 'dead' : ''}`} aria-label={`${slotName(k)}: ${d ? `${d.name}, ${conditionText(p.dura)}` : 'empty'}`} onMouseEnter={() => glow(k)} onMouseLeave={() => glow(null)} onFocus={() => glow(k)} onBlur={() => glow(null)} onClick={() => { click(); open(on ? null : k); }}>
    {d ? <Pic d={d} dead={p.dura <= 0} /> : <span class="pic"><Icon n={SLOT_ICON[slotType(k)]} /></span>}<span class="tx"><small>{slotName(k)}</small><b>{d ? d.name : 'Empty'}</b>{d && <Mark n={markOf(s, d.id)} />}</span>{p && p.dura < 1 && <span class="wear"><i style={{ width: `${Math.max(4, p.dura * 100)}%`, background: duraColor(p.dura) }} /><em>{conditionText(p.dura)}</em></span>}</button>;
}
/** Lines from the fixed buttons to the parts, redrawn every frame as the mech turns. The buttons never move. */
function Lines({ m }: { m: Mech }) {
  const ref = useRef<SVGSVGElement>(null); const keys = [...LEFT, ...RIGHT].filter((k) => has(m, k));
  useLayoutEffect(() => {
    const svg = ref.current; if (!svg || !G.hangar) return; let from: { k: string; x: number; y: number; dir: number }[] = [], raf = 0; const at = { x: 0, y: 0 };
    const measure = () => { from = keys.flatMap((k) => { const r = document.querySelector(`[data-slot="${k}"]`)?.getBoundingClientRect(); return r ? [{ k, x: LEFT.includes(k) ? r.right : r.left, y: r.top + r.height / 2, dir: LEFT.includes(k) ? 1 : -1 }] : []; }); };
    const draw = () => { raf = requestAnimationFrame(draw); for (const f of from) { const g = svg.querySelector(`[data-l="${f.k}"]`); if (!g || !G.hangar.slotScreen(f.k, at)) continue; const bend = f.x + f.dir * Math.min(26, Math.abs(at.x - f.x) * 0.3); g.firstElementChild!.setAttribute('d', `M${f.x} ${f.y}H${bend}L${at.x} ${at.y}`); g.lastElementChild!.setAttribute('transform', `translate(${at.x} ${at.y})`); } };
    measure(); draw(); addEventListener('resize', measure); const late = setTimeout(measure, 250); return () => { cancelAnimationFrame(raf); clearTimeout(late); removeEventListener('resize', measure); };
  }, [m.uid, m.chassis, G.settings.scale]);
  return <svg class="lines" ref={ref} aria-hidden="true">{keys.map((k) => <g key={k} data-l={k} class={`${G.slot === k ? 'on' : ''} ${m.parts[k] ? '' : 'none'}`}><path /><circle r="4" /></g>)}</svg>;
}

/* ───────── summary ───────── */
const num = count;
const speedWord = (v: number) => (v < 4 ? 'Crawling' : v < 6 ? 'Slow' : v < 7.5 ? 'Steady' : v < 9 ? 'Quick' : 'Very fast');
export const Weight = ({ b }: { b: Build }) => <div class={'weight ' + (b.weight > b.carry ? 'over' : '')}><Icon n="weight" /><span>Weight</span><Bar v={b.weight / Math.max(1, b.carry)} c={b.weight > b.carry ? '#e0533a' : '#8fa88f'} label={`${num(b.weight)} of ${num(b.carry)}`} /></div>;
export const Families = ({ b, all }: { b: Build; all?: boolean }) => <ul class="fams">{b.sets.filter((x) => all || x.tier || x.count > 1).slice(0, 6).map((x) => { const F = FAMILIES[x.id], next = F.sets[x.tier]; return <li key={x.id} tabIndex={0} class={x.tier ? 'on' : ''} style={{ '--c': F.color }}><Icon n={F.icon} /><div><b>{F.name} <em>{x.count}</em></b>{F.sets.slice(0, x.tier).map((t) => <p key={t.need}>{describe(t.stats, t.flags).join('. ')}</p>)}{next && <p class="dim">With {next.need}: {describe(next.stats, next.flags).join('. ')}</p>}</div></li>; })}</ul>;
function Summary({ m, b }: { m: Mech; b: Build }) {
  const cells: [string, string, string][] = [['Hull', num(b.hull), 'metal-plate'], ['Shield', num(b.shield), 'checked-shield'], ['Armor', num(b.stats.armor), 'layered-armor'], ['Damage per second', num(b.dps), 'bullet-impacts'], ['Speed', `${speedWord(b.speed)}, ${b.speed.toFixed(1)}`, 'sprint'], ['Radar', `${num(b.radar)} m`, 'radar-sweep']];
  return <Plate class="summary" title={b.title}>{b.issues.length > 0 && <ul class="issues">{b.issues.map((i) => <li key={i}><Icon n="hazard-sign" />{i}</li>)}</ul>}<RepairAll m={m} />
    <dl class="nums">{cells.map(([l, v, i]) => <div key={l}><Icon n={i} /><dt>{l}</dt><dd>{v}</dd></div>)}</dl><Weight b={b} />
    {b.weapons.length > 0 && <p class="focus"><Icon n="convergence-target" />{b.emptyMounts ? `${b.emptyMounts} empty weapon ${b.emptyMounts > 1 ? 'mounts' : 'mount'}: the rest hit ${Math.round(b.emptyMounts * FOCUS * 100)}% harder.` : `Every weapon mount is full. Leaving one empty makes the rest hit ${FOCUS * 100}% harder.`}</p>}
    <h3>Abilities</h3>{b.abilities.length ? <div class="abils" tabIndex={0}>{b.abilities.map((a, i) => <AbilityInfo key={a.slot} a={ABILITIES[a.id]} pow={a.pow * (1 + b.stats.power)} k={AB_KEYS[i]} />)}</div> : <p class="dim">None yet. Legs, backs and heads carry them.</p>}
    {b.sets.some((x) => x.tier || x.count > 1) && <><h3>Mounted together</h3><Families b={b} /></>}</Plate>;
}

/* ───────── choosing a part ───────── */
interface Row { d: PartDef; state: MountState; cost: ReturnType<typeof mountInfo>['cost']; dura: number; after: Build; can: boolean }
const RANK: Record<MountState, number> = { ready: 0, broken: 1, make: 1, locked: 3 };
/** Everything that fits this mount: what is ready first, then what can be made, best first within each. */
export function choices(s: Save, m: Mech, slot: string): Row[] {
  const cur = m.parts[slot]; return partsFor(slotType(slot)).flatMap((d): Row[] => { const i = mountInfo(s, d.id); if (cur?.def === d.id && !(i.state === 'ready' && i.spare!.dura > cur.dura)) return []; const part = { uid: '', def: d.id, dura: 1 }; return [{ d, state: i.state, cost: i.cost, dura: i.spare?.dura ?? 1, can: i.state !== 'locked' && canPay(s.mats, i.cost), after: computeBuild({ ...m, parts: { ...m.parts, [slot]: part } }, s) }]; })
    .sort((a, b) => RANK[a.state] + (a.can || a.state === 'locked' ? 0 : 1) - RANK[b.state] - (b.can || b.state === 'locked' ? 0 : 1) || (a.state === 'locked' ? a.d.tier - b.d.tier : b.after.rating - a.after.rating));
}
const Change = ({ l, icon, a, b, f = num, low }: { l: string; icon: string; a: number; b: number; f?: (v: number) => string; low?: boolean }) => { if (f(a) === f(b)) return null; const up = low ? b < a : b > a; return <li class={up ? 'up' : 'down'}><Icon n={icon} /><span>{l}</span><b>{f(a)}</b><i>{b > a ? '▲' : '▼'}</i><b>{f(b)}</b></li>; };
/** What this mech gains and loses, in the same words as the summary. */
function Compare({ a, b }: { a: Build; b: Build }) {
  const sets = TAGS.flatMap((t) => { const x = a.sets.find((q) => q.id === t)?.tier ?? 0, y = b.sets.find((q) => q.id === t)?.tier ?? 0; return x === y ? [] : FAMILIES[t].sets.slice(Math.min(x, y), Math.max(x, y)).map((q) => ({ t, up: y > x, need: q.need, text: describe(q.stats, q.flags).join('. ') })); });
  const lost = a.abilities.filter((x) => !b.abilities.some((y) => y.id === x.id));
  return <ul class="changes"><Change l="Damage per second" icon="bullet-impacts" a={a.dps} b={b.dps} /><Change l="Hull" icon="metal-plate" a={a.hull} b={b.hull} /><Change l="Shield" icon="checked-shield" a={a.shield} b={b.shield} /><Change l="Armor" icon="layered-armor" a={a.stats.armor} b={b.stats.armor} /><Change l="Speed" icon="sprint" a={a.speed} b={b.speed} f={(v) => v.toFixed(1)} /><Change l="Carries" icon="weight-lifting-up" a={a.carry} b={b.carry} /><Change l="Weight" icon="weight" a={a.weight} b={b.weight} low /><Change l="Radar" icon="radar-sweep" a={a.radar} b={b.radar} />
    {sets.map((x) => <li key={x.t + x.need} class={'set ' + (x.up ? 'up' : 'down')}><Icon n={FAMILIES[x.t].icon} c={FAMILIES[x.t].color} /><span>{x.up ? 'Gains' : 'Loses'} {FAMILIES[x.t].name} {x.need}: {x.text}</span></li>)}{lost.map((x) => <li key={x.id} class="set down"><Icon n={x.icon} /><span>Loses {ABILITIES[x.id].name}</span></li>)}{b.weight > b.carry && <li class="set down"><Icon n="hazard-sign" /><span>Too heavy for these legs</span></li>}</ul>;
}
/** The part itself, before any comparison. */
export function PartText({ d, mark = 1, b }: { d: PartDef; mark?: number; b?: Build }) {
  const a = abilityOf(d), st = Object.fromEntries(Object.entries(d.stats ?? {}).map(([k, v]) => [k, markStat(k as StatKey, v, mark)])), lines = describe(st, d.flags);
  return <div class="ptext"><p class="tags">{d.tags.map((t) => <Tag key={t} t={t} />)}</p>{d.weapon && <><p>{weaponLine(d.weapon)}</p><p class="hit"><b>{weaponRate(d.weapon, markPower(mark) * (b ? 1 + b.stats.dmg : 1))}</b>{d.weapon.kind !== 'mender' && d.weapon.kind !== 'ward' && d.weapon.kind !== 'orbit' && `, ${Math.round(d.weapon.range)} m reach`}</p></>}{a && <AbilityInfo a={a} pow={markPower(mark)} />}{lines.length > 0 && <ul class="stats">{lines.map((x) => <li key={x} class={x.startsWith('−') ? 'neg' : ''}>{x}</li>)}</ul>}{d.grip && <p class="dim">Sure on {d.grip.join(', ')}.</p>}</div>;
}
const VERB: Record<MountState, string> = { ready: 'Mount', broken: 'Repair and mount', make: 'Make and mount', locked: 'Locked' };
const GROUP = (r: Row) => (r.state === 'ready' ? 'On the shelf' : r.state === 'locked' ? 'Still to work out' : r.can ? 'Can make or repair' : 'Short on materials');
function PartPanel({ m, s, slot, b, step }: { m: Mech; s: Save; slot: string; b: Build; step: (d: number) => void }) {
  const cur = m.parts[slot], cd = cur && PARTS[cur.def]; const rows = choices(s, m, slot); const [at, pick] = usePick(cd?.id ?? ''); const row = rows.find((r) => r.d.id === at);
  useEffect(() => { G.preview = row && row.state !== 'locked' ? { slot, def: row.d.id } : null; refresh(); }, [at, slot]);
  useEffect(() => () => { G.preview = null; s.fresh = s.fresh.filter((id) => !PARTS[id] || PARTS[id].slot !== slotType(slot)); }, [slot]);
  const take = (r: Row) => { if (!r.can) return click('error'); act(() => { mount(s, m, slot, r.d.id); open(null); }, r.state === 'make' ? 'build' : 'attach'); };
  const lead = cur && cur.dura <= 0 && canPay(s.mats, repairCost(cur)) ? 'repair' : rows[0]?.d.id; const up = cd ? markCost(s, cd.id) : null, mk = cd ? markOf(s, cd.id) : 1; const here = row ?? null; let g = '';
  return <Plate class="picker" scope><Head title={slotName(slot)} step={step} />
    <div class="scroll">{cd && cur && <div class="cur"><div class="line"><Pic d={cd} dead={cur.dura <= 0} /><div><b>{cd.name}<Mark n={mk} /></b><Bar v={cur.dura} c={duraColor(cur.dura)} label={conditionText(cur.dura)} /></div></div>
      <div class="row">{cur.dura < 1 && <Btn first={lead === 'repair'} icon="auto-repair" snd="weld" disabled={!canPay(s.mats, repairCost(cur))} why={canPay(s.mats, repairCost(cur)) ? undefined : 'Not enough materials.'} onClick={() => act(() => { pay(s, repairCost(cur)); cur.dura = 1; })}>Repair <CostList c={repairCost(cur)} have={s.mats} /></Btn>}{up ? <Btn icon="upgrade" snd="build" disabled={!canPay(s.mats, up)} why={`Improves the design: every ${cd.name} you own or make becomes Mk ${roman(mk + 1)}, about ${Math.round((markPower(mk + 1) / markPower(mk) - 1) * 100)}% stronger.`} onClick={() => act(() => improve(s, cd.id))}>Improve <CostList c={up} have={s.mats} /></Btn> : <span class="dim">Mk {roman(MAX_MARK)}. As good as it gets.</span>}<Btn kind="ghost" icon="cancel" snd="detach" onClick={() => act(() => { unmount(s, m, slot); open(null); })}>Remove</Btn></div></div>}
      {rows.map((r) => { const head = GROUP(r), t = r.state === 'locked' ? teacher(s, r.d.id) : null; const first = head !== g; g = head; const diff = r.after.rating - b.rating;
        return <Fragment key={r.d.id}>{first && <h3>{head}</h3>}<button type="button" data-first={lead === r.d.id || undefined} data-part={r.d.id} class={`part ${r.state} ${r.can ? '' : 'no'} ${at === r.d.id ? 'at' : ''}`} aria-disabled={!r.can} {...pick(r.d.id, () => take(r))}><Pic d={r.d} dead={r.state === 'broken'} hidden={r.state === 'locked'} />{r.state === 'locked' ? <span class="tx"><b>{t?.text ?? 'Nobody knows yet'}</b>{t && <Progress have={t.have} goal={t.goal} />}</span> : <><span class="tx"><b>{r.d.name}<Mark n={markOf(s, r.d.id)} />{s.fresh.includes(r.d.id) && <em class="new">New</em>}</b><small>{r.state === 'ready' ? (r.dura < 1 ? conditionText(r.dura) : 'Ready') : <CostList c={r.cost} have={s.mats} />}</small></span><i class={diff >= 0 ? 'up' : 'down'} aria-label={diff >= 0 ? 'better overall' : 'worse overall'}>{diff > 0 ? '▲' : diff < 0 ? '▼' : '='}</i></>}</button></Fragment>; })}</div>
    <div class={'detail ' + (here ? '' : 'idle')}>{here && here.state === 'locked' ? <p class="dim">A design you have not worked out yet.</p> : here ? <><h3>{here.d.name}</h3><PartText d={here.d} mark={markOf(s, here.d.id)} b={here.after} /><Compare a={b} b={here.after} />{input.device === 'touch' && <Btn kind="go" big disabled={!here.can} onClick={() => take(here)}>{VERB[here.state]}</Btn>}</> : cd ? <><h3>{cd.name}</h3><PartText d={cd} mark={mk} b={b} /><p class="flavor">{cd.desc}</p></> : <p class="dim">{isWeaponSlot(slotType(slot)) ? `Weapons fire by themselves. Leaving this empty makes the others hit ${FOCUS * 100}% harder.` : 'Pick a part to see what it changes.'}</p>}</div></Plate>;
}
/** Panel heading. LB and RB step to the next mount, so a whole mech can be fitted without leaving the list. */
const Head = ({ title, step }: { title: string; step?: (d: number) => void }) => { const turn = (d: number) => step && (input.device === 'touch' ? <button type="button" class="x" aria-label={d < 0 ? 'Previous mount' : 'Next mount'} onClick={() => step(d)}>{d < 0 ? '◀' : '▶'}</button> : <Key a={d < 0 ? 'prev' : 'next'} />); return <header>{turn(-1)}<h2>{title}</h2>{turn(1)}<button type="button" class="x shut" aria-label="Close" onClick={() => { click('back'); open(null); }}><Key a="back" /><Icon n="cancel" /></button></header>; };

/* ───────── frames ───────── */
const mounts = (c: ChassisDef) => { const w = c.slots.filter((x) => isWeaponSlot(x.type)).length, mod = c.slots.filter((x) => x.type === 'mod').length, bk = c.slots.filter((x) => x.type === 'back').length; return `${w} weapon ${w > 1 ? 'mounts' : 'mount'}, ${bk ? `${bk} back, ` : ''}${mod} ${mod > 1 ? 'modules' : 'module'}`; };
const FramePic = ({ id, hidden, dead }: { id: string; hidden?: boolean; dead?: boolean }) => { const u = thumb('chassis:' + id); return <span class={`pic ${hidden ? 'plan' : ''} ${dead ? 'dead' : ''}`}>{u ? <img src={u} alt="" /> : <Icon n="battle-mech" />}</span>; };
function FramePanel({ m, s }: { m: Mech; s: Save }) {
  const c = CHASSIS[m.chassis], id = 'c:' + c.id, up = markCost(s, id), mk = markOf(s, id), room = frameSlots(s) - s.mechs.length; const [at, pick] = usePick('');
  useEffect(() => { G.preview = at && s.blueprints.includes('c:' + at) ? { chassis: at } : null; refresh(); }, [at]); useEffect(() => () => { G.preview = null; s.fresh = s.fresh.filter((x) => !x.startsWith('c:')); }, []);
  const list = CHASSIS_LIST.map((x) => ({ x, own: s.blueprints.includes('c:' + x.id), can: canPay(s.mats, x.cost) })).sort((a, b) => +b.own - +a.own || +b.can - +a.can || a.x.tier - b.x.tier); const frameFix = mechRepairCost({ ...m, parts: {} });
  const build = (x: ChassisDef, ok: boolean) => { if (!ok) return click('error'); act(() => { const old = activeMech(s), n = buildFrame(s, x.id); if (n) { modal(() => <div class="ask"><h2>{x.name} built</h2><p>Move the parts from {old.name} onto it?</p><div class="row"><Btn kind="go" first snd="attach" onClick={() => { act(() => moveParts(s, old, n)); modal(null); }}>Move what fits</Btn><Btn onClick={() => modal(null)}>Leave it bare</Btn></div></div>); open(null); } }, 'build'); };
  return <Plate class="picker" scope><Head title="Frame" /><div class="scroll"><div class="cur"><div class="line"><FramePic id={c.id} dead={m.hull <= 0} /><div><b>{c.name}<Mark n={mk} /></b><Bar v={m.hull} c={duraColor(m.hull)} label={conditionText(m.hull)} /></div></div><p>{c.trait}</p><p class="dim">{mounts(c)}. {m.runs ? `${m.runs} ${m.runs > 1 ? 'runs' : 'run'}, ${m.kills.toLocaleString('en-US')} kills.` : 'Never been out.'}</p>
    <div class="row">{m.hull < 1 && <Btn icon="auto-repair" snd="weld" disabled={!canPay(s.mats, frameFix)} onClick={() => act(() => { pay(s, frameFix); m.hull = 1; })}>Repair <CostList c={frameFix} have={s.mats} /></Btn>}{up && <Btn icon="upgrade" snd="build" disabled={!canPay(s.mats, up)} why={`Improves the design: every ${c.name} becomes Mk ${roman(mk + 1)}.`} onClick={() => act(() => improve(s, id))}>Improve <CostList c={up} have={s.mats} /></Btn>}<Btn first icon="paint-roller" onClick={() => modal(() => <PaintBox m={m} />)}>Paint</Btn><Btn icon="pencil" onClick={() => modal(() => <Rename m={m} />)}>Rename</Btn>{s.mechs.length > 1 && <Btn kind="ghost" icon="recycle" onClick={() => modal(() => <div class="ask"><h2>Take {m.name} apart?</h2><p>Its parts go on the shelf and you get {m.hull > 0 ? 'half' : 'a quarter'} of the frame's materials back.</p><div class="row"><Btn first onClick={() => modal(null)}>Keep it</Btn><Btn kind="bad" snd="scrap" onClick={() => { modal(null); act(() => { dismantle(s, m); }); }}>Take it apart</Btn></div></div>)}>Dismantle</Btn>}</div></div>
    {s.mechs.length > 1 && <><h3>Switch to</h3>{s.mechs.filter((x) => x !== m).map((x) => <button type="button" key={x.uid} class="part ready" onClick={() => act(() => { s.active = x.uid; open(null); }, 'step')}><FramePic id={x.chassis} dead={x.hull <= 0} /><span class="tx"><b>{x.name}</b><small>{CHASSIS[x.chassis].name}. {x.hull <= 0 ? 'Broken.' : damaged(x) ? 'Needs repairs.' : 'Ready.'}</small></span></button>)}</>}
    <h3>{room > 0 ? `Build another, room for ${room}` : `Build another: all ${frameSlots(s)} bays are full`}</h3>{list.map(({ x, own, can }) => { const t = own ? null : teacher(s, 'c:' + x.id), ok = own && can && room > 0; return <button type="button" key={x.id} class={`part ${own ? 'make' : 'locked'} ${ok ? '' : 'no'} ${at === x.id ? 'at' : ''}`} aria-disabled={!ok} {...pick(x.id, () => build(x, ok))}><FramePic id={x.id} hidden={!own} />{own ? <span class="tx"><b>{x.name}{s.fresh.includes('c:' + x.id) && <em class="new">New</em>}</b><small><CostList c={x.cost} have={s.mats} /></small></span> : <span class="tx"><b>{t?.text}</b>{t && <Progress have={t.have} goal={t.goal} />}</span>}</button>; })}</div>
    {at && s.blueprints.includes('c:' + at) && <div class="detail"><h3>{CHASSIS[at].name}</h3><p class="tags"><Tag t={CHASSIS[at].tag} /></p><p>{CHASSIS[at].trait}</p><p class="dim">{mounts(CHASSIS[at])}. {CHASSIS[at].stats.hull} hull.</p><p class="flavor">{CHASSIS[at].desc}</p>{input.device === 'touch' && <Btn kind="go" big disabled={room < 1 || !canPay(s.mats, CHASSIS[at].cost)} onClick={() => build(CHASSIS[at], true)}>Build it</Btn>}</div>}</Plate>;
}
function Rename({ m }: { m: Mech }) { const [v, set] = useState(m.name); const done = () => { act(() => { m.name = v.trim() || randomName(); }); modal(null); }; return <form class="ask" onSubmit={(e) => { e.preventDefault(); done(); }}><h2>Rename</h2><input {...leave} maxLength={20} value={v} aria-label="Mech name" onInput={(e) => set((e.target as HTMLInputElement).value)} /><div class="row"><Btn kind="go" first onClick={done}>Paint it on</Btn><Btn icon="card-random" onClick={() => set(randomName())}>Another name</Btn></div></form>; }
function PaintBox({ m }: { m: Mech }) {
  const s = G.save!; return <div class="paintbox"><h2>Paint</h2><div class="cans">{PAINTS.map((p, i) => { const own = s.paints.includes(p.id); return <button type="button" key={p.id} data-first={!i || undefined} class={own ? '' : 'lock'} aria-disabled={!own} onClick={() => { if (!own) return click('error'); act(() => { m.paint = { a: p.a, b: p.b, c: p.c }; }, 'attach'); }}><i style={{ background: `linear-gradient(120deg,${p.a} 48%,${p.b} 48% 80%,${p.c} 80%)` }} /><span>{own ? p.name : teacher(s, 'p:' + p.id)?.text}</span></button>; })}</div>{input.device !== 'pad' && <div class="mix">{(['a', 'b', 'c'] as const).map((k) => <label key={k}><input type="color" value={m.paint[k]} onInput={(e) => { m.paint[k] = (e.target as HTMLInputElement).value; act(() => 0); }} />{{ a: 'Main', b: 'Second', c: 'Glow' }[k]}</label>)}</div>}<Btn kind="go" onClick={() => modal(null)}>Done</Btn></div>;
}

export function Bay() {
  const s = G.save!, m = activeMech(s), b = computeBuild(m, s), k = G.slot && (G.slot === 'frame' || has(m, G.slot)) ? G.slot : null; const mine = ORDER.filter((x) => has(m, x));
  useBack(() => { click('back'); open(null); }, !!k); const step = (d: number) => { click('step'); open(mine[(mine.indexOf(k!) + d + mine.length) % mine.length]); }; useTabs(step, !!k && k !== 'frame'); useFirstFocus(k + m.uid); useEffect(() => () => { last = 'frame'; }, []);
  return <div class={'bay ' + (k ? 'open' : '')}><button type="button" class={'framebtn ' + (k === 'frame' ? 'on' : '')} data-slot="frame" data-first={last === 'frame' || undefined} onClick={() => { click(); open(k === 'frame' ? null : 'frame'); }}><b>{m.name}</b><small>{CHASSIS[m.chassis].name} frame<Mark n={markOf(s, 'c:' + m.chassis)} />{m.hull < 1 && <em class={m.hull <= 0 ? 'bad' : ''} style={{ color: m.hull > 0 ? duraColor(m.hull) : undefined }}>{conditionText(m.hull)}</em>}</small></button>
    <div class="col l">{LEFT.map((x) => <Slot key={x} k={x} m={m} s={s} />)}</div><Window>{!k && <Radio />}</Window><div class="col r">{RIGHT.map((x) => <Slot key={x} k={x} m={m} s={s} />)}</div><div class="mods">{MODS.map((x) => <Slot key={x} k={x} m={m} s={s} />)}</div><Lines m={m} />
    {k === 'frame' ? <FramePanel key={m.uid} m={m} s={s} /> : k ? <PartPanel key={k} m={m} s={s} slot={k} b={b} step={step} /> : <Summary m={m} b={b} />}</div>;
}
