// The parts around the items of a blocks field or a list: the header with the label, the count and
// "Collapse all", and the control that adds an item. A field on the form itself has a heading and a
// button below its items; a field inside an item has a plain label with the button beside it.

import { clsx } from "clsx";
import { ChevronsDownUp, ChevronsUpDown, Plus } from "lucide-react";
import { createContext, useContext, type ButtonHTMLAttributes, type ReactNode } from "react";
import { t } from "../../i18n";
import { Icon } from "../../ui/Icon";

/** The label of the field and what comes with it, which `Field` hands to the header. */
export interface FieldHeading {
  label: ReactNode;
  /** The help texts below the header. */
  notes: ReactNode;
}

export const HeadingContext = createContext<FieldHeading | null>(null);

/** Whether a field lies inside an item of another one. */
export const InsideItemContext = createContext(false);

const SMALL =
  "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-sm px-1.5 text-base font-medium max-md:h-control [&>svg]:size-3.5";

/** The look of a button for something that is not there yet: a dashed row as wide as the field. */
export const DASHED =
  "flex h-field min-w-0 flex-1 items-center justify-center gap-2 rounded-md border border-dashed border-border-strong text-base font-medium text-body hover:bg-surface-subtle hover:text-text aria-invalid:border-danger aria-disabled:border-border-raised aria-disabled:bg-surface-sunken aria-disabled:text-muted";

/** "Collapse all" while an item is open, and "Expand all" once every one is closed. */
export function ToggleAll({
  collapsed,
  onToggle,
}: {
  /** Every item is collapsed. */
  collapsed: boolean;
  onToggle: (collapse: boolean) => void;
}) {
  const inside = useContext(InsideItemContext);
  const label = collapsed ? t("blocks.expandAll") : t("blocks.collapseAll");
  return (
    <button
      type="button"
      title={inside ? label : undefined}
      onClick={() => {
        onToggle(!collapsed);
      }}
      className={clsx(SMALL, "text-muted hover:text-text")}
    >
      <span className={clsx(inside && "sr-only")}>{label}</span>
      <Icon
        icon={collapsed ? ChevronsUpDown : ChevronsDownUp}
        name={collapsed ? "chevrons-up-down" : "chevrons-down-up"}
      />
    </button>
  );
}

/** The header of the items: the field's label, `count` and the actions. */
export function ItemListHeader({ count, children }: { count: string; children?: ReactNode }) {
  const heading = useContext(HeadingContext);
  const inside = useContext(InsideItemContext);
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex min-h-8 flex-wrap items-center gap-x-2.5 gap-y-1">
        {heading?.label}
        <span
          className={
            inside
              ? "text-sm text-muted"
              : "rounded-sm bg-surface-sunken px-2 py-[3px] text-xs font-medium text-body"
          }
        >
          {count}
        </span>
        <span className="-mr-1.5 ml-auto flex items-center gap-1">{children}</span>
      </div>
      {heading?.notes}
    </div>
  );
}

/** The button that adds an item: a dashed row below the items, or a link in the header. */
export function AddItemButton({
  children,
  ...rest
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "type"> & { children: string }) {
  const inside = useContext(InsideItemContext);
  return (
    <button
      type="button"
      {...rest}
      className={
        inside
          ? clsx(SMALL, "text-accent hover:text-accent-hover aria-disabled:text-muted")
          : DASHED
      }
    >
      {inside ? null : <Icon icon={Plus} name="plus" />}
      {children}
      {inside ? <Icon icon={Plus} name="plus" /> : null}
    </button>
  );
}
