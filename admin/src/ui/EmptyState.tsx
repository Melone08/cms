import { clsx } from "clsx";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Icon } from "./Icon";
import { Motion, type MotionName } from "./Motion";

/** The type of the heading of an empty or error state. */
export const EMPTY_HEADING =
  "max-w-140 text-[1.5625rem]/[1.8125rem] font-semibold tracking-[-0.033em] text-text outline-none max-md:text-[1.4375rem]/7";

/** How much of the screen a state fills: what is above it differs. */
const HEIGHTS = {
  /** All that is below the header. */
  screen: "min-h-[calc(100dvh-var(--spacing-header)-2*var(--spacing-gutter))]",
  /** What is left below an action bar. */
  bar: "min-h-[calc(100dvh-var(--spacing-header)-var(--spacing-bar)-2*var(--spacing-gutter))]",
  /** What is left below an action bar and a toolbar. */
  toolbar:
    "min-h-[calc(100dvh-var(--spacing-header)-var(--spacing-bar)-2*var(--spacing-gutter)-4.5rem)]",
  /** A part of a screen: as high as it is. */
  part: "",
} as const;

/**
 * An empty or error state: the clip or the icon, the heading, what it means and what to do, in
 * the middle of the place it fills (admin-visual.md 8.2). `heading` is a text, shown as an `h2`, or
 * the screen's own heading in the type of `EMPTY_HEADING`.
 */
export function EmptyState({
  motion,
  icon,
  tone = "muted",
  heading,
  text,
  alert = false,
  fill = "bar",
  children,
}: {
  motion?: MotionName | undefined;
  icon?: LucideIcon;
  tone?: "muted" | "danger";
  heading: ReactNode;
  text?: string | null;
  /** Announced at once: something went wrong. */
  alert?: boolean;
  fill?: keyof typeof HEIGHTS;
  /** The actions, below each other. */
  children?: ReactNode;
}) {
  return (
    <div
      role={alert ? "alert" : undefined}
      className={clsx(
        "flex w-full flex-col items-center justify-center gap-5.5 text-center wrap-anywhere",
        fill === "part" ? "py-10" : "pb-20",
        HEIGHTS[fill],
      )}
    >
      {motion === undefined ? null : <Motion name={motion} />}
      {icon === undefined || motion !== undefined ? null : (
        <span
          className={clsx(
            "flex size-13.5 shrink-0 items-center justify-center rounded-md",
            tone === "danger" ? "bg-danger-subtle text-danger" : "bg-bg text-muted",
          )}
        >
          <Icon icon={icon} name="state" size={27} />
        </span>
      )}
      <div className="flex flex-col items-center gap-2.25">
        {typeof heading === "string" ? <h2 className={EMPTY_HEADING}>{heading}</h2> : heading}
        {text === undefined || text === null ? null : (
          <p className="max-w-140 text-base text-muted">{text}</p>
        )}
      </div>
      {children}
    </div>
  );
}
