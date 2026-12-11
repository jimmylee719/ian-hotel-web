import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { findSceneChunk, SCENE_BUDGET_BYTES, sceneChunks } from "@/scripts/check-scene-budget";

function fixture(files: Record<string, string>): string {
  const dir = mkdtempSync(path.join(tmpdir(), "scene-budget-"));
  for (const [name, body] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    writeFileSync(path.join(dir, name), body);
  }
  return dir;
}

describe("findSceneChunk", () => {
  it("finds the client chunk that carries the WebGL renderer and measures it gzipped", () => {
    const dir = fixture({ "a/app.js": "console.log(1)", "b/x.js": "class WebGLRenderer{}" + "x".repeat(1000) });
    const hit = findSceneChunk(dir);
    expect(hit?.file).toMatch(/x\.js$/);
    expect(hit!.gzipBytes).toBeGreaterThan(0);
    expect(hit!.gzipBytes).toBeLessThan(SCENE_BUDGET_BYTES);
  });

  it("returns null when no chunk carries it", () => {
    expect(findSceneChunk(fixture({ "a.js": "1" }))).toBeNull();
  });

  it("budget is 180 KB", () => {
    expect(SCENE_BUDGET_BYTES).toBe(180 * 1024);
  });
});

describe("sceneChunks", () => {
  it("sums every chunk carrying three.js or the line scene, not only the largest", () => {
    const dir = fixture({
      "a/core.js": "class BufferGeometry{}" + "a".repeat(400),
      "b/render.js": "class WebGLRenderer{}" + "b".repeat(400),
      "c/lines.js": "LineSegmentsGeometry" + "c".repeat(400),
      "d/app.js": "console.log(1)",
    });
    const hit = sceneChunks(dir);
    expect(hit.files.map((f) => path.basename(f)).sort()).toEqual(["core.js", "lines.js", "render.js"]);
    expect(hit.gzipBytes).toBeGreaterThan(findSceneChunk(dir)!.gzipBytes);
  });
});
