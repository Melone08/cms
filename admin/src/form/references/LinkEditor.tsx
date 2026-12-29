// The link editor of a link field and of rich text: the link type and the input of the selected type,
// "Link text" and "Open in a new tab". Switching the type keeps the other types' inputs until the
// editor unmounts; only the selected type's link is written.

import { File, FileX, Image } from "lucide-react";
import { typeIcon } from "../../app/navIcons";
import { useMemo, useState } from "react";
import { useSchema } from "../../data/schema";
import { t, tMessage } from "../../i18n";
import { equal } from "../../lib/equal";
import { RAIL, useMediaQuery } from "../../lib/media";
import { Checkbox } from "../../ui/Checkbox";
import { FieldError } from "../../ui/FieldError";
import { RadioGroup } from "../../ui/RadioGroup";
import { SelectControl } from "../../ui/SelectControl";
import { afterPress } from "../../lib/press";
import { AssetPicker } from "../asset/AssetPicker";
import { useFormContext } from "../Field";
import { INPUT } from "../fields/styles";
import { useFormState } from "../model";
import { assetSummaryOf } from "../refs";
import { markProblem, type LinkType } from "../validation/link";
import { trimBlank } from "../validation/rules";
import { LeafDetails, leafTitle } from "./LeafRow";
import { ReferenceBox } from "./ReferenceBox";
import { RelationPicker, type PickedLeaf } from "./RelationPicker";

/** A link as a field stores it, or as a `link` mark's attributes (without `text`). */
export type LinkValue = Record<string, unknown> & { type: LinkType };

/** The link types in the order the editor offers them. */
const TYPES: readonly LinkType[] = ["page", "url", "asset", "email", "phone"];

interface Drafts {
  leaf: string | null;
  suffix: string;
  asset: string | null;
  url: string;
  newTab: Record<"page" | "url" | "asset", boolean>;
  email: string;
  phone: string;
  text: string;
}

function draftsOf(value: unknown): Drafts {
  const link =
    typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
  const text = (member: string): string => {
    const raw = link[member];
    return typeof raw === "string" ? raw : "";
  };
  return {
    leaf: link["type"] === "page" && typeof link["leaf"] === "string" ? link["leaf"] : null,
    suffix: link["type"] === "page" ? text("suffix") : "",
    asset: link["type"] === "asset" && typeof link["asset"] === "string" ? link["asset"] : null,
    url: link["type"] === "url" ? text("url") : "",
    newTab: {
      page: link["type"] === "page" && link["new_tab"] === true,
      url: link["type"] === "url" && link["new_tab"] === true,
      asset: link["type"] === "asset" && link["new_tab"] === true,
    },
    email: link["type"] === "email" ? text("email") : "",
    phone: link["type"] === "phone" ? text("phone") : "",
    text: text("text"),
  };
}

/** The link of `type` from the drafts, or `null` when its target is empty. */
export function composeLink(type: LinkType, drafts: Drafts, withText: boolean): LinkValue | null {
  const text = withText ? { text: drafts.text === "" ? null : drafts.text } : {};
  if (type === "page") {
    if (drafts.leaf === null) return null;
    const suffix = trimBlank(drafts.suffix);
    return {
      type,
      leaf: drafts.leaf,
      ...(suffix === "" ? {} : { suffix }),
      ...(drafts.newTab.page ? { new_tab: true } : {}),
      ...text,
    };
  }
  if (type === "asset") {
    return drafts.asset === null
      ? null
      : { type, asset: drafts.asset, new_tab: drafts.newTab.asset, ...text };
  }
  if (type === "url") {
    const url = trimBlank(drafts.url);
    return url === "" ? null : { type, url, new_tab: drafts.newTab.url, ...text };
  }
  if (type === "email") {
    return drafts.email.trim() === "" ? null : { type, email: drafts.email, ...text };
  }
  return drafts.phone.trim() === "" ? null : { type, phone: drafts.phone, ...text };
}

export interface LinkEditorProps {
  /** The id of the editor's wrapper; the inputs' ids derive from it. */
  id: string;
  /** The link types the field allows, in their order. */
  types: readonly string[];
  value: unknown;
  onChange: (link: LinkValue | null) => void;
  /** A link field has "Link text"; a `link` mark has none. */
  withText: boolean;
  /** A resource action such as a redirect accepts only a target. */
  targetOnly?: boolean;
  disabled?: boolean;
  onBlur?: () => void;
  /** Wiring of the selected type's input: the field's problems. */
  describedBy?: string;
  invalid?: boolean;
  /** Shows the selected target's problem below its input after it lost focus (the dialog). */
  ownProblems?: boolean;
  /** Shows the selected target's problem now (an attempt to apply). */
  revealProblems?: boolean;
}

/** The link editor. */
export function LinkEditor({
  id,
  types,
  value,
  onChange,
  withText,
  targetOnly = false,
  disabled = false,
  onBlur,
  describedBy,
  invalid,
  ownProblems = false,
  revealProblems = false,
}: LinkEditorProps) {
  const schema = useSchema();
  const { form } = useFormContext();
  // A lookup can fill in the selected page or asset after the first render.
  useFormState(form, (state) => state.refsVersion);
  const allowed = useMemo(() => TYPES.filter((type) => types.includes(type)), [types]);
  const initialType = (): LinkType => {
    const current =
      typeof value === "object" && value !== null
        ? (value as Record<string, unknown>)["type"]
        : undefined;
    return allowed.find((type) => type === current) ?? allowed[0] ?? "url";
  };
  const [type, setType] = useState<LinkType>(initialType);
  const [drafts, setDrafts] = useState<Drafts>(() => draftsOf(value));
  const [blurred, setBlurred] = useState(false);
  const [picking, setPicking] = useState(false);
  // The value the inputs reflect: what the editor wrote last, or what came from outside.
  const [reflected, setReflected] = useState<unknown>(value);
  const wide = useMediaQuery(RAIL);

  // A value replaced from outside (a restore, a newer version) resets the inputs.
  if (value !== reflected && !equal(value, reflected)) {
    setReflected(value);
    setDrafts(draftsOf(value));
    const current =
      typeof value === "object" && value !== null
        ? (value as Record<string, unknown>)["type"]
        : undefined;
    const next = allowed.find((candidate) => candidate === current);
    if (next !== undefined) setType(next);
  }

  const emit = (nextType: LinkType, nextDrafts: Drafts) => {
    const link = composeLink(nextType, nextDrafts, withText);
    setReflected(link);
    onChange(link);
  };

  const change = (patch: Partial<Drafts>) => {
    const next = { ...drafts, ...patch };
    setDrafts(next);
    emit(type, next);
  };

  const leave = () => {
    afterPress(() => {
      setBlurred(true);
    });
    onBlur?.();
  };

  const routable = (schema?.schema.content_types ?? [])
    .filter((candidate) => candidate.routable)
    .map((candidate) => candidate.handle);

  const link = composeLink(type, drafts, false);
  const problemKey = !ownProblems
    ? null
    : link === null
      ? revealProblems
        ? "validation.required"
        : null
      : blurred || revealProblems
        ? markProblem(link, schema?.schema.rich_text?.url_schemes ?? ["http", "https"])
        : null;
  const problemId = `${id}-problem`;
  const targetDescribedBy =
    [describedBy, problemKey === null ? null : problemId].filter(Boolean).join(" ") || undefined;
  const targetInvalid = invalid === true || problemKey !== null;
  const targetProps = {
    disabled,
    onBlur: leave,
    "aria-describedby": targetDescribedBy,
    "aria-invalid": targetInvalid ? true : undefined,
    className: INPUT,
  };

  const pick = (rows: readonly PickedLeaf[]) => {
    const row = rows[0];
    if (row === undefined) return;
    form.addRefs({ leaves: { [row.leaf]: row } });
    change({ leaf: row.leaf });
  };

  const summary = drafts.leaf === null ? undefined : form.refs.leaves.get(drafts.leaf);
  const asset = drafts.asset === null ? undefined : form.refs.assets.get(drafts.asset);

  const targetId = `${id}-target`;
  // A page's suffix has a problem of its own; the page itself is what is missing.
  const boxInvalid = invalid === true || (problemKey !== null && link === null);
  const typeOptions = allowed.map((option) => ({
    value: option,
    label: t(`link.type.${option}`),
  }));
  const chooseType = (next: LinkType) => {
    setType(next);
    emit(next, drafts);
  };

  return (
    <div id={id} tabIndex={-1} className="flex flex-col gap-4 outline-none">
      {allowed.length < 2 ? null : wide || allowed.length < 4 ? (
        <RadioGroup
          variant="segmented"
          wide={!targetOnly}
          label={t("link.typeLabel")}
          value={type}
          disabled={disabled}
          options={typeOptions}
          onValueChange={chooseType}
        />
      ) : (
        <div className="flex flex-col gap-1.5">
          <label
            id={`${id}-type-label`}
            htmlFor={`${id}-type`}
            className="text-base font-medium text-text"
          >
            {t("link.typeLabel")}
          </label>
          <SelectControl
            id={`${id}-type`}
            labelledBy={`${id}-type-label`}
            value={type}
            options={typeOptions}
            disabled={disabled}
            wide
            onValueChange={(next) => {
              const option = allowed.find((candidate) => candidate === next);
              if (option !== undefined) chooseType(option);
            }}
          />
        </div>
      )}
      <div className="flex flex-col gap-1.5 empty:hidden">
        {type === "page" ? (
          <ReferenceBox
            id={targetId}
            icon={summary === null ? FileX : typeIcon(schema, summary?.content_type)}
            title={drafts.leaf === null ? null : leafTitle(drafts.leaf, summary)}
            placeholder={t("link.choosePage")}
            disabled={disabled}
            invalid={boxInvalid}
            describedBy={targetDescribedBy}
            onOpen={() => {
              setPicking(true);
            }}
            onRemove={() => {
              change({ leaf: null });
            }}
            onBlur={leave}
            below={
              drafts.leaf === null ? null : (
                <LeafDetails
                  summary={summary}
                  schema={form.schema}
                  site={form.site}
                  showType={false}
                />
              )
            }
          />
        ) : null}
        {type === "asset" ? (
          <ReferenceBox
            id={targetId}
            icon={asset === null ? FileX : asset?.kind === "image" ? Image : File}
            title={
              drafts.asset === null
                ? null
                : asset === null
                  ? t("relation.missing")
                  : (asset?.filename ?? drafts.asset)
            }
            placeholder={t("link.chooseAsset")}
            disabled={disabled}
            invalid={boxInvalid}
            describedBy={targetDescribedBy}
            onOpen={() => {
              setPicking(true);
            }}
            onRemove={() => {
              change({ asset: null });
            }}
            onBlur={leave}
          />
        ) : null}
        {type === "url" ? (
          <>
            <label htmlFor={targetId} className="text-base font-medium text-text">
              {t("link.url")}
            </label>
            <input
              id={targetId}
              type="text"
              inputMode="url"
              value={drafts.url}
              onChange={(event) => {
                change({ url: event.target.value });
              }}
              {...targetProps}
            />
          </>
        ) : null}
        {type === "email" ? (
          <>
            <label htmlFor={targetId} className="text-base font-medium text-text">
              {t("link.email")}
            </label>
            <input
              id={targetId}
              type="email"
              value={drafts.email}
              onChange={(event) => {
                change({ email: event.target.value });
              }}
              {...targetProps}
            />
          </>
        ) : null}
        {type === "phone" ? (
          <>
            <label htmlFor={targetId} className="text-base font-medium text-text">
              {t("link.phone")}
            </label>
            <input
              id={targetId}
              type="tel"
              value={drafts.phone}
              onChange={(event) => {
                change({ phone: event.target.value });
              }}
              {...targetProps}
            />
          </>
        ) : null}
        {problemKey !== null && !(type === "page" && link !== null) ? (
          <div id={problemId}>
            <FieldError>{tMessage(problemKey)}</FieldError>
          </div>
        ) : null}
      </div>
      {type === "page" && drafts.leaf !== null && !targetOnly ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-suffix`} className="text-base font-medium text-text">
            {t("link.suffix")}
          </label>
          <input
            id={`${id}-suffix`}
            type="text"
            placeholder={t("link.suffixExample")}
            value={drafts.suffix}
            onChange={(event) => {
              change({ suffix: event.target.value });
            }}
            {...targetProps}
          />
          {problemKey === null ? null : (
            <div id={problemId}>
              <FieldError>{tMessage(problemKey)}</FieldError>
            </div>
          )}
        </div>
      ) : null}
      {withText ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-text`} className="text-base font-medium text-text">
            {t("link.text")}
          </label>
          <input
            id={`${id}-text`}
            type="text"
            value={drafts.text}
            disabled={disabled}
            onChange={(event) => {
              change({ text: event.target.value });
            }}
            onBlur={leave}
            className={INPUT}
          />
        </div>
      ) : null}
      {!targetOnly && (type === "page" || type === "url" || type === "asset") ? (
        <Checkbox
          checked={drafts.newTab[type]}
          disabled={disabled}
          onCheckedChange={(checked) => {
            change({ newTab: { ...drafts.newTab, [type]: checked } });
          }}
        >
          {t("link.newTab")}
        </Checkbox>
      ) : null}
      {type === "asset" ? (
        <AssetPicker
          open={picking}
          onClose={() => {
            setPicking(false);
          }}
          title={t("link.chooseAsset")}
          site={form.site}
          accept={null}
          multiple={false}
          capacity={null}
          onPick={([row]) => {
            if (row === undefined) return;
            form.addRefs({ assets: { [row.id]: assetSummaryOf(row, form.site) } });
            change({ asset: row.id });
          }}
          finalFocus={() => document.getElementById(targetId)}
        />
      ) : null}
      <RelationPicker
        open={picking && type === "page"}
        onClose={() => {
          setPicking(false);
        }}
        title={t("link.choosePage")}
        site={form.site}
        contentTypes={routable}
        multiple={false}
        selected={drafts.leaf === null ? [] : [drafts.leaf]}
        self={form.leaf}
        capacity={null}
        onPick={pick}
        finalFocus={() => document.getElementById(targetId)}
      />
    </div>
  );
}
