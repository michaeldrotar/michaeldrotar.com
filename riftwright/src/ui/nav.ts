import { useEffect, useRef } from 'preact/hooks';
import { input, type Action } from '../core/input';

/* Moves focus around menus by direction, so a gamepad or the arrow keys reach everything a mouse does.
   Mark the part of the page that should hold focus with data-scope (the last one in the document wins, so a
   dialog takes over), and what to focus first with data-first. */
const FOCUS = 'button:not([tabindex="-1"]),a[href],input:not([type=file]),textarea,select,[tabindex="0"]';
const scope = () => { const s = document.querySelectorAll<HTMLElement>('[data-scope]'); return s[s.length - 1] ?? document.body; };
const shown = (e: HTMLElement) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
const items = () => [...scope().querySelectorAll<HTMLElement>(FOCUS)].filter(shown);
export const focusFirst = () => { const s = scope(); const e = s.querySelector<HTMLElement>('[data-first]') ?? items()[0]; e?.focus({ preventScroll: true }); return !!e; };
export function moveFocus(dir: 'up' | 'down' | 'left' | 'right') {
  const at = document.activeElement as HTMLElement | null; const all = items(); if (!at || !all.includes(at)) return focusFirst();
  if (at instanceof HTMLInputElement && at.type === 'range' && (dir === 'left' || dir === 'right')) { if (dir === 'left') at.stepDown(); else at.stepUp(); at.dispatchEvent(new Event('input', { bubbles: true })); return true; }
  const a = at.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2; const across = dir === 'left' || dir === 'right', sign = dir === 'left' || dir === 'up' ? -1 : 1; let best: HTMLElement | null = null, score = 1e9;
  for (const e of all) {
    if (e === at) continue; const b = e.getBoundingClientRect(), bx = b.left + b.width / 2, by = b.top + b.height / 2; const along = (across ? bx - ax : by - ay) * sign; if (along <= 1) continue;
    // Distance between edges, and how far out of line the other element is: overlapping rows and columns beat diagonals.
    const gap = Math.max(0, across ? (sign > 0 ? b.left - a.right : a.left - b.right) : sign > 0 ? b.top - a.bottom : a.top - b.bottom); const off = Math.max(0, across ? Math.max(b.top - a.bottom, a.top - b.bottom) : Math.max(b.left - a.right, a.left - b.right)); const s = gap + along * 0.15 + off * 4 + Math.abs(across ? by - ay : bx - ax) * 0.3; if (s < score) { score = s; best = e; }
  }
  if (!best) return false; best.focus({ preventScroll: true }); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); return true;
}
type Fn = () => void; const backs: { fn: Fn }[] = [], tabs: { fn: (d: 1 | -1) => void }[] = [];
const useStack = <T extends { fn: unknown }>(stack: T[], fn: T['fn'], on: boolean) => { const r = useRef({ fn } as T); r.current.fn = fn; useEffect(() => { if (!on) return; const x = r.current; stack.push(x); return () => { stack.splice(stack.indexOf(x), 1); }; }, [on]); };
/** What B or Escape does while this component is on screen. The newest one wins. */
export const useBack = (fn: Fn, on = true) => useStack(backs, fn, on);
/** What LB and RB (Q and E) do while this component is on screen. */
export const useTabs = (fn: (d: 1 | -1) => void, on = true) => useStack(tabs, fn, on);
export function menuAction(a: Action) {
  if (a === 'up' || a === 'down' || a === 'left' || a === 'right') moveFocus(a); else if (a === 'ok') { const e = document.activeElement as HTMLElement | null; if (e && scope().contains(e) && e !== document.body) e.click(); else focusFirst(); } else if (a === 'back') backs[backs.length - 1]?.fn(); else if (a === 'prev' || a === 'next') tabs[tabs.length - 1]?.fn(a === 'next' ? 1 : -1);
}
/** Keeps focus on something sensible after a screen changes, for players without a pointer. */
export const useFirstFocus = (key: unknown) => useEffect(() => { if (input.device === 'keys' || input.device === 'pad') focusFirst(); }, [key]);
