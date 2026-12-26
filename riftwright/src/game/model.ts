import type { Cost, Mat, Tag } from '../data/types';

/** One physical part. dura runs from 1 (sound) to 0 (broken: repair it before it works again). */
export interface PartInst { uid: string; def: string; dura: number }
export interface Paint { a: string; b: string; c: string }
export interface Mech { uid: string; name: string; chassis: string; hull: number; parts: Record<string, PartInst | null>; paint: Paint; runs: number; kills: number }
export interface MapRecord { wins: number; runs: number; /** Highest threat beaten. */ threat: number; /** Longest run in seconds. */ best: number }
export interface Save {
  v: number; slot: number; callsign: string; created: number; playtime: number;
  mats: Record<Mat, number>; valor: number; insight: number; skills: Record<string, number>;
  mechs: Mech[]; active: string; inv: PartInst[];
  /** Part ids and 'c:' + chassis ids the builder can make, and how far each design has been improved. */
  blueprints: string[]; marks: Record<string, number>;
  synergies: string[]; paints: string[]; mastery: Record<Tag, number>; count: Record<string, number>; projects: string[];
  maps: Record<string, MapRecord>; comms: string[]; unread: string[]; fresh: string[];
  /** A run that was never finished: how it stood when last seen. */
  run?: RunResult;
}
export interface RunResult {
  map: string; threat: number; won: boolean; time: number; kills: number; quests: { type: string; won: boolean }[]; bossDown: boolean; hurt: number; level: number;
  mats: Cost; counts: Record<string, number>; best: { name: string; icon: string; damage: number }[]; picks: { name: string; icon: string; color: string; n: number }[];
}
/** What the result screen shows, once the save has been updated. */
export interface Settlement {
  run: RunResult; valor: number; insight: number; mats: Cost; lost: string[]; broken: string[]; worn: number;
  mastery: { tag: Tag; from: number; to: number }[]; learned: string[]; projects: string[]; opened: string | null;
}
export const MAX_MARK = 5;
export const SAVE_VERSION = 2;
