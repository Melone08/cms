import { clsx } from "clsx";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Icon } from "./Icon";

/** A remark in a dialog or a form, with an icon: what an action also does, or what holds it up. */
export function Notice({
  tone = "neutral",
  icon,
  children,
}: {
  tone?: "neutral" | "info" | "success" | "warning";
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <div
      className={clsx(
        "flex items-start gap-2.5 rounded-md px-3.5 py-3 text-base",
        tone === "neutral" && "bg-surface-subtle text-body [&>svg]:text-muted",
        tone === "info" && "bg-info-subtle font-medium text-info",
        tone === "success" && "bg-success-subtle font-medium text-success",
        tone === "warning" && "bg-warning-subtle text-text [&>svg]:text-warning",
        "[&>svg]:my-0.5 [&>svg]:shrink-0",
      )}
    >
      <Icon icon={icon} name="notice" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
