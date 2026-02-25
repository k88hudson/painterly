// From points-on-curve v1.0.1
// Copyright (c) 2020 Preet Shihn - MIT License

export type Point = readonly [number, number];
type BezierSegment = [Point, Point, Point, Point];

function distance(p1: Point, p2: Point): number {
  return Math.sqrt(distanceSq(p1, p2));
}

function distanceSq(p1: Point, p2: Point): number {
  return Math.pow(p1[0] - p2[0], 2) + Math.pow(p1[1] - p2[1], 2);
}

function distanceToSegmentSq(p: Point, v: Point, w: Point): number {
  const l2 = distanceSq(v, w);
  if (l2 === 0) {
    return distanceSq(p, v);
  }
  let t = ((p[0] - v[0]) * (w[0] - v[0]) + (p[1] - v[1]) * (w[1] - v[1])) / l2;
  t = Math.max(0, Math.min(1, t));
  return distanceSq(p, lerp(v, w, t));
}

function lerp(a: Point, b: Point, t: number): Point {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
  ];
}

function flatness([p1, p2, p3, p4]: BezierSegment): number {
  let ux = 3 * p2[0] - 2 * p1[0] - p4[0]; ux *= ux;
  let uy = 3 * p2[1] - 2 * p1[1] - p4[1]; uy *= uy;
  let vx = 3 * p3[0] - 2 * p4[0] - p1[0]; vx *= vx;
  let vy = 3 * p3[1] - 2 * p4[1] - p1[1]; vy *= vy;

  if (ux < vx) ux = vx;
  if (uy < vy) uy = vy;

  return ux + uy;
}

function getPointsOnBezierCurveWithSplitting(seg: BezierSegment, tolerance: number, outPoints: Point[] = []): Point[] {
  if (flatness(seg) < tolerance) {
    const [p0, , , p3] = seg;
    if (outPoints.length) {
      if (distance(outPoints[outPoints.length - 1]!, p0) > 1) {
        outPoints.push(p0);
      }
    } else {
      outPoints.push(p0);
    }
    outPoints.push(p3);
  } else {
    const [p1, p2, p3, p4] = seg;
    const t = .5;

    const q1 = lerp(p1, p2, t);
    const q2 = lerp(p2, p3, t);
    const q3 = lerp(p3, p4, t);

    const r1 = lerp(q1, q2, t);
    const r2 = lerp(q2, q3, t);

    const red = lerp(r1, r2, t);

    getPointsOnBezierCurveWithSplitting([p1, q1, r1, red], tolerance, outPoints);
    getPointsOnBezierCurveWithSplitting([red, r2, q3, p4], tolerance, outPoints);
  }
  return outPoints;
}

export function simplify(points: readonly Point[], distance: number): Point[] {
  return simplifyPoints(points, distance);
}

export function simplifyPoints(points: readonly Point[], epsilon: number, outPoints: Point[] = []): Point[] {
  const s = points[0]!;
  const e = points[points.length - 1]!;
  let maxDistSq = 0;
  let maxNdx = 1;
  for (let i = 1; i < points.length - 1; ++i) {
    const distSq = distanceToSegmentSq(points[i]!, s, e);
    if (distSq > maxDistSq) {
      maxDistSq = distSq;
      maxNdx = i;
    }
  }

  if (Math.sqrt(maxDistSq) > epsilon) {
    simplifyPoints(points.slice(0, maxNdx + 1), epsilon, outPoints);
    simplifyPoints(points.slice(maxNdx), epsilon, outPoints);
  } else {
    if (!outPoints.length) {
      outPoints.push(s);
    }
    outPoints.push(e);
  }

  return outPoints;
}

export function pointsOnBezierCurves(points: readonly Point[], tolerance: number = 0.15, distance?: number): Point[] {
  const newPoints: Point[] = [];
  const numSegments = (points.length - 1) / 3;
  for (let i = 0; i < numSegments; i++) {
    const o = i * 3;
    const seg: BezierSegment = [points[o]!, points[o + 1]!, points[o + 2]!, points[o + 3]!];
    getPointsOnBezierCurveWithSplitting(seg, tolerance, newPoints);
  }
  if (distance && distance > 0) {
    return simplifyPoints(newPoints, distance);
  }
  return newPoints;
}
