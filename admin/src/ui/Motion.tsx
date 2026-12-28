// The short clips of the empty and error states. Every clip has a poster of its first frame, which
// is also its last, and both exist per theme with the surface of that theme as their background.

import { useState, useSyncExternalStore } from "react";
import { useMediaQuery } from "../lib/media";

export type MotionName = "articles" | "denied" | "folder" | "missing" | "redirects" | "token";

/** The URLs of the files; a file loads once an element asks for it. */
const FILES = import.meta.glob<string>("./clips/*/*.{mp4,webp}", {
  eager: true,
  query: "?url",
  import: "default",
});

/** The theme the document shows, `system` resolved, kept current. */
function useShownTheme(): "light" | "dark" {
  return useSyncExternalStore(
    (onChange) => {
      const observer = new MutationObserver(onChange);
      observer.observe(document.documentElement, { attributeFilter: ["data-theme"] });
      return () => {
        observer.disconnect();
      };
    },
    () => (document.documentElement.dataset["theme"] === "dark" ? "dark" : "light"),
  );
}

/**
 * A decorative clip that plays once: it lasts five seconds, the most WCAG 2.2.2 allows for motion
 * that starts by itself without a way to stop it. With reduced motion, or when the browser cannot
 * play it, the poster stands in its place.
 */
export function Motion({ name }: { name: MotionName }) {
  const theme = useShownTheme();
  const still = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [failed, setFailed] = useState(false);
  const poster = FILES[`./clips/${theme}/${name}.webp`];
  const common = {
    width: 400,
    height: 400,
    "data-motion": name,
    className:
      "-mb-2.5 size-49 shrink-0 mask-[radial-gradient(closest-side,black_84%,transparent)] max-md:size-39.5",
  };
  if (still || failed) return <img {...common} src={poster} alt="" />;
  return (
    <video
      {...common}
      key={theme}
      aria-hidden="true"
      tabIndex={-1}
      src={FILES[`./clips/${theme}/${name}.mp4`]}
      poster={poster}
      autoPlay
      muted
      playsInline
      disablePictureInPicture
      disableRemotePlayback
      onError={() => {
        setFailed(true);
      }}
    />
  );
}
