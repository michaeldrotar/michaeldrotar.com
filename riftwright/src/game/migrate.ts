import { CHASSIS, PARTS } from '../data/parts';
import { MAPS } from '../data/maps';
import { TAGS } from '../data/families';
import type { Mat } from '../data/types';
import { MAX_MARK, SAVE_VERSION, type Mech, type PartInst, type Save } from './model';
import { STARTERS, STARTING_BLUEPRINTS, newSave } from './workshop';

const INTO: Record<string, [Mat, number]> = { fer: ['scrap', 1], cop: ['scrap', 1], res: ['scrap', 1], tit: ['scrap', 2], chi: ['bio', 0.5], ich: ['bio', 0.5], sin: ['bio', 1.5], lum: ['crystal', 1], cry: ['crystal', 1.5], emb: ['crystal', 1.5], psi: ['shard', 1], rif: ['shard', 1], xen: ['shard', 1], vgl: ['shard', 2], apx: ['apex', 1] };
const REGION_ORDER = ['rust', 'mire', 'glass', 'frost', 'ember', 'hollow'];
/** Version 1 workshops (the game before the fronts) keep their mechs, parts, blueprints and materials. Levels become currency to spend again. */
export function migrate(old: any): Save {
  const s = newSave(old.slot ?? 1, STARTERS[0], old.callsign ?? 'Builder'); s.created = old.created ?? s.created; s.playtime = old.playtime ?? 0; const marks: Record<string, number> = {};
  const take = (c: Record<string, number> = {}) => { for (const k in c) { const to = INTO[k]; if (to && c[k] > 0) s.mats[to[0]] += Math.floor(c[k] * to[1]); } };
  s.mats = { scrap: 0, bio: 0, crystal: 0, shard: 0, apex: 0 }; take(old.mats); take(old.op?.cargo); s.mats.scrap += Math.floor((old.scrip ?? 0) / 2);
  const mark = (id: string, m = 1) => { const v = Math.min(MAX_MARK, 1 + Math.floor((m - 1) / 2)); if (v > 1) marks[id] = Math.max(marks[id] ?? 1, v); };
  const part = (p: any): PartInst | null => { if (!p || !PARTS[p.def]) return null; mark(p.def, p.mark); return { uid: String(p.uid), def: p.def, dura: Math.max(0, Math.min(1, +p.dura || 0)) }; };
  s.mechs = (old.mechs as any[]).filter((m) => CHASSIS[m.chassis]).map((m): Mech => { mark('c:' + m.chassis, m.mark); return { uid: String(m.uid), name: String(m.name), chassis: m.chassis, hull: Math.max(0, Math.min(1, +m.hull || 0)), parts: Object.fromEntries(CHASSIS[m.chassis].slots.map((x) => { const p = part(m.parts?.[x.key]); return [x.key, p && PARTS[p.def].slot === x.type ? p : null]; })), paint: m.paint, runs: m.ops ?? 0, kills: m.kills ?? 0 }; });
  if (!s.mechs.length) s.mechs = newSave(1, STARTERS[0], '').mechs; s.active = s.mechs.some((m) => m.uid === old.active) ? old.active : s.mechs[0].uid;
  s.inv = [...old.inv, ...(old.op?.loot ?? [])].map(part).filter((p): p is PartInst => !!p); s.marks = marks;
  s.blueprints = [...new Set([...STARTING_BLUEPRINTS, ...((old.blueprints ?? []) as string[]).filter((b) => (b.startsWith('c:') ? CHASSIS[b.slice(2)] : PARTS[b]))])];
  const lv = Math.max(1, old.level ?? 1); s.valor = (lv - 1) * 60; s.insight = (lv - 1) * 35; for (const t of TAGS) s.mastery[t] = Math.floor((old.doctrine?.[t] ?? 0) / 8);
  const cleared = REGION_ORDER.filter((r) => old.regions?.[r]?.clears > 0).length; MAPS.slice(0, cleared).forEach((m) => { s.maps[m.id] = { wins: 1, runs: 1, threat: 1, best: 0 }; }); s.v = SAVE_VERSION; return s;
}
