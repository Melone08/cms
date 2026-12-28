import { clsx } from "clsx";
import { ChevronDown, Folder, FolderOpen, FolderPlus } from "lucide-react";
import { useId, useRef, useState } from "react";
import { t } from "../i18n";
import { Button } from "../ui/Button";
import { FIELD } from "../ui/field";
import { Icon } from "../ui/Icon";
import type { MenuItem } from "../ui/Menu";
import { AnchoredPopover } from "../ui/Popover";
import { FolderTree, type FolderRow } from "./FolderTree";

/**
 * The folder of a list of assets as a button "Folder: {folder}" that opens the folder tree: a
 * popover, and on a phone a sheet. `field` draws it as an input among the filters, instead of as
 * text. With `onNewFolder` the sheet has the button "New folder".
 */
export function FolderMenu({
  folders,
  selected,
  onSelect,
  actions,
  field = false,
  onNewFolder,
}: {
  folders: readonly FolderRow[];
  selected: string | null;
  onSelect: (folder: string | null) => void;
  actions?: ((folder: FolderRow) => readonly MenuItem[]) | undefined;
  field?: boolean;
  onNewFolder?: (() => void) | undefined;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const name =
    selected === null || selected === ""
      ? t("assets.allAssets")
      : (selected.split("/").at(-1) ?? selected);
  const trigger = {
    "aria-haspopup": "dialog",
    "aria-expanded": open,
    "aria-label": t("assets.folderChoose", { folder: name }),
    onClick: () => {
      setOpen(true);
    },
  } as const;
  return (
    <>
      {field ? (
        <button
          ref={button}
          type="button"
          {...trigger}
          className={clsx(FIELD, "flex h-control min-w-38 max-w-56 items-center gap-[9px]")}
        >
          <span className="shrink-0 text-muted">
            <Icon icon={Folder} name="folder" />
          </span>
          <span className="min-w-0 flex-1 truncate text-left">{name}</span>
          <span className="shrink-0 text-muted">
            <Icon icon={ChevronDown} name="chevron-down" />
          </span>
        </button>
      ) : (
        <Button
          ref={button}
          variant="ghost"
          size="sm"
          {...trigger}
          className="-ml-3 min-w-0 shrink! text-base!"
        >
          <Icon icon={FolderOpen} name="folder" />
          <span className="truncate">{name}</span>
          <Icon icon={ChevronDown} name="chevron-down" />
        </Button>
      )}
      <AnchoredPopover
        open={open}
        onOpenChange={setOpen}
        anchor={() => button.current}
        title={t("assets.folders")}
        hideTitle
        sheet
        initialFocus={() =>
          document
            .getElementById(id)
            ?.querySelector<HTMLElement>('[role="treeitem"][tabindex="0"]') ?? null
        }
        finalFocus={() => button.current}
        className="max-h-80 w-72 overflow-y-auto border border-border-default bg-surface-raised p-[5px] text-text shadow-overlay max-md:w-auto"
      >
        <div id={id}>
          <FolderTree
            folders={folders}
            selected={selected}
            // What an action asks shows in a dialog, over the screen instead of over this tree.
            actions={
              actions === undefined
                ? undefined
                : (folder) =>
                    actions(folder).map((item) => ({
                      ...item,
                      onSelect: () => {
                        setOpen(false);
                        item.onSelect?.();
                      },
                    }))
            }
            onSelect={(next) => {
              setOpen(false);
              onSelect(next);
            }}
          />
          {onNewFolder === undefined ? null : (
            <div className="mt-3.5 border-t border-border-default pt-3.5 md:hidden">
              <Button
                className="w-full"
                onClick={() => {
                  setOpen(false);
                  onNewFolder();
                }}
              >
                <Icon icon={FolderPlus} name="folder-plus" />
                {t("assets.newFolder")}
              </Button>
            </div>
          )}
        </div>
      </AnchoredPopover>
    </>
  );
}
