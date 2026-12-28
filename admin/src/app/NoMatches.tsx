import { SearchX, X } from "lucide-react";
import { t } from "../i18n";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";
import { Icon } from "../ui/Icon";

/** A list whose search and filters match nothing, with "Clear filters". */
export function NoMatches({ heading, onClear }: { heading: string; onClear: () => void }) {
  return (
    <EmptyState fill="toolbar" icon={SearchX} heading={heading}>
      <Button onClick={onClear}>
        <Icon icon={X} name="x" />
        {t("list.clearFilters")}
      </Button>
    </EmptyState>
  );
}
