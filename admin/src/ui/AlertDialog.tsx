import { AlertDialog as Base } from "@base-ui/react/alert-dialog";
import { clsx } from "clsx";
import type { ReactNode, RefObject } from "react";
import { X } from "lucide-react";
import { t } from "../i18n";
import { buttonClass } from "./Button";
import { DIALOG_CLOSE, DIALOG_SHEET } from "./Dialog";
import { DialogActions } from "./DialogActions";
import { Icon } from "./Icon";

/**
 * A dialog that asks to confirm or cancel; `children` holds its buttons, `body` what it explains
 * beyond `description`. `initialFocus` is the least destructive button.
 */
export function AlertDialog({
  open,
  onOpenChange,
  title,
  description,
  body,
  initialFocus,
  finalFocus,
  closeButton = false,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  body?: ReactNode;
  initialFocus?: RefObject<HTMLElement | null>;
  /** Where focus goes when the dialog closes; the element focused before it opened by default. */
  finalFocus?: () => HTMLElement | null;
  /** A button "Close" beside the title, for a dialog without a button of that name. */
  closeButton?: boolean;
  children: ReactNode;
}) {
  return (
    <Base.Root
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
      }}
    >
      <Base.Portal>
        {/* Base UI leaves out the backdrop of a nested dialog; this one keeps the dialog beneath out
            of reach. */}
        <Base.Backdrop forceRender className="fixed inset-0 z-40 bg-overlay" />
        {/* `data-modal` tells the screens' window shortcuts that a dialog is open (lib/shortcuts). */}
        <Base.Popup
          data-modal=""
          {...(initialFocus === undefined ? {} : { initialFocus })}
          {...(finalFocus === undefined ? {} : { finalFocus: () => finalFocus() ?? true })}
          className={clsx(
            "fixed top-[45%] left-1/2 z-40 max-h-[85vh] w-full max-w-120 -translate-x-1/2 -translate-y-1/2 overflow-y-auto border border-border-default bg-surface-raised p-6 text-text shadow-modal",
            DIALOG_SHEET,
          )}
        >
          <Base.Title
            className={
              closeButton ? "pr-12 text-dialog font-semibold" : "text-dialog font-semibold"
            }
          >
            {title}
          </Base.Title>
          {closeButton ? (
            <Base.Close aria-label={t("common.close")} className={DIALOG_CLOSE}>
              <Icon icon={X} name="x" />
            </Base.Close>
          ) : null}
          {description === undefined ? null : (
            <Base.Description className="mt-2 text-base text-body">{description}</Base.Description>
          )}
          {body === undefined ? null : <div className="mt-4">{body}</div>}
          <div className="mt-4">
            <DialogActions>{children}</DialogActions>
          </div>
        </Base.Popup>
      </Base.Portal>
    </Base.Root>
  );
}

/** A button that closes the alert dialog. */
export function AlertDialogClose({
  children,
  onClick,
}: {
  children: ReactNode;
  onClick?: () => void;
}) {
  return (
    <Base.Close onClick={onClick} className={buttonClass("secondary")}>
      {children}
    </Base.Close>
  );
}
