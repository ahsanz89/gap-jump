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
  wallWidth: 32,
  /** Distance between walls. Constant, so the beat is something you can see. */
  spacing: 290,
  /** Seconds between walls at normal speed. Must match beat × beatsPerWall in every song. */
  interval: 1.2,
  /** Empty beats before each verse: a count-in, and a breather. */
  restSlots: 2,
  startGap: 136,
  minGap: 100,
  easyGapBonus: 24,
  minRaisedGapY: 22,
  maxGapY: 86,
  hitboxForgiveness: 3,
  closeCallMargin: 8,
  noteSize: 26,
  invulnerableTime: 1.1,
  fullBand: 3,
  /** Clean notes in a row that bring a musician back. */
  notesPerMusician: 8,
  notesPerMultiplier: 6,
  maxMultiplier: 5,
  /** Share of a verse that must be played cleanly to earn its star. */
  starShare: 0.8,
  maxStars: 3,
};

/** The simulation always advances in fixed steps, so a seed plus inputs replays identically. */
export const STEP = 1 / 120;

export const JUMP_PEAK = WORLD.jumpVelocity ** 2 / (2 * -WORLD.gravity);
export const JUMP_AIRTIME = (2 * WORLD.jumpVelocity) / -WORLD.gravity;

/** Hold durations the fairness check considers, from quick tap to full hold. */
export const HOLDS = [0, 0.05, 0.1, 0.15, 0.2];

export const WALL_SLOTS = 6;

/** How fast each verse is played. The last value repeats. Easy never speeds up. */
const RATES = [1, 1.08, 1.15, 1.22];
export function verseRate(verse: number, easy: boolean): number {
  'worklet';
  return easy ? 0.95 : RATES[Math.min(verse, RATES.length - 1)];
}
export function speedFor(rate: number): number {
  'worklet';
  return (WORLD.spacing / WORLD.interval) * rate;
}
/** 0 in the first verse, 1 from the fourth. */
export function difficulty(verse: number, easy: boolean): number {
  'worklet';
  return easy ? 0 : Math.min(1, verse / 3);
}
/** Guaranteed size of the "press now" window, in seconds. */
export function requiredWindow(verse: number, easy: boolean): number {
  'worklet';
  return 0.24 - 0.07 * difficulty(verse, easy);
}
