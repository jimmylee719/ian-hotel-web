/**
 * Fails the deploy when the home scene's three.js chunk is over budget (spec: 180 KB gzip).
 * Run after the OpenNext build: `tsx scripts/check-scene-budget.ts [dir]` (default .open-next/assets).
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";

export const SCENE_BUDGET_BYTES = 180 * 1024;
/** A string only three.js's renderer carries. */
const MARKER = "WebGLRenderer";
/** Strings only three.js (core, renderer) or its fat-line addon carry; app chunks never contain them. */
const SCENE_MARKERS = ["WebGLRenderer", "BufferGeometry", "LineSegmentsGeometry", "LineMaterial"];

function* jsFiles(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) yield* jsFiles(p);
    else if (name.endsWith(".js")) yield p;
  }
}

/** The largest .js file under `dir` that carries the three.js renderer, with its gzip size; null if none. */
export function findSceneChunk(dir: string): { file: string; gzipBytes: number } | null {
  let hit: { file: string; gzipBytes: number } | null = null;
  for (const file of jsFiles(dir)) {
    const body = readFileSync(file);
    if (!body.includes(MARKER)) continue;
    const gzipBytes = gzipSync(body, { level: 9 }).length;
    if (!hit || gzipBytes > hit.gzipBytes) hit = { file, gzipBytes };
  }
  return hit;
}

/** Every .js file under `dir` carrying any three.js / line-scene marker, and their summed gzip size. */
export function sceneChunks(dir: string): { files: string[]; gzipBytes: number } {
  const files: string[] = [];
  let gzipBytes = 0;
  for (const file of jsFiles(dir)) {
    const body = readFileSync(file);
    if (!SCENE_MARKERS.some((m) => body.includes(m))) continue;
    files.push(file);
    gzipBytes += gzipSync(body, { level: 9 }).length;
  }
  return { files, gzipBytes };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  const dir = process.argv[2] ?? ".open-next/assets";
  const hit = sceneChunks(dir);
  if (!hit.files.length) {
    console.error(`check-scene-budget: no three.js chunk under ${dir}`);
    process.exit(1);
  }
  const kb = (hit.gzipBytes / 1024).toFixed(1);
  const names = hit.files.map((f) => path.relative(dir, f)).join(", ");
  if (hit.gzipBytes > SCENE_BUDGET_BYTES) {
    console.error(`check-scene-budget: ${kb} KB gzip over ${hit.files.length} chunk(s) (${names}), over the ${SCENE_BUDGET_BYTES / 1024} KB budget`);
    process.exit(1);
  }
  console.log(`check-scene-budget: ok (${kb} KB gzip over ${hit.files.length} chunk(s): ${names})`);
}
