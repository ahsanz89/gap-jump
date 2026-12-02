export type Phase = 'ready' | 'playing' | 'paused' | 'over';

export interface Barrier {
  id: number;
  x: number; // left edge in world units
  width: number;
  gapY: number; // bottom of the safe gap (height above ground) the player must be inside while overlapping
  gapHeight: number;
  passed: boolean;
  nearMissed: boolean;
}

export interface Coin {
  id: number;
  x: number;
  y: number;
  taken: boolean;
}

export interface GameState {
  phase: Phase;
  time: number;
  speed: number; // world units per second
  playerX: number; // fixed screen x
  y: number; // height above ground
  vy: number;
  onGround: boolean;
  barriers: Barrier[];
  coins: Coin[];
  score: number;
  coinCount: number;
  combo: number;
  nearMisses: number;
  barriersPassed: number;
  revivesUsed: number;
  nextId: number;
  spawnCursor: number;
  seed: number;
  rngCalls: number;
}

export interface GameEvents {
  jumped?: boolean;
  coin?: boolean;
  passed?: boolean;
  nearMiss?: boolean;
  died?: boolean;
}
