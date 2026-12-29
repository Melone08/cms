import { clsx } from "clsx";
import {
  CircleCheck,
  File as FileIcon,
  FileText,
  FileVideo,
  Image,
  RotateCw,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useSchema } from "../data/schema";
import { messageArgs } from "../form/messages";
import { t, tMessage } from "../i18n";
import { Button, IconButton } from "../ui/Button";
import { Icon } from "../ui/Icon";
import { ProgressBar } from "../ui/ProgressBar";
import { folderLabel } from "./folderLabel";
import type { UploadQueue, UploadRow } from "./uploads";

/** The text of a row's failure: its problem, or the generic message. */
function failureText(row: UploadRow, schema: ReturnType<typeof useSchema>): string {
  if (row.problem === null) return t("assets.uploadFailed");
  return tMessage(row.problem.key, messageArgs(row.problem.key, row.problem.args, schema));
}

/** The picture of a file that uploads, from the file itself; its icon when it is none. */
function UploadThumb({ row }: { row: UploadRow }) {
  const image = useRef<HTMLImageElement>(null);
  const [broken, setBroken] = useState(false);
  const failed = row.state === "failed";
  const picture = row.file.type.startsWith("image/") && !failed && !broken;
  useEffect(() => {
    const element = image.current;
    if (!picture || element === null) return undefined;
    const url = URL.createObjectURL(row.file);
    element.src = url;
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [picture, row.file]);
  if (picture) {
    return (
      <img
        ref={image}
        alt=""
        className="h-9.5 w-12 shrink-0 rounded-sm bg-bg object-cover"
        onError={() => {
          setBroken(true);
        }}
      />
    );
  }
  const type = row.file.type;
  return (
    <span
      className={clsx(
        "flex h-9.5 w-12 shrink-0 items-center justify-center rounded-sm",
        failed ? "bg-danger-subtle text-danger" : "bg-bg text-muted",
      )}
    >
      <Icon
        icon={
          type.startsWith("image/")
            ? Image
            : type.startsWith("video/")
              ? FileVideo
              : type === "application/pdf"
                ? FileText
                : FileIcon
        }
        name="file"
        size={20}
      />
    </span>
  );
}

/** One file: its name and state, and below it the progress, where it went or why it failed. */
function UploadItem({ row, queue }: { row: UploadRow; queue: UploadQueue }) {
  const schema = useSchema();
  return (
    <li className="flex items-center gap-3 px-4.5 py-3.5">
      <UploadThumb row={row} />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-base font-medium" title={row.file.name}>
            {row.file.name}
          </span>
          {row.state === "done" ? (
            <span className="shrink-0 text-success">
              <Icon icon={CircleCheck} name="circle-check" />
              <span className="sr-only">{t("assets.uploads.state.done")}</span>
            </span>
          ) : row.state === "failed" ? (
            <Button
              variant="link"
              onClick={() => {
                queue.retry(row.id);
              }}
            >
              {t("common.tryAgain")}
              <Icon icon={RotateCw} name="rotate-cw" />
            </Button>
          ) : (
            <span className="shrink-0 text-xs text-muted">
              {row.state === "uploading"
                ? `${String(Math.round(row.progress))}%`
                : t(`assets.uploads.state.${row.state}`)}
            </span>
          )}
        </div>
        {row.state === "failed" ? (
          <span className="text-sm text-danger">
            {t("assets.uploads.failed", { reason: failureText(row, schema) })}
          </span>
        ) : row.state === "done" ? (
          <span className="text-sm text-muted">
            {row.renamedTo === null
              ? t("assets.uploads.added", { folder: folderLabel(row.folder) })
              : t("assets.uploads.addedAs", {
                  folder: folderLabel(row.folder),
                  name: row.renamedTo,
                })}
          </span>
        ) : (
          <ProgressBar label={row.file.name} value={row.progress} />
        )}
      </div>
    </li>
  );
}

/**
 * The region "Uploads": how many files are done, then every file with its picture, its name and
 * how far it is, "Try again" on a failed one, "Clear finished" and "Close". Nothing renders while
 * the queue is empty.
 */
export function UploadsPanel({
  queue,
  rows,
  floating = false,
}: {
  queue: UploadQueue;
  rows: readonly UploadRow[];
  /** Over the bottom of the window where the screen starts; on a phone across its whole width. */
  floating?: boolean;
}) {
  if (rows.length === 0) return null;
  const done = rows.filter((row) => row.state === "done").length;
  return (
    <section
      aria-label={t("assets.uploads")}
      className={clsx(
        "flex flex-col border border-border-default bg-surface-raised text-text",
        floating
          ? "fixed bottom-6 z-30 -ml-2 w-[409px] shadow-overlay max-md:inset-x-0 max-md:bottom-0 max-md:ml-0 max-md:w-auto max-md:border-x-0 max-md:border-b-0 max-md:pb-[env(safe-area-inset-bottom)]"
          : "shrink-0",
      )}
      role="region"
    >
      <div className="flex items-center gap-2.5 border-b border-border-default py-2.5 pr-3 pl-4.5">
        <h2 className="text-md font-semibold">{t("assets.uploads")}</h2>
        <span role="status" className="text-sm text-muted">
          {t("assets.uploads.heading", { done, total: rows.length })}
        </span>
        <IconButton
          label={t("common.close")}
          className="ml-auto"
          onClick={() => {
            queue.close();
          }}
        >
          <Icon icon={X} name="x" />
        </IconButton>
      </div>
      <ul className="flex max-h-72 flex-col divide-y divide-border-default overflow-y-auto">
        {rows.map((row) => (
          <UploadItem key={row.id} row={row} queue={queue} />
        ))}
      </ul>
      <div className="flex justify-end border-t border-border-default px-4.5 py-2.5">
        <Button
          variant="link"
          onClick={() => {
            queue.clearFinished();
          }}
        >
          {t("assets.clearFinished")}
        </Button>
      </div>
    </section>
  );
}
