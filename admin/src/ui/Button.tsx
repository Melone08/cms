import { clsx } from "clsx";
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";

/** `link` is an action that reads as a link, such as "Add alt text" beside what it is about. */
export type ButtonVariant = "primary" | "secondary" | "danger" | "ghost" | "link";

/** `sm` is a button in a row of a form, 32 px tall; on a phone every button is a touch target. */
export type ButtonSize = "md" | "sm";

/** A disabled button is flat and grey; a ghost button has no fill to lose, so it fades. */
const OFF =
  "disabled:border-transparent disabled:bg-surface-sunken disabled:text-muted disabled:shadow-none aria-disabled:border-transparent aria-disabled:bg-surface-sunken aria-disabled:text-muted aria-disabled:shadow-none";

const VARIANTS: Record<ButtonVariant, string> = {
  primary: `bg-accent text-on-accent shadow-button hover:bg-accent-hover border-transparent ${OFF}`,
  secondary: `bg-surface text-text border-border-strong hover:bg-surface-sunken ${OFF}`,
  danger: `bg-danger text-on-accent shadow-button border-transparent ${OFF}`,
  ghost:
    "bg-transparent text-body border-transparent hover:bg-surface-sunken disabled:opacity-50 aria-disabled:opacity-50",
  link: "border-transparent text-accent hover:text-accent-hover disabled:text-muted aria-disabled:text-muted [&_svg]:size-3.5",
};

const SIZES: Record<ButtonSize, string> = {
  md: "h-control px-3 text-base",
  sm: "h-8 px-3 text-sm max-md:h-control",
};

/**
 * The classes of a button, for a menu's trigger that looks like one. Only the hover fades: a button
 * that becomes available has its full contrast at once.
 */
export function buttonClass(
  variant: ButtonVariant,
  className?: string,
  size: ButtonSize = "md",
): string {
  return clsx(
    "inline-flex shrink-0 items-center justify-center gap-[7px] rounded-md border font-medium whitespace-nowrap hover:transition-colors hover:duration-(--duration-fast) [&_svg]:shrink-0",
    variant === "link" ? "-mx-px h-6 text-sm max-md:h-8" : SIZES[size],
    VARIANTS[variant],
    className,
  );
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** While true the button is disabled and marked busy; the action's result ends it. */
  busy?: boolean;
  children: ReactNode;
}

/** A button. One coloured primary action per view; destructive actions use `danger`. */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = "secondary",
    size = "md",
    busy = false,
    type = "button",
    className,
    disabled,
    children,
    ...rest
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled === true || busy}
      aria-busy={busy ? true : undefined}
      className={buttonClass(variant, className, size)}
      {...rest}
    >
      {children}
    </button>
  );
});

/** A button that shows only an icon; its accessible name is `label`. */
export const IconButton = forwardRef<
  HTMLButtonElement,
  Omit<ButtonProps, "children" | "aria-label"> & { label: string; children: ReactNode }
>(function IconButton(
  { label, variant = "ghost", size = "md", className, children, ...rest },
  ref,
) {
  return (
    <Button
      ref={ref}
      variant={variant}
      size={size}
      aria-label={label}
      className={clsx(size === "sm" ? "w-8 max-md:w-control" : "w-control", "px-0!", className)}
      {...rest}
    >
      {children}
    </Button>
  );
});
