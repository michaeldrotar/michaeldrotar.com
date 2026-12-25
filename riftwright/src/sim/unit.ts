import type { DmgType, EnemyDef, Mat } from '../data/types';
import type { BossDef } from '../data/enemies';

export type UnitKind = 'mech' | 'enemy' | 'boss' | 'summon' | 'struct' | 'portal' | 'crystal' | 'crawler';
export type SummonType = 'drone' | 'turret' | 'mender' | 'thrall' | 'golem' | 'locust' | 'decoy' | 'harvester' | 'militia';
let NEXT = 1;
export class Unit {
  id = NEXT++; dead = false; team = 1;
  x = 0; z = 0; y = 0; px = 0; pz = 0; py = 0; face = 0; pface = 0; aim = 0; vx = 0; vz = 0; kx = 0; kz = 0;
  r = 0.6; hp = 1; maxHp = 1; shield = 0; maxShield = 0; armor = 0; speed = 0; dmg = 0; flying = false; scale = 1;
  def?: EnemyDef; boss?: BossDef; type = ''; level = 1;
  cd = 0; wind = 0; windMax = 0; act = 0; state = 0; stateT = 0; tx = 0; tz = 0; target: Unit | null = null; retarget = 0;
  // status
  burnT = 0; burnD = 0; chill = 0; frozen = 0; stun = 0; shock = 0; corrode = 0; corrodeT = 0; markT = 0; markA = 0; fear = 0; infest = 0; taunt: Unit | null = null; tauntT = 0;
  affixes: string[] = []; elite = false; asleep = false; life = Infinity; born = 0; flash = 0; moving = 0; slot = 0;
  frontShield = 0; lane = -1; wp = 0; pow = 1; owner = ''; drops?: Partial<Record<Mat, number>>; cost = 1; aura = 0; buffed = 0; focus = false; aux = 0; name = ''; phase = 0; pat = 0; invuln = 0; dt: DmgType = 'kin'; xp = 0; spawnQ = 0; vis = 1; hurtT = 0;
  constructor(public kind: UnitKind, x: number, z: number) { this.x = this.px = x; this.z = this.pz = z; }
  get alive() { return !this.dead && this.hp > 0; }
}
export interface Projectile {
  x: number; z: number; y: number; px: number; pz: number; py: number; vx: number; vz: number; team: number; dmg: number; dt: DmgType; size: number; life: number;
  pierce: number; hit: number[]; splash: number; homing: Unit | null; turn: number; bounce: number; style: string; src: 'weapon' | 'abil' | 'summon' | 'enemy'; slot?: string;
  lob?: { sx: number; sz: number; tx: number; tz: number; t: number; T: number; h: number }; status?: string; statusAmt: number; knock: number; crit: boolean; raise: number; proc: number; seek: boolean; dead?: boolean;
  onEnd?: (x: number, z: number) => void; age: number; mult?: number;
}
export interface Tele { shape: 'circle' | 'line' | 'cone' | 'ring'; x: number; z: number; r: number; ang: number; len: number; w: number; t: number; dur: number; team: number; fn: () => void; dt: DmgType; follow?: Unit; inner?: number }
export interface Zone { x: number; z: number; r: number; t: number; dur: number; every: number; acc: number; style: string; team: number; follow?: Unit; fn: (z: Zone) => void; end?: (z: Zone) => void; id: number; dt: DmgType }
export interface Pickup { x: number; z: number; y: number; vy: number; mat: Mat; n: number; t: number; pull: boolean; vx: number; vz: number }
export interface Buff { id: string; name: string; icon: string; t: number; max: number; stacks: number; mods: Partial<Mods>; bad?: boolean }
export interface Mods { dmg: number; atkSpd: number; speed: number; range: number; dr: number; leech: number; dodge: number; mobile: number; area: number; crit: number }
export interface Rune { x: number; z: number; kind: 'haste' | 'might' | 'ward' | 'surge'; t: number }
export type Fx =
  | { k: 'num'; x: number; z: number; y: number; v: number; dt: DmgType | 'heal' | 'shield' | 'player'; crit?: boolean; small?: boolean }
  | { k: 'boom'; x: number; z: number; r: number; dt: DmgType; big?: boolean }
  | { k: 'ring'; x: number; z: number; r: number; dt: DmgType | 'heal' | 'gold' }
  | { k: 'beam'; x: number; z: number; x2: number; z2: number; dt: DmgType; w: number; y?: number; t?: number }
  | { k: 'arc'; pts: number[]; dt: DmgType }
  | { k: 'swing'; x: number; z: number; ang: number; arc: number; r: number; dt: DmgType; slot?: string }
  | { k: 'cone'; x: number; z: number; ang: number; arc: number; r: number; dt: DmgType }
  | { k: 'muzzle'; x: number; z: number; ang: number; dt: DmgType; slot?: string; big?: boolean }
  | { k: 'die'; x: number; z: number; y: number; type: string; r: number; faction?: string; scale: number }
  | { k: 'spawn'; x: number; z: number; r: number }
  | { k: 'hit'; x: number; z: number; y: number; dt: DmgType }
  | { k: 'break'; slot: string } | { k: 'text'; x: number; z: number; text: string; color: string }
  | { k: 'say'; text: string; sub?: string; tone: 'warn' | 'good' | 'info' | 'boss' }
  | { k: 'sfx'; id: string; x?: number; z?: number; v?: number }
  | { k: 'shake'; v: number } | { k: 'mine'; x: number; z: number; mat: Mat } | { k: 'blink'; x: number; z: number } | { k: 'cast'; id: string } | { k: 'pickup'; mat: Mat; n: number };
