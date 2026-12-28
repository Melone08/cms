import { t } from "../i18n";

/** How a folder is named in a message: "images / team", or "All assets" for the root (""). */
export function folderLabel(path: string): string {
  return path === "" ? t("assets.allAssets") : path.split("/").join(" / ");
}
