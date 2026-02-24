// @ts-nocheck
import type { Config } from "./core";
import { RoughCanvas } from "./canvas";
import { RoughGenerator } from "./generator";
import { RoughSVG } from "./svg";

export function canvas(canvas: HTMLCanvasElement, config?: Config): RoughCanvas {
  return new RoughCanvas(canvas, config);
}

export function svg(svg: SVGSVGElement, config?: Config): RoughSVG {
  return new RoughSVG(svg, config);
}

export function generator(config?: Config): RoughGenerator {
  return new RoughGenerator(config);
}

export function newSeed(): number {
  return RoughGenerator.newSeed();
}
