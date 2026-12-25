import type { PStats } from './types';

/** Workshop effects. Fractions unless noted. */
export type MetaKey =
  | 'buildCost' | 'upgradeCost' | 'repairCost' | 'scrapYield' | 'quality' | 'markCap' | 'tier' | 'recover' | 'cargoSafe' | 'scarResist'
  | 'weld' | 'rigs' | 'rigYield' | 'shop' | 'rerolls' | 'startBoon' | 'opHeal' | 'xp' | 'boonLuck' | 'bpLuck' | 'chassisSave' | 'bays' | 'levelTech' | 'rareSave';
export type Meta = Record<MetaKey, number>;

export interface SkillNode { id: string; branch: string; name: string; icon: string; max: number; x: number; y: number; req: string[]; text: string; per: number[]; stats?: PStats; meta?: Partial<Meta>; cost?: number }
export interface Branch { id: string; name: string; color: string; icon: string; blurb: string }

export const BRANCHES: Branch[] = [
  { id: 'fab', name: 'Fabrication', color: '#f2b622', icon: 'anvil-impact', blurb: 'Build more complex parts, for less, and better.' },
  { id: 'metal', name: 'Metallurgy', color: '#a9c2cf', icon: 'armor-upgrade', blurb: 'Stronger frames and parts that stay on.' },
  { id: 'salvage', name: 'Salvage', color: '#7de06b', icon: 'recycle', blurb: 'Lose less, recover more, repair cheaper.' },
  { id: 'ord', name: 'Ordnance', color: '#ff6b4a', icon: 'cannon', blurb: 'Everything that shoots or swings.' },
  { id: 'robo', name: 'Robotics', color: '#5fe0c5', icon: 'robot-golem', blurb: 'Better friends.' },
  { id: 'rift', name: 'Riftcraft', color: '#b98cff', icon: 'portal', blurb: 'Abilities, energy and stranger things.' },
  { id: 'dig', name: 'Prospecting', color: '#d9a066', icon: 'war-pick', blurb: 'More ore, more loot, more luck.' },
];
const S: SkillNode[] = [];
/** text uses {1} {2} for per-rank totals. */
const n = (branch: string, id: string, name: string, icon: string, max: number, x: number, y: number, req: string, text: string, per: number[], x2: Pick<SkillNode, 'stats' | 'meta' | 'cost'>) =>
  S.push({ branch, id, name, icon, max, x, y, req: req.split(' ').filter(Boolean), text, per, ...x2 });

n('fab', 'thrift', 'Measure Twice', 'measure-tape', 5, 1, 0, '', 'Building parts and chassis costs {1}% less.', [4], { meta: { buildCost: 0.04 } });
n('fab', 'tier2', 'Journeyman Plans', 'armor-blueprint', 1, 0, 1, 'thrift', 'Unlocks building Tier II parts and chassis.', [], { meta: { tier: 1 } });
n('fab', 'quality', 'Fine Tolerances', 'gem-chain', 5, 2, 1, 'thrift', '+{1}% chance for a new part to come out one quality higher.', [8], { meta: { quality: 0.08 } });
n('fab', 'marks', 'Reforging', 'anvil-impact', 4, 1, 2, 'tier2 quality', 'Raises the mark cap by {1}. Marks make a part 12% stronger each.', [1], { meta: { markCap: 1 } });
n('fab', 'upcost', 'Efficient Tooling', 'gears', 5, 2, 3, 'marks', 'Upgrading marks costs {1}% less.', [6], { meta: { upgradeCost: 0.06 } });
n('fab', 'tier3', 'Master Plans', 'armor-blueprint', 1, 0, 3, 'marks', 'Unlocks building Tier III parts and chassis.', [], { meta: { tier: 1 }, cost: 3 });
n('fab', 'tier4', 'Forbidden Plans', 'armor-blueprint', 1, 0, 5, 'tier3 marks2', 'Unlocks building Tier IV parts and chassis.', [], { meta: { tier: 1 }, cost: 5 });
n('fab', 'marks2', 'Perfect Reforging', 'thor-hammer', 5, 1, 4, 'tier3 upcost', 'Raises the mark cap by {1}.', [1], { meta: { markCap: 1 }, cost: 2 });
n('fab', 'rares', 'Substitution', 'crystal-shine', 4, 2, 5, 'marks2', 'Rare materials (tier 3 and 4) cost {1}% less in every recipe.', [6], { meta: { rareSave: 0.06 }, cost: 2 });

n('metal', 'hull', 'Thicker Plate', 'metal-plate', 5, 1, 0, '', '+{1}% hull.', [4], { stats: { hullPct: 0.04 } });
n('metal', 'armor', 'Tempering', 'armor-upgrade', 5, 0, 1, 'hull', '+{1} armor.', [4], { stats: { armor: 4 } });
n('metal', 'integ', 'Deep Welds', 'anvil', 5, 2, 1, 'hull', 'Parts have {1}% more integrity.', [8], { stats: { integ: 0.08 } });
n('metal', 'load', 'Reinforced Joints', 'weight-lifting-up', 5, 0, 2, 'armor', '+{1}% load capacity.', [5], { stats: { loadPct: 0.05 } });
n('metal', 'power', 'Clean Wiring', 'electrical-socket', 5, 2, 2, 'integ', '+{1}% power capacity.', [4], { stats: { powerPct: 0.04 } });
n('metal', 'fieldrep', 'Self-Sealing Hull', 'auto-repair', 4, 1, 3, 'load power', 'Damaged parts regain {1} integrity per second in battle.', [0.4], { stats: { repair: 0.4 } });
n('metal', 'speed', 'Light Alloys', 'sprint', 4, 0, 4, 'fieldrep', '+{1}% speed.', [3], { stats: { speedPct: 0.03 } });
n('metal', 'resist', 'Ablative Layers', 'layered-armor', 5, 2, 4, 'fieldrep', 'Take {1}% less damage.', [2], { stats: { resist: 0.02 }, cost: 2 });

n('salvage', 'yield', 'Clean Cuts', 'recycle', 5, 1, 0, '', 'Scrapping returns {1}% more of the build cost.', [5], { meta: { scrapYield: 0.05 } });
n('salvage', 'repair', 'Spot Welds', 'wrench', 5, 0, 1, 'yield', 'Repairs cost {1}% less.', [6], { meta: { repairCost: 0.06 } });
n('salvage', 'cargo', 'Strapped Down', 'cargo-crate', 5, 2, 1, 'yield', 'Keep {1}% more cargo when a mech goes down.', [8], { meta: { cargoSafe: 0.08 } });
n('salvage', 'weld', 'Steady Hands', 'gauntlet', 3, 0, 2, 'repair', 'Weld zones are {1}% wider when restoring wrecked parts.', [18], { meta: { weld: 0.18 } });
n('salvage', 'recover', 'Recovery Crew', 'tow-truck', 5, 2, 2, 'cargo', 'Parts are {1}% less likely to be lost when a mech goes down.', [7], { meta: { recover: 0.07 } });
n('salvage', 'patch', 'Road Repairs', 'toolbox', 5, 1, 3, 'weld recover', 'Restore {1}% hull and integrity after every mission.', [4], { meta: { opHeal: 0.04 } });
n('salvage', 'scar', 'Stress Relief', 'mineral-heart', 3, 0, 4, 'patch', 'Restored wrecks lose {1}% less maximum integrity to scarring.', [20], { meta: { scarResist: 0.2 } });
n('salvage', 'blackbox', 'Black Box', 'locked-chest', 3, 2, 4, 'patch', '{1}% chance that a downed chassis is recovered damaged instead of wrecked.', [15], { meta: { chassisSave: 0.15 }, cost: 2 });

n('ord', 'dmg', 'Hot Barrels', 'gunshot', 5, 1, 0, '', '+{1}% damage.', [3], { stats: { dmg: 0.03 } });
n('ord', 'rate', 'Feed Systems', 'machine-gun-magazine', 5, 0, 1, 'dmg', '+{1}% attack speed.', [3], { stats: { atkSpd: 0.03 } });
n('ord', 'melee', 'Follow Through', 'mailed-fist', 5, 2, 1, 'dmg', '+{1}% melee damage.', [6], { stats: { melee: 0.06 } });
n('ord', 'crit', 'Weak Points', 'convergence-target', 5, 0, 2, 'rate', '+{1}% crit chance.', [2], { stats: { crit: 0.02 } });
n('ord', 'range', 'Long Glass', 'spyglass', 4, 2, 2, 'melee', '+{1}% weapon range.', [4], { stats: { range: 0.04 } });
n('ord', 'critdmg', 'Overpenetration', 'bullet-impacts', 5, 0, 3, 'crit', '+{1}% crit damage.', [8], { stats: { critDmg: 0.08 } });
n('ord', 'stab', 'Gyro Mounts', 'big-gear', 3, 2, 3, 'range', '+{1}% fire rate while moving.', [8], { stats: { mobile: 0.08 } });
n('ord', 'leech', 'Reclaimers', 'vampire-dracula', 3, 1, 4, 'critdmg stab', '{1}% of damage dealt repairs hull.', [0.6], { stats: { leech: 0.006 }, cost: 2 });
n('ord', 'master', 'Killing Floor', 'crossed-swords', 5, 1, 5, 'leech', '+{1}% damage and attack speed.', [3], { stats: { dmg: 0.03, atkSpd: 0.03 }, cost: 2 });

n('robo', 'summon', 'Better Firmware', 'delivery-drone', 5, 1, 0, '', '+{1}% summon hull and damage.', [6], { stats: { summon: 0.06 } });
n('robo', 'cap', 'Extra Channels', 'radar-dish', 3, 0, 1, 'summon', '+{1} summon cap.', [1], { stats: { summonCap: 1 }, cost: 2 });
n('robo', 'bay', 'Second Workbench', 'mechanic-garage', 3, 2, 1, 'summon', '+{1} mech bay in the hangar.', [1], { meta: { bays: 1 } });
n('robo', 'rigs', 'Auto-Rigs', 'mine-truck', 4, 2, 2, 'bay', '+{1} mining rig. Rigs dig in secured regions while you fight.', [1], { meta: { rigs: 1 } });
n('robo', 'summon2', 'Hardened Shells', 'robot-golem', 5, 0, 2, 'cap', '+{1}% summon hull and damage.', [7], { stats: { summon: 0.07 } });
n('robo', 'rigyield', 'Rig Maintenance', 'gold-mine', 5, 2, 3, 'rigs', 'Rigs dig {1}% more.', [15], { meta: { rigYield: 0.15 } });
n('robo', 'cap2', 'Legion Protocol', 'rally-the-troops', 2, 0, 3, 'summon2', '+{1} summon cap.', [1], { stats: { summonCap: 1 }, cost: 3 });

n('rift', 'energy', 'Deep Cells', 'battery-pack', 5, 1, 0, '', '+{1}% energy and energy regeneration.', [5], { stats: { energyPct: 0.05, regenPct: 0.05 } });
n('rift', 'abil', 'Focused Discharge', 'lightning-arc', 5, 0, 1, 'energy', '+{1}% ability damage.', [5], { stats: { abil: 0.05 } });
n('rift', 'haste', 'Fast Cycling', 'stopwatch', 5, 2, 1, 'energy', '+{1}% ability haste.', [3], { stats: { haste: 0.03 } });
n('rift', 'area', 'Wide Bore', 'expand', 4, 0, 2, 'abil', '+{1}% area.', [4], { stats: { area: 0.04 } });
n('rift', 'shield', 'Harmonic Shields', 'shield', 5, 2, 2, 'haste', '+{1} shield and +{2}% shield strength.', [15, 4], { stats: { shield: 15, shieldPct: 0.04 } });
n('rift', 'reroll', 'Second Opinion', 'card-pick', 3, 1, 3, 'area shield', '+{1} upgrade reroll per operation.', [1], { meta: { rerolls: 1 } });
n('rift', 'start', 'Pre-Tuned', 'upgrade', 2, 0, 4, 'reroll', 'Start each operation with {1} field upgrade picks.', [1], { meta: { startBoon: 1 }, cost: 2 });
n('rift', 'dur', 'Persistence', 'sands-of-time', 4, 2, 4, 'reroll', '+{1}% duration of abilities and forms.', [6], { stats: { dur: 0.06 } });
n('rift', 'boon', 'Rift Attunement', 'crystal-growth', 3, 1, 5, 'start dur', 'Rare field upgrades appear {1}% more often.', [20], { meta: { boonLuck: 0.2 }, cost: 2 });

n('dig', 'harvest', 'Good Rock', 'ore', 5, 1, 0, '', '+{1}% harvest yield.', [6], { stats: { harvest: 0.06 } });
n('dig', 'magnet', 'Long Reach', 'magnet', 4, 0, 1, 'harvest', '+{1} pickup reach.', [0.8], { stats: { magnet: 0.8 } });
n('dig', 'study', 'Field Notes', 'open-book', 5, 2, 1, 'harvest', '+{1}% builder experience.', [6], { meta: { xp: 0.06 } });
n('dig', 'luck', 'Nose for It', 'clover', 5, 0, 2, 'magnet', '+{1}% luck: better drops from champions and caches.', [5], { stats: { luck: 0.05 } });
n('dig', 'shop', 'Old Friends', 'coins', 4, 2, 2, 'study', 'Market prices are {1}% lower.', [6], { meta: { shop: 0.06 } });
n('dig', 'bp', 'Reverse Engineer', 'armor-blueprint', 4, 1, 3, 'luck shop', '+{1}% blueprint drop chance.', [15], { meta: { bpLuck: 0.15 } });
n('dig', 'harvest2', 'Deep Veins', 'gold-mine', 5, 0, 4, 'bp', '+{1}% harvest yield.', [7], { stats: { harvest: 0.07 } });
n('dig', 'tech', 'Xenologist', 'circuitry', 3, 2, 4, 'bp', 'Aliens drop {1}% more rare salvage.', [12], { meta: { levelTech: 0.12 }, cost: 2 });

export const SKILLS = S;
export const SKILL: Record<string, SkillNode> = Object.fromEntries(S.map((s) => [s.id, s]));
export const skillText = (s: SkillNode, rank: number) => s.text.replace(/\{(\d)\}/g, (_, i) => { const v = s.per[+i - 1] * Math.max(1, rank); return String(Math.round(v * 10) / 10); });

/** Repeatable late-game sinks once a branch has 20 points in it. */
export const MASTERIES: { branch: string; id: string; name: string; text: string; per: number; stats?: PStats; meta?: Partial<Meta> }[] = [
  { branch: 'fab', id: 'x_fab', name: 'Endless Refinement', text: '+{1} mark cap', per: 1, meta: { markCap: 1 } },
  { branch: 'metal', id: 'x_metal', name: 'Endless Tempering', text: '+{1}% hull and integrity', per: 2, stats: { hullPct: 0.02, integ: 0.02 } },
  { branch: 'salvage', id: 'x_salvage', name: 'Endless Thrift', text: '{1}% better road repairs', per: 1, meta: { opHeal: 0.01 } },
  { branch: 'ord', id: 'x_ord', name: 'Endless Fire', text: '+{1}% damage', per: 2, stats: { dmg: 0.02 } },
  { branch: 'robo', id: 'x_robo', name: 'Endless Iteration', text: '+{1}% summon strength', per: 3, stats: { summon: 0.03 } },
  { branch: 'rift', id: 'x_rift', name: 'Endless Resonance', text: '+{1}% ability damage', per: 2.5, stats: { abil: 0.025 } },
  { branch: 'dig', id: 'x_dig', name: 'Endless Appetite', text: '+{1}% harvest yield', per: 3, stats: { harvest: 0.03 } },
];
export const MASTERY_COST = 3;
export const MASTERY_NEED = 20;
