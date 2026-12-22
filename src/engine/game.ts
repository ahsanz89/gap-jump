import { COIN_SLOTS, STEP, WALL_SLOTS, WORLD, difficulty, requiredWindow, wallInterval } from './config';
import { fall, solveWall } from './fairness';
import { nextSeed, seedToFloat } from './rng';
import type { GameEvent, GameState, Wall } from './types';

/*
 * Pure game rules: no React, no timers, no randomness outside the seed. Functions change the state
 * object in place and are worklets, so they run on the UI thread in the app and as plain functions
 * in tests. The worklet compiler captures helpers when a function is defined, so every helper must
 * appear above the functions that call it.
 */

/** Heights of consecutive openings (0 low, 1 high); -1 is a run-through wall with a low ceiling. */
const PATTERNS: number[][] = [
  [0.1, 0.1, 0.4],
  [0, 0.4, 0.8],
  [0.8, 0.4, 0],
  [0.2, 0.9, 0.2],
  [0.5, 0.5, 0.5, 0.5],
  [0.7, -1, 0.7],
  [0, 1, 0, 1],
  [-1, 0.3, -1, 0.9],
];

const TUTORIAL: { gapY: number; gapHeight: number }[] = [
  { gapY: 18, gapHeight: 190 },
  { gapY: 22, gapHeight: 170 },
  { gapY: 62, gapHeight: 160 },
  { gapY: 66, gapHeight: 140 },
  { gapY: 0, gapHeight: 62 },
];
export const TUTORIAL_WALLS = TUTORIAL.length;

function random(s: GameState): number {
  'worklet';
  s.rng = nextSeed(s.rng);
  return seedToFloat(s.rng);
}

/** Where the opening is right now, including drift. */
export function openingY(s: GameState, w: Wall): number {
  'worklet';
  return w.drift === 0 ? w.gapY : w.gapY + Math.sin(s.time * 2.2 + w.driftPhase) * w.drift;
}

export function multiplier(s: GameState): number {
  'worklet';
  return Math.min(WORLD.maxMultiplier, 1 + Math.floor(s.streak / WORLD.streakPerMultiplier));
}

export function collides(s: GameState, w: Wall): boolean {
  'worklet';
  if (w.broken) return false;
  const f = WORLD.hitboxForgiveness;
  if (WORLD.playerX + WORLD.playerSize - f <= w.x || WORLD.playerX + f >= w.x + WORLD.wallWidth) return false;
  const bottom = openingY(s, w);
  return s.y + f < bottom || s.y + WORLD.playerSize - f > bottom + w.gapHeight;
}

/** Builds the next wall, easing it until the fairness check passes. */
export function makeWall(s: GameState, x: number): Wall {
  'worklet';
  const n = s.spawned++;
  const wall: Wall = {
    id: s.nextId++, slot: n % WALL_SLOTS, x, gapY: 0, gapHeight: 0, drift: 0, driftPhase: 0,
    closest: 999, passed: false, broken: false,
  };
  if (s.mode === 'tutorial') {
    wall.gapY = TUTORIAL[n].gapY;
    wall.gapHeight = TUTORIAL[n].gapHeight;
    return wall;
  }
  const d = difficulty(s.speed);
  if (s.pattern.length === 0) {
    // The first pattern is always the gentle one; harder ones join as speed rises.
    const available = n === 0 ? 1 : Math.min(PATTERNS.length, 3 + Math.floor(d * 9));
    s.pattern = PATTERNS[Math.floor(random(s) * available)].slice();
  }
  const height = s.pattern.shift() as number;
  wall.gapHeight = WORLD.startGap - (WORLD.startGap - WORLD.minGap) * d;
  if (height < 0) {
    wall.gapHeight = 58;
    return wall;
  }
  wall.gapY = WORLD.minRaisedGapY + height * (WORLD.maxGapY - WORLD.minRaisedGapY);
  if (d > 0.35 && random(s) < 0.45) {
    wall.drift = 6 + 6 * d;
    wall.driftPhase = random(s) * Math.PI * 2;
    wall.gapHeight += wall.drift;
  }
  const need = requiredWindow(s.speed);
  for (let i = 0; i < 40 && solveWall(wall.gapY, wall.gapHeight, wall.drift, s.speed).window < need; i++) {
    if (i % 2 === 0 && wall.gapHeight < 170) wall.gapHeight += 6;
    else wall.gapY = Math.max(12, wall.gapY - 4);
  }
  return wall;
}

function fill(s: GameState): void {
  'worklet';
  while (s.spawnX < s.viewWidth + 120) {
    if (s.mode === 'tutorial' && s.spawned >= TUTORIAL.length) return;
    if (s.walls.length >= WALL_SLOTS) return;
    const w = makeWall(s, s.spawnX);
    s.walls.push(w);
    const wantsCoin = s.mode === 'tutorial' ? w.gapY > 0 : random(s) < 0.7;
    if (wantsCoin && s.coins.length < COIN_SLOTS) {
      const sol = solveWall(w.gapY, w.gapHeight, w.drift, s.speed);
      s.coins.push({
        id: s.nextId++, slot: w.slot % COIN_SLOTS, x: w.x + WORLD.wallWidth / 2 - WORLD.coinSize / 2,
        y: sol.y + (WORLD.playerSize - WORLD.coinSize) / 2, taken: false,
      });
    }
    s.spawnX += s.speed * (s.mode === 'tutorial' ? 1.9 : wallInterval(s.speed) + random(s) * 0.3);
  }
}

export function createGame(seed: number, viewWidth = 360, mode: 'endless' | 'tutorial' = 'endless'): GameState {
  'worklet';
  const s: GameState = {
    phase: 'ready', mode, time: 0, carry: 0, speed: mode === 'tutorial' ? 200 : WORLD.startSpeed,
    viewWidth, distance: 0, y: 0, vy: 0, onGround: true, holding: false, sinceGround: 0, sincePress: 9,
    walls: [], coins: [], score: 0, coinCount: 0, streak: 0, bestStreak: 0, closeCalls: 0, charge: 0,
    shield: false, invulnerable: 0, wallsPassed: 0, revivesUsed: 0, nextId: 1, spawned: 0,
    spawnX: Math.max(viewWidth, 360) + 60, pattern: [], rng: seed >>> 0,
  };
  fill(s);
  return s;
}

export function press(s: GameState): void {
  'worklet';
  if (s.phase === 'ready') s.phase = 'playing';
  if (s.phase !== 'playing') return;
  s.holding = true;
  s.sincePress = 0;
}

export function release(s: GameState): void {
  'worklet';
  s.holding = false;
}

export function pause(s: GameState): void {
  'worklet';
  if (s.phase === 'playing') s.phase = 'paused';
  s.holding = false;
}

export function resume(s: GameState): void {
  'worklet';
  if (s.phase === 'paused') {
    s.phase = 'playing';
    s.carry = 0;
  }
}

/** Tutorial only: slide the missed wall back so it can be tried again. */
function retryWall(s: GameState, w: Wall): void {
  'worklet';
  const shift = WORLD.playerX + 300 - w.x;
  for (const o of s.walls) o.x += shift;
  for (const c of s.coins) {
    c.x += shift;
    if (c.x > WORLD.playerX) c.taken = false;
  }
  s.spawnX += shift;
  s.y = 0;
  s.vy = 0;
  s.onGround = true;
  s.holding = false;
}

function passWall(s: GameState, w: Wall, events: GameEvent[]): void {
  'worklet';
  w.passed = true;
  s.wallsPassed += 1;
  s.score += 10 * multiplier(s);
  events.push('pass');
  // A walk-through wall is not a risk the player took, so only raised openings count.
  if (!w.broken && w.gapY > 0 && s.mode === 'endless' && s.invulnerable <= 0 && w.closest <= WORLD.closeCallMargin) {
    s.closeCalls += 1;
    s.score += 10 * multiplier(s);
    events.push('closeCall');
    if (!s.shield && ++s.charge >= WORLD.closeCallsForShield) {
      s.charge = 0;
      s.shield = true;
      events.push('shieldUp');
    }
  }
  for (const c of s.coins) {
    if (!c.taken && Math.abs(c.x - w.x) < WORLD.wallWidth && s.streak > 0) {
      s.streak = 0;
      events.push('streakLost');
    }
  }
  if (s.mode === 'tutorial' && s.wallsPassed >= TUTORIAL.length) {
    s.phase = 'done';
    events.push('done');
  }
}

function tick(s: GameState, events: GameEvent[]): void {
  'worklet';
  s.time += STEP;
  if (s.mode === 'endless') s.speed = Math.min(WORLD.maxSpeed, s.speed + WORLD.speedPerSecond * STEP);
  s.invulnerable = Math.max(0, s.invulnerable - STEP);

  if (s.sincePress <= WORLD.jumpBuffer && (s.onGround || s.sinceGround <= WORLD.coyoteTime)) {
    s.vy = WORLD.jumpVelocity;
    s.onGround = false;
    s.sinceGround = 9;
    s.sincePress = 9;
    events.push('jump');
  }
  s.sincePress += STEP;
  if (!s.onGround) {
    const next = fall(s.y, s.vy, s.holding);
    s.y = next.y;
    s.vy = next.vy;
    if (s.y <= 0) {
      s.y = 0;
      s.vy = 0;
      s.onGround = true;
      s.sinceGround = 0;
      events.push('land');
    }
  }

  const dx = s.speed * STEP;
  s.distance += dx;
  s.spawnX -= dx;
  for (const w of s.walls) w.x -= dx;
  for (const c of s.coins) c.x -= dx;

  for (const c of s.coins) {
    if (!c.taken && WORLD.playerX < c.x + WORLD.coinSize && WORLD.playerX + WORLD.playerSize > c.x &&
        s.y < c.y + WORLD.coinSize && s.y + WORLD.playerSize > c.y) {
      c.taken = true;
      s.coinCount += 1;
      s.streak += 1;
      s.bestStreak = Math.max(s.bestStreak, s.streak);
      s.score += 5 * multiplier(s);
      events.push('coin');
    }
  }

  for (const w of s.walls) {
    if (collides(s, w) && s.invulnerable <= 0) {
      if (s.mode === 'tutorial') {
        retryWall(s, w);
        events.push('bump');
        return;
      }
      if (!s.shield) {
        s.phase = 'over';
        s.holding = false;
        events.push('died');
        return;
      }
      s.shield = false;
      s.invulnerable = WORLD.invulnerableTime;
      w.broken = true;
      events.push('shieldBreak');
    }
    if (!w.broken && WORLD.playerX + WORLD.playerSize > w.x && WORLD.playerX < w.x + WORLD.wallWidth) {
      const bottom = openingY(s, w);
      const above = bottom + w.gapHeight - (s.y + WORLD.playerSize);
      w.closest = Math.min(w.closest, w.gapY > 0 ? Math.min(s.y - bottom, above) : above);
    }
    if (!w.passed && w.x + WORLD.wallWidth < WORLD.playerX) passWall(s, w, events);
  }

  while (s.walls.length > 0 && s.walls[0].x < -80) s.walls.shift();
  while (s.coins.length > 0 && s.coins[0].x < -80) s.coins.shift();
  fill(s);
}

/** Advances by a frame's worth of real time in fixed steps and returns what happened. */
export function advance(s: GameState, dt: number): GameEvent[] {
  'worklet';
  const events: GameEvent[] = [];
  if (s.phase !== 'playing') return events;
  s.carry += Math.min(dt, 0.1); // a long hitch slows the game down rather than skipping ahead
  while (s.carry >= STEP && s.phase === 'playing') {
    s.carry -= STEP;
    tick(s, events);
  }
  return events;
}

/** One second chance per run: clears the way ahead and waits, paused, for the player. */
export function revive(s: GameState): boolean {
  'worklet';
  if (s.phase !== 'over' || s.revivesUsed >= 1) return false;
  s.revivesUsed += 1;
  for (const w of s.walls) {
    if (w.x < WORLD.playerX + 200) {
      w.broken = true;
      w.passed = true;
    }
  }
  for (const c of s.coins) if (c.x < WORLD.playerX + 200) c.taken = true;
  s.y = 0;
  s.vy = 0;
  s.onGround = true;
  s.holding = false;
  s.sincePress = 9;
  s.invulnerable = WORLD.invulnerableTime;
  s.phase = 'paused';
  return true;
}
