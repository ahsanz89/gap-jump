import { HOLDS, JUMP_AIRTIME, JUMP_PEAK, STEP, WORLD, requiredWindow, wallInterval } from '../src/engine/config';
import { fall, solveWall } from '../src/engine/fairness';
import { advance, collides, createGame, makeWall, multiplier, pause, press, release, resume, revive } from '../src/engine/game';
import type { GameEvent, GameState } from '../src/engine/types';

const empty = (over: Partial<GameState> = {}) => {
  const s = createGame(1);
  Object.assign(s, { walls: [], coins: [], spawnX: 1e9, phase: 'playing' }, over);
  return s;
};
const run = (s: GameState, secs: number) => {
  const out: GameEvent[] = [];
  for (let i = 0; i < Math.round(secs * 60); i++) out.push(...advance(s, 1 / 60));
  return out;
};

/** Plays by reading only the next wall on screen. `slop` is random timing error in seconds, each way. */
function playBot(seed: number, secs: number, slop: number, view = 360) {
  const s = createGame(seed, view);
  let r = seed * 7 + 1;
  const err = () => ((r = (r * 1103515245 + 12345) % 2147483648) / 2147483648) * 2 * slop - slop;
  let planned = -1, at = 0, until = -1;
  press(s); release(s); s.sincePress = 9;
  while (s.time < secs && s.phase === 'playing') {
    const w = s.walls.find((q) => q.x + WORLD.wallWidth > WORLD.playerX && !q.passed);
    if (w && w.gapY > 0 && w.id !== planned && w.x < view) {
      const sol = solveWall(w.gapY, w.gapHeight, w.drift, s.speed);
      planned = w.id;
      at = s.time + (w.x - WORLD.playerX - WORLD.playerSize) / s.speed - sol.lead + err();
      until = at + sol.hold;
    }
    if (planned > 0 && at > 0 && s.time >= at) { press(s); at = 0; }
    if (s.holding && s.time >= until) release(s);
    advance(s, STEP * 1.0001);
  }
  return s;
}

describe('fairness', () => {
  it('every wall at every speed leaves the promised press window', () => {
    for (let speed = WORLD.startSpeed; speed <= WORLD.maxSpeed; speed += 15) {
      const s = createGame(speed);
      for (let i = 0; i < 400; i++) {
        s.speed = speed;
        const w = makeWall(s, 0);
        expect(solveWall(w.gapY, w.gapHeight, w.drift, speed).window).toBeGreaterThanOrEqual(requiredWindow(speed));
        expect(w.gapY + w.drift).toBeLessThan(JUMP_PEAK);
      }
    }
  });
  it('walls leave time to land a full jump and react', () => {
    for (let v = WORLD.startSpeed; v <= WORLD.maxSpeed; v += 10) {
      expect(wallInterval(v) - WORLD.wallWidth / v - JUMP_AIRTIME).toBeGreaterThan(0.3);
    }
  });
  it('200 seeds can each be played for two minutes, across phone and tablet widths', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const s = playBot(seed, 120, 0, seed % 3 ? 360 : 620);
      if (s.phase !== 'playing') throw new Error(`seed ${seed} died at ${s.time.toFixed(1)}s`);
    }
  });
  it('still survivable with 60 ms of timing error either way', () => {
    let alive = 0;
    for (let seed = 1; seed <= 100; seed++) if (playBot(seed, 60, 0.06).phase === 'playing') alive++;
    expect(alive).toBeGreaterThanOrEqual(95);
  });
});

describe('determinism', () => {
  it('replays the same seed identically whatever the frame rate', () => {
    const at = (fps: number) => { const s = createGame(42); press(s); for (let i = 0; i < fps; i++) advance(s, 1 / fps); return s; };
    expect(createGame(42)).toEqual(createGame(42));
    const heights = (seed: number) => { const s = createGame(seed); return Array.from({ length: 12 }, () => { s.speed = 320; return makeWall(s, 0).gapY; }); };
    expect(heights(43)).not.toEqual(heights(42));
    expect(Math.abs(at(30).distance - at(120).distance)).toBeLessThan(5);
  });
});

describe('jumping', () => {
  const peak = (hold: number) => {
    const s = empty(); press(s); let top = 0;
    for (let t = 0; t < 0.7; t += STEP) { if (t >= hold) release(s); advance(s, STEP * 1.0001); top = Math.max(top, s.y); }
    return top;
  };
  it('holding longer jumps higher', () => {
    const p = HOLDS.map(peak);
    for (let i = 1; i < p.length; i++) expect(p[i]).toBeGreaterThan(p[i - 1]);
  });
  it('cannot jump again in mid-air', () => {
    const s = empty(); press(s); run(s, 0.2); const vy = s.vy;
    press(s); advance(s, STEP * 1.0001);
    expect(s.vy).toBeLessThan(vy);
  });
  it('remembers a press made just before landing', () => {
    const s = empty({ y: 12, vy: -300, onGround: false }); press(s);
    expect(run(s, 0.15).filter((e) => e === 'jump')).toHaveLength(1);
  });
  it('uses the same arc as the fairness check', () => {
    const s = empty(); press(s); advance(s, STEP * 1.0001);
    expect(s.y).toBeCloseTo(fall(0, WORLD.jumpVelocity, true).y);
  });
});

describe('walls, scoring and shield', () => {
  const wall = (s: GameState, x: number, gapY: number, gapHeight: number) => {
    const w = { id: s.nextId++, slot: 0, x, gapY, gapHeight, drift: 0, driftPhase: 0, closest: 999, passed: false, broken: false };
    s.walls.push(w); return w;
  };
  it('only the opening is safe', () => {
    const s = empty(); const w = wall(s, WORLD.playerX, 100, 100);
    expect(collides(s, w)).toBe(true);
    s.y = 110; expect(collides(s, w)).toBe(false);
    s.y = 190; expect(collides(s, w)).toBe(true);
  });
  it('hitting a wall ends the run once', () => {
    const s = empty(); wall(s, WORLD.playerX + 40, 100, 100);
    expect(run(s, 1).filter((e) => e === 'died')).toHaveLength(1);
    expect(s.phase).toBe('over');
    expect(run(s, 1)).toEqual([]);
  });
  it('scores a cleared wall once, with the streak multiplier', () => {
    const s = empty({ streak: 3 }); wall(s, WORLD.playerX, 0, 200);
    run(s, 0.6);
    expect(multiplier(s)).toBe(2);
    expect(s.score).toBe(20);
    expect(s.wallsPassed).toBe(1);
  });
  it('missing a coin resets the streak', () => {
    const s = empty({ streak: 5 }); const w = wall(s, WORLD.playerX + 40, 0, 300);
    s.coins.push({ id: 99, slot: 0, x: w.x + 9, y: 200, taken: false });
    expect(run(s, 1)).toContain('streakLost');
    expect(s.streak).toBe(0);
  });
  it('close calls charge a shield, which absorbs exactly one hit', () => {
    const s = empty({ charge: WORLD.closeCallsForShield - 1, y: 104, vy: 0 });
    const w = wall(s, WORLD.playerX - WORLD.wallWidth + 0.5, 100, 100); w.closest = 4;
    expect(advance(s, STEP * 1.0001)).toEqual(expect.arrayContaining(['closeCall', 'shieldUp']));
    s.walls = []; s.y = 0; s.onGround = true;
    wall(s, WORLD.playerX + 40, 100, 100);
    expect(run(s, 0.5)).toContain('shieldBreak');
    expect(s.phase).toBe('playing');
    s.invulnerable = 0; wall(s, WORLD.playerX + 40, 100, 100);
    expect(run(s, 0.5)).toContain('died');
  });
});

describe('session lifecycle', () => {
  it('pausing freezes everything', () => {
    const s = createGame(2); press(s); run(s, 0.3); pause(s);
    const frozen = JSON.stringify(s); run(s, 5);
    expect(JSON.stringify(s)).toBe(frozen);
    resume(s); run(s, 0.1); expect(JSON.stringify(s)).not.toBe(frozen);
  });
  it('a long stall does not skip the player into a wall', () => {
    const s = createGame(2); press(s); const d = s.distance; advance(s, 30);
    expect(s.distance - d).toBeLessThan(30);
  });
  it('revives once, paused, with a clear path', () => {
    const s = empty(); s.walls = [makeWall(s, WORLD.playerX)]; s.phase = 'over';
    expect(revive(s)).toBe(true); expect(s.phase).toBe('paused');
    resume(s); run(s, 0.4); expect(s.phase).toBe('playing');
    s.phase = 'over'; expect(revive(s)).toBe(false);
  });
  it('the tutorial cannot be failed, and finishes', () => {
    const s = createGame(1, 360, 'tutorial'); press(s); release(s); s.sincePress = 9;
    expect(run(s, 8)).toContain('bump'); expect(s.phase).toBe('playing');
    let bumped = 0;
    for (let i = 0; i < 120 * 60 && s.phase === 'playing'; i++) {
      const w = s.walls.find((q) => !q.passed);
      if (w && w.gapY > 0 && s.onGround) {
        const sol = solveWall(w.gapY, w.gapHeight, 0, s.speed);
        if ((w.x - WORLD.playerX - WORLD.playerSize) / s.speed <= sol.lead) { press(s); (s as GameState & { t?: number }).t = s.time + sol.hold; }
      }
      if (s.holding && s.time >= ((s as GameState & { t?: number }).t ?? 0)) release(s);
      if (advance(s, STEP * 1.0001).includes('bump')) bumped++;
    }
    expect(s.phase).toBe('done'); expect(bumped).toBe(0);
  });
});
