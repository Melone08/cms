// The three views of a resource: its index (a table), its create form on a page of its own, and
// the detail of one record. Each gets the screen's props `{ resource, data }` and finds the
// description by its handle.

import { clsx } from "clsx";
import { Lock } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { ActionBar } from "../../app/ActionBar";
import { useAdminRouter } from "../../app/adminRouter";
import { LoadError } from "../../app/LoadError";
import { ScreenHeading } from "../../app/ScreenHeading";
import { EMPTY_DESCRIPTION } from "../../data/resources";
import { useSchema } from "../../data/schema";
import { useSession } from "../../data/session";
import { currentLanguage, setLanguage, t } from "../../i18n";
import { formatDate } from "../../i18n/format";
import { RAIL, useMediaQuery } from "../../lib/media";
import { Button } from "../../ui/Button";
import { Icon } from "../../ui/Icon";
import { Tabs } from "../../ui/Tabs";
import { useToasts } from "../../ui/Toast";
import { ToneBadge } from "../../ui/ToneBadge";
import { resourceOf, useDescription, useTimeZone } from "../context";
import { showActionError } from "../errors";
import { controlLook, detailLayout, submitIcon } from "../layout";
import { memberAt, str, type RefScope } from "../refs";
import { textOf } from "../texts";
import type { ResourceJson, Rows, SectionJson } from "../types";
import { CellValue, UnsupportedNode } from "../nodes/Cell";
import {
  adminPath,
  ControlHost,
  ControlMenu,
  HeaderControls,
  visibleControls,
} from "../nodes/Controls";
import { Part } from "../nodes/Part";
import { ResourceForm } from "../nodes/ResourceForm";
import { ResourceTable, indexUrl } from "../nodes/ResourceTable";
import { DetailSection } from "../nodes/Sections";

const HEADING_ID = "resource-heading";

function heading(): HTMLElement | null {
  return document.getElementById(HEADING_ID);
}

/**
 * The load error of a resource screen whose descriptions were never read (`resource_describe`
 * failed at boot, so `main.tsx` kept `EMPTY_DESCRIPTION`). "Try again" applies the active language
 * again: its hook in `App` reads `resource_describe` again and reloads the resource screen
 * (admin-architecture.md 9.5). While that read fails, the load error stays.
 */
function DescriptionLoadError() {
  const [busy, setBusy] = useState(false);
  return (
    <LoadError
      busy={busy}
      onRetry={() => {
        setBusy(true);
        void setLanguage(currentLanguage()).finally(() => {
          setBusy(false);
        });
      }}
    />
  );
}

/** What the description lacks: unsupported, or the load error when it was never read. */
function Undescribed() {
  return useDescription() === EMPTY_DESCRIPTION ? <DescriptionLoadError /> : <UnsupportedNode />;
}

/** The description and the scope of the current screen. */
function useScreenResource(props: Record<string, unknown>): {
  resource: ResourceJson | null;
  scope: RefScope;
  query: Record<string, string>;
} {
  const description = useDescription();
  const session = useSession();
  const screen = useAdminRouter().useScreen();
  const handle = typeof props["resource"] === "string" ? props["resource"] : "";
  const resource = resourceOf(description, handle);
  return {
    resource,
    scope: {
      data: props["data"] ?? {},
      params: screen.params,
      user: session?.user.id ?? null,
      site: screen.params["site"] ?? null,
    },
    query: screen.query,
  };
}

/** The view `resource.index`. */
export function IndexView({ props }: { props: Record<string, unknown> }) {
  const router = useAdminRouter();
  const schema = useSchema();
  const { resource, scope, query } = useScreenResource(props);
  // Where the empty state holds the button of the create control. The control itself stays in the
  // header: its dialog may still show a result, such as a new token, once the first row is there.
  const [emptyAction, setEmptyAction] = useState<HTMLElement | null>(null);
  if (resource === null) return <Undescribed />;
  const textScope = { ...scope, resource, schema };
  return (
    <section className="flex flex-col gap-4">
      <ActionBar className="justify-between">
        <ScreenHeading id={HEADING_ID} title={textOf(resource.label, textScope)} />
        <HeaderControls
          createIn={emptyAction}
          controls={resource.index.header_controls}
          resource={resource}
          scope={scope}
        />
      </ActionBar>
      <ResourceTable
        table={resource.index}
        resource={resource}
        rows={memberAt(scope.data, "rows") as Rows | null}
        scope={scope}
        query={query}
        options={memberAt(scope.data, "options")}
        heading={heading}
        emptyAction={<div ref={setEmptyAction} className="empty:hidden" />}
        idBase={resource.handle}
        onQuery={(next) => {
          void router.navigate(indexUrl(resource, scope.site, next), { replace: true });
        }}
      />
    </section>
  );
}

/**
 * The bar of a record or a form: the title with its state and a line below it on the left, the menu
 * and the actions on the right, under the header while the screen scrolls. On a phone the bar
 * scrolls with the page, and `dock` is pinned to the bottom of the screen.
 */
function RecordBar({
  title,
  state,
  subtitle,
  children,
  dock,
}: {
  title: string;
  state?: ReactNode;
  subtitle?: string | null;
  /** The controls that stay beside the title on a phone. */
  children?: ReactNode;
  dock?: ReactNode;
}) {
  return (
    <div className="-mx-gutter -mt-gutter flex min-h-bar items-center gap-4 border-b border-border-default bg-surface px-gutter py-4 max-md:min-h-0 md:sticky md:top-header md:z-10">
      <div className="flex min-w-0 flex-1 flex-col gap-[5px] wrap-anywhere">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <ScreenHeading id={HEADING_ID} title={title} />
          {state}
        </div>
        {subtitle === undefined || subtitle === null || subtitle === "" ? null : (
          <p className="text-base text-muted">{subtitle}</p>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2 empty:hidden">
        {children}
        {dock === undefined || dock === null ? null : (
          <div
            data-dock=""
            className="flex items-center gap-2 max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-10 max-md:h-dock max-md:gap-2.5 max-md:border-t max-md:border-border-default max-md:bg-surface max-md:px-gutter max-md:pb-1 max-md:[&>button:last-child]:flex-1"
          >
            {dock}
          </div>
        )}
      </div>
    </div>
  );
}

/** The view `resource.form`: a create form on a page of its own. */
export function FormView({ props }: { props: Record<string, unknown> }) {
  const router = useAdminRouter();
  const schema = useSchema();
  const toasts = useToasts();
  const { resource, scope } = useScreenResource(props);
  const [saving, setSaving] = useState(false);
  const formId = useId();
  const form = resource?.create ?? null;
  if (resource === null || form === null) return <Undescribed />;
  const textScope = { ...scope, resource, schema };
  const title =
    form.title === null
      ? t("list.add", { type: textOf(resource.singular, textScope) })
      : textOf(form.title, textScope);
  const icon = submitIcon(form.action);
  return (
    <section className="flex flex-col max-md:pb-dock">
      <RecordBar
        title={title}
        dock={
          <>
            <Button
              variant="ghost"
              onClick={() => {
                void router.navigate(adminPath(resource.paths.index, scope.site));
              }}
            >
              {t("common.cancel")}
            </Button>
            <Button type="submit" form={formId} variant="primary" busy={saving}>
              {icon === null ? null : <Icon icon={icon} name="submit" />}
              {textOf(form.submit, textScope)}
            </Button>
          </>
        }
      />
      <ResourceForm
        form={form}
        resource={resource}
        scope={scope}
        input={{}}
        idPrefix="create-"
        formId={formId}
        parted
        onSaving={setSaving}
        guardTitle={title}
        onDone={async (output, sent) => {
          if (form.success.toast !== null) {
            toasts.success(textOf(form.success.toast, { ...textScope, input: sent, output }));
          }
          const key = memberAt(output, resource.record_key);
          if (form.success.then === "to_detail" && resource.paths.detail !== null && key !== null) {
            await router.navigate(adminPath(resource.paths.detail, scope.site, str(key)));
          } else {
            await router.navigate(adminPath(resource.paths.index, scope.site));
          }
        }}
        onError={(error) => {
          showActionError(error, form.errors, toasts, textScope);
        }}
      />
    </section>
  );
}

/** The pending invitation of a user: when it was sent, and until when its link works. */
function Invitation({ record }: { record: unknown }) {
  const zone = useTimeZone();
  const sent = memberAt(record, "invitation.sent_at");
  const expires = memberAt(record, "invitation.expires_at");
  if (typeof sent !== "string" || typeof expires !== "string") return null;
  const expired = memberAt(record, "invitation.expired") === true;
  const date = formatDate(expires, zone);
  return (
    <div className="flex flex-col gap-1">
      <p className="text-base font-medium text-text">
        {t("users.invitation.sent", { date: formatDate(sent, zone) })}
      </p>
      <p className={clsx("text-sm", expired ? "text-warning" : "text-muted")}>
        {t(expired ? "users.invitation.expired" : "users.invitation.valid", { date })}
      </p>
    </div>
  );
}

/** What deactivating a user does, or did. */
function accessHint(record: unknown): string {
  switch (memberAt(record, "status")) {
    case "invited":
      return t("users.access.invited");
    case "deactivated":
      return t("users.access.deactivated");
    default:
      return t("users.access.active");
  }
}

const isForm = (section: SectionJson) => section.kind === "form" && "form" in section;

/** The view `resource.detail`. */
export function DetailView({ props }: { props: Record<string, unknown> }) {
  const router = useAdminRouter();
  const schema = useSchema();
  const session = useSession();
  const formId = useId();
  const [saving, setSaving] = useState(false);
  const phone = !useMediaQuery(RAIL);
  const { resource, scope: base, query } = useScreenResource(props);
  const detail = resource?.detail ?? null;
  if (resource === null || detail === null) return <Undescribed />;
  const record = memberAt(base.data, "record");
  const scope: RefScope = { ...base, record };
  const textScope = { ...scope, resource, schema };
  const recordId = str(memberAt(record, resource.record_key));
  const title = resource.title === null ? "" : str(memberAt(record, resource.title));
  const detailRead = { read: detail.read, keyInput: detail.key_input };
  const layout = detailLayout(detail.read);
  const tab = detail.tabs.find((entry) => entry.handle === query["tab"]) ?? detail.tabs[0] ?? null;

  // The controls of the record: a link and what takes the record away are in the menu, the form
  // that changes it is the primary action, and those of a user's access stand with what they do.
  const controls = visibleControls(detail.header_controls, scope, session, resource);
  const access =
    layout.access === null ? [] : controls.filter((control) => control.kind === "dispatch");
  const own = controls.filter((control) => !access.includes(control));
  const edit = own.find((control) => control.form?.mode === "update");
  // Beside the title of a phone there is room for one button and the menu.
  const inMenu = own.filter(
    (control) =>
      control !== edit && (phone || control.kind === "link" || controlLook(control).danger),
  );
  const inBar = own.filter((control) => !inMenu.includes(control));
  const host = {
    resource,
    scope,
    record,
    source: { ...detailRead, id: recordId },
  };

  // The one form in view has its submit button in the bar; more of them each keep their own.
  const everyForm = [...detail.sections, ...detail.tabs.flatMap((entry) => entry.sections)].filter(
    isForm,
  );
  const [only] = everyForm;
  const barForm =
    everyForm.length === 1 &&
    only !== undefined &&
    [...detail.sections, ...(tab?.sections ?? [])].includes(only) &&
    "form" in only
      ? only.form
      : null;

  const sections = (list: typeof detail.sections) =>
    list.map((section, index) => (
      <DetailSection
        key={index}
        section={section}
        resource={resource}
        scope={scope}
        recordId={recordId}
        detailRead={detailRead}
        heading={heading}
        hints={layout.hints}
        {...(section === only && everyForm.length === 1 ? { formId, onSaving: setSaving } : {})}
      />
    ));
  const badges = detail.badges.flatMap((badge, index) => {
    const tone = badge.tones[str(memberAt(record, badge.member))];
    return tone === undefined
      ? []
      : [
          <ToneBadge key={index} tone={tone.tone}>
            {textOf(tone.text, textScope)}
          </ToneBadge>,
        ];
  });
  const status = resource.index.columns.find((column) => column.member === layout.status);
  return (
    <section className={clsx("flex flex-col", barForm !== null && "max-md:pb-dock")}>
      <RecordBar
        title={title}
        subtitle={layout.subtitle === null ? null : str(memberAt(record, layout.subtitle))}
        state={
          <>
            {status === undefined ? null : (
              <CellValue column={status} row={record} scope={scope} resource={resource} />
            )}
            {badges}
          </>
        }
        dock={
          barForm === null ? null : (
            <Button type="submit" form={formId} variant="primary" busy={saving}>
              {textOf(barForm.submit, textScope)}
            </Button>
          )
        }
      >
        {layout.readOnly ? (
          <ToneBadge tone="neutral" icon={Lock}>
            {t("roles.readOnly")}
          </ToneBadge>
        ) : null}
        {inMenu.length === 0 ? null : (
          <ControlMenu
            {...host}
            controls={inMenu}
            label={t("tree.actionsFor", { title })}
            title={title}
            menuId="record-menu"
          />
        )}
        {inBar.map((control, index) => (
          <ControlHost
            key={index}
            {...host}
            control={control}
            mode="button"
            primary={barForm === null && control === edit}
          />
        ))}
      </RecordBar>
      {/* On their own, so that the first part has no rule above it. */}
      <div>{sections(detail.sections)}</div>
      {tab === null ? null : (
        <Tabs
          label={textOf(resource.singular, textScope)}
          value={tab.handle}
          // A tab switch asks no guard (UX 3.2), so a form with unsaved changes must survive it.
          keepVisited
          onValueChange={(next) => {
            const search = new URLSearchParams({ ...query, tab: next }).toString();
            void router
              .navigate(
                `${adminPath(resource.paths.detail ?? resource.paths.index, scope.site, recordId)}?${search}`,
                {
                  replace: true,
                },
              )
              .then(() => router.reload(["related"]));
          }}
          tabs={detail.tabs.map((entry) => ({
            value: entry.handle,
            label: textOf(entry.label, textScope),
            panel: (
              <div className="-mt-4 flex flex-col">
                {sections(entry.sections)}
                {entry.handle !== layout.access || access.length === 0 ? null : (
                  <Part heading={t("users.access")} hint={accessHint(record)}>
                    <Invitation record={record} />
                    <div className="flex flex-wrap items-center gap-2.5">
                      {access.map((control) => (
                        <ControlHost
                          key={control.action}
                          {...host}
                          control={control}
                          mode="button"
                          place="part"
                        />
                      ))}
                    </div>
                  </Part>
                )}
              </div>
            ),
          }))}
        />
      )}
    </section>
  );
}
