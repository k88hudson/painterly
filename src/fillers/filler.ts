import type { ResolvedOptions } from "../core";
import type { PatternFiller, RenderHelper } from "./filler-interface";
import { HachureFiller } from "./hachure-filler";
import { ZigZagFiller } from "./zigzag-filler";
import { HatchFiller } from "./hatch-filler";
import { DotFiller } from "./dot-filler";
import { DashedFiller } from "./dashed-filler";
import { ZigZagLineFiller } from "./zigzag-line-filler";

const fillers: Record<string, PatternFiller> = {};

export function getFiller(
  o: ResolvedOptions,
  helper: RenderHelper,
): PatternFiller {
  let fillerName = o.fillStyle || "hachure";
  if (!fillers[fillerName]) {
    switch (fillerName) {
      case "zigzag":
        fillers[fillerName] = new ZigZagFiller(helper);
        break;
      case "cross-hatch":
        fillers[fillerName] = new HatchFiller(helper);
        break;
      case "dots":
        fillers[fillerName] = new DotFiller(helper);
        break;
      case "dashed":
        fillers[fillerName] = new DashedFiller(helper);
        break;
      case "zigzag-line":
        fillers[fillerName] = new ZigZagLineFiller(helper);
        break;
      case "hachure":
      default:
        fillerName = "hachure";
        fillers[fillerName] = new HachureFiller(helper);
        break;
    }
  }
  return fillers[fillerName]!;
}
