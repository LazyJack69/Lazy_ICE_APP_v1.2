/**
 * Shared allowed lyrics offset steps in milliseconds (−5,0 s to +5,0 s):
 * - 0,5 s steps outside [−1,0 s, +1,0 s]
 * - 0,1 s steps inside [−1,0 s, +1,0 s]
 * Total: 37 values (indices 0..36).
 */
export const OFFSET_STEPS_MS: readonly number[] = [
  -5000, -4500, -4000, -3500, -3000, -2500, -2000, -1500,
  -1000, -900, -800, -700, -600, -500, -400, -300, -200, -100,
  0,
  100, 200, 300, 400, 500, 600, 700, 800, 900, 1000,
  1500, 2000, 2500, 3000, 3500, 4000, 4500, 5000,
];

export const OFFSET_MIN_MS = OFFSET_STEPS_MS[0];
export const OFFSET_MAX_MS = OFFSET_STEPS_MS[OFFSET_STEPS_MS.length - 1];
export const OFFSET_ZERO_INDEX = OFFSET_STEPS_MS.indexOf(0);
export const OFFSET_FINE_MIN_INDEX = OFFSET_STEPS_MS.indexOf(-1000);
export const OFFSET_FINE_MAX_INDEX = OFFSET_STEPS_MS.indexOf(1000);

export const OFFSET_TICKS: readonly { ms: number; index: number; label: string }[] = [
  { ms: -5000, index: 0, label: '−5 s' },
  { ms: -1000, index: OFFSET_FINE_MIN_INDEX, label: '−1 s' },
  { ms: 0, index: OFFSET_ZERO_INDEX, label: '0' },
  { ms: 1000, index: OFFSET_FINE_MAX_INDEX, label: '+1 s' },
  { ms: 5000, index: OFFSET_STEPS_MS.length - 1, label: '+5 s' },
];

/**
 * Returns the index of the allowed offset value nearest to `ms`.
 */
export function nearestIndex(ms: number): number {
  let bestIdx = 0;
  let bestDist = Math.abs(ms - OFFSET_STEPS_MS[0]);
  for (let i = 1; i < OFFSET_STEPS_MS.length; i++) {
    const dist = Math.abs(ms - OFFSET_STEPS_MS[i]);
    if (dist < bestDist) {
      bestDist = dist;
      bestIdx = i;
    }
  }
  return bestIdx;
}

/**
 * Returns the previous (-1) or next (+1) allowed offset value relative to `current`.
 * Values outside [−5 s, +5 s] return to the nearest boundary (−5 s or +5 s).
 * Non-listed values inside the range advance to the next allowed step in `dir`.
 */
export function nextOffset(current: number, dir: 1 | -1): number {
  if (current < OFFSET_MIN_MS) {
    return OFFSET_MIN_MS;
  }
  if (current > OFFSET_MAX_MS) {
    return OFFSET_MAX_MS;
  }
  if (dir === 1) {
    for (let i = 0; i < OFFSET_STEPS_MS.length; i++) {
      if (OFFSET_STEPS_MS[i] > current) {
        return OFFSET_STEPS_MS[i];
      }
    }
    return OFFSET_MAX_MS;
  }
  for (let i = OFFSET_STEPS_MS.length - 1; i >= 0; i--) {
    if (OFFSET_STEPS_MS[i] < current) {
      return OFFSET_STEPS_MS[i];
    }
  }
  return OFFSET_MIN_MS;
}
