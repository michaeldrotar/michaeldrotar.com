import type { Flag, Flags, PStats, StatKey } from './types';

const pc = (v: number) => `${v < 0.05 ? Math.round(v * 1000) / 10 : Math.round(v * 100)}%`;
/** The one place a behaviour is put into words. */
export const FLAG_TEXT: Record<Flag, (v: number) => string> = {
  burnHit: (v) => `${pc(v)} of hits set aliens on fire`, chillHit: () => 'Hits chill aliens, then freeze them', corrodeHit: (v) => `${pc(v)} of hits corrode armor`, shockHit: (v) => `${pc(v)} of hits arc lightning to 3 more aliens`,
  corpseBoom: (v) => `Killed aliens explode for ${pc(v)} of their hull`, raise: (v) => `${pc(v)} of kills get back up on your side`, autoNova: () => 'Releases a frost nova every 8 seconds', retaliate: () => 'Getting hit discharges lightning at whatever is near',
  lastStand: () => 'Below 35% hull: +40% damage, 30% less damage taken', momentum: () => 'Moving charges your next hit, up to +120%', stationary: () => 'Standing still for a second: +25% damage, +15% range', execute: (v) => `Finishes aliens below ${pc(v)} hull`,
  giantSlayer: (v) => `+${pc(v)} damage to elites and bosses`, killRefund: (v) => `Each kill takes ${v} s off your cooldowns`, droneExplode: () => 'Drones and turrets explode when they go down', droneLeech: (v) => `Drones and thralls repair you for ${pc(v)} of their damage`,
  shieldBurst: () => 'Your shield explodes when it breaks', phoenix: () => 'Survive one killing blow per run, at 40% hull', meteor: () => 'A meteor hits a random alien every 7 seconds', formSurge: () => 'Changing shape: a shockwave, then +20% damage for 5 s',
  ambush: (v) => `+${pc(v)} damage to healthy aliens`, trail: () => 'You leave fire behind you', dashBlast: () => 'Movement abilities blast nearby aliens', shatter: () => 'Chilled aliens burst into shards when they die', critChain: (v) => `Critical hits cut ${v} more aliens for half damage`,
  flak: () => 'Shoots alien projectiles out of the air', frenzy: () => 'Kills stack attack speed and damage for 5 s', retribution: () => 'Repairing yourself burns aliens around you', autoSeal: () => 'Once per run at 25% hull: 4 s of immunity', freeDrone: (v) => `${pc(v)} of drone kills build a free drone`,
  thrallPower: (v) => `Thralls have +${pc(v)} hull and damage`, wildfire: () => 'Burning aliens pass the fire on when they die', plague: () => 'Corrosion does damage over time and spreads', echo: (v) => `${pc(v)} chance for an ability to go off twice`,
  castStorm: (v) => `Lightning strikes ${v} aliens every 3 seconds`, fourthShot: () => 'Every 4th shot from a gun hits for triple', focus: (v) => `Every empty weapon mount adds ${pc(v)} weapon damage`, thermalShock: () => 'Aliens that burn while chilled take a burst of damage',
  conduct: (v) => `+${pc(v)} damage to aliens with a status effect`, undertow: () => 'Explosions pull aliens in before they go off', liveDrones: () => 'Drones and turrets arc lightning when they hit', killZone: (v) => `+${pc(v)} damage to aliens near a portal`,
  extraSummon: (v) => `+${v} to every drone bay and turret kit`, splitShot: (v) => `Guns, launchers and homing weapons fire ${v} extra`, sureFooted: () => 'Rough ground slows you half as much',
};
export const STAT_TEXT: Record<StatKey, string> = {
  hull: 'hull', armor: 'armor', speed: 'speed', shield: 'shield', repair: 'hull repaired per second', carry: 'carrying capacity', radar: 'm radar', hullPct: 'hull', speedPct: 'speed', shieldPct: 'shield', healing: 'repair received', resist: 'damage resisted', dodge: 'dodge chance', thorns: 'melee damage returned', leech: 'damage returned as hull',
  dmg: 'damage', kin: 'kinetic damage', therm: 'thermal damage', arc: 'arc damage', cryo: 'cryo damage', void: 'void damage', bio: 'bio damage', melee: 'melee damage', big: 'damage to elites and bosses',
  rate: 'fire rate', area: 'area', range: 'range', crit: 'critical chance', critDmg: 'critical damage', dur: 'duration', haste: 'ability recharge', power: 'ability power', summon: 'drone and thrall strength', magnet: 'pickup reach',
};
const ABS = new Set<StatKey>(['hull', 'armor', 'speed', 'shield', 'repair', 'carry', 'radar']);
export const statText = (k: StatKey, v: number) => `${v > 0 ? '+' : '−'}${ABS.has(k) ? (Math.abs(v) < 5 ? Math.round(Math.abs(v) * 10) / 10 : Math.round(Math.abs(v))) : pc(Math.abs(v))} ${STAT_TEXT[k]}`;
export const describe = (s?: PStats, f?: Flags): string[] => [...Object.entries(s ?? {}).map(([k, v]) => statText(k as StatKey, v)), ...Object.entries(f ?? {}).map(([k, v]) => FLAG_TEXT[k as Flag](v))];
