import '@fontsource-variable/big-shoulders-stencil/wght.css';
import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-500.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow/latin-700.css';
import '@fontsource/barlow-condensed/latin-500.css';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import './ui/style.css';
import './ui/battle.css';
import { h, render } from 'preact';
import { audio } from './audio/audio';
import { input } from './core/input';
import { Gfx } from './render/gfx';
import { HangarView } from './render/hangar';
import { Thumbs } from './render/thumbs';
import { App } from './ui/app';
import { battle, startBattle } from './ui/battle';
import { menuAction } from './ui/nav';
import { G, applySettings, persist, refresh } from './ui/state';

const view = document.getElementById('view') as HTMLCanvasElement;
async function boot() {
  await Promise.all(["800 40px 'Big Shoulders Stencil Variable'", "500 16px 'Barlow'", "600 16px 'Barlow Condensed'"].map((f) => document.fonts.load(f))).catch(() => { });
  G.gfx = new Gfx(view); G.hangar = new HangarView(G.gfx); G.thumbs = new Thumbs(G.gfx); G.startBattle = startBattle; let queued = false; G.thumbs.onReady = () => { if (queued) return; queued = true; setTimeout(() => { queued = false; refresh(); }, 60); };
  applySettings(); addEventListener('resize', applySettings); audio.mood = 'title'; input.start(); input.onAction = menuAction; input.onDevice = refresh; render(h(App, {}), document.getElementById('ui')!);
  for (const e of ['pointerdown', 'keydown'] as const) addEventListener(e, () => audio.unlock(), { capture: true });
  // Turning the mech on its table
  let drag = false; view.addEventListener('pointerdown', (e) => { if (G.screen === 'home' && e.button === 0) { drag = true; view.setPointerCapture(e.pointerId); } }); view.addEventListener('pointermove', (e) => { if (drag) G.hangar.drag(e.movementX, e.movementY); }); for (const e of ['pointerup', 'pointercancel'] as const) view.addEventListener(e, () => { drag = false; }); view.addEventListener('wheel', (e) => { if (G.screen === 'home') G.hangar.wheel(e.deltaY); }, { passive: true }); addEventListener('contextmenu', (e) => { if ((e.target as HTMLElement).tagName !== 'TEXTAREA') e.preventDefault(); });
  let last = performance.now(), saveT = 0;
  const loop = (now: number) => {
    requestAnimationFrame(loop); const ms = now - last; last = now; const dt = Math.min(0.1, ms / 1000); input.poll(now); if (G.save && !document.hidden) { G.save.playtime += dt; saveT += dt; if (saveT > 30) { saveT = 0; persist(); } }
    G.gfx.work(!!battle); if (battle) { const b = battle; b.frame(dt); G.gfx.pace(ms); if (battle === b) G.gfx.render(b.v.scene, b.v.cam, dt); }
    else { G.hangar.update(dt, drag); G.gfx.render(G.hangar.scene, G.hangar.cam, dt); G.thumbs.tick(1); }
  };
  requestAnimationFrame(loop); addEventListener('pagehide', persist); document.addEventListener('visibilitychange', () => { if (document.hidden) persist(); }); (window as unknown as { game: unknown }).game = { G, get battle() { return battle; } };
}
boot().catch((e) => { console.error(e); document.getElementById('ui')!.innerHTML = '<div style="padding:4rem;font:18px sans-serif"><h1>Riftwright could not start</h1><p>It needs a browser with WebGL 2 and hardware acceleration turned on.</p></div>'; });
