import type { BossDef, BossPattern } from '../data/enemies';
import type { DmgType, EnemyDef, Mat, Status } from '../data/types';
import type { Arm } from './weapons';

/** foe: ordinary alien. boss. ally: anything that fights for you. struct: a building or objective with hull. */
export type Kind = 'mech' | 'foe' | 'boss' | 'ally' | 'struct';
let NEXT = 1;
export class Unit {
  id = NEXT++; dead = false; team = 1; type = ''; name = '';
  x = 0; z = 0; y = 0; px = 0; pz = 0; py = 0; vx = 0; vz = 0; kx = 0; kz = 0; face = 0; pface = 0; aim = 0;
  r = 0.6; hp = 1; max = 1; shield = 0; maxShield = 0; armor = 0; speed = 0; dmg = 0; scale = 1; flying = false; dt: DmgType = 'kin'; xp = 0; big = false; front = 0;
  def?: EnemyDef; boss?: BossDef;
  /** Where it is headed when nothing closer distracts it, and what it is attacking now. */
  goal: Unit | null = null; tgt: Unit | null = null; think = 0;
  cd = 0; wind = 0; windMax = 0; state = 0; t = 0; tx = 0; tz = 0; act: BossPattern | '' = ''; pat = 0; phase = 0; aux = 0; hits: Set<number> | null = null;
  burnT = 0; burnD = 0; chill = 0; frozen = 0; stun = 0; shockT = 0; shockCd = 0; corrode = 0; corrodeT = 0; markT = 0; markA = 0; fear = 0;
  affixes: string[] = []; elite = false; charmed = 0; invuln = 0; vis = 1; born = 0; life = Infinity; flash = 0; hurtT = 9; buffed = 0;
  /** Allies: the weapon that made it, so its kills count for that weapon. */
  arm: Arm | null = null; rate = 1; reach = 10; tag = '';
  /** Buildings: the solid they stand for. Foes: whether the way to the target is clear. */
  solid = -1; direct = false; aux2 = 0; aux3 = 0; stomp = false;
  constructor(public kind: Kind, x: number, z: number) { this.x = this.px = x; this.z = this.pz = z; }
}
export interface HitOpt { dt: DmgType; arm?: Arm | null; crit?: number; melee?: boolean; status?: Status; amt?: number; knock?: number; kx?: number; kz?: number; stun?: number; freeze?: number; leech?: number; raise?: number; execute?: number; nth?: boolean; /** Follow-up damage that must not set off more follow-ups. */ quiet?: boolean; ally?: Unit | null; blast?: boolean }
export interface Shot {
  x: number; z: number; y: number; px: number; pz: number; py: number; vx: number; vz: number; team: number; dmg: number; dt: DmgType; size: number; life: number; age: number; pierce: number; hit: number[]; splash: number; homing: Unit | null; turn: number; seek: boolean; style: string; o: HitOpt; from?: Unit;
  lob?: { sx: number; sz: number; tx: number; tz: number; t: number; T: number; h: number }; pool?: number; pull?: number; dead?: boolean;
}
export interface Tele { shape: 'circle' | 'line' | 'cone' | 'ring'; x: number; z: number; r: number; ang: number; len: number; w: number; inner: number; t: number; dur: number; team: number; dt: DmgType; follow?: Unit; fn: () => void }
export interface Zone { style: string; x: number; z: number; r: number; t: number; dur: number; every: number; acc: number; team: number; follow?: Unit; fn: (z: Zone) => void; end?: (z: Zone) => void }
export interface Drop { kind: 'xp' | 'mat' | 'kit' | 'magnet'; mat?: Mat; x: number; z: number; px: number; pz: number; v: number; t: number; pull: number }
export interface Buff { id: string; t: number; max: number; stacks: number }
export type SayWho = { who: string; text: string };
export type Fx =
  | { k: 'num'; x: number; z: number; y: number; v: number; dt: DmgType | 'heal' | 'shield' | 'player'; crit?: boolean }
  | { k: 'boom'; x: number; z: number; r: number; dt: DmgType; big?: boolean } | { k: 'ring'; x: number; z: number; r: number; dt: DmgType | 'heal' | 'gold' | 'shield' }
  | { k: 'beam'; x: number; z: number; x2: number; z2: number; dt: DmgType; w: number; slot?: string; sky?: boolean; t?: number; from?: number } | { k: 'arc'; pts: number[]; dt: DmgType }
  | { k: 'swing'; x: number; z: number; ang: number; arc: number; r: number; dt: DmgType; slot?: string } | { k: 'cone'; x: number; z: number; ang: number; arc: number; r: number; dt: DmgType; slot?: string } | { k: 'muzzle'; x: number; z: number; ang: number; dt: DmgType; slot?: string; big?: boolean }
  | { k: 'die'; x: number; z: number; y: number; type: string; r: number; faction?: string; elite?: boolean } | { k: 'spawn'; x: number; z: number; r: number } | { k: 'hit'; x: number; z: number; y: number; dt: DmgType } | { k: 'hurt'; v: number; x: number; z: number } | { k: 'block' }
  | { k: 'text'; x: number; z: number; text: string; color: string } | { k: 'say'; line: SayWho; now?: boolean } | { k: 'banner'; title: string; sub?: string; tone: 'good' | 'bad' | 'info' | 'boss' } | { k: 'sfx'; id: string; x?: number; z?: number; v?: number } | { k: 'shake'; v: number } | { k: 'blink'; x: number; z: number } | { k: 'pick'; kind: Drop['kind']; mat?: Mat; v: number } | { k: 'level'; n: number } | { k: 'milestone'; slot: string; name: string; text: string } | { k: 'ruin'; solid: number } | { k: 'down' };
