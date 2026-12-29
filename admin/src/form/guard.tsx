import { useEffect, useRef, useState, type ReactNode } from "react";
import { useAdminRouter, type AdminRouter } from "../app/adminRouter";
import { t } from "../i18n";
import { AlertDialog } from "../ui/AlertDialog";
import { Button } from "../ui/Button";

interface Held {
  isDirty: () => boolean;
  ask: () => Promise<boolean>;
}

/** The guards of the dirty forms on the screen; the router itself holds one. */
const heldBy = new WeakMap<AdminRouter, Held[]>();

/** Adds a form's guard to the router; the function it returns takes only that one away. */
function hold(router: AdminRouter, guard: Held): () => void {
  const held = heldBy.get(router) ?? [];
  heldBy.set(router, held);
  // One question for the screen: leaving it leaves every form on it.
  const leave = () => held.find((entry) => entry.isDirty())?.ask() ?? Promise.resolve(true);
  held.push(guard);
  router.setGuard(leave);
  return () => {
    held.splice(held.indexOf(guard), 1);
    router.setGuard(held.length === 0 ? null : leave);
  };
}

/**
 * The unsaved-changes guard of a dirty form: in-app navigation asks "Leave without saving?", and
 * leaving the document asks the browser's own question. Both are removed as soon as the form is
 * clean; `isDirty` says so before the next render does. Returns the guard's dialog, which the form
 * renders.
 */
export function useUnsavedGuard(
  dirty: boolean,
  title: string,
  { onDiscard, isDirty }: { onDiscard?: () => void; isDirty?: () => boolean } = {},
): ReactNode {
  const router = useAdminRouter();
  const [pending, setPending] = useState<((leave: boolean) => void) | null>(null);
  const stayRef = useRef<HTMLButtonElement>(null);
  const isDirtyRef = useRef(isDirty);
  useEffect(() => {
    isDirtyRef.current = isDirty;
  });

  useEffect(() => {
    // A clean form leaves the router's guard alone: another form on the screen (a leaf form beside
    // a dialog's form) may hold it. The cleanup removes the guard this form set.
    if (!dirty) return undefined;
    const release = hold(router, {
      isDirty: () => isDirtyRef.current?.() ?? true,
      ask: () =>
        new Promise<boolean>((resolve) => {
          setPending(() => resolve);
        }),
    });
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      release();
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, [dirty, router]);

  const answer = (leave: boolean) => {
    if (leave) onDiscard?.();
    pending?.(leave);
    setPending(null);
  };

  return (
    <AlertDialog
      open={pending !== null}
      onOpenChange={(open) => {
        if (!open) answer(false);
      }}
      title={t("guard.title")}
      description={t("guard.text", { title })}
      closeButton
      initialFocus={stayRef}
    >
      <Button
        ref={stayRef}
        onClick={() => {
          answer(false);
        }}
      >
        {t("guard.stay")}
      </Button>
      <Button
        variant="danger"
        onClick={() => {
          answer(true);
        }}
      >
        {t("guard.discard")}
      </Button>
    </AlertDialog>
  );
}
