import { describe, it, expect } from "vitest";
import { generator, newSeed } from "../src/index";

describe("generator", () => {
  it("creates a generator", () => {
    const gen = generator();
    expect(gen).toBeDefined();
  });

  it("generates a new seed", () => {
    const seed = newSeed();
    expect(typeof seed).toBe("number");
  });

  it("draws a line", () => {
    const gen = generator();
    const drawable = gen.line(0, 0, 100, 100);
    expect(drawable).toBeDefined();
    expect(drawable.sets.length).toBeGreaterThan(0);
  });

  it("draws a rectangle", () => {
    const gen = generator();
    const drawable = gen.rectangle(0, 0, 100, 100);
    expect(drawable).toBeDefined();
    expect(drawable.sets.length).toBeGreaterThan(0);
  });

  it("draws an ellipse", () => {
    const gen = generator();
    const drawable = gen.ellipse(50, 50, 100, 80);
    expect(drawable).toBeDefined();
    expect(drawable.sets.length).toBeGreaterThan(0);
  });

  it("draws a circle", () => {
    const gen = generator();
    const drawable = gen.circle(50, 50, 100);
    expect(drawable).toBeDefined();
    expect(drawable.sets.length).toBeGreaterThan(0);
  });

  it("draws a linear path", () => {
    const gen = generator();
    const drawable = gen.linearPath([[0, 0], [50, 50], [100, 0]]);
    expect(drawable).toBeDefined();
    expect(drawable.sets.length).toBeGreaterThan(0);
  });

  it("draws a polygon", () => {
    const gen = generator();
    const drawable = gen.polygon([[0, 0], [100, 0], [100, 100], [0, 100]]);
    expect(drawable).toBeDefined();
    expect(drawable.sets.length).toBeGreaterThan(0);
  });

  it("draws an SVG path", () => {
    const gen = generator();
    const drawable = gen.path("M 10 80 C 40 10, 65 10, 95 80 S 150 150, 180 80");
    expect(drawable).toBeDefined();
    expect(drawable.sets.length).toBeGreaterThan(0);
  });

  it("produces deterministic output with a seed", () => {
    const gen = generator();
    const opts = { seed: 42 };
    const d1 = gen.line(0, 0, 100, 100, opts);
    const d2 = gen.line(0, 0, 100, 100, opts);
    expect(d1.sets).toEqual(d2.sets);
  });
});
