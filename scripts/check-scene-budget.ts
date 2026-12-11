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

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  const dir = process.argv[2] ?? ".open-next/assets";
  const hit = findSceneChunk(dir);
  if (!hit) {
    console.error(`check-scene-budget: no chunk with ${MARKER} under ${dir}`);
    process.exit(1);
  }
  const kb = (hit.gzipBytes / 1024).toFixed(1);
  if (hit.gzipBytes > SCENE_BUDGET_BYTES) {
    console.error(`check-scene-budget: ${hit.file} is ${kb} KB gzip, over the ${SCENE_BUDGET_BYTES / 1024} KB budget`);
    process.exit(1);
  }
  console.log(`check-scene-budget: ok (${path.relative(dir, hit.file)} ${kb} KB gzip)`);
}
