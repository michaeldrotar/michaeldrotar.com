import type { Flags, PStats, Tag } from './types';

export interface Boon { id: string; name: string; icon: string; rarity: 0 | 1 | 2; tags: Tag[]; text: string; stats?: PStats; flags?: Flags; max: number }
const B: Boon[] = [];
const b = (id: string, name: string, icon: string, rarity: 0 | 1 | 2, tags: string, text: string, x: { stats?: PStats; flags?: Flags; max?: number }) =>
  B.push({ id, name, icon, rarity, tags: tags.split(' ').filter(Boolean) as Tag[], text, max: 5, ...x });

b('b_dmg', 'Heavier Slugs', 'bullet-impacts', 0, '', '+12% damage', { stats: { dmg: 0.12 } });
b('b_rate', 'Quick Feed', 'machine-gun-magazine', 0, 'siege shade', '+14% attack speed', { stats: { atkSpd: 0.14 } });
b('b_hull', 'Bolt-On Armor', 'metal-plate', 0, 'aegis brawl', '+14% hull and repair 10%', { stats: { hullPct: 0.14 } });
b('b_armor', 'Sloped Plate', 'layered-armor', 0, 'aegis brawl', '+12 armor', { stats: { armor: 12 } });
b('b_speed', 'Loose Governor', 'sprint', 0, 'shade', '+8% speed', { stats: { speedPct: 0.08 } });
b('b_regen', 'Hot Dynamo', 'battery-pack', 0, 'arcane', '+25% energy regeneration', { stats: { regenPct: 0.25 } });
b('b_haste', 'Short Cycle', 'stopwatch', 0, 'arcane shift', '+12% ability haste', { stats: { haste: 0.12 } });
b('b_abil', 'Overvolt', 'electric', 0, 'arcane', '+16% ability damage', { stats: { abil: 0.16 } });
b('b_area', 'Wide Charge', 'expand', 0, 'siege arcane', '+12% area', { stats: { area: 0.12 } });
b('b_crit', 'Hairline Cracks', 'convergence-target', 0, 'shade', '+8% crit chance', { stats: { crit: 0.08 } });
b('b_critd', 'Exposed Nerve', 'backstab', 0, 'shade', '+30% crit damage', { stats: { critDmg: 0.3 } });
b('b_range', 'Clean Optics', 'spyglass', 0, 'siege', '+10% weapon range', { stats: { range: 0.1 } });
b('b_melee', 'Wind-Up', 'mailed-fist', 0, 'brawl', '+18% melee damage', { stats: { melee: 0.18 } });
b('b_shield', 'Spare Emitter', 'shield', 0, 'aegis', '+45 shield', { stats: { shield: 45 } });
b('b_integ', 'Double Bolts', 'anvil', 0, 'aegis works', '+25% part integrity and +0.5 repair per second', { stats: { integ: 0.25, repair: 0.5 } });
b('b_harvest', 'Rich Seam', 'ore', 0, 'works', '+25% harvest, +2 pickup reach', { stats: { harvest: 0.25, magnet: 2 } });
b('b_summon', 'Firmware Patch', 'delivery-drone', 0, 'hive grave', '+18% summon strength', { stats: { summon: 0.18 } });
b('b_heal', 'Field Medic', 'health-capsule', 0, 'aegis', '+20% repair received', { stats: { healing: 0.2 } });
b('b_mobile', 'Gyro Shim', 'big-gear', 0, 'shade siege', '+20% fire rate while moving, +4% speed', { stats: { mobile: 0.2, speedPct: 0.04 }, max: 3 });
b('b_burn', 'Incendiary Tips', 'flaming-arrow', 0, 'arcane', '+18% chance to ignite on hit', { flags: { burnHit: 0.18 } });
b('b_chill', 'Coolant Leak', 'frozen-arrow', 0, 'arcane', 'Attacks chill targets', { flags: { chillHit: 0.06 }, max: 3 });
b('b_corrode', 'Acid Bath', 'acid', 0, 'grave', '+20% chance to corrode on hit', { flags: { corrodeHit: 0.2 }, max: 4 });

b('b_cap', 'Open Channel', 'radar-dish', 1, 'hive grave', '+1 summon cap, +10% summon strength', { stats: { summonCap: 1, summon: 0.1 } });
b('b_split', 'Extra Barrel', 'triple-scratches', 1, 'siege', 'Guns fire +1 projectile at 55% damage', { flags: { multishot: 1 }, max: 3 });
b('b_ric', 'Rubber Bullets', 'arrow-wings', 1, 'siege shade', 'Projectiles bounce to +1 target', { flags: { ricochet: 1 }, max: 4 });
b('b_pierce', 'Penetrators', 'spiral-thrust', 1, 'siege', 'Projectiles pierce +1 target', { flags: { pierce: 1 }, max: 4 });
b('b_shock', 'Loose Wire', 'lightning-arc', 1, 'arcane', '+16% chance on hit to arc lightning', { flags: { shockHit: 0.16 }, max: 4 });
b('b_boom', 'Unstable Remains', 'skull-crack', 1, 'grave siege', 'Slain enemies explode for 12% of their hull', { flags: { corpseBoom: 0.12 }, max: 3 });
b('b_raise', 'Grave Signal', 'raise-zombie', 1, 'grave', '+9% chance to raise slain enemies', { flags: { raise: 0.09 }, max: 4 });
b('b_leech', 'Blood Pump', 'vampire-dracula', 1, 'brawl grave', '+2% leech', { stats: { leech: 0.02 }, max: 4 });
b('b_orbit', 'Loose Sawblade', 'circular-saw', 1, 'brawl shade', '+1 blade orbits you', { flags: { orbitals: 1 }, max: 5 });
b('b_retal', 'Live Hull', 'lightning-dissipation', 1, 'aegis arcane', 'Getting hit discharges lightning', { flags: { retaliate: 1 }, max: 3 });
b('b_moment', 'Runaway', 'boot-stomp', 1, 'shade brawl', 'Moving charges your next hit, up to +120%', { flags: { momentum: 1 }, max: 2 });
b('b_exec', 'Last Rites', 'guillotine', 1, 'shade grave', 'Instantly finish enemies below 8% hull', { flags: { execute: 0.08 }, max: 3 });
b('b_giant', 'Bigger They Are', 'giant', 1, 'siege brawl', '+22% damage to champions and bosses', { flags: { giantSlayer: 0.22 }, max: 4 });
b('b_refund', 'Quick Hands', 'sands-of-time', 1, 'shade arcane', 'Kills shave 0.25 s off cooldowns', { flags: { killRefund: 0.25 }, max: 3 });
b('b_cshield', 'Surplus Flux', 'shield-reflect', 1, 'aegis arcane', 'Gain 45% of energy spent as shield', { flags: { castShield: 0.45 }, max: 3 });
b('b_pack', 'Hunting Pack', 'wolf-howl', 1, 'hive', 'Summons attack 22% faster', { flags: { dronePack: 0.22 }, max: 4 });
b('b_kami', 'Dead Man Switch', 'mine-explosion', 1, 'hive', 'Summons explode when destroyed', { flags: { droneExplode: 1 }, max: 3 });
b('b_dleech', 'Tithe', 'linked-rings', 1, 'hive grave', 'Summons repair you for 5% of their damage', { flags: { droneLeech: 0.05 }, max: 3 });
b('b_ambush', 'Opening Move', 'backstab', 1, 'shade', '+35% damage to enemies above 85% hull', { flags: { ambush: 0.35 }, max: 3 });
b('b_dash', 'Backblast', 'rocket-thruster', 1, 'shade shift', 'Mobility abilities blast nearby enemies', { flags: { dashDamage: 1 }, max: 3 });
b('b_third', 'Third Time', 'three-burning-balls', 1, 'arcane', 'Every third ability deals double damage', { flags: { thirdCast: 1 }, max: 2 });
b('b_conduct', 'Conductive', 'electrical-socket', 1, 'arcane', 'Shocked and chilled enemies take 18% more damage', { flags: { conduct: 0.18 }, max: 3 });
b('b_wild', 'Brushfire', 'burning-forest', 1, 'arcane', 'Burning enemies spread fire on death', { flags: { wildfire: 1 }, max: 2 });
b('b_plague', 'Outbreak', 'plague-doctor-profile', 1, 'grave', 'Corrosion deals damage over time and spreads', { flags: { plague: 1 }, max: 2 });
b('b_front', 'Snowplow', 'shield-bash', 1, 'aegis brawl', 'Take 15% less damage from the front', { flags: { frontGuard: 0.15 }, max: 3 });
b('b_maghp', 'Scrap Patch', 'toolbox', 1, 'works', 'Pickups repair 2 hull each', { flags: { magnetHeal: 2 }, max: 3 });
b('b_mine', 'Dig Fever', 'war-pick', 1, 'works brawl', 'Mining stacks a damage buff', { flags: { mineRage: 1 }, max: 2 });
b('b_form', 'Snap Shift', 'mecha-mask', 1, 'shift', 'Changing form releases a shockwave and +20% damage for 5 s', { flags: { formSurge: 1 }, max: 3 });
b('b_trail', 'Fuel Leak', 'fire-ring', 1, 'shade arcane', 'Leave a burning trail while moving', { flags: { trail: 1 }, max: 3 });
b('b_regen2', 'Living Weld', 'auto-repair', 1, 'aegis', 'Regenerate 0.35% hull per second', { flags: { regenHull: 0.0035 }, max: 4 });

b('b_echo', 'Echo', 'echo-ripples', 2, 'arcane', '18% chance for abilities to cast again', { flags: { echo: 0.18 }, max: 3 });
b('b_nova', 'Permafrost', 'ice-spell-cast', 2, 'arcane aegis', 'Frost nova every 8 seconds', { flags: { autoNova: 1 }, max: 2 });
b('b_meteor', 'Bad Weather', 'meteor-impact', 2, 'siege arcane', 'A meteor hits a random enemy every 9 seconds', { flags: { meteor: 1 }, max: 3 });
b('b_last', 'Cornered', 'mineral-heart', 2, 'brawl aegis', 'Below 35% hull: +40% damage, 30% less taken', { flags: { lastStand: 1 }, max: 1 });
b('b_phoenix', 'Second Wind', 'fire-ring', 2, 'aegis', 'Survive a killing blow once per operation at 35% hull', { flags: { phoenix: 1 }, max: 1 });
b('b_frenzy', 'Bloodrush', 'enrage', 2, 'brawl', 'Kills grant stacking attack speed and damage', { flags: { frenzy: 1 }, max: 2 });
b('b_fourth', 'Finale', 'bright-explosion', 2, 'siege', 'Every 4th shot deals triple damage', { flags: { fourthShot: 1 }, max: 2 });
b('b_critc', 'Chain Reaction', 'crossed-slashes', 2, 'shade', 'Crits arc to 2 more targets', { flags: { critChain: 2 }, max: 2 });
b('b_cap2', 'Mass Production', 'robot-golem', 2, 'hive grave', '+3 summon cap', { stats: { summonCap: 3 }, max: 2 });
b('b_glass', 'Red Line', 'glass-heart', 2, 'arcane siege shade', '+35% damage, -15% hull', { stats: { dmg: 0.35, hullPct: -0.15 }, max: 2 });
b('b_titan', 'Fortress', 'castle', 2, 'aegis brawl', '+30% hull, +20 armor', { stats: { hullPct: 0.3, armor: 20 }, max: 2 });
b('b_storm', 'Standing Charge', 'lightning-storm', 2, 'arcane', 'Every ability also strikes 3 enemies with lightning', { flags: { castStorm: 3 }, max: 2 });
b('b_shatter', 'Shatterpoint', 'shattered-heart', 2, 'arcane', 'Killing a chilled enemy shatters it', { flags: { shatter: 1, chillHit: 0.05 }, max: 1 });

export const BOONS = B;
export const BOON: Record<string, Boon> = Object.fromEntries(B.map((x) => [x.id, x]));
export const BOON_RARITY = ['Field', 'Rare', 'Prototype'];
