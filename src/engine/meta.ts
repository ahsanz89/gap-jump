import type { Progress } from '../storage/storage';

export interface RunResult { score: number; coins: number; closeCalls: number; walls: number; bestStreak: number }

export const SKINS = [
  { name: 'Pip', body: '#FFD23F', shade: '#E59A1C', cost: 0 },
  { name: 'Minty', body: '#7BE0AD', shade: '#3BA374', cost: 40 },
  { name: 'Brick', body: '#FF6B4A', shade: '#C23C22', cost: 80 },
  { name: 'Lagoon', body: '#55C7F0', shade: '#2489B5', cost: 140 },
  { name: 'Plum', body: '#C58CFF', shade: '#8449C9', cost: 220 },
  { name: 'Ghost', body: '#F6F4EE', shade: '#B9B5C9', cost: 350 },
];

type Measure = keyof RunResult;
export interface Mission { id: string; label: string; measure: Measure; target: number; reward: number }

/** Three are active at a time, in this order. All are "in one run". */
export const MISSIONS: Mission[] = [
  { id: 'walls10', label: 'Clear 10 walls', measure: 'walls', target: 10, reward: 10 },
  { id: 'coins8', label: 'Grab 8 coins', measure: 'coins', target: 8, reward: 10 },
  { id: 'close2', label: 'Make 2 close calls', measure: 'closeCalls', target: 2, reward: 15 },
  { id: 'score500', label: 'Score 500', measure: 'score', target: 500, reward: 15 },
  { id: 'streak8', label: 'Grab 8 coins without missing one', measure: 'bestStreak', target: 8, reward: 20 },
  { id: 'walls30', label: 'Clear 30 walls', measure: 'walls', target: 30, reward: 25 },
  { id: 'close6', label: 'Make 6 close calls', measure: 'closeCalls', target: 6, reward: 30 },
  { id: 'score2000', label: 'Score 2,000', measure: 'score', target: 2000, reward: 40 },
  { id: 'streak20', label: 'Grab 20 coins without missing one', measure: 'bestStreak', target: 20, reward: 50 },
  { id: 'walls75', label: 'Clear 75 walls', measure: 'walls', target: 75, reward: 60 },
];

export const activeMissions = (p: Progress): Mission[] =>
  MISSIONS.filter((m) => (p.missions[m.id] ?? 0) < m.target).slice(0, 3);

export interface Settled { progress: Progress; completed: Mission[]; newBest: boolean }

/**
 * Banks a run. A revived run is settled twice, so pass what was already banked: only the difference
 * is paid, and it still counts as one run.
 */
export function settleRun(p: Progress, run: RunResult, banked: RunResult | null = null): Settled {
  const missions = { ...p.missions };
  const completed: Mission[] = [];
  for (const m of activeMissions(p)) {
    missions[m.id] = Math.max(missions[m.id] ?? 0, Math.min(run[m.measure], m.target));
    if (missions[m.id] >= m.target) completed.push(m);
  }
  const reward = completed.reduce((sum, m) => sum + m.reward, 0);
  return {
    completed,
    newBest: run.score > p.best,
    progress: {
      ...p,
      missions,
      best: Math.max(p.best, run.score),
      coins: p.coins + run.coins - (banked?.coins ?? 0) + reward,
      runs: p.runs + (banked ? 0 : 1),
    },
  };
}

/** Equips an owned skin or buys it. Returns null when there are not enough coins. */
export function chooseSkin(p: Progress, i: number): Progress | null {
  if (!SKINS[i]) return null;
  if (p.unlocked.includes(i)) return { ...p, skin: i };
  if (p.coins < SKINS[i].cost) return null;
  return { ...p, coins: p.coins - SKINS[i].cost, unlocked: [...p.unlocked, i], skin: i };
}
