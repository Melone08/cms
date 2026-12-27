import type { ReactNode } from "react";

/**
 * The buttons that end a dialog, below a rule that runs to the dialog's edges. They stay in view
 * while a long dialog scrolls, and stand at the bottom of a slide-over. `start` is an action at the
 * other end of the row, such as "Remove link".
 */
export function DialogActions({ start, children }: { start?: ReactNode; children: ReactNode }) {
  return (
    <div className="sticky -bottom-6 z-10 -mx-6 mt-2 -mb-6 in-data-slide-over:mt-auto flex flex-wrap items-center justify-end gap-2.5 border-t border-border-default bg-surface-raised px-6 pt-4 pb-[18px] max-md:-bottom-5 max-md:-mx-5 max-md:-mb-5 max-md:px-5 max-md:pb-[max(1.25rem,env(safe-area-inset-bottom))]">
      {start === undefined ? null : <span className="mr-auto">{start}</span>}
      {children}
    </div>
  );
}
