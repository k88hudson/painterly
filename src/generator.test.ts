import { describe, it, expect } from "vitest";
import { generator, newSeed } from "./index";
import type { RoughGenerator } from "./generator";

describe("generator", () => {
  it("generates a new seed", () => {
    const seed = newSeed();
    expect(typeof seed).toBe("number");
  });

  it.each([
    ["line", (gen: RoughGenerator) => gen.line(0, 0, 100, 100)],
    ["rectangle", (gen: RoughGenerator) => gen.rectangle(0, 0, 100, 100)],
    ["ellipse", (gen: RoughGenerator) => gen.ellipse(50, 50, 100, 80)],
    ["circle", (gen: RoughGenerator) => gen.circle(50, 50, 100)],
    ["linearPath", (gen: RoughGenerator) => gen.linearPath([[0, 0], [50, 50], [100, 0]])],
    ["polygon", (gen: RoughGenerator) => gen.polygon([[0, 0], [100, 0], [100, 100], [0, 100]])],
    ["path", (gen: RoughGenerator) => gen.path("M 10 80 C 40 10, 65 10, 95 80 S 150 150, 180 80")],
  ])("draws a %s with non-empty opsets", (_name, draw) => {
    const gen = generator();
    const drawable = draw(gen);
    expect(drawable.sets.length).toBeGreaterThan(0);
  });

  it("line produces move and curve ops", () => {
    const gen = generator();
    const drawable = gen.line(0, 0, 100, 100, { seed: 1 });
    const ops = drawable.sets[0]!.ops;
    expect(ops[0]!.op).toBe("move");
    expect(ops.some((o) => o.op === "bcurveTo")).toBe(true);
  });

  it("filled rectangle produces a fill opset", () => {
    const gen = generator();
    const drawable = gen.rectangle(0, 0, 100, 100, { seed: 1, fill: "red" });
    expect(drawable.sets.some((s) => s.type === "fillSketch" || s.type === "fillPath")).toBe(true);
  });

  it("produces deterministic output with a seed", () => {
    const gen = generator();
    const opts = { seed: 42 };
    const d1 = gen.line(0, 0, 100, 100, opts);
    const d2 = gen.line(0, 0, 100, 100, opts);
    expect(d1.sets).toEqual(d2.sets);
  });
});

// Snapshot tests matching the visual fixture shapes.
// These catch any change to the deterministic Op output without
// relying on pixel-level screenshot comparison.
describe("generator snapshots", () => {
  const gen = generator();
  const opts = { seed: 42 };

  it.each([
    ["line", () => gen.line(10, 10, 150, 110, opts)],
    ["rectangle", () => gen.rectangle(10, 10, 140, 100, opts)],
    ["ellipse", () => gen.ellipse(80, 60, 140, 90, opts)],
    ["circle", () => gen.circle(80, 60, 100, opts)],
    ["arc", () => gen.arc(80, 60, 140, 90, 0, Math.PI * 1.5, false, opts)],
    ["polygon", () => gen.polygon([[80, 10], [150, 50], [130, 110], [30, 110], [10, 50]], opts)],
    ["curve", () => gen.curve([[15, 95], [50, 20], [110, 20], [145, 95]], opts)],
    ["path", () => gen.path("M10 60 C 40 10, 65 10, 95 60 S 150 110, 150 60", opts)],
  ] as const)("%s matches snapshot", (_name, draw) => {
    expect(draw().sets).toMatchSnapshot();
  });

  it.each([
    "hachure", "cross-hatch", "zigzag", "dots", "dashed", "solid",
  ] as const)("fill style %s matches snapshot", (fillStyle) => {
    const d = gen.rectangle(10, 10, 140, 100, { ...opts, fill: "#7cb3e0", fillStyle });
    expect(d.sets).toMatchSnapshot();
  });

  it.each([
    ["thick stroke", () => gen.rectangle(10, 10, 140, 100, { ...opts, strokeWidth: 4, roughness: 2 })],
    ["colored fill", () => gen.circle(80, 60, 100, { ...opts, fill: "#e07c7c", stroke: "#333", fillStyle: "hachure" })],
    ["low roughness", () => gen.ellipse(80, 60, 140, 90, { ...opts, roughness: 0.3, fill: "#7ce0a0" })],
    ["high roughness", () => gen.ellipse(80, 60, 140, 90, { ...opts, roughness: 3, fill: "#e0c87c", fillStyle: "cross-hatch" })],
  ] as const)("styled %s matches snapshot", (_name, draw) => {
    expect(draw().sets).toMatchSnapshot();
  });
});
