import type { Quality } from '../render/gfx';
import { SAVE_VERSION, type Save } from '../game/model';
import { migrate } from '../game/migrate';

const KEY = 'riftwright';
export interface Settings { master: number; sfx: number; music: number; quality: Quality | 'auto'; shake: number; scale: number; numbers: boolean; reduced: boolean; tips: boolean; zoom: number }
export const DEFAULTS: Settings = { master: 0.8, sfx: 0.8, music: 0.5, quality: 'auto', shake: 1, scale: 1, numbers: true, reduced: false, tips: true, zoom: 1 };
const read = (k: string) => { try { return localStorage.getItem(`${KEY}:${k}`); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(`${KEY}:${k}`, v); return true; } catch { return false; } };

export const loadSettings = (): Settings => { try { const s = JSON.parse(read('settings') ?? '{}'); return Object.fromEntries(Object.entries(DEFAULTS).map(([k, v]) => [k, typeof s[k] === typeof v ? s[k] : v])) as unknown as Settings; } catch { return { ...DEFAULTS }; } };
export const storeSettings = (s: Settings) => write('settings', JSON.stringify(s));
export const encode = (s: Save) => JSON.stringify(s);
export function decode(t: string): Save | null { try { const s = JSON.parse(t); if (!s || typeof s !== 'object' || !Array.isArray(s.mechs) || !s.mechs.length || !s.mats || !Array.isArray(s.inv)) return null; return s.v === SAVE_VERSION ? (s as Save) : s.v < SAVE_VERSION ? migrate(s) : null; } catch { return null; } }
/** The previous good copy is kept, so an interrupted write never costs a workshop. */
export const storeSave = (s: Save) => { const k = `slot${s.slot}`, prev = read(k); const ok = write(k, encode(s)); if (ok && prev) write(k + ':bak', prev); return ok; };
export const loadSave = (slot: number): Save | null => decode(read(`slot${slot}`) ?? '') ?? decode(read(`slot${slot}:bak`) ?? '');
export const eraseSave = (slot: number) => { try { localStorage.removeItem(`${KEY}:slot${slot}`); localStorage.removeItem(`${KEY}:slot${slot}:bak`); } catch { /* storage unavailable */ } };
export const exportCode = (s: Save) => 'RW1.' + btoa(unescape(encodeURIComponent(encode(s))));
export const importCode = (t: string): Save | null => { try { const b = t.trim(); return b.startsWith('RW1.') ? decode(decodeURIComponent(escape(atob(b.slice(4))))) : null; } catch { return null; } };
