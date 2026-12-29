import { ArrowRight } from "lucide-react";
import { useId } from "react";
import { useSchema } from "../data/schema";
import { t } from "../i18n";
import { formatDateTime, formatDateTimeRecent } from "../i18n/format";
import { actorName } from "../state/conflict";
import { Icon } from "../ui/Icon";
import { Link } from "../ui/Link";
import { DetailsSection } from "./DetailsSection";
import { revisionEvent, type RevisionRow } from "./revisionEvent";
import { TimelineMark } from "./TimelineMark";

/**
 * The section "History ({n})" of the Details aside: the newest revisions as a timeline (what
 * happened, by whom and when; the newest with its dot in the accent) and "View all" to the revisions screen.
 */
export function HistorySection({
  count,
  revisions,
  href,
  className,
}: {
  /** The number of revisions of the leaf on this site. */
  count: number;
  /** The newest revisions, the newest first. */
  revisions: readonly RevisionRow[];
  /** The revisions screen. */
  href: string;
  className?: string;
}) {
  const schema = useSchema();
  const headingId = useId();
  return (
    <DetailsSection
      title={t("leaf.historyCount", { n: count })}
      headingId={headingId}
      data-section="history"
      className={className}
      action={
        <Link
          to={href}
          aria-describedby={headingId}
          className="inline-flex min-h-6 items-center gap-[5px] text-sm font-medium [&>svg]:size-3.5"
        >
          {t("details.viewAll")}
          <Icon icon={ArrowRight} name="arrow-right" />
        </Link>
      }
    >
      {schema === null || revisions.length === 0 ? null : (
        <ol aria-labelledby={headingId} className="flex flex-col gap-4">
          {revisions.map((revision, index) => (
            <li key={revision.id} className="flex items-start gap-3">
              <TimelineMark
                tone={index === 0 ? "accent" : "none"}
                last={index === revisions.length - 1}
                reach="-bottom-5"
              />
              <span className="flex min-w-0 flex-col gap-[3px]">
                <span className="text-base font-medium text-text">
                  {revisionEvent(revision, schema)}
                </span>
                <span title={formatDateTime(revision.at)} className="text-xs text-muted">
                  {t("details.revisionBy", {
                    actor: actorName(revision.actor),
                    date: formatDateTimeRecent(revision.at, { standalone: true }),
                  })}
                </span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </DetailsSection>
  );
}
