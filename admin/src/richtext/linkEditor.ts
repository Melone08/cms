// What a link dialog answers, and the way for a test to answer in place of the dialog that the rich
// text "Link" control opens: a link editor of its own through the context.

import { createContext } from "react";

/**
 * The answer of a link editor: apply `link` (a link object without `text`) with `text`, the text of
 * the link (`null` or absent leaves it as it is), remove the link, or cancel.
 */
export type LinkAnswer =
  | { action: "apply"; link: Record<string, unknown>; text?: string | null }
  | { action: "remove" }
  | { action: "cancel" };

/** A link editor that answers in place of the dialog; `current` is the selection's link. */
export type LinkEditorOverride = (current: Record<string, unknown> | null) => Promise<LinkAnswer>;

export const LinkEditorContext = createContext<LinkEditorOverride | null>(null);
