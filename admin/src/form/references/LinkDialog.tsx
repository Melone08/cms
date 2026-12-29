// The dialog that edits a link, of a link field and of rich text: the link editor with "Apply",
// "Cancel" and, for a link that is there, "Remove link". Nothing changes before "Apply".

import { useState } from "react";
import { useSchema } from "../../data/schema";
import { t } from "../../i18n";
import type { LinkAnswer } from "../../richtext/linkEditor";
import { Button } from "../../ui/Button";
import { Dialog } from "../../ui/Dialog";
import { DialogActions } from "../../ui/DialogActions";
import { LINK_TYPES, markProblem } from "../validation/link";
import { LinkEditor, type LinkValue } from "./LinkEditor";

interface LinkDialogProps {
  /** The id of the editor in the dialog. */
  id: string;
  open: boolean;
  /** The link there is, or `null` to add one. */
  current: Record<string, unknown> | null;
  /** The text of the link; `null` leaves "Link text" out. */
  text: string | null;
  linkTypes: readonly string[];
  onAnswer: (answer: LinkAnswer) => void;
  /** Where focus goes when the dialog closes. */
  finalFocus: () => HTMLElement | null;
}

export function LinkDialog(props: LinkDialogProps) {
  return (
    <Dialog
      open={props.open}
      onOpenChange={(next) => {
        if (!next) props.onAnswer({ action: "cancel" });
      }}
      title={props.current === null ? t("link.add") : t("link.edit")}
      closeButton
      initialFocus={() => document.getElementById(`${props.id}-target`)}
      finalFocus={props.finalFocus}
    >
      {props.open ? <Body {...props} /> : null}
    </Dialog>
  );
}

function isLink(value: unknown): value is LinkValue {
  const type = (value as { type?: unknown } | null)?.type;
  return LINK_TYPES.some((candidate) => candidate === type);
}

function Body({ id, current, text, linkTypes, onAnswer }: LinkDialogProps) {
  const schema = useSchema();
  // Without a link the draft holds the text only, so that "Link text" starts with it.
  const [draft, setDraft] = useState<Record<string, unknown> | null>({ ...current, text });
  const [attempted, setAttempted] = useState(false);

  const apply = () => {
    setAttempted(true);
    if (!isLink(draft)) return;
    if (markProblem(draft, schema?.schema.rich_text?.url_schemes ?? ["http", "https"]) !== null) {
      return;
    }
    const { text: typed, ...link } = draft;
    onAnswer({ action: "apply", link, text: typeof typed === "string" ? typed : null });
  };

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        // React hands the event on to the form that opened the dialog.
        event.stopPropagation();
        apply();
      }}
    >
      <LinkEditor
        id={id}
        types={linkTypes}
        value={draft}
        onChange={setDraft}
        withText={text !== null}
        ownProblems
        revealProblems={attempted}
      />
      <DialogActions
        start={
          current === null ? undefined : (
            <Button
              variant="link"
              className="text-danger!"
              onClick={() => {
                onAnswer({ action: "remove" });
              }}
            >
              {t("link.remove")}
            </Button>
          )
        }
      >
        <Button
          onClick={() => {
            onAnswer({ action: "cancel" });
          }}
        >
          {t("common.cancel")}
        </Button>
        <Button variant="primary" type="submit">
          {t("link.apply")}
        </Button>
      </DialogActions>
    </form>
  );
}
