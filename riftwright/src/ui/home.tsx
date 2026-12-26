import { useEffect, useState } from 'preact/hooks';
import { MATS, MAT_IDS, canPay, isFree } from '../data/materials';
import { CHASSIS } from '../data/parts';
import { MAP, MAPS, MAX_THREAT, type MapDef } from '../data/maps';
import { SKILLS } from '../data/skills';
import { BOSS_NAMES, COMMS, FRONTS, SPEAKERS } from '../data/story';
import { computeBuild } from '../game/build';
import type { Mech, Save } from '../game/model';
import { activeMech, canDeploy, canTrain, damaged, giveJunker, mapOpen, maxThreat, mechRepairCost, needsJunker, nextMap, record, repairCost, repairMech } from '../game/workshop';
import { lookOf, type MechLook } from '../render/mech';
import type { Shot } from '../render/hangar';
import { clock } from '../core/util';
import { audio } from '../audio/audio';
import { Bay } from './bay';
import { Archive } from './archive';
import { Projects, Training } from './growth';
import { AlienPic, Btn, CostList, Icon, Key, MatIcon, Plate, Window, conditionText, thumb, count } from './kit';
import { useBack, useFirstFocus, useTabs } from './nav';
import { G, act, click, modal, refresh, tip, type Station } from './state';
import { SettingsBox } from './title';
import { Vista } from './vista';

const STATIONS: { id: Station; name: string; icon: string; shot: Shot }[] = [
  { id: 'deploy', name: 'Deploy', icon: 'treasure-map', shot: 'deploy' }, { id: 'bay', name: 'Mech bay', icon: 'battle-mech', shot: 'bay' }, { id: 'training', name: 'Training', icon: 'skills', shot: 'rest' }, { id: 'projects', name: 'Projects', icon: 'armor-blueprint', shot: 'rest' }, { id: 'archive', name: 'Archive', icon: 'archive-research', shot: 'rest' },
];
export const goStation = (id: Station) => { G.station = id; G.slot = null; G.preview = null; if (G.hangar) G.hangar.focusSlot = null; refresh(); };
/** Keeps the 3D workshop in step with the save and any part being previewed. */
function syncHangar(s: Save) {
  if (!G.hangar) return; const m = activeMech(s); let look: MechLook = lookOf(m); const p = G.preview;
  if (p?.chassis) { const ch = CHASSIS[p.chassis], parts: MechLook['parts'] = {}; for (const x of ch.slots) if (look.parts[x.key]) parts[x.key] = look.parts[x.key]; parts.legs ??= 'strider'; look = { chassis: p.chassis, parts, paint: m.paint }; } else if (p?.def && p.slot) look = { ...look, parts: { ...look.parts, [p.slot]: p.def } };
  G.hangar.setMech(look, s.mechs.filter((x) => x !== m && x.hull > 0).map((x) => ({ key: x.uid, look: lookOf(x) }))); G.hangar.shot = STATIONS.find((x) => x.id === G.station)!.shot; G.hangar.calm = G.settings.reduced;
}

export function Home() {
  const s = G.save!; syncHangar(s); const to = (id: Station) => { if (G.station === id) return; click('step'); goStation(id); };
  useTabs((d) => to(STATIONS[(STATIONS.findIndex((x) => x.id === G.station) + d + STATIONS.length) % STATIONS.length].id));
  useBack(() => (G.station === 'deploy' ? modal(() => <SettingsBox quit />) : to('deploy'))); useFirstFocus(G.station);
  const V = { deploy: Deploy, bay: Bay, training: Training, projects: Projects, archive: Archive }[G.station]; const flag: Partial<Record<Station, boolean>> = { bay: s.fresh.length > 0, training: SKILLS.some((k) => canTrain(s, k.id)) };
  return <div class={'home st-' + G.station} data-scope><header class="top"><nav class="tabbar"><Key a="prev" always />{STATIONS.map((x) => <button type="button" key={x.id} tabIndex={-1} class={G.station === x.id ? 'on' : ''} aria-current={G.station === x.id ? 'page' : undefined} onClick={() => to(x.id)}><Icon n={x.icon} /><span>{x.name}</span>{flag[x.id] && <i class="dot" role="img" aria-label="something new" />}</button>)}<Key a="next" always /></nav>
    <ul class="mats">{MAT_IDS.map((m) => <li key={m} class={s.mats[m] ? '' : 'zero'} aria-label={`${s.mats[m]} ${MATS[m].name}`} {...tip(() => <><h4>{MATS[m].name}</h4><p>{MATS[m].source}</p></>)}><MatIcon m={m} />{count(s.mats[m])}</li>)}</ul><button type="button" class="gearb" aria-label="Settings" onClick={() => { click(); modal(() => <SettingsBox quit />); }}><Icon n="settings-knobs" /></button></header>
    <main key={G.station} class="stage"><V /></main></div>;
}
/** The radio. It sits over the free part of the workshop and waits; nothing depends on reading it. */
export function Radio() {
  const s = G.save!, id = s.unread[0], c = COMMS.find((x) => x.id === id); const [n, set] = useState(0);
  useEffect(() => { set(0); if (!c) return; audio.play('comm'); const t = setInterval(() => set((x) => { if (x >= c.text.length) clearInterval(t); return x + 2; }), 28); return () => clearInterval(t); }, [id]);
  if (!c) return null; const w = SPEAKERS[c.who], all = n >= c.text.length || G.settings.reduced;
  return <div class="comm" style={{ '--c': w.color }}><Icon n={w.icon} c={w.color} /><div><b>{w.name}</b> <small>{w.role}</small><p aria-label={c.text}>{all ? c.text : <>{c.text.slice(0, n)}<span class="unt">{c.text.slice(n)}</span></>}</p></div><Btn kind="ghost" onClick={() => { if (!all) return set(9999); act(() => { s.unread.shift(); }); }}>{!all ? 'Skip' : s.unread.length > 1 ? 'Next' : 'Close'}</Btn></div>;
}
/** One press puts everything on this mech right, or as much of it as the stores allow. */
export function RepairAll({ m, first, big }: { m: Mech; first?: boolean; big?: boolean }) {
  const s = G.save!; if (!damaged(m)) return null; const cost = mechRepairCost(m), full = canPay(s.mats, cost); const some = full || [mechRepairCost({ ...m, parts: {} }), ...Object.values(m.parts).map((p) => (p ? repairCost(p) : {}))].some((c) => !isFree(c) && canPay(s.mats, c));
  return <Btn icon="auto-repair" class="repair" kind={full ? 'go' : 'plain'} big={big} first={first} snd="weld" disabled={!some} why={some ? undefined : 'Not enough materials for any of it.'} onClick={() => act(() => { repairMech(s, m); })}>{full || !some ? 'Repair all' : 'Repair what you can'} <CostList c={cost} have={s.mats} /></Btn>;
}
export const conditionLine = (m: Mech) => { const broken = Object.values(m.parts).filter((p) => p && p.dura <= 0).length; return m.hull <= 0 ? 'The frame is broken.' : broken ? `${broken} broken ${broken > 1 ? 'parts' : 'part'}.` : damaged(m) ? `Worn. Frame ${conditionText(m.hull).toLowerCase()}.` : ''; };

/* ───────── deploy ───────── */
const chosen = { save: '', map: '', threat: 1 };
export const chooseFront = (map: string, threat = 1) => { chosen.map = map; chosen.threat = threat; };
const GROUND = { sand: 'Deep sand', mud: 'Mud', ice: 'Ice', lava: 'Lava' };
function Front({ s, d, grip }: { s: Save; d: MapDef; grip: string[] }) {
  const f = FRONTS[d.id], r = record(s, d.id), open = mapOpen(s, d.id), top = maxThreat(s, d.id); const slow = d.terrain.filter((t) => !grip.includes(t));
  return <><div class="view"><Vista biome={d.biome} locked={!open} /><div><h1>{d.name}</h1><p>{f.tagline}</p></div></div><div class="body"><p class="brief">{f.brief}</p>
    {!open ? <p class="lock"><Icon n="padlock" />Win at {MAP[d.needs!].name} to open this front.</p> : <><dl class="facts">
      <div><Icon n={d.stance === 'defend' ? 'checked-shield' : 'crossed-swords'} /><dt>{d.stance === 'defend' ? 'Defend' : 'Attack'}</dt><dd>{d.stance === 'defend' ? `Keep the ${d.base.toLowerCase()} standing` : `Close the portals, protect the ${d.base.toLowerCase()}`}</dd></div>
      <div><Icon n="magic-portal" /><dt>Portals</dt><dd>{d.portals[0] === d.portals[1] ? `${d.portals[0]} at a time` : `${d.portals[0]} at first, up to ${d.portals[1]}`}</dd></div>
      <div class={slow.length ? 'warn' : ''}><Icon n="boot-prints" /><dt>Ground</dt><dd>{!d.terrain.length ? 'Firm all the way' : <>{d.terrain.map((t, i) => (i ? GROUND[t].toLowerCase() : GROUND[t])).join(' and ')}. {slow.length ? `Your legs will slow down${slow.length < d.terrain.length ? ` on ${slow[0]}` : ''}.` : 'Your legs can handle it.'}</>}</dd></div>
      <div><Icon n="cardboard-box" /><dt>Salvage</dt><dd>{d.yields.map((m) => <span key={m}><MatIcon m={m} /> {MATS[m].name}</span>)}</dd></div>
    </dl><div class="boss"><AlienPic id={d.boss} /><div><b>{BOSS_NAMES[d.boss]}</b><span>{f.boss.title}. Arrives at 20 minutes.</span></div></div>
    <div class="threat"><h3>Threat</h3><div class="seg">{Array.from({ length: MAX_THREAT }, (_, i) => { const t = i + 1, can = t <= top; return <button type="button" key={t} class={chosen.threat === t ? 'on' : ''} aria-pressed={chosen.threat === t} aria-disabled={!can} aria-label={`Threat ${t}${can ? '' : ', locked'}`} onClick={() => { if (!can) return click('error'); click(); chosen.threat = t; refresh(); }}>{can ? t : <Icon n="padlock" />}</button>; })}</div><p>{chosen.threat > 1 ? `Tougher aliens, ${(chosen.threat - 1) * 25}% more Valor and Insight.` : 'As it comes.'} {top < MAX_THREAT && `Win at ${top} to open ${top + 1}.`}</p></div>
    {r.runs > 0 && <p class="best"><Icon n="trophy" />{r.wins ? `Won ${r.wins} of ${r.runs}, best at threat ${r.threat}` : `Longest stand ${clock(r.best)} in ${r.runs} ${r.runs > 1 ? 'runs' : 'run'}`}</p>}</>}</div></>;
}
export function Deploy() {
  const s = G.save!, m = activeMech(s), b = computeBuild(m, s); const key = s.slot + ':' + s.created; if (chosen.save !== key) { chosen.save = key; chooseFront(nextMap(s)); } if (!MAP[chosen.map]) chooseFront(nextMap(s));
  const d = MAP[chosen.map], open = mapOpen(s, d.id); chosen.threat = Math.min(chosen.threat, open ? maxThreat(s, d.id) : 1); const junk = needsJunker(s), fit = canDeploy(m, s), state = conditionLine(m), broken = m.hull <= 0 || Object.values(m.parts).some((p) => p && p.dura <= 0);
  useEffect(() => { document.querySelector('.route .on')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }, [d.id]);
  const launch = () => { modal(null); audio.play('launch'); G.startBattle(d.id, chosen.threat); };
  const send = () => { if (s.count.runs) return launch(); modal(() => <div class="ask"><h2>No turning back</h2><p>A run lasts 20 minutes, and the mech stays until it is over. If it falls, everything on it comes home broken and some parts do not come home at all.</p><div class="row"><Btn kind="go" big first icon="battle-mech" onClick={launch}>Send it</Btn><Btn onClick={() => modal(null)}>Not yet</Btn></div></div>); };
  return <div class="deploy"><nav class="route" aria-label="Fronts">{MAPS.map((x, i) => { const ok = mapOpen(s, x.id), r = record(s, x.id), on = x.id === d.id; return <button type="button" key={x.id} class={`${on ? 'on' : ''} ${ok ? '' : 'shut'} ${r.wins ? 'won' : ''}`} aria-current={on ? 'true' : undefined} onClick={() => { click(); chooseFront(x.id, Math.min(chosen.threat, maxThreat(s, x.id))); refresh(); }}><i>{r.wins ? <Icon n="check-mark" /> : ok ? i + 1 : <Icon n="padlock" />}</i><span><b>{x.name}</b><small>{r.wins ? `Won at threat ${r.threat}` : ok ? (r.runs ? 'Not won yet' : 'New front') : `After ${MAP[x.needs!].name}`}</small></span></button>; })}</nav>
    <div class="mid"><Window /><Radio /><Plate class="mechbar"><div class="who"><b>{m.name}</b><small>{b.title}, {CHASSIS[m.chassis].name} frame</small>{(state || b.issues.length > 0) && <p class="bad"><Icon n="hazard-sign" />{[state, ...b.issues].filter(Boolean).join(' ')}</p>}</div>{s.mechs.length > 1 && <Frames s={s} />}<RepairAll m={m} first={broken} /></Plate></div>
    <div class="right"><Plate class="front"><Front s={s} d={d} grip={b.grip} /></Plate>
      {junk ? <Btn big kind="go" first icon="recycle" snd="build" onClick={() => act(() => giveJunker(s))}>Take Brack's junker, free</Btn> : !fit ? <><p class="why">{m.hull <= 0 ? 'This mech cannot stand until its frame is repaired.' : 'A mech needs at least one working weapon.'}</p><Btn big first icon="battle-mech" onClick={() => goStation('bay')}>Open the mech bay</Btn></> : <Btn big kind="go" first={!broken} icon="battle-mech" class="send" disabled={!open} why={open ? undefined : `Win at ${MAP[d.needs ?? 'farm'].name} first.`} onClick={send}>Deploy</Btn>}</div></div>;
}
/** Switches between built mechs. */
export const Frames = ({ s }: { s: Save }) => <div class="frames">{s.mechs.map((x) => { const u = thumb('chassis:' + x.chassis); return <button type="button" key={x.uid} class={`${x.uid === s.active ? 'on' : ''} ${x.hull <= 0 ? 'dead' : ''}`} aria-pressed={x.uid === s.active} aria-label={`${x.name}, ${CHASSIS[x.chassis].name}`} {...tip(() => <><h4>{x.name}</h4><p>{CHASSIS[x.chassis].name}. {conditionLine(x) || 'Ready.'}</p></>)} onClick={() => act(() => { s.active = x.uid; }, 'step')}>{u ? <img src={u} alt="" /> : <Icon n="battle-mech" />}{damaged(x) && <Icon class="hurt" n="hazard-sign" />}</button>; })}</div>;
