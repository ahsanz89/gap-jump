export type Phase = 'ready' | 'playing' | 'paused' | 'over' | 'done';

export interface Wall {
  id: number;
  /** Index of the on-screen view that draws this wall. */
  slot: number;
  /** Left edge. */
  x: number;
  /** Resting height of the opening's lower edge; 0 means run straight through. */
  gapY: number;
  gapHeight: number;
  /** Vertical drift of the opening (0 = still). */
  drift: number;
  driftPhase: number;
  /** Smallest distance to an edge while the player was inside. */
  closest: number;
  passed: boolean;
  /** Smashed by a shield; no longer collides. */
  broken: boolean;
}

export interface Coin {
  id: number;
  slot: number;
  x: number;
  y: number;
  taken: boolean;
}

export type GameEvent =
  | 'jump' | 'land' | 'coin' | 'pass' | 'closeCall' | 'shieldUp' | 'shieldBreak' | 'streakLost' | 'bump' | 'died' | 'done';

export interface GameState {
  phase: Phase;
  mode: 'endless' | 'tutorial';
  time: number;
  /** Unsimulated remainder of the last frame. */
  carry: number;
  speed: number;
  viewWidth: number;
  distance: number;
  y: number;
  vy: number;
  onGround: boolean;
  holding: boolean;
  /** Seconds since leaving the ground without jumping / since the last unanswered press. */
  sinceGround: number;
  sincePress: number;
  walls: Wall[];
  coins: Coin[];
  score: number;
  coinCount: number;
  streak: number;
  bestStreak: number;
  closeCalls: number;
  charge: number;
  shield: boolean;
  invulnerable: number;
  wallsPassed: number;
  revivesUsed: number;
  nextId: number;
  spawned: number;
  /** x where the next wall goes. */
  spawnX: number;
  pattern: number[];
  rng: number;
}
