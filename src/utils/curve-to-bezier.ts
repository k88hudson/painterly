// From points-on-curve v1.0.1 (lib/curve-to-bezier)
// Copyright (c) 2020 Preet Shihn - MIT License

import type { Point } from "./points-on-curve";

function clone(p: Point): Point {
  return [...p] as unknown as Point;
}

export function curveToBezier(pointsIn: readonly Point[], curveTightness = 0): Point[] {
  const len = pointsIn.length;
  if (len < 3) {
    throw new Error('A curve must have at least three points.');
  }
  const out: Point[] = [];
  if (len === 3) {
    const [p0, p1, p2] = pointsIn as unknown as [Point, Point, Point];
    out.push(clone(p0), clone(p1), clone(p2), clone(p2));
  } else {
    const points: Point[] = [];
    points.push(pointsIn[0]!, pointsIn[0]!);
    for (let i = 1; i < pointsIn.length; i++) {
      points.push(pointsIn[i]!);
      if (i === (pointsIn.length - 1)) {
        points.push(pointsIn[i]!);
      }
    }
    const s = 1 - curveTightness;
    out.push(clone(points[0]!));
    for (let i = 1; (i + 2) < points.length; i++) {
      const prev = points[i - 1]!;
      const curr = points[i]!;
      const next = points[i + 1]!;
      const next2 = points[i + 2]!;
      out.push(
        [curr[0] + (s * next[0] - s * prev[0]) / 6, curr[1] + (s * next[1] - s * prev[1]) / 6],
        [next[0] + (s * curr[0] - s * next2[0]) / 6, next[1] + (s * curr[1] - s * next2[1]) / 6],
        [next[0], next[1]],
      );
    }
  }
  return out;
}
