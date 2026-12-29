import { Dialog as Base } from "@base-ui/react/dialog";
import { clsx } from "clsx";
import { X } from "lucide-react";
import {
  memo,
  useEffect,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { t } from "../i18n";
import { buttonClass } from "./Button";
import { Icon } from "./Icon";

/** On a phone a dialog is a sheet at the bottom of the screen, with a handle at its top. */
export const DIALOG_SHEET =
  "max-md:top-auto max-md:bottom-0 max-md:left-0 max-md:max-h-[90dvh] max-md:max-w-none max-md:translate-none max-md:border-x-0 max-md:border-b-0 max-md:p-5 max-md:pt-8.5 max-md:before:absolute max-md:before:top-2.5 max-md:before:left-1/2 max-md:before:h-1 max-md:before:w-[34px] max-md:before:-translate-x-1/2 max-md:before:rounded-full max-md:before:bg-border-raised";

const SIZES = {
  md: "max-w-120",
  wide: "max-w-[522px]",
  matrix: "max-w-150",
  picker: "max-w-[564px]",
  library: "max-w-[742px]",
  // It hangs from a fixed height, so that its input stays in place while the results change; on a
  // phone it covers the screen.
  palette:
    "top-28! max-h-[min(40.5rem,calc(100dvh-10rem))]! max-w-[676px] translate-y-0! overflow-hidden max-md:inset-0! max-md:max-h-none! max-md:max-w-none max-md:translate-x-0! max-md:border-0",
} as const;

/** The button "Close" in the top corner of a dialog. */
export const DIALOG_CLOSE = buttonClass(
  "ghost",
  "absolute top-4 right-4 w-control px-0! max-md:top-6 max-md:right-2.5",
);

/** Why a dialog asks to close: Escape, a press outside it, or anything else (a close button). */
export type CloseReason = "escape" | "outside" | "other";

function reasonOf(details: { reason?: unknown } | undefined): CloseReason {
  const reason = details?.reason;
  if (reason === "escape-key") return "escape";
  if (reason === "outside-press") return "outside";
  return "other";
}

interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean, reason: CloseReason) => void;
  title: string;
  description?: string;
  initialFocus?: RefObject<HTMLElement | null> | (() => HTMLElement | null);
  /** The element that gets focus on close; `false` leaves focus where it is. */
  finalFocus?: () => HTMLElement | boolean | null;
  variant?: "center" | "sheet";
  /** `palette`: the command palette's 676 px, its content running to the edges. */
  size?: keyof typeof SIZES;
  /** The title names the dialog but is not shown. */
  titleHidden?: boolean;
  /** A button "Close" beside the title, for a dialog whose own buttons do not cancel. */
  closeButton?: boolean;
  fit?: boolean;
  onKeyDown?: (event: KeyboardEvent<HTMLDivElement>) => void;
  children: ReactNode;
}

/**
 * What a dialog shows, held as it was from the moment it closes: its caller may already have let go
 * of what it was about, while the slide-over still slides out.
 */
const Held = memo(
  function Held({ children }: { closing: boolean; children: ReactNode }) {
    return children;
  },
  (_before, after) => after.closing,
);

/**
 * A modal dialog with a title; `children` is its content and actions. `variant` `sheet` slides in
 * from the right edge (a slide-over), out again when it closes, and is stacked over an open dialog: its title stays above what
 * scrolls. With `fit` the content gets the height that is left, so that a list in it scrolls and the
 * dialog does not. `onOpenChange` gets why it
 * closes; focus moves to `initialFocus` on open and to `finalFocus` on close. `onKeyDown` is the
 * popup's: React key events bubble through portals, so it also gets the keys of every dialog its
 * content opens (`ownKey` of lib/shortcuts tells them apart).
 *
 * Until it first opens it renders nothing: a page of blocks holds many fields with their dialogs.
 */
export function Dialog(props: DialogProps) {
  const [used, setUsed] = useState(props.open);
  if (props.open && !used) setUsed(true);
  return used ? <Mounted {...props} /> : null;
}

function Mounted({
  open,
  onOpenChange,
  title,
  description,
  initialFocus,
  finalFocus,
  variant = "center",
  size = "md",
  titleHidden = false,
  closeButton = false,
  fit = false,
  onKeyDown,
  children,
}: DialogProps) {
  const sheet = variant === "sheet";
  // A slide-over that mounts for its first opening mounts closed and opens right after: only a change
  // of `open` gives the slide a place to start from.
  const [ready, setReady] = useState(!sheet);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setReady(true);
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, []);
  const heading = (
    <Base.Title
      className={
        titleHidden ? "sr-only" : clsx("text-dialog font-semibold", closeButton && "pr-12")
      }
    >
      <Held closing={!open}>{title}</Held>
    </Base.Title>
  );
  const close = closeButton ? (
    <Base.Close
      aria-label={t("common.close")}
      className={sheet ? buttonClass("ghost", "-mr-2 ml-auto w-control px-0!") : DIALOG_CLOSE}
    >
      <Icon icon={X} name="x" />
    </Base.Close>
  ) : null;
  return (
    <Base.Root
      open={open && ready}
      onOpenChange={(next, details) => {
        onOpenChange(next, reasonOf(details));
      }}
    >
      <Base.Portal>
        {/* Base UI leaves out the backdrop of a nested dialog; this one keeps the dialog beneath out
            of reach, and a press on it asks this dialog to close. */}
        <Base.Backdrop
          forceRender
          className={clsx(
            "fixed inset-0 z-40 bg-overlay",
            sheet &&
              "transition-opacity duration-(--duration-slow) ease-standard data-ending-style:opacity-0 data-starting-style:opacity-0",
          )}
        />
        {/* `data-modal` tells the screens' window shortcuts that a dialog is open (lib/shortcuts). */}
        <Base.Popup
          data-modal=""
          {...(initialFocus === undefined
            ? {}
            : {
                initialFocus:
                  typeof initialFocus === "function" ? () => initialFocus() ?? true : initialFocus,
              })}
          {...(finalFocus === undefined ? {} : { finalFocus: () => finalFocus() ?? true })}
          {...(onKeyDown === undefined ? {} : { onKeyDown })}
          className={clsx(
            "z-40 flex flex-col border-border-default bg-surface-raised text-text shadow-modal",
            sheet
              ? "fixed top-0 right-0 h-full w-full max-w-[505px] border-l transition-transform duration-(--duration-slow) ease-standard data-ending-style:translate-x-full data-starting-style:translate-x-full"
              : clsx(
                  "fixed top-[45%] left-1/2 max-h-[85vh] w-full -translate-x-1/2 -translate-y-1/2 border",
                  size !== "palette" && clsx("scroll-pb-24 overflow-y-auto p-6", DIALOG_SHEET),
                  SIZES[size],
                ),
          )}
        >
          {sheet ? (
            <div className="flex min-h-[69px] shrink-0 items-center border-b border-border-default px-6 py-3 max-md:px-5">
              {heading}
              {close}
            </div>
          ) : (
            <>
              {heading}
              {close}
            </>
          )}
          {description === undefined ? null : (
            <Base.Description
              className={clsx("mt-2 text-base text-body", sheet && "px-6 pt-4 max-md:px-5")}
            >
              {description}
            </Base.Description>
          )}
          <div
            {...(sheet ? { "data-slide-over": "" } : {})}
            className={
              sheet
                ? "flex min-h-0 flex-1 scroll-pb-24 flex-col overflow-y-auto p-6 max-md:p-5"
                : clsx(
                    titleHidden ? undefined : "mt-4",
                    fit
                      ? "flex min-h-0 flex-col"
                      : size === "palette"
                        ? "flex min-h-0 flex-1 flex-col"
                        : "shrink-0",
                  )
            }
          >
            <Held closing={!open}>{children}</Held>
          </div>
        </Base.Popup>
      </Base.Portal>
    </Base.Root>
  );
}
