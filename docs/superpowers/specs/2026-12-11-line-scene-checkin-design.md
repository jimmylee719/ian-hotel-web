# 3D line scene: a traveller checks in (首頁 3D 線條入住動畫)

Status: draft for owner approval. Builds on the Lamplight × Editorial redesign (2026-11-25) and the brand layer
(2026-11-26).

## Why
Guests told the owner the site "不太行". Review of the preview (2026-12-11) found: the home page says little about
what a stay feels like; it no longer looks like NK Hostel — the brand's own identity (old nkhostel.com) is a **blue
line drawing** of the Rainbow Bridge, the NK building, Taipei 101 and a cloud, and the old site drew its rooms as line
illustrations too, while the redesign is dark brown and gold. The owner likes 3D line-drawing web animation, e.g. a
traveller arriving and checking in, and chose **real 3D lines (three.js)** over a flat SVG animation (2026-12-11).

## Goals
- The home page opens on a **3D line-drawn scene that tells the check-in story as the visitor scrolls**, drawn in the
  logo's language (thin blue lines on paper), ending at 查詢空房.
- It must not cost bookings: the booking bar stays reachable at every moment, first paint is never blocked, phones
  stay smooth.
- **The whole public site moves to the brand blue** (owner decision 2026-12-11, "Whole site to blue"): tokens in
  app/globals.css change, every public page is re-checked for contrast and looks at 1440 and 390 in four locales.
  Admin keeps its own look. `--color-gold` is retired on the public site; amber exists only as lit lamps in the scene.

## Non-goals
No change to booking flow, admin, SiteMinder, content model or other pages' layouts (their colours do change, see below). No photographs replaced (the line scene
is the story; photographs stay the proof below it). No sound. No new facts in copy.

## Anti-goals (failure even if it works)
- The scene delays the first view or the booking bar (LCP worse than today, or bar hidden behind the scene).
- Janky or hot phones; scroll that feels hijacked.
- Copy that states something unverified (breakfast price, walking minutes that sources disagree on).
- A cartoon: it must read as an architect's line drawing, calm and precise, like the logo.

## The story (5 beats, scroll-driven, one pinned section about 4 screens tall)
1. **城市** — lines draw in: Keelung River, the Rainbow Bridge arc, Taipei 101 on the skyline, the NK building in
   front, a cloud drifting. Camera slow orbit. Caption: the existing tagline 旅行是一種生活的延伸.
2. **抵達** — a line-figure traveller with a rolling suitcase walks from the MRT exit sign (南京三民站 4 號出口) along
   Nanjing E. Rd to the building door. Caption from existing location copy (no minute count beyond what the site
   already states).
3. **五樓** — camera rises with the lift; the 5F window lights warm (the only non-blue colour: lamp amber); the front
   desk is drawn, a desk lamp switches on. Caption: 24 小時櫃台 (existing fact).
4. **房間** — camera moves into a room: bed, bedside lamp turns on, window with the city behind. Caption from the
   existing intro 晚上回到像家一樣的房間.
5. **留一盞燈** — camera pulls back to the building with lit windows; the scene settles and the booking bar (already
   on the page) is the call to action. Scrolling on releases the pin into the existing home sections.

All captions come from messages/*.json keys that exist today or are re-cut from existing copy in all four locales.

## Reference material (found 2026-12-11)
- Brand blue is exactly **#5d89b4** — the only colour in the old logo `https://www.nkhostel.com/images/enter-logo.svg`.
  It is 3.4:1 on paper, so it is for lines and large marks; text and buttons use a darker blue derived from it.
- The old splash page already animated a walking traveller (`man-1..3.png`), a "hi" bubble, clouds and a sun over a
  line drawing (`ani-bg.png`): the new scene continues the brand's own idea in 3D. These files are references to look
  at, not assets to ship.
- The NK building is drawn from the logo's simplified form (a tall block with a window grid), not surveyed: the scene
  is an illustration. 5F is marked by the lit window band.

## Placement on the home page (builder-check answers)
- The scene **replaces the dark hero band** (h1 + ArchPhoto). The h1 tagline stays as real text, the first caption of
  the pinned section, so it is the LCP element together with the SVG poster. ArchPhoto leaves the home hero (the photo
  stays used on other pages).
- The inline booking band follows the scene directly, as today; the existing floating `BookingDock` stays visible over
  the scene on every beat ("reachable at every moment" = the existing dock, nothing new).
- **First milestone is the beat-1 SVG poster alone**, shown to the owner on the preview before the 3D work proceeds.

## How it is built (decided)
- **three.js**, exact version pinned, as a client component loaded with `next/dynamic` (`ssr: false`) after first paint
  — no new runtime dependency besides `three`.
- **Geometry authored in code** (no model files): buildings as box edges, the bridge arc and river as curves, 101 as
  stacked segments, figures as polylines. Lines rendered as fat lines (`Line2`/`LineMaterial`) so width is stable
  across DPR. Draw-in via dash offset / draw range per object.
- **Scroll drives a timeline 0–1** (sticky section; native scroll, no scroll hijack, no smooth-scroll library). The
  renderer draws **only when progress changes** or during the short idle loop (cloud, lamp flicker), pauses off-screen
  and in background tabs. DPR capped at 1.5 (1.25 on phones).
- **Poster first:** the server renders an SVG still of beat 1 (same geometry, projected) so the hero is never empty and
  LCP is text/SVG, not WebGL.
- **Fallbacks:** `prefers-reduced-motion` → the SVG poster plus the five captions as plain stacked text; no WebGL or
  context lost → same; save-data → same.
- **Mobile:** same story, shorter pin (about 3 screens), fewer line objects, captions under the canvas.
- **Accessibility:** canvas is `aria-hidden`; the captions are real text in DOM order; the section has a heading.
- **Colour:** brand blue sampled from the old logo becomes `--color-brand` and replaces the brown accent for links,
  buttons and chapter numbers; ink bands become deep navy derived from it; paper stays. Contrast ≥ 4.5:1 for text,
  checked per token. Amber is used only for "lit" lamps in the scene.
- **Home fix that ships with it:** the three ratings already shown (Hostelworld, Agoda, Booking.com) are re-checked by
  hand against each platform page during the build and updated in `lib/content/reviews.ts` with the date checked;
  a platform that cannot be read keeps its current value. No build-time automation.
- **Low-end devices:** `navigator.deviceMemory <= 2` or `hardwareConcurrency <= 2` also get the poster path.
- **If three + Line2 exceeds the 180 KB budget,** replace Line2 with a small hand-written screen-space line shader
  before cutting story content; the budget is not raised.
- **Captions:** new caption strings may be written in all four locales, using only facts already on the site (MRT exit
  4, 24-hour front desk, 5F); ja/ko join the pending native review.

## Budgets / checks
- three chunk ≤ 180 KB gzip, loaded after LCP; home LCP not worse than today on the preview.
- ≥ 55 fps on a mid laptop while scrolling; no long task > 100 ms from the scene.
- Works at 1440, 1024, 768, 390; four locales; reduced-motion path tested.
- check-prerender and all existing tests stay green.

## Left to the builder
Exact line weights, camera paths and easing; how many objects per beat; the projection used for the SVG poster;
token values within the contrast rule.

## Approaches considered
- **A. Real 3D lines with three.js** — strongest sense of depth, camera can move through the city into the room;
  heavier, needs the poster/fallback work above. **Chosen by the owner.**
- B. 2.5D isometric SVG with stroke animation — very light and crisp, but no camera movement through space.
- C. Pre-rendered video (Blender line render) — heavy, soft lines, captions baked in so four locales means four videos.
