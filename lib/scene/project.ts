import type { CameraPose, Vec3 } from "./geometry";

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: Vec3): Vec3 => {
  const l = Math.hypot(a[0], a[1], a[2]);
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** The near plane: points closer than this (or behind the camera) are dropped. */
const NEAR = 0.5;

/**
 * Perspective projection of a polyline into canvas pixels (origin top-left, y down), matching a
 * three.js PerspectiveCamera looking from `pose.position` at `pose.target` with vertical `pose.fov`.
 * Points behind the near plane are dropped.
 */
export function projectPolyline(points: Vec3[], pose: CameraPose, width: number, height: number): [number, number][] {
  const forward = norm(sub(pose.target, pose.position));
  const right = norm(cross(forward, [0, 1, 0]));
  const up = cross(right, forward);
  const f = 1 / Math.tan(((pose.fov * Math.PI) / 180) / 2);
  const aspect = width / height;
  const out: [number, number][] = [];
  for (const p of points) {
    const v = sub(p, pose.position);
    const z = dot(v, forward);
    if (z < NEAR) continue;
    const x = (dot(v, right) * f) / (z * aspect);
    const y = (dot(v, up) * f) / z;
    out.push([((x + 1) / 2) * width, ((1 - y) / 2) * height]);
  }
  return out;
}

/** The aspect each pose was composed for (the posters): wide 1440 x 800, portrait 390 x 400. */
const WIDE_ASPECT = 1440 / 800;
const TALL_ASPECT = 390 / 400;

/**
 * The vertical field of view that keeps a pose's horizontal framing on a canvas taller than the one it
 * was composed for (a taller canvas shows more sky and street instead of cropping the sides).
 */
export function fitFov(fov: number, aspect: number): number {
  const design = aspect < 1 ? TALL_ASPECT : WIDE_ASPECT;
  if (aspect >= design) return fov;
  const half = (fov * Math.PI) / 360;
  return (Math.atan(Math.tan(half) * (design / aspect)) * 360) / Math.PI;
}
