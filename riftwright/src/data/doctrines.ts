import type { Flags, PStats, Tag } from './types';

export interface Doctrine { id: Tag; name: string; short: string; color: string; icon: string; blurb: string; tiers: { need: number; text: string; stats?: PStats; flags?: Flags }[]; reward: Record<number, string> }
export const DOCTRINES: Record<Tag, Doctrine> = {
  hive: { id: 'hive', name: 'Swarmlord', short: 'Hive', color: '#f2b622', icon: 'delivery-drone', blurb: 'Drones, turrets and golems do the fighting.', reward: { 5: 'm_legion', 10: 'broodcrown' }, tiers: [
    { need: 2, text: '+1 summon cap, +20% summon strength', stats: { summonCap: 1, summon: 0.2 } },
    { need: 4, text: '+2 summon cap, summons attack 30% faster', stats: { summonCap: 2 }, flags: { dronePack: 0.3 } },
    { need: 6, text: 'Kills by summons have a 20% chance to build a free drone. +30% summon strength', stats: { summon: 0.3 }, flags: { freeDrone: 0.2 } }] },
  grave: { id: 'grave', name: 'Gravewright', short: 'Grave', color: '#7de06b', icon: 'raise-zombie', blurb: 'The dead work for free.', reward: { 5: 'necropolis', 10: 'revenant' }, tiers: [
    { need: 2, text: '10% chance to raise slain aliens as thralls', flags: { raise: 0.1 } },
    { need: 4, text: 'Thralls have +60% hull and damage. +2% leech', stats: { leech: 0.02 }, flags: { thrallPower: 0.6 } },
    { need: 6, text: 'Thralls never expire. Slain enemies explode for 15% of their hull', flags: { thrallForever: 1, corpseBoom: 0.15 } }] },
  aegis: { id: 'aegis', name: 'Templar', short: 'Aegis', color: '#ffe9a8', icon: 'winged-shield', blurb: 'Shields, repairs and righteous hammers.', reward: { 5: 'm_titan', 10: 'seraph' }, tiers: [
    { need: 2, text: '+20% shield, +20% repair received, +8 armor', stats: { shieldPct: 0.2, healing: 0.2, armor: 8, shield: 20 } },
    { need: 4, text: 'Repairing yourself burns nearby enemies for 80% of the amount', flags: { retribution: 0.8 } },
    { need: 6, text: 'Once per battle at 25% hull: 4 s of immunity. +20% hull', stats: { hullPct: 0.2 }, flags: { autoSeal: 1 } }] },
  brawl: { id: 'brawl', name: 'Juggernaut', short: 'Brawl', color: '#ff6b4a', icon: 'mailed-fist', blurb: 'Walk in. Hit it. Keep walking.', reward: { 5: 'worldsaw', 10: 'colossuslegs' }, tiers: [
    { need: 2, text: '+20% melee damage, +8% hull', stats: { melee: 0.2, hullPct: 0.08 } },
    { need: 4, text: '+2.5% leech, +15 armor', stats: { leech: 0.025, armor: 15 } },
    { need: 6, text: 'Kills grant 4% attack speed and damage for 5 s, stacking 10 times', flags: { frenzy: 1 } }] },
  arcane: { id: 'arcane', name: 'Stormcaller', short: 'Arcane', color: '#8fa8ff', icon: 'lightning-storm', blurb: 'Fire, frost and lightning over a wide area.', reward: { 5: 'voidscepter', 10: 'stormengine' }, tiers: [
    { need: 2, text: '+20% ability damage, +1 energy regen', stats: { abil: 0.2, energyRegen: 1 } },
    { need: 4, text: 'Abilities have a 20% chance to cast again for free', flags: { echo: 0.2 } },
    { need: 6, text: 'Every ability also strikes 4 enemies with lightning. +15% area', stats: { area: 0.15 }, flags: { castStorm: 4 } }] },
  siege: { id: 'siege', name: 'Siegebreaker', short: 'Siege', color: '#d9a066', icon: 'cannon', blurb: 'Long guns and large craters.', reward: { 5: 'meteor', 10: 'leviathan' }, tiers: [
    { need: 2, text: '+12% range, +12% area', stats: { range: 0.12, area: 0.12 } },
    { need: 4, text: 'Standing still for 1 s grants +25% damage and +15% range', flags: { stationary: 1 } },
    { need: 6, text: 'Every 4th shot hits for triple and all shots splash', flags: { fourthShot: 1, splashAll: 1 } }] },
  shade: { id: 'shade', name: 'Shade', short: 'Shade', color: '#b98cff', icon: 'invisible', blurb: 'First strike, last word.', reward: { 5: 'm_critchain', 10: 'wraith' }, tiers: [
    { need: 2, text: '+10% crit chance, +6% speed', stats: { crit: 0.1, speedPct: 0.06 } },
    { need: 4, text: 'Kills have a 25% chance to reset mobility. Your first hit after moving with an ability always crits', flags: { dashReset: 0.25, critReset: 1 } },
    { need: 6, text: '+60% crit damage, +10% dodge', stats: { critDmg: 0.6, dodge: 0.1 } }] },
  shift: { id: 'shift', name: 'Changeling', short: 'Shift', color: '#5fe0c5', icon: 'mecha-mask', blurb: 'The right shape for the moment.', reward: { 5: 'm_protean', 10: 'phoenix' }, tiers: [
    { need: 2, text: 'Changing form releases a shockwave and grants +20% damage for 5 s', flags: { formSurge: 1 } },
    { need: 3, text: 'Changing form grants a 15% hull shield. +10% haste', stats: { haste: 0.1 }, flags: { formShield: 0.15 } },
    { need: 5, text: '+15% to damage, speed and hull', stats: { dmg: 0.15, speedPct: 0.15, hullPct: 0.15 } }] },
  works: { id: 'works', name: 'Prospector', short: 'Works', color: '#c7bda8', icon: 'war-pick', blurb: 'The battle is overhead. The ore is the point.', reward: { 5: 'm_midas', 10: 'foundry' }, tiers: [
    { need: 2, text: '+25% harvest, +2 pickup reach', stats: { harvest: 0.25, magnet: 2 } },
    { need: 4, text: 'A harvest drone mines nearby ore for you. Every 60 materials grants +1% damage this battle', flags: { hoard: 1, harvestDrone: 1 } },
    { need: 6, text: 'Emptied ore nodes become turrets. +20% luck', stats: { luck: 0.2 }, flags: { mineDrone: 1 } }] },
};
export const TAGS = Object.keys(DOCTRINES) as Tag[];
