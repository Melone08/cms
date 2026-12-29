import { Radio } from "@base-ui/react/radio";
import { RadioGroup as Base } from "@base-ui/react/radio-group";
import { useId } from "react";

export interface ChoiceCard<V extends string> {
  value: V;
  label: string;
  /** What choosing it does. */
  description: string;
}

/**
 * A labelled group of radio buttons in boxes below each other, each with what it does under its
 * label. For the few choices of a dialog that need explaining; `RadioGroup` has only labels.
 */
export function ChoiceCards<V extends string>({
  label,
  value,
  options,
  onValueChange,
}: {
  label: string;
  value: V;
  options: readonly ChoiceCard<V>[];
  onValueChange: (value: V) => void;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-2.5">
      <span id={id} className="text-base font-medium text-text">
        {label}
      </span>
      <Base
        aria-labelledby={id}
        value={value}
        onValueChange={(next) => {
          const option = options.find((candidate) => candidate.value === next);
          if (option !== undefined) onValueChange(option.value);
        }}
        className="flex flex-col gap-2.5"
      >
        {options.map((option) => (
          <label
            key={option.value}
            className="flex items-start gap-[11px] rounded-md border border-border-raised px-3.5 py-[13px] has-data-checked:border-accent has-data-checked:bg-accent-subtle"
          >
            <Radio.Root
              value={option.value}
              aria-labelledby={`${id}-${option.value}`}
              aria-describedby={`${id}-${option.value}-text`}
              className="mt-px flex size-[17px] shrink-0 items-center justify-center rounded-full border border-border-strong bg-surface data-checked:border-accent"
            >
              <Radio.Indicator className="size-2 rounded-full bg-accent data-unchecked:hidden" />
            </Radio.Root>
            <span className="flex min-w-0 flex-col gap-1 wrap-anywhere">
              <span id={`${id}-${option.value}`} className="text-base font-medium text-text">
                {option.label}
              </span>
              <span id={`${id}-${option.value}-text`} className="text-sm text-muted">
                {option.description}
              </span>
            </span>
          </label>
        ))}
      </Base>
    </div>
  );
}
