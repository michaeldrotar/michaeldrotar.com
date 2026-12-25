import type { Cost, Mat, StatKey, Tag } from '../data/types';
import type { MissionType } from '../data/world';

export interface Affix { k: StatKey; v: number }
export interface PartInst { uid: string; def: string; mark: number; q: number; affixes: Affix[]; dura: number; junk?: boolean; scar: number }
export interface Paint { a: string; b: string; c: string }
export interface Mech {
  uid: string; name: string; chassis: string; mark: number; q: number; hull: number; scar: number;
  parts: Record<string, PartInst | null>; paint: Paint; keys: string[]; kills: number; ops: number;
}
export type NodeType = MissionType | 'event' | 'workshop' | 'trader' | 'cache';
export interface OpNode { id: number; layer: number; lane: number; type: NodeType; elite: boolean; links: number[]; mat: Mat; seed: number; event?: string }
export interface Operation {
  region: string; threat: number; seed: number; kind: 'normal' | 'daily' | 'gauntlet'; mutators: string[]; nodes: OpNode[];
  at: number; visited: number[]; resolved: boolean; cargo: Cost; scrip: number; loot: PartInst[]; bps: string[];
  level: number; xp: number; pending: number; boons: Record<string, number>; offer: string[]; rerolls: number;
  phoenixUsed: boolean; mech: string; kills: number; time: number; stock?: ShopItem[]; bossDown: boolean; hoard: number; bestWave: number; partsLost: number;
}
export interface ShopItem { id: string; kind: 'part' | 'bp' | 'mat'; part?: PartInst; bp?: string; mat?: Mat; n?: number; price: number; sold?: boolean }
export interface Contract { id: string; kind: string; text: string; icon: string; goal: number; have: number; key: string; scrip: number; mats: Cost; xp: number; bp?: boolean }
export interface Save {
  v: number; slot: number; callsign: string; created: number; playtime: number;
  mats: Record<Mat, number>; scrip: number;
  level: number; xp: number; sp: number; skills: Record<string, number>;
  mechs: Mech[]; active: string; inv: PartInst[]; blueprints: string[];
  regions: Record<string, { open: boolean; threat: number; best: number; clears: number }>;
  doctrine: Record<Tag, number>;
  contracts: Contract[]; achievements: string[]; count: Record<string, number>; codex: Record<string, number>;
  shop: { stock: ShopItem[]; key: number }; comms: string[]; unread: string[];
  rigs: ({ region: string; mat: Mat } | null)[]; surge: { region: string; mat: Mat };
  op: Operation | null; daily: { day: string; done: boolean }; gauntlet: number; tutorial: number; seenBp: string[]; paints: string[];
}

export const QUALITY = ['Salvaged', 'Standard', 'Refined', 'Masterwork', 'Relic'];
export const Q_MULT = [0.9, 1, 1.1, 1.22, 1.4];
export const Q_AFFIX = [0, 0, 1, 2, 3];
