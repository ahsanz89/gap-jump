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
  /** Pitch of the note this wall plays. */
  midi: number;
  verse: number;
  /** Height of the note bubble, or -1 when there is none. */
  noteY: number;
  taken: boolean;
  /** Smallest distance to an edge while the player was inside. */
  closest: number;
  passed: boolean;
  /** Bumped: it falls away and its note is lost. */
  broken: boolean;
}

export type GameEvent =
  | 'jump' | 'land' | 'spawn' | 'count' | 'verse' | 'note' | 'pickup' | 'closeCall' | 'bump' | 'bandUp' | 'star' | 'verseEnd' | 'died' | 'done';

export interface GameState {
  phase: Phase;
  mode: 'song' | 'tutorial';
  song: number;
  easy: boolean;
  time: number;
  /** Unsimulated remainder of the last frame. */
  carry: number;
  verse: number;
  speed: number;
  viewWidth: number;
  distance: number;
  /** Beat slots (one per wall position) the player has reached. */
  slot: number;
  y: number;
  vy: number;
  onGround: boolean;
  holding: boolean;
  /** Seconds since leaving the ground without jumping / since the last unanswered press. */
  sinceGround: number;
  sincePress: number;
  walls: Wall[];
  score: number;
  /** Note bubbles collected; also the currency for skins. */
  pickups: number;
  /** Musicians still playing. They are the player's lives. */
  band: number;
  clean: number;
  bestClean: number;
  notesPlayed: number;
  verseClean: number;
  stars: number;
  closeCalls: number;
  invulnerable: number;
  wallsPassed: number;
  revivesUsed: number;
  spawned: number;
  /** Next beat slot to build. */
  nextSlot: number;
  rng: number;
}
