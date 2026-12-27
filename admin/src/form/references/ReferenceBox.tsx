// The one leaf or asset a control holds, in a box like that of an input: its icon, its title and a
// button that empties it. The box itself opens the picker, as a select opens its options.

import { clsx } from "clsx";
import { ChevronDown, X, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { t } from "../../i18n";
import { Icon } from "../../ui/Icon";
import { useEmptied } from "./emptied";

const BOX =
  "relative flex h-field w-full items-center gap-[9px] rounded-md border bg-surface px-3 text-left text-field";

export function ReferenceBox({
  id,
  icon,
  title,
  placeholder,
  onOpen,
  onRemove,
  disabled = false,
  invalid = false,
  describedBy,
  onBlur,
  below,
}: {
  /** The id of what opens the picker; of the text when the value can't be changed. */
  id: string;
  icon: LucideIcon;
  /** The title of what is chosen; `null` while nothing is. */
  title: string | null;
  /** "Choose {label}": what an empty box says. */
  placeholder: string;
  onOpen: () => void;
  onRemove: () => void;
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string | undefined;
  onBlur?: () => void;
  /** What the box leaves out, such as the path and the status, on a line below it. */
  below?: ReactNode;
}) {
  const emptied = useEmptied(id, title === null);
  const border = invalid ? "border-danger" : "border-border-strong";
  const glyph = (
    <span className="inline-flex shrink-0 text-muted">
      <Icon icon={icon} name="reference" />
    </span>
  );
  let box: ReactNode;
  if (disabled) {
    box = (
      <div id={id} tabIndex={-1} className={clsx(BOX, border, "bg-surface-sunken text-muted")}>
        {title === null ? null : glyph}
        <span className="min-w-0 flex-1 truncate">{title ?? t("field.noValue")}</span>
      </div>
    );
  } else if (title === null) {
    box = (
      <button
        id={id}
        type="button"
        aria-describedby={describedBy}
        aria-invalid={invalid ? true : undefined}
        onClick={onOpen}
        onBlur={onBlur}
        className={clsx(BOX, "field", border)}
      >
        {glyph}
        <span className="min-w-0 flex-1 truncate text-muted">{placeholder}</span>
        <span className="inline-flex shrink-0 text-muted">
          <Icon icon={ChevronDown} name="chevron-down" />
        </span>
      </button>
    );
  } else {
    box = (
      <div className="relative flex">
        <button
          id={id}
          type="button"
          aria-label={t("relation.changeItem", { label: title })}
          aria-describedby={describedBy}
          aria-invalid={invalid ? true : undefined}
          title={title}
          onClick={onOpen}
          onBlur={onBlur}
          className={clsx(BOX, "field pr-11 max-md:pr-12", border)}
        >
          {glyph}
          <span className="min-w-0 flex-1 truncate text-body">{title}</span>
        </button>
        <button
          type="button"
          aria-label={t("field.removeItem", { label: title })}
          onClick={() => {
            emptied();
            onRemove();
          }}
          className="absolute inset-y-1 right-1 inline-flex w-8 items-center justify-center rounded-sm text-muted hover:bg-surface-sunken hover:text-text max-md:w-10"
        >
          <Icon icon={X} name="x" />
        </button>
      </div>
    );
  }
  if (below === undefined || below === null) return box;
  return (
    <div className="flex flex-col gap-1.5">
      {box}
      {below}
    </div>
  );
}
