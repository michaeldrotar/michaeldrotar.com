/** Headless balance sweep: npm run balance [runs] */
import { computeBuild } from '../src/game/build';
import { makePart, newMech } from '../src/game/economy';
import { makeOperation, rollBoons } from '../src/game/operation';
import { STARTERS, applyMission, newSave } from '../src/game/progress';
import type { Save } from '../src/game/model';
import type { MissionType } from '../src/data/world';
import { REGIONS } from '../src/data/world';
import { World } from '../src/sim/world';
import { botStep } from '../src/sim/bot';

type Rig = { name: string; region: string; threat: number; chassis: string; parts: Record<string, string>; mark: number; q: number; skills: Record<string, number>; boons: number };
const sk = (n: number) => ({ hull: n, armor: n, integ: n, dmg: n, rate: n, melee: n, abil: n, energy: n, summon: n, summon2: n >= 3 ? n - 2 : 0, crit: n > 2 ? n - 2 : 0, fieldrep: n > 2 ? 2 : 0, patch: n > 1 ? n - 1 : 0, resist: n > 3 ? n - 2 : 0, master: n > 4 ? 3 : 0, power: n, load: n });
const rigs: Rig[] = [
  ...STARTERS.map((s) => ({ name: 'T1 ' + s.id, region: 'rust', threat: 1, chassis: s.chassis, parts: s.parts, mark: 1, q: 1, skills: {}, boons: 0 })),
  { name: 'T2 paladin', region: 'mire', threat: 1, chassis: 'bulwark', mark: 3, q: 1, skills: sk(2), boons: 2, parts: { head: 'ramskull', armL: 'breaker', armR: 'scrapshield', shoL: 'warhorn', shoR: 'menderbay', back: 'fixer', legs: 'quad', mod1: 'm_plating', mod2: 'm_vamp' } },
  { name: 'T2 mage', region: 'glass', threat: 1, chassis: 'heron', mark: 4, q: 2, skills: sk(3), boons: 2, parts: { head: 'visor', armR: 'plasmacaster', shoL: 'mortar', shoR: 'teslacoil', back: 'capacitor', legs: 'hoverskirt', mod1: 'm_shock', mod2: 'm_dynamo', mod3: 'm_castshield' } },
  { name: 'T2 necro', region: 'glass', threat: 1, chassis: 'brood', mark: 4, q: 2, skills: sk(3), boons: 2, parts: { head: 'deathmask', armL: 'nanitefist', shoL: 'dronebay', shoR: 'acidcask', back: 'nanitehive', back2: 'auxreactor', legs: 'quad', mod1: 'm_raise', mod2: 'm_boom' } },
  { name: 'T3 jugger', region: 'frost', threat: 1, chassis: 'colossus', mark: 5, q: 2, skills: sk(4), boons: 3, parts: { head: 'berserker', armL: 'pilebunker', armR: 'aegismaul', armL2: 'reaperclaw', armR2: 'buzzsaw', shoL: 'bladehalo', shoR: 'warhorn', legs: 'stompers', mod1: 'm_laststand', mod2: 'm_vamp' } },
  { name: 'T3 siege', region: 'ember', threat: 1, chassis: 'proteus', mark: 5, q: 2, skills: sk(5), boons: 3, parts: { head: 'siegescope', armL: 'thresher', armR: 'railspike', shoL: 'mortar', back: 'silo', legs: 'crawler', mod1: 'm_split', mod2: 'm_giant', mod3: 'm_loader' } },
  { name: 'T3 mage', region: 'ember', threat: 1, chassis: 'choirframe', mark: 6, q: 2, skills: sk(5), boons: 3, parts: { head: 'oracle', armR: 'cryolance', shoL: 'prism', shoR: 'gravwell', shoL2: 'teslacoil', shoR2: 'judgement', back: 'capacitor', legs: 'hoverskirt', mod1: 'm_echo', mod2: 'm_shock', mod3: 'm_castshield' } },
  { name: 'T4 titan', region: 'hollow', threat: 1, chassis: 'leviathan', mark: 6, q: 2, skills: sk(5), boons: 4, parts: { head: 'siegescope', armL: 'thresher', armR: 'railspike', armL2: 'autocannon', armR2: 'singer', shoL: 'mortar', shoR: 'swarmrack', shoL2: 'flakbattery', shoR2: 'dome', back: 'silo', legs: 'stompers', mod1: 'm_split', mod2: 'm_giant', mod3: 'm_titan' } },
  { name: 'T4 lich', region: 'hollow', threat: 3, chassis: 'revenant', mark: 8, q: 3, skills: sk(5), boons: 4, parts: { head: 'psimask', armL: 'voidscepter', armR: 'nanitefist', shoL: 'reclaimer', shoR: 'locusthive', shoL2: 'broodcrown', back: 'necropolis', back2: 'leechtank', legs: 'crawler', mod1: 'm_legion', mod2: 'm_boom', mod3: 'm_vamp', mod4: 'm_droneleech' } },
];
const stuck: string[] = [];
const runs = +(process.argv[2] ?? 2); const only = process.argv[3]; const tOnly = process.argv[4];
const types: MissionType[] = ['holdout', 'rupture', 'harvest', 'frontline', 'escort', 'hunt', 'boss'];
for (const rig of rigs) {
  if (only && !rig.name.includes(only)) continue; const line: string[] = []; let opw = 0;
  for (const type of types) {
    if (tOnly && type !== tOnly) continue; let win = 0, time = 0, hull = 0, broke = 0, mats = 0, ms = 0, xp = 0, peak = 0;
    for (let i = 0; i < runs; i++) {
      const s: Save = newSave(0, STARTERS[0], 'bot'); s.skills = rig.skills; s.count.ops = 1; for (const r of REGIONS) s.regions[r.id].open = REGIONS.indexOf(r) <= REGIONS.findIndex((x) => x.id === rig.region);
      const m = newMech(rig.chassis, 'bot', rig.q); m.mark = rig.mark; for (const k in rig.parts) m.parts[k] = makePart(rig.parts[k], rig.q, rig.mark); s.mechs = [m]; s.active = m.uid;
      const op = makeOperation(s, rig.region, rig.threat, 'normal', 1000 + i * 77); s.op = op; const layer = type === 'boss' ? 6 : 2; const node = { ...op.nodes[0], type, layer, seed: 5000 + i * 13 + types.indexOf(type), elite: false };
      const extra = type === 'boss' ? rig.boons * 3 + 6 : rig.boons; for (let b = 0; b < extra; b++) { const c = rollBoons(s, op); if (c[0]) op.boons[c[0]] = (op.boons[c[0]] ?? 0) + 1; }
      if (i === 0 && type === types[0]) { const b = computeBuild(m, s); console.log(`\n== ${rig.name} · ${b.title} · hull ${b.maxHull | 0} dps ${b.dps | 0} armor ${b.armor | 0} load ${b.load}/${b.loadCap | 0} power ${b.draw}/${b.powerCap | 0} spd ${b.speed.toFixed(1)} rating ${b.rating} ${b.issues.join(' ')}`); }
      const w = new World(s, op, node); const st = { t: 0, mineAfter: false }; const t0 = performance.now(); while (!w.over && w.t < 420) { botStep(w, st); w.step(); w.fx.length = 0; peak = Math.max(peak, w.units.length); while (op.pending > 0) { op.pending--; const c = rollBoons(s, op); if (c[0]) { op.boons[c[0]] = (op.boons[c[0]] ?? 0) + 1; w.rebuild(); } } }
      if (!w.over) { const f = w.units.filter((u) => u.team === 1 && u.kind !== 'crystal'); stuck.push(`${rig.name}/${type} me(${w.me.x.toFixed(0)},${w.me.z.toFixed(0)}) order ${w.order.t} range ${w.engageRange().toFixed(1)} portals/foes: ` + f.slice(0, 5).map((u) => `${u.type}[${u.x.toFixed(0)},${u.z.toFixed(0)} y${u.y.toFixed(1)} hp${((u.hp / u.maxHp) * 100) | 0}% vis${u.vis} asleep${u.asleep} inv${u.invuln.toFixed(1)} tgt ${u.target?.type || u.target?.kind} d${u.target ? Math.hypot(u.target.x - u.x, u.target.z - u.z).toFixed(0) : '-'}]`).join(' ') + ` n=${f.length} wave ${w.mission.wave} rifts ${w.zones.filter((z) => z.style === 'rift').length}`); }
      ms += (performance.now() - t0) / (w.t * 60); const r = w.report(); if (r.won) win++; time += w.t; hull += r.hull; broke += r.partsBroken; mats += Object.values(r.mats).reduce((a, b) => a + b, 0); xp += r.xp; applyMission(s, op, r);
    }
    line.push(`${type.padEnd(9)} win ${win}/${runs} t ${(time / runs) | 0}s hull ${((hull / runs) * 100) | 0}% broke ${(broke / runs).toFixed(1)} mats ${(mats / runs) | 0} xp ${(xp / runs) | 0} peak ${peak} ${(ms / runs).toFixed(2)}ms/tick`); opw += win;
  }
  console.log(line.join('\n'));
}

if (stuck.length) console.log('STUCK\n' + stuck.join('\n'));
