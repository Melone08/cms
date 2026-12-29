// What the renderer shows when the server rejects a control's action: the control's own error
// text for the kind (or `kind:reason`), else the error toasts of the admin.

import { conflictReason, retryAfterSeconds, slugClashes, type AdminError } from "../data/errors";
import { t } from "../i18n";
import type { Toasts } from "../ui/Toast";
import { siteName, textOf, type TextScope } from "./texts";
import type { TextJson } from "./types";

/** The text a control or a form has of its own for an error, `null` when it has none. */
export function conflictText(
  error: AdminError,
  errors: Readonly<Record<string, TextJson>>,
): TextJson | null {
  const reason = conflictReason(error);
  return (
    (reason === null ? undefined : errors[`${error.kind}:${reason}`]) ?? errors[error.kind] ?? null
  );
}

/** Shows the toast of a rejected action. */
export function showActionError(
  error: AdminError,
  errors: Readonly<Record<string, TextJson>>,
  toasts: Toasts,
  scope: TextScope,
): void {
  const own = conflictText(error, errors);
  if (own !== null) {
    // The first path a sibling already uses, for a text that names it: `error.clash`.
    const first = slugClashes(error)?.[0];
    const clash =
      first === undefined ? null : { path: first.path, site: siteName(scope.schema, first.site) };
    toasts.error(
      textOf(own, {
        ...scope,
        data: { ...asRecord(scope.data), error: { ...error.payload, clash } },
      }),
    );
    return;
  }
  switch (error.kind) {
    case "permission_denied":
      toasts.error(t("error.actionDenied"));
      return;
    case "rate_limited":
      toasts.error(t("error.rateLimited", { seconds: retryAfterSeconds(error) ?? 0 }));
      return;
    default:
      toasts.persistent(t("error.actionFailed"));
  }
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
