// The rows of a field that holds several leaves or assets: a header with the label, the count and
// what adds one, and the rows between hairlines, which move by their handle or their menu.

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { ArrowDown, ArrowUp, Ellipsis, GripVertical, Plus, Trash2 } from "lucide-react";
import { useContext, type ReactNode } from "react";
import { t } from "../../i18n";
import { focusWhenPresent } from "../../lib/focus";
import { RAIL, useMediaQuery } from "../../lib/media";
import { Button } from "../../ui/Button";
import { Icon } from "../../ui/Icon";
import { Menu } from "../../ui/Menu";
import { HeadingContext } from "../blocks/ItemList";
import { SortableItem, useReorderAnnouncements } from "../blocks/sortable";
import { MENU_CLOSE_FRAMES } from "./emptied";

/** `ids` with `id` moved to `index`. */
function moveId(ids: readonly string[], id: string, index: number): string[] {
  const rest = ids.filter((candidate) => candidate !== id);
  const at = Math.max(0, Math.min(index, rest.length));
  return [...rest.slice(0, at), id, ...rest.slice(at)];
}

export function RowList({
  id,
  ids,
  current,
  max,
  editable,
  labelOf,
  addLabel,
  describedBy,
  extra,
  onAdd,
  onBlur,
  onChange,
  children,
}: {
  /** The id of the button that adds a row. */
  id: string;
  ids: readonly string[];
  /** The rows as they are when a control acts: a second click may come before the next render. */
  current: () => string[];
  max: number | null;
  editable: boolean;
  labelOf: (id: string) => string;
  /** "Add {label}". */
  addLabel: string;
  describedBy: string | undefined;
  /** An action beside it, such as "Upload". */
  extra?: ReactNode;
  onAdd: (button: HTMLElement) => void;
  onBlur: () => void;
  onChange: (ids: string[]) => void;
  /** What a row shows between its handle and its menu. */
  children: (id: string) => ReactNode;
}) {
  const heading = useContext(HeadingContext);
  const wide = useMediaQuery(RAIL);
  const atMax = max !== null && ids.length >= max;
  const maxId = `${id}-max`;
  const menuId = (row: string) => `${id}-actions-${row}`;
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const announcements = useReorderAnnouncements(ids, labelOf);
  const onDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over === null || active.id === over.id) return;
    const list = current();
    onChange(moveId(list, String(active.id), list.indexOf(String(over.id))));
  };

  const actions = editable ? (
    <>
      {atMax ? null : extra}
      <Button
        id={id}
        {...(wide ? { size: "sm" } : { variant: "link", className: "max-md:h-control text-base!" })}
        aria-disabled={atMax ? true : undefined}
        aria-describedby={
          [describedBy, atMax ? maxId : null].filter(Boolean).join(" ") || undefined
        }
        onClick={(event) => {
          if (!atMax) onAdd(event.currentTarget);
        }}
        onBlur={onBlur}
      >
        {wide ? <Icon icon={Plus} name="plus" /> : null}
        {addLabel}
        {wide ? null : <Icon icon={Plus} name="plus" />}
      </Button>
    </>
  ) : null;

  return (
    <div className="flex flex-col">
      <div className="border-b border-border-default pb-2.5">
        <div className="flex min-h-8 flex-wrap items-center gap-x-2.5 gap-y-1.5">
          {heading?.label}
          <span className="text-xs text-muted">
            {max === null
              ? t("list.countPlain", { count: ids.length })
              : t("blocks.count", { count: ids.length, max })}
          </span>
          {wide && actions !== null ? (
            <span className="ml-auto flex flex-wrap items-center gap-2">{actions}</span>
          ) : null}
        </div>
        {heading?.notes}
      </div>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={onDragEnd}
        accessibility={{ announcements }}
      >
        <SortableContext items={[...ids]} strategy={verticalListSortingStrategy}>
          <ul className="flex flex-col empty:hidden">
            {ids.map((row, index) => (
              <SortableItem key={row} uid={row} disabled={!editable}>
                {({ nodeRef, style, handle }) => (
                  <li
                    ref={nodeRef}
                    style={style}
                    className="flex min-h-15 items-center gap-2.5 border-b border-border-default bg-surface py-2.5 max-md:min-h-16 max-md:gap-1.5 max-md:py-2"
                  >
                    {handle === null ? null : (
                      <button
                        ref={handle.ref}
                        type="button"
                        {...handle.props}
                        aria-label={t("field.reorder", { label: labelOf(row) })}
                        // A touch on the handle drags; elsewhere it scrolls the page.
                        className="-mr-1 inline-flex h-8 w-6 shrink-0 cursor-grab touch-none items-center justify-center rounded-sm text-muted hover:bg-surface-sunken max-md:mr-0 max-md:h-11 max-md:w-7"
                      >
                        <Icon icon={GripVertical} name="grip-vertical" />
                      </button>
                    )}
                    {children(row)}
                    {editable ? (
                      <Menu
                        triggerId={menuId(row)}
                        label={t("field.actionsFor", { label: labelOf(row) })}
                        sheetTitle={labelOf(row)}
                        triggerClassName="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-body hover:bg-surface-sunken data-popup-open:bg-surface-sunken max-md:size-11"
                        trigger={<Icon icon={Ellipsis} name="ellipsis" />}
                        items={[
                          {
                            label: t("blocks.moveUp"),
                            icon: ArrowUp,
                            disabled: index === 0,
                            onSelect: () => {
                              onChange(moveId(current(), row, index - 1));
                            },
                          },
                          {
                            label: t("blocks.moveDown"),
                            icon: ArrowDown,
                            disabled: index === ids.length - 1,
                            onSelect: () => {
                              onChange(moveId(current(), row, index + 1));
                            },
                          },
                          {
                            label: t("blocks.remove"),
                            icon: Trash2,
                            danger: true,
                            startsGroup: true,
                            onSelect: () => {
                              onChange(current().filter((candidate) => candidate !== row));
                              // The focus moves to the row that takes its place, or to "Add".
                              const next = ids[index + 1] ?? ids[index - 1];
                              focusWhenPresent(
                                next === undefined ? id : menuId(next),
                                MENU_CLOSE_FRAMES,
                              );
                            },
                          },
                        ]}
                      />
                    ) : null}
                  </li>
                )}
              </SortableItem>
            ))}
          </ul>
        </SortableContext>
      </DndContext>
      {!wide && actions !== null ? (
        <div className="flex flex-wrap items-center gap-x-5 pt-1">{actions}</div>
      ) : null}
      {atMax ? (
        <p id={maxId} className="pt-2 text-sm text-muted">
          {t("blocks.max", { max })}
        </p>
      ) : null}
    </div>
  );
}
