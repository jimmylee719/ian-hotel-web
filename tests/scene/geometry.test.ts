import { describe, expect, it } from "vitest";
import { POSTER_POSE, SCENE, type Vec3 } from "@/lib/scene/geometry";
import { fitFov, projectPolyline } from "@/lib/scene/project";

const IDS = ["river", "rainbow-bridge", "taipei-101", "nk-building", "cloud", "mrt-exit", "street", "traveller", "suitcase", "lift", "front-desk", "desk-lamp", "room", "bed", "bed-lamp", "window-5f"];

function centroid(id: string): Vec3 {
  const pts = SCENE.find((o) => o.id === id)!.lines.flat();
  const s = pts.reduce((a, p) => [a[0] + p[0], a[1] + p[1], a[2] + p[2]], [0, 0, 0]);
  return [s[0] / pts.length, s[1] / pts.length, s[2] / pts.length];
}
const dist = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

describe("SCENE", () => {
  it.each(IDS)("has %s", (id) => {
    expect(SCENE.some((o) => o.id === id)).toBe(true);
  });

  it("has unique ids", () => {
    expect(new Set(SCENE.map((o) => o.id)).size).toBe(SCENE.length);
  });

  it("has only finite polylines of two or more points, in beats 1 to 5", () => {
    for (const o of SCENE) {
      expect([1, 2, 3, 4, 5], o.id).toContain(o.beat);
      expect(o.lines.length, o.id).toBeGreaterThan(0);
      for (const line of o.lines) {
        expect(line.length, o.id).toBeGreaterThanOrEqual(2);
        for (const p of line) for (const v of p) expect(Number.isFinite(v), o.id).toBe(true);
      }
    }
  });

  it("puts the NK building in front of Taipei 101 from the poster camera", () => {
    expect(dist(centroid("nk-building"), POSTER_POSE.position)).toBeLessThan(dist(centroid("taipei-101"), POSTER_POSE.position));
  });
});

describe("projectPolyline", () => {
  it("maps the camera target to the canvas centre", () => {
    const [p] = projectPolyline([POSTER_POSE.target], POSTER_POSE, 800, 600);
    expect(p[0]).toBeCloseTo(400, 0);
    expect(p[1]).toBeCloseTo(300, 0);
  });

  it("puts higher points higher on screen", () => {
    const t = POSTER_POSE.target;
    const [lo, hi] = projectPolyline([t, [t[0], t[1] + 10, t[2]]], POSTER_POSE, 800, 600);
    expect(hi[1]).toBeLessThan(lo[1]);
  });
});

describe("fitFov", () => {
  it("keeps the fov on a canvas as wide as the design or wider", () => {
    expect(fitFov(42, 1.8)).toBe(42);
    expect(fitFov(42, 2.4)).toBe(42);
  });
  it("widens the vertical fov on a taller canvas so the horizontal view stays", () => {
    const f = fitFov(42, 1.2);
    const hDesign = Math.atan(Math.tan((42 * Math.PI) / 360) * 1.8);
    const hNow = Math.atan(Math.tan((f * Math.PI) / 360) * 1.2);
    expect(hNow).toBeCloseTo(hDesign, 6);
  });
  it("uses the portrait design below aspect 1", () => {
    expect(fitFov(56, 390 / 400)).toBeCloseTo(56, 6);
    expect(fitFov(56, 0.6)).toBeGreaterThan(56);
  });
});
