// The editorial workflow of the edit screen: the publish split button, the unpublish and schedule
// dialogs, the section "Publication" and the banner of a scheduled version that is out of date.

import { clsx } from "clsx";
import { CalendarClock, CalendarX2, ChevronDown, CircleCheck, EyeOff, Globe } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { fromLocalInput, toLocalInput } from "../form/fields/DateTimeField";
import { t } from "../i18n";
import { formatDateTime, formatDateTimeRecent, formatDateTimeShort } from "../i18n/format";
import { useMediaQuery } from "../lib/media";
import { AlertDialog } from "../ui/AlertDialog";
import { Banner } from "../ui/Banner";
import { Button, buttonClass } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { DialogActions } from "../ui/DialogActions";
import { Icon } from "../ui/Icon";
import { Menu, type MenuItem } from "../ui/Menu";
import { StatusBadge } from "../ui/StatusBadge";
import { TextInput } from "../ui/TextInput";
import { DetailsSection } from "./DetailsSection";
import { PUBLISH_MENU_ID, type LeafDoc } from "./leafDoc";

/** Focuses the menu button "More publish options", where its dialogs return focus. */
export function publishMenuButton(): HTMLElement | null {
  return document.getElementById(PUBLISH_MENU_ID);
}

/**
 * "Publish" (or "Save and publish" while dirty) and the menu "More publish options" with
 * "Schedule…" (or "Save and schedule…"), "Unpublish" when the leaf is live, "Cancel schedule"
 * when something is scheduled, and "Publish on sites…" when the user may publish the leaf on at
 * least two sites of the group (`onPublishOnSites`). Where a phone has no room beside the other
 * actions, "Save and publish" shows as "Publish" and keeps its name.
 */
export function PublishControls({
  doc,
  dirty,
  onPublish,
  onSchedule,
  onUnpublish,
  onCancelSchedule,
  onPublishOnSites,
}: {
  doc: LeafDoc;
  dirty: boolean;
  onPublish: () => void;
  onSchedule: () => void;
  onUnpublish: () => void;
  onCancelSchedule: () => void;
  onPublishOnSites?: () => void;
}) {
  const full = useMediaQuery(FULL_LABEL);
  const items: MenuItem[] = [
    {
      label: dirty ? t("leaf.saveAndSchedule") : t("leaf.schedule"),
      icon: CalendarClock,
      onSelect: onSchedule,
    },
  ];
  if (doc.schedule !== null)
    items.push({ label: t("leaf.cancelSchedule"), icon: CalendarX2, onSelect: onCancelSchedule });
  if (onPublishOnSites !== undefined)
    items.push({ label: t("sites.publishOn"), icon: Globe, onSelect: onPublishOnSites });
  if (doc.live !== null) {
    items.push({
      label: t("leaf.unpublish"),
      icon: EyeOff,
      onSelect: onUnpublish,
      danger: true,
      startsGroup: true,
    });
  }
  return (
    <div className="inline-flex items-center">
      <Button
        variant="primary"
        className="rounded-r-none"
        onClick={onPublish}
        {...(dirty ? saveAndPublish(full) : { children: t("leaf.publish") })}
      />
      <Menu
        label={t("leaf.morePublish")}
        sheetTitle={t("leaf.publishOptions")}
        triggerId={PUBLISH_MENU_ID}
        triggerClassName={buttonClass(
          "primary",
          "w-control rounded-l-none border-l-on-accent/30! px-0!",
        )}
        trigger={<Icon icon={ChevronDown} name="chevron-down" />}
        items={items}
      />
    </div>
  );
}

/** The widths at which the publish button of an edited leaf has room for "Save and publish". */
const FULL_LABEL = "(width < 22.5625rem) or (28rem <= width < 48rem) or (width >= 64rem)";

/** The text and the name of a button "Save and publish", which shows as "Publish" without room. */
export function saveAndPublish(full: boolean): { children: string; "aria-label"?: string } {
  return full
    ? { children: t("leaf.saveAndPublish") }
    : { children: t("leaf.publish"), "aria-label": t("leaf.saveAndPublish") };
}

/** "Unpublish {title} on {site}?" */
export function UnpublishDialog({
  open,
  title,
  siteName,
  onClose,
  onConfirm,
}: {
  open: boolean;
  title: string;
  siteName: string;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const [busy, setBusy] = useState(false);
  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      title={t("unpublish.title", { title, site: siteName })}
      description={t("unpublish.text", { site: siteName })}
      closeButton
      initialFocus={cancelRef}
      finalFocus={publishMenuButton}
    >
      <Button ref={cancelRef} onClick={onClose}>
        {t("common.cancel")}
      </Button>
      <Button
        variant="danger"
        busy={busy}
        onClick={() => {
          setBusy(true);
          void onConfirm().finally(() => {
            setBusy(false);
          });
        }}
      >
        {t("leaf.unpublish")}
      </Button>
    </AlertDialog>
  );
}

/** The times a schedule dialog sends: stored UTC times, or `null`. */
export interface ScheduleTimes {
  publish_at: string | null;
  unpublish_at: string | null;
}

/** What the server said about the times, by input. */
export interface ScheduleProblems {
  publish?: string;
  unpublish?: string;
}

/** The browser's time zone, for the note of the dialog. */
function timeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

function timeOf(local: string): number {
  return new Date(local).getTime();
}

/**
 * "Schedule publishing": "Publish at" and "Unpublish at" in the browser's time zone, checked in the
 * browser before anything is sent. `onSubmit` resolves the server's problems, or `null` when the
 * dialog may close.
 */
export function ScheduleDialog({
  open,
  initial,
  publishRequired,
  onClose,
  onSubmit,
  finalFocus,
}: {
  open: boolean;
  initial: ScheduleTimes;
  /** "Publish at" may be left out only when the leaf is published and unchanged. */
  publishRequired: boolean;
  onClose: () => void;
  onSubmit: (times: ScheduleTimes) => Promise<ScheduleProblems | null>;
  finalFocus?: () => HTMLElement | null;
}) {
  const [publishAt, setPublishAt] = useState(toLocalInput(initial.publish_at));
  const [unpublishAt, setUnpublishAt] = useState(toLocalInput(initial.unpublish_at));
  const [problems, setProblems] = useState<ScheduleProblems>({});
  const [busy, setBusy] = useState(false);
  const [wasOpen, setWasOpen] = useState(open);
  const publishRef = useRef<HTMLInputElement>(null);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setPublishAt(toLocalInput(initial.publish_at));
      setUnpublishAt(toLocalInput(initial.unpublish_at));
      setProblems({});
    }
  }

  const check = (): ScheduleProblems => {
    const found: ScheduleProblems = {};
    const now = Date.now();
    if (publishAt === "" && unpublishAt === "") found.publish = t("schedule.required");
    else if (publishAt === "" && publishRequired) found.publish = t("schedule.publishRequired");
    if (publishAt !== "" && !(timeOf(publishAt) > now)) found.publish = t("schedule.future");
    if (unpublishAt !== "" && !(timeOf(unpublishAt) > now)) found.unpublish = t("schedule.future");
    else if (publishAt !== "" && unpublishAt !== "" && !(timeOf(unpublishAt) > timeOf(publishAt)))
      found.unpublish = t("schedule.order");
    return found;
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !busy) onClose();
      }}
      title={t("schedule.title")}
      closeButton
      initialFocus={publishRef}
      finalFocus={finalFocus ?? publishMenuButton}
    >
      <form
        noValidate
        className="flex flex-col gap-4.5"
        onSubmit={(event) => {
          event.preventDefault();
          if (busy) return;
          const found = check();
          setProblems(found);
          if (found.publish !== undefined || found.unpublish !== undefined) return;
          setBusy(true);
          void onSubmit({
            publish_at: fromLocalInput(publishAt),
            unpublish_at: fromLocalInput(unpublishAt),
          })
            .then((answer) => {
              if (answer !== null) setProblems(answer);
            })
            .finally(() => {
              setBusy(false);
            });
        }}
      >
        <TextInput
          ref={publishRef}
          type="datetime-local"
          label={t("schedule.publishAt")}
          value={publishAt}
          required={publishRequired}
          error={problems.publish ?? null}
          onChange={(event) => {
            setPublishAt(event.target.value);
          }}
        />
        <TextInput
          type="datetime-local"
          label={t("schedule.unpublishAt")}
          value={unpublishAt}
          error={problems.unpublish ?? null}
          onChange={(event) => {
            setUnpublishAt(event.target.value);
          }}
        />
        <p className="flex items-center gap-2 text-sm text-muted">
          <Icon icon={Globe} name="globe" />
          {t("schedule.timeZone", { zone: timeZone() })}
        </p>
        <DialogActions>
          <Button onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit" variant="primary" busy={busy}>
            {t("schedule.submit")}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

/** The link of an action in Details, in `danger` when it takes something away. */
const TEXT_ACTION = "text-sm font-medium";

/** Whether the scheduled snapshot misses the latest changes of the draft. */
function isStale(doc: LeafDoc): boolean {
  return (
    doc.schedule !== null &&
    doc.schedule.publish_at !== null &&
    doc.schedule.snapshot_is_current === false
  );
}

/**
 * The section "Publication" of the Details aside: since when the leaf is live, when it goes live or
 * that it is not, since when a changed leaf has another draft, and the scheduled unpublish. The
 * status itself stands in the action bar; only a leaf that is not live repeats it here.
 */
export function PublicationSection({
  doc,
  siteName,
  mayPublish,
  readOnly,
  onChangeSchedule,
  onCancelSchedule,
}: {
  doc: LeafDoc;
  siteName: string;
  mayPublish: boolean;
  readOnly: boolean;
  onChangeSchedule: () => void;
  onCancelSchedule: () => void;
}) {
  const publishAt = doc.schedule?.publish_at ?? doc.publish_at;
  const unpublishAt = doc.schedule?.unpublish_at ?? doc.unpublish_at;
  let state: ReactNode;
  if (doc.status === "scheduled" && publishAt !== null) {
    state = (
      <p title={formatDateTime(publishAt)} className={STATE}>
        <span className="shrink-0 py-0.5 text-status-scheduled">
          <Icon icon={CalendarClock} name="calendar-clock" />
        </span>
        {t("leaf.publishes", { date: formatDateTimeShort(publishAt) })}
      </p>
    );
  } else if ((doc.status === "published" || doc.status === "changed") && doc.live !== null) {
    state = (
      <p title={formatDateTime(doc.live.published_at)} className={STATE}>
        <span className="shrink-0 py-0.5 text-status-published">
          <Icon icon={CircleCheck} name="circle-check" />
        </span>
        {t("leaf.liveSince", { date: formatDateTimeRecent(doc.live.published_at) })}
      </p>
    );
  } else {
    state = (
      <>
        <StatusBadge status={doc.status} />
        <p className="text-sm text-muted">{t("leaf.notPublished", { site: siteName })}</p>
      </>
    );
  }
  return (
    <DetailsSection title={t("details.status")} data-section="status">
      <div className="flex flex-col gap-[7px]">
        {state}
        {doc.status === "changed" && doc.draft !== null ? (
          <p title={formatDateTime(doc.draft.updated_at)} className="text-sm text-muted">
            {t("leaf.changesSince", { date: formatDateTimeRecent(doc.draft.updated_at) })}
          </p>
        ) : null}
        {unpublishAt === null ? null : (
          <p title={formatDateTime(unpublishAt)} className="text-sm text-muted">
            {t("status.unpublishes", { date: formatDateTimeShort(unpublishAt) })}
          </p>
        )}
        {doc.status === "scheduled" && mayPublish ? (
          <div className="flex flex-wrap gap-x-4">
            <Button variant="link" className={TEXT_ACTION} onClick={onChangeSchedule}>
              {t("leaf.changeSchedule")}
            </Button>
            <Button
              variant="link"
              className={clsx(TEXT_ACTION, "text-danger! hover:text-danger!")}
              onClick={onCancelSchedule}
            >
              {t("leaf.cancelSchedule")}
            </Button>
          </div>
        ) : null}
      </div>
      {mayPublish || readOnly ? null : (
        <p className="text-sm text-muted">{t("leaf.noPublishRights")}</p>
      )}
    </DetailsSection>
  );
}

const STATE = "flex items-start gap-2 text-base text-body";

/**
 * "Your latest changes are not in the scheduled version.", with which version does go live and,
 * for publishers, "Update scheduled version". Nothing while the scheduled version is the draft.
 */
export function StaleScheduleBanner({
  doc,
  mayPublish,
  onUpdate,
}: {
  doc: LeafDoc;
  mayPublish: boolean;
  onUpdate: () => void;
}) {
  if (!isStale(doc) || doc.schedule === null) return null;
  return (
    <Banner
      tone="warning"
      title={t("leaf.scheduleStale")}
      actions={
        mayPublish ? (
          <Button size="sm" onClick={onUpdate}>
            {t("leaf.updateScheduled")}
          </Button>
        ) : undefined
      }
    >
      {t("leaf.scheduleStaleText", {
        from: formatDateTimeShort(doc.schedule.scheduled_at),
        date: formatDateTimeShort(doc.schedule.publish_at ?? ""),
      })}
    </Banner>
  );
}
