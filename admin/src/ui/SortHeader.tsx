import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import type { ThHTMLAttributes } from "react";
import { Icon } from "./Icon";
import { Th } from "./Table";

/** A header cell whose button sorts the table by its column. */
export function SortHeader({
  label,
  direction,
  onSort,
  ...rest
}: {
  label: string;
  /** How the table is sorted by this column; `null` while it is not. */
  direction: "ascending" | "descending" | null;
  onSort: () => void;
} & Omit<ThHTMLAttributes<HTMLTableCellElement>, "children">) {
  return (
    <Th aria-sort={direction ?? "none"} {...rest}>
      <button
        type="button"
        onClick={onSort}
        className="inline-flex items-center gap-[5px] rounded-sm text-sm font-medium text-body hover:text-text [&>svg]:size-3.5"
      >
        {label}
        <Icon
          icon={
            direction === null ? ChevronsUpDown : direction === "descending" ? ArrowDown : ArrowUp
          }
          name="sort"
        />
      </button>
    </Th>
  );
}
