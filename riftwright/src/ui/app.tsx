import { useEffect, useRef, useState } from 'preact/hooks';
import { MAT_IDS, MATS, canPay } from '../data/materials';
import { CHASSIS, CHASSIS_LIST, PARTS, PART_LIST } from '../data/parts';
import { SKILLS } from '../data/skills';
import { COMMS, SPEAKERS } from '../data/story';
import { computeBuild } from '../game/build';
import { buildCost, maxTier } from '../game/economy';
import type { Save } from '../game/model';
import { activeMech, bayCount, checkAchievements, dailySpec, skillReady, toasts, xpNeed, type Toast } from '../game/progress';
import { lookOf, type MechLook } from '../render/mech';
import { fmt } from '../core/util';
import { audio } from '../audio/audio';
import { G, act, click, go, modal, refresh, tip, useG, type Station } from './state';
import { Bar, Btn, Empty, Icon, MatIcon, Scrip, TipLayer } from './kit';
import { Bay } from './bay';
import { Archive, Bench, Dispatch, Fab, Market, Skills } from './stations';
import { War } from './war';
import { NewGame, SettingsBox, Title } from './title';
import { OpScreen, Report, Result } from './op';

const STATIONS: { id: Station; name: string; icon: string }[] = [
  { id: 'bay', name: 'Mech bay', icon: 'battle-mech' }, { id: 'fab', name: 'Fabricator', icon: 'gear-hammer' }, { id: 'bench', name: 'Repair bench', icon: 'auto-repair' }, { id: 'skills', name: 'Builder', icon: 'skills' },
  { id: 'market', name: 'Market', icon: 'shop' }, { id: 'dispatch', name: 'Dispatch', icon: 'radio-tower' }, { id: 'archive', name: 'Archive', icon: 'archive-research' }, { id: 'war', name: 'War table', icon: 'treasure-map' },
];
const SHOT: Record<Station, 'bay' | 'right' | 'left' | 'weld' | 'full'> = { bay: 'bay', fab: 'right', bench: 'weld', skills: 'left', market: 'right', dispatch: 'left', archive: 'left', war: 'full' };
/** One nudge at a time, picked from what the workshop needs most. */
function hint(s: Save): { text: string; to?: Station } | null {
  const m = activeMech(s); const b = m && computeBuild(m, s); const ops = s.count.ops ?? 0;
  if (!s.mechs.some((x) => x.hull > 0)) return { text: 'NO WORKING MECH. OPTIONS: RESTORE A FRAME, BUILD A NEW ONE, OR ASK BRACK FOR A FREE JUNKER AT THE WAR TABLE.', to: 'bench' };
  if (b && b.draw > b.powerCap) return { text: 'POWER DRAW EXCEEDS SUPPLY. REMOVE A PART OR MOUNT A REACTOR.', to: 'bay' };
  if (!ops) return { text: 'YOUR MECH IS READY. THE WAR TABLE IS WHERE IT STOPS BEING READY.', to: 'war' };
  if (m && Object.values(m.parts).some((p) => p && p.dura <= 0)) return { text: 'WRECKED PARTS DETECTED ON THE ACTIVE MECH. RESTORE THEM, OR TAKE THEM OFF AND SCRAP THEM.', to: 'bench' };
  if (s.sp > 0 && SKILLS.some((k) => skillReady(s, k.id) && (s.skills[k.id] ?? 0) < k.max && s.sp >= (k.cost ?? 1))) return { text: `UNSPENT SKILL POINTS: ${s.sp}. SKILLS ARE PERMANENT. MECHS ARE NOT.`, to: 'skills' };
  if (s.contracts.some((c) => c.have >= c.goal)) return { text: 'A CONTRACT IS COMPLETE. DISPATCH OWES YOU.', to: 'dispatch' };
  if (m && b) { const e = CHASSIS[m.chassis].slots.find((x) => !m.parts[x.key] && (s.inv.some((p) => p.dura > 0 && PARTS[p.def].slot === x.type) || PART_LIST.some((p) => p.slot === x.type && s.blueprints.includes(p.id) && p.tier <= maxTier(s) && canPay(s.mats, buildCost(s, p))))); if (e) { const have = s.inv.some((p) => p.dura > 0 && PARTS[p.def].slot === e.type); return { text: `EMPTY MOUNT: ${e.label.toUpperCase()}. ${have ? 'A MATCHING PART IS IN STORAGE.' : 'YOU CAN AFFORD TO BUILD SOMETHING FOR IT.'}`, to: have ? 'bay' : 'fab' }; } }
  if (s.mechs.length < bayCount(s) && s.mechs.length < 2 && CHASSIS_LIST.some((c) => s.blueprints.includes('c:' + c.id) && c.tier <= maxTier(s) && canPay(s.mats, buildCost(s, c)))) return { text: 'A SECOND CHASSIS IS AFFORDABLE. A SPARE IS INSURANCE.', to: 'fab' };
  return null;
}
const badge = (s: Save, id: Station): number | string => id === 'bench' ? [...s.mechs.flatMap((m) => [m.hull, ...Object.values(m.parts).filter(Boolean).map((p) => p!.dura)]), ...s.inv.map((p) => p.dura)].filter((d) => d <= 0).length : id === 'skills' ? s.sp : id === 'dispatch' ? s.contracts.filter((c) => c.have >= c.goal).length : id === 'war' ? (dailySpec(s).day && !s.daily.done && (s.count.ops ?? 0) > 2 ? '!' : 0) : 0;

/** Keeps the 3D workshop in step with the save and any part being previewed. */
function syncHangar(s: Save) {
  const m = activeMech(s) ?? s.mechs[0]; if (!m) return; let look: MechLook = lookOf(m); const p = G.preview; if (p?.chassis) { const ch = CHASSIS[p.chassis]; const parts: MechLook['parts'] = {}; for (const x of ch.slots) { const same = Object.keys(look.parts).includes(x.key) ? look.parts[x.key] : null; if (same && x.type !== 'mod') parts[x.key] = same; } if (ch.slots.some((x) => x.key === 'legs') && !parts.legs) parts.legs = 'strider'; look = { chassis: p.chassis, parts, paint: m.paint }; } else if (p?.def && p.slot) look = { ...look, parts: { ...look.parts, [p.slot]: p.def } };
  G.hangar.setMech(look, s.mechs.filter((x) => x !== m && x.hull > 0).map((x) => ({ key: x.uid, look: lookOf(x) }))); G.hangar.shot = SHOT[G.station];
}
function Comm() {
  const s = G.save!; const id = s.unread[0]; const c = COMMS.find((x) => x.id === id); const [n, set] = useState(0);
  useEffect(() => { set(0); if (!c) return; audio.play('comm'); const t = setInterval(() => set((x) => { if (x >= c.text.length) clearInterval(t); return x + 2; }), 28); return () => clearInterval(t); }, [id]);
  if (!c) return null; const w = SPEAKERS[c.who]; const done = n >= c.text.length || G.settings.reduced; return <div class="comm" style={{ '--c': w.color }}><Icon n={w.icon} c={w.color} s={4} /><div><b>{w.name}</b> <small>{w.role}</small><p aria-label={c.text}>{G.settings.reduced ? c.text : <>{c.text.slice(0, n)}<span class="unt">{c.text.slice(n)}</span></>}</p></div><Btn onClick={() => { if (!done) return set(9999); act(() => { s.unread.shift(); }); }}>{done ? (s.unread.length > 1 ? 'Next' : 'Close') : 'Skip'}</Btn></div>;
}
function Hangar() {
  const s = G.save!; const need = xpNeed(s.level); syncHangar(s);
  const to = (id: Station) => { if (G.station === id) return; click('step'); G.station = id; G.slot = null; G.hangar.focusSlot = null; G.preview = null; refresh(); };
  useEffect(() => { act(() => checkAchievements(s)); const k = (e: KeyboardEvent) => { const t = e.target as HTMLElement; if (G.modal || /INPUT|TEXTAREA/.test(t.tagName)) return; const i = +e.key - 1; if (STATIONS[i]) to(STATIONS[i].id); if (e.code === 'Escape') { if (G.slot) { G.slot = null; G.hangar.focusSlot = null; refresh(); } else if (G.station !== 'bay') to('bay'); else modal(() => <SettingsBox quit />); } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  const h = G.settings.tips && !s.unread.length ? hint(s) : null; const V = { bay: Bay, fab: Fab, bench: Bench, skills: Skills, market: Market, dispatch: Dispatch, archive: Archive, war: War }[G.station];
  return <div class={'hangar st-' + G.station}><header class="top"><div class="who" {...tip(() => <><h4>Builder level {s.level}</h4><p>{fmt(s.xp)} of {fmt(need)} experience. Each level gives a skill point.</p></>)}><b class="lv">{s.level}</b><div><span>{s.callsign}</span><Bar v={s.xp / need} c="#f2b622" /></div></div>
    <ul class="mats">{MAT_IDS.map((m) => { const n = s.mats[m] ?? 0; if (!n && MATS[m].tier > 2 && !s.count['seen:' + m]) return null; return <li key={m} class={n ? '' : 'zero'} {...tip(() => <><h4>{MATS[m].name}</h4><p>{MATS[m].source}</p></>)}><MatIcon m={m} />{fmt(n)}</li>; })}</ul><div class="purse" {...tip(() => <><h4>Scrip</h4><p>Militia pay. Brack takes it.</p></>)}><Scrip n={s.scrip} /></div><button type="button" class="gearb" aria-label="Settings" onClick={() => { click(); modal(() => <SettingsBox quit />); }}><Icon n="settings-knobs" s={1.6} /></button></header>
    <main key={G.station} class="stage"><V /></main>
    {G.station === 'bay' && s.unread.length ? <Comm /> : null}
    {h && h.to !== G.station && <button type="button" class="hint" onClick={() => h.to && to(h.to)}><Icon n="vintage-robot" c="#5fe0c5" s={1.8} /><span>{h.text}</span></button>}
    <nav class="stations">{STATIONS.map((x, i) => { const n = badge(s, x.id); return <button type="button" key={x.id} class={`${G.station === x.id ? 'on' : ''} to-${x.id}`} aria-current={G.station === x.id} onClick={() => to(x.id)}><Icon n={x.icon} s={2} /><span>{x.name}</span><kbd>{i + 1}</kbd>{n ? <em>{n}</em> : null}</button>; })}</nav></div>;
}
const TI: Record<Toast['kind'], string> = { level: 'upgrade', bp: 'armor-blueprint', ach: 'trophy', info: 'info', warn: 'hazard-sign', doctrine: 'open-book', contract: 'radio-tower' };
function Toasts() {
  const [list, set] = useState<(Toast & { id: number })[]>([]); const id = useRef(0);
  useEffect(() => { const t = setInterval(() => { if (!toasts.length || G.screen === 'battle') return; const x = { ...toasts.shift()!, id: ++id.current }; audio.play(x.kind === 'level' ? 'levelup' : 'ready'); set((l) => [...l.slice(-3), x]); setTimeout(() => set((l) => l.filter((y) => y.id !== x.id)), 5200); }, 420); return () => clearInterval(t); }, []);
  return <div class="toasts" aria-live="polite">{list.map((t) => <div key={t.id} class={'toast ' + t.kind}><Icon n={TI[t.kind]} s={2} /><div><b>{t.title}</b>{t.text && <span>{t.text}</span>}</div></div>)}</div>;
}
function Modal() {
  const ref = useRef<HTMLDivElement>(null); useEffect(() => { const old = document.activeElement as HTMLElement | null; ref.current?.querySelector<HTMLElement>('[autofocus],.btn.go,.btn')?.focus({ focusVisible: false } as FocusOptions); const k = (e: KeyboardEvent) => { if (e.code === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); click('back'); modal(null); } if (e.code === 'Tab' && ref.current) { const f = [...ref.current.querySelectorAll<HTMLElement>('button,input,textarea,a')]; const i = f.indexOf(document.activeElement as HTMLElement); if (e.shiftKey ? i <= 0 : i === f.length - 1 || i < 0) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0]?.focus(); } } }; addEventListener('keydown', k, true); return () => { removeEventListener('keydown', k, true); old?.isConnected && old.focus?.(); }; }, []);
  return <div class="veil front" role="dialog" aria-modal="true" onMouseDown={(e) => { if (e.target === e.currentTarget) { click('back'); modal(null); } }}><section class="plate modal" ref={ref}>{G.modal!()}</section></div>;
}
export function App() {
  useG(); const s = G.screen; const lost = s !== 'title' && s !== 'new' && !G.save;
  useEffect(() => { document.body.dataset.screen = s; }, [s]);
  return <><div class={'screen s-' + s} key={s}>{lost ? <Empty icon="hazard-sign">No workshop is open.<Btn onClick={() => go('title')}>Back to title</Btn></Empty> : s === 'title' ? <Title /> : s === 'new' ? <NewGame /> : s === 'hangar' ? <Hangar /> : s === 'op' ? <OpScreen /> : s === 'report' ? <Report /> : s === 'result' ? <Result /> : null}</div>{G.modal && <Modal key="modal" />}<Toasts />{G.saveWarn && <div class="warnbar"><Icon n="hazard-sign" />This browser is not letting the game save. Export your workshop from the title screen before you close the tab.</div>}<TipLayer /></>;
}
