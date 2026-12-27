import { clsx } from "clsx";
import { Fragment, type ReactNode } from "react";
import type { FieldDescription } from "../data/schema";

/**
 * The fields of a form, a block or a struct, one below the other. Where the form is wide enough,
 * whatever the screen's width, two fields whose schema says `width = "half"` share a row.
 */
export function FieldGrid({
  fields,
  children,
}: {
  fields: readonly FieldDescription[];
  children: (field: FieldDescription) => ReactNode;
}) {
  // Most blocks have no half field, and a page opens many at once: those need no grid to measure.
  if (!fields.some((field) => field.width === "half")) {
    return (
      <div className="flex flex-col gap-6">
        {fields.map((field) => (
          <Fragment key={field.handle}>{children(field)}</Fragment>
        ))}
      </div>
    );
  }
  return (
    <div className="@container">
      <div className="grid grid-cols-1 gap-x-5 gap-y-6 @lg:grid-cols-2">
        {fields.map((field) => (
          <div
            key={field.handle}
            className={clsx("min-w-0", field.width !== "half" && "@lg:col-span-2")}
          >
            {children(field)}
          </div>
        ))}
      </div>
    </div>
  );
}
