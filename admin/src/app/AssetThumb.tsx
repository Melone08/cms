import { clsx } from "clsx";
import { File, FileText, FileVideo } from "lucide-react";
import { Icon } from "../ui/Icon";

/** The type of a file as people know it: "JPEG", "WebP", "PDF". */
export function fileTypeName(handle: string): string {
  return handle === "webp" ? "WebP" : handle.replaceAll("_", " ").toUpperCase();
}

/**
 * An asset's thumbnail: the `img` of its thumbnail URL with `alt`, or, for a file without one
 * (a document, a video), the icon of its kind. `badge` names the type in the corner of the latter;
 * `large` is the preview of the asset detail, with the type below a large icon.
 */
export function AssetThumb({
  url,
  alt,
  kind,
  className,
  badge,
  large = false,
}: {
  url: string | null | undefined;
  alt: string;
  kind: string | null | undefined;
  className?: string;
  badge?: string;
  large?: boolean;
}) {
  if (typeof url === "string" && url !== "") {
    return (
      <img
        src={url}
        alt={alt}
        loading="lazy"
        // Dragged by itself, a picture counts as a file to upload.
        draggable={false}
        className={clsx("bg-bg object-cover", className)}
      />
    );
  }
  return (
    <span
      className={clsx(
        "relative flex items-center justify-center bg-bg text-muted",
        large && "flex-col gap-3 [&>svg]:size-14 [&>svg]:stroke-[1.2]",
        className,
      )}
    >
      <Icon
        icon={kind === "document" ? FileText : kind === "video" ? FileVideo : File}
        name={kind ?? "file"}
        size={20}
      />
      {badge === undefined ? null : (
        <span
          className={clsx(
            "rounded-sm bg-surface-sunken px-2 py-[3px] text-xs font-medium text-body",
            !large && "absolute right-2.5 bottom-2.5",
          )}
        >
          {badge}
        </span>
      )}
    </span>
  );
}
