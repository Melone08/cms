import { RotateCcw } from "lucide-react";
import { useId, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { t } from "../../i18n";
import { formatDimensions } from "../../i18n/format";
import { Button } from "../../ui/Button";
import { FIELD } from "../../ui/field";
import { Icon } from "../../ui/Icon";
import type { AssetDoc, FocalPoint } from "./model";

/** A named transform as the crop previews show it: its handle and declared size. */
export interface CropPreview {
  handle: string;
  width: number;
  height: number;
}

/** The named transforms of an asset that have a fixed shape to preview. */
export function cropPreviews(asset: AssetDoc): CropPreview[] {
  return (asset.transforms ?? []).flatMap(({ transform, declared: { width, height } }) =>
    width === null || height === null ? [] : [{ handle: transform, width, height }],
  );
}

const clamp = (value: number) => Math.max(0, Math.min(100, Math.round(value)));

/**
 * The focal point editor: the image in a group "Focal point", where a click sets the point and the
 * marker "Move focal point" can be dragged and moves by 1 percentage point per arrow key (10 with
 * Shift); the inputs "Focal point X (%)" and "Focal point Y (%)"; "Reset focal point"; and one crop
 * preview per named transform, positioned by the point. When `src` fails to load, the image is
 * `fallbackSrc`.
 */
export function FocalPointEditor({
  src,
  fallbackSrc,
  previewSrc,
  alt,
  value,
  onChange,
  disabled,
  previews,
  compact = false,
}: {
  src: string;
  /** The image when `src` fails to load (an image the server refused or failed to make). */
  fallbackSrc?: string | null;
  previewSrc: string;
  alt: string;
  value: FocalPoint;
  onChange: (point: FocalPoint) => void;
  disabled: boolean;
  previews: readonly CropPreview[];
  /** In a slide-over: a lower image and smaller previews, without the two inputs. */
  compact?: boolean;
}) {
  const id = useId();
  const image = useRef<HTMLImageElement>(null);
  // The `src` that failed to load; a new `src` is tried again.
  const [failed, setFailed] = useState<string | null>(null);
  const shown =
    failed === src && fallbackSrc !== null && fallbackSrc !== undefined ? fallbackSrc : src;
  const set = (x: number, y: number) => {
    onChange({ x: clamp(x), y: clamp(y) });
  };

  const setAt = (event: Pick<MouseEvent, "clientX" | "clientY">) => {
    const box = image.current?.getBoundingClientRect();
    if (disabled || box === undefined) return;
    set(
      ((event.clientX - box.left) / box.width) * 100,
      ((event.clientY - box.top) / box.height) * 100,
    );
  };

  const onKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    const step = event.shiftKey ? 10 : 1;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const move = moves[event.key];
    if (move === undefined || disabled) return;
    event.preventDefault();
    set(value.x + move[0], value.y + move[1]);
  };

  const number = (axis: "x" | "y", label: string) => (
    <div className="flex w-50 min-w-0 flex-col gap-[7px] max-xl:flex-1">
      <label htmlFor={`${id}-${axis}`} className="text-base font-medium text-text">
        {t("asset.focalAxis", { axis: axis.toUpperCase() })}
      </label>
      <input
        id={`${id}-${axis}`}
        type="number"
        aria-label={label}
        min={0}
        max={100}
        step={1}
        readOnly={disabled}
        value={value[axis]}
        onChange={(event) => {
          const parsed = Number.parseInt(event.target.value, 10);
          if (Number.isNaN(parsed)) return;
          if (axis === "x") set(parsed, value.y);
          else set(value.x, parsed);
        }}
        className={`${FIELD} h-field w-full read-only:border-transparent read-only:bg-surface-sunken`}
      />
    </div>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-center bg-bg">
        <div role="group" aria-label={t("asset.focalPoint")} className="relative">
          <img
            ref={image}
            src={shown}
            alt={alt}
            onClick={setAt}
            onError={() => {
              if (shown === src) setFailed(src);
            }}
            className={`block max-w-full ${compact ? "max-h-64" : "max-h-104"} ${disabled ? "" : "cursor-crosshair"}`}
          />
          <button
            type="button"
            aria-label={t("asset.moveFocal")}
            disabled={disabled}
            onKeyDown={onKey}
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={(event) => {
              if (event.currentTarget.hasPointerCapture(event.pointerId)) setAt(event);
            }}
            // The ring is white on a dark line, so it shows on every picture and in both themes.
            className="absolute flex size-[34px] -translate-1/2 cursor-move touch-none items-center justify-center rounded-full border-2 border-[white] bg-[rgb(22_20_20/0.18)] shadow-[0_0_0_1px_rgb(0_0_0/0.4)] disabled:cursor-default"
            style={{ left: `${String(value.x)}%`, top: `${String(value.y)}%` }}
          >
            <span className="size-[7px] rounded-full bg-[white]" />
          </button>
        </div>
      </div>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-md font-medium text-text">{t("asset.focalPoint")}</h2>
        {disabled ? null : (
          <Button
            variant="link"
            className="text-muted! hover:text-text!"
            aria-label={t("asset.focalReset")}
            onClick={() => {
              set(50, 50);
            }}
          >
            {t("asset.focalResetShort")}
            <Icon icon={RotateCcw} name="rotate-ccw" />
          </Button>
        )}
      </div>
      {compact ? null : (
        <div className="flex items-end gap-3.5">
          {number("x", t("asset.focalX"))}
          {number("y", t("asset.focalY"))}
          {disabled ? null : (
            <p className="flex min-h-field min-w-0 flex-1 items-center pl-4 text-sm text-muted max-xl:hidden">
              {t("asset.focalHint")}
            </p>
          )}
        </div>
      )}
      {previews.length === 0 ? null : (
        <div
          className={
            compact
              ? "flex flex-wrap gap-3.5"
              : "flex flex-wrap gap-6 border-t border-border-default pt-4.5 max-md:gap-3.5 max-md:pt-3.5"
          }
        >
          {previews.map((preview) => (
            <figure key={preview.handle} className="flex min-w-0 flex-col gap-1">
              <img
                src={previewSrc}
                alt=""
                className={`max-w-full bg-bg object-cover ${compact ? "h-15" : "h-28 max-md:h-15"}`}
                style={{
                  aspectRatio: `${String(preview.width)} / ${String(preview.height)}`,
                  objectPosition: `${String(value.x)}% ${String(value.y)}%`,
                }}
              />
              <figcaption className="flex flex-col gap-1 text-xs text-muted">
                <span className="inline-block text-sm font-medium text-body first-letter:uppercase">
                  {preview.handle}
                </span>{" "}
                <span>{formatDimensions(preview.width, preview.height)}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      )}
    </div>
  );
}
