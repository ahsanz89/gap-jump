import AsyncStorage from '@react-native-async-storage/async-storage';

export interface Settings { sound: boolean; music: boolean; haptics: boolean; reduceEffects: boolean }
export interface Progress {
  best: number; coins: number; runs: number; tutorialDone: boolean;
  skin: number; unlocked: number[]; missions: Record<string, number>;
}

export const DEFAULT_SETTINGS: Settings = { sound: true, music: true, haptics: true, reduceEffects: false };
export const DEFAULT_PROGRESS: Progress = {
  best: 0, coins: 0, runs: 0, tutorialDone: false, skin: 0, unlocked: [0], missions: {},
};

/** Storage abstraction so the backend can be swapped, and faked in tests. */
export interface KV { get(k: string): Promise<string | null>; set(k: string, v: string): Promise<void> }
export const deviceKV: KV = {
  get: (k) => AsyncStorage.getItem(k),
  set: (k, v) => AsyncStorage.setItem(k, v),
};

export async function load<T>(kv: KV, key: string, fallback: T): Promise<T> {
  try {
    const raw = await kv.get(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}
export const save = <T,>(kv: KV, key: string, v: T) => kv.set(key, JSON.stringify(v)).catch(() => {});

/** Guards against a save that no longer makes sense, such as an equipped skin that is not owned. */
export function sanitizeProgress(p: Progress): Progress {
  const unlocked = Array.isArray(p.unlocked) && p.unlocked.includes(0) ? p.unlocked : [0];
  return {
    ...p,
    unlocked,
    skin: unlocked.includes(p.skin) ? p.skin : 0,
    coins: Math.max(0, Math.floor(p.coins) || 0),
    best: Math.max(0, Math.floor(p.best) || 0),
    missions: p.missions ?? {},
  };
}
