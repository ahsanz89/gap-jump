import { createGame, step, jump, collides, makeBarrier, revive, pause, resume } from '../src/engine/game';
import { WORLD, JUMP_PEAK, minSpacing, JUMP_AIRTIME } from '../src/engine/config';

const run = (s: ReturnType<typeof createGame>, secs: number) => {
  for (let t = 0; t < secs; t += 1 / 60) step(s, 1 / 60);
};

describe('determinism', () => {
  it('same seed gives identical barriers', () => {
    const a = createGame(42);
    const b = createGame(42);
    expect(a.barriers).toEqual(b.barriers);
    const c = createGame(43);
    expect(c.barriers).not.toEqual(a.barriers);
  });
});

describe('fairness', () => {
  it('every barrier gap is reachable by a full jump', () => {
    const s = createGame(7);
    for (let i = 0; i < 500; i++) {
      s.speed = WORLD.startSpeed + (i % 220);
      const b = makeBarrier(s, 0);
      expect(b.gapHeight).toBeGreaterThanOrEqual(WORLD.minGapHeight);
      expect(b.gapY + WORLD.playerSize).toBeLessThan(JUMP_PEAK);
    }
  });
  it('spacing leaves a full reaction window at all speeds', () => {
    for (let v = WORLD.startSpeed; v <= WORLD.maxSpeed; v += 20) {
      const gapTime = (minSpacing(v) - WORLD.barrierWidth) / v;
      expect(gapTime).toBeGreaterThan(JUMP_AIRTIME * 0.75);
    }
  });
  it('generated barriers never overlap each other', () => {
    const s = createGame(99);
    for (let i = 1; i < s.barriers.length; i++) {
      expect(s.barriers[i].x).toBeGreaterThan(s.barriers[i - 1].x + s.barriers[i - 1].width);
    }
  });
});

describe('physics and collision', () => {
  it('jump rises then lands', () => {
    const s = createGame(1);
    s.barriers = [];
    s.spawnCursor = 1e9;
    expect(jump(s)).toBe(true);
    expect(s.phase).toBe('playing');
    run(s, 0.2);
    expect(s.y).toBeGreaterThan(50);
    run(s, JUMP_AIRTIME);
    expect(s.onGround).toBe(true);
    expect(s.y).toBe(0);
  });
  it('cannot double jump', () => {
    const s = createGame(1);
    jump(s);
    step(s, 1 / 60);
    expect(jump(s)).toBe(false);
  });
  it('hits a wall when not inside the gap', () => {
    const s = createGame(1);
    s.phase = 'playing';
    const b = makeBarrier(s, s.playerX);
    b.gapY = 100;
    b.gapHeight = 100;
    expect(collides(s, b)).toBe(true); // on the ground, gap is above
    s.y = 105;
    expect(collides(s, b)).toBe(false);
  });
  it('game over ends the run', () => {
    const s = createGame(5);
    s.barriers = [];
    s.spawnCursor = 1e9;
    s.phase = 'playing';
    const b = makeBarrier(s, s.playerX + 5);
    b.gapY = 150;
    s.barriers.push(b);
    const ev = step(s, 1 / 60);
    expect(ev.died).toBe(true);
    expect(s.phase).toBe('over');
  });
});

describe('scoring', () => {
  it('passing barrier increases combo and score', () => {
    const s = createGame(3);
    s.phase = 'playing';
    s.barriers = [];
    s.spawnCursor = 1e9;
    const b = makeBarrier(s, s.playerX - WORLD.barrierWidth - 1);
    b.gapY = 0;
    b.gapHeight = 300;
    s.barriers.push(b);
    const ev = step(s, 1 / 60);
    expect(ev.passed).toBe(true);
    expect(s.combo).toBe(1);
    expect(s.score).toBe(10);
  });
  it('speed ramps and caps', () => {
    const s = createGame(8);
    s.phase = 'playing';
    s.barriers = [];
    s.spawnCursor = 1e9;
    for (let i = 0; i < 60 * 120; i++) step(s, 1 / 60);
    expect(s.speed).toBe(WORLD.maxSpeed);
  });
});

describe('lifecycle', () => {
  it('pause freezes simulation, resume continues', () => {
    const s = createGame(2);
    jump(s);
    step(s, 1 / 60);
    pause(s);
    const snap = JSON.stringify(s);
    step(s, 1);
    expect(JSON.stringify(s)).toBe(snap);
    resume(s);
    expect(s.phase).toBe('playing');
  });
  it('revive works once only', () => {
    const s = createGame(2);
    s.phase = 'over';
    expect(revive(s)).toBe(true);
    s.phase = 'over';
    expect(revive(s)).toBe(false);
  });
  it('large dt is clamped (no tunnelling)', () => {
    const s = createGame(2);
    s.phase = 'playing';
    const x0 = s.barriers[0].x;
    step(s, 5);
    expect(x0 - s.barriers[0].x).toBeLessThan(WORLD.startSpeed);
  });
});

import { applyRun, buySkin } from '../src/engine/meta';
import { DEFAULT_PROGRESS, load, KV } from '../src/storage/storage';
describe('meta + storage', () => {
  it('tracks best, coins, missions', () => {
    const p = applyRun(DEFAULT_PROGRESS, { score: 120, coins: 12, near: 2 });
    expect(p.best).toBe(120);
    expect(p.coins).toBe(12);
    expect(p.missions.score100).toBe(100);
  });
  it('skin purchase requires coins', () => {
    expect(buySkin(DEFAULT_PROGRESS, 1)).toBeNull();
    const p = buySkin({ ...DEFAULT_PROGRESS, coins: 50 }, 1)!;
    expect(p.coins).toBe(10);
    expect(p.skin).toBe(1);
  });
  it('load falls back on corrupt data', async () => {
    const kv: KV = { get: async () => '{bad', set: async () => {} };
    expect(await load(kv, 'x', DEFAULT_PROGRESS)).toEqual(DEFAULT_PROGRESS);
  });
});
