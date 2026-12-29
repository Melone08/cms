import { clsx } from "clsx";
import { ChevronDown, Folder, Globe } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode, type SubmitEvent } from "react";
import { hasCapability } from "../../app/access";
import { useCurrentSite } from "../../app/currentSite";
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
import { RadioMenu } from "../../ui/Menu";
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

/** Which site's alt text the form shows, with the sites that have none marked. */
function AltSiteMenu({
  schema,
  sites,
  shown,
  missing,
  onChoose,
  controlId,
}: {
  schema: SchemaDescription | null;
  sites: readonly { site: string; label: string }[];
  shown: { site: string; label: string };
  missing: (site: string) => boolean;
  onChoose: (site: string) => void;
  controlId: string;
}) {
  const chosen = useRef(false);
  const groups = (schema?.site_groups ?? [])
    .map((group) => ({
      label: group.name,
      items: group.sites
        .filter((site) => sites.some((entry) => entry.site === site.handle))
        .map((site) => ({
          value: site.handle,
          label: `${site.name} · ${site.locale}`,
          note: missing(site.handle) ? t("asset.alt.none") : undefined,
        })),
    }))
    .filter((group) => group.items.length > 0);
  return (
    <RadioMenu
      label={t("asset.alt.site", { site: shown.label })}
      sheetTitle={t("asset.altText")}
      groups={groups}
      value={shown.site}
      onValueChange={(site) => {
        chosen.current = true;
        onChoose(site);
      }}
      // A chosen site is there to be written: the focus goes on to its text.
      restoreFocus={() => {
        if (!chosen.current) return true;
        chosen.current = false;
        document.getElementById(controlId)?.focus();
        return false;
      }}
      triggerClassName="-my-1 -mr-1.5 inline-flex h-7 min-w-0 items-center gap-1.5 rounded-md px-1.5 text-sm text-body hover:bg-surface-sunken data-popup-open:bg-surface-sunken max-md:-my-2.5 max-md:h-11 [&>svg]:size-3.5 [&>svg]:shrink-0 [&>svg]:text-muted"
      trigger={
        <>
          <span className="truncate">{shown.label}</span>
          <Icon icon={ChevronDown} name="chevron-down" />
        </>
      }
    />
  );
}

/** An input nobody may write to here is a plain grey box. */
const READ_ONLY = "read-only:border-transparent read-only:bg-surface-sunken";

/**
 * The fields of an asset: "Filename" (the extension shown, not editable), "Folder", "Alt text" and
 * "Credit". Like a leaf, the form shows the text of one site: `site`, else the current one, or the
 * first the user may write when that one is read only. A menu beside the label shows another site;
 * "Save" saves the texts of all of them.
 * `altOnly` is the slide-over "Edit alt text", which leaves out the first two and has more room for
 * the texts. The caller saves with a submit button for `id`, and renders `AssetConflicts`. The focal
 * point is edited beside it on the asset detail.
 */
export function AssetMetaForm({
  form,
  id: givenId,
  site: givenSite,
  altOnly = false,
  onSubmit,
  children,
}: {
  form: AssetForm;
  id?: string;
  /** The site whose alt text shows first. */
  site?: string | undefined;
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
  const current = useCurrentSite()?.site.handle;
  const [site, setSite] = useState(() => {
    const first = givenSite ?? current;
    const may = asset.editable_meta_sites;
    return first !== undefined && may.includes(first) ? first : (may[0] ?? first);
  });
  const shown = sites.find((entry) => entry.site === site) ?? sites[0];
  // A refused text of a site that is not shown brings that site up; one that stays does not.
  const [seen, setSeen] = useState(problems);
  if (seen !== problems) {
    setSeen(problems);
    const refused = sites.filter((entry) => {
      const path = `meta.${entry.site}.alt`;
      return problems[path] !== undefined && seen[path] === undefined;
    });
    if (refused[0] !== undefined && !refused.some((entry) => entry.site === shown?.site)) {
      setSite(refused[0].site);
    }
  }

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
    /** Stands at the end of the label's line. */
    aside?: ReactNode,
  ) => {
    const problem = problemText(path);
    const controlId = `${id}-${name}`;
    const described = [
      help === undefined ? null : `${controlId}-help`,
      problem === null ? null : `${controlId}-error`,
    ].filter((part) => part !== null);
    return (
      <div key={name} className="flex flex-col gap-[7px]">
        <div className="flex items-center justify-between gap-3">
          <label
            htmlFor={controlId}
            className="flex items-center gap-1 text-base font-medium text-text [&>svg]:size-3.5 [&>svg]:text-muted"
          >
            {label}
          </label>
          {aside}
        </div>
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

  const image = asset.kind === "image";
  const editable = (handle: string) => mayEdit && asset.editable_meta_sites.includes(handle);
  const altText = (() => {
    if (shown === undefined) return null;
    const value = values.alt[shown.site] ?? "";
    return field(
      // One control for every site: choosing another one keeps the focus target.
      "alt",
      t("asset.altText"),
      `meta.${shown.site}.alt`,
      (wiring) => {
        const shared = {
          ...wiring,
          "aria-label": t("asset.altFor", { site: shown.label }),
          value,
          readOnly: !editable(shown.site),
          placeholder: image && editable(shown.site) ? t("asset.alt.placeholder") : undefined,
        };
        // An alt text is one line, however much room it has: Enter and a pasted line break do not
        // break it.
        return (
          <textarea
            {...shared}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.preventDefault();
            }}
            onChange={(event) => {
              form.setAlt(shown.site, event.target.value.replaceAll(/\s*[\r\n]+\s*/g, " "));
            }}
            className={clsx(TEXTAREA, "min-h-22", READ_ONLY)}
          />
        );
      },
      image && value === "" ? t("asset.altMissing") : undefined,
      sites.length < 2 ? undefined : (
        <AltSiteMenu
          schema={schema}
          sites={sites}
          shown={shown}
          missing={(handle) => image && (values.alt[handle] ?? "") === ""}
          onChoose={setSite}
          controlId={`${id}-alt`}
        />
      ),
    );
  })();

  return (
    <form
      id={id}
      className={clsx("flex flex-col", children === undefined ? "gap-4" : "flex-1 gap-5")}
      onSubmit={(event: SubmitEvent) => {
        event.preventDefault();
        if (!mayEdit) return;
        if (onSubmit === undefined) void form.save();
        else onSubmit();
      }}
      noValidate
    >
      {altOnly ? (
        altText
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
          {altText}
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
