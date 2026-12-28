import { clsx } from "clsx";
import { Folder, Globe } from "lucide-react";
import { useEffect, useId, useState, type ReactNode, type SubmitEvent } from "react";
import { hasCapability } from "../../app/access";
import { folderOptions } from "../../app/AssetDialogs";
import { folderLabel } from "../../app/folderLabel";
import { foldersOf, type FolderRow } from "../../app/FolderTree";
import { useData } from "../../data/context";
import { useSchema, type SchemaDescription } from "../../data/schema";
import { useSession } from "../../data/session";
import { t, tMessage } from "../../i18n";
import { ConflictDialogs } from "../../state/ConflictDialogs";
import { Combobox } from "../../ui/Combobox";
import { FieldError } from "../../ui/FieldError";
import { Icon } from "../../ui/Icon";
import { INPUT, TEXTAREA } from "../fields/styles";
import { messageArgs } from "../messages";
import {
  ALT_PREFIX,
  assetChangesFile,
  splitFilename,
  useAssetFormState,
  type AssetForm,
} from "./model";

/** The library at `folder` (the root for ""). */
export function libraryUrl(folder: string): string {
  return folder === "" ? "/admin/assets" : `/admin/assets?folder=${encodeURIComponent(folder)}`;
}

/** The folders of the library, read once. */
export function useFolders(): readonly FolderRow[] {
  const data = useData();
  const [folders, setFolders] = useState<readonly FolderRow[]>([]);
  useEffect(() => {
    let active = true;
    data
      .read("folder_list", {})
      .then((out) => {
        if (active) setFolders(foldersOf(out));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [data]);
  return folders;
}

/** The sites of `handles` in the schema's order, each with the label "{site} ({group})". */
export function siteLabels(
  schema: SchemaDescription | null,
  handles: readonly string[],
): { site: string; label: string }[] {
  if (schema === null) return handles.map((site) => ({ site, label: site }));
  const out: { site: string; label: string }[] = [];
  for (const group of schema.site_groups) {
    for (const site of group.sites) {
      if (handles.includes(site.handle)) {
        out.push({ site: site.handle, label: `${site.name} (${group.name})` });
      }
    }
  }
  return out;
}

/** The label of a key of the asset form in the conflict dialog. */
export function assetFieldLabel(key: string, schema: SchemaDescription | null): string {
  if (key.startsWith(ALT_PREFIX)) {
    const site = key.slice(ALT_PREFIX.length);
    return t("asset.altFor", { site: siteLabels(schema, [site])[0]?.label ?? site });
  }
  switch (key) {
    case "filename":
      return t("assets.col.filename");
    case "folder":
      return t("assets.col.folder");
    case "credit":
      return t("asset.credit");
    case "focal_point":
      return t("asset.focalPoint");
    default:
      return key;
  }
}

/** An input nobody may write to here is a plain grey box. */
const READ_ONLY = "read-only:border-transparent read-only:bg-surface-sunken";

/**
 * The fields of an asset: "Filename" (the extension shown, not editable), "Folder", "Alt text" with
 * one input per site the user may view (read only where the user may not write it) and "Credit".
 * `altOnly` is the slide-over "Edit alt text", which leaves out the first two and has more room for
 * the texts. The caller saves with a submit button for `id`, and renders `AssetConflicts`. The focal
 * point is edited beside it on the asset detail.
 */
export function AssetMetaForm({
  form,
  id: givenId,
  altOnly = false,
  onSubmit,
  children,
}: {
  form: AssetForm;
  id?: string;
  altOnly?: boolean;
  /** Saves; the form's own save by default. */
  onSubmit?: () => void;
  /** Stands at the end of the form: the actions of the slide-over. */
  children?: ReactNode;
}) {
  const schema = useSchema();
  const session = useSession();
  const folders = useFolders();
  const generated = useId();
  const id = givenId ?? generated;
  const values = useAssetFormState(form, (state) => state.values);
  const problems = useAssetFormState(form, (state) => state.problems);
  const asset = form.asset();
  const mayEdit = hasCapability(session, "assets.edit");
  const { extension } = splitFilename(asset.filename);
  const problemText = (path: string): string | null => {
    const problem = problems[path];
    return problem === undefined
      ? null
      : tMessage(problem.key, messageArgs(problem.key, problem.args, schema));
  };
  const options = folderOptions(folders);
  const folderValue = options.find((option) => option.value === values.folder) ?? {
    value: values.folder,
    label: folderLabel(values.folder),
  };
  const sites = siteLabels(schema, Object.keys(values.alt));

  /** A labelled control with what stands below it: a remark and the server's problem. */
  const field = (
    name: string,
    label: ReactNode,
    path: string,
    control: (wiring: {
      id: string;
      "aria-invalid": true | undefined;
      "aria-describedby": string | undefined;
    }) => ReactNode,
    help?: string,
  ) => {
    const problem = problemText(path);
    const controlId = `${id}-${name}`;
    const described = [
      help === undefined ? null : `${controlId}-help`,
      problem === null ? null : `${controlId}-error`,
    ].filter((part) => part !== null);
    return (
      <div key={name} className="flex flex-col gap-[7px]">
        <label
          htmlFor={controlId}
          className="flex items-center gap-1 text-base font-medium text-text [&>svg]:size-3.5 [&>svg]:text-muted"
        >
          {label}
        </label>
        {control({
          id: controlId,
          "aria-invalid": problem === null ? undefined : true,
          "aria-describedby": described.length === 0 ? undefined : described.join(" "),
        })}
        {help === undefined ? null : (
          <p id={`${controlId}-help`} className="text-sm text-muted">
            {help}
          </p>
        )}
        {problem === null ? null : <FieldError id={`${controlId}-error`}>{problem}</FieldError>}
      </div>
    );
  };

  const altTexts = sites.map(({ site, label }) => {
    const editable = mayEdit && asset.editable_meta_sites.includes(site);
    const value = values.alt[site] ?? "";
    const image = asset.kind === "image";
    return field(
      `alt-${site}`,
      label,
      `meta.${site}.alt`,
      (wiring) => {
        const shared = {
          ...wiring,
          value,
          readOnly: !editable,
          placeholder: image && editable ? t("asset.alt.placeholder") : undefined,
        };
        if (!altOnly) {
          return (
            <input
              {...shared}
              onChange={(event) => {
                form.setAlt(site, event.target.value);
              }}
              className={clsx(INPUT, READ_ONLY)}
            />
          );
        }
        // An alt text is one line, however much room it has: Enter and a pasted line break do not
        // break it.
        return (
          <textarea
            {...shared}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.preventDefault();
            }}
            onChange={(event) => {
              form.setAlt(site, event.target.value.replaceAll(/\s*[\r\n]+\s*/g, " "));
            }}
            className={clsx(TEXTAREA, "min-h-22", READ_ONLY)}
          />
        );
      },
      image && value === "" ? t("asset.altMissing") : undefined,
    );
  });

  return (
    <form
      id={id}
      className={clsx("flex flex-col", altOnly ? "flex-1 gap-5" : "gap-4")}
      onSubmit={(event: SubmitEvent) => {
        event.preventDefault();
        if (!mayEdit) return;
        if (onSubmit === undefined) void form.save();
        else onSubmit();
      }}
      noValidate
    >
      {altOnly ? (
        altTexts
      ) : (
        <>
          {field("filename", t("assets.col.filename"), "filename", (wiring) => (
            <span className="relative flex items-center">
              <input
                {...wiring}
                value={values.filename}
                readOnly={!mayEdit}
                onChange={(event) => {
                  form.set("filename", event.target.value);
                }}
                className={clsx(INPUT, READ_ONLY, extension !== "" && "pr-16")}
              />
              {extension === "" ? null : (
                <span className="pointer-events-none absolute right-3 text-sm text-muted">
                  {`.${extension}`}
                </span>
              )}
            </span>
          ))}
          {mayEdit ? (
            <Combobox
              label={t("assets.col.folder")}
              icon={Folder}
              options={options}
              value={folderValue}
              onValueChange={(next) => {
                if (next !== null) form.set("folder", next.value);
              }}
            />
          ) : (
            field("folder", t("assets.col.folder"), "folder", (wiring) => (
              <input
                {...wiring}
                value={folderValue.label}
                readOnly
                className={clsx(INPUT, READ_ONLY)}
              />
            ))
          )}
          <fieldset className="flex flex-col gap-4 border-t border-border-default pt-4">
            <legend className="float-left w-full text-md font-semibold text-text">
              {t("asset.altText")}
            </legend>
            {altTexts}
          </fieldset>
        </>
      )}

      {field(
        "credit",
        <>
          {t("asset.credit")}
          <Icon icon={Globe} name="globe" />
        </>,
        "credit",
        (wiring) => (
          <input
            {...wiring}
            value={values.credit}
            readOnly={!mayEdit}
            onChange={(event) => {
              form.set("credit", event.target.value);
            }}
            className={clsx(INPUT, READ_ONLY)}
          />
        ),
      )}
      {children}
    </form>
  );
}

/** The conflict and trashed dialogs of an asset form (7.3), wherever its fields stand. */
export function AssetConflicts({
  form,
  exit,
  onExit,
}: {
  form: AssetForm;
  /**
   * The trashed dialog's way out: "Go to Assets" on the asset detail, "Close" in the alt text
   * slide-over (7.3 "Other forms").
   */
  exit: string;
  onExit: () => void;
}) {
  const schema = useSchema();
  return (
    <ConflictDialogs
      conflict={form.conflict}
      label={(key) => assetFieldLabel(key, schema)}
      changes={() => {
        const state = form.getState();
        return assetChangesFile({
          asset: form.asset(),
          baseVersion: state.baseVersion,
          values: state.values,
          savedAt: new Date().toISOString(),
        });
      }}
      exit={exit}
      onExit={onExit}
    />
  );
}
