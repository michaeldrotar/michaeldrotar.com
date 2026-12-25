import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { ABILITIES, describeAbility } from '../data/abilities';
import { DOCTRINES } from '../data/doctrines';
import { MATS, MAT_IDS } from '../data/materials';
import { CHASSIS, PARTS, SLOT_LABEL } from '../data/parts';
import type { AbilityDef, ChassisDef, Cost, DmgType, Mat, PartDef, StatKey } from '../data/types';
import { partStat, powerOf } from '../game/build';
import { QUALITY, type PartInst } from '../game/model';
import { RNG, fmt, roman } from '../core/util';
import { DCOL } from '../render/fx';
import { ICONS } from './icons.gen';
import { G, click, tip, tipState } from './state';

export const Icon = ({ n, c, s, class: k }: { n: string; c?: string; s?: number; class?: string }) => { if (!ICONS[n]) console.error('missing icon', n); return <svg class={'ic ' + (k ?? '')} viewBox="0 0 512 512" aria-hidden="true" style={{ color: c, width: s && `${s}rem`, height: s && `${s}rem` }}><path fill="currentColor" d={ICONS[n]} /></svg>; };
type BtnP = { children: ComponentChildren; onClick?: () => void; kind?: 'go' | 'bad' | 'plain' | 'ghost' | 'alien'; disabled?: boolean; why?: string; class?: string; icon?: string; snd?: string; k?: string; big?: boolean; auto?: boolean };
/** Disabled buttons still explain themselves on hover. */
export const Btn = ({ children, onClick, kind = 'plain', disabled, why, class: c, icon, snd, k, big, auto }: BtnP) => <button type="button" class={`btn ${kind} ${big ? 'big' : ''} ${c ?? ''}`} aria-disabled={disabled} autofocus={auto} {...(why ? tip(() => <p>{why}</p>, 80) : {})} onMouseOver={() => !disabled && click('hover')} onClick={() => { if (disabled) return click('error'); click(snd ?? 'click'); onClick?.(); }}>{icon && <Icon n={icon} />}<span>{children}</span>{k && <kbd>{k}</kbd>}</button>;
export const Plate = ({ children, class: c, title, side, style }: { children: ComponentChildren; class?: string; title?: ComponentChildren; side?: ComponentChildren; style?: Record<string, string | number> }) => <section class={'plate ' + (c ?? '')} style={style}>{title && <header><h2>{title}</h2>{side}</header>}{children}</section>;
export const Bar = ({ v, c, ghost, class: k, label }: { v: number; c: string; ghost?: number; class?: string; label?: string }) => <div class={'bar ' + (k ?? '')} role="img" aria-label={label ?? `${Math.round(v * 100)}%`}>{ghost !== undefined && <i class="ghost" style={{ width: `${Math.min(100, ghost * 100)}%` }} />}<i style={{ width: `${Math.min(100, v * 100)}%`, background: c }} />{label && <b>{label}</b>}</div>;
export const MatIcon = ({ m, s }: { m: Mat; s?: number }) => <Icon n={MATS[m].icon} c={MATS[m].color} s={s} />;
/** Price list. Anything short is marked with an exclamation as well as color. */
export const CostList = ({ c, have, plus }: { c: Cost; have?: Cost; plus?: boolean }) => <ul class="cost">{MAT_IDS.filter((m) => c[m]).map((m) => { const low = have && (have[m] ?? 0) < c[m]!; return <li key={m} class={low ? 'low' : ''} {...tip(() => <><h4>{MATS[m].name}</h4><p>{MATS[m].source}</p>{have && <p class="dim">In stores: {fmt(have[m] ?? 0)}</p>}</>)}><MatIcon m={m} /><b>{plus ? '+' : ''}{fmt(c[m]!)}</b>{low && <em>!</em>}</li>; })}{!MAT_IDS.some((m) => c[m]) && <li class="free"><b>{plus ? 'Nothing' : 'Free'}</b></li>}</ul>;
export const Scrip = ({ n, short }: { n: number; short?: boolean }) => <span class={'scrip ' + (short ? 'low' : '')}><Icon n="cog" />{fmt(n)}</span>;
export const Tag = ({ t }: { t: keyof typeof DOCTRINES }) => <span class="tag" style={{ color: DOCTRINES[t].color }}><Icon n={DOCTRINES[t].icon} />{DOCTRINES[t].short}</span>;
export const QCOL = ['#9a917f', '#e9e0c9', '#6fc3a0', '#e6a545', '#c99bff'];

const FR = new Set<StatKey>(['hullPct', 'armorPct', 'speedPct', 'energyPct', 'regenPct', 'shieldPct', 'loadPct', 'powerPct', 'dmg', 'kin', 'therm', 'arc', 'cryo', 'void', 'bio', 'melee', 'abil', 'atkSpd', 'haste', 'crit', 'critDmg', 'range', 'area', 'dur', 'leech', 'summon', 'healing', 'integ', 'harvest', 'mobile', 'dodge', 'thorns', 'luck', 'resist', 'shieldRegen']);
export const STAT: Record<StatKey, string> = { hull: 'hull', armor: 'armor', speed: 'speed', energy: 'energy', energyRegen: 'energy per second', shield: 'shield', shieldRegen: 'shield recharge', powerCap: 'power output', loadCap: 'load capacity', hullPct: 'hull', armorPct: 'armor', speedPct: 'speed', energyPct: 'energy', regenPct: 'energy regeneration', shieldPct: 'shield', loadPct: 'load capacity', powerPct: 'power output', dmg: 'damage', kin: 'kinetic damage', therm: 'thermal damage', arc: 'arc damage', cryo: 'cryo damage', void: 'void damage', bio: 'bio damage', melee: 'melee damage', abil: 'ability damage', atkSpd: 'attack speed', haste: 'ability haste', crit: 'critical chance', critDmg: 'critical damage', range: 'range', area: 'area', dur: 'duration', leech: 'damage returned as hull', summon: 'summon strength', summonCap: 'summon limit', repair: 'part repair per second', healing: 'repair received', integ: 'part integrity', harvest: 'mining speed', magnet: 'pickup radius', mobile: 'damage while moving', dodge: 'dodge chance', thorns: 'melee damage returned', luck: 'loot luck', resist: 'damage resisted' };
export const statText = (k: StatKey, v: number) => `${v > 0 ? '+' : '−'}${FR.has(k) ? Math.round(Math.abs(v) * 1000) / 10 + '%' : Math.round(Math.abs(v) * 10) / 10} ${STAT[k]}`;
export const DMG: Record<DmgType, string> = { kin: 'Kinetic', therm: 'Thermal', arc: 'Arc', cryo: 'Cryo', void: 'Void', bio: 'Bio' };
const KIND = { gun: 'Gun', melee: 'Melee', cone: 'Sprayer', beam: 'Beam', lob: 'Lobber', homing: 'Homing', chain: 'Chain' };
export const AIM = { self: 'Instant', point: 'Aimed at the ground', dir: 'Aimed in a direction', unit: 'Aimed at a target' };
export const AbilityInfo = ({ a, pow = 1, k }: { a: AbilityDef; pow?: number; k?: string }) => <div class="abil"><Icon n={a.icon} s={2.2} /><div><h4>{a.name}{k && <kbd>{k}</kbd>}</h4><p>{describeAbility(a, pow)}</p><p class="dim">{a.cd}s cooldown · {a.cost ? `${a.cost} energy` : 'no energy'} · {AIM[a.aim]}</p></div></div>;
export const thumb = (d: PartDef | string) => { if (typeof d === 'string') return G.thumbs.get(d); return d.slot === 'mod' ? '' : G.thumbs.get(`${d.slot}:${d.id}`); };
export const Pic = ({ d, s = 5, dead }: { d: PartDef; s?: number; dead?: boolean }) => { const u = thumb(d); return <div class={'pic ' + (dead ? 'dead' : '')} style={{ width: `${s}rem`, height: `${s}rem` }}>{d.slot === 'mod' ? <Icon n={d.icon ?? 'processor'} c="#d9c9a0" s={s * 0.6} /> : u ? <img src={u} alt="" draggable={false} /> : <Icon n="gears" c="#5a5246" s={s * 0.4} />}</div>; };
export const TierPip = ({ t }: { t: number }) => <span class={'tier t' + t}>{roman(t)}</span>;

/** Full readout for a part: the blueprint, or a specific item with its marks, quality and wear. */
export function PartInfo({ d, i, versus }: { d: PartDef; i?: PartInst; versus?: PartInst | null }) {
  const it = i ?? { uid: '', def: d.id, mark: 1, q: 1, affixes: [], dura: 1, scar: 0 }; const p = powerOf(it); const vd = versus && versus.uid !== it.uid ? PARTS[versus.def] : null; const vp = versus ? powerOf(versus) : 1; const w = d.weapon; const dps = (x: PartDef, q: number) => (x.weapon ? x.weapon.dmg * (x.weapon.pellets ?? 1) * x.weapon.rate * q : 0);
  const diff = (a: number, b: number, good = 1) => { const e = Math.round((a - b) * 10) / 10; return vd && Math.abs(e) >= 0.1 ? <em class={e * good > 0 ? 'up' : 'down'}>{e > 0 ? '▲' : '▼'}{Math.abs(e)}</em> : null; };
  return <div class="pinfo"><header><Pic d={d} s={4.4} dead={it.dura <= 0} /><div><h3 style={{ color: QCOL[it.q] }}>{d.name}{it.mark > 1 && <span class="mk">Mk {roman(it.mark)}</span>}</h3><p class="dim">{i ? QUALITY[it.q] + ' ' : ''}{SLOT_LABEL[d.slot]} <TierPip t={d.tier} /></p><p class="tags">{[...new Set(d.tags)].map((t) => <Tag key={t} t={t} />)}</p></div></header>
    {i && it.dura <= 0 && <p class="wreck">Wrecked. Restore it at the bench before it works again.</p>}
    {w && <dl><div><dt>{KIND[w.kind]}, <span style={{ color: DCOL[w.dt] }}>{DMG[w.dt]}</span></dt><dd>{Math.round(dps(d, p))} dps {diff(dps(d, p), vd ? dps(vd, vp) : 0)}</dd></div><div><dt>Hits for</dt><dd>{Math.round(w.dmg * p)}{w.pellets ? ` × ${w.pellets}` : ''}, {w.rate}/s</dd></div><div><dt>Range</dt><dd>{w.range} {vd?.weapon && diff(w.range, vd.weapon.range)}</dd></div>{w.splash ? <div><dt>Blast</dt><dd>{w.splash}</dd></div> : null}</dl>}
    <ul class="stats">{d.stats && (Object.keys(d.stats) as StatKey[]).map((k) => <li key={k} class={d.stats![k]! < 0 ? 'neg' : ''}>{statText(k, partStat(k, d.stats![k]!, it))}</li>)}{it.affixes.map((a, n) => <li key={'a' + n} class="aff">{statText(a.k, a.v)}</li>)}</ul>
    {d.ability && <AbilityInfo a={ABILITIES[d.ability]} pow={p} />}<p class="flavor">{d.desc}</p>
    <footer><span>Load {d.load} {vd && diff(d.load, vd.load, -1)}</span><span>Power {d.draw} {vd && diff(d.draw, vd.draw, -1)}</span>{d.integ > 0 && <span>Integrity {Math.round(d.integ * p * (1 - it.scar))}{it.dura < 1 && it.dura > 0 && ` (${Math.round(it.dura * 100)}%)`}</span>}{it.scar > 0.005 && <span class="bad">Scarred −{Math.round(it.scar * 100)}%</span>}</footer></div>;
}
export const slotsOf = (c: ChassisDef) => { const o: Record<string, number> = {}; for (const s of c.slots) o[s.type] = (o[s.type] ?? 0) + 1; return o; };
export const SLOT_ICON: Record<string, string> = { head: 'cyber-eye', arm: 'mechanical-arm', shoulder: 'missile-launcher', back: 'battery-pack', legs: 'robot-leg', mod: 'processor' };
export function ChassisInfo({ c }: { c: ChassisDef }) { const u = thumb('chassis:' + c.id); const n = slotsOf(c); return <div class="pinfo"><header><div class="pic" style={{ width: '6rem', height: '6rem' }}>{u && <img src={u} alt="" />}</div><div><h3>{c.name}</h3><p class="dim">{c.role} chassis <TierPip t={c.tier} /></p><p class="tags"><Tag t={c.tag} /></p></div></header><ul class="slots">{Object.entries(n).map(([k, v]) => <li key={k}><Icon n={SLOT_ICON[k]} /><b>{v}</b> {SLOT_LABEL[k as 'arm']}{v > 1 && k !== 'legs' ? 's' : ''}</li>)}</ul><dl><div><dt>Hull</dt><dd>{c.stats.hull}</dd></div>{c.stats.speed ? <div><dt>Speed</dt><dd>{c.stats.speed > 0 ? '+' : ''}{c.stats.speed}</dd></div> : null}<div><dt>Load</dt><dd>{c.stats.loadCap}</dd></div><div><dt>Power</dt><dd>{c.stats.powerCap}</dd></div></dl><p class="trait">{c.trait}</p>{c.ability && <AbilityInfo a={ABILITIES[c.ability]} />}<p class="flavor">{c.desc}</p></div>; }

export function TipLayer() {
  const [, set] = useState(0); tipState.set = () => set((n) => n + 1); const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { const e = ref.current; if (!e) return; const r = e.getBoundingClientRect(), m = 10; let x = tipState.x + tipState.w + m, y = tipState.y; if (x + r.width > innerWidth - m) x = tipState.x - r.width - m; if (x < m) { x = Math.max(m, Math.min(innerWidth - r.width - m, tipState.x)); y = tipState.y - r.height - m; if (y < m) y = tipState.y + tipState.h + m; } y = Math.max(m, Math.min(innerHeight - r.height - m, y)); e.style.transform = `translate(${x}px,${y}px)`; e.style.opacity = '1'; });
  return tipState.node ? <div class="tip" ref={ref} role="tooltip" style={{ opacity: 0 }}>{tipState.node()}</div> : null;
}
export const chassisName = (id: string) => CHASSIS[id].name;
export const Empty = ({ icon, children }: { icon: string; children: ComponentChildren }) => <div class="empty"><Icon n={icon} s={3} /><p>{children}</p></div>;

/** Survey-map background drawn from noise, seeded per operation. */
export function Contours({ seed }: { seed: number }) {
  const c = useRef<HTMLCanvasElement>(null); useEffect(() => { const e = c.current!; const W = (e.width = 960), H = (e.height = 540); const g = e.getContext('2d')!; const im = g.createImageData(W, H); const r = new RNG(seed); const w = Array.from({ length: 7 }, () => [r.range(0.4, 2.1), r.range(0.4, 2.1), r.range(0, 6), r.range(0.3, 1)]); const f = new Float32Array((W + 1) * (H + 1)); for (let y = 0; y <= H; y++) for (let x = 0; x <= W; x++) { let v = 0; for (const [a, b, p, k] of w) v += Math.sin(x * 0.006 * a + p + Math.sin(y * 0.008 * b + p) * 1.3) * k * Math.cos(y * 0.007 * b - p); f[y * (W + 1) + x] = v * 2.4; } for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = y * (W + 1) + x, q = f[o]; const gr = Math.hypot(f[o + 1] - q, f[o + W + 1] - q) + 1e-4; const n = Math.round(q), major = n % 4 === 0; const l = Math.abs(q - n) / gr; const a = Math.max(0, Math.min(1, (major ? 1.5 : 0.95) - l + 0.5)) * Math.min(1, gr * 60); const i = (y * W + x) * 4; const base = Math.min(46, Math.abs(Math.floor(q)) * 9), up = q > 0 ? 255 : 0; const A = major ? 120 : 70; im.data[i] = im.data[i + 1] = im.data[i + 2] = up * (1 - a) + 16 * a; im.data[i + 3] = base * (1 - a) + A * a; } g.putImageData(im, 0, 0); }, [seed]); return <canvas class="contours" ref={c} aria-hidden="true" />;
}

