import { describe, expect, it } from "vitest";
import { shouldUsePoster } from "@/lib/scene/capability";

const capable = { reducedMotion: false, webgl2: true, saveData: false, deviceMemory: 8, cores: 8 };

describe("shouldUsePoster", () => {
  it("runs the 3D scene on a capable device", () => {
    expect(shouldUsePoster(capable)).toBe(false);
    expect(shouldUsePoster({ ...capable, deviceMemory: undefined, cores: undefined })).toBe(false);
  });

  it.each([
    ["reduced motion", { reducedMotion: true }],
    ["no WebGL2", { webgl2: false }],
    ["save-data", { saveData: true }],
    ["2 GB memory", { deviceMemory: 2 }],
    ["2 cores", { cores: 2 }],
    ["a lost context", { contextLost: true }],
  ])("keeps the poster with %s", (_, over) => {
    expect(shouldUsePoster({ ...capable, ...over })).toBe(true);
  });
});
