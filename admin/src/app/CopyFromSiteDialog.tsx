import { CircleCheck, Globe } from "lucide-react";
import { useId, useRef, useState } from "react";
import type { AdminData } from "../data/client";
import { AdminError } from "../data/errors";
import { siteOf, type SchemaDescription } from "../data/schema";
import { t } from "../i18n";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { DialogActions } from "../ui/DialogActions";
import { ProgressBar } from "../ui/ProgressBar";
import { Notice } from "../ui/Notice";
import { ChoiceCards } from "../ui/ChoiceCards";
import { Select } from "../ui/Select";

type Phase =
  | { kind: "form" }
  | { kind: "running" }
  | { kind: "done"; fields: number; blocks: number }
  | { kind: "failed" };

/**
 * "Copy content from another site": `TranslateLeaf` into the current site's working draft, from a
 * source site and with "only empty fields" or "all translatable fields". A dirty form must be saved
 * first. The copy runs as the user's own write, so the form takes the new draft behind the result
 * without the toast of someone else's save.
 */
export function CopyFromSiteDialog({
  open,
  leaf,
  site,
  sources,
  baseVersion,
  dirty,
  data,
  schema,
  onClose,
  onStale,
  ownWrite,
}: {
  open: boolean;
  leaf: string;
  site: string;
  /** The sites to copy from, in group order. */
  sources: readonly string[];
  baseVersion: number | null;
  dirty: boolean;
  data: AdminData;
  schema: SchemaDescription;
  onClose: () => void;
  onStale: (error: AdminError) => void;
  /** Runs the copy as the user's own write of the working draft (`LeafConflict.ownWrite`). */
  ownWrite: <T>(write: () => Promise<T>, versionOf: (result: T) => number | null) => Promise<T>;
}) {
  const [source, setSource] = useState(sources[0] ?? "");
  const [mode, setMode] = useState<"fill_empty" | "replace">("fill_empty");
  const [phase, setPhase] = useState<Phase>({ kind: "form" });
  const [wasOpen, setWasOpen] = useState(open);
  const reasonId = useId();
  const formRef = useRef<HTMLDivElement>(null);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setSource(sources[0] ?? "");
      setMode("fill_empty");
      setPhase({ kind: "form" });
    }
  }
  const sourceName = siteOf(schema, source)?.site.name ?? source;
  const siteName = siteOf(schema, site)?.site.name ?? site;

  const copy = async () => {
    setPhase({ kind: "running" });
    try {
      const output = await ownWrite(
        () =>
          data.dispatch("leaf_translate", {
            leaf,
            site,
            source,
            mode,
            base_version: baseVersion ?? 0,
          }) as Promise<{
            fields_copied?: number;
            blocks_added?: number;
            changed?: boolean;
            version?: number;
          }>,
        (result) =>
          result.changed === true && typeof result.version === "number" ? result.version : null,
      );
      setPhase({
        kind: "done",
        fields: output.fields_copied ?? 0,
        blocks: output.blocks_added ?? 0,
      });
    } catch (error) {
      if (error instanceof AdminError && error.kind === "stale_version") {
        onClose();
        onStale(error);
        return;
      }
      setPhase({ kind: "failed" });
    }
  };

  const close = () => {
    if (phase.kind !== "running") onClose();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) close();
      }}
      title={t("copy.title")}
      // The views after the form have a button "Close" of their own.
      closeButton={phase.kind === "form"}
      initialFocus={() => formRef.current?.querySelector<HTMLElement>("[role=combobox]") ?? null}
    >
      {phase.kind === "running" ? (
        <div className="flex flex-col gap-2">
          <p className="text-base text-text">{t("copy.running", { site: sourceName })}</p>
          <ProgressBar label={t("copy.running", { site: sourceName })} value={null} />
        </div>
      ) : phase.kind === "done" ? (
        <div className="flex flex-col gap-4">
          <Notice tone="success" icon={CircleCheck}>
            {t("copy.result", { f: phase.fields, b: phase.blocks, site: sourceName })}
          </Notice>
          <DialogActions>
            <Button variant="primary" onClick={close}>
              {t("common.close")}
            </Button>
          </DialogActions>
        </div>
      ) : phase.kind === "failed" ? (
        <div className="flex flex-col gap-4">
          <p role="alert" className="text-base text-danger">
            {t("copy.failed")}
          </p>
          <DialogActions>
            <Button onClick={close}>{t("common.close")}</Button>
            <Button
              variant="primary"
              onClick={() => {
                void copy();
              }}
            >
              {t("common.tryAgain")}
            </Button>
          </DialogActions>
        </div>
      ) : (
        <div ref={formRef} className="flex flex-col gap-4.5">
          <Select
            label={t("copy.source")}
            icon={Globe}
            value={source}
            onValueChange={setSource}
            options={sources.map((entry) => ({
              value: entry,
              label: siteOf(schema, entry)?.site.name ?? entry,
            }))}
          />
          <ChoiceCards
            label={t("copy.what")}
            value={mode}
            onValueChange={setMode}
            options={[
              {
                value: "fill_empty",
                label: t("copy.fillEmpty"),
                description: t("copy.fillEmptyText", { site: siteName }),
              },
              {
                value: "replace",
                label: t("copy.replace"),
                description: t("copy.replaceText", { site: siteName }),
              },
            ]}
          />
          <p className="text-sm text-muted">{t("copy.note")}</p>
          <DialogActions>
            {dirty ? (
              <span id={reasonId} className="text-sm text-muted">
                {t("copy.saveFirst")}
              </span>
            ) : null}
            <Button onClick={close}>{t("common.cancel")}</Button>
            <Button
              variant="primary"
              aria-disabled={dirty || source === "" ? true : undefined}
              aria-describedby={dirty ? reasonId : undefined}
              onClick={() => {
                if (!dirty && source !== "") void copy();
              }}
            >
              {t("copy.submit")}
            </Button>
          </DialogActions>
        </div>
      )}
    </Dialog>
  );
}
