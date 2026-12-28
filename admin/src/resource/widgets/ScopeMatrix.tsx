// `scope_matrix`: the scopes of an agent token, a table of the sites the user may access by the
// leaf actions View, Edit, Publish and Delete. An action the user does not hold on a site is
// disabled with the reason; Edit, Publish and Delete check View too.

import { useId } from "react";
import { useSchema, type SchemaDescription } from "../../data/schema";
import { useSession, type SessionData } from "../../data/session";
import { t, tEnum } from "../../i18n";
import { Checkbox } from "../../ui/Checkbox";
import { InlineError } from "../../ui/InlineError";
import { Td, Th } from "../../ui/Table";
import { VisuallyHidden } from "../../ui/VisuallyHidden";
import { groupName, siteName } from "../texts";

/** The columns of the matrix, in their order. */
export const SCOPE_ACTIONS = ["view", "edit", "publish", "delete"] as const;

/** A token's scopes: per site, the leaf actions it carries. */
export type Scopes = Readonly<Record<string, readonly string[]>>;

/** The scopes of a value; `{}` for anything that is not an object of string arrays. */
export function scopesOf(value: unknown): Scopes {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
  const out: Record<string, readonly string[]> = {};
  for (const [site, actions] of Object.entries(value as Record<string, unknown>)) {
    if (Array.isArray(actions)) {
      out[site] = actions.filter((action): action is string => typeof action === "string");
    }
  }
  return out;
}

/** Whether the scopes hold at least one action. */
export function hasScope(value: unknown): boolean {
  return Object.values(scopesOf(value)).some((actions) => actions.length > 0);
}

/** Sites that carry the same actions, in group then site order: "English, Nederlands", "View, Edit". */
export function scopeGroups(
  value: unknown,
  schema: SchemaDescription | null,
): { sites: string; actions: string }[] {
  const scopes = scopesOf(value);
  const order: string[] = [];
  for (const group of schema?.site_groups ?? []) {
    for (const site of group.sites) order.push(site.handle);
  }
  const sites = Object.keys(scopes).sort((a, b) => {
    const ia = order.indexOf(a);
    const ib = order.indexOf(b);
    return (ia === -1 ? order.length : ia) - (ib === -1 ? order.length : ib) || a.localeCompare(b);
  });
  const groups = new Map<string, string[]>();
  for (const site of sites) {
    const held = scopes[site] ?? [];
    const actions = SCOPE_ACTIONS.filter((action) => held.includes(action))
      .map((action) => tEnum("leafAction", action))
      .join(", ");
    if (actions === "") continue;
    groups.set(actions, [...(groups.get(actions) ?? []), siteName(schema, site)]);
  }
  return [...groups].map(([actions, names]) => ({ sites: names.join(", "), actions }));
}

/** The read-only summary of scopes: the sites above what the token may do there. */
export function ScopeMatrixSummary({
  value,
  inline = false,
}: {
  value: unknown;
  /** On one line, in a row on a phone. */
  inline?: boolean;
}) {
  const groups = scopeGroups(value, useSchema());
  if (inline) {
    return (
      <span className="flex flex-col">
        {groups.map((group) => (
          <span key={group.actions}>{`${group.sites} · ${group.actions}`}</span>
        ))}
      </span>
    );
  }
  return (
    <span className="flex flex-col gap-1.5">
      {groups.map((group) => (
        <span key={group.actions} className="flex flex-col gap-0.5">
          <span className="font-medium text-text">{group.sites}</span>
          <span className="text-muted">{group.actions}</span>
        </span>
      ))}
    </span>
  );
}

function sitesOf(session: SessionData | null) {
  return session?.access.sites ?? [];
}

/** The editor of scopes. */
export function ScopeMatrixEditor({
  label,
  value,
  onChange,
  error,
}: {
  label: string;
  value: unknown;
  onChange: (value: Scopes) => void;
  /** The problem to show below the table, once the form was submitted. */
  error: string | null;
}) {
  const session = useSession();
  const schema = useSchema();
  const base = useId();
  const scopes = scopesOf(value);
  const toggle = (site: string, action: string, checked: boolean) => {
    const held = new Set(scopes[site] ?? []);
    if (checked) {
      held.add(action);
      if (action !== "view") held.add("view");
    } else {
      held.delete(action);
    }
    const ordered = SCOPE_ACTIONS.filter((candidate) => held.has(candidate));
    const next = Object.fromEntries(
      [
        ...Object.entries(scopes).filter(([other]) => other !== site),
        [site, ordered] as const,
      ].filter(([, actions]) => actions.length > 0),
    );
    onChange(next);
  };
  return (
    <div className="flex flex-col gap-2.5">
      <p aria-hidden="true" className="text-base font-medium text-text">
        {label}
      </p>
      <table
        role="table"
        aria-label={label}
        className="w-full border-collapse text-base max-md:block"
      >
        <thead className="max-md:sr-only">
          <tr>
            <Th className="border-t bg-surface-subtle">{t("audit.col.site")}</Th>
            {SCOPE_ACTIONS.map((action) => (
              <Th key={action} className="border-t bg-surface-subtle">
                {tEnum("leafAction", action)}
              </Th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup" className="max-md:block">
          {sitesOf(session).map((access) => {
            const site = siteName(schema, access.site);
            return (
              <tr
                key={access.site}
                role="row"
                className="max-md:flex max-md:flex-wrap max-md:gap-x-4 max-md:border-t max-md:border-border-default max-md:py-3.5"
              >
                <Td
                  role="cell"
                  className="font-medium text-text max-md:h-auto max-md:w-full max-md:border-0 max-md:p-0 max-md:pb-2.5"
                >
                  {t("widget.scopes.site", { group: groupName(schema, access.site_group), site })}
                </Td>
                {SCOPE_ACTIONS.map((action) => {
                  const actionLabel = tEnum("leafAction", action);
                  const allowed = (access.leaf_actions as readonly string[]).includes(action);
                  const reasonId = `${base}-${access.site}-${action}`;
                  return (
                    <Td
                      key={action}
                      role="cell"
                      className="max-md:h-auto max-md:border-0 max-md:p-0"
                    >
                      <label className="inline-flex min-h-8 items-center gap-2">
                        <Checkbox
                          label={t("widget.scopes.cell", { action: actionLabel, site })}
                          checked={(scopes[access.site] ?? []).includes(action)}
                          disabled={!allowed}
                          {...(allowed ? {} : { describedBy: reasonId })}
                          onCheckedChange={(checked) => {
                            toggle(access.site, action, checked);
                          }}
                        />
                        <span
                          aria-hidden="true"
                          className={allowed ? "md:hidden" : "text-muted md:hidden"}
                        >
                          {actionLabel}
                        </span>
                      </label>
                      {allowed ? null : (
                        <VisuallyHidden id={reasonId}>
                          {t("widget.scopes.denied", { action: actionLabel, site })}
                        </VisuallyHidden>
                      )}
                    </Td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="text-sm text-muted">{t("tokens.scopes.hint")}</p>
      {error === null ? null : <InlineError>{error}</InlineError>}
    </div>
  );
}
