export type SlotType = 'head' | 'arm' | 'shoulder' | 'back' | 'legs' | 'mod';
export type Tag = 'hive' | 'grave' | 'aegis' | 'brawl' | 'arcane' | 'siege' | 'shade' | 'shift' | 'works';
export type DmgType = 'kin' | 'therm' | 'arc' | 'cryo' | 'void' | 'bio';
export type Mat =
  | 'fer' | 'cop' | 'res' | 'tit' | 'lum' | 'cry' | 'emb' | 'vgl'
  | 'chi' | 'ich' | 'sin' | 'psi' | 'rif' | 'xen' | 'apx';
export type Cost = Partial<Record<Mat, number>>;

/** Additive stats. Keys ending in Pct and most others are fractions (0.1 = +10%). */
export type StatKey =
  | 'hull' | 'armor' | 'speed' | 'energy' | 'energyRegen' | 'shield' | 'shieldRegen' | 'powerCap' | 'loadCap'
  | 'hullPct' | 'armorPct' | 'speedPct' | 'energyPct' | 'regenPct' | 'shieldPct' | 'loadPct' | 'powerPct'
  | 'dmg' | 'kin' | 'therm' | 'arc' | 'cryo' | 'void' | 'bio' | 'melee' | 'abil'
  | 'atkSpd' | 'haste' | 'crit' | 'critDmg' | 'range' | 'area' | 'dur' | 'leech'
  | 'summon' | 'summonCap' | 'repair' | 'healing' | 'integ' | 'harvest' | 'magnet'
  | 'mobile' | 'dodge' | 'thorns' | 'luck' | 'resist';
export type Stats = Record<StatKey, number>;
export type PStats = Partial<Stats>;

/** Behaviour switches read by the simulation. Value is a strength or stack count. */
export type Flag =
  | 'multishot' | 'ricochet' | 'pierce' | 'burnHit' | 'chillHit' | 'shockHit' | 'corrodeHit' | 'corpseBoom'
  | 'raise' | 'orbitals' | 'autoNova' | 'retaliate' | 'lastStand' | 'momentum' | 'stationary' | 'execute'
  | 'giantSlayer' | 'castShield' | 'echo' | 'killRefund' | 'thirdCast' | 'droneExplode' | 'droneLeech'
  | 'dronePack' | 'shieldBurst' | 'phoenix' | 'meteor' | 'magnetHeal' | 'mineRage' | 'formSurge' | 'ambush'
  | 'trail' | 'dashDamage' | 'dashReset' | 'frontGuard' | 'shatter' | 'conduct' | 'bloodPrice' | 'critChain'
  | 'flak' | 'teslaAura' | 'splashAll' | 'frenzy' | 'retribution' | 'autoSeal' | 'castStorm' | 'freeDrone'
  | 'thrallForever' | 'hoard' | 'mineDrone' | 'formShield' | 'critReset' | 'regenHull' | 'slowImmune' | 'hover'
  | 'fourthShot' | 'spareParts' | 'thrallPower' | 'harvestDrone' | 'overkill' | 'wildfire' | 'plague';
export type Flags = Partial<Record<Flag, number>>;

export interface WeaponDef {
  kind: 'gun' | 'melee' | 'cone' | 'beam' | 'lob' | 'homing' | 'chain';
  dt: DmgType; dmg: number; rate: number; range: number;
  speed?: number; pellets?: number; spread?: number; splash?: number; arc?: number; pierce?: number;
  chain?: number; knock?: number; ramp?: number; status?: 'burn' | 'chill' | 'shock' | 'corrode'; statusAmt?: number;
  leech?: number; mine?: number; raise?: number; heal?: number; size?: number;
}

export interface PartDef {
  id: string; name: string; slot: SlotType; tier: 1 | 2 | 3 | 4; tags: Tag[]; desc: string;
  cost: Cost; load: number; draw: number; integ: number;
  stats?: PStats; flags?: Flags; weapon?: WeaponDef; ability?: string;
  icon?: string;
  /** How the blueprint is obtained. */
  bp: 'start' | 'drop' | 'boss' | 'mastery' | 'shop';
}

export interface SlotDef { key: string; type: SlotType; label: string }

export interface ChassisDef {
  id: string; name: string; tier: 1 | 2 | 3 | 4; tag: Tag; role: string; desc: string; cost: Cost;
  slots: SlotDef[]; stats: PStats; flags?: Flags; ability?: string; trait: string;
  scale: number; bp: PartDef['bp'];
}

export interface AbilityDef {
  id: string; name: string; icon: string; aim: 'self' | 'point' | 'dir' | 'unit';
  cd: number; cost: number; range?: number; radius?: number; kind: 'offense' | 'defense' | 'mobility' | 'summon' | 'form';
  dt?: DmgType;
  /** Base numbers scaled by part power; v1..v3 are referenced in desc as {1} {2} {3}. */
  v: number[]; scaled: boolean[]; desc: string;
}

export interface EnemyDef {
  id: string; name: string; faction: 'brood' | 'choir' | 'husk'; desc: string;
  hp: number; dmg: number; speed: number; r: number; range: number; atkCd: number; windup: number;
  ai: 'melee' | 'ranged' | 'burst' | 'leap' | 'charge' | 'artillery' | 'support' | 'summon' | 'blink' | 'drain' | 'static';
  cost: number; minLevel: number; armor?: number; flying?: boolean; dt: DmgType; frontShield?: number;
  drops: Partial<Record<Mat, number>>; scale?: number; carcass?: boolean; xp: number; weak?: DmgType; tough?: DmgType;
}
