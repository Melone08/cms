import { Checkbox as Base } from "@base-ui/react/checkbox";
import { Check, Minus } from "lucide-react";
import type { ReactNode } from "react";
import { Icon } from "./Icon";

const BOX =
  "flex size-[17px] shrink-0 items-center justify-center rounded-sm border border-border-strong bg-surface data-checked:border-accent data-checked:bg-accent data-checked:text-on-accent data-indeterminate:border-accent data-indeterminate:bg-accent data-indeterminate:text-on-accent";

/**
 * The box of a checkbox as a drawing, for an option of a listbox: the option itself is what can be
 * chosen and says whether it is.
 */
export function CheckboxMark({ checked }: { checked: boolean }) {
  return (
    <span
      aria-hidden="true"
      {...(checked ? { "data-checked": "" } : {})}
      className={`${BOX} [&>svg]:size-3.5 [&>svg]:stroke-[2.4]`}
    >
      {checked ? <Icon icon={Check} name="check" /> : null}
    </span>
  );
}

/**
 * A checkbox with its visible label (`children`), or, with `label` instead, a checkbox whose
 * accessible name is `label` and that shows no text (a table's row selection).
 */
export function Checkbox({
  checked,
  onCheckedChange,
  disabled,
  indeterminate,
  label,
  describedBy,
  children,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  indeterminate?: boolean;
  label?: string;
  /** The id of the element that describes the checkbox (why it is disabled). */
  describedBy?: string;
  children?: ReactNode;
}) {
  const box = (
    <Base.Root
      checked={checked}
      indeterminate={indeterminate}
      aria-label={label}
      aria-describedby={describedBy}
      onCheckedChange={(next) => {
        onCheckedChange(next);
      }}
      disabled={disabled}
      className={BOX}
    >
      <Base.Indicator className="[&>svg]:size-3.5 [&>svg]:stroke-[2.4]">
        <Icon
          icon={indeterminate === true ? Minus : Check}
          name={indeterminate === true ? "minus" : "check"}
        />
      </Base.Indicator>
    </Base.Root>
  );
  if (children === undefined) return box;
  return (
    <label className="inline-flex items-center gap-2 text-base text-text">
      {box}
      {children}
    </label>
  );
}
