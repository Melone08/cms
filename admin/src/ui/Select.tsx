import { Select as Base } from "@base-ui/react/select";
import { clsx } from "clsx";
import { Check, ChevronDown, type LucideIcon } from "lucide-react";
import { FIELD } from "./field";
import { Icon } from "./Icon";

export interface SelectOption<V extends string> {
  value: V;
  label: string;
}

/** A labelled select over a short list of options. */
export function Select<V extends string>({
  label,
  value,
  options,
  onValueChange,
  disabled,
  hideLabel = false,
  compact = false,
  narrow = false,
  valueText,
  icon,
}: {
  label: string;
  value: V;
  options: readonly SelectOption<V>[];
  onValueChange: (value: V) => void;
  disabled?: boolean;
  /** Keeps the label for assistive technology only, as in a toolbar of filters. */
  hideLabel?: boolean;
  /** Small, with a muted label, and as wide as its place: the sides of a comparison. */
  compact?: boolean;
  /** No wider than its value needs, in a toolbar with little room. */
  narrow?: boolean;
  /** Shows instead of the chosen option's label: what a filter filters by while it is off. */
  valueText?: string | undefined;
  /** Stands before the value. */
  icon?: LucideIcon;
}) {
  return (
    <Base.Root
      items={options}
      value={value}
      disabled={disabled}
      onValueChange={(next) => {
        const option = options.find((candidate) => candidate.value === next);
        if (option !== undefined) onValueChange(option.value);
      }}
    >
      <div className={clsx("flex min-w-0 flex-col", compact ? "gap-1.5" : "gap-[7px]")}>
        <Base.Label
          className={
            hideLabel
              ? "sr-only"
              : compact
                ? "text-xs text-muted"
                : "text-base font-medium text-text"
          }
        >
          {label}
        </Base.Label>
        <Base.Trigger
          className={clsx(
            FIELD,
            "flex items-center justify-between gap-3",
            compact ? "w-full min-w-0" : narrow ? "min-w-33" : "min-w-48",
            // Without its label it stands in a toolbar, at the height of the buttons beside it.
            hideLabel || compact ? "h-control" : "h-field",
          )}
        >
          {icon === undefined ? (
            <Base.Value className={compact ? "truncate" : undefined}>{valueText}</Base.Value>
          ) : (
            <span className="flex min-w-0 items-center gap-[9px] [&>svg]:shrink-0 [&>svg]:text-muted">
              <Icon icon={icon} name="value" />
              <Base.Value className="truncate">{valueText}</Base.Value>
            </span>
          )}
          <Base.Icon className="text-muted">
            <Icon icon={ChevronDown} name="chevron-down" />
          </Base.Icon>
        </Base.Trigger>
      </div>
      <Base.Portal>
        <Base.Positioner sideOffset={4} className="z-50">
          <Base.Popup className="min-w-(--anchor-width) border border-border-default bg-surface-raised p-[5px] text-text shadow-overlay">
            <Base.List>
              {options.map((option) => (
                <Base.Item
                  key={option.value}
                  value={option.value}
                  className="grid cursor-default grid-cols-[1rem_1fr] min-h-control items-center gap-2 rounded-sm px-2.5 py-1.5 text-base data-highlighted:bg-surface-sunken"
                >
                  <Base.ItemIndicator>
                    <Icon icon={Check} name="check" />
                  </Base.ItemIndicator>
                  <Base.ItemText className="col-start-2">{option.label}</Base.ItemText>
                </Base.Item>
              ))}
            </Base.List>
          </Base.Popup>
        </Base.Positioner>
      </Base.Portal>
    </Base.Root>
  );
}
