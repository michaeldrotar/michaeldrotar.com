import { useEffect, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { audio, type Mood } from '../audio/audio';
import { loadSettings, storeSave, storeSettings, type Settings } from '../core/save';
import type { OpResult, MissionReport } from '../game/progress';
import type { Save } from '../game/model';
import type { Gfx } from '../render/gfx';
import type { HangarView } from '../render/hangar';
import type { Thumbs } from '../render/thumbs';

export type Station = 'bay' | 'fab' | 'bench' | 'skills' | 'market' | 'dispatch' | 'archive' | 'war';
export type Screen = 'title' | 'new' | 'hangar' | 'op' | 'battle' | 'report' | 'result';
/** Everything the interface needs to know that is not part of a save. */
export const G = {
  save: null as Save | null, settings: loadSettings() as Settings, screen: 'title' as Screen, station: 'bay' as Station, gfx: null as unknown as Gfx, hangar: null as unknown as HangarView, thumbs: null as unknown as Thumbs,
  report: null as MissionReport | null, before: null as { level: number; xp: number } | null, result: null as OpResult | null, modal: null as null | (() => ComponentChildren), slot: null as string | null, preview: null as null | { chassis?: string; slot?: string; def?: string }, bays: 0, startBattle: (() => { }) as () => void, saveWarn: false,
};
const subs = new Set<() => void>();
export const refresh = () => { for (const f of subs) f(); };
export const useG = () => { const [, set] = useState(0); useEffect(() => { const f = () => set((n) => n + 1); subs.add(f); return () => { subs.delete(f); }; }, []); return G; };
export const persist = () => { if (G.save && !storeSave(G.save)) G.saveWarn = true; };
/** Runs a change on the save, stores it and redraws. */
export const act = (fn: () => unknown, sound?: string) => { const r = fn(); if (sound) audio.play(sound); persist(); refresh(); return r; };
export const go = (screen: Screen) => { G.screen = screen; G.modal = null; G.preview = null; hideTip(); const mood: Record<Screen, Mood> = { title: 'title', new: 'title', hangar: 'hangar', op: 'map', battle: 'battle', report: 'map', result: 'hangar' }; audio.mood = mood[screen]; refresh(); };
export const modal = (m: G2['modal']) => { G.modal = m; hideTip(); refresh(); };
type G2 = typeof G;
export const setSettings = (p: Partial<Settings>) => { Object.assign(G.settings, p); storeSettings(G.settings); applySettings(); refresh(); };
export const applySettings = () => { const s = G.settings; audio.vol = { master: s.master, sfx: s.sfx, music: s.music }; audio.apply(); G.gfx?.setQuality(s.quality); const px = Math.max(9, Math.min(innerHeight / 67.5, innerWidth / 106) * s.scale); document.documentElement.style.fontSize = px + 'px'; document.documentElement.classList.toggle('calm', s.reduced); if (G.hangar) G.hangar.shakeAmt = s.shake; };

/* ── tooltips ── */
export const tipState = { node: null as null | (() => ComponentChildren), x: 0, y: 0, w: 0, h: 0, set: (() => { }) as () => void };
let timer = 0;
export const hideTip = () => { clearTimeout(timer); if (tipState.node) { tipState.node = null; tipState.set(); } };
/** Spread onto any element: shows a panel after a short hover or on keyboard focus. */
export const tip = (node: () => ComponentChildren, delay = 180) => { const show = (e: Event) => { const el = e.currentTarget as Element; clearTimeout(timer); timer = window.setTimeout(() => { if (!el.isConnected) return; const r = el.getBoundingClientRect(); Object.assign(tipState, { node, x: r.left, y: r.top, w: r.width, h: r.height }); tipState.set(); }, delay); }; return { onMouseEnter: show, onFocus: show, onMouseLeave: hideTip, onBlur: hideTip }; };
export const click = (id = 'click') => audio.play(id);
