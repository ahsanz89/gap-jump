import { STEP, WALL_SLOTS, WORLD, difficulty, requiredWindow, speedFor, verseRate } from './config';
import { fall, solveWall } from './fairness';
import { nextSeed, seedToFloat } from './rng';
import { COURSES } from './songs';
import type { GameEvent, GameState, Wall } from './types';

/*
 * Pure game rules: no React, no timers, no randomness outside the seed. Functions change the state
 * object in place and are worklets, so they run on the UI thread in the app and as plain functions
 * in tests. The worklet compiler captures helpers when a function is defined, so every helper must
 * appear above the functions that call it.
 *
 * Time is laid out in slots, one per wall position. A verse is `restSlots` empty slots (the
 * count-in) and then one wall per slot, so walls are always exactly on the beat.
 */

const TUTORIAL: { gapY: number; gapHeight: number; midi: number }[] = [
  { gapY: 18, gapHeight: 190, midi: 60 },
  { gapY: 22, gapHeight: 170, midi: 60 },
  { gapY: 62, gapHeight: 160, midi: 67 },
  { gapY: 66, gapHeight: 140, midi: 67 },
  { gapY: 0, gapHeight: 62, midi: 60 },
];
export const TUTORIAL_WALLS = TUTORIAL.length;

function random(s: GameState): number {
  'worklet';
  s.rng = nextSeed(s.rng);
  return seedToFloat(s.rng);
}

/** Slots in one verse, count-in included. */
export function verseSlots(song: number): number {
  'worklet';
  return COURSES[song].pitches.length + WORLD.restSlots;
}

/** Seconds into the current verse's music at normal speed; negative during the count-in. */
export function trackTime(s: GameState): number {
  'worklet';
  return (s.distance / WORLD.spacing - s.verse * verseSlots(s.song) - WORLD.restSlots) * WORLD.interval;
}

/** Where the opening is right now, including drift. */
export function openingY(s: GameState, w: Wall): number {
  'worklet';
  return w.drift === 0 ? w.gapY : w.gapY + Math.sin(s.time * 2.2 + w.driftPhase) * w.drift;
}

export function multiplier(s: GameState): number {
  'worklet';
  return Math.min(WORLD.maxMultiplier, 1 + Math.floor(s.clean / WORLD.notesPerMultiplier));
}

export function collides(s: GameState, w: Wall): boolean {
  'worklet';
  if (w.broken) return false;
  const f = WORLD.hitboxForgiveness;
  if (WORLD.playerX + WORLD.playerSize - f <= w.x || WORLD.playerX + f >= w.x + WORLD.wallWidth) return false;
  const bottom = openingY(s, w);
  return s.y + f < bottom || s.y + WORLD.playerSize - f > bottom + w.gapHeight;
}

/** Builds the wall for one note, easing it until the fairness check passes. */
export function makeWall(s: GameState, note: number, verse: number, x: number): Wall {
  'worklet';
  const n = s.spawned++;
  const wall: Wall = {
    id: n + 1, slot: n % WALL_SLOTS, x, gapY: 0, gapHeight: 0, drift: 0, driftPhase: 0, midi: 60, verse,
    noteY: -1, taken: false, closest: 999, passed: false, broken: false,
  };
  const speed = s.mode === 'tutorial' ? s.speed : speedFor(verseRate(verse, s.easy));
  if (s.mode === 'tutorial') {
    wall.gapY = TUTORIAL[note].gapY;
    wall.gapHeight = TUTORIAL[note].gapHeight;
    wall.midi = TUTORIAL[note].midi;
  } else {
    const course = COURSES[s.song];
    const d = difficulty(verse, s.easy);
    wall.midi = course.pitches[note];
    // The last wall of each phrase is open at the bottom: a rest for the thumbs.
    if (note % 8 === 7) {
      wall.gapHeight = s.easy ? 90 : 62;
      return wall;
    }
    wall.gapY = WORLD.minRaisedGapY + course.heights[note] * (WORLD.maxGapY - WORLD.minRaisedGapY);
    wall.gapHeight = WORLD.startGap - (WORLD.startGap - WORLD.minGap) * d + (s.easy ? WORLD.easyGapBonus : 0);
    if (d > 0.6 && random(s) < 0.4) {
      wall.drift = 8;
      wall.driftPhase = random(s) * Math.PI * 2;
      wall.gapHeight += wall.drift;
    }
    const need = requiredWindow(verse, s.easy);
    for (let i = 0; i < 40 && solveWall(wall.gapY, wall.gapHeight, wall.drift, speed).window < need; i++) {
      if (i % 2 === 0 && wall.gapHeight < 180) wall.gapHeight += 6;
      else wall.gapY = Math.max(12, wall.gapY - 3);
    }
  }
  if (wall.gapY > 0) {
    wall.noteY = solveWall(wall.gapY, wall.gapHeight, wall.drift, speed).y + (WORLD.playerSize - WORLD.noteSize) / 2;
  }
  return wall;
}

/** x at which a slot's wall is centred on the player when that slot arrives. */
function slotX(s: GameState, slot: number): number {
  'worklet';
  return WORLD.playerX + WORLD.playerSize / 2 - WORLD.wallWidth / 2 + slot * WORLD.spacing - s.distance;
}

function fill(s: GameState, events: GameEvent[]): void {
  'worklet';
  while (slotX(s, s.nextSlot) < s.viewWidth + 60 && s.walls.length < WALL_SLOTS) {
    const slot = s.nextSlot++;
    const period = s.mode === 'tutorial' ? 9999 : verseSlots(s.song);
    const note = (slot % period) - WORLD.restSlots;
    if (note < 0) continue;
    if (s.mode === 'tutorial' && note >= TUTORIAL.length) return;
    s.walls.push(makeWall(s, note, Math.floor(slot / period), slotX(s, slot)));
    events.push('spawn');
  }
}

export function createGame(options: { seed: number; viewWidth?: number; mode?: 'song' | 'tutorial'; song?: number; easy?: boolean }): GameState {
  'worklet';
  const easy = options.easy ?? false;
  const mode = options.mode ?? 'song';
  const s: GameState = {
    phase: 'ready', mode, song: options.song ?? 0, easy, time: 0, carry: 0, verse: 0,
    speed: mode === 'tutorial' ? 205 : speedFor(verseRate(0, easy)),
    viewWidth: options.viewWidth ?? 360, distance: 0, slot: 0, y: 0, vy: 0, onGround: true, holding: false,
    sinceGround: 0, sincePress: 9, walls: [], score: 0, pickups: 0, band: WORLD.fullBand, clean: 0, bestClean: 0,
    notesPlayed: 0, verseClean: 0, stars: 0, closeCalls: 0, invulnerable: 0, wallsPassed: 0, revivesUsed: 0,
    spawned: 0, nextSlot: 0, rng: options.seed >>> 0,
  };
  fill(s, []);
  return s;
}

export function press(s: GameState): void {
  'worklet';
  if (s.phase === 'ready') {
    // The first tap only starts the song.
    s.phase = 'playing';
    return;
  }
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
  const back = WORLD.playerX + 300 - w.x;
  s.distance -= back;
  for (const o of s.walls) {
    o.x += back;
    if (!o.passed) o.taken = false;
  }
  s.y = 0;
  s.vy = 0;
  s.onGround = true;
  s.holding = false;
}

function bump(s: GameState, w: Wall, events: GameEvent[]): void {
  'worklet';
  w.broken = true;
  s.clean = 0;
  s.invulnerable = WORLD.invulnerableTime;
  s.band = Math.max(s.easy ? 1 : 0, s.band - 1);
  events.push('bump');
  if (s.band === 0) {
    s.phase = 'over';
    s.holding = false;
    events.push('died');
  }
}

function passWall(s: GameState, w: Wall, events: GameEvent[]): void {
  'worklet';
  w.passed = true;
  s.wallsPassed += 1;
  if (s.mode === 'tutorial') {
    events.push('note');
    if (s.wallsPassed >= TUTORIAL.length) {
      s.phase = 'done';
      events.push('done');
    }
    return;
  }
  if (w.broken) return;
  s.clean += 1;
  s.bestClean = Math.max(s.bestClean, s.clean);
  s.notesPlayed += 1;
  s.verseClean += 1;
  s.score += 10 * multiplier(s);
  events.push('note');
  // A run-through wall is not a risk the player took, so only raised openings count.
  if (w.gapY > 0 && w.closest <= WORLD.closeCallMargin) {
    s.closeCalls += 1;
    s.score += 10 * multiplier(s);
    events.push('closeCall');
  }
  if (s.clean % WORLD.notesPerMusician === 0 && s.band < WORLD.fullBand) {
    s.band += 1;
    events.push('bandUp');
  }
}

/** Called once for each beat slot the player reaches. */
function reachSlot(s: GameState, events: GameEvent[]): void {
  'worklet';
  const at = s.slot % verseSlots(s.song);
  if (at === 0 && s.slot > 0) {
    if (s.verseClean >= COURSES[s.song].pitches.length * WORLD.starShare && s.stars < WORLD.maxStars) {
      s.stars += 1;
      events.push('star');
    }
    s.verseClean = 0;
    events.push('verseEnd');
    if (s.easy && s.verse + 1 >= WORLD.maxStars) {
      s.phase = 'done';
      s.holding = false;
      events.push('done');
      return;
    }
    s.verse += 1;
    s.speed = speedFor(verseRate(s.verse, s.easy));
  }
  if (at < WORLD.restSlots) events.push('count');
  else if (at === WORLD.restSlots) events.push('verse');
}

function tick(s: GameState, events: GameEvent[]): void {
  'worklet';
  s.time += STEP;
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
  for (const w of s.walls) w.x -= dx;
  if (s.mode === 'song' && s.distance >= s.slot * WORLD.spacing) {
    reachSlot(s, events);
    s.slot += 1;
    if (s.phase !== 'playing') return;
  }

  const noteInset = (WORLD.wallWidth - WORLD.noteSize) / 2;
  for (const w of s.walls) {
    if (!w.taken && !w.broken && w.noteY >= 0 && WORLD.playerX < w.x + noteInset + WORLD.noteSize && WORLD.playerX + WORLD.playerSize > w.x + noteInset &&
        s.y < w.noteY + WORLD.noteSize && s.y + WORLD.playerSize > w.noteY) {
      w.taken = true;
      s.pickups += 1;
      s.score += 5 * multiplier(s);
      events.push('pickup');
    }
    if (collides(s, w)) {
      if (s.mode === 'tutorial') {
        retryWall(s, w);
        events.push('bump');
        return;
      }
      if (s.invulnerable <= 0) {
        bump(s, w, events);
        if (s.phase !== 'playing') return;
      }
    }
    if (!w.broken && WORLD.playerX + WORLD.playerSize > w.x && WORLD.playerX < w.x + WORLD.wallWidth) {
      const bottom = openingY(s, w);
      w.closest = Math.min(w.closest, s.y - bottom, bottom + w.gapHeight - (s.y + WORLD.playerSize));
    }
    if (!w.passed && w.x + WORLD.wallWidth < WORLD.playerX) passWall(s, w, events);
  }

  while (s.walls.length > 0 && s.walls[0].x < -80) s.walls.shift();
  fill(s, events);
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

/** One second chance per run: two musicians return and wait, paused, for the player. */
export function revive(s: GameState): boolean {
  'worklet';
  if (s.phase !== 'over' || s.revivesUsed >= 1) return false;
  s.revivesUsed += 1;
  s.band = 2;
  for (const w of s.walls) if (w.x < WORLD.playerX + 160) w.broken = true;
  s.y = 0;
  s.vy = 0;
  s.onGround = true;
  s.holding = false;
  s.sincePress = 9;
  s.invulnerable = WORLD.invulnerableTime;
  s.phase = 'paused';
  return true;
}
