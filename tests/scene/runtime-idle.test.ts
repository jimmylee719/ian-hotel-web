import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The runtime needs WebGL, so this pins its idle behaviour at the source: it renders only on
// scroll/resize/visibility, never on a timer (a timer kept phones' GPUs busy while nobody scrolled).
describe("scene runtime idle cost", () => {
  const src = readFileSync("lib/scene/runtime.ts", "utf8");
  it("has no render timer", () => {
    expect(src).not.toMatch(/setInterval\(/);
  });
});
