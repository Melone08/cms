// A column's value in a table cell, in a line of a row on a phone or in a `fields` section: the
// column kinds of the vocabulary, and the unsupported node for a kind this bundle does not know.

import { clsx } from "clsx";
import {
  ArrowRight,
  Bot,
  CircleAlert,
  CircleSlash,
  Clock,
  CornerDownRight,
  Mail,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { useSchema } from "../../data/schema";
import { t } from "../../i18n";
import {
  formatDate,
  formatDateTime,
  formatDateTimeRecent,
  formatNumber,
  wholeDaysUntil,
} from "../../i18n/format";
import { Avatar } from "../../ui/Avatar";
import { Badge } from "../../ui/Badge";
import { Icon } from "../../ui/Icon";
import { Link } from "../../ui/Link";
import { ToneBadge } from "../../ui/ToneBadge";
import { VisuallyHidden } from "../../ui/VisuallyHidden";
import { useDescription, useTimeZone } from "../context";
import { holds, memberAt, str, type RefScope } from "../refs";
import { targetPath } from "../target";
import { actorText, labelText, textOf } from "../texts";
import type { ColumnJson, ResourceJson } from "../types";
import { widgets } from "../widgets";

/** A state as a mark and its label in one colour; `null` as the icon is a dot. */
const STATES: Readonly<Record<string, { icon: LucideIcon | null; ink: string }>> = {
  // `ColumnJson.dots`
  positive: { icon: null, ink: "text-status-published" },
  pending: { icon: Mail, ink: "text-status-scheduled" },
  neutral: { icon: CircleSlash, ink: "text-muted" },
  // The tones of a badge column.
  success: { icon: null, ink: "text-status-published" },
  warning: { icon: TriangleAlert, ink: "text-warning" },
  danger: { icon: CircleAlert, ink: "text-danger" },
};

function State({ look, children }: { look: string; children: ReactNode }) {
  const { icon, ink } = STATES[look] ?? { icon: CircleSlash, ink: "text-muted" };
  return (
    <span
      data-tone={look}
      className={clsx(
        "inline-flex items-center gap-1.5 text-sm font-medium whitespace-nowrap [&>svg]:size-3",
        ink,
      )}
    >
      {icon === null ? (
        <span aria-hidden="true" className="mx-0.5 size-2 shrink-0 rounded-full bg-current" />
      ) : (
        <Icon icon={icon} name="state" />
      )}
      {children}
    </span>
  );
}

/** A warning below a value: why something does not work as it stands. */
export function Note({ children, hidden = false }: { children: ReactNode; hidden?: boolean }) {
  return (
    <span
      // The control the note is about has it as its description.
      aria-hidden={hidden ? true : undefined}
      className="inline-flex items-center gap-1.5 text-xs font-normal text-warning [&>svg]:size-3 [&>svg]:shrink-0"
    >
      <Icon icon={TriangleAlert} name="triangle-alert" />
      {children}
    </span>
  );
}

/** The days left from which the purge of an item is a warning. */
const FEW_DAYS = 3;

/** What the bundle shows for a node it does not know: a text, no request and no import. */
export function UnsupportedNode() {
  return <span data-unsupported="">{t("resource.unsupported")}</span>;
}

/** A template with every `{path}` replaced by the row's member; `null` when one is missing. */
export function fillTemplate(template: string, row: unknown): string | null {
  let out = "";
  let rest = template;
  for (let start = rest.indexOf("{"); start !== -1; start = rest.indexOf("{")) {
    const end = rest.indexOf("}", start);
    if (end === -1) break;
    const value = memberAt(row, rest.slice(start + 1, end));
    if (value === null || value === "") return null;
    out += rest.slice(0, start) + str(value);
    rest = rest.slice(end + 1);
  }
  return out + rest;
}

/** The browser clock, which tests replace. */
export function now(): Date {
  return new Date();
}

/** Where a value stands: a cell of a table, a line of a row on a phone, or a detail. */
export type Place = "cell" | "line" | "detail";

/** The value of a column for a row. */
export function CellValue({
  column,
  row,
  scope,
  resource,
  detailPath,
  place = "detail",
}: {
  column: ColumnJson;
  row: unknown;
  scope: RefScope;
  resource: ResourceJson | null;
  /** The detail of the row, for a column that links to it. */
  detailPath?: string | null;
  place?: Place;
}) {
  const description = useDescription();
  const schema = useSchema();
  const zone = useTimeZone();
  const textScope = { ...scope, row, resource, schema };
  const value = column.member === null ? null : memberAt(row, column.member);
  const nullText = column.null_text === null ? null : textOf(column.null_text, textScope);
  let content: ReactNode;
  const blank = value === null || value === "";
  switch (column.kind) {
    case "text":
      content = blank ? nullText : typeof value === "string" ? value : JSON.stringify(value);
      break;
    case "template":
      content =
        fillTemplate(column.template ?? "", row) ??
        (column.fallback === null ? null : fillTemplate(column.fallback, row)) ??
        nullText;
      break;
    case "number":
      content = typeof value === "number" ? formatNumber(value) : nullText;
      break;
    case "datetime":
      content =
        typeof value !== "string" || blank ? (
          nullText
        ) : place === "detail" ? (
          formatDateTime(value, zone)
        ) : (
          <time dateTime={value} title={formatDateTime(value, zone)}>
            {formatDateTimeRecent(value, {
              standalone: true,
              yesterday: true,
              now: now(),
              tz: zone,
            })}
          </time>
        );
      break;
    case "date":
      content =
        typeof value !== "string" || blank ? (
          nullText
        ) : (
          <time dateTime={value} title={formatDateTime(value, zone)}>
            {formatDate(value, zone)}
          </time>
        );
      break;
    case "days_until": {
      if (typeof value !== "string" || blank) {
        content = nullText;
        break;
      }
      const days = wholeDaysUntil(value, now());
      const text = t("resource.daysUntil", { n: days });
      content =
        days >= FEW_DAYS ? (
          text
        ) : place === "line" ? (
          <span className="text-warning">{text}</span>
        ) : (
          <ToneBadge tone="warning" icon={Clock}>
            {text}
          </ToneBadge>
        );
      break;
    }
    case "badge": {
      const tone = blank ? undefined : column.tones[str(value)];
      content =
        tone === undefined ? null : <State look={tone.tone}>{textOf(tone.text, textScope)}</State>;
      break;
    }
    case "label": {
      const label = blank ? nullText : labelText(column.source ?? "", value, description, schema);
      const dot = blank ? undefined : column.dots[str(value)];
      content = dot === undefined ? label : <State look={dot}>{label}</State>;
      break;
    }
    case "actor": {
      const actor = actorText(value, description);
      if (!actor.agent) {
        content = actor.text;
      } else if (place === "line") {
        content = (
          <>
            <VisuallyHidden>{`${t("resource.agent")} `}</VisuallyHidden>
            {actor.text}
          </>
        );
      } else {
        content = (
          <span className="inline-flex items-center gap-2.5">
            <Icon icon={Bot} name="agent" />
            <span className="flex flex-col gap-0.5">
              <span className="flex flex-wrap items-center gap-2 font-medium text-text">
                {actor.name}
                <Badge>{t("resource.agent")}</Badge>
              </span>
              {actor.owner === null ? null : (
                <span className="text-xs text-muted">{actor.owner}</span>
              )}
            </span>
          </span>
        );
      }
      break;
    }
    case "target": {
      const target =
        typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
      const label = typeof target["label"] === "string" ? target["label"] : "";
      const site = column.site_member === null ? null : memberAt(row, column.site_member);
      const path = targetPath(
        target,
        typeof site === "string" ? site : null,
        description.resources,
      );
      content =
        path === null || place === "line" ? (
          label
        ) : (
          <Link to={path} className="font-medium">
            {label}
          </Link>
        );
      break;
    }
    case "widget":
      if (column.widget === "scope_matrix") {
        content = <widgets.scope_matrix.Summary value={value} inline={place === "line"} />;
      } else if (column.widget === "role_assignments") {
        content = (
          <widgets.role_assignments.Summary value={value} roles={scopeRoles(scope)} row={row} />
        );
      } else {
        content = <UnsupportedNode />;
      }
      break;
    default:
      return <UnsupportedNode />;
  }
  if (column.link === "detail" && detailPath !== undefined && detailPath !== null) {
    content = <Link to={detailPath}>{content}</Link>;
  }
  const secondary =
    column.secondary === null || !holds(column.secondary.when, { ...scope, row })
      ? null
      : column.secondary.text === null
        ? fillTemplate(column.secondary.template ?? "", row)
        : textOf(column.secondary.text, textScope);
  const badges = column.badges.filter((badge) => holds(badge.when, { ...scope, row }));
  if (secondary === null && badges.length === 0) return <>{content}</>;
  // A date has its state in a badge; any other value has what is wrong with it below.
  const dated = column.kind === "date" || column.kind === "datetime";
  const marks = badges.map((badge, index) => {
    const text = textOf(badge.text, textScope);
    return !dated && badge.tone === "warning" ? (
      <Note key={index}>{text}</Note>
    ) : (
      <ToneBadge key={index} tone={badge.tone} {...(dated ? { icon: Clock } : {})}>
        {text}
      </ToneBadge>
    );
  });
  if (place === "line") {
    return (
      <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
        {content}
        {secondary === null ? null : (
          <span className={content === null || content === "" ? undefined : "text-muted"}>
            {secondary}
          </span>
        )}
        {marks}
      </span>
    );
  }
  return (
    <span className="inline-flex flex-col items-start gap-1">
      {content === null || content === "" ? null : <span>{content}</span>}
      {secondary === null ? null : (
        <span className="text-xs font-normal text-muted">{secondary}</span>
      )}
      {marks}
    </span>
  );
}

/** A person in a table: the initials before the name, and "You" after one's own. */
export function Person({
  name,
  current,
  children,
}: {
  name: string;
  current: boolean;
  children: ReactNode;
}) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <Avatar name={name} current={current} />
      {children}
      {current ? <Badge>{t("users.you")}</Badge> : null}
    </span>
  );
}

/** The arrow before where a redirect leads. */
export function TargetArrow({ line }: { line: boolean }) {
  return (
    <span className="shrink-0 text-muted">
      <Icon icon={line ? CornerDownRight : ArrowRight} name="arrow" />
    </span>
  );
}

/** The roles of the screen's data, for the role assignments summary. */
function scopeRoles(scope: RefScope): { handle: string; label: string }[] {
  const items = memberAt(scope.data, "options.roles.items");
  if (!Array.isArray(items)) return [];
  return items.flatMap((item: unknown) => {
    const role = item as { handle?: unknown; label?: unknown } | null;
    return role !== null && typeof role.handle === "string" && typeof role.label === "string"
      ? [{ handle: role.handle, label: role.label }]
      : [];
  });
}
