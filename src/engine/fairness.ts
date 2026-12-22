import { HOLDS, STEP, WORLD } from './config';

export interface Solution {
  /** Seconds during which pressing jump clears the wall, with a margin for hold length. */
  window: number;
  hold: number;
  /** Ideal time between pressing jump and reaching the wall. */
  lead: number;
  /** Player height when centred in the opening on the ideal jump. */
  y: number;
}

/** One fixed step of vertical motion. The simulation and the fairness check share it. */
export function fall(y: number, vy: number, holding: boolean): { y: number; vy: number } {
  'worklet';
  let v = vy + WORLD.gravity * STEP;
  if (!holding && v > WORLD.cutVelocity) v = WORLD.cutVelocity;
  return { y: y + v * STEP, vy: v };
}

/**
 * Works out how forgiving a wall is. For each hold length it follows the jump arc, finds the
 * longest stretch of time spent inside the opening, and subtracts the time the wall needs to
 * go by. What is left is how early or late the player may press. The result is the best pair of
 * neighbouring hold lengths, so a player never has to hit one exact hold.
 * A drifting opening counts only the part that is open at every moment of its drift.
 */
export function solveWall(gapY: number, gapHeight: number, drift: number, speed: number): Solution {
  'worklet';
  const lo = gapY + drift;
  const hi = gapY + gapHeight - drift;
  const crossing = (WORLD.wallWidth + WORLD.playerSize) / speed;
  if (gapY <= 0) return { window: hi >= WORLD.playerSize + 8 ? 9 : 0, hold: 0, lead: 0, y: 0 };

  const best: Solution = { window: 0, hold: 0, lead: 0, y: 0 };
  let prevWindow = -1;
  for (let i = 0; i < HOLDS.length; i++) {
    let y = 0;
    let vy = WORLD.jumpVelocity;
    let run = 0;
    let longest = 0;
    let longestEnd = 0;
    let midY = 0;
    const ys: number[] = [];
    for (let n = 1; n < 200; n++) {
      const next = fall(y, vy, n * STEP <= HOLDS[i]);
      y = next.y;
      vy = next.vy;
      if (y <= 0) break;
      ys.push(y);
      if (y >= lo && y + WORLD.playerSize <= hi) {
        run++;
        if (run > longest) {
          longest = run;
          longestEnd = n;
        }
      } else run = 0;
    }
    const window = longest * STEP - crossing;
    if (longest > 0) midY = ys[Math.max(0, longestEnd - 1 - Math.floor(longest / 2))];
    const robust = Math.min(window, prevWindow);
    if (robust > best.window) {
      best.window = robust;
      best.hold = HOLDS[i];
      best.lead = (longestEnd - longest) * STEP + window / 2;
      best.y = midY;
    }
    prevWindow = window;
  }
  return best;
}
