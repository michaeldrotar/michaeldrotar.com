import { useEffect, useState } from 'preact/hooks';
import { FAMILIES, masteryLevel } from '../data/families';
import { MAP } from '../data/maps';
import { MAT_IDS, MATS } from '../data/materials';
import { PARTS } from '../data/parts';
import { PROJECT } from '../data/projects';
import { FRONTS } from '../data/story';
import type { Settlement } from '../game/model';
import { activeMech, damaged } from '../game/workshop';
import { clock, fmt } from '../core/util';
import { audio } from '../audio/audio';
import { RepairAll, chooseFront, goStation } from './home';
import { Bar, Btn, Icon, LearnPic, MatIcon, Pic, Plate, Window, count, kindOf, nameOf, taskOf } from './kit';
import { useBack, useFirstFocus } from './nav';
import { G, click, go } from './state';

/** Outlines turn into the real thing one after another. Nothing to press, nothing to wait for. */
function Reveal({ r }: { r: Settlement }) {
  const [n, set] = useState(G.settings.reduced ? 99 : 0); useEffect(() => { if (G.settings.reduced) return; const t = setInterval(() => set((x) => { if (x >= r.learned.length) { clearInterval(t); return x; } audio.play('levelup'); return x + 1; }), 900); return () => clearInterval(t); }, []);
  const why = (id: string) => { const p = r.projects.find((x) => PROJECT[x].teaches === id); if (p) return taskOf(p); const m = r.mastery.find((q) => { const a = masteryLevel(q.from).level, z = masteryLevel(q.to).level; return FAMILIES[q.tag].mastery.slice(a, z).some((x) => x.bp === id || 's:' + x.synergy === id); }); return m ? `${FAMILIES[m.tag].name} mastery` : ''; };
  return <section class={'learned ' + (r.learned.length > 5 ? 'many' : '')}><h2>You worked something out</h2><div>{r.learned.map((id, i) => <article key={id} class={i < n ? 'shown' : ''}><LearnPic id={id} hidden={i >= n} /><small>{kindOf(id)}</small><b>{i < n ? nameOf(id) : '…'}</b><p>{why(id)}</p></article>)}</div></section>;
}
export function ResultScreen({ r }: { r: Settlement }) {
  const s = G.save!, m = activeMech(s), run = r.run, d = MAP[run.map], f = FRONTS[run.map], won = run.won, most = Math.max(1, ...run.best.map((x) => x.damage)); const good = run.quests.filter((q) => q.won).length; useFirstFocus('result');
  useEffect(() => { audio.play(won ? 'victory' : 'defeat'); if (G.hangar) { G.hangar.shot = 'deploy'; G.hangar.focusSlot = null; } }, []);
  const home = (to: 'deploy' | 'bay') => { click('step'); if (won && r.opened) chooseFront(r.opened); else chooseFront(run.map, run.threat); goStation(to); go('home'); }; const rebuild = r.lost.length > 0; useBack(() => home(rebuild ? 'bay' : 'deploy'));
  return <div class={'result ' + (won ? 'won' : 'lost')} data-scope><header><h1>{won ? 'Front held' : 'Mech lost'}</h1><div><h2>{d.name}{run.threat > 1 && `, threat ${run.threat}`}</h2><p>{won ? f.win : f.lose}</p></div></header>
    <ul class="tally"><li><b>{clock(run.time)}</b>on the field</li><li><b>{run.level}</b>level reached</li><li><b>{count(run.kills)}</b>aliens killed</li>{run.quests.length > 0 && <li><b>{good} of {run.quests.length}</b>quests done</li>}</ul>
    <div class="cards">{r.learned.length > 0 && <Reveal r={r} />}
      <Plate class="earned" title="Brought home"><ul><li><Icon n="medal" /><b>+{count(r.valor)}</b>Valor</li><li><Icon n="light-bulb" /><b>+{count(r.insight)}</b>Insight</li>{MAT_IDS.filter((x) => r.mats[x]).map((x) => <li key={x}><MatIcon m={x} /><b>+{count(r.mats[x]!)}</b>{MATS[x].name}</li>)}</ul>{r.opened && <p class="opened"><Icon n="treasure-map" />New front: {MAP[r.opened].name}</p>}</Plate>
      {run.best.length > 0 && <Plate class="dealt" title="Damage"><ul>{run.best.slice(0, 6).map((x) => <li key={x.name}><Icon n={x.icon} /><span>{x.name}</span><Bar v={x.damage / most} /><b>{fmt(x.damage)}</b></li>)}</ul></Plate>}
      {r.mastery.length > 0 && <Plate class="gained" title="Mastery"><ul>{[...r.mastery].sort((a, b) => b.to - b.from - a.to + a.from).slice(0, 5).map((x) => { const F = FAMILIES[x.tag], a = masteryLevel(x.from), z = masteryLevel(x.to); return <li key={x.tag}><Icon n={F.icon} c={F.color} /><span>{F.name}</span><Bar v={z.need ? z.into / z.need : 1} c={F.color} label={z.level > a.level ? `Level ${z.level}` : undefined} /><b>+{x.to - x.from}</b></li>; })}</ul></Plate>}
      <Plate class="hurt" title={m.name}>{r.lost.length > 0 && <><h3 class="bad">Did not come home</h3><ul>{r.lost.map((id, i) => <li key={i}><Pic d={PARTS[id]} dead />{PARTS[id].name}</li>)}</ul></>}{r.broken.length > 0 && <><h3>Broken</h3><ul>{r.broken.map((id, i) => <li key={i}><Pic d={PARTS[id]} />{PARTS[id].name}</li>)}</ul></>}{!r.lost.length && !r.broken.length && <p>{damaged(m) ? 'Worn, but everything came home. A part that wears through stops working.' : 'Good as new.'}</p>}</Plate></div>
    <Window /><footer><RepairAll m={m} big /><Btn big kind="go" first icon={rebuild ? 'battle-mech' : 'treasure-map'} onClick={() => home(rebuild ? 'bay' : 'deploy')}>{rebuild ? 'Replace lost parts' : won && r.opened ? 'To the next front' : 'Back to the map'}</Btn></footer></div>;
}
