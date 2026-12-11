# 3D line check-in scene + brand blue — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the home page's dark hero with a scroll-driven 3D line drawing of a traveller arriving and checking in, and move the whole public site to the brand blue.

**Architecture:** The scene is described once as plain data (polylines in world space, tagged by beat) in `lib/scene/`. The same data is projected on the server into an SVG poster, which is the first paint and the fallback, and loaded in the browser into three.js fat lines. A pure timeline turns scroll progress (0–1) into a camera pose, per-object draw amount and lamp states. Colour is a token change in `app/globals.css`, guarded by a contrast test.

**Tech Stack:** Next.js 15.5 App Router on Cloudflare Workers (OpenNext), next-intl, vitest, three.js (new, exact pin).

**Spec:** docs/superpowers/specs/2026-12-11-line-scene-checkin-design.md

## Global Constraints
- Brand blue `#5d89b4` (from https://www.nkhostel.com/images/enter-logo.svg) is used for lines and large marks only. Text, links and buttons use darker blues derived from it. Text contrast is ≥ 4.5:1 and large text ≥ 3:1.
- Amber is used only for lit lamps and windows in the scene. `--color-gold` is retired on the public site. Admin keeps its look.
- New runtime dependency: `three` only, exact version pinned. No smooth-scroll or animation library.
- The three.js chunk is ≤ 180 KB gzip and loads after first paint (`next/dynamic`, `ssr: false`). If Line2 breaks the budget, use a hand-written screen-space line shader; never raise the budget.
- Native scroll only, with no hijacking. Render only when progress changes or during the short idle loop. Pause off-screen and in hidden tabs. DPR is capped at 1.5, or 1.25 when the viewport is < 768px.
- Poster path (no WebGL) when:
  - `prefers-reduced-motion: reduce`
  - no WebGL2, or the context is lost
  - `navigator.connection.saveData`
  - `deviceMemory <= 2` or `hardwareConcurrency <= 2`
- Copy states only facts already on the site: MRT 南京三民站 exit 4, 5F, 24-hour front desk, the tagline and the intro. Nothing about breakfast or walking minutes beyond today's copy. The same keys exist in all four locales.
- The existing floating `BookingDock` stays visible over the scene, and the inline booking band follows the scene directly.
- Pages stay force-dynamic. `scripts/check-prerender.ts`, the full vitest suite, `tsc --noEmit` and eslint all pass before every commit.
- Preview deploys to nk-booking-preview are approved. Staging and production are not.
- Every commit message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- **Checkpoint:** after Task 3, deploy to the preview and stop for the owner to approve the poster before starting Task 4.

## Review Focus
1. **Phone at 390px, ja/ko.** The pinned section's captions must not overlap the canvas or the floating BookingDock. Test: a layout assertion in Task 3 (the caption block sits below the canvas on mobile, and the section height is set in CSS for both breakpoints).
2. **A visitor who lands mid-page or reloads while scrolled.** The scene must render the state for the current progress, not replay from 0. Test: `timeline.at(p)` is pure and the component calls it with the progress measured on mount (Task 4).
3. **Reduced motion or no WebGL.** All five captions must still be readable in order, and nothing is left blank. Test: the capability gate's unit tests, and a render test that the poster path includes every caption (Task 3/4).
4. **Dark-on-blue contrast after the token swap**, including the buttons, links in ink bands, the PhotoViewer overlay and the booking pages. Test: `tests/design/brand-colors.test.ts` covers every text/ground pair in use (Task 1).
5. **WebGL context lost, for example on a mobile tab switch.** The poster comes back, with no crash and no blank. Test: a gate unit test for the `contextlost` handler path (Task 4).

---

### Task 1: Brand blue tokens

**Files:**
- Create: `lib/design/contrast.ts`, `tests/design/brand-colors.test.ts`
- Modify: `app/globals.css` (:root tokens and ink-theme tokens), `app/site.css` / `app/booking.css` (7 + 1 `--color-gold` uses)

**Interfaces:**
- Produces: `contrastRatio(fg: string, bg: string): number` (WCAG relative luminance, hex in). Token names stay the same, so every component keeps working: `--color-accent` and friends get blue values, and the `.band-ink` tokens become navy. A new token `--color-brand: #5d89b4` (lines/marks) and `--color-lamp` (amber, for the scene only) are added.

- [ ] **Step 1: Write the failing test.** `brand-colors.test.ts` parses `app/globals.css`, reads the token values, and asserts:
  - `--color-brand` === `#5d89b4`
  - accent hue within ±12° of the brand hue
  - contrast ≥ 4.5 for: ink/paper, muted-text/paper, muted-text/surface, accent/paper, on-accent/accent, accent-hover/paper, on-ink/ink, on-ink-muted/ink, on-ink-muted/ink-surface
  - contrast ≥ 3 for: muted/paper, brand/paper
  - no `--color-gold` left in `app/site.css` or `app/booking.css`
- [ ] **Step 2: Run** `npx vitest run tests/design/brand-colors.test.ts`. Expected: FAIL (brown values, gold present).
- [ ] **Step 3: Implement** `contrastRatio`. Then set the tokens:
  - paper stays warm off-white, or is nudged cooler if it reads better with blue (builder's call)
  - ink becomes a deep navy derived from #5d89b4
  - accent and accent-hover become darker blues
  - the light blue that replaces gold inside ink bands goes into `--color-on-ink-accent`, and the 8 gold uses are replaced with it
  - remove `--color-gold`
- [ ] **Step 4: Run** the test, then the full suite, `tsc` and eslint. Expected: PASS.
- [ ] **Step 5: Visual check.** Start the dev server (`.claude/launch.json`) and screenshot home, rooms, a room page, /book and /about at 1440 and 390. Fix any hard-coded brown found (`grep -rn "#8a5a33\|#2b241f\|#e3c9a6" app components`).
- [ ] **Step 6: Commit** `feat(design): brand blue across the public site`.

### Task 2: Scene data and SVG poster

**Files:**
- Create: `lib/scene/geometry.ts`, `lib/scene/project.ts`, `lib/scene/poster.ts`, `tests/scene/geometry.test.ts`, `tests/scene/poster.test.ts`

**Interfaces:**
- Produces:
  - `type Vec3 = [number, number, number]`
  - `type SceneObject = { id: string; beat: 1|2|3|4|5; kind: "line" | "lamp"; points: Vec3[]; closed?: boolean; detail?: boolean }` (`detail` objects are skipped below 768px)
  - `SCENE: SceneObject[]`. The ids include at least: `river`, `rainbow-bridge`, `taipei-101`, `nk-building`, `cloud`, `mrt-exit`, `street`, `traveller`, `suitcase`, `lift`, `front-desk`, `desk-lamp`, `room`, `bed`, `bed-lamp`, `window-5f`.
  - Camera type `CameraPose = { position: Vec3; target: Vec3; fov: number }`
  - `projectPolyline(points: Vec3[], pose: CameraPose, width: number, height: number): [number, number][]`
  - `renderPoster(opts: { width: number; height: number; pose?: CameraPose }): string`, which returns an `<svg>` string (viewBox, `stroke="currentColor"`, no fill) of the beat-1 objects from `POSTER_POSE`.

- [ ] **Step 1: Write failing tests:**
  - every id above exists
  - every `points` array has ≥ 2 finite entries
  - beats are 1–5
  - `nk-building` is in front of `taipei-101` (smaller distance to `POSTER_POSE.position`)
  - `projectPolyline` maps `pose.target` to the canvas centre (±0.5px)
  - `renderPoster` output parses with node-html-parser, has one `<svg>` with `viewBox="0 0 W H"` and ≥ 6 `<path>`/`<polyline>`, contains no `NaN`, and is identical across two calls
- [ ] **Step 2: Run** `npx vitest run tests/scene`. Expected: FAIL (modules missing).
- [ ] **Step 3: Implement.**
  - Geometry is authored by hand in code, in metres-like units, with the NK building at the origin.
  - Shapes: buildings from box edges; the bridge arc as a sampled curve; 101 as stacked tapering segments; the traveller as a simple standing figure (head circle sampled to a polyline, body, legs) with the suitcase at its side.
  - Use the old logo's composition (river and bridge left, building centre, 101 right, cloud above) for the poster pose.
  - The projection is a plain perspective matrix with no three import.
- [ ] **Step 4: Run** the tests. Expected: PASS. Write the poster to the scratchpad (`tsx -e`) and look at it. It must read like the logo.
- [ ] **Step 5: Commit** `feat(scene): line scene data and SVG poster`.

### Task 3: Home hero becomes the scene section (poster only) — checkpoint

**Files:**
- Create: `components/site/sections/LineScene.tsx` (server), `tests/design/line-scene.test.ts`
- Modify: `app/[locale]/page.tsx` (replace the `home-hero-band` Band), `app/site.css` (remove the `.home-hero*` rules, add `.line-scene*`), `messages/{zh-TW,en,ja,ko}.json` (`home.scene.beat1..beat5`, `home.scene.title`)

**Interfaces:**
- Consumes: `renderPoster` (Task 2).
- Produces: `<LineScene captions={string[5]} tagline={{ first, second, en }} />`. This renders `<section class="line-scene" aria-labelledby>` containing:
  - the h1 tagline as the first caption block
  - a `div.line-scene-stage` with the poster SVG (`aria-hidden`) and a `data-scene-mount` slot that Task 4 fills
  - an ordered list of captions 2–5

  The section height is set in CSS: about 400vh at ≥ 768px, about 300vh below, with a `position: sticky` stage. Task 4 reads progress from this section's bounding rect.

- [ ] **Step 1: Write failing tests:**
  - render `LineScene` with React server rendering: the h1 is present, the 5 captions are in order, the svg has `aria-hidden="true"`, and there is no `<img>`
  - the messages test already checks key parity; add `home.scene.*` to the expected keys
  - `app/site.css` contains a `.line-scene` rule for both breakpoints, and at < 768px the captions are not absolutely positioned over the stage
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Write the copy:
    - beat1 is the tagline
    - beat2: arriving from 南京三民站 exit 4
    - beat3: 5F, the front desk is lit 24 hours
    - beat4 is from `home.intro`
    - beat5: a lamp left on for you, plus a link to the booking band
  - Write the en/ja/ko versions in the existing register (ja です／ます, ko 합니다체).
  - Remove ArchPhoto from the home page (the component stays).
  - The poster colour is `var(--color-brand)`, and lamps get `var(--color-lamp)` once lit (lamps are unlit in the beat-1 poster).
- [ ] **Step 4: Run** the full suite, tsc, eslint and check-prerender. Verify in the browser at 1440, 1024, 768 and 390 in all four locales:
  - the floating BookingDock stays visible and clickable over the pinned stage
  - the inline booking band follows the section
- [ ] **Step 5: Commit** `feat(home): line scene section with SVG poster`.
- [ ] **Step 6: Run** `npm run deploy:preview`, send the owner a screenshot and the URL, and **stop until the owner approves the poster.**

### Task 4: three.js runtime

**Files:**
- Create: `lib/scene/timeline.ts`, `lib/scene/capability.ts`, `components/site/sections/LineSceneCanvas.tsx` (client), `scripts/check-scene-budget.ts`, `tests/scene/timeline.test.ts`, `tests/scene/capability.test.ts`
- Modify: `components/site/sections/LineScene.tsx` (mount the canvas via `next/dynamic` with `ssr: false`), `package.json` (`three` exact plus `@types/three` dev; add `tsx scripts/check-scene-budget.ts` to `deploy:preview`, `deploy:staging` and `deploy` after the build)

**Interfaces:**
- Consumes: `SCENE`, `CameraPose` and `POSTER_POSE` (Task 2), and the section/stage markup (Task 3).
- Produces:
  - `type SceneState = { pose: CameraPose; draw: Record<string, number> /* 0..1 per object id */; lampsOn: string[]; caption: 0|1|2|3|4 }`
  - `timelineAt(progress: number): SceneState`, which is pure and clamps progress to 0–1
  - `shouldUsePoster(env: { reducedMotion: boolean; webgl2: boolean; saveData: boolean; deviceMemory?: number; cores?: number }): boolean`

- [ ] **Step 1: Write failing tests:**
  - `timelineAt(0).pose` deep-equals `POSTER_POSE`
  - `timelineAt(0).draw` is 1 for every beat-1 object and 0 for the traveller
  - `timelineAt(1).lampsOn` includes `desk-lamp`, `bed-lamp` and `window-5f`
  - `timelineAt(1).caption === 4`
  - caption is monotonic over 101 samples
  - `timelineAt(-1)` equals `timelineAt(0)`, and `timelineAt(2)` equals `timelineAt(1)`
  - the same input gives the same output
  - `shouldUsePoster` is true for each poster condition in the Global Constraints, and false for a capable default
  - budget script: `check-scene-budget.ts` finds the client chunk that imports three in `.open-next`/`.next` output, gzips it and exits 1 if it is over 180 × 1024 bytes. Test it with a fixture directory.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Install `three` pinned with no `^`.
  - The canvas component:
    - checks capability; if the gate passes, it keeps the poster and returns
    - creates the renderer with its DPR cap and builds `Line2` (or the shader fallback) per `SceneObject` with `LineMaterial` in the brand colour (lamps amber when on)
    - on scroll or resize, computes progress from the section rect and renders `timelineAt(p)` once, using rAF coalescing
    - runs an idle loop only for the cloud drift and the lamp glow, and only while the section is in view (IntersectionObserver) and the document is visible
    - on `webglcontextlost`, tears down and shows the poster
    - hides the poster with opacity once the first frame is drawn
  - Below 768px, objects with `detail: true` are not built. On mount, progress is measured at once, so a mid-page reload shows the right state.
- [ ] **Step 4: Run** the tests, full suite, tsc, eslint, `opennextjs-cloudflare build --env preview` and the budget script.
  - In the browser: scroll through all beats at 1440 and 390. Check the frame rate with a Performance trace (≥ 55 fps, no long task > 100 ms from the scene). Reduced motion (emulated) shows the poster plus captions. A mid-page reload shows the correct beat.
  - Compare home LCP with the preview before Task 3 (it must not be worse).
- [ ] **Step 5: Commit** `feat(home): 3D line scene with three.js`.

### Task 5: Ratings re-checked

**Files:**
- Modify: `lib/content/reviews.ts` (add `checkedAt: string | null` to `Award`; update Hostelworld, Agoda and Booking.com), `tests/content/*` as needed

- [ ] **Step 1: Write the failing test.** Every `HOME_AWARDS` entry has `checkedAt` in `YYYY-MM-DD` format or null, and none is in the future.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Open** each platform's NK Hostel page in the built-in browser. Hostelworld: https://www.hostelworld.com/hosteldetails.php/NK-Hostel/Taipei/97922. For Agoda and Booking.com, find the listing for 小公館人文旅舍 on Nanjing E. Rd (not 仁愛小公館 in Hualien). Record the score shown and the date. A platform that cannot be read keeps its value with `checkedAt: null`.
- [ ] **Step 4: Run** the full suite. Expected: PASS.
- [ ] **Step 5: Commit** `fix(content): home ratings re-checked against the platforms`.

### After the tasks
Whole-branch review, then a preview deploy and the owner's look at the full scene. List the new ja/ko strings for the pending native review.
