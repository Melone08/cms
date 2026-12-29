import { CircleAlert, RefreshCw } from "lucide-react";
import type { ReactNode, Ref } from "react";
import { t } from "../i18n";
import { Button } from "../ui/Button";
import { EMPTY_HEADING, EmptyState } from "../ui/EmptyState";
import { Icon } from "../ui/Icon";
import { ScreenHeading } from "./ScreenHeading";

/** A screen that could not be shown: what went wrong, and what to do, in the place of the screen. */
export function ScreenError({
  title,
  text,
  children,
}: {
  title: string;
  text?: string;
  children: ReactNode;
}) {
  return (
    <EmptyState
      alert
      fill="screen"
      icon={CircleAlert}
      tone="danger"
      heading={<ScreenHeading title={title} className={EMPTY_HEADING} />}
      text={text ?? null}
    >
      {children}
    </EmptyState>
  );
}

/**
 * The load error of a screen, with "Try again". While `busy` the button is only marked so: disabled
 * it would lose the keyboard focus.
 */
export function LoadError({
  busy,
  onRetry,
  text,
  buttonRef,
}: {
  busy: boolean;
  onRetry: () => void;
  text?: string;
  buttonRef?: Ref<HTMLButtonElement>;
}) {
  return (
    <ScreenError title={t("error.load")} {...(text === undefined ? {} : { text })}>
      <Button
        ref={buttonRef}
        aria-busy={busy ? true : undefined}
        className="aria-busy:opacity-50"
        onClick={() => {
          if (!busy) onRetry();
        }}
      >
        <Icon icon={RefreshCw} name="refresh-cw" />
        {t("common.tryAgain")}
      </Button>
    </ScreenError>
  );
}
