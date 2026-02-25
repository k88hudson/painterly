import { describe, it, expect } from "vitest";
import type { ResolvedOptions, Op } from "./core";
import {
  line,
  linearPath,
  polygon,
  rectangle,
  curve,
  ellipse,
  ellipseWithParams,
  generateEllipseParams,
  arc,
  svgPath,
  solidFillPolygon,
  patternFillPolygons,
  patternFillArc,
  randOffset,
  randOffsetWithRange,
  doubleLineFillOps,
} from "./renderer";
import type { Point } from "./geometry";

function makeOptions(overrides: Partial<ResolvedOptions> = {}): ResolvedOptions {
  return {
    maxRandomnessOffset: 2,
    roughness: 1,
    bowing: 1,
    stroke: "#000",
    strokeWidth: 1,
    curveTightness: 0,
    curveFitting: 0.95,
    curveStepCount: 9,
    fillStyle: "hachure",
    fillWeight: -1,
    hachureAngle: -41,
    hachureGap: -1,
    dashOffset: -1,
    dashGap: -1,
    zigzagOffset: -1,
    seed: 1,
    disableMultiStroke: false,
    disableMultiStrokeFill: false,
    preserveVertices: false,
    fillShapeRoughnessGain: 0.8,
    ...overrides,
  };
}

function hasOp(ops: Op[], type: string): boolean {
  return ops.some((o) => o.op === type);
}

describe("renderer", () => {
  describe("line", () => {
    it("produces move and bcurveTo ops", () => {
      const result = line(0, 0, 100, 100, makeOptions());
      expect(result.type).toBe("path");
      expect(result.ops.length).toBeGreaterThan(0);
      expect(hasOp(result.ops, "move")).toBe(true);
      expect(hasOp(result.ops, "bcurveTo")).toBe(true);
    });

    it("produces deterministic output with the same seed", () => {
      const o = makeOptions({ seed: 42 });
      const r1 = line(0, 0, 100, 100, o);
      const r2 = line(0, 0, 100, 100, makeOptions({ seed: 42 }));
      expect(r1.ops).toEqual(r2.ops);
    });

    it("produces different output with different seeds", () => {
      const r1 = line(0, 0, 100, 100, makeOptions({ seed: 1 }));
      const r2 = line(0, 0, 100, 100, makeOptions({ seed: 2 }));
      expect(r1.ops).not.toEqual(r2.ops);
    });

    it("produces double stroke by default", () => {
      const result = line(0, 0, 100, 100, makeOptions());
      const moveCount = result.ops.filter((o) => o.op === "move").length;
      expect(moveCount).toBe(2);
    });

    it("produces single stroke when disableMultiStroke is true", () => {
      const result = line(0, 0, 100, 100, makeOptions({ disableMultiStroke: true }));
      const moveCount = result.ops.filter((o) => o.op === "move").length;
      expect(moveCount).toBe(1);
    });
  });

  describe("linearPath", () => {
    it("produces ops for a multi-point path", () => {
      const points: Point[] = [[0, 0], [50, 50], [100, 0]];
      const result = linearPath(points, false, makeOptions());
      expect(result.type).toBe("path");
      expect(result.ops.length).toBeGreaterThan(0);
    });

    it("produces empty ops for empty input", () => {
      const result = linearPath([], false, makeOptions());
      expect(result.ops).toEqual([]);
    });

    it("delegates to line for two points", () => {
      const points: Point[] = [[0, 0], [100, 100]];
      const result = linearPath(points, false, makeOptions({ seed: 1 }));
      const lineResult = line(0, 0, 100, 100, makeOptions({ seed: 1 }));
      expect(result.ops).toEqual(lineResult.ops);
    });

    it("closes the path when close=true", () => {
      const points: Point[] = [[0, 0], [100, 0], [100, 100]];
      const open = linearPath(points, false, makeOptions({ seed: 1 }));
      const closed = linearPath(points, true, makeOptions({ seed: 1 }));
      expect(closed.ops.length).toBeGreaterThan(open.ops.length);
    });
  });

  describe("polygon", () => {
    it("is equivalent to closed linearPath", () => {
      const points: Point[] = [[0, 0], [100, 0], [100, 100], [0, 100]];
      const o = makeOptions({ seed: 1 });
      const polyResult = polygon(points, o);
      const pathResult = linearPath(points, true, makeOptions({ seed: 1 }));
      expect(polyResult.ops).toEqual(pathResult.ops);
    });
  });

  describe("rectangle", () => {
    it("produces ops for a rectangle", () => {
      const result = rectangle(10, 20, 100, 50, makeOptions());
      expect(result.type).toBe("path");
      expect(result.ops.length).toBeGreaterThan(0);
    });
  });

  describe("curve", () => {
    it("produces ops for a simple curve", () => {
      const points: Point[] = [[0, 0], [50, 50], [100, 0], [150, 50]];
      const result = curve(points, makeOptions());
      expect(result.type).toBe("path");
      expect(result.ops.length).toBeGreaterThan(0);
    });

    it("handles empty input", () => {
      const result = curve([], makeOptions());
      expect(result.ops).toEqual([]);
    });

    it("handles nested point arrays", () => {
      const points: Point[][] = [
        [[0, 0], [50, 50], [100, 0], [150, 50]],
        [[200, 0], [250, 50], [300, 0], [350, 50]],
      ];
      const result = curve(points, makeOptions());
      expect(result.type).toBe("path");
      expect(result.ops.length).toBeGreaterThan(0);
    });
  });

  describe("ellipse", () => {
    it("produces ops for an ellipse", () => {
      const result = ellipse(50, 50, 100, 80, makeOptions());
      expect(result.type).toBe("path");
      expect(result.ops.length).toBeGreaterThan(0);
    });

    it("is deterministic with the same seed", () => {
      const r1 = ellipse(50, 50, 100, 80, makeOptions({ seed: 42 }));
      const r2 = ellipse(50, 50, 100, 80, makeOptions({ seed: 42 }));
      expect(r1.ops).toEqual(r2.ops);
    });
  });

  describe("generateEllipseParams", () => {
    it("returns increment, rx, ry", () => {
      const params = generateEllipseParams(100, 80, makeOptions());
      expect(params).toHaveProperty("increment");
      expect(params).toHaveProperty("rx");
      expect(params).toHaveProperty("ry");
      expect(params.increment).toBeGreaterThan(0);
      expect(params.rx).toBeGreaterThan(0);
      expect(params.ry).toBeGreaterThan(0);
    });
  });

  describe("ellipseWithParams", () => {
    it("returns opset and estimatedPoints", () => {
      const o = makeOptions();
      const params = generateEllipseParams(100, 80, o);
      const result = ellipseWithParams(50, 50, o, params);
      expect(result.opset.type).toBe("path");
      expect(result.opset.ops.length).toBeGreaterThan(0);
      expect(result.estimatedPoints.length).toBeGreaterThan(0);
    });
  });

  describe("arc", () => {
    it("produces ops for an open arc", () => {
      const result = arc(50, 50, 100, 80, 0, Math.PI, false, false, makeOptions());
      expect(result.type).toBe("path");
      expect(result.ops.length).toBeGreaterThan(0);
    });

    it("produces extra ops when closed with rough closure", () => {
      const open = arc(50, 50, 100, 80, 0, Math.PI, false, false, makeOptions({ seed: 1 }));
      const closed = arc(50, 50, 100, 80, 0, Math.PI, true, true, makeOptions({ seed: 1 }));
      expect(closed.ops.length).toBeGreaterThan(open.ops.length);
    });

    it("produces lineTo ops when closed without rough closure", () => {
      const result = arc(50, 50, 100, 80, 0, Math.PI, true, false, makeOptions());
      expect(hasOp(result.ops, "lineTo")).toBe(true);
    });
  });

  describe("svgPath", () => {
    it("handles M, L, Z commands", () => {
      const result = svgPath("M 10 10 L 100 10 L 100 100 Z", makeOptions());
      expect(result.type).toBe("path");
      expect(result.ops.length).toBeGreaterThan(0);
    });

    it("handles C (cubic bezier) commands", () => {
      const result = svgPath("M 10 80 C 40 10, 65 10, 95 80", makeOptions());
      expect(result.type).toBe("path");
      expect(hasOp(result.ops, "bcurveTo")).toBe(true);
    });
  });

  describe("solidFillPolygon", () => {
    it("produces fillPath ops", () => {
      const polygonList: Point[][] = [[[0, 0], [100, 0], [100, 100], [0, 100]]];
      const result = solidFillPolygon(polygonList, makeOptions());
      expect(result.type).toBe("fillPath");
      expect(hasOp(result.ops, "move")).toBe(true);
      expect(hasOp(result.ops, "lineTo")).toBe(true);
    });

    it("skips polygons with fewer than 3 points", () => {
      const polygonList: Point[][] = [[[0, 0], [100, 0]]];
      const result = solidFillPolygon(polygonList, makeOptions());
      expect(result.ops).toEqual([]);
    });
  });

  describe("patternFillPolygons", () => {
    it("produces fillSketch ops", () => {
      const polygonList: Point[][] = [[[0, 0], [100, 0], [100, 100], [0, 100]]];
      const result = patternFillPolygons(polygonList, makeOptions());
      expect(result.type).toBe("fillSketch");
      expect(result.ops.length).toBeGreaterThan(0);
    });
  });

  describe("patternFillArc", () => {
    it("produces fillSketch ops", () => {
      const result = patternFillArc(50, 50, 100, 80, 0, Math.PI, makeOptions());
      expect(result.type).toBe("fillSketch");
      expect(result.ops.length).toBeGreaterThan(0);
    });
  });

  describe("randOffset", () => {
    it("returns a number", () => {
      const result = randOffset(5, makeOptions());
      expect(typeof result).toBe("number");
    });

    it("returns 0 when roughness is 0", () => {
      const result = randOffset(5, makeOptions({ roughness: 0 }));
      expect(result).toBeCloseTo(0);
    });
  });

  describe("randOffsetWithRange", () => {
    it("returns a number", () => {
      const result = randOffsetWithRange(1, 5, makeOptions());
      expect(typeof result).toBe("number");
    });
  });

  describe("doubleLineFillOps", () => {
    it("produces ops for a fill line", () => {
      const result = doubleLineFillOps(0, 0, 100, 100, makeOptions());
      expect(result.length).toBeGreaterThan(0);
      expect(hasOp(result, "move")).toBe(true);
    });

    it("produces single stroke when disableMultiStrokeFill is true", () => {
      const single = doubleLineFillOps(0, 0, 100, 100, makeOptions({ disableMultiStrokeFill: true }));
      const double = doubleLineFillOps(0, 0, 100, 100, makeOptions({ seed: 1 }));
      expect(single.length).toBeLessThan(double.length);
    });
  });

  describe("preserveVertices", () => {
    it("produces exact endpoints when preserveVertices is true", () => {
      const o = makeOptions({ preserveVertices: true, disableMultiStroke: true });
      const result = line(10, 20, 90, 80, o);
      const moveOp = result.ops.find((op) => op.op === "move")!;
      expect(moveOp.data[0]).toBe(10);
      expect(moveOp.data[1]).toBe(20);
      const curveOp = result.ops.find((op) => op.op === "bcurveTo")!;
      expect(curveOp.data[4]).toBe(90);
      expect(curveOp.data[5]).toBe(80);
    });
  });

  describe("zero roughness", () => {
    it("ellipse produces clean output at roughness 0", () => {
      const result = ellipse(50, 50, 100, 80, makeOptions({ roughness: 0 }));
      expect(result.ops.length).toBeGreaterThan(0);
    });
  });
});
