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
