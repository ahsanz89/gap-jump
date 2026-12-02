import { createRng } from './rng';
import { WORLD, minSpacing, JUMP_PEAK } from './config';
import type { Barrier, GameEvents, GameState } from './types';

/**
 * Barrier model: a barrier is a wall with a hole. The player is safe only while
 * overlapping the barrier horizontally AND fully inside [gapY, gapY+gapHeight].
 * Ground-level gaps (gapY = 0) are walked through; raised gaps require a jump.
 */

export function createGame(seed: number): GameState {
  const s: GameState = {
    phase: 'ready',
    time: 0,
    speed: WORLD.startSpeed,
    playerX: WORLD.playerX,
    y: 0,
    vy: 0,
    onGround: true,
    barriers: [],
    coins: [],
    score: 0,
    coinCount: 0,
    combo: 0,
    nearMisses: 0,
    barriersPassed: 0,
    revivesUsed: 0,
    nextId: 1,
    spawnCursor: WORLD.width + 220,
    seed,
    rngCalls: 0,
  };
  fillBarriers(s);
  return s;
}

/** Rng is re-derived from seed + call count so state stays a plain serialisable object. */
function nextRandom(s: GameState): number {
  const rng = createRng(s.seed + s.rngCalls * 7919);
  s.rngCalls += 1;
  return rng();
}

export function makeBarrier(s: GameState, x: number): Barrier {
  const difficulty = Math.min(1, (s.speed - WORLD.startSpeed) / (WORLD.maxSpeed - WORLD.startSpeed));
  const gapHeight = Math.max(
    WORLD.minGapHeight,
    WORLD.baseGapHeight - difficulty * (WORLD.baseGapHeight - WORLD.minGapHeight),
  );
  // Raised gaps force a jump. Keep gap fully reachable: bottom <= peak - player size margin.
  const maxBottom = Math.min(JUMP_PEAK - WORLD.playerSize - 10, WORLD.maxBarrierTop - gapHeight);
  const r = nextRandom(s);
  const raised = r > 0.15; // mostly jump-barriers; a few walk-through
  const gapY = raised ? 30 + nextRandom(s) * Math.max(0, maxBottom - 30) : 0;
  return {
    id: s.nextId++,
    x,
    width: WORLD.barrierWidth,
    gapY: Math.max(0, Math.min(gapY, maxBottom)),
    gapHeight,
    passed: false,
    nearMissed: false,
  };
}

function fillBarriers(s: GameState): void {
  while (s.spawnCursor < s.playerX + WORLD.width * 2) {
    const b = makeBarrier(s, s.spawnCursor);
    s.barriers.push(b);
    if (b.gapY > 20 && nextRandom(s) > 0.3) {
      s.coins.push({
        id: s.nextId++,
        x: b.x + b.width / 2 - WORLD.coinSize / 2,
        y: b.gapY + b.gapHeight / 2,
        taken: false,
      });
    }
    s.spawnCursor += minSpacing(s.speed) + nextRandom(s) * 120;
  }
}

export function start(s: GameState): void {
  if (s.phase === 'ready') s.phase = 'playing';
}
export function pause(s: GameState): void {
  if (s.phase === 'playing') s.phase = 'paused';
}
export function resume(s: GameState): void {
  if (s.phase === 'paused') s.phase = 'playing';
}

export function jump(s: GameState): boolean {
  if (s.phase === 'ready') start(s);
  if (s.phase !== 'playing' || !s.onGround) return false;
  s.vy = WORLD.jumpVelocity;
  s.onGround = false;
  return true;
}

/** Overlap test with a small forgiveness inset on the player's hitbox. */
export function collides(s: GameState, b: Barrier): boolean {
  const f = WORLD.hitboxForgiveness;
  const px1 = s.playerX + f;
  const px2 = s.playerX + WORLD.playerSize - f;
  if (px2 <= b.x || px1 >= b.x + b.width) return false;
  const py1 = s.y + f;
  const py2 = s.y + WORLD.playerSize - f;
  return py1 < b.gapY || py2 > b.gapY + b.gapHeight;
}

export function step(s: GameState, dt: number): GameEvents {
  const ev: GameEvents = {};
  if (s.phase !== 'playing') return ev;
  dt = Math.min(dt, 1 / 30); // clamp to avoid tunnelling after a hitch
  s.time += dt;
  s.speed = Math.min(WORLD.maxSpeed, s.speed + WORLD.speedPerSecond * dt);

  // vertical physics
  if (!s.onGround) {
    s.vy += WORLD.gravity * dt;
    s.y += s.vy * dt;
    if (s.y <= 0) {
      s.y = 0;
      s.vy = 0;
      s.onGround = true;
    }
  }

  const dx = s.speed * dt;
  for (const b of s.barriers) b.x -= dx;
  for (const c of s.coins) c.x -= dx;
  s.spawnCursor -= dx;
  s.barriers = s.barriers.filter((b) => b.x + b.width > -40);
  s.coins = s.coins.filter((c) => c.x > -40 && !c.taken);
  fillBarriers(s);

  for (const b of s.barriers) {
    if (collides(s, b)) {
      s.phase = 'over';
      s.combo = 0;
      ev.died = true;
      return ev;
    }
    if (!b.passed && b.x + b.width < s.playerX) {
      b.passed = true;
      s.barriersPassed += 1;
      s.combo += 1;
      s.score += 10 * Math.min(s.combo, 10);
      ev.passed = true;
    }
    // near miss: player is overlapping the barrier but within margin of an edge
    if (!b.nearMissed && s.playerX + WORLD.playerSize > b.x && s.playerX < b.x + b.width) {
      const margin = Math.min(s.y - b.gapY, b.gapY + b.gapHeight - (s.y + WORLD.playerSize));
      if (margin >= 0 && margin <= WORLD.nearMissMargin) {
        b.nearMissed = true;
        s.nearMisses += 1;
        s.score += 5;
        ev.nearMiss = true;
      }
    }
  }

  for (const c of s.coins) {
    if (
      !c.taken &&
      s.playerX < c.x + WORLD.coinSize &&
      s.playerX + WORLD.playerSize > c.x &&
      s.y < c.y + WORLD.coinSize &&
      s.y + WORLD.playerSize > c.y
    ) {
      c.taken = true;
      s.coinCount += 1;
      s.score += 5;
      ev.coin = true;
    }
  }
  return ev;
}

/** Revive: clear the nearest barrier(s) and give brief safe state. Max one per run. */
export function revive(s: GameState): boolean {
  if (s.phase !== 'over' || s.revivesUsed >= 1) return false;
  s.revivesUsed += 1;
  s.barriers = s.barriers.filter((b) => b.x > s.playerX + WORLD.playerSize + 120);
  s.y = 0;
  s.vy = 0;
  s.onGround = true;
  s.phase = 'paused'; // player taps resume; no instant death on return
  return true;
}
