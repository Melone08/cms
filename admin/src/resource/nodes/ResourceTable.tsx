// The table of an index view or a related section: search, filters, sort, paging, the empty and
// filtered-empty states, the header controls and the row controls. Query state is the URL's on an
// index; a navigation with `replace` changes it. On a phone, and in a leaf slot, a row is a few
// lines instead of cells (layout.ts); its controls keep their place in the document, so a dialog
// they opened survives a resize.

import { clsx } from "clsx";
import { Bot, FileText, Image, Shield, SlidersHorizontal, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { readFailure } from "../../app/actions";
import { ScreenToolbar } from "../../app/ActionBar";
import { SortFields, type ListSort, type SortColumn } from "../../app/ListFilterSheet";
import { NoMatches } from "../../app/NoMatches";
import { resourceIcon } from "../../app/navIcons";
import { ReadFailureAlert } from "../../app/ReadFailureAlert";
import { useData } from "../../data/context";
import { useSchema } from "../../data/schema";
import { useSession } from "../../data/session";
import { t } from "../../i18n";
import { RAIL, useMediaQuery } from "../../lib/media";
import { PICKER_SEARCH_DEBOUNCE_MS } from "../../lib/timing";
import { Avatar } from "../../ui/Avatar";
import { Badge } from "../../ui/Badge";
import { Button, IconButton } from "../../ui/Button";
import { Dialog } from "../../ui/Dialog";
import { DialogActions } from "../../ui/DialogActions";
import { EmptyState } from "../../ui/EmptyState";
import { FIELD } from "../../ui/field";
import { Combobox, type ComboboxOption } from "../../ui/Combobox";
import { Icon } from "../../ui/Icon";
import { Pagination } from "../../ui/Pagination";
import { RadioGroup } from "../../ui/RadioGroup";
import { SearchInput } from "../../ui/SearchInput";
import { Select } from "../../ui/Select";
import { Skeleton } from "../../ui/Skeleton";
import { SortHeader } from "../../ui/SortHeader";
import { Table, Td, Th } from "../../ui/Table";
import { VisuallyHidden } from "../../ui/VisuallyHidden";
import { useDescription, useTimeZone } from "../context";
import { optionItems } from "../fields";
import { columnNames, tableLayout, type TableLayout } from "../layout";
import { holds, memberAt, resolveInput, str, type RefScope } from "../refs";
import { actorText, holdsPermission, textOf } from "../texts";
import type { ColumnJson, FilterJson, ResourceJson, Rows, TableJson } from "../types";
import { CellValue, Note, Person, TargetArrow, UnsupportedNode, fillTemplate } from "./Cell";
import { adminPath, controlState, RowControls } from "./Controls";

const FILTER_KINDS = new Set(["select", "radio", "combobox", "date_from", "date_to"]);

/** The offset of a time zone from UTC at an instant, in minutes. */
function offsetMinutes(zone: string, at: number): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(at));
  const part = (type: string) => Number(parts.find((entry) => entry.type === type)?.value ?? 0);
  const local = Date.UTC(
    part("year"),
    part("month") - 1,
    part("day"),
    part("hour"),
    part("minute"),
    part("second"),
  );
  return Math.round((local - at) / 60000);
}

function zoneOf(zone: string | undefined): string {
  return zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/** The instant a day starts in a time zone, as RFC 3339; `days` moves the day. */
export function startOfDay(date: string, zone: string | undefined, days = 0): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (match === null) return null;
  const [, y = "0", m = "1", d = "1"] = match;
  const guess = Date.UTC(Number(y), Number(m) - 1, Number(d) + days);
  const name = zoneOf(zone);
  let instant = guess - offsetMinutes(name, guess) * 60000;
  instant = guess - offsetMinutes(name, instant) * 60000;
  return new Date(instant).toISOString().replace(".000Z", "Z");
}

/** The date an instant falls on in a time zone; `days` moves the day. */
export function dayOf(instant: string, zone: string | undefined, days = 0): string {
  const at = new Date(instant).getTime();
  if (Number.isNaN(at)) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: zoneOf(zone),
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(at + days * 86_400_000));
}

/** The query without its page: a new search or filter starts at the first page. */
function withoutPage(query: Readonly<Record<string, string>>): Record<string, string> {
  return Object.fromEntries(Object.entries(query).filter(([key]) => key !== "page"));
}

/** The keys a table keeps in the query: `q`, `page`, `sort` and its filters. */
function filterKeys(table: TableJson): string[] {
  return table.filters.map((filter) => filter.key);
}

/** Whether the query holds a search or a filter. */
function filtered(table: TableJson, query: Readonly<Record<string, string>>): boolean {
  return (query["q"] ?? "") !== "" || filterKeys(table).some((key) => (query[key] ?? "") !== "");
}

function searchOf(query: Readonly<Record<string, string>>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) if (value !== "") params.set(key, value);
  const text = params.toString();
  return text === "" ? "" : `?${text}`;
}

/** One filter's control. */
function FilterControl({
  filter,
  query,
  options,
  scope,
  all,
  chosen,
  inSheet = false,
  onChoose,
  onChange,
}: {
  filter: FilterJson;
  query: Readonly<Record<string, string>>;
  options: unknown;
  scope: RefScope;
  /** What it shows while it filters nothing; its label, which a toolbar hides, without one. */
  all: string | null;
  /** The option chosen last, for a combobox whose options do not hold it. */
  chosen: ComboboxOption | undefined;
  onChoose: (option: ComboboxOption) => void;
  /** In the sheet of filters: with its label, and a radio as a select. */
  inSheet?: boolean;
  onChange: (value: string) => void;
}) {
  const data = useData();
  const session = useSession();
  const schema = useSchema();
  const description = useDescription();
  const zone = useTimeZone();
  const label = textOf(filter.label, scope);
  const value = query[filter.key] ?? "";
  const [found, setFound] = useState<unknown>(null);
  /** The text of a combobox whose answer is still to come. */
  const [searching, setSearching] = useState<string | null>(null);
  const search = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    [],
  );
  const items = optionItems(filter.options, {
    scope,
    session,
    schema,
    loaded: found ?? options,
    auditCodes: description.labels.audit_codes,
  });
  switch (filter.kind) {
    case "radio":
    case "select": {
      const none = all ?? t("list.filterAllOptions");
      const withAll = items[0]?.value === "" ? items : [{ value: "", label: none }, ...items];
      return filter.kind === "radio" && !inSheet ? (
        <RadioGroup
          variant="segmented"
          label={label}
          value={value}
          options={withAll}
          onValueChange={onChange}
        />
      ) : (
        <Select
          label={label}
          hideLabel={!inSheet}
          narrow={!inSheet}
          value={value}
          options={withAll}
          valueText={value === "" && !inSheet && all === null ? label : undefined}
          onValueChange={onChange}
        />
      );
    }
    case "combobox": {
      const choices: ComboboxOption[] = items.map((item) => ({
        value: item.value,
        label: item.label,
      }));
      const read = filter.options !== null && "read" in filter.options ? filter.options.read : null;
      return (
        <Combobox
          label={label}
          hideLabel={!inSheet}
          placeholder={all ?? label}
          // Until the answer is there, only the options that match: Enter picks the first one.
          options={
            searching === null
              ? choices
              : choices.filter((option) =>
                  option.label.toLowerCase().includes(searching.trim().toLowerCase()),
                )
          }
          value={
            value === ""
              ? null
              : (choices.find((option) => option.value === value) ??
                (chosen?.value === value ? chosen : { value, label: t("list.selected", { n: 1 }) }))
          }
          onValueChange={(next) => {
            if (next !== null) onChoose(next);
            onChange(next?.value ?? "");
          }}
          {...(read === null
            ? {}
            : {
                onInputValueChange: (text: string) => {
                  if (timer.current !== null) clearTimeout(timer.current);
                  const mine = (search.current += 1);
                  setSearching(text);
                  timer.current = setTimeout(() => {
                    timer.current = null;
                    void data
                      .readByName(read.name, { ...resolveInput(read.input, scope), q: text })
                      .then(
                        (answer) => {
                          // An older answer never replaces a newer one.
                          if (search.current !== mine) return;
                          setFound(answer);
                          setSearching(null);
                        },
                        () => undefined,
                      );
                  }, PICKER_SEARCH_DEBOUNCE_MS);
                },
              })}
        />
      );
    }
    case "date_from":
    case "date_to": {
      const shown = value === "" ? "" : dayOf(value, zone, filter.kind === "date_to" ? -1 : 0);
      return (
        <label className="flex flex-col gap-[7px]">
          <span className="text-base font-medium text-text">{label}</span>
          <input
            type="date"
            value={shown}
            className={`${FIELD} h-field`}
            onChange={(event) => {
              const date = event.target.value;
              const instant =
                date === ""
                  ? ""
                  : (startOfDay(date, zone, filter.kind === "date_to" ? 1 : 0) ?? "");
              onChange(instant);
            }}
          />
        </label>
      );
    }
    default:
      return <UnsupportedNode />;
  }
}

/** The selects and comboboxes the toolbar has room for. */
const BAR_FILTERS = 3;

/** The filters the toolbar has room for beside the search: the radios and three others. */
function barFilters(filters: readonly FilterJson[]): FilterJson[] {
  const radios = filters.filter((filter) => filter.kind === "radio");
  const others = filters.filter((filter) => filter.kind === "select" || filter.kind === "combobox");
  return [...radios, ...others.slice(0, BAR_FILTERS)];
}

/** The filters, and on a phone the sort, as a draft that "Apply filters" applies. */
function FilterSheet({
  open,
  title,
  slideOver,
  onClose,
  ...form
}: {
  open: boolean;
  title: string;
  slideOver: boolean;
  onClose: () => void;
} & FilterFormProps) {
  return (
    <Dialog
      open={open}
      closeButton
      title={title}
      variant={slideOver ? "sheet" : "center"}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <FilterForm {...form} />
    </Dialog>
  );
}

interface FilterFormProps {
  filters: readonly FilterJson[];
  query: Readonly<Record<string, string>>;
  columns: readonly SortColumn[];
  sort: ListSort | null;
  filtered: boolean;
  control: (
    filter: FilterJson,
    draft: Readonly<Record<string, string>>,
    set: (value: string) => void,
  ) => ReactNode;
  onApply: (draft: Record<string, string>, sort: ListSort | null) => void;
  onClear: () => void;
}

/** The draft of the filters; it starts from the query each time the sheet opens. */
function FilterForm({
  filters,
  query,
  columns,
  sort,
  filtered: isFiltered,
  control,
  onApply,
  onClear,
}: FilterFormProps) {
  const [draft, setDraft] = useState<Record<string, string>>({ ...query });
  const [order, setOrder] = useState(sort);
  return (
    <form
      className="flex min-h-full flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        onApply(draft, order);
      }}
    >
      {filters.map((filter) => (
        <div key={filter.key}>
          {control(filter, draft, (value) => {
            setDraft((current) => ({ ...current, [filter.key]: value }));
          })}
        </div>
      ))}
      {order === null || columns.length === 0 ? null : (
        <SortFields columns={columns} sort={order} onChange={setOrder} />
      )}
      <DialogActions>
        {isFiltered ? <Button onClick={onClear}>{t("list.clearFilters")}</Button> : null}
        <Button type="submit" variant="primary">
          {t("list.applyFilters")}
        </Button>
      </DialogActions>
    </form>
  );
}

const LEADS: Readonly<Record<string, LucideIcon>> = {
  role: Shield,
  agent: Bot,
  leaf: FileText,
  asset: Image,
};

/** What stands before the title of a row: an icon, or who did it. */
function RowLead({
  layout,
  resource,
  row,
  scope,
}: {
  layout: TableLayout;
  resource: ResourceJson;
  row: unknown;
  scope: RefScope;
}) {
  const description = useDescription();
  let icon: LucideIcon | undefined;
  if (layout.lead === "actor") {
    const actor = actorText(memberAt(row, "actor"), description);
    if (!actor.agent) {
      return (
        <Avatar
          name={actor.name}
          current={scope.user !== null && memberAt(row, "actor.user") === scope.user}
        />
      );
    }
    icon = Bot;
  } else if (layout.lead === "extension") {
    icon = resourceIcon(resource);
  } else {
    icon = LEADS[layout.lead === "trashed" ? str(memberAt(row, "kind")) : (layout.lead ?? "")];
  }
  return icon === undefined ? null : (
    <span
      className={clsx(
        "inline-flex shrink-0 justify-center text-muted",
        layout.lead === "actor" && "w-8",
      )}
    >
      <Icon icon={icon} name="lead" />
    </span>
  );
}

/** The `index`th control of the body row with this record key. */
function rowControl(
  body: HTMLTableSectionElement | null,
  key: string | null,
  index: number,
): HTMLElement | null {
  if (body === null || key === null) return null;
  const row = Array.from(body.querySelectorAll<HTMLTableRowElement>("tr")).find(
    (candidate) => candidate.dataset["key"] === key,
  );
  return row?.querySelectorAll<HTMLElement>("[data-row-control], [id^='rowmenu-']")[index] ?? null;
}

export interface ResourceTableProps {
  table: TableJson;
  resource: ResourceJson;
  rows: Rows | null;
  scope: RefScope;
  /** The query of the table: the URL's on an index, the section's own on a related table. */
  query: Readonly<Record<string, string>>;
  /** A new query; `replace` navigations on an index. */
  onQuery: (next: Record<string, string>) => void;
  /** The filter options the loader read, by filter key. */
  options: unknown;
  /** Where focus goes when the last row was removed. */
  heading: () => HTMLElement | null;
  /** Prefixes the DOM ids of the rows' menus. */
  idBase: string;
  /** The table is part of another screen: a leaf slot, in rows of a few lines and no full width. */
  slot?: boolean;
  /** The table is the screen: without rows it says so in the middle of it, with this action. */
  emptyAction?: ReactNode;
  /** Reads the rows again with the same query; the screen's reload by default. */
  reload?: () => void;
  /** The error of a read of the rows the table owner made itself, with its retry. */
  failure?: { error: unknown; retry: () => void } | null;
}

/** A table of a description. */
export function ResourceTable(props: ResourceTableProps) {
  const { table, resource, scope, slot = false } = props;
  const phone = !useMediaQuery(RAIL);
  const compact = phone || slot;
  const layout = tableLayout(table, resource.paths.detail !== null);
  const names = columnNames(table);
  /** What was chosen in a combobox that reads its options, which may not be among the first ones. */
  const [chosen, setChosen] = useState<Readonly<Record<string, ComboboxOption>>>({});
  const [filtering, setFiltering] = useState(false);
  const schema = useSchema();
  const session = useSession();
  // The query this table navigated to, until the screen's query changes.
  const queryKey = JSON.stringify(props.query);
  const [local, setLocal] = useState<{ source: string; query: Record<string, string> } | null>(
    null,
  );
  const query: Record<string, string> =
    local !== null && local.source === queryKey ? local.query : { ...props.query };
  const [search, setSearch] = useState(query["q"] ?? "");
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (searchTimer.current !== null) clearTimeout(searchTimer.current);
    },
    [],
  );
  // The rows removed after their control succeeded, until the screen's rows change.
  const rowsKey = JSON.stringify(
    props.rows?.items.map((row) => memberAt(row, resource.record_key)),
  );
  const [gone, setGone] = useState<{ source: string; keys: ReadonlySet<string> } | null>(null);
  const removed: ReadonlySet<string> =
    gone !== null && gone.source === rowsKey ? gone.keys : new Set();
  const bodyRef = useRef<HTMLTableSectionElement>(null);
  const textScope = { ...scope, resource, schema };

  const change = (next: Record<string, string>) => {
    const clean: Record<string, string> = {};
    for (const [key, value] of Object.entries(next)) if (value !== "") clean[key] = value;
    setLocal({ source: queryKey, query: clean });
    props.onQuery(clean);
  };
  const setFilter = (key: string, value: string) => {
    change(withoutPage({ ...query, [key]: value }));
  };
  const clear = () => {
    const dropped = ["q", "page", ...filterKeys(table)];
    setSearch("");
    change(Object.fromEntries(Object.entries(query).filter(([key]) => !dropped.includes(key))));
  };

  const rows = (props.rows?.items ?? []).filter(
    (row) => !removed.has(str(memberAt(row, resource.record_key))),
  );
  const isFiltered = filtered(table, query);
  // The column of row controls is there when the user may use one of them somewhere.
  const controlSite = resource.scope === "site" ? (scope.site ?? null) : null;
  const hasRowControls = table.row_controls.some(
    (control) =>
      control.needs.length === 0 ||
      control.needs.some((need) => holdsPermission(session, need, controlSite)),
  );
  const titleOf = (row: unknown): string => {
    if (resource.title !== null) {
      const value = memberAt(row, resource.title);
      if (value !== null) return str(value);
    }
    const first = table.columns[0];
    if (first === undefined) return "";
    const member =
      first.member === null ? fillTemplate(first.template ?? "", row) : memberAt(row, first.member);
    return str(member);
  };

  const total = props.rows?.total;
  const page = props.rows?.page ?? 1;
  const perPage = props.rows?.per_page ?? 0;
  const pages = total === undefined || perPage === 0 ? 1 : Math.max(1, Math.ceil(total / perPage));
  const goto = (next: number) => {
    change({ ...query, page: String(next) });
  };

  /**
   * After a row went: focus the same control in the next row, else the previous, else the heading;
   * then read the rows again with the same query, so the range, the total and the empty state
   * follow. A page whose last row went shows the page before it.
   */
  const removeRow = (key: string, index: number, controlIndex: number) => {
    const neighbours = [rows[index + 1], rows[index - 1]].map((row) =>
      row === undefined ? null : str(memberAt(row, resource.record_key)),
    );
    setGone({ source: rowsKey, keys: new Set([...removed, key]) });
    requestAnimationFrame(() => {
      // By key: the rows may have been read again meanwhile.
      const [next = null, previous = null] = neighbours;
      (
        rowControl(bodyRef.current, next, controlIndex) ??
        rowControl(bodyRef.current, previous, controlIndex) ??
        props.heading()
      )?.focus();
    });
    if (rows.length === 1 && page > 1) {
      goto(page - 1);
    } else if (props.reload !== undefined) {
      props.reload();
    }
    // On a screen of its own the table needs no read: the screen reloads after every action.
  };

  const sortState = (key: string): "ascending" | "descending" | undefined => {
    const current = query["sort"] ?? table.sort?.default ?? "";
    if (current === key) return "ascending";
    if (current === `-${key}`) return "descending";
    return undefined;
  };

  const screenful = props.emptyAction !== undefined;
  const failed = props.failure !== undefined && props.failure !== null;
  const loading = props.rows === null && !failed;
  const columnOf = (name: string): ColumnJson | undefined => names.get(name);
  const isWide = (column: ColumnJson) =>
    [...layout.wide].some((name) => names.get(name) === column);
  const isTitle = (column: ColumnJson) => column === table.columns[0];

  /** Why the controls of a row are off: said below its title, where everyone can read it. */
  const reasonsOf = (rowScope: RefScope): string[] =>
    table.row_controls.flatMap((control) => {
      const state = controlState(control, rowScope, session, resource);
      return state.visible && state.reason !== null ? [state.reason] : [];
    });

  const titleValue = (
    column: ColumnJson,
    row: Record<string, unknown>,
    rowScope: RefScope,
    detailPath: string | null,
  ) => {
    const value = (
      <CellValue
        column={column}
        row={row}
        scope={rowScope}
        resource={resource}
        detailPath={detailPath}
        place="cell"
      />
    );
    const name = column.avatar ? memberAt(row, column.member ?? "") : null;
    const reasons = reasonsOf(rowScope);
    const lines = (
      <span className="inline-flex min-w-0 flex-col items-start gap-1 font-medium text-text wrap-anywhere">
        {value}
        {reasons.map((reason) => (
          <Note key={reason} hidden>
            {reason}
          </Note>
        ))}
      </span>
    );
    if (typeof name === "string") {
      return (
        <Person
          name={name}
          current={typeof scope.user === "string" && memberAt(row, "id") === scope.user}
        >
          {lines}
        </Person>
      );
    }
    return layout.leadInTable ? (
      <span className="inline-flex items-center gap-2.5">
        <RowLead layout={layout} resource={resource} row={row} scope={scope} />
        {lines}
      </span>
    ) : (
      lines
    );
  };

  /** A row in lines: what it is, what else there is to say, and its state at the end. */
  const summary = (row: Record<string, unknown>, rowScope: RefScope, detailPath: string | null) => {
    const cell = (name: string) => {
      const column = columnOf(name);
      if (column === undefined) return null;
      const value = (
        <CellValue
          column={column}
          row={row}
          scope={rowScope}
          resource={resource}
          detailPath={detailPath}
          place={isTitle(column) && layout.title.length === 1 ? "cell" : "line"}
        />
      );
      if (name === "template" && table.read === "redirect_list") {
        return (
          <span className="inline-flex items-center gap-2 text-base text-text [&_svg]:size-[15px]">
            <TargetArrow line />
            {value}
          </span>
        );
      }
      // An empty value would leave a dot with nothing after it.
      const held =
        column.member !== null
          ? memberAt(row, column.member)
          : (fillTemplate(column.template ?? "", row) ?? fillTemplate(column.fallback ?? "", row));
      const none = column.null_text;
      const dash = none !== null && "key" in none && none.key === "common.dash";
      const empty = (held === null || held === "") && (none === null || dash);
      const said =
        (column.secondary !== null && holds(column.secondary.when, rowScope)) ||
        column.badges.some((badge) => holds(badge.when, rowScope));
      return empty && !said ? null : value;
    };
    const joined = (parts: readonly string[]) => {
      const cells = parts.flatMap((name) => {
        const value = cell(name);
        return value === null ? [] : [{ name, value }];
      });
      if (parts[0] === "actor") {
        const [actor, source] = cells;
        return (
          <span>
            {actor?.value} {source === undefined ? null : <>{t("audit.via")} </>}
            {source?.value}
          </span>
        );
      }
      return cells.map(({ name, value }, index) => (
        <span key={name}>
          {index === 0 ? null : <span aria-hidden="true">{" · "}</span>}
          {value}
        </span>
      ));
    };
    const [first] = table.columns;
    const name = first?.avatar === true ? memberAt(row, first.member ?? "") : null;
    const own = typeof scope.user === "string" && memberAt(row, "id") === scope.user;
    const reasons = reasonsOf(rowScope);
    return (
      <div className="flex min-w-0 flex-1 items-center gap-3">
        {typeof name === "string" ? (
          <Avatar name={name} current={own} />
        ) : slot ? null : (
          <RowLead layout={layout} resource={resource} row={row} scope={scope} />
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-1 text-sm text-body wrap-anywhere">
          <div
            className={clsx(
              "text-base font-medium text-text",
              !slot && "[&_a]:after:absolute [&_a]:after:inset-0",
            )}
          >
            {joined(layout.title)}
            {typeof name === "string" && own ? (
              <span className="ml-2">
                <Badge>{t("users.you")}</Badge>
              </span>
            ) : null}
          </div>
          {reasons.map((reason) => (
            <Note key={reason} hidden>
              {reason}
            </Note>
          ))}
          {layout.lines.map((line) => {
            const column = line.label === true ? columnOf(line.columns[0] ?? "") : undefined;
            return (
              <div key={line.columns.join()} className="flex flex-wrap items-center gap-x-1">
                {column === undefined ? null : (
                  <span>{textOf(column.header, { ...textScope, row })}</span>
                )}
                {joined(line.columns)}
              </div>
            );
          })}
        </div>
        {layout.end === null ? null : (
          <div className="shrink-0 text-sm text-body">{endValue(row, rowScope)}</div>
        )}
      </div>
    );
  };
  const endValue = (row: Record<string, unknown>, rowScope: RefScope) => {
    const column = columnOf(layout.end ?? "");
    if (column === undefined) return null;
    return column.member === "user_count" ? (
      t("roles.userCount", { n: Number(memberAt(row, "user_count")) })
    ) : (
      <CellValue column={column} row={row} scope={rowScope} resource={resource} place="line" />
    );
  };

  const cellOf = (column: ColumnJson, row: Record<string, unknown>, rowScope: RefScope) => {
    if (column.member === "user_count") {
      return t("roles.userCount", { n: Number(memberAt(row, "user_count")) });
    }
    const value = (
      <CellValue column={column} row={row} scope={rowScope} resource={resource} place="cell" />
    );
    return table.read === "redirect_list" && column.kind === "template" ? (
      <span className="inline-flex items-center gap-2.5 text-base font-medium text-text">
        <TargetArrow line={false} />
        {value}
      </span>
    ) : table.read === "audit_list" && column.kind === "actor" ? (
      <span className="font-medium text-text">{value}</span>
    ) : (
      value
    );
  };

  let content: ReactNode;
  if (props.failure !== undefined && props.failure !== null) {
    content = (
      <ReadFailureAlert failure={readFailure(props.failure.error)} onRetry={props.failure.retry} />
    );
  } else if (loading) {
    content = (
      <div aria-busy="true" className="flex flex-col gap-3">
        <Skeleton className="h-12" />
        <Skeleton className="h-12" />
      </div>
    );
  } else if (rows.length === 0 && !isFiltered) {
    content =
      table.empty === null ? null : screenful ? (
        <EmptyState
          fill="toolbar"
          icon={resource.namespace === null ? layout.empty.icon : resourceIcon(resource)}
          motion={layout.empty.motion}
          heading={textOf(table.empty, textScope)}
          text={layout.empty.hint === null ? null : t(layout.empty.hint)}
        >
          {props.emptyAction}
        </EmptyState>
      ) : (
        <p className={clsx("text-base text-text", !slot && "py-4")}>
          {textOf(table.empty, textScope)}
        </p>
      );
  } else if (rows.length === 0) {
    content = screenful ? (
      <NoMatches
        heading={
          table.filtered_empty === null
            ? t("relation.noResults")
            : textOf(table.filtered_empty, textScope)
        }
        onClear={clear}
      />
    ) : (
      <div className={clsx("flex flex-col items-start gap-3", !slot && "py-4")}>
        <p className="text-base text-text">
          {table.filtered_empty === null ? "" : textOf(table.filtered_empty, textScope)}
        </p>
        <Button onClick={clear}>{t("list.clearFilters")}</Button>
      </div>
    );
  } else {
    content = (
      <Table caption={textOf(table.caption, textScope)} layout={compact ? "rows" : "list"}>
        {compact ? null : (
          <thead>
            <tr>
              {table.columns.map((column, index) => {
                const header = textOf(column.header, textScope);
                const className = isWide(column) ? "max-lg:hidden" : undefined;
                if (column.sort === null) {
                  return (
                    <Th key={index} className={className}>
                      {header}
                    </Th>
                  );
                }
                const sortKey = column.sort;
                const state = sortState(sortKey);
                return (
                  <SortHeader
                    key={index}
                    className={className}
                    label={header}
                    direction={state ?? null}
                    onSort={() => {
                      change({ ...query, sort: state === "ascending" ? `-${sortKey}` : sortKey });
                    }}
                  />
                );
              })}
              {hasRowControls ? (
                // A cell of the table's layout, so it keeps its header semantics; only its text is
                // hidden, and it adds no padding to the column.
                <Th className="px-0!">
                  <VisuallyHidden>{t("table.actions")}</VisuallyHidden>
                </Th>
              ) : null}
            </tr>
          </thead>
        )}
        <tbody
          ref={bodyRef}
          role="rowgroup"
          className={compact ? clsx("block", slot && "border-t border-border-default") : undefined}
        >
          {rows.map((row, index) => {
            const key = str(memberAt(row, resource.record_key));
            const rowScope: RefScope = { ...scope, row };
            const detailPath =
              resource.paths.detail === null
                ? null
                : adminPath(resource.paths.detail, scope.site, key);
            const title = titleOf(row);
            return (
              <tr
                key={key}
                role="row"
                data-key={key}
                className={
                  compact
                    ? "relative flex min-h-[74px] items-center gap-2 border-b border-border-default py-3.5"
                    : undefined
                }
              >
                {compact ? (
                  <Td
                    key="summary"
                    role="cell"
                    className="flex h-auto! min-w-0 flex-1 border-0! p-0!"
                  >
                    {summary(row, rowScope, detailPath)}
                  </Td>
                ) : (
                  table.columns.map((column, columnIndex) => (
                    <Td
                      key={columnIndex}
                      role="cell"
                      className={clsx(
                        ROW_HEIGHT[table.read] ?? "h-19",
                        !(isTitle(column) && table.read !== "audit_list") && "text-sm text-body",
                        // Its height grows with a value of several lines.
                        "py-2.5",
                        isWide(column) && "max-lg:hidden",
                      )}
                    >
                      {isTitle(column) && table.read !== "audit_list"
                        ? titleValue(column, row, rowScope, detailPath)
                        : cellOf(column, row, rowScope)}
                    </Td>
                  ))
                )}
                {hasRowControls ? (
                  <Td
                    key="controls"
                    role="cell"
                    className={
                      compact
                        ? // Above the link of the title, which covers the row.
                          "h-auto! shrink-0 border-0! p-0! [&>button]:relative [&>button]:z-1"
                        : "w-0 text-right whitespace-nowrap"
                    }
                  >
                    <RowControls
                      controls={table.row_controls}
                      resource={resource}
                      scope={rowScope}
                      rowTitle={title}
                      menuId={`rowmenu-${props.idBase}-${String(index)}`}
                      compact={compact}
                      source={
                        resource.detail === null
                          ? null
                          : {
                              read: resource.detail.read,
                              keyInput: resource.detail.key_input,
                              id: key,
                            }
                      }
                      handlers={{
                        onRemoveRow: () => {
                          removeRow(key, index, 0);
                        },
                      }}
                    />
                  </Td>
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </Table>
    );
  }

  // The filters: a few in the toolbar and the rest in a slide-over, or on a phone all of them but
  // the radio of a table without a search in a sheet, with the sort.
  const known = table.filters.filter((filter) => FILTER_KINDS.has(filter.kind));
  const inBar = barFilters(known);
  const bar = compact
    ? table.search === null
      ? known.filter((filter) => filter.kind === "radio")
      : []
    : inBar;
  const inSheet = compact
    ? known.filter((filter) => !bar.includes(filter))
    : inBar.length < known.length
      ? known.filter((filter) => filter.kind !== "radio")
      : [];
  const sortColumns: SortColumn[] = !compact
    ? []
    : table.columns.flatMap((column) =>
        column.sort === null
          ? []
          : [
              {
                value: column.sort,
                label: textOf(column.header, textScope),
                kind:
                  column.kind === "text" || column.kind === "template"
                    ? "text"
                    : column.kind === "date" || column.kind === "datetime"
                      ? "date"
                      : "other",
              },
            ],
      );
  const sheet = inSheet.length > 0 || sortColumns.length > 0;
  const active = inSheet.filter((filter) => (query[filter.key] ?? "") !== "").length;
  const allText = (filter: FilterJson): string | null => {
    const key = layout.all[filter.key];
    return key === undefined ? null : t(key);
  };
  const filterControl = (
    filter: FilterJson,
    values: Readonly<Record<string, string>>,
    set: (value: string) => void,
    within: boolean,
  ) => (
    <FilterControl
      filter={filter}
      query={values}
      options={memberAt(props.options, filter.key)}
      scope={textScope}
      all={allText(filter)}
      chosen={chosen[filter.key]}
      onChoose={(option) => {
        setChosen((current) => ({ ...current, [filter.key]: option }));
      }}
      inSheet={within}
      onChange={set}
    />
  );
  const sorted = query["sort"] ?? table.sort?.default ?? "";
  const sheetTitle =
    sortColumns.length > 0
      ? t("list.filterAndSort")
      : t(compact ? "list.filters" : layout.filterTitle);
  const sheetName =
    active === 0
      ? sortColumns.length > 0
        ? t("list.filterAndSort")
        : t("list.filters")
      : t(sortColumns.length > 0 ? "list.filterAndSortActive" : "list.filtersActive", {
          n: active,
        });
  const openSheet = () => {
    setFiltering(true);
  };
  const mark =
    active === 0 ? null : (
      <span
        aria-hidden="true"
        className="absolute -top-1 -right-1 size-3 rounded-full border-2 border-surface bg-accent"
      />
    );
  const countText =
    total === undefined || rows.length === 0
      ? null
      : layout.count === null
        ? t("resource.slot.count", {
            n: total,
            singular: textOf(resource.singular, textScope),
            plural: textOf(resource.label, textScope),
          })
        : t(layout.count, { n: total });
  const toolbar =
    table.search === null && table.filters.length === 0 && !sheet ? null : (
      <>
        {table.search === null ? null : (
          <SearchInput
            wide={phone}
            label={textOf(table.search.label, textScope)}
            value={search}
            onChange={(event) => {
              const text = event.target.value;
              setSearch(text);
              if (searchTimer.current !== null) clearTimeout(searchTimer.current);
              searchTimer.current = setTimeout(() => {
                searchTimer.current = null;
                change(withoutPage({ ...query, q: text }));
              }, PICKER_SEARCH_DEBOUNCE_MS);
            }}
          />
        )}
        {bar.map((filter) => (
          <div
            key={filter.key}
            className={clsx(
              filter.kind === "combobox" && "w-44",
              // The sheet has them all.
              !compact && inBar.length < known.length && filter.kind !== "radio" && "max-lg:hidden",
            )}
          >
            {filterControl(
              filter,
              query,
              (value) => {
                setFilter(filter.key, value);
              },
              false,
            )}
          </div>
        ))}
        {table.filters
          .filter((filter) => !FILTER_KINDS.has(filter.kind))
          .map((filter) => (
            <UnsupportedNode key={filter.key} />
          ))}
        {!compact && isFiltered && rows.length > 0 ? (
          <Button variant="ghost" onClick={clear}>
            {t("list.clearFilters")}
          </Button>
        ) : null}
        {!sheet ? null : compact && table.search !== null ? (
          <IconButton
            variant="secondary"
            label={sheetName}
            className="relative"
            onClick={openSheet}
          >
            <Icon icon={SlidersHorizontal} name="sliders-horizontal" />
            {mark}
          </IconButton>
        ) : (
          <Button className="relative ml-auto" aria-label={sheetName} onClick={openSheet}>
            <Icon icon={SlidersHorizontal} name="sliders-horizontal" />
            {t(sortColumns.length > 0 ? "list.filterAndSort" : "list.filters")}
            {mark}
          </Button>
        )}
        {compact || sheet || countText === null ? null : (
          <span className="ml-auto text-sm text-muted max-lg:hidden">{countText}</span>
        )}
      </>
    );
  const unfilteredEmpty = !loading && !failed && rows.length === 0 && !isFiltered;

  return (
    <div className="flex flex-col gap-4">
      {slot ? (
        toolbar === null || unfilteredEmpty ? null : (
          <div role="search" className="flex items-center gap-2.5">
            {toolbar}
          </div>
        )
      ) : (
        <>
          {toolbar === null || (screenful && unfilteredEmpty) ? null : (
            <div role="search">
              <ScreenToolbar className={clsx("border-b-0!", compact && "flex-nowrap!")}>
                {toolbar}
              </ScreenToolbar>
            </div>
          )}
          {table.intro === null ? null : (
            <p
              className={clsx(
                "flex items-start gap-2.5 text-body [&>svg]:shrink-0 [&>svg]:text-muted",
                // Below the toolbar it belongs to it; without one it stands in its place.
                toolbar === null || (screenful && unfilteredEmpty)
                  ? "pt-1 pb-4 text-base [&>svg]:my-0.5"
                  : "-mt-5 pb-4.5 text-sm [&>svg]:my-px",
              )}
            >
              {layout.intro === null ? null : <Icon icon={layout.intro} name="intro" />}
              {textOf(table.intro, textScope)}
            </p>
          )}
        </>
      )}
      {content}
      {failed || total === undefined || pages <= 1 ? null : (
        <Pagination
          label={t("list.pagination")}
          previousLabel={t("list.previousPage")}
          nextLabel={t("list.nextPage")}
          rangeText={t("list.range", {
            from: (page - 1) * perPage + 1,
            to: Math.min(total, page * perPage),
            total,
          })}
          pageText={t("list.pageOf", { page, pages })}
          hasPrevious={page > 1}
          hasNext={page < pages}
          onPrevious={() => {
            goto(page - 1);
          }}
          onNext={() => {
            goto(page + 1);
          }}
        />
      )}
      <FilterSheet
        open={filtering}
        title={sheetTitle}
        slideOver={!compact}
        filters={inSheet}
        query={query}
        columns={sortColumns}
        sort={
          table.sort === null
            ? null
            : { column: sorted.replace(/^-/, ""), descending: sorted.startsWith("-") }
        }
        filtered={isFiltered}
        control={(filter, draft, set) => filterControl(filter, draft, set, true)}
        onClose={() => {
          setFiltering(false);
        }}
        onClear={() => {
          setFiltering(false);
          clear();
        }}
        onApply={(draft, order) => {
          setFiltering(false);
          // Over the query as it is now: a search typed just before stays.
          const next = withoutPage(query);
          for (const { key } of inSheet) next[key] = draft[key] ?? "";
          if (order !== null && sortColumns.length > 0) {
            const key = `${order.descending ? "-" : ""}${order.column}`;
            if (key !== sorted) next["sort"] = key;
          }
          change(next);
        }}
      />
    </div>
  );
}

/** The height of a row, where it is not that of two lines. */
const ROW_HEIGHT: Readonly<Record<string, string>> = { audit_list: "h-16", token_list: "h-21" };

/** The query of an index screen's URL: the screen's query with the index path. */
export function indexUrl(
  resource: ResourceJson,
  site: string | null | undefined,
  query: Readonly<Record<string, string>>,
): string {
  return `${adminPath(resource.paths.index, site)}${searchOf(query)}`;
}
