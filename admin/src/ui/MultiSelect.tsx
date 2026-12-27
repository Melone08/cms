import { Select } from "@base-ui/react/select";
import { clsx } from "clsx";
import { Check, ChevronDown, X } from "lucide-react";
import { useRef } from "react";
import { t } from "../i18n";
import { Icon } from "./Icon";
import type { SelectControlOption } from "./SelectControl";

/**
 * A select of several options without its own label, named by the element `labelledBy` points at: a
 * `combobox` whose list stays open while options are chosen, with a chip that can be removed for
 * each chosen one. `onValueChange` gets the values in the order of `options`.
 */
export function MultiSelect({
  id,
  labelledBy,
  describedBy,
  invalid,
  required,
  value,
  options,
  placeholder,
  onValueChange,
  onBlur,
  disabled = false,
}: {
  id: string;
  labelledBy: string;
  describedBy?: string | undefined;
  invalid?: boolean;
  required?: boolean;
  value: readonly string[];
  options: readonly SelectControlOption[];
  /** What the control says while nothing is chosen. */
  placeholder: string;
  onValueChange: (value: string[]) => void;
  onBlur?: () => void;
  disabled?: boolean;
}) {
  const chosen = options.filter((option) => value.includes(option.value));
  const trigger = useRef<HTMLButtonElement>(null);
  const write = (values: readonly string[]) => {
    onValueChange(
      options.map((option) => option.value).filter((candidate) => values.includes(candidate)),
    );
  };

  return (
    <Select.Root
      multiple
      items={options}
      value={chosen.map((option) => option.value)}
      disabled={disabled}
      onValueChange={write}
    >
      {/* The control lies under the chips, so their buttons are beside it and not inside it. */}
      <div className="relative">
        <Select.Trigger
          ref={trigger}
          id={id}
          aria-labelledby={labelledBy}
          aria-describedby={describedBy}
          aria-invalid={invalid === true ? true : undefined}
          aria-required={required === true ? true : undefined}
          onBlur={onBlur}
          className="field absolute inset-0 flex items-center justify-end rounded-md border border-border-strong bg-surface px-3 aria-invalid:border-danger data-disabled:bg-surface-sunken"
        >
          <span className="sr-only">{chosen.map((option) => option.label).join(", ")}</span>
          <Select.Icon className="text-muted">
            <Icon icon={ChevronDown} name="chevron-down" />
          </Select.Icon>
        </Select.Trigger>
        <div className="pointer-events-none relative flex min-h-field flex-wrap items-center gap-[5px] py-1.5 pr-10 pl-3">
          {chosen.length === 0 ? (
            <span className="text-field text-muted">{placeholder}</span>
          ) : null}
          {chosen.map((option) => (
            <span
              key={option.value}
              className={clsx(
                "inline-flex h-6 max-w-full items-center rounded-sm pr-2 text-xs font-medium text-body max-md:h-8 max-md:text-sm",
                disabled ? "bg-bg pl-2" : "bg-surface-sunken",
              )}
            >
              {disabled ? null : (
                <button
                  type="button"
                  aria-label={t("field.removeItem", { label: option.label })}
                  onClick={() => {
                    write(value.filter((candidate) => candidate !== option.value));
                    trigger.current?.focus();
                  }}
                  className="pointer-events-auto inline-flex h-full w-6 shrink-0 items-center justify-center rounded-sm hover:text-text max-md:w-8 [&>svg]:size-[13px]"
                >
                  <Icon icon={X} name="x" />
                </button>
              )}
              <span aria-hidden="true" className="truncate">
                {option.label}
              </span>
            </span>
          ))}
        </div>
      </div>
      <Select.Portal>
        <Select.Positioner sideOffset={4} alignItemWithTrigger={false} className="z-50">
          <Select.Popup className="max-h-(--available-height) min-w-(--anchor-width) overflow-y-auto border border-border-default bg-surface-raised p-[5px] text-text shadow-overlay">
            <Select.List>
              {options.map((option) => (
                <Select.Item
                  key={option.value}
                  value={option.value}
                  className="grid min-h-control cursor-default grid-cols-[1rem_1fr] items-center gap-2 rounded-sm px-2.5 py-1.5 text-base data-highlighted:bg-surface-sunken"
                >
                  <Select.ItemIndicator>
                    <Icon icon={Check} name="check" />
                  </Select.ItemIndicator>
                  <Select.ItemText className="col-start-2">{option.label}</Select.ItemText>
                </Select.Item>
              ))}
            </Select.List>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  );
}
