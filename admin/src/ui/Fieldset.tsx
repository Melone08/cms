import type { ReactNode } from "react";

/** A group of controls with its legend. */
export function Fieldset({
  legend,
  hideLegend = false,
  children,
}: {
  legend: string;
  /** Keeps the legend for assistive technology only, below a heading that says the same. */
  hideLegend?: boolean;
  children: ReactNode;
}) {
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className={hideLegend ? "sr-only" : "mb-1 text-base font-medium text-text"}>
        {legend}
      </legend>
      {children}
    </fieldset>
  );
}
