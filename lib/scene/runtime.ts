/**
 * The home scene's three.js runtime (client only, loaded on demand by LineSceneMount once the device
 * passes `shouldUsePoster`). Builds fat lines from SCENE, drives them from the scroll position through
 * `timelineAt`, and draws only when something changed. Any failure leaves the SVG poster in place.
 */
import { Color, Group, PerspectiveCamera, Scene, WebGLRenderer } from "three";
import { Line2 } from "three/examples/jsm/lines/Line2.js";
import { LineGeometry } from "three/examples/jsm/lines/LineGeometry.js";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { SCENE } from "./geometry";
import { fitFov } from "./project";
import { type SceneState, timelineAt } from "./timeline";

type Built = { id: string; group: Group; lines: { line: Line2; segments: number }[]; material: LineMaterial; kind: "line" | "lamp" };

const SMALL = 768;

function cssColor(el: Element, name: string, fallback: string): Color {
  const v = getComputedStyle(el).getPropertyValue(name).trim();
  return new Color(v || fallback);
}

/** Starts the scene in `mount` (inside `section.line-scene`); returns a stop function that restores the poster. */
export function startScene({ mount, section }: { mount: HTMLElement; section: HTMLElement }): () => void {
  const small = window.innerWidth < SMALL;
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.25 : 1.5));
  renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  mount.appendChild(canvas);

  const scene = new Scene();
  const camera = new PerspectiveCamera(42, 1, 0.5, 4000);
  const brand = cssColor(section, "--color-brand", "#5d89b4");
  const lamp = cssColor(section, "--color-lamp", "#e8b04a");

  const built: Built[] = [];
  for (const o of SCENE) {
    if (small && o.detail) continue;
    // A line drawing has no hidden lines: no depth test, so coplanar lines never break each other up.
    const material = new LineMaterial({ color: brand.getHex(), linewidth: o.kind === "lamp" ? 1.8 : 1.2, worldUnits: false, depthTest: false, depthWrite: false });
    const group = new Group();
    const lines = o.lines.map((pts) => {
      const geometry = new LineGeometry();
      geometry.setPositions(pts.flat());
      const line = new Line2(geometry, material);
      group.add(line);
      return { line, segments: pts.length - 1 };
    });
    scene.add(group);
    built.push({ id: o.id, group, lines, material, kind: o.kind });
  }

  let width = 0;
  let height = 0;
  function resize() {
    width = mount.clientWidth;
    height = mount.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    for (const b of built) b.material.resolution.set(width, height);
    camera.aspect = width / height;
  }

  function progress(): number {
    const rect = section.getBoundingClientRect();
    const travel = rect.height - window.innerHeight;
    return travel > 0 ? Math.min(1, Math.max(0, -rect.top / travel)) : 0;
  }

  let drift = 0;
  function apply(state: SceneState) {
    const { pose } = state;
    camera.fov = fitFov(pose.fov, camera.aspect);
    camera.position.set(...pose.position);
    camera.lookAt(...pose.target);
    camera.updateProjectionMatrix();
    for (const b of built) {
      const off = state.offsets[b.id];
      b.group.position.set(off ? off[0] : 0, off ? off[1] : 0, off ? off[2] : 0);
      if (b.id === "cloud") b.group.position.x += drift;
      const total = b.lines.reduce((s, l) => s + l.segments, 0);
      let left = Math.round(total * (state.draw[b.id] ?? 0));
      for (const l of b.lines) {
        const n = Math.min(l.segments, left);
        l.line.geometry.instanceCount = n;
        l.line.visible = n > 0;
        left -= n;
      }
      if (b.kind === "lamp") b.material.color.copy(state.lampsOn.includes(b.id) ? lamp : brand);
      const alpha = state.opacity[b.id] ?? 1;
      b.material.opacity = alpha;
      b.material.transparent = alpha < 1;
      b.group.visible = alpha > 0;
    }
    section.dataset.beat = String(state.caption);
  }

  let frame = 0;
  let lastP = -1;
  let drawnOnce = false;
  function draw(force = false) {
    frame = 0;
    if (!width || !height) resize();
    if (!width || !height) return;
    const p = progress();
    if (!force && p === lastP) return;
    lastP = p;
    apply(timelineAt(p, width / height));
    renderer.render(scene, camera);
    if (!drawnOnce) {
      drawnOnce = true;
      section.dataset.ready = "";
      requestAnimationFrame(() => {
        if (!stopped) section.dataset.settled = "";
      });
    }
  }
  const request = () => {
    if (!frame) frame = requestAnimationFrame(() => draw());
  };

  // The idle loop only drifts the cloud, at ~20 fps, while the section is on screen and the tab visible.
  let inView = true;
  let idle = 0;
  const io = new IntersectionObserver(([e]) => {
    inView = e.isIntersecting;
    schedule();
  });
  io.observe(section);
  function schedule() {
    window.clearInterval(idle);
    idle = 0;
    if (inView && document.visibilityState === "visible") {
      idle = window.setInterval(() => {
        drift = Math.sin(performance.now() / 4000) * 6;
        draw(true);
      }, 50);
    }
  }
  const onVisibility = () => schedule();
  const onResize = () => {
    resize();
    draw(true);
  };

  let stopped = false;
  function stop() {
    if (stopped) return;
    stopped = true;
    if (frame) cancelAnimationFrame(frame);
    window.clearInterval(idle);
    io.disconnect();
    window.removeEventListener("scroll", request);
    window.removeEventListener("resize", onResize);
    document.removeEventListener("visibilitychange", onVisibility);
    canvas.removeEventListener("webglcontextlost", onLost);
    for (const b of built) {
      for (const l of b.lines) l.line.geometry.dispose();
      b.material.dispose();
    }
    renderer.dispose();
    canvas.remove();
    delete section.dataset.live;
    delete section.dataset.ready;
    delete section.dataset.settled;
    section.dataset.beat = "0";
  }
  function onLost(e: Event) {
    e.preventDefault();
    stop();
  }

  canvas.addEventListener("webglcontextlost", onLost);
  window.addEventListener("scroll", request, { passive: true });
  window.addEventListener("resize", onResize);
  document.addEventListener("visibilitychange", onVisibility);

  // Pin the section first so the progress measured on the first frame is the real one (a reload mid-page
  // shows the right beat), then draw.
  section.dataset.live = "";
  resize();
  draw(true);
  schedule();
  return stop;
}
