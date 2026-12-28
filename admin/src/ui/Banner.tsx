import { clsx } from "clsx";
import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { Icon } from "./Icon";

/** How each tone looks; its icon tells it apart without the colour. */
const TONES = {
  info: { icon: Info, name: "info", box: "bg-info-subtle", ink: "text-info" },
  success: {
    icon: CircleCheck,
    name: "circle-check",
    box: "bg-success-subtle",
    ink: "text-success",
  },
  warning: {
    icon: TriangleAlert,
    name: "triangle-alert",
    box: "bg-warning-subtle",
    ink: "text-warning",
  },
  danger: {
    icon: CircleAlert,
    name: "circle-alert",
    box: "bg-danger-subtle",
    ink: "text-danger",
  },
} as const;

/**
 * A message above a screen's content: what is the case, with `children` as a second line, and
 * `actions` at its end. Where these do not fit beside the text they stand below it.
 */
export function Banner({
  tone = "info",
  title,
  actions,
  alert = tone === "danger",
  children,
}: {
  tone?: keyof typeof TONES;
  title: string;
  actions?: ReactNode;
  /** Announced at once, as an error is: a message that answers what the user just did. */
  alert?: boolean;
  children?: ReactNode;
}) {
  const look = TONES[tone];
  return (
    <div
      role={alert ? "alert" : "status"}
      className={clsx(
        "flex items-start gap-2.5 rounded-md px-[15px] py-[13px] text-base",
        look.box,
      )}
    >
      <span className={clsx("shrink-0 py-0.5", look.ink)}>
        <Icon icon={look.icon} name={look.name} />
      </span>
      <div className="flex min-w-0 flex-1 flex-wrap items-start gap-x-4 gap-y-2.5">
        <div className="flex min-w-0 flex-1 basis-64 flex-col gap-1 wrap-anywhere">
          <p className={clsx("font-medium", look.ink)}>{title}</p>
          {children === undefined ? null : <p className="text-sm text-body">{children}</p>}
        </div>
        {actions === undefined ? null : (
          <div className="flex flex-wrap items-center gap-3">{actions}</div>
        )}
      </div>
    </div>
  );
}
