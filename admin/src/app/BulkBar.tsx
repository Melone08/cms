import { ChevronDown, X, type LucideIcon } from "lucide-react";
import { t } from "../i18n";
import { RAIL, useMediaQuery } from "../lib/media";
import { Button, buttonClass, IconButton } from "../ui/Button";
import { Checkbox } from "../ui/Checkbox";
import { Icon } from "../ui/Icon";
import { Menu, type MenuItem } from "../ui/Menu";

export type BulkAction = MenuItem & { icon: LucideIcon };

/**
 * The bar over a list while items are selected: how many, what can be done with them, and "Clear
 * selection". On a phone the actions are a menu, which also selects the whole page. `checkbox` adds
 * the checkbox of a list that has no header with one.
 */
export function BulkBar({
  count,
  allSelected,
  actions,
  checkbox = false,
  onSelectAll,
  onClear,
}: {
  count: number;
  /** Every item of the page is selected. */
  allSelected: boolean;
  actions: readonly BulkAction[];
  checkbox?: boolean;
  onSelectAll: () => void;
  onClear: () => void;
}) {
  const phone = !useMediaQuery(RAIL);
  return (
    <div
      role="toolbar"
      aria-label={t("list.bulkActions")}
      className="-mt-4 mb-3 flex min-h-12 items-center gap-1.5 rounded-md bg-accent-subtle pr-1.5 pl-4 max-md:min-h-13"
    >
      {checkbox && !phone ? (
        <span className="mr-1.5 flex">
          <Checkbox
            label={t("list.selectAll")}
            checked={allSelected}
            indeterminate={!allSelected}
            onCheckedChange={(checked) => {
              if (checked) onSelectAll();
              else onClear();
            }}
          />
        </span>
      ) : null}
      <span className="text-base font-medium text-accent md:mr-2 md:border-r md:border-border-raised md:pr-3.5">
        {t("list.selected", { n: count })}
      </span>
      {actions.length === 0 ? null : phone ? (
        <Menu
          label={t("list.actions")}
          sheetTitle={t("list.selected", { n: count })}
          triggerClassName={buttonClass("secondary", "ml-auto")}
          trigger={
            <>
              {t("list.actions")}
              <Icon icon={ChevronDown} name="chevron-down" />
            </>
          }
          items={[
            // No checkbox of the list selects the page on a phone.
            ...(allSelected ? [] : [{ label: t("list.selectAll"), onSelect: onSelectAll }]),
            ...actions,
          ]}
        />
      ) : (
        actions.map((action) => (
          <Button
            key={action.label}
            variant="ghost"
            className={action.danger === true ? "text-danger!" : undefined}
            onClick={action.onSelect}
          >
            <Icon icon={action.icon} name="action" />
            {action.label}
          </Button>
        ))
      )}
      <IconButton
        label={t("list.clearSelection")}
        className={phone && actions.length > 0 ? undefined : "ml-auto"}
        onClick={onClear}
      >
        <Icon icon={X} name="x" />
      </IconButton>
    </div>
  );
}
