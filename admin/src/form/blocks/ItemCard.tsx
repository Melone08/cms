import { clsx } from "clsx";
import {
  ChevronDown,
  ChevronRight,
  CircleAlert,
  Ellipsis,
  GripVertical,
  type LucideIcon,
} from "lucide-react";
import { useContext, type CSSProperties, type ReactNode, type Ref } from "react";
import { t } from "../../i18n";
import { Icon } from "../../ui/Icon";
import { Menu, type MenuItem } from "../../ui/Menu";
import { useSelector } from "@tanstack/react-form";
import { itemMark } from "../follow";
import { isVisible, useFormState } from "../model";
import { formatFieldPath, parseFieldPath, startsWith } from "../paths";
import type { FieldPath } from "../types";
import { useFormContext } from "../Field";
import { InsideItemContext } from "./ItemList";

/** What a sortable list hands an item's drag handle. */
export interface DragHandle {
  ref: Ref<HTMLButtonElement>;
  props: Record<string, unknown>;
}

/** Whether a visible problem lies inside `path`. */
export function useHasProblems(path: FieldPath): boolean {
  const { form } = useFormContext();
  return useFormState(form, (state) =>
    state.problems.some((problem) => startsWith(problem.path, path) && isVisible(state, problem)),
  );
}

/**
 * The follow marker of an item's header: "Not translated" or "Differs from {site}" when a field
 * below it shows that marker, also while the item is collapsed.
 */
function useItemFollowText(path: FieldPath): string | null {
  const { form, follow } = useFormContext();
  const pathKey = formatFieldPath(path);
  const mark = useSelector(form.api.store, (state) =>
    itemMark(follow?.state ?? null, parseFieldPath(pathKey), state.values, form.base),
  );
  useFormState(form, (state) => state.baseVersion);
  if (mark === "untranslated") return t("field.untranslated");
  if (mark === "differs" && follow !== null && follow !== undefined) {
    return t("field.differs", { site: follow.siteName });
  }
  return null;
}

/**
 * A block or list item: a `group` named "{label}: {summary}" with its header (drag handle, collapse
 * button, icon, label, summary, "Has problems", actions menu) and, while expanded, its body. An item
 * inside another one is no card in a card: a rule on its left, in the accent colour while it is
 * open, holds it together.
 */
export function ItemCard({
  label,
  icon,
  summary,
  path,
  compact = false,
  collapsed,
  onToggle,
  actions,
  handle,
  nodeRef,
  style,
  handleId,
  actionsId,
  menuFinalFocus,
  before,
  children,
}: {
  label: string;
  /** The icon of its type. */
  icon?: LucideIcon | undefined;
  summary: string;
  path: FieldPath;
  /** A fieldless block has a label and actions only, even after Expand all. */
  compact?: boolean;
  collapsed: boolean;
  onToggle: () => void;
  actions: readonly MenuItem[];
  handle?: DragHandle | null;
  nodeRef?: Ref<HTMLDivElement>;
  style?: CSSProperties;
  /** The DOM id of the drag handle. */
  handleId?: string;
  /** The DOM id of the actions button. */
  actionsId?: string;
  /** Where focus goes when the actions menu closes; the actions button by default. */
  menuFinalFocus?: () => HTMLElement | boolean | null;
  /** Rendered first inside the card, such as a drop indicator. */
  before?: ReactNode;
  children: ReactNode;
}) {
  const hasProblems = useHasProblems(path);
  const followText = useItemFollowText(path);
  const inside = useContext(InsideItemContext);
  const open = !compact && !collapsed;
  const square =
    "inline-flex shrink-0 items-center justify-center rounded-sm text-muted hover:bg-surface-sunken";
  return (
    <div
      ref={nodeRef}
      style={style}
      role="group"
      aria-label={compact ? label : t("field.item", { label, summary })}
      className={clsx(
        "relative flex flex-col bg-surface",
        inside ? "border-l pl-2" : "border",
        hasProblems ? "border-danger" : inside && open ? "border-accent" : "border-border-raised",
      )}
    >
      {before}
      <div
        className={clsx(
          "flex h-12 items-center pr-2 pl-1.5 max-md:h-13 max-md:pr-1",
          open && "border-b border-border-default bg-surface-subtle",
        )}
      >
        {handle === undefined || handle === null ? (
          <span className="w-1.5" />
        ) : (
          <button
            ref={handle.ref}
            id={handleId}
            type="button"
            {...handle.props}
            aria-label={t("field.reorder", { label })}
            // A touch on the handle drags; elsewhere it scrolls the page.
            className={clsx(square, "h-8 w-6.5 cursor-grab touch-none max-md:h-11 max-md:w-8")}
          >
            <Icon icon={GripVertical} name="grip-vertical" />
          </button>
        )}
        {compact ? null : (
          <button
            type="button"
            aria-expanded={!collapsed}
            aria-label={collapsed ? t("field.expand", { label }) : t("field.collapse", { label })}
            onClick={onToggle}
            className={clsx(square, "h-8 w-6.5 max-md:h-11 max-md:w-8")}
          >
            <Icon
              icon={collapsed ? ChevronRight : ChevronDown}
              name={collapsed ? "chevron-right" : "chevron-down"}
            />
          </button>
        )}
        {icon === undefined ? null : (
          <span className="mx-1.25 inline-flex shrink-0 text-body [&>svg]:size-[17px]">
            <Icon icon={icon} name="item-type" />
          </span>
        )}
        <span className="ml-1.25 shrink-0 text-base font-medium text-text">{label}</span>
        <span className="mr-2 ml-2.5 min-w-0 flex-1 truncate text-sm text-muted">
          {compact ? null : summary}
        </span>
        {followText === null ? null : (
          <span className="mr-2 inline-flex shrink-0 items-center rounded-sm bg-surface-sunken px-1.5 py-0.5 text-xs font-medium text-muted">
            {followText}
          </span>
        )}
        {hasProblems ? (
          <span className="mr-2 inline-flex shrink-0 items-center gap-1.5 text-sm text-danger [&>svg]:size-3.5">
            <Icon icon={CircleAlert} name="circle-alert" />
            {t("field.hasProblems")}
          </span>
        ) : null}
        {actions.length === 0 ? null : (
          <Menu
            label={t("field.actionsFor", { label })}
            sheetTitle={label}
            triggerClassName={clsx(
              square,
              "size-8 text-body! data-popup-open:bg-surface-sunken max-md:size-11",
            )}
            trigger={<Icon icon={Ellipsis} name="ellipsis" />}
            items={actions}
            {...(actionsId === undefined ? {} : { triggerId: actionsId })}
            {...(menuFinalFocus === undefined
              ? {}
              : { finalFocus: () => menuFinalFocus() ?? true })}
          />
        )}
      </div>
      {open ? (
        <InsideItemContext.Provider value={true}>
          <div className={inside ? "py-4 pl-1.5" : "p-4.5 max-md:p-3.5"}>{children}</div>
        </InsideItemContext.Provider>
      ) : null}
    </div>
  );
}
