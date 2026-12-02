export const WORLD = {
  width: 360,
  groundY: 0,
  playerSize: 28,
  playerX: 70,
  gravity: -2200,
  jumpVelocity: 760,
  coyoteTime: 0.08,
  jumpBuffer: 0.1,
  startSpeed: 200,
  maxSpeed: 420,
  speedPerSecond: 4,
  barrierWidth: 36,
  minGapHeight: 86,
  baseGapHeight: 130,
  maxBarrierTop: 280,
  nearMissMargin: 6,
  hitboxForgiveness: 3,
  coinSize: 14,
};

/** Peak height of a full jump and total airtime, derived from physics. */
export const JUMP_PEAK = (WORLD.jumpVelocity ** 2) / (2 * -WORLD.gravity);
export const JUMP_AIRTIME = (2 * WORLD.jumpVelocity) / -WORLD.gravity;

/** Minimum horizontal distance between barriers so the player can land and re-jump. */
export function minSpacing(speed: number): number {
  const reaction = 0.45; // seconds of guaranteed reaction window
  return speed * (JUMP_AIRTIME + reaction) * 0.75 + WORLD.barrierWidth;
}
