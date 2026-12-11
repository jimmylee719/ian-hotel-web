import { describe, expect, it } from "vitest";
import { F5, POSTER_POSE, POSTER_POSE_PORTRAIT, RF, SCENE, TRAVELLER_START } from "@/lib/scene/geometry";
import { timelineAt } from "@/lib/scene/timeline";

describe("timelineAt", () => {
  it("starts on the poster view with only the city drawn", () => {
    const s = timelineAt(0);
    expect(s.pose).toEqual(POSTER_POSE);
    for (const o of SCENE) expect(s.draw[o.id], o.id).toBe(o.beat === 1 ? 1 : 0);
    expect(s.lampsOn).toEqual([]);
    expect(s.caption).toBe(0);
  });

  it("starts on the portrait poster view on a portrait canvas", () => {
    expect(timelineAt(0, 0.6).pose).toEqual(POSTER_POSE_PORTRAIT);
  });

  it("ends with everything drawn, the lamps lit and the last caption", () => {
    const s = timelineAt(1);
    for (const o of SCENE) expect(s.draw[o.id], o.id).toBe(1);
    expect(s.lampsOn).toEqual(expect.arrayContaining(["desk-lamp", "bed-lamp", "window-5f", "lit-windows"]));
    expect(s.caption).toBe(4);
  });

  it("walks the traveller from the MRT exit to the door", () => {
    const start = timelineAt(0.16).offsets.traveller;
    const end = timelineAt(0.4).offsets.traveller;
    expect(Math.hypot(...start)).toBeLessThan(0.5);
    expect(Math.hypot(...end)).toBeGreaterThan(50);
    expect(timelineAt(0.4).offsets.suitcase).toEqual(end);
  });

  it("moves the caption forward only", () => {
    let last = 0;
    for (let i = 0; i <= 100; i++) {
      const c = timelineAt(i / 100).caption;
      expect(c).toBeGreaterThanOrEqual(last);
      last = c;
    }
  });

  it("clamps progress and is pure", () => {
    expect(timelineAt(-1)).toEqual(timelineAt(0));
    expect(timelineAt(2)).toEqual(timelineAt(1));
    expect(timelineAt(0.53)).toEqual(timelineAt(0.53));
  });

  it("never produces NaN", () => {
    for (let i = 0; i <= 50; i++) {
      const s = timelineAt(i / 50);
      for (const v of [...s.pose.position, ...s.pose.target, s.pose.fov]) expect(Number.isFinite(v)).toBe(true);
    }
  });
});

describe("timelineAt: inside the building", () => {
  const CITY = ["river", "rainbow-bridge", "taipei-101", "neighbours", "cloud", "street", "mrt-exit"];

  it("shows everything fully outside", () => {
    for (const p of [0, 1]) for (const o of SCENE) expect(timelineAt(p).opacity[o.id], `${o.id}@${p}`).toBe(1);
  });

  it("fades the city out and the facade down at the front desk and in the room", () => {
    for (const p of [0.52, 0.7]) {
      const s = timelineAt(p);
      for (const id of CITY) expect(s.opacity[id], `${id}@${p}`).toBe(0);
      expect(s.opacity["nk-building"]).toBeLessThanOrEqual(0.3);
      expect(s.opacity["front-desk"]).toBe(1);
    }
  });

  it("puts the traveller at the front desk on 5F, then in the room", () => {
    const atDesk = timelineAt(0.52);
    expect(atDesk.offsets.traveller[1]).toBeCloseTo(F5, 1);
    expect(atDesk.opacity.traveller).toBe(1);
    const inRoom = timelineAt(0.72);
    expect(inRoom.offsets.traveller[1]).toBeCloseTo(RF, 1);
    expect(inRoom.opacity.traveller).toBe(1);
    expect(timelineAt(1).opacity.traveller).toBe(1);
  });

  it("keeps the camera close to the traveller on the street", () => {
    const s = timelineAt(0.3);
    const t = [TRAVELLER_START[0] + s.offsets.traveller[0], 1, TRAVELLER_START[2] + s.offsets.traveller[2]];
    expect(Math.hypot(s.pose.position[0] - t[0], s.pose.position[2] - t[2])).toBeLessThan(20);
  });
});
