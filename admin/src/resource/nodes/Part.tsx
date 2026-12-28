import type { ReactNode } from "react";

/**
 * A part of a form or a detail: its heading and what it is about on the left, its fields on the
 * right, and a hairline before the next part. Below 1024 px they stand below each other.
 */
export function Part({
  heading,
  headingId,
  hint = null,
  children,
}: {
  heading: string;
  headingId?: string;
  hint?: string | null;
  children: ReactNode;
}) {
  return (
    <section
      {...(headingId === undefined ? {} : { "aria-labelledby": headingId })}
      className="grid gap-x-11 gap-y-4 border-t border-border-default py-7 first:border-t-0 max-md:py-[21px] lg:grid-cols-[minmax(0,316px)_minmax(0,648px)]"
    >
      <div className="flex flex-col gap-1.5">
        <h2 id={headingId} className="text-lg font-semibold text-text">
          {heading}
        </h2>
        {hint === null ? null : (
          <p className="max-w-69 text-base text-muted max-lg:max-w-lg">{hint}</p>
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-4">{children}</div>
    </section>
  );
}
