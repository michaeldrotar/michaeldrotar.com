import { RNG, hash } from '../core/util';
import { BOONS, type Boon } from '../data/boons';
import { EVENTS } from '../data/events';
import type { Mat } from '../data/types';
import { MUTATORS, MUTATOR, REGION, type MissionType } from '../data/world';
import { computeBuild, skillMeta } from './build';
import type { NodeType, OpNode, Operation, Save } from './model';

export const enemyLevel = (op: Pick<Operation, 'region' | 'threat'>, layer: number) => REGION[op.region].level + (op.threat < 1 ? -3 + layer * 0.25 : (op.threat - 1) * 2 + layer * 0.35);
/** Rating at which a run of this level is an even fight. */
export const danger = (level: number) => Math.round(185 * Math.pow(1.097, level - 1));
/** Threat 0 is a patrol: easier than the region's normal level, pays less, and does not advance the region. */
export const PATROL = 0;
export const threatName = (t: number) => (t === PATROL ? 'Patrol' : `Threat ${t}`);
export const mutatorCount = (threat: number) => Math.min(6, Math.floor(threat / 2));
export const rewardMult = (op: Pick<Operation, 'mutators' | 'threat' | 'kind'>) =>
  (1 + (op.threat - 1) * 0.18) * (1 + op.mutators.reduce((s, m) => s + MUTATOR[m].reward, 0)) * (op.kind === 'daily' ? 1.5 : 1);
export const threatMutators = (region: string, threat: number, seed: number) => new RNG(hash(region + threat) ^ seed).sample(MUTATORS, mutatorCount(threat)).map((m) => m.id);

export const LAYERS = 7;
export function makeOperation(save: Save, region: string, threat: number, kind: Operation['kind'], seed: number): Operation {
  const r = new RNG(seed); const reg = REGION[region]; const meta = skillMeta(save);
  const ores = Object.keys(reg.ores) as Mat[]; const surge = save.surge.region === region ? save.surge.mat : null;
  const mat = () => surge && r.chance(0.4) ? surge : r.weighted(ores, (m) => reg.ores[m]!);
  const nodes: OpNode[] = []; const layers: OpNode[][] = []; let id = 0;
  const combat: MissionType[] = ['holdout', 'rupture', 'harvest', 'frontline', 'escort', 'hunt'];
  const bag = r.shuffle([...combat, ...combat]);
  const evs = r.shuffle(EVENTS.map((e) => e.id));

  if (kind === 'gauntlet') {
    nodes.push({ id: 0, layer: 0, lane: 1, type: 'gauntlet', elite: false, links: [], mat: mat(), seed: r.int(1, 1e9) });
  } else {
    for (let l = 0; l < LAYERS; l++) {
      const row: OpNode[] = [];
      const lanes = l === LAYERS - 1 ? [1] : l === 0 ? [0, 2] : r.chance(0.6) ? [0, 1, 2] : r.shuffle([0, 1, 2]).slice(0, 2).sort();
      for (const lane of lanes) {
        let type: NodeType; let elite = false;
        if (l === LAYERS - 1) type = 'boss';
        else if (l === 0) type = save.count.ops ? bag.pop()! : lane === 0 ? 'harvest' : 'holdout';
        else {
          const x = r.next();
          if (l === 3) type = x < 0.45 ? 'workshop' : x < 0.75 ? 'trader' : 'event';
          else if (l === 5) type = x < 0.35 ? 'workshop' : bag.pop() ?? r.pick(combat);
          else type = x < 0.66 ? bag.pop() ?? r.pick(combat) : x < 0.88 ? 'event' : x < 0.95 ? 'cache' : 'trader';
          if (l >= 2 && combat.includes(type as MissionType) && r.chance(0.28)) elite = true;
        }
        row.push({ id: id++, layer: l, lane, type, elite, links: [], mat: mat(), seed: r.int(1, 1e9), event: type === 'event' ? evs.pop() : undefined });
      }
      // Never let a whole middle layer be non-combat, or a run could skip most of the fighting.
      if (l !== 3 && l < LAYERS - 1 && !row.some((n) => combat.includes(n.type as MissionType))) { row[0].type = bag.pop() ?? r.pick(combat); row[0].event = undefined; }
      layers.push(row); nodes.push(...row);
    }
    for (let l = 0; l < LAYERS - 1; l++) {
      for (const a of layers[l]) {
        const near = layers[l + 1].filter((b) => Math.abs(b.lane - a.lane) <= 1 || layers[l + 1].length === 1);
        const pickFrom = near.length ? near : layers[l + 1];
        a.links = pickFrom.filter((_, i) => i === 0 || r.chance(0.72)).map((b) => b.id);
      }
      for (const b of layers[l + 1]) if (!layers[l].some((a) => a.links.includes(b.id))) [...layers[l]].sort((x, y) => Math.abs(x.lane - b.lane) - Math.abs(y.lane - b.lane))[0].links.push(b.id);
    }
  }
  return {
    region, threat, seed, kind, mutators: threatMutators(region, threat, kind === 'daily' ? seed : 0), nodes, at: -1, visited: [], resolved: true, cargo: {}, scrip: 0, loot: [], bps: [],
    level: 1, xp: 0, pending: meta.startBoon, boons: {}, offer: [], rerolls: 1 + meta.rerolls, phoenixUsed: false, mech: save.active, kills: 0, time: 0, bossDown: false, hoard: 0, bestWave: 0, partsLost: 0,
  };
}
export const reachable = (op: Operation) => (op.at < 0 ? op.nodes.filter((n) => n.layer === 0) : op.nodes[op.at].links.map((i) => op.nodes[i]));
export const opXpNeed = (lvl: number) => 22 + lvl * 15 + Math.pow(lvl, 1.75) * 2.1;

/** Upgrade drafts lean toward the doctrines the mech already uses. */
export function rollBoons(save: Save, op: Operation, n = 3, r = new RNG(Math.random() * 2 ** 31)): string[] {
  const mech = save.mechs.find((m) => m.uid === op.mech)!; const b = computeBuild(mech, save, op.boons); const luck = 1 + skillMeta(save).boonLuck + b.stats.luck * 0.5;
  const hasGun = b.weapons.some((w) => ['gun', 'homing'].includes(w.def.kind)); const hasMelee = b.weapons.some((w) => w.def.kind === 'melee');
  const hasForm = b.abilities.some((a) => a.id.startsWith('morph') || a.id === 'proteus'); const summons = b.stats.summonCap > 0;
  const need: Record<string, boolean> = { b_split: hasGun, b_ric: hasGun, b_pierce: hasGun, b_melee: hasMelee, b_form: hasForm, b_summon: summons, b_pack: summons, b_kami: summons, b_dleech: summons };
  const ok = (x: Boon) => (op.boons[x.id] ?? 0) < x.max && need[x.id] !== false;
  const out: string[] = [];
  while (out.length < n) {
    const pool = BOONS.filter((x) => ok(x) && !out.includes(x.id)); if (!pool.length) break;
    out.push(r.weighted(pool, (x) => {
      const fit = x.tags.length ? x.tags.reduce((s, t) => s + b.tags[t], 0) / x.tags.length : 1.4;
      return [1, 0.5 * luck, 0.17 * luck][x.rarity] * (0.35 + fit * 0.45);
    }).id);
  }
  return out;
}
