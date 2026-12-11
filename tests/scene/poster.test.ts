import { parse } from "node-html-parser";
import { describe, expect, it } from "vitest";
import { renderPoster } from "@/lib/scene/poster";

describe("renderPoster", () => {
  const svg = renderPoster({ width: 1200, height: 800 });

  it("is one inline svg with the right viewBox, decorative only", () => {
    const root = parse(svg);
    const els = root.querySelectorAll("svg");
    expect(els).toHaveLength(1);
    expect(els[0].getAttribute("viewBox")).toBe("0 0 1200 800");
    expect(els[0].getAttribute("aria-hidden")).toBe("true");
    expect(els[0].getAttribute("stroke")).toBe("currentColor");
    expect(els[0].getAttribute("fill")).toBe("none");
  });

  it("draws the beat-1 city in at least six lines", () => {
    expect(parse(svg).querySelectorAll("polyline, path").length).toBeGreaterThanOrEqual(6);
  });

  it("contains no NaN and is deterministic", () => {
    expect(svg).not.toMatch(/NaN|Infinity/);
    expect(renderPoster({ width: 1200, height: 800 })).toBe(svg);
  });

  it("leaves out the later beats", () => {
    expect(svg).not.toContain('data-id="traveller"');
    expect(svg).not.toContain('data-id="bed"');
  });
});

describe("renderPoster on a portrait canvas", () => {
  it("uses the portrait pose and leaves out the detail objects", () => {
    const svg = renderPoster({ width: 390, height: 560 });
    expect(svg).toContain('data-id="nk-building"');
    expect(svg).not.toContain('data-id="neighbours"');
    expect(svg).not.toBe(renderPoster({ width: 390, height: 560, pose: undefined, detail: true }));
  });
});
