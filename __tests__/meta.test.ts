import { MISSIONS, activeMissions, chooseSkin, settleRun } from '../src/engine/meta';
import { DEFAULT_PROGRESS, load, sanitizeProgress, save, type KV } from '../src/storage/storage';

const none = { score: 0, coins: 0, closeCalls: 0, walls: 0, bestStreak: 0 };

it('banks a revived run without paying twice', () => {
  const first = { ...none, score: 100, coins: 6 };
  const a = settleRun(DEFAULT_PROGRESS, first);
  const b = settleRun(a.progress, { ...first, score: 140, coins: 7 }, first);
  expect(b.progress).toMatchObject({ coins: 7, runs: 1, best: 140 });
});
it('pays each mission once and brings in the next one', () => {
  const run = { ...none, walls: 12 };
  const a = settleRun(DEFAULT_PROGRESS, run);
  expect(a.completed.map((m) => m.id)).toEqual(['walls10']);
  expect(a.progress.coins).toBe(10);
  expect(activeMissions(a.progress).map((m) => m.id)).toEqual(['coins8', 'close2', 'score500']);
  expect(settleRun(a.progress, run).completed).toEqual([]);
  expect(new Set(MISSIONS.map((m) => m.id)).size).toBe(MISSIONS.length);
});
it('sells a skin only when it can be afforded, then keeps it', () => {
  expect(chooseSkin({ ...DEFAULT_PROGRESS, coins: 39 }, 1)).toBeNull();
  const p = chooseSkin({ ...DEFAULT_PROGRESS, coins: 40 }, 1)!;
  expect(p).toMatchObject({ coins: 0, skin: 1, unlocked: [0, 1] });
  expect(chooseSkin(p, 0)).toMatchObject({ coins: 0, skin: 0 });
});
it('round-trips and survives damaged saves', async () => {
  const m = new Map<string, string>();
  const kv: KV = { get: async (k) => m.get(k) ?? null, set: async (k, v) => void m.set(k, v) };
  await save(kv, 'p', { ...DEFAULT_PROGRESS, best: 9 });
  expect((await load(kv, 'p', DEFAULT_PROGRESS)).best).toBe(9);
  m.set('p', '{oops');
  expect(await load(kv, 'p', DEFAULT_PROGRESS)).toEqual(DEFAULT_PROGRESS);
  expect(sanitizeProgress({ ...DEFAULT_PROGRESS, coins: -5, skin: 4 })).toMatchObject({ coins: 0, skin: 0 });
});
