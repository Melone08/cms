import {
  ArrowRightLeft,
  Bot,
  FileText,
  FolderTree,
  History,
  Images,
  List,
  Package,
  Settings,
  Trash2,
  Users,
  type LucideIcon,
} from "lucide-react";
import {
  contentTypeOf,
  panelOf,
  type PanelDescription,
  type PanelKind,
  type SchemaDescription,
  type SitePlace,
} from "../data/schema";
import type { ResourceJson } from "../resource/types";
import { contentIcon } from "../ui/contentIcons";
import type { ScreenState } from "./adminRouter";
import { leafPanel, resourceHandle } from "./crumbs";

const PANEL_KIND_ICONS: Readonly<Record<PanelKind, LucideIcon>> = {
  tree: FolderTree,
  list: List,
  single: FileText,
};

/** The icons of the screens that belong to no panel, in the sidebar and the header. */
export const SCREEN_ICONS = {
  assets: Images,
  trash: Trash2,
  users: Users,
  tokens: Bot,
  redirects: ArrowRightLeft,
  audit: History,
  /** The resources of an extension. */
  extension: Package,
} as const satisfies Readonly<Record<string, LucideIcon>>;

const BY_SCREEN: Readonly<Record<string, LucideIcon>> = {
  assets: SCREEN_ICONS.assets,
  "asset.detail": SCREEN_ICONS.assets,
  trash: SCREEN_ICONS.trash,
  users: SCREEN_ICONS.users,
  "user.invite": SCREEN_ICONS.users,
  "user.detail": SCREEN_ICONS.users,
  roles: SCREEN_ICONS.users,
  "role.detail": SCREEN_ICONS.users,
  "account.tokens": SCREEN_ICONS.tokens,
  redirects: SCREEN_ICONS.redirects,
  audit: SCREEN_ICONS.audit,
  account: Settings,
};

/** The icon of an item: that of its content type, else a page. */
export function typeIcon(
  schema: SchemaDescription | null,
  contentType: string | null | undefined,
): LucideIcon {
  return contentIcon(schema === null ? null : contentTypeOf(schema, contentType)?.icon, FileText);
}

/** The icon of a panel: its own, that of the one content type it lists, or one for its kind. */
export function panelIcon(schema: SchemaDescription, panel: PanelDescription): LucideIcon {
  return contentIcon(
    panel.icon ?? contentTypeOf(schema, panel.content_type)?.icon,
    PANEL_KIND_ICONS[panel.kind],
  );
}

/** The icon of a resource of an extension. */
export function resourceIcon(resource: ResourceJson | null | undefined): LucideIcon {
  return contentIcon(resource?.icon, SCREEN_ICONS.extension);
}

/** The icon before the breadcrumbs: that of the panel or the screen they start at. */
export function screenIcon(
  screen: ScreenState,
  schema: SchemaDescription | null,
  place: SitePlace | null,
  resources: readonly ResourceJson[],
): LucideIcon | null {
  if (screen.screen === null) return null;
  const handle = screen.screen === "panel" ? screen.params["panel"] : leafPanel(screen);
  if (handle !== undefined && handle !== null && schema !== null && place !== null) {
    const panel = panelOf(schema, place.group.handle, handle);
    if (panel !== null) return panelIcon(schema, panel);
  }
  if (screen.screen.startsWith("resource.")) {
    return resourceIcon(resources.find((entry) => entry.handle === resourceHandle(screen)));
  }
  return BY_SCREEN[screen.screen] ?? null;
}
