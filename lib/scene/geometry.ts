/**
 * The home page's line scene: a traveller arrives at NK Hostel and checks in (spec:
 * docs/superpowers/specs/2026-12-11-line-scene-checkin-design.md).
 *
 * Plain data, no three.js: the server projects it into the SVG poster (lib/scene/poster.ts) and the
 * browser builds three.js lines from it. Units are metres; the NK building stands on the origin,
 * x runs along Nanjing E. Rd, y is up, +z faces the street (towards the poster camera).
 * It is an illustration in the logo's manner, not a survey: river and bridge to the left, the
 * building in the middle, Taipei 101 to the right, a cloud above.
 */

export type Vec3 = [number, number, number];

export type SceneObject = {
  id: string;
  /** The story beat in which the object is drawn in (1 city, 2 arrival, 3 5F, 4 room, 5 lights). */
  beat: 1 | 2 | 3 | 4 | 5;
  /** "lamp" objects switch to the lamp colour when lit (timeline `lampsOn`). */
  kind: "line" | "lamp";
  /** Polylines, each two or more points. */
  lines: Vec3[][];
  /** Decoration left out on small screens. */
  detail?: boolean;
};

export type CameraPose = { position: Vec3; target: Vec3; fov: number };

/** Floor height and the floors used by the story. */
export const FLOOR = 3.2;
export const BUILDING = { w: 16, d: 14, floors: 14 } as const;
const H = BUILDING.floors * FLOOR;
const FRONT = BUILDING.d / 2; // z of the street facade

/** The poster's view (beat 1): the logo's composition, seen from across Nanjing E. Rd. */
export const POSTER_POSE: CameraPose = { position: [-30, 26, 120], target: [-26, 44, -60], fov: 42 };
/** Portrait screens: the building and 101 side by side, looking up from the street. */
export const POSTER_POSE_PORTRAIT: CameraPose = { position: [0, 14, 90], target: [50, 46, -300], fov: 56 };
/** The poster pose for a canvas aspect ratio (width / height). */
export function posterPose(aspect: number): CameraPose {
  return aspect < 1 ? POSTER_POSE_PORTRAIT : POSTER_POSE;
}

// ---------- helpers ----------

/** The 12 edges of an axis-aligned box as four polylines (bottom loop, top loop, two verticals pairs). */
function box(cx: number, cz: number, w: number, d: number, h: number, y0 = 0): Vec3[][] {
  const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, y1 = y0 + h;
  const loop = (y: number): Vec3[] => [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [x0, y, z0]];
  return [loop(y0), loop(y1), [[x0, y0, z1], [x0, y1, z1]], [[x1, y0, z1], [x1, y1, z1]], [[x0, y0, z0], [x0, y1, z0]], [[x1, y0, z0], [x1, y1, z0]]];
}

/** A rectangle in the plane z = const. */
function rectZ(x0: number, y0: number, x1: number, y1: number, z: number): Vec3[] {
  return [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [x0, y0, z]];
}

/** Points along f(t), t in [0, 1]. */
function sample(n: number, f: (t: number) => Vec3): Vec3[] {
  return Array.from({ length: n + 1 }, (_, i) => f(i / n));
}

function circleZ(cx: number, cy: number, z: number, r: number, n = 16): Vec3[] {
  return sample(n, (t) => [cx + r * Math.cos(t * Math.PI * 2), cy + r * Math.sin(t * Math.PI * 2), z]);
}

const r2 = (v: number) => Math.round(v * 100) / 100;
const round = (lines: Vec3[][]): Vec3[][] => lines.map((l) => l.map(([x, y, z]) => [r2(x), r2(y), r2(z)] as Vec3));

// ---------- beat 1: the city ----------

const RIVER_Z = -150;
const river: Vec3[][] = [
  sample(24, (t) => [-260 + 420 * t, 0, RIVER_Z + 8 * Math.sin(t * 5)]),
  sample(24, (t) => [-260 + 420 * t, 0, RIVER_Z - 34 + 8 * Math.sin(t * 5 + 0.6)]),
];

/** The Rainbow Bridge: a red-steel arch over the river; here one arch, deck and hangers. */
const BR = { x0: -190, x1: -80, z: RIVER_Z - 17, deck: 7, rise: 34 };
const arch = (t: number): Vec3 => [BR.x0 + (BR.x1 - BR.x0) * t, BR.deck + BR.rise * Math.sin(Math.PI * t), BR.z];
const rainbowBridge: Vec3[][] = [
  sample(32, arch),
  [[BR.x0 - 30, BR.deck - 2, BR.z], [BR.x0, BR.deck, BR.z], [BR.x1, BR.deck, BR.z], [BR.x1 + 30, BR.deck - 2, BR.z]],
  ...Array.from({ length: 9 }, (_, i) => {
    const t = (i + 1) / 10;
    const top = arch(t);
    return [[top[0], BR.deck, BR.z], top] as Vec3[];
  }),
];

/** Taipei 101: podium, eight flared sections, crown and spire (compressed scale, far behind). */
const T = { x: 300, z: -560 };
const taipei101: Vec3[][] = (() => {
  const lines: Vec3[][] = [...box(T.x, T.z, 44, 44, 26)];
  const sec = 24;
  let y = 26 + 40; // shaft up to the first section
  lines.push([[T.x - 16, 26, T.z + 16], [T.x - 15, y, T.z + 16]], [[T.x + 16, 26, T.z + 16], [T.x + 15, y, T.z + 16]]);
  for (let i = 0; i < 8; i++) {
    // each section flares outwards as it rises, like the real tower's stacked pagoda boxes
    lines.push(
      [[T.x - 15, y, T.z + 16], [T.x + 15, y, T.z + 16]],
      [[T.x - 15, y, T.z + 16], [T.x - 19, y + sec, T.z + 16]],
      [[T.x + 15, y, T.z + 16], [T.x + 19, y + sec, T.z + 16]],
      [[T.x - 19, y + sec, T.z + 16], [T.x + 19, y + sec, T.z + 16]],
    );
    y += sec;
  }
  lines.push(rectZ(T.x - 9, y, T.x + 9, y + 18, T.z + 16), [[T.x, y + 18, T.z + 16], [T.x, y + 60, T.z + 16]]);
  return lines;
})();

/** The NK building: the block, its floor lines and a window grid on the street facade. */
const nkBuilding: Vec3[][] = (() => {
  const { w, d, floors } = BUILDING;
  const lines = box(0, 0, w, d, H);
  for (let f = 1; f < floors; f++) lines.push([[-w / 2, f * FLOOR, FRONT], [w / 2, f * FLOOR, FRONT]]);
  for (const x of [-w / 2 + w / 3, -w / 2 + (2 * w) / 3]) lines.push([[x, FLOOR, FRONT], [x, H, FRONT]]);
  lines.push(rectZ(-2.2, 0, 2.2, 2.6, FRONT)); // the street door
  lines.push([[-w / 2 - 1, H, FRONT + 1], [w / 2 + 1, H, FRONT + 1]]); // roof terrace rail (14F)
  return lines;
})();

/** Neighbouring blocks so the building sits in a street, not alone. */
const neighbours: Vec3[][] = [...box(-24, -2, 16, 14, 17), ...box(22, -3, 12, 16, 24), ...box(-46, -5, 18, 12, 11)];

const cloud: Vec3[][] = [
  sample(40, (t) => {
    const x = -60 + 46 * t;
    const bumps = Math.abs(Math.sin(t * Math.PI * 3)) * 6 + Math.sin(t * Math.PI) * 4;
    return [x, 92 + bumps, -90];
  }),
  [[-60, 92, -90], [-14, 92, -90]],
];

const street: Vec3[][] = [
  [[-140, 0, FRONT + 6], [140, 0, FRONT + 6]],
  [[-140, 0, FRONT + 26], [140, 0, FRONT + 26]],
  ...Array.from({ length: 12 }, (_, i) => [[-130 + i * 22, 0, FRONT + 16], [-122 + i * 22, 0, FRONT + 16]] as Vec3[]),
];

// ---------- beat 2: arrival ----------

const MRT = { x: -78, z: FRONT + 4 };
const mrtExit: Vec3[][] = [
  ...box(MRT.x, MRT.z, 6, 3, 3),
  [[MRT.x - 3.5, 3.4, MRT.z - 2], [MRT.x + 3.5, 3.4, MRT.z - 2], [MRT.x + 3.5, 3.4, MRT.z + 2], [MRT.x - 3.5, 3.4, MRT.z + 2], [MRT.x - 3.5, 3.4, MRT.z - 2]],
  [[MRT.x + 4.5, 0, MRT.z + 2], [MRT.x + 4.5, 4.6, MRT.z + 2]],
  rectZ(MRT.x + 3.6, 4.6, MRT.x + 5.4, 6, MRT.z + 2), // the exit 4 sign
];

/** The traveller at the start of the walk (by the MRT exit); the timeline moves it along the street. */
export const TRAVELLER_START: Vec3 = [MRT.x + 8, 0, FRONT + 4];
export const TRAVELLER_END: Vec3 = [0, 0, FRONT + 1.2];
const [tx, , tz] = TRAVELLER_START;
const traveller: Vec3[][] = [
  circleZ(tx, 1.6, tz, 0.13, 12),
  [[tx, 1.47, tz], [tx, 0.9, tz]],
  [[tx - 0.22, 1.05, tz], [tx, 1.35, tz], [tx + 0.3, 0.95, tz]],
  [[tx - 0.15, 0, tz], [tx, 0.9, tz], [tx + 0.18, 0, tz]],
];
const suitcase: Vec3[][] = [
  ...box(tx + 0.55, tz, 0.4, 0.24, 0.6, 0.06),
  [[tx + 0.42, 0.66, tz], [tx + 0.36, 0.95, tz]],
  circleZ(tx + 0.42, 0.04, tz + 0.12, 0.04, 8),
  circleZ(tx + 0.68, 0.04, tz + 0.12, 0.04, 8),
];

// ---------- beat 3: 5F ----------

export const F5 = 4 * FLOOR; // floor level of 5F
const lift: Vec3[][] = [rectZ(4.2, 0.2, 6.6, 2.8, FRONT + 0.05), [[5.4, 0.2, FRONT + 0.05], [5.4, 2.8, FRONT + 0.05]]];
const windowF5: Vec3[][] = [rectZ(-BUILDING.w / 2 + 0.4, F5 + 0.6, BUILDING.w / 2 - 0.4, F5 + 2.6, FRONT + 0.02)];
const frontDesk: Vec3[][] = [...box(-2, 1, 5, 1.2, 1.1, F5), rectZ(-4.5, F5 + 1.1, 0.5, F5 + 1.25, 1.6)];
const deskLamp: Vec3[][] = [
  [[-3.6, F5 + 1.1, 1], [-3.6, F5 + 1.55, 1]],
  [[-3.85, F5 + 1.55, 1], [-3.35, F5 + 1.55, 1], [-3.48, F5 + 1.8, 1], [-3.72, F5 + 1.8, 1], [-3.85, F5 + 1.55, 1]],
];

// ---------- beat 4: a room ----------

export const RF = 9 * FLOOR; // a guest room on 10F, front corner
const room: Vec3[][] = [...box(-3.5, 3.5, 7, 7, FLOOR - 0.3, RF), rectZ(-6, RF + 0.9, -1, RF + 2.5, FRONT - 0.05)];
const bed: Vec3[][] = [
  ...box(-3.5, 2.6, 3.2, 2.1, 0.5, RF),
  rectZ(-5, RF + 0.5, -2, RF + 1.3, 1.55), // headboard
  [[-4.8, RF + 0.62, 2], [-3.7, RF + 0.62, 2]],
  [[-3.3, RF + 0.62, 2], [-2.2, RF + 0.62, 2]],
];
const bedLamp: Vec3[][] = [
  [[-0.9, RF, 1.6], [-0.9, RF + 0.6, 1.6], [-0.9, RF + 1.0, 1.6]],
  [[-1.15, RF + 1.0, 1.6], [-0.65, RF + 1.0, 1.6], [-0.78, RF + 1.3, 1.6], [-1.02, RF + 1.3, 1.6], [-1.15, RF + 1.0, 1.6]],
];

// ---------- beat 5: the lit building ----------

const litWindows: Vec3[][] = [2, 6, 9, 11].map((f) => rectZ(-BUILDING.w / 2 + 0.8, f * FLOOR + 0.8, -BUILDING.w / 2 + 4.6, f * FLOOR + 2.4, FRONT + 0.02));

export const SCENE: SceneObject[] = [
  { id: "river", beat: 1, kind: "line", lines: round(river) },
  { id: "rainbow-bridge", beat: 1, kind: "line", lines: round(rainbowBridge) },
  { id: "taipei-101", beat: 1, kind: "line", lines: round(taipei101) },
  { id: "neighbours", beat: 1, kind: "line", lines: round(neighbours), detail: true },
  { id: "nk-building", beat: 1, kind: "line", lines: round(nkBuilding) },
  { id: "cloud", beat: 1, kind: "line", lines: round(cloud) },
  { id: "street", beat: 1, kind: "line", lines: round(street), detail: true },
  { id: "mrt-exit", beat: 2, kind: "line", lines: round(mrtExit) },
  { id: "traveller", beat: 2, kind: "line", lines: round(traveller) },
  { id: "suitcase", beat: 2, kind: "line", lines: round(suitcase) },
  { id: "lift", beat: 3, kind: "line", lines: round(lift) },
  { id: "window-5f", beat: 3, kind: "lamp", lines: round(windowF5) },
  { id: "front-desk", beat: 3, kind: "line", lines: round(frontDesk) },
  { id: "desk-lamp", beat: 3, kind: "lamp", lines: round(deskLamp) },
  { id: "room", beat: 4, kind: "line", lines: round(room) },
  { id: "bed", beat: 4, kind: "line", lines: round(bed) },
  { id: "bed-lamp", beat: 4, kind: "lamp", lines: round(bedLamp) },
  { id: "lit-windows", beat: 5, kind: "lamp", lines: round(litWindows) },
];
