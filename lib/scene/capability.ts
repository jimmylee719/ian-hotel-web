export type DeviceEnv = {
  reducedMotion: boolean;
  webgl2: boolean;
  saveData: boolean;
  /** navigator.deviceMemory in GB, where the browser reports it. */
  deviceMemory?: number;
  /** navigator.hardwareConcurrency, where reported. */
  cores?: number;
  /** The WebGL context was lost while the scene ran. */
  contextLost?: boolean;
};

/**
 * Whether the home scene stays on its SVG poster instead of running three.js: reduced motion, no
 * WebGL2, data saving, low-end devices (≤ 2 GB or ≤ 2 cores) and a lost context all keep the poster.
 */
export function shouldUsePoster(env: DeviceEnv): boolean {
  if (env.reducedMotion || !env.webgl2 || env.saveData || env.contextLost) return true;
  if (env.deviceMemory !== undefined && env.deviceMemory <= 2) return true;
  if (env.cores !== undefined && env.cores <= 2) return true;
  return false;
}

/** Reads the device from the browser (client only). */
export function readDeviceEnv(): DeviceEnv {
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  let webgl2 = false;
  try {
    webgl2 = !!document.createElement("canvas").getContext("webgl2");
  } catch {
    webgl2 = false;
  }
  return {
    reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    webgl2,
    saveData: nav.connection?.saveData === true,
    deviceMemory: nav.deviceMemory,
    cores: nav.hardwareConcurrency || undefined,
  };
}
