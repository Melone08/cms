import { Select } from "@base-ui/react/select";
import { Toolbar as Base } from "@base-ui/react/toolbar";
import { clsx } from "clsx";
import { Check, ChevronDown, Ellipsis } from "lucide-react";
import { forwardRef, useRef, type ReactNode } from "react";
import { Icon } from "./Icon";
import { Menu, type MenuItem } from "./Menu";

/** On a phone the buttons share the row, so that they stay on one line at every width. */
const BUTTON =
  "inline-flex size-8 shrink-0 items-center justify-center rounded-md text-body hover:bg-surface-sunken data-disabled:text-muted max-md:h-11 max-md:w-auto max-md:max-w-11 max-md:min-w-6 max-md:flex-1";

/** Keeps the selection of an editor: a press on a control must not take focus from it first. */
function keepFocus(event: { preventDefault: () => void }): void {
  event.preventDefault();
}

/**
 * A `toolbar` named `label` with roving focus: Tab enters it once, on the last focused button, and
 * ArrowLeft and ArrowRight move between its buttons.
 */
export function Toolbar({
  label,
  disabled,
  children,
}: {
  label: string;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <Base.Root
      aria-label={label}
      disabled={disabled}
      className="flex flex-wrap items-center gap-[3px] rounded-t-[1px] border-b border-border-default bg-surface-subtle px-2 py-1.5 max-md:flex-nowrap"
    >
      {children}
    </Base.Root>
  );
}

/** A rule between two groups of controls. */
export function ToolbarRule() {
  return <Base.Separator className="mx-px h-[18px] w-px bg-border-default" />;
}

/** Omit pressed for a one-shot action. Disabled buttons stay focusable. */
export const ToolbarToggle = forwardRef<
  HTMLButtonElement,
  {
    label: string;
    pressed?: boolean | undefined;
    disabled?: boolean;
    onPress: () => void;
    children: ReactNode;
  }
>(function ToolbarToggle({ label, pressed, disabled, onPress, children }, ref) {
  return (
    <Base.Button
      ref={ref}
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      disabled={disabled}
      focusableWhenDisabled
      onMouseDown={keepFocus}
      onClick={onPress}
      className={clsx(BUTTON, pressed && "bg-accent-subtle text-accent!")}
    >
      {children}
    </Base.Button>
  );
});

/**
 * A select among the controls, such as the style of a paragraph. A choice moves the focus to
 * `finalFocus`; closing the list without one leaves it on the select.
 */
export function ToolbarSelect<V extends string>({
  label,
  value,
  text,
  options,
  onValueChange,
  finalFocus,
}: {
  label: string;
  /** `null` when the selection is none of the options; `text` is what the select shows. */
  value: V | null;
  text: string;
  options: readonly { value: V; label: string }[];
  onValueChange: (value: V) => void;
  finalFocus: () => HTMLElement;
}) {
  const chose = useRef(false);
  return (
    <Select.Root
      items={options}
      value={value}
      onOpenChange={(open) => {
        if (open) chose.current = false;
      }}
      onValueChange={(next) => {
        if (next === null) return;
        chose.current = true;
        onValueChange(next);
      }}
    >
      <Base.Button
        render={<Select.Trigger />}
        aria-label={`${label}: ${text}`}
        className="inline-flex h-8 min-w-26 items-center justify-between gap-3 rounded-md px-[7px] text-sm text-body hover:bg-surface-sunken data-disabled:text-muted"
      >
        <span>{text}</span>
        <Select.Icon className="text-muted [&>svg]:size-3.5">
          <Icon icon={ChevronDown} name="chevron-down" />
        </Select.Icon>
      </Base.Button>
      <Select.Portal>
        <Select.Positioner sideOffset={4} alignItemWithTrigger={false} className="z-50">
          <Select.Popup
            finalFocus={() => (chose.current ? finalFocus() : true)}
            className="min-w-44 border border-border-default bg-surface-raised p-[5px] text-text shadow-overlay"
          >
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

/** The controls a phone has no room for, in a menu. */
export function ToolbarMenu({
  label,
  items,
  finalFocus,
}: {
  label: string;
  items: readonly MenuItem[];
  finalFocus: () => HTMLElement | boolean;
}) {
  return (
    <Menu
      label={label}
      sheetTitle={label}
      triggerRender={<Base.Button />}
      triggerClassName={clsx(BUTTON, "data-popup-open:bg-surface-sunken")}
      trigger={<Icon icon={Ellipsis} name="ellipsis" />}
      items={items}
      finalFocus={finalFocus}
    />
  );
}
