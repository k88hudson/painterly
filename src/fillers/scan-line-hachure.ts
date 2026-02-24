// @ts-nocheck
import { hachureLines } from "../utils/hachure-fill";
import type { Point, Line } from "../geometry";
import type { ResolvedOptions } from "../core";
import { Rng } from "../rng";

export function polygonHachureLines(
  polygonList: Point[][],
  o: ResolvedOptions,
): Line[] {
  const angle = o.hachureAngle + 90;
  let gap = o.hachureGap;
  if (gap < 0) {
    gap = o.strokeWidth * 4;
  }
  gap = Math.round(Math.max(gap, 0.1));
  let skipOffset = 1;
  if (o.roughness >= 1) {
    if (!o.randomizer) {
      o.randomizer = new Rng(o.seed || 0);
    }
    if (o.randomizer.next() > 0.7) {
      skipOffset = gap;
    }
  }
  return hachureLines(polygonList, gap, angle, skipOffset || 1);
}
