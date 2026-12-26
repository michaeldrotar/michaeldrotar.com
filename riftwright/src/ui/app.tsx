import { useEffect, useRef } from 'preact/hooks';
import * as Battle from './battle';
import { input } from '../core/input';
import { Btn, Empty, Icon, TipLayer } from './kit';
import { Home } from './home';
import { focusFirst, useBack } from './nav';
import { ResultScreen } from './result';
import { G, click, go, modal, useG } from './state';
import { NewGame, Title } from './title';

const BattleHud = (Battle as { BattleHud?: () => preact.JSX.Element }).BattleHud;
function Modal() {
  const close = () => { click('back'); modal(null); }; useBack(close);
  useEffect(() => { const old = document.activeElement as HTMLElement | null; if (input.device === 'keys' || input.device === 'pad') focusFirst(); return () => { if (old?.isConnected) old.focus({ preventScroll: true }); }; }, []);
  return <div class="veil" role="dialog" aria-modal="true" data-scope onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}><section class="plate modal">{G.modal!()}</section></div>;
}
export function App() {
  useG(); const s = G.screen, lost = (s === 'home' || s === 'result') && !G.save; const shown = useRef(s);
  useEffect(() => { document.body.dataset.screen = s; }, [s]);
  // A button that was just used can disappear. Without a pointer, focus has to land somewhere.
  useEffect(() => { const moved = shown.current !== s; shown.current = s; if (s !== 'battle' && (input.device === 'keys' || input.device === 'pad') && (moved || !document.activeElement || document.activeElement === document.body)) focusFirst(); });
  return <><div class={'screen s-' + s} key={s}>{lost ? <Empty icon="hazard-sign">No workshop is open. <Btn onClick={() => go('title')}>Back to title</Btn></Empty> : s === 'title' ? <Title /> : s === 'new' ? <NewGame /> : s === 'home' ? <Home /> : s === 'result' && G.settled ? <ResultScreen r={G.settled} /> : s === 'battle' && BattleHud ? <BattleHud /> : null}</div>
    {G.modal && <Modal />}{G.saveWarn && <div class="warnbar"><Icon n="hazard-sign" />This browser is not letting the game save. Export your workshop from the title screen before you close the tab.</div>}<TipLayer /></>;
}
