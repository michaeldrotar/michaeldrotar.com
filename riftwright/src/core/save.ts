import type { Save } from '../game/model';
import type { Quality } from '../render/gfx';

const KEY = 'riftwright', V = 1;
export interface Settings { master: number; sfx: number; music: number; quality: Quality; shake: number; scale: number; scheme: 'classic' | 'wasd'; keys: string[]; quickCast: boolean; numbers: boolean; edgePan: boolean; reduced: boolean; tips: boolean }
export const DEFAULTS: Settings = { master: 0.8, sfx: 0.8, music: 0.5, quality: 'high', shake: 1, scale: 1, scheme: 'classic', keys: ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyD', 'KeyF', 'Space'], quickCast: true, numbers: true, edgePan: false, reduced: false, tips: true };
export const WASD_KEYS = ['KeyQ', 'KeyE', 'KeyR', 'KeyF', 'KeyC', 'KeyV', 'Space'];
const read = (k: string) => { try { return localStorage.getItem(`${KEY}:${k}`); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(`${KEY}:${k}`, v); return true; } catch { return false; } };

export const loadSettings = (): Settings => { try { return { ...DEFAULTS, ...JSON.parse(read('settings') ?? '{}') }; } catch { return { ...DEFAULTS }; } };
export const storeSettings = (s: Settings) => write('settings', JSON.stringify(s));
export const encode = (s: Save) => JSON.stringify(s);
export function decode(t: string): Save | null { try { const s = JSON.parse(t) as Save; if (!s || typeof s !== 'object' || s.v > V || !Array.isArray(s.mechs) || !s.mats || !s.regions || !Array.isArray(s.inv)) return null; return s; } catch { return null; } }
/** The previous good copy is kept, so an interrupted write never costs a workshop. */
export const storeSave = (s: Save) => { const k = `slot${s.slot}`, prev = read(k); const ok = write(k, encode(s)); if (ok && prev) write(k + ':bak', prev); return ok; };
export const loadSave = (slot: number): Save | null => decode(read(`slot${slot}`) ?? '') ?? decode(read(`slot${slot}:bak`) ?? '');
export const eraseSave = (slot: number) => { try { localStorage.removeItem(`${KEY}:slot${slot}`); localStorage.removeItem(`${KEY}:slot${slot}:bak`); } catch { /* storage unavailable */ } };
export const exportCode = (s: Save) => 'RW1.' + btoa(unescape(encodeURIComponent(encode(s))));
export const importCode = (t: string): Save | null => { try { const b = t.trim(); return b.startsWith('RW1.') ? decode(decodeURIComponent(escape(atob(b.slice(4))))) : null; } catch { return null; } };
