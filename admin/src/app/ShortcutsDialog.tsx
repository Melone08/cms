// The "Keyboard shortcuts" dialog: the shortcut map by where a shortcut works, in the platform's form ("⌘K" or "Ctrl K").

import { clsx } from "clsx";
import { t, type MessageKey } from "../i18n";
import { shortcutText, type KeyNames } from "../lib/shortcuts";
import { Dialog } from "../ui/Dialog";
import { Kbd } from "../ui/Kbd";

/** The groups of the map; a row has its keys, or a fixed text such as "?", and what they do. */
const GROUPS: readonly {
  heading: MessageKey;
  rows: readonly { keys: readonly string[] | string; action: MessageKey }[];
}[] = [
  {
    heading: "shortcuts.group.everywhere",
    rows: [
      { keys: ["mod", "k"], action: "shortcuts.palette" },
      { keys: "?", action: "shortcuts.help" },
      { keys: "escape", action: "shortcuts.close" },
    ],
  },
  {
    heading: "shortcuts.group.form",
    rows: [
      { keys: ["mod", "s"], action: "shortcuts.save" },
      { keys: ["mod", "enter"], action: "shortcuts.createSelect" },
      { keys: ["mod", "alt", "p"], action: "shortcuts.preview" },
      { keys: ["mod", "b"], action: "shortcuts.bold" },
      { keys: ["mod", "i"], action: "shortcuts.italic" },
    ],
  },
  {
    heading: "shortcuts.group.search",
    rows: [{ keys: ["mod", "enter"], action: "shortcuts.newTab" }],
  },
];

export interface ShortcutsDialogProps {
  open: boolean;
  onClose: () => void;
  /** Where focus goes when the dialog closes. */
  finalFocus: () => HTMLElement | boolean | null;
}

/** The dialog; Escape closes it and returns focus to where it was opened from. */
export default function ShortcutsDialog({ open, onClose, finalFocus }: ShortcutsDialogProps) {
  const names: KeyNames = {
    ctrl: t("shortcuts.key.ctrl"),
    alt: t("shortcuts.key.alt"),
    enter: t("shortcuts.key.enter"),
  };
  const keysOf = (keys: readonly string[] | string): string => {
    if (keys === "escape") return t("shortcuts.key.escape");
    return typeof keys === "string" ? keys : shortcutText(keys, names);
  };
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      title={t("nav.shortcuts")}
      finalFocus={finalFocus}
      size="wide"
      closeButton
    >
      {GROUPS.map((group, index) => (
        <table key={group.heading} className={clsx("w-full text-base", index > 0 && "mt-4.5")}>
          <caption className="pb-2 text-left font-semibold text-text">{t(group.heading)}</caption>
          <thead className="sr-only">
            <tr>
              <th scope="col">{t("shortcuts.col.action")}</th>
              <th scope="col">{t("shortcuts.col.keys")}</th>
            </tr>
          </thead>
          <tbody>
            {group.rows.map((row) => (
              <tr key={row.action} className="border-t border-border-default">
                <td className="py-2.75 pr-3.5 text-body">{t(row.action)}</td>
                <td className="py-2.75 text-right">
                  <Kbd>{keysOf(row.keys)}</Kbd>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ))}
    </Dialog>
  );
}
