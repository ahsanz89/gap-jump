import type { Progress } from '../storage/storage';
import { SONGS } from './songs';

export interface RunResult { score: number; pickups: number; closeCalls: number; notes: number; bestClean: number; stars: number }

export const SKINS = [
  { name: 'Bop', body: '#FFD23F', shade: '#E59A1C', cost: 0 },
  { name: 'Minty', body: '#7BE0AD', shade: '#3BA374', cost: 60 },
  { name: 'Brick', body: '#FF6B4A', shade: '#C23C22', cost: 120 },
  { name: 'Lagoon', body: '#55C7F0', shade: '#2489B5', cost: 200 },
  { name: 'Plum', body: '#C58CFF', shade: '#8449C9', cost: 320 },
  { name: 'Halo', body: '#F6F4EE', shade: '#B9B5C9', cost: 500 },
];

type Measure = keyof RunResult;
export interface Mission { id: string; label: string; measure: Measure; target: number; reward: number }

/** Three are active at a time, in this order. All are "in one run". */
export const MISSIONS: Mission[] = [
  { id: 'notes10', label: 'Play 10 notes', measure: 'notes', target: 10, reward: 10 },
  { id: 'star1', label: 'Earn a star', measure: 'stars', target: 1, reward: 15 },
  { id: 'clean12', label: 'Play 12 notes without a bump', measure: 'bestClean', target: 12, reward: 15 },
  { id: 'close3', label: 'Make 3 close calls', measure: 'closeCalls', target: 3, reward: 20 },
  { id: 'score1000', label: 'Score 1,000', measure: 'score', target: 1000, reward: 20 },
  { id: 'star3', label: 'Earn 3 stars in one song', measure: 'stars', target: 3, reward: 40 },
  { id: 'clean40', label: 'Play 40 notes without a bump', measure: 'bestClean', target: 40, reward: 40 },
  { id: 'score4000', label: 'Score 4,000', measure: 'score', target: 4000, reward: 50 },
  { id: 'close12', label: 'Make 12 close calls', measure: 'closeCalls', target: 12, reward: 60 },
  { id: 'notes120', label: 'Play 120 notes', measure: 'notes', target: 120, reward: 80 },
];

export const activeMissions = (p: Progress): Mission[] =>
  MISSIONS.filter((m) => (p.missions[m.id] ?? 0) < m.target).slice(0, 3);

export const totalStars = (p: Progress): number => SONGS.reduce((n, s) => n + (p.stars[s.id] ?? 0), 0);
export const songUnlocked = (p: Progress, i: number): boolean => !!SONGS[i] && totalStars(p) >= SONGS[i].stars;

export interface Settled { progress: Progress; completed: Mission[]; newBest: boolean; unlocked: string[] }

/**
 * Banks a run. A revived run is settled twice, so pass what was already banked: only the difference
 * is paid, and it still counts as one run.
 */
export function settleRun(p: Progress, songId: string, run: RunResult, banked: RunResult | null = null): Settled {
  const missions = { ...p.missions };
  const completed: Mission[] = [];
  for (const m of activeMissions(p)) {
    missions[m.id] = Math.max(missions[m.id] ?? 0, Math.min(run[m.measure], m.target));
    if (missions[m.id] >= m.target) completed.push(m);
  }
  const reward = completed.reduce((sum, m) => sum + m.reward, 0);
  const progress: Progress = {
    ...p,
    missions,
    stars: { ...p.stars, [songId]: Math.max(p.stars[songId] ?? 0, run.stars) },
    best: { ...p.best, [songId]: Math.max(p.best[songId] ?? 0, run.score) },
    coins: p.coins + run.pickups - (banked?.pickups ?? 0) + reward,
    runs: p.runs + (banked ? 0 : 1),
  };
  return {
    completed,
    progress,
    newBest: run.score > (p.best[songId] ?? 0),
    unlocked: SONGS.filter((_, i) => songUnlocked(progress, i) && !songUnlocked(p, i)).map((s) => s.name),
  };
}

/** Equips an owned skin or buys it. Returns null when there are not enough notes. */
export function chooseSkin(p: Progress, i: number): Progress | null {
  if (!SKINS[i]) return null;
  if (p.unlocked.includes(i)) return { ...p, skin: i };
  if (p.coins < SKINS[i].cost) return null;
  return { ...p, coins: p.coins - SKINS[i].cost, unlocked: [...p.unlocked, i], skin: i };
}
