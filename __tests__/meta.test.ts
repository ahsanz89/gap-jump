import { MISSIONS, activeMissions, chooseSkin, settleRun, songUnlocked } from '../src/engine/meta';
import { DEFAULT_PROGRESS, load, sanitizeProgress, save, type KV } from '../src/storage/storage';

const none = { score: 0, pickups: 0, closeCalls: 0, notes: 0, bestClean: 0, stars: 0 };

it('banks a revived run without paying twice', () => {
  const first = { ...none, score: 100, pickups: 6 };
  const a = settleRun(DEFAULT_PROGRESS, 'twinkle', first);
  const b = settleRun(a.progress, 'twinkle', { ...first, score: 140, pickups: 7 }, first);
  expect(b.progress).toMatchObject({ coins: 7, runs: 1, best: { twinkle: 140 } });
});
it('pays each mission once and brings in the next one', () => {
  const run = { ...none, notes: 12 };
  const a = settleRun(DEFAULT_PROGRESS, 'twinkle', run);
  expect(a.completed.map((m) => m.id)).toEqual(['notes10']);
  expect(a.progress.coins).toBe(10);
  expect(activeMissions(a.progress).map((m) => m.id)).toEqual(['star1', 'clean12', 'close3']);
  expect(settleRun(a.progress, 'twinkle', run).completed).toEqual([]);
  expect(new Set(MISSIONS.map((m) => m.id)).size).toBe(MISSIONS.length);
});
it('stars unlock songs, and a worse run never removes them', () => {
  expect(songUnlocked(DEFAULT_PROGRESS, 1)).toBe(false);
  const a = settleRun(DEFAULT_PROGRESS, 'twinkle', { ...none, stars: 3 });
  expect(a.unlocked).toEqual(['Frère Jacques', 'Row, Row, Row Your Boat']);
  expect(settleRun(a.progress, 'twinkle', none).progress.stars.twinkle).toBe(3);
});
it('sells a skin only when it can be afforded, then keeps it', () => {
  expect(chooseSkin({ ...DEFAULT_PROGRESS, coins: 59 }, 1)).toBeNull();
  const p = chooseSkin({ ...DEFAULT_PROGRESS, coins: 60 }, 1)!;
  expect(p).toMatchObject({ coins: 0, skin: 1, unlocked: [0, 1] });
  expect(chooseSkin(p, 0)).toMatchObject({ coins: 0, skin: 0 });
});
it('round-trips and survives damaged or older saves', async () => {
  const m = new Map<string, string>();
  const kv: KV = { get: async (k) => m.get(k) ?? null, set: async (k, v) => void m.set(k, v) };
  await save(kv, 'p', { ...DEFAULT_PROGRESS, coins: 9 });
  expect((await load(kv, 'p', DEFAULT_PROGRESS)).coins).toBe(9);
  m.set('p', '{oops');
  expect(await load(kv, 'p', DEFAULT_PROGRESS)).toEqual(DEFAULT_PROGRESS);
  expect(sanitizeProgress({ ...DEFAULT_PROGRESS, coins: -5, skin: 4, best: 120 as never })).toMatchObject({ coins: 0, skin: 0, best: {} });
});
