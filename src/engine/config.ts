/** All gameplay tuning lives here. Units are "world units"; 360 units = one phone width. */
export const WORLD = {
  playerSize: 28,
  playerX: 70,
  gravity: -2200,
  jumpVelocity: 760,
  /** Letting go early caps upward speed at this value: quick tap = short hop, hold = full jump. */
  cutVelocity: 330,
  coyoteTime: 0.06,
  jumpBuffer: 0.12,
  startSpeed: 205,
  maxSpeed: 400,
  speedPerSecond: 3.4,
  wallWidth: 32,
  startGap: 136,
  minGap: 92,
  minRaisedGapY: 22,
  maxGapY: 92,
  hitboxForgiveness: 3,
  closeCallMargin: 8,
  coinSize: 18,
  closeCallsForShield: 4,
  invulnerableTime: 1.1,
  streakPerMultiplier: 3,
  maxMultiplier: 5,
};

/** The simulation always advances in fixed steps, so a seed plus inputs replays identically. */
export const STEP = 1 / 120;

export const JUMP_PEAK = WORLD.jumpVelocity ** 2 / (2 * -WORLD.gravity);
export const JUMP_AIRTIME = (2 * WORLD.jumpVelocity) / -WORLD.gravity;

/** Hold durations the fairness check considers, from quick tap to full hold. */
export const HOLDS = [0, 0.05, 0.1, 0.15, 0.2];

export const WALL_SLOTS = 6;
export const COIN_SLOTS = 6;

/** 0 at the start of a run, 1 at top speed. */
export function difficulty(speed: number): number {
  'worklet';
  const d = (speed - WORLD.startSpeed) / (WORLD.maxSpeed - WORLD.startSpeed);
  return Math.max(0, Math.min(1, d));
}

/** Guaranteed size of the "press now" window, in seconds: 0.24s early, never under 0.15s. */
export function requiredWindow(speed: number): number {
  'worklet';
  return 0.24 - 0.09 * difficulty(speed);
}

/** Time between walls. Always leaves room to land from a full jump and react. */
export function wallInterval(speed: number): number {
  'worklet';
  return 1.5 - 0.35 * difficulty(speed);
}
