import { useEffect, useState } from 'preact/hooks';
import * as THREE from 'three';
import { audio } from '../audio/audio';
import { input, type Action } from '../core/input';
import { clamp, clock, fmt } from '../core/util';
import { ABILITIES } from '../data/abilities';
import { describe } from '../data/flags';
import { BOSS_NAMES, SPEAKERS } from '../data/story';
import { SYNERGIES, SYNERGY, SYNERGY_NEED, TRAIT, type Trait } from '../data/synergies';
import { MILESTONES, RARITY } from '../data/upgrades';
import type { RunResult } from '../game/model';
import { activeMech, settle } from '../game/workshop';
import { BattleView, ZOOM } from '../render/battle';
import { cooldown, maxCharges } from '../sim/abilities';
import { QUEST_AT, RUN } from '../sim/director';
import { abilityTraits, armTraits, type Card } from '../sim/draft';
import type { Fx, SayWho } from '../sim/unit';
import { DT, World, idle } from '../sim/world';
import { AB_KEYS, AbilityInfo, Btn, Icon, Key, count } from './kit';
import { Minimap, QUEST_ICON } from './minimap';
import { menuAction, useBack, useFirstFocus } from './nav';
import { Overlay } from './overlay';
import { G, click, go, modal, persist, refresh, setSettings } from './state';
import { SettingsBox } from './title';

/** One run on screen: input goes in, the simulation steps, and the readouts follow. */
export class Battle {
  w: World; v: BattleView; paused = false; big = false; banner: { title: string; sub?: string; tone: string; t: number } | null = null; line: SayWho | null = null; hint = '';
  private acc = 0; private press = idle(); private map: Minimap; private over: Overlay; private root: HTMLElement | null = null; private els = new Map<string, HTMLElement | null>(); private said = new WeakMap<HTMLElement, Record<string, string>>(); private lines: SayWho[] = []; private lineT = 0; private mapT = 0; private stick: { id: number; x: number; y: number; kx: number; ky: number } | null = null; private cursor: { x: number; y: number } | null = null; private off: (() => void)[] = []; private seen = ''; private gp = new THREE.Vector3(); private first: boolean; private low = false; private keepT = 0; private done = false;
  constructor(public mapId: string, public threat: number) {
    const s = G.save!; this.w = new World(activeMech(s), s, { map: mapId, threat, seed: (Math.random() * 2 ** 31) | 0 }); this.v = new BattleView(this.w, G.gfx); this.v.zoom = this.v.zoomT = clamp(ZOOM.start * G.settings.zoom, ZOOM.min, ZOOM.max); if (G.settings.reduced) this.v.intro = 0; this.v.onFx = (f) => this.fx(f); this.map = new Minimap(this.w); this.over = new Overlay(document.getElementById('over') as HTMLCanvasElement, this.w, this.v, this.map); this.first = G.settings.tips && !(s.count.runs ?? 0); input.setLayer('battle'); input.onAction = this.act; this.listen(); this.keep();
  }

  /* ───────── input ───────── */
  private on<T extends Event>(t: EventTarget, k: string, f: (e: T) => void, o?: AddEventListenerOptions) { t.addEventListener(k, f as EventListener, o); this.off.push(() => t.removeEventListener(k, f as EventListener, o)); }
  private listen() {
    const view = document.getElementById('view')!;
    this.on<PointerEvent>(view, 'pointerdown', (e) => { if (this.paused) return; if (e.pointerType === 'mouse') { if (e.button === 0) { this.cursor = { x: e.clientX, y: e.clientY }; view.setPointerCapture(e.pointerId); } else if (e.button === 2) this.act('ab0'); } else if (!this.stick) { this.stick = { id: e.pointerId, x: e.clientX, y: e.clientY, kx: 0, ky: 0 }; view.setPointerCapture(e.pointerId); } });
    this.on<PointerEvent>(view, 'pointermove', (e) => { if (this.cursor && e.pointerType === 'mouse') { this.cursor.x = e.clientX; this.cursor.y = e.clientY; } const s = this.stick; if (!s || s.id !== e.pointerId) return; let x = e.clientX - s.x, y = e.clientY - s.y; const l = Math.hypot(x, y), R = 52; if (l > R) { s.x += x - (x / l) * R; s.y += y - (y / l) * R; x *= R / l; y *= R / l; } s.kx = x; s.ky = y; const m = Math.min(1, l / R), k = m < 0.18 ? 0 : 1 / R; input.touch.x = x * k; input.touch.z = y * k; });
    const end = (e: PointerEvent) => { if (e.pointerType === 'mouse') { this.cursor = null; input.mouse = null; } if (this.stick?.id === e.pointerId) { this.stick = null; input.touch.x = input.touch.z = 0; } }; this.on(view, 'pointerup', end); this.on(view, 'pointercancel', end);
    this.on<WheelEvent>(view, 'wheel', (e) => { if (!this.paused) this.zoomBy(e.deltaY > 0 ? 1.08 : 0.926); }, { passive: true }); this.on(window, 'blur', () => this.pause()); this.on(window, 'pagehide', () => { if (!this.done) this.keep(); }, { capture: true }); this.on<BeforeUnloadEvent>(window, 'beforeunload', (e) => e.preventDefault()); this.on(document, 'visibilitychange', () => { if (document.hidden) this.pause(); }); this.on(window, 'gamepaddisconnected', () => { if (input.device === 'pad') this.pause(); });
  }
  private keep() { G.save!.run = structuredClone(this.result(false)); persist(); this.keepT = 10; }
  zoomBy(k: number) { this.v.zoomT = clamp(this.v.zoomT * k, ZOOM.min, ZOOM.max); }
  act = (a: Action) => {
    if (this.w.over) { if ((a === 'ab0' || a === 'pause') && this.w.endT > 1.5) this.finish(); return; } const p = this.press, i = AB_KEYS.indexOf(a); if (i >= 0) { p.ab[i] = true; this.nudge(i); } else if (a === 'pick0' || a === 'pick1' || a === 'pick2') p.pick = +a[4]; else if (a === 'reroll') p.reroll = true; else if (a === 'banish') p.banish = true; else if (a === 'map') { this.big = !this.big; click(); refresh(); } else if (a === 'pause') this.pause();
  };
  private nudge(i: number) { const e = this.root?.querySelectorAll<HTMLElement>('.ab')[i], a = this.w.abs[i]; if (!e || !a) return; e.classList.remove('used', 'empty'); void e.offsetWidth; e.classList.add(a.charges > 0 ? 'used' : 'empty'); }
  pause() { if (this.paused || this.w.over || this.done) return; this.paused = true; this.big = false; this.stick = null; this.cursor = null; input.setLayer('menu'); input.onAction = menuAction; click('back'); refresh(); }
  resume = () => { if (!this.paused) return; this.paused = false; input.setLayer('battle'); input.onAction = this.act; click(); refresh(); };
  abandon() { this.paused = false; this.w.over = 'dead'; this.finish(); }

  /* ───────── events from the simulation ───────── */
  private fx(f: Fx) {
    const w = this.w, me = w.me; switch (f.k) {
      case 'num': if (G.settings.numbers || f.dt === 'player') this.over.num(f); break; case 'text': this.over.text(f.x, f.z, f.text, f.color); break;
      case 'sfx': { const v = f.v ?? 0.8; if (f.x === undefined) { audio.play(f.id, v); break; } const dx = f.x - me.x, d = Math.hypot(dx, f.z! - me.z), R = 26 * this.v.span; if (d < R) audio.play(f.id, v * (1 - d / R) ** 1.4, dx / 24); break; }
      case 'say': if (f.now) { this.lines = [f.line]; this.lineT = Math.min(this.lineT, 0.2); } else if (this.lines.length < 2) this.lines.push(f.line); break; case 'banner': this.banner = { title: f.title, sub: f.sub, tone: f.tone, t: f.tone === 'boss' ? 3.4 : 2.6 }; if (f.tone === 'boss') audio.mood = 'boss'; refresh(); break;
      case 'milestone': { const a = w.arms.find((x) => x.slot === f.slot); this.banner = { title: f.name, sub: `${a?.name}: ${f.text}`, tone: 'mile', t: 3 }; refresh(); break; } case 'hurt': input.rumble(clamp(0.25 + f.v * 3), 130); audio.play('hit', 1); break; case 'down': input.rumble(1, 700); break; case 'boom': if (f.big) input.rumble(0.35, 110); break;
      case 'pick': if (f.kind === 'xp') audio.play('pickup', 0.5); else if (f.kind === 'mat') { audio.play('loot', 0.35); this.over.text(me.x, me.z, `+${f.v} ${f.mat}`, '#e9e0c9'); } else if (f.kind === 'magnet') audio.play('magnet'); break;
    }
  }

  /* ───────── every frame ───────── */
  mount = (e: HTMLElement | null) => { this.root = e; this.els.clear(); };
  private el(s: string) { if (!this.els.has(s)) this.els.set(s, this.root?.querySelector<HTMLElement>(s) ?? null); const e = this.els.get(s); if (e && !e.isConnected) { this.els.delete(s); return null; } if (!e) this.els.delete(s); return e ?? null; }
  /** Sets text or a style only when it changed. */
  private put(s: string, k: string, v: string) { const e = this.el(s); if (!e) return; let o = this.said.get(e); if (!o) this.said.set(e, (o = {})); if (o[k] === v) return; o[k] = v; if (k === 'text') e.textContent = v; else if (k === 'class') e.className = v; else e.style.setProperty(k, v); }
  frame(dt: number) {
    const w = this.w; if (this.done) return; this.v.shakeAmt = G.settings.reduced ? 0 : G.settings.shake; if (this.paused) { this.v.update(0, this.acc / DT); this.readouts(0); return; }
    if (this.cursor) { this.v.ground(this.cursor.x, this.cursor.y, this.gp); const x = this.gp.x - w.me.x, z = this.gp.z - w.me.z, l = Math.hypot(x, z); input.mouse = l < 0.7 ? { x: 0, z: 0 } : { x: x / Math.max(2.2, l), z: z / Math.max(2.2, l) }; } if (input.zoom) this.zoomBy(1 + input.zoom * dt * 1.2);
    this.acc = Math.min(this.acc + dt, DT * 5); const p = this.press, mv = { x: 0, z: 0 }; input.move(mv); while (this.acc >= DT) { this.acc -= DT; p.mx = mv.x; p.mz = mv.z; w.step(p); p.ab.fill(false); p.pick = -1; p.reroll = p.banish = false; }
    this.v.update(dt, this.acc / DT); audio.intensity = clamp(w.alive / 170 + (w.dir.surge > 0 ? 0.3 : 0) + (w.dir.quest ? 0.15 : 0), 0.15, 1); this.speak(dt); this.readouts(dt); if ((this.keepT -= dt) <= 0) this.keep(); if (w.over && w.endT > (w.over === 'won' ? 5.2 : w.over === 'base' ? 4.2 : 3.4)) this.finish();
  }
  private speak(dt: number) {
    if (this.banner && (this.banner.t -= dt) <= 0) { this.banner = null; refresh(); } if ((this.lineT -= dt) <= 0) { const n = this.lines.shift(); if (n) { this.line = n; this.lineT = 2.6 + n.text.length * 0.045; audio.play('comm', 0.7); refresh(); } else if (this.line) { this.line = null; refresh(); } }
    const d = this.w.draft, q = this.w.dir.quest, key = `${d.offer?.cards.map((c) => c.key + c.rarity).join()}|${d.queue.length}|${d.rerolls}|${d.banishes}|${d.banishing}|${q?.type}|${q?.done === q?.need}|${this.w.arms.map((a) => a.n)}|${!!this.w.dir.boss}|${this.w.over}`; if (key !== this.seen) { this.seen = key; refresh(); } if (this.first) this.teach();
  }
  /** The first run explains itself, one thing at a time, and only until the thing has been done. */
  private teach() {
    const w = this.w, c = w.counts, t = input.device === 'touch', p = input.device === 'pad', g = (a: Action) => input.glyph(a); let h = ''; if ((c.move ?? 0) < 14) h = t ? 'Drag anywhere to walk' : p ? 'Walk with the left stick' : 'Walk with W A S D, or hold the left mouse button'; else if (w.kills < 5) h = 'Your weapons fire on their own. Get within reach.'; else if (w.draft.offer && !w.draft.picks.size) h = t ? 'Tap an upgrade. The fight goes on while you choose.' : `Take an upgrade with ${g('pick0')} ${g('pick1')} ${g('pick2')}. The fight goes on while you choose.`; else if (w.abs.length && !(c.abilities ?? 0) && w.t > 25) h = t ? `Tap ${w.abs[0].def.name} to get out of trouble` : `${g('ab0')} uses ${w.abs[0].def.name}`; else if (w.me.hp < w.me.max * 0.5 && !this.low) { h = 'Stand by the farmhouse to repair'; if (w.onPad) this.low = true; } if (h !== this.hint) { this.hint = h; refresh(); }
  }
  private readouts(dt: number) {
    const w = this.w, me = w.me, D = w.dir, pc = (v: number) => `${(clamp(v) * 100).toFixed(1)}%`; this.over.draw(dt, this.acc / DT); if (!this.root) return;
    this.put('.h-xp i', 'width', pc(w.draft.xp / w.draft.need)); this.put('.h-xp b', 'text', `Level ${w.draft.level}`); this.put('.h-clock > b', 'text', clock(w.t)); this.put('.h-track > i', 'width', pc(w.t / RUN)); const next = QUEST_AT.find((q) => q > w.t); this.put('.h-clock small', 'text', D.boss ? '' : D.quest ? '' : next ? `Quest in ${clock(next - w.t + 0.99)}` : `Boss in ${clock(RUN - w.t + 0.99)}`);
    this.put('.hull i', 'width', pc(me.hp / me.max)); this.put('.hull i', 'background', me.hp < me.max * 0.3 ? '#ff5a46' : '#8fe0a0'); this.put('.hull b', 'text', `${Math.ceil(me.hp)} / ${Math.ceil(me.max)}`); this.put('.hull em', 'width', pc(me.shield / Math.max(1, me.max)));
    const b = w.base; this.put('.h-base .bar i', 'width', pc(w.def.stance === 'assault' ? D.anchorsDown / Math.max(1, D.anchors) : b.hp / b.max)); this.put('.h-base', 'class', `h-base ${D.baseHitT > w.t - 3 && w.t > 3 ? 'hit' : ''}`); if (w.def.stance === 'assault') this.put('.h-base b', 'text', `${D.anchors - D.anchorsDown} left`); else this.put('.h-base b', 'text', `${Math.ceil((b.hp / b.max) * 100)}%`);
    const q = D.quest; if (q) { const u = q.aim() as { hp?: number; max?: number }; const [v, text] = q.type === 'defend' ? [q.building!.hp / q.building!.max, `${Math.ceil((q.building!.hp / q.building!.max) * 100)}% standing`] : q.type === 'hold' ? [q.done / q.need, q.inside ? 'Holding' : 'Get inside the ring'] : q.type === 'runner' || q.type === 'champion' || q.type === 'stronghold' ? [(u.hp ?? 0) / (u.max ?? 1), q.type === 'stronghold' && q.units.some((x) => x.type === 'spire' && !x.dead) ? `${q.units.filter((x) => x.type === 'spire' && !x.dead).length} towers shield it` : `${Math.ceil(((u.hp ?? 0) / (u.max ?? 1)) * 100)}% hull`] : [q.done / q.need, `${q.done} of ${q.need}`]; this.put('.h-quest .bar i', 'width', pc(v)); this.put('.h-quest .bar b', 'text', text); this.put('.h-quest time', 'text', clock(q.dur - q.t + 0.99)); }
    const x = D.boss; if (x) { this.put('.h-boss .bar i', 'width', pc(x.hp / x.max)); this.put('.h-boss .bar b', 'text', x.invuln > 0 && x.vis > 0 ? 'Shielded' : ''); }
    w.abs.forEach((a, i) => { const m = maxCharges(a), s = `.ab${i}`; this.put(s, '--c', a.charges < m ? pc(a.cd / cooldown(w, a)) : '0%'); this.put(s, 'class', `ab ab${i} ${a.charges ? '' : 'spent'} ${this.el(s)?.classList.contains('used') && a.used < 0.3 ? 'used' : ''}`); this.put(`${s} u`, 'text', m > 1 ? String(a.charges) : ''); this.put(`${s} em`, 'text', !a.charges && a.cd > 0.95 ? String(Math.ceil(a.cd)) : ''); });
    const st = this.el('.h-stick'); if (st) { const s = this.stick; st.style.display = s ? 'block' : 'none'; if (s) { st.style.transform = `translate(${s.x}px,${s.y}px)`; (st.firstElementChild as HTMLElement).style.transform = `translate(${s.kx}px,${s.ky}px)`; } } if ((this.mapT -= dt) <= 0) { this.mapT = 0.07; const c = this.el('.h-map canvas') as HTMLCanvasElement | null; if (c) this.map.draw(c, false, w.t); const g = this.el('.h-big canvas') as HTMLCanvasElement | null; if (g) this.map.draw(g, true, w.t); }
  }

  /* ───────── the end ───────── */
  private finish() {
    if (this.done) return; this.done = true; const w = this.w;
    if (w.over === 'won') for (const d of w.drops) if (d.kind === 'mat' && d.v > 0) w.mats[d.mat!] = (w.mats[d.mat!] ?? 0) + d.v;
    G.settled = settle(G.save!, this.result(w.over === 'won')); delete G.save!.run; persist(); setSettings({ zoom: this.v.zoomT / ZOOM.start }); battle = null; this.dispose(); go('result');
  }
  /** Kept in the save while the fight goes on, so closing the tab is not a way out of it. */
  private result(won: boolean): RunResult {
    const w = this.w, best = new Map<string, { name: string; icon: string; damage: number }>(); for (const a of w.arms) { const o = best.get(a.name); if (o) o.damage += a.dealt; else best.set(a.name, { name: a.name, icon: a.icon, damage: a.dealt }); }
    return { map: this.mapId, threat: this.threat, won, time: Math.min(w.t, w.t - w.endT), kills: w.kills, quests: w.dir.quests, bossDown: won, hurt: w.hurt, level: w.draft.level, mats: w.mats, counts: Object.fromEntries(Object.entries(w.counts).map(([k, v]) => [k, Math.round(v)])), best: [...best.values()].filter((x) => x.damage >= 1).sort((a, b) => b.damage - a.damage), picks: [...w.draft.picks.values()] };
  }
  dispose() { this.done = true; for (const f of this.off) f(); this.v.dispose(); const o = document.getElementById('over') as HTMLCanvasElement; o.width = o.height = 1; input.setLayer('menu'); input.onAction = menuAction; }
}
export let battle: Battle | null = null;
export function startBattle(map: string, threat: number) { battle?.dispose(); battle = new Battle(map, threat); audio.play('launch'); go('battle'); }

/* ───────── what is on screen ───────── */
const Pips = ({ have, add = 0, stops }: { have: number; add?: number; stops: number[] }) => { const last = stops[stops.length - 1], past = have >= last, n = past ? 4 : last, h = past ? (have - last) % 4 : have; return <span class="hp">{Array.from({ length: n }, (_, i) => <i key={i} class={`${i < h ? 'on' : i < h + add ? 'add' : ''} ${past ? (i === 3 ? 'stop' : '') : stops.includes(i + 1) ? 'stop' : ''}`} />)}</span>; };
function CardView({ c, i, b }: { c: Card; i: number; b: Battle }) {
  const kind = c.type === 'synergy' ? 'Synergy' : c.type === 'core' ? 'Core' : RARITY[c.rarity].name; const k = (['pick0', 'pick1', 'pick2'] as const)[i];
  return <button type="button" tabIndex={-1} class={`card r${c.rarity} t-${c.type}`} style={{ '--r': c.color, animationDelay: `${i * 0.04}s` }} onPointerDown={(e) => { e.preventDefault(); b.act(k); }} aria-label={`${c.title}, ${c.line}, ${kind}`}>
    <span class="ci"><Icon n={c.icon} />{c.mark && <Icon n={c.mark} class="mark" />}</span><span class="ct"><small>{kind}<s>{'◆'.repeat(c.type === 'core' || c.type === 'synergy' ? 1 : c.rarity + 1)}</s></small><b>{c.title}</b><strong>{c.line}</strong></span>
    {c.pips ? <span class="cp"><Pips {...c.pips} />{c.next && <em>{c.next}</em>}</span> : <span class="cp" />}<Key a={k} always /></button>;
}
function Offer({ b }: { b: Battle }) {
  const d = b.w.draft, o = d.offer; if (!o || b.w.over) return null; return <div class={`offer ${d.banishing ? 'banishing' : ''} k-${o.kind}`} key={o.cards.map((c) => c.key + c.rarity).join()}><p>{d.banishing ? 'Pick one to banish for the rest of this run' : o.kind === 'core' ? 'Quest reward' : ''}</p><div>{o.cards.map((c, i) => <CardView key={i} c={c} i={i} b={b} />)}</div>
    <footer>{d.queue.length > 0 && <span>{d.queue.length} more waiting</span>}<button type="button" tabIndex={-1} aria-disabled={!d.canReroll} onPointerDown={() => b.act('reroll')}><Key a="reroll" always /><Icon n="perspective-dice-six-faces-random" />Reroll {d.rerolls}</button>{o.kind === 'level' && (d.banishes > 0 || d.banishing) && <button type="button" tabIndex={-1} class={d.banishing ? 'on' : ''} onPointerDown={() => b.act('banish')}><Key a="banish" always /><Icon n="cancel" />Banish {d.banishes}</button>}</footer></div>;
}
function Pause({ b }: { b: Battle }) {
  const w = b.w, [sure, ask] = useState(false); useBack(() => (sure ? ask(false) : b.resume())); useFirstFocus('pause'); const have = new Map<Trait, Set<string>>(); const put = (t: Trait, n: string) => have.set(t, (have.get(t) ?? new Set()).add(n)); for (const a of w.arms) for (const t of armTraits(a)) put(t, a.slot); for (const a of w.abs) for (const t of abilityTraits(a)) put(t, a.slot); const can = SYNERGIES.filter((s) => w.pilot.synergies.includes(s.id) && !w.draft.active.includes(s.id) && [...(have.get(s.a) ?? [])].some((x) => [...(have.get(s.b) ?? [])].some((y) => x !== y)));
  return <div class="veil" data-scope><section class="plate paused"><header><h2>Paused</h2><span>{clock(w.t)}, level {w.draft.level}, {count(w.kills)} killed</span></header><div class="pcols">
    <div><h3>Weapons</h3><ul class="arms">{w.arms.map((a) => <li key={a.slot}><Icon n={a.icon} /><div><b>{a.name}</b><Pips have={a.n} stops={[...MILESTONES]} /><p>{a.stones.map((m, i) => <span key={m.name} class={a.n >= MILESTONES[i] ? 'got' : ''}>{MILESTONES[i]}: {m.text}</span>)}</p></div></li>)}</ul></div>
    <div>{w.abs.length > 0 && <><h3>Abilities</h3><ul class="abs">{w.abs.map((a, i) => <li key={a.slot}><div><AbilityInfo a={a.def} pow={a.pow} k={AB_KEYS[i]} /><Pips have={a.n} stops={[4, 8]} /><p>{[4, 8].map((n) => <span key={n} class={a.n >= n ? 'got' : ''}>{n}: One more charge</span>)}</p></div></li>)}</ul></>}<h3>Synergies</h3><ul class="syn">{w.draft.active.map((id) => <li key={id} class="got"><Icon n={SYNERGY[id].icon} /><div><b>{SYNERGY[id].name}</b><p>{describe(undefined, SYNERGY[id].flags).join('. ')}</p></div></li>)}{can.slice(0, 5).map((s) => <li key={s.id}><Icon n={s.icon} /><div><b>{s.name}</b><p>{TRAIT[s.a].name} and {TRAIT[s.b].name}: put {SYNERGY_NEED} bonuses into a part of each</p></div></li>)}{!can.length && !w.draft.active.length && <li><div><p>Nothing you know fits this mech.</p></div></li>}</ul>
      {w.draft.picks.size > 0 && <><h3>Picked up</h3><ul class="got-list">{[...w.draft.picks.values()].map((p) => <li key={p.name}><Icon n={p.icon} c={p.color} />{p.name}{p.n > 1 && <em>x{p.n}</em>}</li>)}</ul></>}</div></div>
    {sure ? <div class="row sure"><p>Abandon the run? The mech counts as lost.</p><Btn kind="go" first onClick={() => ask(false)}>Keep fighting</Btn><Btn kind="bad" onClick={() => b.abandon()}>Abandon</Btn></div> : <div class="row"><Btn kind="go" first big k="back" onClick={b.resume}>Resume</Btn><Btn icon="settings-knobs" onClick={() => modal(() => <SettingsBox />)}>Settings</Btn><Btn icon="contract" onClick={() => b.zoomBy(1.15)}>Zoom out</Btn><Btn icon="expand" onClick={() => b.zoomBy(0.87)}>Zoom in</Btn><Btn icon="exit-door" onClick={() => ask(true)}>Abandon</Btn></div>}</section></div>;
}
export function BattleHud() {
  const b = battle, [, tick] = useState(0); useEffect(() => tick(1), []); if (!b) return null; const w = b.w, D = w.dir, q = D.quest, qt = q && D.questText(q.type), who = b.line && SPEAKERS[b.line.who], assault = w.def.stance === 'assault';
  return <><div class={`hud ${w.over ? 'over' : ''}`} ref={b.mount}>
    <div class="h-xp"><i /><b /></div>
    <div class="h-top"><div class="h-clock"><b />{!D.boss && <div class="h-track"><i />{QUEST_AT.map((t, i) => <span key={t} class={D.quests[i] ? (D.quests[i].won ? 'won' : 'lost') : ''} style={{ left: `${(t / RUN) * 100}%` }}><Icon n="flying-flag" /></span>)}<span class="skull" style={{ left: '100%' }}><Icon n="horned-skull" /></span></div>}<small /></div>
      {D.boss && <div class="h-boss"><b>{BOSS_NAMES[w.def.boss]}</b><div class="bar"><i /><b /><s style={{ left: '33.3%' }} /><s style={{ left: '66.6%' }} /></div></div>}</div>
    <div class="h-left">{q && qt && <div class="h-quest"><Icon n={QUEST_ICON[q.type]} /><div><b>{qt.name}</b><time /><p>{qt.goal}</p><div class="bar"><i /><b /></div></div></div>}{b.line && who && <div class="h-say" key={b.line.text} style={{ '--c': who.color }}><Icon n={who.icon} /><p><b>{who.name}</b>{b.line.text}</p></div>}</div>
    <div class="h-right"><button type="button" tabIndex={-1} class="h-map" aria-label="Map" onPointerDown={() => b.act('map')}><canvas /></button><div class="h-base"><Icon n={assault ? 'crystal-shine' : 'house'} /><div><p><span>{assault ? 'Anchors' : w.def.base}</span><b /></p><div class="bar"><i /></div></div></div><button type="button" tabIndex={-1} class="h-pause" aria-label="Pause" onPointerDown={() => b.act('pause')}><Icon n="pause-button" /></button></div>
    {b.banner && !w.over && <div class={`h-banner b-${b.banner.tone}`} key={b.banner.title + b.banner.sub}><h2>{b.banner.title}</h2>{b.banner.sub && <p>{b.banner.sub}</p>}</div>}{w.over && <div class={`h-banner ${w.over === 'won' ? 'b-good' : 'b-bad'} end`}><h2>{w.over === 'won' ? `${BOSS_NAMES[w.def.boss]} is dead` : w.over === 'base' ? `${w.def.base} lost` : 'Mech down'}</h2></div>}
    <div class="h-me"><ul class="h-arms">{w.arms.map((a) => <li key={a.slot} class={a.ms ? 'm' + a.ms : ''} aria-label={`${a.name}, ${a.n} bonuses`}><Icon n={a.icon} /><b>{a.n || ''}</b></li>)}</ul><div class="hull bar"><i /><em /><b /></div></div>
    <div class="h-abs">{w.abs.map((a, i) => <button type="button" tabIndex={-1} key={a.slot} class={`ab ab${i}`} aria-label={ABILITIES[a.id].name} onPointerDown={(e) => { e.preventDefault(); b.act(AB_KEYS[i]); }}><Icon n={ABILITIES[a.id].icon} /><i /><em /><u /><Key a={AB_KEYS[i]} always /></button>)}</div>
    <Offer b={b} />{b.hint && !w.over && <p class="h-hint" key={b.hint}>{b.hint}</p>}<div class="h-stick"><i /></div>{b.big && <div class="h-big" onPointerDown={() => b.act('map')}><canvas /></div>}</div>{b.paused && <Pause b={b} />}</>;
}
