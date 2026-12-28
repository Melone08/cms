// How the resource views lay a description out: which value of a row stands where on a phone, which
// columns make room on a narrow screen, the icons, and the sections of the core forms and details.
// A description says what there is; this module only says where it stands. An extension's table
// takes the defaults.

import {
  Ban,
  Code,
  Clock,
  History,
  Mail,
  Pencil,
  RotateCcw,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserMinus,
  type LucideIcon,
} from "lucide-react";
import { SCREEN_ICONS } from "../app/navIcons";
import type { t } from "../i18n";
import type { MotionName } from "../ui/Motion";
import type { ColumnJson, ControlJson, TableJson } from "./types";

export type Key = Parameters<typeof t>[0];

/**
 * The columns of a table by their name in a layout: the member, or `template` for one without. A
 * later column of the same name has its place in the table behind it.
 */
export function columnNames(table: TableJson): ReadonlyMap<string, ColumnJson> {
  const names = new Map<string, ColumnJson>();
  table.columns.forEach((column, index) => {
    const name = column.member ?? "template";
    names.set(names.has(name) ? `${name}#${String(index)}` : name, column);
  });
  return names;
}

/** A line of a row on a phone: its columns, joined by a dot; `label` puts the header before it. */
export interface RowLine {
  columns: readonly string[];
  label?: boolean;
}

/** What stands before the title of a row. */
export type Lead = "role" | "agent" | "trashed" | "actor" | "extension";

export interface TableLayout {
  /** The columns of the first line; the first column without it. */
  title: readonly string[];
  lines: readonly RowLine[];
  /** The column at the end of the row, before its controls. */
  end: string | null;
  lead: Lead | null;
  /** The lead shows in the table as well, not only on a phone. */
  leadInTable: boolean;
  /** The columns a screen below 1024 px leaves out. */
  wide: ReadonlySet<string>;
  /** The icon before the intro. */
  intro: LucideIcon | null;
  /** What each filter shows while it filters nothing. */
  all: Readonly<Record<string, Key>>;
  /** The title of the filters in a slide-over. */
  filterTitle: Key;
  /** The rows of the table, counted, instead of the resource's own label. */
  count: Key | null;
  /** The clip or else the icon of the table without rows, and what there is to know about that. */
  empty: { icon: LucideIcon; motion?: MotionName; hint: Key | null };
}

const TABLES: Readonly<Record<string, Partial<TableLayout>>> = {
  user_list: {
    title: ["name"],
    lines: [{ columns: ["email"] }, { columns: ["assignments"] }],
    end: "status",
    wide: new Set(["last_sign_in_at"]),
  },
  role_list: {
    title: ["label"],
    lines: [{ columns: ["description"] }],
    end: "user_count",
    lead: "role",
    leadInTable: true,
    intro: Code,
  },
  token_list: {
    title: ["name"],
    lines: [
      { columns: ["scopes"] },
      { columns: ["expires_at"], label: true },
      { columns: ["last_used_at"], label: true },
    ],
    end: null,
    lead: "agent",
    leadInTable: true,
    wide: new Set(["created_at"]),
    intro: ShieldCheck,
    empty: { icon: SCREEN_ICONS.tokens, motion: "token", hint: "tokens.emptyText" },
  },
  audit_list: {
    title: ["code", "target"],
    lines: [{ columns: ["actor", "source"] }, { columns: ["at", "site"] }],
    end: null,
    lead: "actor",
    wide: new Set(["source"]),
    all: {
      actor: "audit.allActors",
      action: "audit.allActions",
      site: "audit.allSites",
      leaf: "audit.allItems",
    },
    filterTitle: "audit.filterTitle",
    empty: { icon: SCREEN_ICONS.audit, hint: null },
  },
  redirect_list: {
    title: ["from"],
    lines: [{ columns: ["template"] }, { columns: ["type", "origin"] }],
    end: null,
    wide: new Set(["created_at"]),
    empty: { icon: SCREEN_ICONS.redirects, motion: "redirects", hint: "redirects.emptyText" },
  },
  trash_list: {
    title: ["label"],
    lines: [
      { columns: ["content_type", "site_group"] },
      { columns: ["trashed_by"], label: true },
      { columns: ["purge_at"], label: true },
    ],
    end: null,
    lead: "trashed",
    leadInTable: true,
    wide: new Set(["site_group", "trashed_at"]),
    intro: Clock,
    all: { group: "trash.group.all" },
    count: "trash.emptiedItem",
    empty: { icon: SCREEN_ICONS.trash, hint: null },
  },
};

const DATES = new Set(["date", "datetime"]);

/**
 * The layout of a table: a core one's own, else what follows from the kinds of its columns.
 * `hasDetail` says whether a record has a screen of its own.
 */
export function tableLayout(table: TableJson, hasDetail: boolean): TableLayout {
  const [first, ...others] = columnNames(table);
  const end = others.find(([, column]) => column.kind === "badge");
  const rest = others.filter((entry) => entry !== end && !DATES.has(entry[1].kind));
  const dates = others.filter(([, column]) => DATES.has(column.kind));
  return {
    title: first === undefined ? [] : [first[0]],
    lines: [
      ...(rest.length === 0 ? [] : [{ columns: rest.map(([name]) => name) }]),
      // A detail shows the dates; without one the row is the only place for them.
      ...(hasDetail ? [] : dates.map(([name]) => ({ columns: [name], label: true }))),
    ],
    end: end === undefined ? null : end[0],
    lead: "extension",
    leadInTable: false,
    // What the table can be sorted by stays, with its header, and so does what stands nowhere else.
    wide: new Set(
      hasDetail ? dates.filter(([, column]) => column.sort === null).map(([name]) => name) : [],
    ),
    intro: null,
    all: {},
    filterTitle: "list.filters",
    count: null,
    empty: { icon: SCREEN_ICONS.extension, hint: null },
    ...(TABLES[table.read] === undefined ? {} : { lead: null, ...TABLES[table.read] }),
  };
}

/** How a control looks beside its label. */
export interface ControlLook {
  icon: LucideIcon | null;
  /** In a row the icon says it all; the label is the accessible name. */
  iconOnly: boolean;
  /** It takes something away: its text is `danger`. */
  danger: boolean;
  /** On a phone it stands in the row's menu, although it is the only control. */
  menu: boolean;
}

const LOOKS: Readonly<Record<string, Partial<ControlLook>>> = {
  token_revoke: { icon: Ban, menu: true },
  user_deactivate: { icon: UserMinus, danger: true },
  user_reactivate: { icon: UserCheck },
  invitation_resend: { icon: Mail },
  user_invite: { icon: Mail },
  trash_empty: { icon: Trash2, danger: false },
  leaf_restore: { icon: RotateCcw },
};

export function controlLook(control: ControlJson): ControlLook {
  const danger = control.confirm?.danger === true;
  // A bin alone says "delete"; any other danger keeps its label.
  const deletes = danger && (control.action?.endsWith("_delete") ?? false);
  const audit = control.to !== null && "resource" in control.to && control.to.resource === "audit";
  return {
    icon: control.form?.mode === "update" ? Pencil : deletes ? Trash2 : audit ? History : null,
    iconOnly: deletes,
    danger,
    menu: false,
    ...LOOKS[control.action ?? ""],
  };
}

/** A part of a form or a detail: a heading and what it is about, beside its fields. */
export interface FormPart {
  heading: Key;
  hint: Key | null;
  fields: readonly string[];
}

const FORMS: Readonly<Record<string, readonly FormPart[]>> = {
  user_invite: [
    {
      heading: "account.profile",
      hint: "users.invite.hint",
      fields: ["name", "email", "admin_language"],
    },
    { heading: "users.assignments", hint: "users.assignments.hint", fields: ["assignments"] },
  ],
  user_update: [
    { heading: "account.profile", hint: null, fields: ["name"] },
    { heading: "users.assignments", hint: "users.assignments.hint", fields: ["assignments"] },
  ],
};

/** The parts of a form, `null` for a form that is one part. */
export function formParts(action: string): readonly FormPart[] | null {
  return FORMS[action] ?? null;
}

/** The icon of a form's submit button. */
export function submitIcon(action: string): LucideIcon | null {
  return action === "user_invite" ? Mail : null;
}

export interface DetailLayout {
  /** The record's member below the title. */
  subtitle: string | null;
  /** The column of the index whose value stands after the title. */
  status: string | null;
  /** Nothing on the screen changes the record, and it says so. */
  readOnly: boolean;
  /** The tab whose last part holds the controls of the record ("Account access"). */
  access: string | null;
  /** What a section is about, by the member it shows. */
  hints: Readonly<Record<string, Key>>;
}

const DETAILS: Readonly<Record<string, Partial<DetailLayout>>> = {
  user_get: { subtitle: "email", status: "status", access: "roles" },
  role_get: {
    subtitle: "description",
    readOnly: true,
    hints: {
      leaf_actions: "roles.leafActions.hint",
      capabilities: "roles.capabilities.hint",
      assigned_to: "roles.assignedTo.hint",
    },
  },
};

export function detailLayout(read: string): DetailLayout {
  return {
    subtitle: null,
    status: null,
    readOnly: false,
    access: null,
    hints: {},
    ...DETAILS[read],
  };
}
