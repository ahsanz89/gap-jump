/** mulberry32 as a pure step, so the generator state is one plain number in the game state. */
export function nextSeed(a: number): number {
  'worklet';
  return (a + 0x6d2b79f5) >>> 0;
}
export function seedToFloat(a: number): number {
  'worklet';
  let t = a;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
