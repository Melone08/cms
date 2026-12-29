import { clsx } from "clsx";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Icon } from "./Icon";

export type Tone = "neutral" | "success" | "warning" | "danger";

const TONES: Record<Tone, string> = {
  neutral: "bg-surface-sunken text-body",
  success: "bg-success-subtle text-success",
  warning: "bg-warning-subtle text-warning",
  danger: "bg-danger-subtle text-danger",
};

/** A small label in a tone; the text carries the meaning, the colour repeats it. */
export function ToneBadge({
  tone,
  icon,
  children,
}: {
  tone: string;
  icon?: LucideIcon;
  children: ReactNode;
}) {
  const known: Tone = tone in TONES ? (tone as Tone) : "neutral";
  return (
    <span
      data-tone={known}
      className={clsx(
        "inline-flex h-[23px] items-center gap-[5px] rounded-sm px-2 text-xs font-medium whitespace-nowrap [&>svg]:size-[13px]",
        TONES[known],
      )}
    >
      {icon === undefined ? null : <Icon icon={icon} name="badge" />}
      {children}
    </span>
  );
}
