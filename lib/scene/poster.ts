import { type CameraPose, posterPose, SCENE } from "./geometry";
import { projectPolyline } from "./project";

const n = (v: number) => (Math.round(v * 10) / 10).toString();

/**
 * The scene's first beat as an inline SVG string: the first paint of the home page and the
 * fallback when WebGL is off (reduced motion, low-end devices, lost context). Strokes use
 * `currentColor`, so CSS sets the brand blue.
 */
export function renderPoster({ width, height, pose = posterPose(width / height), detail = width / height >= 1 }: { width: number; height: number; pose?: CameraPose; detail?: boolean }): string {
  const groups = SCENE.filter((o) => o.beat === 1 && (detail || !o.detail)).map((o) => {
    const lines = o.lines
      .map((l) => projectPolyline(l, pose, width, height))
      .filter((pts) => pts.length >= 2)
      .map((pts) => `<polyline points="${pts.map(([x, y]) => `${n(x)},${n(y)}`).join(" ")}"/>`)
      .join("");
    return `<g data-id="${o.id}">${lines}</g>`;
  });
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" fill="none" stroke="currentColor" ` +
    `stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" ` +
    `aria-hidden="true" focusable="false">${groups.join("")}</svg>`
  );
}
