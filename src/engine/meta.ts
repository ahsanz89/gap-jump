import type { Progress } from '../storage/storage';

export const SKINS = [
  { name: 'Sprout', color: '#7CE38B', cost: 0 },
  { name: 'Ember', color: '#FF8A5B', cost: 40 },
  { name: 'Frost', color: '#7CC8FF', cost: 80 },
  { name: 'Royal', color: '#C792FF', cost: 150 },
];

export const MISSIONS = [
  { id: 'score100', label: 'Score 100 in one run', target: 100, key: 'score' },
  { id: 'coins10', label: 'Collect 10 coins in one run', target: 10, key: 'coins' },
  { id: 'near5', label: '5 near misses in one run', target: 5, key: 'near' },
];

export function applyRun(p: Progress, run: { score: number; coins: number; near: number }): Progress {
  const missions = { ...p.missions };
  for (const m of MISSIONS) {
    const v = run[m.key as 'score' | 'coins' | 'near'];
    missions[m.id] = Math.max(missions[m.id] ?? 0, Math.min(v, m.target));
  }
  return { ...p, best: Math.max(p.best, run.score), coins: p.coins + run.coins, runs: p.runs + 1, missions };
}

export function buySkin(p: Progress, i: number): Progress | null {
  if (p.unlocked.includes(i)) return { ...p, skin: i };
  if (p.coins < SKINS[i].cost) return null;
  return { ...p, coins: p.coins - SKINS[i].cost, unlocked: [...p.unlocked, i], skin: i };
}
