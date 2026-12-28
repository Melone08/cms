// Where the target of an audit entry has its screen.

import type { ResourceJson } from "./types";

/** The path of the screen of an audit target, or `null` when it has none. */
export function targetPath(
  target: Record<string, unknown>,
  site: string | null,
  resources: readonly ResourceJson[],
): string | null {
  if (target["state"] !== undefined && target["state"] !== "exists") return null;
  const id = typeof target["id"] === "string" ? target["id"] : null;
  if (id === null) return null;
  switch (target["kind"]) {
    case "leaf":
      return site === null ? null : `/admin/sites/${site}/leaves/${id}`;
    case "asset":
      return `/admin/assets/${id}`;
    case "user":
      return `/admin/users/${id}`;
    case "token": {
      const owner = typeof target["owner"] === "string" ? target["owner"] : null;
      return owner === null ? null : `/admin/users/${owner}`;
    }
    default: {
      const resource = resources.find((entry) => entry.audit_target === target["kind"]);
      return resource?.paths.detail === null || resource === undefined
        ? null
        : `/admin${resource.paths.detail.replace("{id}", encodeURIComponent(id))}`;
    }
  }
}
