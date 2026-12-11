"use client";

import { useEffect, useRef } from "react";
import { readDeviceEnv, shouldUsePoster } from "@/lib/scene/capability";

/**
 * Where the 3D scene mounts. Server-rendered empty; in the browser it checks the device and, only if
 * the scene should run, loads three.js (a separate chunk, after first paint) and starts it. Otherwise
 * the SVG poster and the stacked captions stay as they are.
 */
export function LineSceneMount() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const mount = ref.current;
    const section = mount?.closest<HTMLElement>(".line-scene");
    if (!mount || !section || shouldUsePoster(readDeviceEnv())) return;
    let stop: (() => void) | undefined;
    let cancelled = false;
    import("@/lib/scene/runtime")
      .then(({ startScene }) => {
        if (!cancelled) stop = startScene({ mount, section });
      })
      .catch(() => {
        /* the poster stays */
      });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, []);
  return <div ref={ref} className="line-scene-mount" data-scene-mount="" />;
}
