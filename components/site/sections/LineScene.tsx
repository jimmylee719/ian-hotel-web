import { renderPoster } from "@/lib/scene/poster";
import { LineSceneMount } from "./LineSceneMount";

/** Rendered once per server instance: the posters depend on nothing but the scene data. */
const POSTER_WIDE = renderPoster({ width: 1440, height: 800 });
const POSTER_TALL = renderPoster({ width: 390, height: 400 });

export type LineSceneProps = {
  tagline: { first: string; second: string; en: string; lang?: string };
  captions: { arrive: string; desk: string; room: string; light: string };
  cta: string;
  ctaHref: string;
};

/**
 * The home page's opening: a line drawing of the city, the NK building and the traveller's check-in
 * (spec: docs/superpowers/specs/2026-12-11-line-scene-checkin-design.md). Server-rendered as an SVG
 * poster with the story as plain text; the 3D canvas mounts into `[data-scene-mount]` when the
 * browser can run it, which also pins the section (`data-live`) and shows one caption per beat (`data-beat`). The captions stay real text in story order either way.
 */
export function LineScene({ tagline, captions, cta, ctaHref }: LineSceneProps) {
  const beats = [captions.arrive, captions.desk, captions.room, captions.light];
  return (
    <section
      className="line-scene"
      aria-labelledby="line-scene-title"
      data-beat="0"
    >
      <div className="line-scene-pin">
        <div className="line-scene-stage">
          <div
            className="line-scene-poster line-scene-poster-wide"
            dangerouslySetInnerHTML={{ __html: POSTER_WIDE }}
          />
          <div
            className="line-scene-poster line-scene-poster-tall"
            dangerouslySetInnerHTML={{ __html: POSTER_TALL }}
          />
          <LineSceneMount />
        </div>
        <div className="line-scene-copy">
          <h1 id="line-scene-title" className="tagline" lang={tagline.lang}>
            <span>{tagline.first}</span>
            <span>{tagline.second}</span>
          </h1>
          <p className="line-scene-en" lang="en">
            {tagline.en}
          </p>
        </div>
        <ol className="line-scene-captions">
          {beats.map((text, i) => (
            <li key={i} data-beat={i + 1}>
              <span className="line-scene-num" aria-hidden="true">
                {String(i + 1).padStart(2, "0")}
              </span>
              <p>{text}</p>
              {i === beats.length - 1 && (
                <a className="text-link" href={ctaHref}>
                  {cta}
                </a>
              )}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
