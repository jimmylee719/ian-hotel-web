import { readFileSync } from "node:fs";
import { parse } from "node-html-parser";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LineScene } from "@/components/site/sections/LineScene";

const props = {
  tagline: { first: "旅行", second: "是一種生活的延伸", en: "Travel is an extension of life." },
  captions: { arrive: "A1", desk: "D1", room: "R1", light: "L1" },
  cta: "查詢空房",
  ctaHref: "#inline-booking",
};

describe("LineScene", () => {
  const root = parse(renderToStaticMarkup(createElement(LineScene, props)));
  const section = root.querySelector("section.line-scene")!;

  it("is a section labelled by the tagline h1", () => {
    const h1 = section.querySelector("h1")!;
    expect(h1.text).toBe("旅行是一種生活的延伸");
    expect(section.getAttribute("aria-labelledby")).toBe(h1.id);
  });

  it("lists the four later beats in story order after the tagline, with the call to action", () => {
    const items = section.querySelectorAll("ol.line-scene-captions > li");
    expect(items.map((li) => li.querySelector("p")!.text)).toEqual(["A1", "D1", "R1", "L1"]);
    const cta = items[3].querySelector("a")!;
    expect(cta.text).toBe("查詢空房");
    expect(cta.getAttribute("href")).toBe("#inline-booking");
  });

  it("paints a wide and a tall poster, decorative only, and no image", () => {
    const svgs = section.querySelectorAll(".line-scene-stage svg");
    expect(svgs).toHaveLength(2);
    for (const s of svgs) expect(s.getAttribute("aria-hidden")).toBe("true");
    expect(section.querySelectorAll("img")).toHaveLength(0);
  });

  it("leaves an empty mount for the 3D canvas", () => {
    const mount = section.querySelector("[data-scene-mount]")!;
    expect(mount).toBeTruthy();
    expect(mount.childNodes).toHaveLength(0);
  });
});

describe("line scene styles", () => {
  const css = readFileSync("app/site.css", "utf8");

  it("styles the scene and drops the old hero", () => {
    expect(css).toMatch(/\.line-scene\s*\{/);
    expect(css).not.toMatch(/\.home-hero[\s.{]/);
  });

  it("stacks the captions under the stage on phones, never over it", () => {
    const mobile = css.slice(css.indexOf("/* line-scene: phones"));
    expect(mobile.length).toBeGreaterThan(30);
    const block = mobile.slice(0, mobile.indexOf("\n}\n"));
    expect(block).toMatch(/\.line-scene-captions\s*\{[^}]*position:\s*static/);
  });
});
