import { Check, Ellipsis, Folder, FolderOpen, Images } from "lucide-react";
import { clsx } from "clsx";
import { useMemo, useRef, useState, type DragEvent } from "react";
import { t } from "../i18n";
import { Icon } from "../ui/Icon";
import { Menu, type MenuItem } from "../ui/Menu";
import { Tree, type TreeNode } from "../ui/Tree";

/** One folder as `folder_list` lists it. */
export interface FolderRow {
  path: string;
  name: string;
  parent: string;
  asset_count: number;
  folder_count: number;
}

/** The tree id of "All assets": no folder path starts with "/". */
const ROOT = "/";

/** The data type a dragged asset card carries: the identifiers of the assets, comma separated. */
export const ASSET_DRAG_TYPE = "application/x-oxleaf-assets";

/** Whether a drag carries files of the computer. A browser may add a file to a dragged picture. */
export function hasFiles(event: DragEvent): boolean {
  const { types } = event.dataTransfer;
  return types.includes("Files") && !types.includes(ASSET_DRAG_TYPE);
}

/**
 * Tells when a drag leaves an area, from the events of the area. Older versions of Safari have no
 * `relatedTarget`, but the element that is entered always hears of it before the one that is left.
 */
export function useDragOut(): {
  entered: (event: DragEvent) => void;
  isOut: (event: DragEvent) => boolean;
} {
  const last = useRef<EventTarget | null>(null);
  return {
    entered: (event) => {
      last.current = event.target;
    },
    isOut: (event) => event.target === last.current,
  };
}

/** The folders of `folder_list`, whatever the prop holds. */
export function foldersOf(value: unknown): FolderRow[] {
  const items = (value as { items?: unknown } | null | undefined)?.items;
  return Array.isArray(items) ? (items as FolderRow[]) : [];
}

/** The paths of `path` and every folder above it: `images/team` → `images`, `images/team`. */
export function ancestorsOf(path: string): string[] {
  const segments = path.split("/");
  return segments.map((_, index) => segments.slice(0, index + 1).join("/"));
}

/**
 * The tree "Folders": the root item "All assets" and every folder below it. All folders are shown
 * until one is collapsed with its icon or the arrow keys. The selected folder (`null`: "All
 * assets") has `aria-selected`. With `actions` each folder has its menu "Actions for {folder}";
 * asset cards and files can be dropped on a folder with `onDropAssets` and `onDropFiles`, and
 * `onDropTarget` hears which folder a drag is over.
 */
export function FolderTree({
  folders,
  selected,
  onSelect,
  actions,
  onDropAssets,
  onDropFiles,
  onDropTarget,
}: {
  folders: readonly FolderRow[];
  selected: string | null;
  onSelect: (folder: string | null) => void;
  actions?: ((folder: FolderRow) => readonly MenuItem[]) | undefined;
  /** `folder` is "" for "All assets". */
  onDropAssets?: ((folder: string, assets: readonly string[]) => void) | undefined;
  onDropFiles?: ((folder: string, files: readonly File[]) => void) | undefined;
  onDropTarget?: (folder: string | null) => void;
}) {
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const [active, setActive] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  // A folder selected from elsewhere (a subfolder's button, a new folder) opens its ancestors.
  const [seen, setSeen] = useState(selected);
  if (seen !== selected) {
    setSeen(selected);
    if (selected !== null) {
      const above = new Set(ancestorsOf(selected).slice(0, -1));
      if ([...above].some((path) => collapsed.has(path))) {
        setCollapsed(new Set([...collapsed].filter((path) => !above.has(path))));
      }
    }
  }

  const byParent = useMemo(() => {
    const map = new Map<string, FolderRow[]>();
    for (const folder of folders) {
      const list = map.get(folder.parent.toLowerCase()) ?? [];
      list.push(folder);
      map.set(folder.parent.toLowerCase(), list);
    }
    return map;
  }, [folders]);
  const byPath = useMemo(() => new Map(folders.map((folder) => [folder.path, folder])), [folders]);

  const nodes: TreeNode[] = [
    {
      id: ROOT,
      level: 1,
      setsize: 1,
      posinset: 1,
      expanded: true,
      parentId: null,
      labelledBy: `folder-${ROOT}`,
      selected: selected === null,
    },
  ];
  const walk = (parent: string, parentId: string, level: number) => {
    const children = byParent.get(parent.toLowerCase()) ?? [];
    children.forEach((folder, index) => {
      const hasChildren = (byParent.get(folder.path.toLowerCase()) ?? []).length > 0;
      const open = hasChildren && !collapsed.has(folder.path);
      nodes.push({
        id: folder.path,
        level,
        setsize: children.length,
        posinset: index + 1,
        ...(hasChildren ? { expanded: open } : {}),
        parentId,
        labelledBy: `folder-${folder.path}`,
        selected: selected !== null && selected.toLowerCase() === folder.path.toLowerCase(),
      });
      if (open) walk(folder.path, folder.path, level + 1);
    });
  };
  walk("", ROOT, 2);

  const toggle = (id: string, expand: boolean) => {
    if (id === ROOT) return;
    setCollapsed((previous) => {
      const next = new Set(previous);
      if (expand) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const open = (id: string) => {
    onSelect(id === ROOT ? null : id);
  };

  const dragOut = useDragOut();
  const over = (id: string | null) => {
    if (id === dropTarget) return;
    setDropTarget(id);
    onDropTarget?.(id === ROOT ? "" : id);
  };
  const takes = (event: DragEvent) =>
    (onDropAssets !== undefined && event.dataTransfer.types.includes(ASSET_DRAG_TYPE)) ||
    (onDropFiles !== undefined && hasFiles(event));
  const dropProps = (id: string) => ({
    onDragEnter: dragOut.entered,
    onDragOver: (event: DragEvent) => {
      if (!takes(event)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = hasFiles(event) ? "copy" : "move";
      over(id);
    },
    onDragLeave: (event: DragEvent) => {
      if (dragOut.isOut(event)) over(null);
    },
    onDrop: (event: DragEvent) => {
      if (!takes(event)) return;
      event.preventDefault();
      const folder = id === ROOT ? "" : id;
      over(null);
      if (hasFiles(event)) onDropFiles?.(folder, [...event.dataTransfer.files]);
      else onDropAssets?.(folder, event.dataTransfer.getData(ASSET_DRAG_TYPE).split(","));
    },
  });

  const renderRow = (node: TreeNode) => {
    const folder = node.id === ROOT ? null : (byPath.get(node.id) ?? null);
    const label = folder === null ? t("assets.allAssets") : folder.name;
    const chosen = node.selected === true;
    return (
      <div
        className={clsx(
          "flex h-9.5 items-center gap-[9px] pr-[3px] text-text max-md:h-11.5 max-md:gap-2.5 max-md:pr-0 max-md:text-md",
          chosen
            ? "bg-bg font-medium md:shadow-[inset_2px_0_0_0_var(--color-accent)]"
            : "hover:bg-surface-subtle",
          dropTarget === node.id && "bg-accent-subtle! outline outline-accent -outline-offset-1",
        )}
        style={{ paddingLeft: `${String(Math.max(0, node.level - 2) * 21 + 11)}px` }}
        {...dropProps(node.id)}
      >
        <span
          aria-hidden="true"
          className={clsx(
            "inline-flex h-full shrink-0 items-center max-md:[&>svg]:size-[19px]",
            chosen ? "text-accent" : "text-muted",
          )}
          onClick={() => {
            if (node.expanded === undefined || node.id === ROOT) open(node.id);
            else toggle(node.id, !node.expanded);
          }}
        >
          <Icon
            icon={node.id === ROOT ? Images : node.expanded === true ? FolderOpen : Folder}
            name="folder"
          />
        </span>
        <span
          id={`folder-${node.id}`}
          className="flex h-full min-w-0 flex-1 cursor-pointer items-center"
          onClick={() => {
            open(node.id);
          }}
        >
          <span className="truncate">{label}</span>
        </span>
        {chosen ? (
          <span aria-hidden="true" className="pr-2 text-accent md:hidden">
            <Icon icon={Check} name="check" />
          </span>
        ) : null}
        {folder === null || actions === undefined ? null : (
          <Menu
            label={t("assets.folderActions", { folder: folder.name })}
            sheetTitle={folder.name}
            trigger={<Icon icon={Ellipsis} name="ellipsis" />}
            triggerClassName="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-body hover:bg-surface-sunken data-popup-open:bg-surface-sunken max-md:size-11"
            triggerTabIndex={-1}
            open={menuFor === folder.path}
            onOpenChange={(next) => {
              setMenuFor(next ? folder.path : null);
            }}
            items={actions(folder)}
          />
        )}
      </div>
    );
  };

  return (
    <Tree
      label={t("assets.folders")}
      nodes={nodes}
      activeId={active ?? (selected === null ? ROOT : selected)}
      onActiveChange={setActive}
      onToggle={toggle}
      onOpen={open}
      onMenu={(id) => {
        if (id !== ROOT && actions !== undefined) setMenuFor(id);
      }}
      renderRow={renderRow}
    />
  );
}
