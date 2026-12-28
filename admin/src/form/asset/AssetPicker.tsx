// The asset picker: a dialog with a search, a menu of folders, a type filter preset to what the field
// accepts, the assets as a listbox, and an upload into the folder shown.

import { ChevronDown, Folder, TriangleAlert, Upload } from "lucide-react";
import { useEffect, useRef, useState, type DragEvent, type KeyboardEvent } from "react";
import { hasCapability } from "../../app/access";
import { afterReadFailure, readFailure } from "../../app/actions";
import { AssetThumb } from "../../app/AssetThumb";
import { FolderTree, foldersOf, type FolderRow } from "../../app/FolderTree";
import { ReadFailureAlert } from "../../app/ReadFailureAlert";
import { useUploadQueue } from "../../app/uploads";
import { UploadsPanel } from "../../app/UploadsPanel";
import { useData } from "../../data/context";
import type { ReadAssetListInput, ReadAssetListOutput } from "../../data/contract.gen";
import { useSchema } from "../../data/schema";
import { useSession, useSessionStore } from "../../data/session";
import type { UploadedAsset } from "../../data/upload";
import { t } from "../../i18n";
import { formatDimensions, formatFileSize } from "../../i18n/format";
import { PICKER_SEARCH_DEBOUNCE_MS } from "../../lib/timing";
import { Button } from "../../ui/Button";
import { CheckboxMark } from "../../ui/Checkbox";
import { Dialog } from "../../ui/Dialog";
import { DialogActions } from "../../ui/DialogActions";
import { Icon } from "../../ui/Icon";
import { AnchoredPopover } from "../../ui/Popover";
import { SearchInput } from "../../ui/SearchInput";
import { Select, type SelectOption } from "../../ui/Select";

/** An asset as the picker lists it: one row of `asset_list`. */
export type PickedAsset = ReadAssetListOutput.AssetView;

type Kind = NonNullable<ReadAssetListInput.Root["type"]>;
const KINDS: readonly Kind[] = ["image", "document", "video", "other"];
const ALL = "all";
const PER_PAGE = 48;

/** Whether a drag carries files. */
function hasFiles(event: DragEvent): boolean {
  return event.dataTransfer.types.includes("Files");
}

export interface AssetPickerProps {
  open: boolean;
  onClose: () => void;
  /** The dialog's name: "Choose {label}", or "Add {label}" for several. */
  title: string;
  /** The site whose alt text the thumbnails show. */
  site: string;
  /** The asset kinds the field accepts; `null` or empty for every kind. */
  accept: readonly string[] | null;
  multiple: boolean;
  /** How many more assets a multiple field takes; `null` without a maximum. */
  capacity: number | null;
  onPick: (assets: readonly PickedAsset[]) => void;
  /** Where focus goes when the dialog closes. */
  finalFocus?: () => HTMLElement | null;
}

/** The picker dialog; its content is mounted while it is open. */
export function AssetPicker(props: AssetPickerProps) {
  const searchRef = useRef<HTMLInputElement>(null);
  return (
    <Dialog
      open={props.open}
      onOpenChange={(next) => {
        if (!next) props.onClose();
      }}
      title={props.title}
      initialFocus={searchRef}
      {...(props.finalFocus === undefined ? {} : { finalFocus: props.finalFocus })}
      size="library"
      closeButton
      fit
    >
      {props.open ? <PickerBody {...props} searchRef={searchRef} /> : null}
    </Dialog>
  );
}

interface Page {
  rows: PickedAsset[];
  total: number;
  page: number;
}

function PickerBody({
  onClose,
  title,
  site,
  accept,
  multiple,
  capacity,
  onPick,
  searchRef,
}: AssetPickerProps & { searchRef: React.RefObject<HTMLInputElement | null> }) {
  const data = useData();
  const schema = useSchema();
  const session = useSession();
  const sessionStore = useSessionStore();
  const accepted =
    accept === null || accept.length === 0 ? KINDS : KINDS.filter((kind) => accept.includes(kind));
  const fixed = accepted.length === 1 ? (accepted[0] ?? null) : null;
  const [folders, setFolders] = useState<readonly FolderRow[]>([]);
  const [folder, setFolder] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [type, setType] = useState<string>(fixed ?? ALL);
  const [page, setPage] = useState<Page | null>(null);
  const [chosen, setChosen] = useState<PickedAsset[]>([]);
  const [folderMenu, setFolderMenu] = useState(false);
  const folderButton = useRef<HTMLButtonElement>(null);
  const [failed, setFailed] = useState<{ error: unknown; retry: () => void } | null>(null);
  const [active, setActive] = useState(0);
  const [dragging, setDragging] = useState(false);
  const request = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const options = useRef(new Map<number, HTMLElement>());
  const fileInput = useRef<HTMLInputElement>(null);
  const mayUpload = hasCapability(session, "assets.upload");

  // An older answer never replaces a newer one: each load numbers its request.
  const load = async (
    filters: { folder: string | null; q: string; type: string },
    pageNumber: number,
    append: boolean,
  ): Promise<PickedAsset[]> => {
    const mine = (request.current += 1);
    setFailed(null);
    const input: ReadAssetListInput.Root = { page: pageNumber, per_page: PER_PAGE };
    if (filters.folder !== null) input.folder = filters.folder;
    if (filters.q !== "") input.q = filters.q;
    // "All types" of a field that accepts some kinds asks the server for those kinds, so the
    // total counts only what the picker lists.
    if (filters.type !== ALL) input.type = filters.type as Kind;
    else if (accepted.length < KINDS.length) {
      const [first, ...rest] = accepted;
      if (first !== undefined) input.types = [first, ...rest];
    }
    try {
      const out = await data.read("asset_list", input);
      if (mine !== request.current) return [];
      const rows = out.items;
      setPage((previous) => ({
        rows: append && previous !== null ? [...previous.rows, ...rows] : rows,
        total: out.total,
        page: pageNumber,
      }));
      if (!append) setActive(0);
      return rows;
    } catch (error) {
      if (mine !== request.current) return [];
      afterReadFailure(data, sessionStore, error);
      // Assets of another search do not answer this one; a failed "Show more" keeps its assets.
      if (!append) setPage(null);
      setFailed({
        error,
        retry: () => {
          void load(filters, pageNumber, append);
        },
      });
      return [];
    }
  };
  const filters = { folder, q: query, type };

  // The first page loads once, when the picker opens; the folders too.
  const first = useRef(load);
  const [initial] = useState(filters);
  useEffect(() => {
    void first.current(initial, 1, false);
    return () => {
      clearTimeout(timer.current);
    };
  }, [first, initial]);
  useEffect(() => {
    let alive = true;
    data
      .read("folder_list", {})
      .then((out) => {
        if (alive) setFolders(foldersOf(out));
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [data]);

  const toggle = (row: PickedAsset) => {
    if (!multiple) {
      setChosen([row]);
      return;
    }
    setChosen((previous) => {
      if (previous.some((entry) => entry.id === row.id)) {
        return previous.filter((entry) => entry.id !== row.id);
      }
      if (capacity !== null && previous.length >= capacity) return previous;
      return [...previous, row];
    });
  };

  // An uploaded file is selected once it is in the list.
  const { queue, rows: uploads } = useUploadQueue({
    data,
    settings: schema?.assets ?? null,
    accept,
    onUploaded: (asset: UploadedAsset) => {
      void load(filters, 1, false).then((rows) => {
        const row = rows.find((candidate) => candidate.id === asset.id) ?? asset;
        if (multiple) {
          setChosen((previous) =>
            capacity !== null && previous.length >= capacity ? previous : [...previous, row],
          );
        } else {
          setChosen([row]);
        }
      });
    },
  });
  const addFiles = (files: readonly File[]) => {
    if (!mayUpload || files.length === 0) return;
    queue.add(files, folder ?? "");
  };

  const focusOption = (index: number) => {
    const rows = page?.rows ?? [];
    if (rows.length === 0) return;
    const next = Math.max(0, Math.min(index, rows.length - 1));
    setActive(next);
    options.current.get(next)?.focus();
  };

  const onSearchKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      focusOption(active);
    }
  };

  const onOptionKey = (event: KeyboardEvent<HTMLDivElement>, index: number, row: PickedAsset) => {
    switch (event.key) {
      case "ArrowDown":
      case "ArrowRight":
        event.preventDefault();
        focusOption(index + 1);
        break;
      case "ArrowUp":
      case "ArrowLeft":
        event.preventDefault();
        focusOption(index - 1);
        break;
      case "Home":
        event.preventDefault();
        focusOption(0);
        break;
      case "End":
        event.preventDefault();
        focusOption((page?.rows.length ?? 1) - 1);
        break;
      case "Enter":
      case " ":
        event.preventDefault();
        toggle(row);
        break;
      default:
        break;
    }
  };

  const confirm = (rows: readonly PickedAsset[]) => {
    if (rows.length === 0) return;
    onPick(rows);
    onClose();
  };

  const typeOptions: SelectOption<string>[] = [
    ...(fixed === null ? [{ value: ALL, label: t("assets.kind.all") }] : []),
    ...accepted.map((kind) => ({ value: kind, label: t(`assets.kind.${kind}`) })),
  ];
  const rows = page?.rows ?? [];
  const folderName =
    folder === null || folder === "" ? t("assets.allAssets") : (folder.split("/").at(-1) ?? folder);
  /** The line below a name: the size in pixels and in bytes, as far as the file has them. */
  const factsOf = (row: PickedAsset): string =>
    [
      row.width === null || row.height === null ? null : formatDimensions(row.width, row.height),
      formatFileSize(row.size),
    ]
      .filter((fact) => fact !== null)
      .join(" · ");

  return (
    <div
      className="relative flex min-h-0 flex-col gap-4"
      onDragEnter={(event) => {
        if (!mayUpload || !hasFiles(event)) return;
        event.preventDefault();
        setDragging(true);
      }}
      onDragOver={(event) => {
        if (mayUpload && hasFiles(event)) event.preventDefault();
      }}
    >
      <div className="flex shrink-0 items-center gap-2.5">
        <SearchInput
          ref={searchRef}
          label={t("assets.search")}
          wide
          value={query}
          onKeyDown={onSearchKey}
          onChange={(event) => {
            const next = event.target.value;
            setQuery(next);
            clearTimeout(timer.current);
            timer.current = setTimeout(() => {
              void load({ ...filters, q: next.trim() }, 1, false);
            }, PICKER_SEARCH_DEBOUNCE_MS);
          }}
        />
        {mayUpload ? (
          <>
            <Button
              onClick={() => {
                fileInput.current?.click();
              }}
            >
              <Icon icon={Upload} name="upload" />
              {t("assets.upload")}
            </Button>
            <input
              ref={fileInput}
              type="file"
              multiple={multiple}
              hidden
              onChange={(event) => {
                addFiles([...(event.target.files ?? [])]);
                event.target.value = "";
              }}
            />
          </>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center justify-between gap-2.5">
        <Button
          ref={folderButton}
          variant="ghost"
          size="sm"
          aria-haspopup="dialog"
          aria-expanded={folderMenu}
          aria-label={t("assets.folderChoose", { folder: folderName })}
          className="-ml-3 min-w-0 shrink! text-base!"
          onClick={() => {
            setFolderMenu(true);
          }}
        >
          <Icon icon={Folder} name="folder" />
          <span className="truncate">{folderName}</span>
          <Icon icon={ChevronDown} name="chevron-down" />
        </Button>
        <AnchoredPopover
          open={folderMenu}
          onOpenChange={setFolderMenu}
          anchor={() => folderButton.current}
          title={t("assets.folders")}
          hideTitle
          sheet
          initialFocus={() =>
            document.querySelector<HTMLElement>(
              '[data-folder-menu] [role="treeitem"][tabindex="0"]',
            )
          }
          finalFocus={() => folderButton.current}
          className="max-h-80 w-72 overflow-y-auto border border-border-default bg-surface-raised p-[5px] text-text shadow-overlay max-md:w-auto"
        >
          <div data-folder-menu="">
            <FolderTree
              folders={folders}
              selected={folder}
              onSelect={(next) => {
                setFolder(next);
                setFolderMenu(false);
                // This read searches for the typed text too; the waiting one has the old folder.
                clearTimeout(timer.current);
                void load({ ...filters, folder: next }, 1, false);
              }}
            />
          </div>
        </AnchoredPopover>
        {fixed === null ? (
          <Select
            label={t("assets.type")}
            hideLabel
            value={type}
            options={typeOptions}
            onValueChange={(next) => {
              setType(next);
              clearTimeout(timer.current);
              void load({ ...filters, type: next }, 1, false);
            }}
          />
        ) : (
          <span className="shrink-0 text-sm text-muted">{t(`assets.only.${fixed}`)}</span>
        )}
      </div>
      {/* The outline of a chosen asset lies around it, so the list is as much wider on each side. */}
      <div className="-m-1.5 max-h-[362px] min-h-40 overflow-y-auto p-1.5 max-md:max-h-none">
        <div
          role="listbox"
          aria-label={title}
          aria-multiselectable={multiple ? true : undefined}
          aria-busy={page === null && failed === null ? true : undefined}
          className="grid grid-cols-3 gap-x-4.5 gap-y-4 max-md:grid-cols-2 max-md:gap-x-3"
        >
          {rows.map((row, index) => {
            const isChosen = chosen.some((entry) => entry.id === row.id);
            const alt = row.meta[site]?.alt ?? "";
            return (
              <div
                key={row.id}
                ref={(element) => {
                  if (element === null) options.current.delete(index);
                  else options.current.set(index, element);
                }}
                role="option"
                aria-selected={isChosen}
                tabIndex={index === active ? 0 : -1}
                onClick={() => {
                  setActive(index);
                  toggle(row);
                }}
                onDoubleClick={() => {
                  if (!multiple) confirm([row]);
                }}
                onKeyDown={(event) => {
                  onOptionKey(event, index, row);
                }}
                onFocus={() => {
                  setActive(index);
                }}
                className="relative -m-1.5 flex min-w-0 cursor-default flex-col border-2 border-transparent p-1 aria-selected:border-accent"
              >
                {/* The option is named by the filename and the line below it. */}
                <span aria-hidden="true" className="flex">
                  <AssetThumb
                    url={row.thumbnail_url}
                    alt={alt === "" ? row.filename : alt}
                    kind={row.kind}
                    className="h-30 w-full max-md:h-23"
                  />
                </span>
                <span className="absolute top-3 left-3 rounded-sm bg-surface p-0.5">
                  <CheckboxMark checked={isChosen} />
                </span>
                <span
                  title={row.filename}
                  className="mt-2 truncate text-base font-medium text-text max-md:text-sm"
                >
                  {row.filename}
                </span>
                <span className="mt-0.5 truncate text-xs text-muted">
                  {row.kind === "image" && alt === "" ? (
                    <span className="inline-flex items-center gap-1.5 font-medium text-warning [&>svg]:size-3.5">
                      <Icon icon={TriangleAlert} name="warning" />
                      {t("assets.missingAlt")}
                    </span>
                  ) : (
                    factsOf(row)
                  )}
                </span>
              </div>
            );
          })}
        </div>
        {page !== null && rows.length === 0 ? (
          <p className="py-2 text-base text-muted">{t("relation.noResults")}</p>
        ) : null}
        {page !== null && page.rows.length < page.total ? (
          <Button
            variant="ghost"
            className="mt-4 w-full"
            onClick={() => {
              void load(filters, page.page + 1, true);
            }}
          >
            {t("relation.showMore")}
          </Button>
        ) : null}
      </div>
      {failed === null ? null : (
        <ReadFailureAlert
          failure={readFailure(failed.error)}
          onRetry={() => {
            // The button goes away with the error: the focus returns to the field.
            searchRef.current?.focus();
            failed.retry();
          }}
        />
      )}
      {capacity === null ? null : (
        <p role="status" className="shrink-0 text-sm text-muted">
          {t("relation.capacity", { k: Math.max(0, capacity - chosen.length) })}
        </p>
      )}
      <UploadsPanel queue={queue} rows={uploads} />
      <DialogActions>
        <Button onClick={onClose}>{t("common.cancel")}</Button>
        <Button
          variant="primary"
          disabled={chosen.length === 0}
          onClick={() => {
            confirm(chosen);
          }}
        >
          {multiple ? t("relation.addN", { n: chosen.length }) : t("asset.choose")}
        </Button>
      </DialogActions>
      {dragging ? (
        <div
          className="absolute inset-0 z-20 flex items-center justify-center rounded-lg border-2 border-dashed border-accent bg-surface/90 text-base font-medium text-text"
          onDragOver={(event) => {
            event.preventDefault();
          }}
          onDragLeave={() => {
            setDragging(false);
          }}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            addFiles([...event.dataTransfer.files]);
          }}
        >
          {t("assets.drop", {
            folder: folder === null || folder === "" ? t("assets.allAssets") : folder,
          })}
        </div>
      ) : null}
    </div>
  );
}
