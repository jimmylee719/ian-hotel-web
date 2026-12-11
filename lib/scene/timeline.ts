import { type CameraPose, F5, posterPose, RF, SCENE, TRAVELLER_END, TRAVELLER_START, type Vec3 } from "./geometry";

/** What the scene looks like at one scroll position. */
export type SceneState = {
  pose: CameraPose;
  /** How much of each object is drawn, 0..1, by object id. */
  draw: Record<string, number>;
  /** Moves applied to whole objects (the walking traveller, the rising lift), by object id. */
  offsets: Record<string, Vec3>;
  /** Opacity by object id, 0..1: the city fades while the camera is inside the building. */
  opacity: Record<string, number>;
  /** Lamp objects that are lit. */
  lampsOn: string[];
  /** The caption on show: 0 the tagline, 1 arrival, 2 5F, 3 room, 4 the light left on. */
  caption: 0 | 1 | 2 | 3 | 4;
};

/** Scroll windows of beats 2–5 (beat 1, the city, is drawn from the start). */
const BEATS: Record<2 | 3 | 4 | 5, [number, number]> = { 2: [0.15, 0.4], 3: [0.4, 0.6], 4: [0.6, 0.8], 5: [0.8, 1] };
/** Progress at which each lamp switches on. */
const LAMPS: Record<string, number> = { "window-5f": 0.47, "desk-lamp": 0.55, "bed-lamp": 0.74, "lit-windows": 0.88 };

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (t: number) => t * t * (3 - 2 * t);
const ramp = (p: number, a: number, b: number) => smooth(clamp01((p - a) / (b - a)));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mix3 = (a: Vec3, b: Vec3, t: number): Vec3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const r = (v: number) => Math.round(v * 1e4) / 1e4;
const r3 = (v: Vec3): Vec3 => [r(v[0]), r(v[1]), r(v[2])];

/** Objects outside the building, hidden while the camera is inside. */
const CITY = new Set(["river", "rainbow-bridge", "taipei-101", "neighbours", "cloud", "street", "mrt-exit"]);
/** Where the traveller stands (feet) at the front desk on 5F and by the bed. */
const AT_DESK: Vec3 = [-2, F5, 2.8];
const IN_ROOM: Vec3 = [-1.2, RF, 4.5];

const sub3 = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add3 = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

/** The traveller's feet on the walk from the MRT exit to the door. */
function walkPos(p: number): Vec3 {
  return mix3(TRAVELLER_START, TRAVELLER_END, ramp(p, 0.18, 0.38));
}

/** The street camera: a little behind and beside the traveller, looking ahead along the road. */
function follow(p: number): CameraPose {
  const t = walkPos(p);
  return { position: add3(t, [-7, 2.4, 11]), target: add3(t, [3, 1.2, -1]), fov: 45 };
}

type Key = [number, CameraPose | "follow"];

/** The camera's path: [progress, pose] keys, eased between neighbours; "follow" tracks the traveller. */
function cameraKeys(aspect: number): Key[] {
  const start = posterPose(aspect);
  const end: CameraPose = { ...start, position: [start.position[0], start.position[1] + 6, start.position[2] + 40] };
  const desk: CameraPose = { position: [1, F5 + 2.2, 13], target: [-2, F5 + 0.9, 1], fov: 50 };
  const room: CameraPose = { position: [1.5, RF + 2.2, 12], target: [-3, RF + 0.6, 2.5], fov: 52 };
  return [
    [0, start],
    [0.12, start],
    [0.2, "follow"],
    [0.38, "follow"],
    [0.46, desk],
    [0.56, desk],
    [0.66, room],
    [0.76, room],
    [0.92, end],
    [1, end],
  ];
}

function poseAt(p: number, aspect: number): CameraPose {
  const keys = cameraKeys(aspect);
  let i = 0;
  while (i < keys.length - 2 && p > keys[i + 1][0]) i++;
  const [p0, ka] = keys[i];
  const [p1, kb] = keys[i + 1];
  if (ka === "follow" && kb === "follow") return follow(p);
  const a = ka === "follow" ? follow(p0) : ka;
  const b = kb === "follow" ? follow(p1) : kb;
  if (p <= p0) return a;
  const t = smooth(clamp01((p - p0) / (p1 - p0)));
  if (t === 0) return a;
  if (t === 1) return b;
  return { position: r3(mix3(a.position, b.position, t)), target: r3(mix3(a.target, b.target, t)), fov: r(mix(a.fov, b.fov, t)) };
}

/** The traveller: walking (beat 2), then at the front desk (beat 3), then in the room (beats 4–5). */
function traveller(p: number): { offset: Vec3; opacity: number } {
  if (p < 0.44) return { offset: sub3(walkPos(p), TRAVELLER_START), opacity: 1 - ramp(p, 0.41, 0.44) };
  if (p < 0.63) return { offset: sub3(AT_DESK, TRAVELLER_START), opacity: ramp(p, 0.46, 0.49) * (1 - ramp(p, 0.6, 0.63)) };
  return { offset: sub3(IN_ROOM, TRAVELLER_START), opacity: ramp(p, 0.66, 0.69) };
}

/**
 * The scene at scroll progress `progress` (clamped to 0..1) on a canvas of the given aspect
 * (width / height). Pure: the same input gives the same state, so a reload mid-page shows the right beat.
 */
export function timelineAt(progress: number, aspect = 16 / 9): SceneState {
  const p = clamp01(Number.isFinite(progress) ? progress : 0);

  const draw: Record<string, number> = {};
  for (const o of SCENE) {
    if (o.beat === 1) draw[o.id] = 1;
    else {
      const [a, b] = BEATS[o.beat];
      draw[o.id] = r(ramp(p, a, a + 0.4 * (b - a)));
    }
  }

  const inside = ramp(p, 0.4, 0.46) * (1 - ramp(p, 0.8, 0.9));
  const walker = traveller(p);
  const opacity: Record<string, number> = {};
  for (const o of SCENE) {
    if (CITY.has(o.id)) opacity[o.id] = r(1 - inside);
    else if (o.id === "nk-building") opacity[o.id] = r(1 - 0.78 * inside);
    else if (o.id === "traveller" || o.id === "suitcase") opacity[o.id] = r(walker.opacity);
    else opacity[o.id] = 1;
  }

  const step = r3(walker.offset);
  const offsets: Record<string, Vec3> = { traveller: step, suitcase: step, lift: [0, r(F5 * ramp(p, 0.42, 0.52)), 0] };

  const lampsOn = Object.entries(LAMPS)
    .filter(([, at]) => p >= at)
    .map(([id]) => id);

  const caption = (p < 0.15 ? 0 : p < 0.4 ? 1 : p < 0.6 ? 2 : p < 0.8 ? 3 : 4) as SceneState["caption"];

  return { pose: poseAt(p, aspect), draw, offsets, opacity, lampsOn, caption };
}
