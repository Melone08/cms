// "Edit alt text": the alt texts and the credit of an asset in a slide-over, over the leaf that
// shows it or over the library. Saving it dispatches UpdateAsset only; a leaf form is not touched.

import { useCallback, useEffect, useRef, useState } from "react";
import { AssetThumb } from "../../app/AssetThumb";
import { useData } from "../../data/context";
import { t } from "../../i18n";
import { formatDimensions, formatFileSize } from "../../i18n/format";
import { isShortcut, ownKey } from "../../lib/shortcuts";
import { AlertDialog } from "../../ui/AlertDialog";
import { Button } from "../../ui/Button";
import { Dialog } from "../../ui/Dialog";
import { DialogActions } from "../../ui/DialogActions";
import { useToasts } from "../../ui/Toast";
import { AssetConflicts, AssetMetaForm } from "./AssetForm";
import {
  createAssetForm,
  useAssetForm,
  useAssetFormState,
  type AssetDoc,
  type AssetForm,
} from "./model";

/**
 * The slide-over; it reads the asset when it opens and closes after a save. With a `queue` of assets
 * it also offers "Save and next", which goes on with the asset after this one.
 */
export function AltSlideOver({
  asset,
  queue,
  onNext,
  onClose,
  onSaved,
}: {
  /** The asset to edit; `null` while closed. */
  asset: string | null;
  /** The assets to go through, in order. */
  queue?: readonly string[] | undefined;
  /** Shows the next asset of the queue. */
  onNext?: (asset: string) => void;
  onClose: () => void;
  onSaved?: (asset: AssetDoc) => void;
}) {
  const data = useData();
  const toasts = useToasts();
  const [loaded, setLoaded] = useState<AssetDoc | null>(null);
  const doc = loaded !== null && loaded.id === asset ? loaded : null;
  const [asking, setAsking] = useState(false);
  const formRef = useRef<{ form: AssetForm; save: () => void } | null>(null);
  const close = useRef(onClose);
  const failed = useRef(() => {});
  useEffect(() => {
    close.current = onClose;
    failed.current = () => {
      toasts.error(t("error.actionFailed"));
    };
  });

  useEffect(() => {
    if (asset === null) return undefined;
    let active = true;
    data
      .read("asset_get", { asset })
      .then((answer) => {
        if (active) setLoaded(answer);
      })
      .catch(() => {
        if (!active) return;
        failed.current();
        close.current();
      });
    return () => {
      active = false;
      // Opened again, the slide-over starts from the asset as it then is.
      setLoaded(null);
    };
  }, [asset, data]);

  const position = asset === null ? -1 : (queue?.indexOf(asset) ?? -1);
  const next = position < 0 ? undefined : queue?.[position + 1];

  const requestClose = () => {
    if (formRef.current?.form.getState().dirty === true) setAsking(true);
    else onClose();
  };

  return (
    <Dialog
      open={asset !== null}
      onOpenChange={(open) => {
        if (!open) requestClose();
      }}
      title={t("asset.alt.title")}
      closeButton
      variant="sheet"
      onKeyDown={(event) => {
        // Mod+S saves the slide-over's form; a dialog it opened keeps the key from it.
        if (!isShortcut(event.nativeEvent, "s")) return;
        event.preventDefault();
        if (ownKey(event)) formRef.current?.save();
      }}
    >
      {doc === null ? (
        <p aria-busy="true" className="text-base text-muted" />
      ) : (
        <SlideOverForm
          key={doc.id}
          asset={doc}
          formRef={formRef}
          position={
            queue === undefined || position < 0 || queue.length < 2
              ? null
              : t("asset.alt.position", { n: position + 1, total: queue.length })
          }
          onNext={
            next === undefined || onNext === undefined
              ? null
              : () => {
                  onNext(next);
                }
          }
          onCancel={requestClose}
          onSaved={(saved, goOn) => {
            onSaved?.(saved);
            if (goOn && next !== undefined) onNext?.(next);
            else onClose();
          }}
          onTrashedClose={() => {
            // The asset is in the trash: "Close" ends the slide-over without asking, and the
            // user stays on the leaf with its form as it was (7.3 "Other forms").
            onClose();
          }}
        />
      )}
      <AlertDialog
        open={asking}
        onOpenChange={(open) => {
          if (!open) setAsking(false);
        }}
        title={t("discard.title")}
      >
        <Button
          onClick={() => {
            setAsking(false);
          }}
        >
          {t("discard.keep")}
        </Button>
        <Button
          variant="danger"
          onClick={() => {
            setAsking(false);
            onClose();
          }}
        >
          {t("discard.discard")}
        </Button>
      </AlertDialog>
    </Dialog>
  );
}

function SlideOverForm({
  asset,
  formRef,
  position,
  onNext,
  onCancel,
  onSaved,
  onTrashedClose,
}: {
  asset: AssetDoc;
  /** The form and its "Save", for the keys and the way out of the slide-over. */
  formRef: React.RefObject<{ form: AssetForm; save: () => void } | null>;
  /** Where the asset is in the queue ("1 of 3"). */
  position: string | null;
  /** Goes on with the next asset; `null` at the last one. */
  onNext: (() => void) | null;
  onCancel: () => void;
  /** Saved; `goOn` with "Save and next". */
  onSaved: (asset: AssetDoc, goOn: boolean) => void;
  /** "Close" in the trashed dialog. */
  onTrashedClose: () => void;
}) {
  const data = useData();
  const toasts = useToasts();
  // What follows the save, which can also succeed later, from its conflict dialog.
  const goOn = useRef(false);
  const saved = useRef(onSaved);
  useEffect(() => {
    saved.current = onSaved;
  });
  const form = useAssetForm(() =>
    createAssetForm({
      asset,
      data,
      toasts,
      onSaved: (doc) => {
        toasts.success(t("asset.saved"));
        saved.current(doc, goOn.current);
      },
      onNoChanges: () => {
        toasts.success(t("toast.noChanges"));
      },
      onFailed: (_error, retry) => {
        toasts.persistent(t("toast.saveFailed"), retry);
      },
    }),
  );
  const saving = useAssetFormState(form, (state) => state.save === "saving");
  const save = useCallback(() => {
    goOn.current = false;
    void form.save();
  }, [form]);
  useEffect(() => {
    formRef.current = { form, save };
    return () => {
      formRef.current = null;
    };
  }, [form, formRef, save]);
  // The asset arrives after the slide-over opened: only now there is a text to focus, the first
  // one that is missing.
  const fields = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const texts = [
      ...(fields.current?.querySelectorAll<HTMLTextAreaElement>("textarea:not(:read-only)") ?? []),
    ];
    (texts.find((text) => text.value === "") ?? texts[0])?.focus();
  }, []);
  const facts =
    asset.width === null || asset.height === null
      ? formatFileSize(asset.size)
      : `${formatDimensions(asset.width, asset.height)} px`;
  return (
    <div ref={fields} className="flex flex-1 flex-col gap-5">
      <div className="flex items-center gap-3.5">
        <AssetThumb
          url={asset.thumbnail_url}
          alt=""
          kind={asset.kind}
          className="h-[62px] w-22 shrink-0"
        />
        <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
          <span className="truncate text-base font-medium text-text" title={asset.filename}>
            {asset.filename}
          </span>
          <span className="text-sm text-muted">{facts}</span>
        </span>
        {position === null ? null : (
          <span className="shrink-0 self-start pt-3 text-sm text-muted">{position}</span>
        )}
      </div>
      <AssetMetaForm form={form} altOnly onSubmit={save}>
        <DialogActions>
          <Button onClick={onCancel}>{t("common.cancel")}</Button>
          <Button type="submit" variant={onNext === null ? "primary" : "secondary"} busy={saving}>
            {t("leaf.save")}
          </Button>
          {onNext === null ? null : (
            <Button
              variant="primary"
              busy={saving}
              onClick={() => {
                if (!form.getState().dirty) {
                  onNext();
                  return;
                }
                goOn.current = true;
                void form.save();
              }}
            >
              {t("asset.alt.next")}
            </Button>
          )}
        </DialogActions>
      </AssetMetaForm>
      <AssetConflicts form={form} exit={t("common.close")} onExit={onTrashedClose} />
    </div>
  );
}
