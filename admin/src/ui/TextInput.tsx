import { clsx } from "clsx";
import { Eye, EyeOff } from "lucide-react";
import {
  forwardRef,
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
  type InputHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { t } from "../i18n";
import { FIELD } from "./field";
import { FieldError } from "./FieldError";
import { Icon } from "./Icon";

interface FieldTexts {
  /** The visible label, above the control. */
  label: string;
  /** Help text below the label. */
  description?: string;
  /** What to fill in, below the control; a problem takes its place. */
  hint?: string;
  /** The problem of the field: shown below it, linked with `aria-describedby`, and `aria-invalid`. */
  error?: string | null;
}

/** The label, the control and its texts, wired for assistive technology. */
function Field({
  id,
  label,
  description,
  hint,
  error,
  required = false,
  children,
}: FieldTexts & { required?: boolean } & {
  id: string;
  children: (described: string | undefined) => React.ReactNode;
}) {
  const descriptionId = description === undefined ? undefined : `${id}-description`;
  const errorId = error === undefined || error === null ? undefined : `${id}-error`;
  const hintId = hint === undefined || errorId !== undefined ? undefined : `${id}-hint`;
  const described = [descriptionId, hintId, errorId].filter(Boolean).join(" ") || undefined;
  return (
    <div className="flex flex-col gap-[7px]">
      <label htmlFor={id} className="text-base font-medium text-text">
        {label}
        {required ? (
          <span aria-hidden="true" className="ml-1 text-accent">
            *
          </span>
        ) : null}
      </label>
      {description === undefined ? null : (
        <p id={descriptionId} className="text-sm text-muted">
          {description}
        </p>
      )}
      {children(described)}
      {hintId === undefined ? null : (
        <p id={hintId} className="text-sm text-muted">
          {hint}
        </p>
      )}
      {errorId === undefined ? null : <FieldError id={errorId}>{error}</FieldError>}
    </div>
  );
}

/** A labelled single-line input. */
export const TextInput = forwardRef<
  HTMLInputElement,
  FieldTexts &
    Omit<InputHTMLAttributes<HTMLInputElement>, "id"> & {
      /** Marks a required field with a "*"; `required` says so to assistive technology. */
      marked?: boolean;
    }
>(function TextInput({ label, description, hint, error, className, marked, ...rest }, ref) {
  const id = useId();
  const invalid = error !== undefined && error !== null;
  return (
    <Field
      id={id}
      label={label}
      description={description}
      hint={hint}
      error={error}
      required={marked}
    >
      {(described) => (
        <input
          ref={ref}
          id={id}
          aria-describedby={described}
          aria-invalid={invalid ? true : undefined}
          className={clsx(FIELD, "h-field w-full", className)}
          {...rest}
        />
      )}
    </Field>
  );
});

/**
 * A labelled password input with a button that shows what was typed. It hides it again once its
 * form is sent, so that a browser keeps it as a password.
 */
export const PasswordInput = forwardRef<
  HTMLInputElement,
  FieldTexts & Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "type">
>(function PasswordInput({ label, description, hint, error, className, ...rest }, ref) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useImperativeHandle(ref, () => input.current as HTMLInputElement);
  useEffect(() => {
    const form = input.current?.form;
    const hide = () => {
      setShown(false);
    };
    form?.addEventListener("submit", hide);
    return () => {
      form?.removeEventListener("submit", hide);
    };
  }, []);
  const invalid = error !== undefined && error !== null;
  return (
    <Field id={id} label={label} description={description} hint={hint} error={error}>
      {(described) => (
        <span className="relative flex">
          <input
            ref={input}
            id={id}
            aria-describedby={described}
            aria-invalid={invalid ? true : undefined}
            className={clsx(FIELD, "h-field w-full pr-11", className)}
            {...rest}
            type={shown ? "text" : "password"}
            autoCapitalize="none"
            spellCheck={false}
          />
          <button
            type="button"
            aria-label={t(shown ? "auth.password.hide" : "auth.password.show")}
            title={t(shown ? "auth.password.hide" : "auth.password.show")}
            className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-md text-muted hover:text-text"
            onClick={() => {
              setShown(!shown);
            }}
          >
            <Icon icon={shown ? EyeOff : Eye} name={shown ? "eye-off" : "eye"} />
          </button>
        </span>
      )}
    </Field>
  );
});

/** A labelled multi-line input. */
export const Textarea = forwardRef<
  HTMLTextAreaElement,
  FieldTexts & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "id">
>(function Textarea({ label, description, error, className, ...rest }, ref) {
  const id = useId();
  const invalid = error !== undefined && error !== null;
  return (
    <Field id={id} label={label} description={description} error={error}>
      {(described) => (
        <textarea
          ref={ref}
          id={id}
          aria-describedby={described}
          aria-invalid={invalid ? true : undefined}
          className={clsx(FIELD, "min-h-20 w-full py-2.5", className)}
          {...rest}
        />
      )}
    </Field>
  );
});
