import { clsx } from "clsx";

const TONES = {
  accent: "border-accent bg-accent",
  live: "border-status-published bg-status-published",
  none: "border-border-strong bg-surface",
} as const;

/**
 * The dot of an item in a timeline of revisions, with the line to the next item. The item is a
 * flex row that its other content gives its height; `reach` says how far below the item the next
 * dot starts.
 */
export function TimelineMark({
  tone,
  last,
  reach,
}: {
  tone: keyof typeof TONES;
  /** Nothing follows it, so there is no line. */
  last: boolean;
  reach: string;
}) {
  return (
    <span aria-hidden="true" className="relative w-2.5 shrink-0 self-stretch">
      <span
        className={clsx("absolute top-[5px] left-0 size-2.5 rounded-full border", TONES[tone])}
      />
      {last ? null : (
        <span className={clsx("absolute top-[18px] left-[4.5px] w-px bg-border-raised", reach)} />
      )}
    </span>
  );
}
