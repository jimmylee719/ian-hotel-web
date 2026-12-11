import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrastRatio, hue } from "@/lib/design/contrast";

const css = readFileSync("app/globals.css", "utf8");
const root = css.slice(css.indexOf(":root {"), css.indexOf("}", css.indexOf(":root {")));
function token(name: string): string {
  const m = root.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{3,6})\\s*;`));
  if (!m) throw new Error(`token --${name} missing from :root`);
  return m[1];
}

describe("brand blue tokens", () => {
  it("uses the logo blue as the brand colour", () => {
    expect(token("color-brand").toLowerCase()).toBe("#5d89b4");
  });

  it("keeps the accent in the brand's hue family", () => {
    const d = Math.abs(hue(token("color-accent")) - hue("#5d89b4"));
    expect(Math.min(d, 360 - d)).toBeLessThanOrEqual(12);
  });

  const text: [string, string][] = [
    ["color-ink", "color-paper"],
    ["color-muted-text", "color-paper"],
    ["color-muted-text", "color-surface"],
    ["color-accent", "color-paper"],
    ["color-on-accent", "color-accent"],
    ["color-accent-hover", "color-paper"],
    ["color-on-ink", "color-ink"],
    ["color-on-ink-muted", "color-ink"],
    ["color-on-ink-muted", "color-ink-surface"],
    ["color-on-ink-accent", "color-ink"],
    ["color-on-ink-accent", "color-ink-surface"],
  ];
  it.each(text)("%s on %s is at least 4.5:1", (fg, bg) => {
    expect(contrastRatio(token(fg), token(bg))).toBeGreaterThanOrEqual(4.5);
  });

  const large: [string, string][] = [
    ["color-muted", "color-paper"],
    ["color-brand", "color-paper"],
  ];
  it.each(large)("%s on %s is at least 3:1", (fg, bg) => {
    expect(contrastRatio(token(fg), token(bg))).toBeGreaterThanOrEqual(3);
  });

  it("retires gold from the public site", () => {
    for (const f of ["app/globals.css", "app/site.css", "app/booking.css"]) {
      expect(readFileSync(f, "utf8"), f).not.toMatch(/--color-gold/);
    }
  });
});

describe("contrastRatio", () => {
  it("matches WCAG reference values", () => {
    expect(contrastRatio("#000", "#fff")).toBeCloseTo(21, 1);
    expect(contrastRatio("#777777", "#ffffff")).toBeCloseTo(4.48, 2);
  });
});
