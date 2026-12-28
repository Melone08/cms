// The parts the drawings share (admin-visual.md 9): the root `<svg>` with the isometric ground, the
// upright panel and the dimension with an HTTP status.
import type { ReactNode } from "react";

/** The dots of the ground: every 20 px, 17 across and 10 down. */
const DOTS = Array.from({ length: 170 }, (_, index) => {
  const x = 32 + 20 * (index % 17);
  const y = 24 + 20 * Math.floor(index / 17);
  return `M${String(x)} ${String(y)}h.45`;
}).join("");

/** The root of a drawing: decorative, 355 px wide, 260 px on a phone, on the isometric ground. */
export function Drawing({ children }: { children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={384}
      height={232}
      viewBox="0 0 384 232"
      fill="none"
      className="h-auto w-full max-w-[355px] max-md:max-w-65"
    >
      <path
        d="M24 148L173 62L356 167M24 183L186 89L351 183M41 102L232 212M61 176L256 64M142 204L325 98"
        className="stroke-border-raised"
        strokeWidth={0.75}
      />
      <path
        d={DOTS}
        className="stroke-border-strong"
        opacity={0.57}
        strokeWidth={1.5}
        strokeLinecap="round"
      />
      {children}
    </svg>
  );
}

/** The three visible faces of an upright panel. */
export const PANEL =
  "M119 35L128 30L251 101L242 106ZM119 133V35L242 106V204ZM242 106L251 101V199L242 204Z";

/** The height of the panel as a dimension, with the HTTP status as its value. */
export function StatusDimension({ status }: { status: string }) {
  return (
    <>
      <path
        d="M261 102h35M261 201h35M284 103v31M284 167v33M280 109l4-7 4 7m-8 85l4 7 4-7"
        className="stroke-accent"
        strokeWidth={1.1}
      />
      <text
        x={284}
        y={156}
        fontSize={17}
        textAnchor="middle"
        className="fill-accent font-sans font-medium"
      >
        {status}
      </text>
    </>
  );
}
