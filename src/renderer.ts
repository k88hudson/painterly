import type { ResolvedOptions, Op, OpSet } from "./core";
import type { Point } from "./geometry";
import { getFiller } from "./fillers/filler";
import type { RenderHelper } from "./fillers/filler-interface";
import { Rng } from "./rng";
import { parsePath, normalize, absolutize } from "./utils/path-data-parser";

interface EllipseParams {
  rx: number;
  ry: number;
  increment: number;
}

const helper: RenderHelper = {
  randOffset,
  randOffsetWithRange,
  ellipse,
  doubleLineOps: doubleLineFillOps,
};

export function line(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  o: ResolvedOptions,
): OpSet {
  return { type: "path", ops: _doubleLine(x1, y1, x2, y2, o) };
}

export function linearPath(
  points: Point[],
  close: boolean,
  o: ResolvedOptions,
): OpSet {
  const len = (points || []).length;
  if (len > 2) {
    const ops: Op[] = [];
    for (let i = 0; i < len - 1; i++) {
      const p = points[i]!;
      const pNext = points[i + 1]!;
      ops.push(..._doubleLine(p[0], p[1], pNext[0], pNext[1], o));
    }
    if (close) {
      const last = points[len - 1]!;
      const first = points[0]!;
      ops.push(..._doubleLine(last[0], last[1], first[0], first[1], o));
    }
    return { type: "path", ops };
  } else if (len === 2) {
    const p0 = points[0]!;
    const p1 = points[1]!;
    return line(p0[0], p0[1], p1[0], p1[1], o);
  }
  return { type: "path", ops: [] };
}

export function polygon(points: Point[], o: ResolvedOptions): OpSet {
  return linearPath(points, true, o);
}

export function rectangle(
  x: number,
  y: number,
  width: number,
  height: number,
  o: ResolvedOptions,
): OpSet {
  const points: Point[] = [
    [x, y],
    [x + width, y],
    [x + width, y + height],
    [x, y + height],
  ];
  return polygon(points, o);
}

export function curve(
  inputPoints: Point[] | Point[][],
  o: ResolvedOptions,
): OpSet {
  if (inputPoints.length) {
    const p1 = inputPoints[0]!;
    const pointsList =
      typeof p1[0] === "number"
        ? [inputPoints as Point[]]
        : (inputPoints as Point[][]);

    const o1 = _curveWithOffset(
      pointsList[0]!,
      1 * (1 + o.roughness * 0.2),
      o,
    );
    const o2 = o.disableMultiStroke
      ? []
      : _curveWithOffset(
          pointsList[0]!,
          1.5 * (1 + o.roughness * 0.22),
          cloneOptionsAlterSeed(o),
        );

    for (let i = 1; i < pointsList.length; i++) {
      const points = pointsList[i]!;
      if (points.length) {
        const underlay = _curveWithOffset(
          points,
          1 * (1 + o.roughness * 0.2),
          o,
        );
        const overlay = o.disableMultiStroke
          ? []
          : _curveWithOffset(
              points,
              1.5 * (1 + o.roughness * 0.22),
              cloneOptionsAlterSeed(o),
            );
        for (const item of underlay) {
          if (item.op !== "move") {
            o1.push(item);
          }
        }
        for (const item of overlay) {
          if (item.op !== "move") {
            o2.push(item);
          }
        }
      }
    }

    return { type: "path", ops: o1.concat(o2) };
  }
  return { type: "path", ops: [] };
}

export interface EllipseResult {
  opset: OpSet;
  estimatedPoints: Point[];
}

export function ellipse(
  x: number,
  y: number,
  width: number,
  height: number,
  o: ResolvedOptions,
): OpSet {
  const params = generateEllipseParams(width, height, o);
  return ellipseWithParams(x, y, o, params).opset;
}

export function generateEllipseParams(
  width: number,
  height: number,
  o: ResolvedOptions,
): EllipseParams {
  const psq = Math.sqrt(
    Math.PI *
      2 *
      Math.sqrt((Math.pow(width / 2, 2) + Math.pow(height / 2, 2)) / 2),
  );
  const stepCount = Math.ceil(
    Math.max(o.curveStepCount, (o.curveStepCount / Math.sqrt(200)) * psq),
  );
  const increment = (Math.PI * 2) / stepCount;
  let rx = Math.abs(width / 2);
  let ry = Math.abs(height / 2);
  const curveFitRandomness = 1 - o.curveFitting;
  rx += _offsetOpt(rx * curveFitRandomness, o);
  ry += _offsetOpt(ry * curveFitRandomness, o);
  return { increment, rx, ry };
}

export function ellipseWithParams(
  x: number,
  y: number,
  o: ResolvedOptions,
  ellipseParams: EllipseParams,
): EllipseResult {
  const [ap1, cp1] = _computeEllipsePoints(
    ellipseParams.increment,
    x,
    y,
    ellipseParams.rx,
    ellipseParams.ry,
    1,
    ellipseParams.increment * _offset(0.1, _offset(0.4, 1, o), o),
    o,
  );
  let o1 = _curve(ap1, null, o);
  if (!o.disableMultiStroke && o.roughness !== 0) {
    const [ap2] = _computeEllipsePoints(
      ellipseParams.increment,
      x,
      y,
      ellipseParams.rx,
      ellipseParams.ry,
      1.5,
      0,
      o,
    );
    const o2 = _curve(ap2, null, o);
    o1 = o1.concat(o2);
  }
  return {
    estimatedPoints: cp1,
    opset: { type: "path", ops: o1 },
  };
}

export function arc(
  x: number,
  y: number,
  width: number,
  height: number,
  start: number,
  stop: number,
  closed: boolean,
  roughClosure: boolean,
  o: ResolvedOptions,
): OpSet {
  const cx = x;
  const cy = y;
  let rx = Math.abs(width / 2);
  let ry = Math.abs(height / 2);
  rx += _offsetOpt(rx * 0.01, o);
  ry += _offsetOpt(ry * 0.01, o);
  let strt = start;
  let stp = stop;
  while (strt < 0) {
    strt += Math.PI * 2;
    stp += Math.PI * 2;
  }
  if (stp - strt > Math.PI * 2) {
    strt = 0;
    stp = Math.PI * 2;
  }
  const ellipseInc = (Math.PI * 2) / o.curveStepCount;
  const arcInc = Math.min(ellipseInc / 2, (stp - strt) / 2);
  const ops = _arc(arcInc, cx, cy, rx, ry, strt, stp, 1, o);
  if (!o.disableMultiStroke) {
    const o2 = _arc(arcInc, cx, cy, rx, ry, strt, stp, 1.5, o);
    ops.push(...o2);
  }
  if (closed) {
    if (roughClosure) {
      ops.push(
        ..._doubleLine(
          cx,
          cy,
          cx + rx * Math.cos(strt),
          cy + ry * Math.sin(strt),
          o,
        ),
        ..._doubleLine(
          cx,
          cy,
          cx + rx * Math.cos(stp),
          cy + ry * Math.sin(stp),
          o,
        ),
      );
    } else {
      ops.push(
        { op: "lineTo", data: [cx, cy] },
        {
          op: "lineTo",
          data: [cx + rx * Math.cos(strt), cy + ry * Math.sin(strt)],
        },
      );
    }
  }
  return { type: "path", ops };
}

export function svgPath(path: string, o: ResolvedOptions): OpSet {
  const segments = normalize(absolutize(parsePath(path)));
  const ops: Op[] = [];
  let first: Point = [0, 0];
  let current: Point = [0, 0];
  for (const { key, data } of segments) {
    switch (key) {
      case "M": {
        const mx = data[0] ?? 0;
        const my = data[1] ?? 0;
        current = [mx, my];
        first = [mx, my];
        break;
      }
      case "L": {
        const lx = data[0] ?? 0;
        const ly = data[1] ?? 0;
        ops.push(..._doubleLine(current[0], current[1], lx, ly, o));
        current = [lx, ly];
        break;
      }
      case "C": {
        const cx1 = data[0] ?? 0;
        const cy1 = data[1] ?? 0;
        const cx2 = data[2] ?? 0;
        const cy2 = data[3] ?? 0;
        const cx = data[4] ?? 0;
        const cy = data[5] ?? 0;
        ops.push(..._bezierTo(cx1, cy1, cx2, cy2, cx, cy, current, o));
        current = [cx, cy];
        break;
      }
      case "Z":
        ops.push(..._doubleLine(current[0], current[1], first[0], first[1], o));
        current = [first[0], first[1]];
        break;
    }
  }
  return { type: "path", ops };
}

// Fills

export function solidFillPolygon(
  polygonList: Point[][],
  o: ResolvedOptions,
): OpSet {
  const ops: Op[] = [];
  for (const points of polygonList) {
    if (points.length) {
      const offset = o.maxRandomnessOffset || 0;
      const len = points.length;
      if (len > 2) {
        const first = points[0]!;
        ops.push({
          op: "move",
          data: [
            first[0] + _offsetOpt(offset, o),
            first[1] + _offsetOpt(offset, o),
          ],
        });
        for (let i = 1; i < len; i++) {
          const p = points[i]!;
          ops.push({
            op: "lineTo",
            data: [
              p[0] + _offsetOpt(offset, o),
              p[1] + _offsetOpt(offset, o),
            ],
          });
        }
      }
    }
  }
  return { type: "fillPath", ops };
}

export function patternFillPolygons(
  polygonList: Point[][],
  o: ResolvedOptions,
): OpSet {
  return getFiller(o, helper).fillPolygons(polygonList, o);
}

export function patternFillArc(
  x: number,
  y: number,
  width: number,
  height: number,
  start: number,
  stop: number,
  o: ResolvedOptions,
): OpSet {
  const cx = x;
  const cy = y;
  let rx = Math.abs(width / 2);
  let ry = Math.abs(height / 2);
  rx += _offsetOpt(rx * 0.01, o);
  ry += _offsetOpt(ry * 0.01, o);
  let strt = start;
  let stp = stop;
  while (strt < 0) {
    strt += Math.PI * 2;
    stp += Math.PI * 2;
  }
  if (stp - strt > Math.PI * 2) {
    strt = 0;
    stp = Math.PI * 2;
  }
  const increment = (stp - strt) / o.curveStepCount;
  const points: Point[] = [];
  for (let angle = strt; angle <= stp; angle = angle + increment) {
    points.push([cx + rx * Math.cos(angle), cy + ry * Math.sin(angle)]);
  }
  points.push([cx + rx * Math.cos(stp), cy + ry * Math.sin(stp)]);
  points.push([cx, cy]);
  return patternFillPolygons([points], o);
}

export function randOffset(x: number, o: ResolvedOptions): number {
  return _offsetOpt(x, o);
}

export function randOffsetWithRange(
  min: number,
  max: number,
  o: ResolvedOptions,
): number {
  return _offset(min, max, o);
}

export function doubleLineFillOps(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  o: ResolvedOptions,
): Op[] {
  return _doubleLine(x1, y1, x2, y2, o, true);
}

// Private helpers

function cloneOptionsAlterSeed(ops: ResolvedOptions): ResolvedOptions {
  const result: ResolvedOptions = { ...ops };
  result.randomizer = undefined;
  if (ops.seed) {
    result.seed = ops.seed + 1;
  }
  return result;
}

function random(ops: ResolvedOptions): number {
  if (!ops.randomizer) {
    ops.randomizer = new Rng(ops.seed || 0);
  }
  return ops.randomizer.next();
}

function _offset(
  min: number,
  max: number,
  ops: ResolvedOptions,
  roughnessGain = 1,
): number {
  return ops.roughness * roughnessGain * (random(ops) * (max - min) + min);
}

function _offsetOpt(
  x: number,
  ops: ResolvedOptions,
  roughnessGain = 1,
): number {
  return _offset(-x, x, ops, roughnessGain);
}

function _doubleLine(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  o: ResolvedOptions,
  filling = false,
): Op[] {
  const singleStroke = filling
    ? o.disableMultiStrokeFill
    : o.disableMultiStroke;
  const o1 = _line(x1, y1, x2, y2, o, true, false);
  if (singleStroke) {
    return o1;
  }
  const o2 = _line(x1, y1, x2, y2, o, true, true);
  return o1.concat(o2);
}

function _line(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  o: ResolvedOptions,
  move: boolean,
  overlay: boolean,
): Op[] {
  const lengthSq = Math.pow(x1 - x2, 2) + Math.pow(y1 - y2, 2);
  const length = Math.sqrt(lengthSq);
  let roughnessGain = 1;
  if (length < 200) {
    roughnessGain = 1;
  } else if (length > 500) {
    roughnessGain = 0.4;
  } else {
    roughnessGain = -0.0016668 * length + 1.233334;
  }

  let offset = o.maxRandomnessOffset || 0;
  if (offset * offset * 100 > lengthSq) {
    offset = length / 10;
  }
  const halfOffset = offset / 2;
  const divergePoint = 0.2 + random(o) * 0.2;
  let midDispX = (o.bowing * o.maxRandomnessOffset * (y2 - y1)) / 200;
  let midDispY = (o.bowing * o.maxRandomnessOffset * (x1 - x2)) / 200;
  midDispX = _offsetOpt(midDispX, o, roughnessGain);
  midDispY = _offsetOpt(midDispY, o, roughnessGain);
  const ops: Op[] = [];
  const randomHalf = () => _offsetOpt(halfOffset, o, roughnessGain);
  const randomFull = () => _offsetOpt(offset, o, roughnessGain);
  const preserveVertices = o.preserveVertices;
  if (move) {
    if (overlay) {
      ops.push({
        op: "move",
        data: [
          x1 + (preserveVertices ? 0 : randomHalf()),
          y1 + (preserveVertices ? 0 : randomHalf()),
        ],
      });
    } else {
      ops.push({
        op: "move",
        data: [
          x1 + (preserveVertices ? 0 : _offsetOpt(offset, o, roughnessGain)),
          y1 + (preserveVertices ? 0 : _offsetOpt(offset, o, roughnessGain)),
        ],
      });
    }
  }
  if (overlay) {
    ops.push({
      op: "bcurveTo",
      data: [
        midDispX + x1 + (x2 - x1) * divergePoint + randomHalf(),
        midDispY + y1 + (y2 - y1) * divergePoint + randomHalf(),
        midDispX + x1 + 2 * (x2 - x1) * divergePoint + randomHalf(),
        midDispY + y1 + 2 * (y2 - y1) * divergePoint + randomHalf(),
        x2 + (preserveVertices ? 0 : randomHalf()),
        y2 + (preserveVertices ? 0 : randomHalf()),
      ],
    });
  } else {
    ops.push({
      op: "bcurveTo",
      data: [
        midDispX + x1 + (x2 - x1) * divergePoint + randomFull(),
        midDispY + y1 + (y2 - y1) * divergePoint + randomFull(),
        midDispX + x1 + 2 * (x2 - x1) * divergePoint + randomFull(),
        midDispY + y1 + 2 * (y2 - y1) * divergePoint + randomFull(),
        x2 + (preserveVertices ? 0 : randomFull()),
        y2 + (preserveVertices ? 0 : randomFull()),
      ],
    });
  }
  return ops;
}

function _curveWithOffset(
  points: Point[],
  offset: number,
  o: ResolvedOptions,
): Op[] {
  if (!points.length) {
    return [];
  }
  const first = points[0]!;
  const ps: Point[] = [];
  ps.push([
    first[0] + _offsetOpt(offset, o),
    first[1] + _offsetOpt(offset, o),
  ]);
  ps.push([
    first[0] + _offsetOpt(offset, o),
    first[1] + _offsetOpt(offset, o),
  ]);
  for (let i = 1; i < points.length; i++) {
    const p = points[i]!;
    ps.push([p[0] + _offsetOpt(offset, o), p[1] + _offsetOpt(offset, o)]);
    if (i === points.length - 1) {
      ps.push([p[0] + _offsetOpt(offset, o), p[1] + _offsetOpt(offset, o)]);
    }
  }
  return _curve(ps, null, o);
}

function _curve(
  points: Point[],
  closePoint: Point | null,
  o: ResolvedOptions,
): Op[] {
  const len = points.length;
  const ops: Op[] = [];
  if (len > 3) {
    const s = 1 - o.curveTightness;
    const p1 = points[1]!;
    ops.push({ op: "move", data: [p1[0], p1[1]] });
    for (let i = 1; i + 2 < len; i++) {
      const curr = points[i]!;
      const next = points[i + 1]!;
      const prev = points[i - 1]!;
      const next2 = points[i + 2]!;
      const b1: Point = [
        curr[0] + (s * next[0] - s * prev[0]) / 6,
        curr[1] + (s * next[1] - s * prev[1]) / 6,
      ];
      const b2: Point = [
        next[0] + (s * curr[0] - s * next2[0]) / 6,
        next[1] + (s * curr[1] - s * next2[1]) / 6,
      ];
      const b3: Point = [next[0], next[1]];
      ops.push({
        op: "bcurveTo",
        data: [b1[0], b1[1], b2[0], b2[1], b3[0], b3[1]],
      });
    }
    if (closePoint && closePoint.length === 2) {
      const ro = o.maxRandomnessOffset;
      ops.push({
        op: "lineTo",
        data: [
          closePoint[0] + _offsetOpt(ro, o),
          closePoint[1] + _offsetOpt(ro, o),
        ],
      });
    }
  } else if (len === 3) {
    const p1 = points[1]!;
    const p2 = points[2]!;
    ops.push({ op: "move", data: [p1[0], p1[1]] });
    ops.push({
      op: "bcurveTo",
      data: [p1[0], p1[1], p2[0], p2[1], p2[0], p2[1]],
    });
  } else if (len === 2) {
    const p0 = points[0]!;
    const p1 = points[1]!;
    ops.push(..._line(p0[0], p0[1], p1[0], p1[1], o, true, true));
  }
  return ops;
}

function _computeEllipsePoints(
  increment: number,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  offset: number,
  overlap: number,
  o: ResolvedOptions,
): [Point[], Point[]] {
  const coreOnly = o.roughness === 0;
  const corePoints: Point[] = [];
  const allPoints: Point[] = [];

  if (coreOnly) {
    increment = increment / 4;
    allPoints.push([
      cx + rx * Math.cos(-increment),
      cy + ry * Math.sin(-increment),
    ]);
    for (let angle = 0; angle <= Math.PI * 2; angle = angle + increment) {
      const p: Point = [cx + rx * Math.cos(angle), cy + ry * Math.sin(angle)];
      corePoints.push(p);
      allPoints.push(p);
    }
    allPoints.push([cx + rx * Math.cos(0), cy + ry * Math.sin(0)]);
    allPoints.push([
      cx + rx * Math.cos(increment),
      cy + ry * Math.sin(increment),
    ]);
  } else {
    const radOffset = _offsetOpt(0.5, o) - Math.PI / 2;
    allPoints.push([
      _offsetOpt(offset, o) + cx + 0.9 * rx * Math.cos(radOffset - increment),
      _offsetOpt(offset, o) + cy + 0.9 * ry * Math.sin(radOffset - increment),
    ]);
    const endAngle = Math.PI * 2 + radOffset - 0.01;
    for (let angle = radOffset; angle < endAngle; angle = angle + increment) {
      const p: Point = [
        _offsetOpt(offset, o) + cx + rx * Math.cos(angle),
        _offsetOpt(offset, o) + cy + ry * Math.sin(angle),
      ];
      corePoints.push(p);
      allPoints.push(p);
    }
    allPoints.push([
      _offsetOpt(offset, o) +
        cx +
        rx * Math.cos(radOffset + Math.PI * 2 + overlap * 0.5),
      _offsetOpt(offset, o) +
        cy +
        ry * Math.sin(radOffset + Math.PI * 2 + overlap * 0.5),
    ]);
    allPoints.push([
      _offsetOpt(offset, o) + cx + 0.98 * rx * Math.cos(radOffset + overlap),
      _offsetOpt(offset, o) + cy + 0.98 * ry * Math.sin(radOffset + overlap),
    ]);
    allPoints.push([
      _offsetOpt(offset, o) +
        cx +
        0.9 * rx * Math.cos(radOffset + overlap * 0.5),
      _offsetOpt(offset, o) +
        cy +
        0.9 * ry * Math.sin(radOffset + overlap * 0.5),
    ]);
  }

  return [allPoints, corePoints];
}

function _arc(
  increment: number,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  strt: number,
  stp: number,
  offset: number,
  o: ResolvedOptions,
): Op[] {
  const radOffset = strt + _offsetOpt(0.1, o);
  const points: Point[] = [];
  points.push([
    _offsetOpt(offset, o) + cx + 0.9 * rx * Math.cos(radOffset - increment),
    _offsetOpt(offset, o) + cy + 0.9 * ry * Math.sin(radOffset - increment),
  ]);
  for (let angle = radOffset; angle <= stp; angle = angle + increment) {
    points.push([
      _offsetOpt(offset, o) + cx + rx * Math.cos(angle),
      _offsetOpt(offset, o) + cy + ry * Math.sin(angle),
    ]);
  }
  points.push([cx + rx * Math.cos(stp), cy + ry * Math.sin(stp)]);
  points.push([cx + rx * Math.cos(stp), cy + ry * Math.sin(stp)]);
  return _curve(points, null, o);
}

function _bezierTo(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x: number,
  y: number,
  current: Point,
  o: ResolvedOptions,
): Op[] {
  const ops: Op[] = [];
  const ros: [number, number] = [
    o.maxRandomnessOffset || 1,
    (o.maxRandomnessOffset || 1) + 0.3,
  ];
  let f: Point = [0, 0];
  const iterations = o.disableMultiStroke ? 1 : 2;
  const preserveVertices = o.preserveVertices;
  for (let i = 0; i < iterations; i++) {
    const ro = ros[i as 0 | 1];
    if (i === 0) {
      ops.push({ op: "move", data: [current[0], current[1]] });
    } else {
      ops.push({
        op: "move",
        data: [
          current[0] + (preserveVertices ? 0 : _offsetOpt(ros[0], o)),
          current[1] + (preserveVertices ? 0 : _offsetOpt(ros[0], o)),
        ],
      });
    }
    f = preserveVertices
      ? [x, y]
      : [x + _offsetOpt(ro, o), y + _offsetOpt(ro, o)];
    ops.push({
      op: "bcurveTo",
      data: [
        x1 + _offsetOpt(ro, o),
        y1 + _offsetOpt(ro, o),
        x2 + _offsetOpt(ro, o),
        y2 + _offsetOpt(ro, o),
        f[0],
        f[1],
      ],
    });
  }
  return ops;
}
