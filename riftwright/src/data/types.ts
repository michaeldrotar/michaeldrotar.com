export type SlotType = 'head' | 'arm' | 'shoulder' | 'back' | 'legs' | 'mod';
export type Tag = 'hive' | 'grave' | 'aegis' | 'brawl' | 'arcane' | 'siege' | 'shade' | 'shift' | 'works';
export type DmgType = 'kin' | 'therm' | 'arc' | 'cryo' | 'void' | 'bio';
export type Faction = 'brood' | 'choir' | 'husk';
export type Mat = 'scrap' | 'bio' | 'crystal' | 'shard' | 'apex';
export type Cost = Partial<Record<Mat, number>>;
/** Ground that hinders a mech unless its legs are built for it. */
export type Terrain = 'sand' | 'mud' | 'ice' | 'lava';

/** Additive stats. Hull, armor, speed, shield, repair, carry and radar are absolute; the rest are fractions (0.1 = +10%). */
export type StatKey =
  | 'hull' | 'armor' | 'speed' | 'shield' | 'repair' | 'carry' | 'radar'
  | 'hullPct' | 'speedPct' | 'shieldPct' | 'healing' | 'resist' | 'dodge' | 'thorns' | 'leech'
  | 'dmg' | 'kin' | 'therm' | 'arc' | 'cryo' | 'void' | 'bio' | 'melee' | 'big'
  | 'rate' | 'area' | 'range' | 'crit' | 'critDmg' | 'dur' | 'haste' | 'power' | 'summon' | 'magnet';
export type Stats = Record<StatKey, number>;
export type PStats = Partial<Stats>;

/** Behaviour switches read by the simulation. The value is a strength, chance or stack count. */
export type Flag =
  | 'burnHit' | 'chillHit' | 'corrodeHit' | 'shockHit' | 'corpseBoom' | 'raise' | 'autoNova' | 'retaliate' | 'lastStand' | 'momentum'
  | 'stationary' | 'execute' | 'giantSlayer' | 'killRefund' | 'droneExplode' | 'droneLeech' | 'shieldBurst' | 'phoenix' | 'meteor'
  | 'formSurge' | 'ambush' | 'trail' | 'dashBlast' | 'shatter' | 'critChain' | 'flak' | 'frenzy' | 'retribution' | 'autoSeal' | 'freeDrone'
  | 'thrallPower' | 'wildfire' | 'plague' | 'echo' | 'castStorm' | 'fourthShot' | 'focus' | 'thermalShock' | 'conduct' | 'undertow' | 'liveDrones'
  | 'killZone' | 'extraSummon' | 'splitShot' | 'sureFooted';
export type Flags = Partial<Record<Flag, number>>;

export type WeaponKind = 'gun' | 'melee' | 'cone' | 'beam' | 'lob' | 'homing' | 'chain' | 'drone' | 'turret' | 'mines' | 'orbit' | 'nova' | 'strike' | 'well' | 'mender' | 'ward';
/** What a weapon looks for when it picks a target. */
export type Aim = 'near' | 'big' | 'pack' | 'fresh' | 'weak' | 'self';
export type Status = 'burn' | 'chill' | 'shock' | 'corrode';
export interface WeaponDef {
  kind: WeaponKind; aim: Aim; dt: DmgType;
  /** Damage per hit, attacks per second, reach in metres. */
  dmg: number; rate: number; range: number;
  speed?: number; spread?: number; size?: number;
  /** Projectiles, drones, mines or blades. */
  count?: number;
  splash?: number; arc?: number; pierce?: number; chain?: number; knock?: number; ramp?: number;
  status?: Status; amt?: number; leech?: number; dur?: number; raise?: number;
  /** Extra behaviour switched on by milestones. */
  crit?: number; execute?: number; boom?: number; freeze?: number; pull?: number; nth?: number; pool?: number; stun?: number; shield?: number; heal?: number;
}
/** What a milestone changes: `add` is added to the weapon's numbers, `mul` multiplies them. */
export interface Milestone { name: string; text: string; add?: Partial<Record<keyof WeaponDef, number>>; mul?: Partial<Record<keyof WeaponDef, number>> }

export interface PartDef {
  id: string; name: string; slot: SlotType; tier: 1 | 2 | 3 | 4; tags: Tag[]; desc: string; weight: number; cost: Cost;
  stats?: PStats; flags?: Flags; weapon?: WeaponDef; ability?: string; icon: string;
  /** Reached at 4, 8 and 12 bonuses during a run. */
  milestones?: [Milestone, Milestone, Milestone];
  /** Legs only: terrain that does not slow them. */
  grip?: Terrain[];
}
export interface SlotDef { key: string; type: SlotType; label: string }
export interface ChassisDef {
  id: string; name: string; tier: 1 | 2 | 3 | 4; tag: Tag; role: string; desc: string; trait: string; cost: Cost;
  slots: SlotDef[]; stats: PStats; flags?: Flags; ability?: string; scale: number;
}
export interface AbilityDef {
  id: string; name: string; icon: string; kind: 'offense' | 'defense' | 'mobility' | 'summon' | 'form'; cd: number; dt?: DmgType;
  /** Numbers shown as {1} {2} {3} in desc; the ones flagged in `scaled` grow with ability power. */
  v: number[]; scaled: boolean[]; desc: string;
}
export interface EnemyDef {
  id: string; name: string; faction: Faction; desc: string; hp: number; dmg: number; speed: number; r: number;
  /** Reach of its attack beyond its own body, seconds between attacks, and seconds of warning before one lands. */
  range: number; atkCd: number; windup: number;
  ai: 'melee' | 'ranged' | 'burst' | 'leap' | 'charge' | 'artillery' | 'support' | 'summon' | 'blink' | 'drain' | 'static' | 'runner';
  dt: DmgType; xp: number; armor?: number; flying?: boolean; frontShield?: number; big?: boolean; weak?: DmgType; tough?: DmgType;
}
