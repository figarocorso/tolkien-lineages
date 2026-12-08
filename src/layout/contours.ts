import type { ContourMap } from "./types";

/**
 * Computes minimum horizontal shift `delta` to place `rightContours` to the
 * right of `leftContours` without overlap at any shared relative depth.
 */
export function computeMinSeparation(
  leftContours: ContourMap,
  rightContours: ContourMap,
  minBaseSpan: number,
  baseGap: number,
  upperGap: number
): number {
  let maxNeeded = minBaseSpan + baseGap;
  for (const [depth, [, leftMaxX]] of leftContours.entries()) {
    const rightSpan = rightContours.get(depth);
    if (!rightSpan) continue;
    const [rightMinX] = rightSpan;
    const gap = depth === 0 ? baseGap : upperGap;
    const needed = leftMaxX - rightMinX + gap;
    if (needed > maxNeeded) maxNeeded = needed;
  }
  return maxNeeded;
}

/**
 * Merges a node's own depth-0 span with shifted child contours at depth + 1.
 */
export function mergeContours(
  selfHalfW: number,
  children: Array<{ contours: ContourMap; offsetX: number }>
): ContourMap {
  const merged: ContourMap = new Map([[0, [-selfHalfW, selfHalfW]]]);

  for (const { contours, offsetX } of children) {
    for (const [depth, [minX, maxX]] of contours.entries()) {
      const shiftedMin = minX + offsetX;
      const shiftedMax = maxX + offsetX;
      const targetDepth = depth + 1;
      const existing = merged.get(targetDepth);
      if (!existing) {
        merged.set(targetDepth, [shiftedMin, shiftedMax]);
      } else {
        merged.set(targetDepth, [
          Math.min(existing[0], shiftedMin),
          Math.max(existing[1], shiftedMax),
        ]);
      }
    }
  }

  return merged;
}
