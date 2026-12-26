/** One place that reads the keyboard, mouse, gamepad and touch, so menus and battles only see actions. */
export type Device = 'mouse' | 'keys' | 'pad' | 'touch';
export type Action = 'ab0' | 'ab1' | 'ab2' | 'ab3' | 'pick0' | 'pick1' | 'pick2' | 'reroll' | 'banish' | 'map' | 'pause' | 'up' | 'down' | 'left' | 'right' | 'ok' | 'back' | 'prev' | 'next';
type Layer = 'menu' | 'battle';

const KEYS: Record<Layer, Record<string, Action>> = {
  battle: { Space: 'ab0', KeyQ: 'ab1', KeyE: 'ab2', KeyR: 'ab3', Digit1: 'pick0', Digit2: 'pick1', Digit3: 'pick2', Digit4: 'reroll', Digit5: 'banish', Tab: 'map', KeyM: 'map', Escape: 'pause', KeyP: 'pause' },
  menu: { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Escape: 'back', KeyQ: 'prev', KeyE: 'next' },
};
/** Standard gamepad layout: 0 A, 1 B, 2 X, 3 Y, 4 LB, 5 RB, 6 LT, 7 RT, 8 View, 9 Menu, 12-15 D-pad. */
const PAD: Record<Layer, Record<number, Action>> = {
  battle: { 0: 'ab0', 2: 'ab1', 3: 'ab2', 1: 'ab3', 7: 'ab0', 14: 'pick0', 12: 'pick1', 15: 'pick2', 13: 'reroll', 4: 'banish', 8: 'map', 9: 'pause' },
  menu: { 0: 'ok', 1: 'back', 4: 'prev', 5: 'next', 12: 'up', 13: 'down', 14: 'left', 15: 'right', 9: 'back' },
};
const GLYPH: Record<'keys' | 'pad', Partial<Record<Action, string>>> = {
  keys: { ab0: 'Space', ab1: 'Q', ab2: 'E', ab3: 'R', pick0: '1', pick1: '2', pick2: '3', reroll: '4', banish: '5', map: 'Tab', pause: 'Esc', ok: 'Enter', back: 'Esc', prev: 'Q', next: 'E' },
  pad: { ab0: 'A', ab1: 'X', ab2: 'Y', ab3: 'B', pick0: '◀', pick1: '▲', pick2: '▶', reroll: '▼', banish: 'LB', map: 'View', pause: 'Menu', ok: 'A', back: 'B', prev: 'LB', next: 'RB' },
};
const MOVE: Record<string, [number, number]> = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
const typing = (e: Event) => /^(INPUT|TEXTAREA)$/.test((e.target as HTMLElement)?.tagName ?? '') && !/range|checkbox/.test((e.target as HTMLInputElement).type);

class Input {
  device: Device = matchMedia?.('(pointer: coarse)').matches ? 'touch' : 'mouse';
  layer: Layer = 'menu';
  /** Called for every press; the menus and the battle screen take turns owning it. */
  onAction: (a: Action) => void = () => { };
  onDevice: () => void = () => { };
  private down = new Set<string>(); private held = new Set<number>(); private stick = { x: 0, z: 0 }; private rep = { a: '' as Action | '', t: 0 };
  /** Set by the battle screen: the touch stick, and the way from the mech to a held mouse button. */
  touch = { x: 0, z: 0 }; mouse: { x: number; z: number } | null = null;
  /** The right stick: up looks closer, down looks from further away. */
  zoom = 0;

  start() {
    addEventListener('keydown', (e) => {
      if (typing(e) && e.code !== 'Escape') return; if (e.metaKey || e.ctrlKey || e.altKey) return; this.use('keys'); if (MOVE[e.code]) this.down.add(e.code);
      const a = KEYS[this.layer][e.code]; if (!a) return; if (this.layer === 'battle' || /^Arrow/.test(e.code)) e.preventDefault(); if (e.repeat && !/up|down|left|right/.test(a)) return; this.onAction(a);
    });
    addEventListener('keyup', (e) => this.down.delete(e.code)); addEventListener('blur', () => this.clear());
    addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && Math.abs(e.movementX) + Math.abs(e.movementY) > 2) this.use('mouse'); }); addEventListener('pointerdown', (e) => this.use(e.pointerType === 'mouse' ? 'mouse' : 'touch'), true);
    document.documentElement.dataset.device = this.device;
  }
  use(d: Device) { if (d === this.device) return; this.device = d; document.documentElement.dataset.device = d; this.onDevice(); }
  clear() { this.down.clear(); this.mouse = null; this.touch.x = this.touch.z = 0; }
  setLayer(l: Layer) { this.layer = l; this.clear(); }
  /** Once a frame. Browsers only report gamepads when asked. */
  poll(now: number) {
    const pads = navigator.getGamepads?.() ?? []; let p: Gamepad | null = null; for (const g of pads) if (g?.connected && (!p || g.timestamp > p.timestamp)) p = g; if (!p) { this.stick.x = this.stick.z = this.zoom = 0; return; } const zy = p.axes[3] ?? 0; this.zoom = Math.abs(zy) > 0.3 ? zy : 0;
    let x = p.axes[0] ?? 0, z = p.axes[1] ?? 0; const m = Math.hypot(x, z), dead = 0.2; if (m < dead) x = z = 0; else { const k = Math.min(1, (m - dead) / (0.92 - dead)) / m; x *= k; z *= k; } if (m >= 0.35) this.use('pad'); this.stick.x = x; this.stick.z = z;
    p.buttons.forEach((b, i) => { const on = b.pressed || b.value > 0.5; if (on && !this.held.has(i)) { this.held.add(i); this.use('pad'); const a = PAD[this.layer][i]; if (a) { this.onAction(a); if (this.layer === 'menu' && i >= 12) this.rep = { a, t: now + 380 }; } } else if (!on && this.held.delete(i) && PAD.menu[i] === this.rep.a) this.rep.a = ''; });
    if (this.layer !== 'menu') return; const dir: Action | '' = m > 0.55 ? (Math.abs(x) > Math.abs(z) ? (x > 0 ? 'right' : 'left') : z > 0 ? 'down' : 'up') : ''; const pressed = [12, 13, 14, 15].some((i) => this.held.has(i));
    if (dir && dir !== this.rep.a && !pressed) { this.onAction(dir); this.rep = { a: dir, t: now + 380 }; } else if (!dir && !pressed) this.rep.a = ''; else if (this.rep.a && now > this.rep.t) { this.onAction(this.rep.a); this.rep.t = now + 110; }
  }
  /** Which way to walk, at most one unit long. */
  move(out: { x: number; z: number }) {
    let x = this.stick.x + this.touch.x, z = this.stick.z + this.touch.z; for (const k of this.down) { x += MOVE[k][0]; z += MOVE[k][1]; } if (!x && !z && this.mouse) { x = this.mouse.x; z = this.mouse.z; } const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; } out.x = x; out.z = z;
  }
  /** What to print on a button for the device in use; empty for touch and mouse, unless a key does the job. */
  glyph(a: Action): string { return this.device === 'touch' ? '' : (GLYPH[this.device === 'pad' ? 'pad' : 'keys'][a] ?? ''); }
  rumble(strong: number, ms: number) { if (this.device !== 'pad') return; for (const g of navigator.getGamepads?.() ?? []) void g?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: strong * 0.6 }).catch(() => { }); }
}
export const input = new Input();
