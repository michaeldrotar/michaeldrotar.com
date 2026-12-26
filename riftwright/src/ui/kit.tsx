import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { ABILITIES, describeAbility } from '../data/abilities';
import { FAMILIES, TAGS, masteryLevel } from '../data/families';
import { MATS, MAT_IDS } from '../data/materials';
import { PARTS, SLOT_LABEL, SLOT_NAME } from '../data/parts';
import { PROJECTS, projectText } from '../data/projects';
import { BOSS_NAMES } from '../data/story';
import { SYNERGY } from '../data/synergies';
import type { AbilityDef, Aim, Cost, DmgType, Mat, PartDef, SlotType, Status, Tag as Family, WeaponDef, WeaponKind } from '../data/types';
import { weaponDps } from '../game/build';
import type { Save } from '../game/model';
import { nameOf, projectProgress } from '../game/workshop';
import { roman } from '../core/util';
import { input, type Action } from '../core/input';
import { ICONS } from './icons.gen';
import { moveFocus } from './nav';
import { G, click, tip, tipState } from './state';

/* ───────── small pieces ───────── */
export const Icon = ({ n, c, s, class: k }: { n: string; c?: string; s?: number; class?: string }) => { if (!ICONS[n]) console.error('missing icon', n); return <svg class={'ic ' + (k ?? '')} viewBox="0 0 512 512" aria-hidden="true" style={{ color: c, width: s && `${s}rem`, height: s && `${s}rem` }}><path fill="currentColor" d={ICONS[n]} /></svg>; };
/** The button to press for an action on the device in use. Nothing on touch, or while a mouse is pointing. */
export const Key = ({ a, always }: { a: Action; always?: boolean }) => { const g = input.device === 'mouse' && !always ? '' : input.glyph(a); return g ? <kbd class={input.device === 'pad' ? 'pad' : ''}>{g}</kbd> : null; };
type BtnP = { children: ComponentChildren; onClick?: () => void; kind?: 'go' | 'bad' | 'plain' | 'ghost'; disabled?: boolean; why?: string; class?: string; icon?: string; snd?: string; k?: Action; big?: boolean; first?: boolean };
/** Disabled buttons still explain themselves on hover and focus. */
export const Btn = ({ children, onClick, kind = 'plain', disabled, why, class: c, icon, snd, k, big, first }: BtnP) => <button type="button" class={`btn ${kind} ${big ? 'big' : ''} ${c ?? ''}`} aria-disabled={disabled} data-first={first || undefined} {...(why ? tip(() => <p>{why}</p>, 80) : {})} onMouseOver={() => !disabled && click('hover')} onClick={() => { if (disabled) return click('error'); click(snd ?? 'click'); onClick?.(); }}>{icon && <Icon n={icon} />}<span>{children}</span>{k && <Key a={k} />}</button>;
export const Plate = ({ children, class: c, title, side, style, scope }: { children: ComponentChildren; class?: string; title?: ComponentChildren; side?: ComponentChildren; style?: Record<string, string | number>; scope?: boolean }) => <section class={'plate ' + (c ?? '')} style={style} data-scope={scope || undefined}>{title && <header><h2>{title}</h2>{side}</header>}{children}</section>;
export const Bar = ({ v, c = 'var(--haz)', ghost, class: k, label }: { v: number; c?: string; ghost?: number; class?: string; label?: string }) => <div class={'bar ' + (k ?? '')} role="img" aria-label={label ?? `${Math.round(v * 100)}%`}>{ghost !== undefined && <i class="ghost" style={{ width: `${Math.min(100, ghost * 100)}%` }} />}<i style={{ width: `${Math.max(0, Math.min(100, v * 100))}%`, background: c }} />{label && <b>{label}</b>}</div>;
export const MatIcon = ({ m, s }: { m: Mat; s?: number }) => <Icon n={MATS[m].icon} c={MATS[m].color} s={s} />;
/** Price list. Anything short is marked with how much is missing as well as color. */
export const CostList = ({ c, have, plus }: { c: Cost; have?: Cost; plus?: boolean }) => <span class="cost">{MAT_IDS.filter((m) => c[m]).map((m) => { const low = have && (have[m] ?? 0) < c[m]!; return <span key={m} class={low ? 'low' : ''} aria-label={`${c[m]} ${MATS[m].name}${low ? `, you have ${have[m] ?? 0}` : ''}`}><MatIcon m={m} /><b>{plus ? '+' : ''}{count(c[m]!)}</b>{low && <em>!</em>}</span>; })}{!MAT_IDS.some((m) => c[m]) && <span class="free"><b>{plus ? 'Nothing' : 'Free'}</b></span>}</span>;
export const Tag = ({ t }: { t: Family }) => <span class="tag" style={{ color: FAMILIES[t].color }}><Icon n={FAMILIES[t].icon} />{FAMILIES[t].name}</span>;
export const Empty = ({ icon, children }: { icon: string; children: ComponentChildren }) => <div class="empty"><Icon n={icon} s={3} /><p>{children}</p></div>;
export const Pips = ({ n, of }: { n: number; of: number }) => <span class="pips" role="img" aria-label={`${n} of ${of}`}>{Array.from({ length: of }, (_, i) => <i key={i} class={i < n ? 'on' : ''} />)}</span>;
export const duraColor = (v: number) => (v <= 0 ? '#6a6358' : v < 0.3 ? '#e0533a' : v < 0.65 ? '#e6a545' : '#6fc3a0');
export const conditionText = (v: number) => (v <= 0 ? 'Broken' : v >= 1 ? 'Sound' : `${Math.max(1, Math.round(v * 100))}% sound`);
export const Mark = ({ n }: { n: number }) => (n > 1 ? <span class="mk">Mk {roman(n)}</span> : null);
export const SLOT_ICON: Record<string, string> = { head: 'cyber-eye', arm: 'mechanical-arm', shoulder: 'missile-launcher', back: 'battery-pack', legs: 'robot-leg', mod: 'processor' };
export const DMG: Record<DmgType, string> = { kin: 'kinetic', therm: 'thermal', arc: 'arc', cryo: 'cryo', void: 'void', bio: 'bio' };

/* ───────── pictures ───────── */
export const thumb = (key: string) => G.thumbs?.get(key) ?? '';
/** `hidden` draws only the outline on blueprint paper: something the builder has yet to work out. */
export const Pic = ({ d, dead, hidden, class: k }: { d: PartDef; dead?: boolean; hidden?: boolean; class?: string }) => { const u = d.slot === 'mod' ? '' : thumb(`${d.slot}:${d.id}`); return <span class={`pic ${dead ? 'dead' : ''} ${hidden ? 'plan' : ''} ${k ?? ''}`}>{u ? <img src={u} alt="" draggable={false} /> : <Icon n={d.slot === 'mod' ? d.icon : SLOT_ICON[d.slot]} />}</span>; };
/** Picture of anything that can be learned: a part, 'c:' chassis, 's:' synergy or 'p:' paint. */
export function LearnPic({ id, hidden }: { id: string; hidden?: boolean }) {
  if (PARTS[id]) return <Pic d={PARTS[id]} hidden={hidden} />; const u = id.startsWith('c:') ? thumb('chassis:' + id.slice(2)) : ''; const icon = id.startsWith('s:') ? SYNERGY[id.slice(2)].icon : id.startsWith('p:') ? 'paint-roller' : 'battle-mech';
  return <span class={'pic ' + (hidden ? 'plan' : '')}>{u ? <img src={u} alt="" draggable={false} /> : <Icon n={icon} />}</span>;
}
export const AlienPic = ({ id, hidden }: { id: string; hidden?: boolean }) => { const u = thumb('alien:' + id); return <span class={'pic alien ' + (hidden ? 'plan' : '')}>{u ? <img src={u} alt="" draggable={false} /> : <Icon n="alien-bug" />}</span>; };
/** Marks the part of the page the mech is shown through; the camera frames it to fit. */
export function Window({ class: c, children }: { class?: string; children?: ComponentChildren }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { const f = () => { const r = ref.current?.getBoundingClientRect(); if (r && G.hangar) G.hangar.frame = r.width > 40 && r.height > 40 ? { x: r.left, y: r.top, w: r.width, h: r.height } : null; }; f(); const o = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(f); if (ref.current) o?.observe(ref.current); addEventListener('resize', f); return () => { o?.disconnect(); removeEventListener('resize', f); if (G.hangar) G.hangar.frame = null; }; }, []);
  return <div class={'window ' + (c ?? '')} ref={ref}>{children}</div>;
}

/* ───────── words ───────── */
export const count = (n: number) => Math.round(n).toLocaleString('en-US');
export const kindOf = (id: string) => (id.startsWith('c:') ? 'Frame' : id.startsWith('s:') ? 'Synergy' : id.startsWith('p:') ? 'Paint' : SLOT_LABEL[PARTS[id].slot]);
export { nameOf };
const PREY: Record<Aim, string> = { near: 'the nearest alien', big: 'the biggest alien', pack: 'the thickest crowd', fresh: 'aliens it has not touched yet', weak: 'the weakest alien', self: 'whatever is close' };
const DOES: Record<WeaponKind, (t: string, d: WeaponDef) => string> = {
  gun: (t) => `Shoots ${t}`, melee: (t) => `Strikes ${t} up close`, cone: (t) => `Sprays ${t}`, beam: (t) => `Holds a beam on ${t}`, lob: (t) => `Lobs shells at ${t}`, homing: (t) => `Fires homing shots at ${t}`, chain: (t) => `Arcs lightning from ${t} to others`, drone: (_, d) => `Keeps ${d.count ?? 1} drones flying around you`, turret: () => 'Sets up turrets where you stand', mines: () => 'Drops mines behind you',
  orbit: () => 'Circles you with blades', nova: () => 'Bursts in a ring around you', strike: (t) => `Calls strikes down on ${t}`, well: (t) => `Pulls ${t} into a gravity well`, mender: () => 'Repairs you as you fight', ward: () => 'Wraps you in a shield',
};
const LEAVES: Record<Status, string> = { burn: 'sets them on fire', chill: 'slows, then freezes them', shock: 'shocks them', corrode: 'eats their armor' };
export const weaponLine = (d: WeaponDef) => DOES[d.kind](PREY[d.aim], d) + (d.status ? ` and ${LEAVES[d.status]}` : '') + '.';
/** What the number on a weapon stands for: most hurt, a few mend or shield. */
export const weaponRate = (d: WeaponDef, pow = 1) => { const n = Math.max(1, Math.round((d.kind === 'mender' ? (d.heal ?? 0) * d.rate : d.kind === 'ward' ? (d.shield ?? 0) * d.rate : weaponDps(d)) * pow)); return `${n} ${d.kind === 'mender' ? 'hull repaired' : d.kind === 'ward' ? 'shield' : `${DMG[d.dt]} damage`} per second`; };
export const AbilityInfo = ({ a, pow = 1, k }: { a: AbilityDef; pow?: number; k?: Action }) => <div class="abil"><Icon n={a.icon} /><div><h4>{a.name}{k && <Key a={k} always />}<small>{a.cd} s cooldown</small></h4><p>{describeAbility(a, pow)}</p></div></div>;
export const AB_KEYS: Action[] = ['ab0', 'ab1', 'ab2', 'ab3'];
export const abilityOf = (d: PartDef) => (d.ability ? ABILITIES[d.ability] : null);
const boss = (id: string) => BOSS_NAMES[id] ?? id;
export const taskOf = (id: string) => projectText(PROJECTS.find((p) => p.id === id)!, boss);
/** Where the builder will pick something up, and how far along that is. */
export function teacher(s: Save, id: string): { text: string; have: number; goal: number } | null {
  const p = PROJECTS.find((x) => x.teaches === id); if (p) return { text: projectText(p, boss), have: projectProgress(s, p), goal: p.goal };
  for (const t of TAGS) { const i = FAMILIES[t].mastery.findIndex((m) => m.bp === id || (m.synergy && 's:' + m.synergy === id)); if (i >= 0) return { text: `Reach ${FAMILIES[t].name} mastery ${i + 1}`, have: Math.min(i + 1, masteryLevel(s.mastery[t] ?? 0).level), goal: i + 1 }; }
  return null;
}
export const Progress = ({ have, goal }: { have: number; goal: number }) => <Bar v={have / goal} label={goal > 1 ? `${count(have)} / ${count(goal)}` : have ? 'Done' : 'Not yet'} />;
export const known = (s: Save, id: string) => (id.startsWith('s:') ? s.synergies.includes(id.slice(2)) : id.startsWith('p:') ? s.paints.includes(id.slice(2)) : s.blueprints.includes(id));
export const slotName = (key: string) => SLOT_NAME[key] ?? key;
export const slotType = (key: string): SlotType => (key.startsWith('arm') ? 'arm' : key.startsWith('sho') ? 'shoulder' : key.startsWith('back') ? 'back' : key.startsWith('mod') ? 'mod' : (key as SlotType));

/** Lists where hovering or focusing shows details and pressing acts. A finger has no hover, so its first tap only shows. */
export function usePick<T>(initial: T): [T, (id: T, act: () => void) => Record<string, unknown>, (id: T) => void] {
  const [at, set] = useState(initial); return [at, (id, act) => ({ onMouseEnter: () => { if (input.device !== 'touch') set(id); }, onFocus: () => { if (input.device !== 'touch') set(id); }, onClick: () => { if (input.device === 'touch' && at !== id) { click(); return set(id); } act(); } }), set];
}

/** Text boxes keep the arrow keys to themselves. Up and down have nothing to do in ours, so they move on. */
export const leave = { onKeyDown: (e: KeyboardEvent) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); moveFocus(e.key === 'ArrowUp' ? 'up' : 'down'); } } };

export function TipLayer() {
  const [, set] = useState(0); useEffect(() => { tipState.set = () => set((n) => n + 1); }, []); const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { const e = ref.current; if (!e) return; const r = e.getBoundingClientRect(), m = 10; let x = tipState.x + tipState.w + m, y = tipState.y; if (x + r.width > innerWidth - m) x = tipState.x - r.width - m; if (x < m) { x = Math.max(m, Math.min(innerWidth - r.width - m, tipState.x)); y = tipState.y - r.height - m; if (y < m) y = tipState.y + tipState.h + m; } y = Math.max(m, Math.min(innerHeight - r.height - m, y)); e.style.transform = `translate(${x}px,${y}px)`; e.style.opacity = '1'; });
  return tipState.node ? <div class="tip" ref={ref} role="tooltip" style={{ opacity: 0 }}>{tipState.node()}</div> : null;
}
