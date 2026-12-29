import { clsx } from "clsx";
import { Link2, Pencil, Plus, X } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { t } from "../../i18n";
import { RAIL, useMediaQuery } from "../../lib/media";
import { Button, IconButton } from "../../ui/Button";
import { Icon } from "../../ui/Icon";
import type { Status } from "../../ui/StatusBadge";
import { DASHED } from "../blocks/ItemList";
import { useControlProps, useFieldValue, useFormContext, useRenderProbe } from "../Field";
import { useFormState, type LeafForm } from "../model";
import { useEmptied } from "../references/emptied";
import { leafTitle, RowText, statusOf, useLeafMeta } from "../references/LeafRow";
import { LinkDialog } from "../references/LinkDialog";
import { LinkEditor } from "../references/LinkEditor";
import type { FieldProps } from "../registry";
import { LINK_TYPES, parseLink } from "../validation/link";

/**
 * Link: a row with the link's text and where it leads, which "Edit link" opens in a dialog, or "Add
 * link" while there is none. A link without a target is `null`. The target of a redirect (the
 * field's option `with_text` is false) has no text, and its editor stands in the form itself.
 */
export function LinkField(props: FieldProps) {
  useRenderProbe(props.name, "LinkField");
  const { value, setValue } = useFieldValue(props);
  const control = useControlProps(props);
  const { form } = useFormContext();
  const option = props.field.options["link_types"];
  const types = useMemo(
    () =>
      Array.isArray(option)
        ? (option as unknown[]).filter((type): type is string => typeof type === "string")
        : LINK_TYPES,
    [option],
  );
  const [editing, setEditing] = useState(false);
  const wide = useMediaQuery(RAIL);
  const link =
    typeof value === "object" && value !== null ? (value as Record<string, unknown>) : null;
  const emptied = useEmptied(props.id, link === null);
  const describedBy = control["aria-describedby"];
  const invalid = control["aria-invalid"];
  const onBlur = () => {
    control.onBlur();
  };

  if (props.field.options["with_text"] === false) {
    return (
      <LinkEditor
        id={props.id}
        types={types}
        value={value}
        onChange={setValue}
        withText={false}
        targetOnly
        disabled={control.disabled}
        onBlur={onBlur}
        {...(describedBy === undefined ? {} : { describedBy })}
        invalid={invalid === true}
      />
    );
  }

  const edit = {
    id: props.id,
    "aria-describedby": describedBy,
    "aria-invalid": invalid,
    onBlur,
    onClick: () => {
      setEditing(true);
    },
  };
  let row: ReactNode;
  if (link !== null) {
    row = (
      <div
        className={clsx(
          "flex min-h-[63px] items-center gap-3 rounded-md border px-3.5 py-2.5 max-md:pr-1",
          invalid === true ? "border-danger" : "border-border-raised",
        )}
      >
        <span className="inline-flex shrink-0 text-muted [&>svg]:size-[17px]">
          <Icon icon={Link2} name="link" />
        </span>
        <LinkText form={form} link={link} />
        {control.disabled ? null : (
          <span className="flex shrink-0 items-center gap-2 max-md:gap-0">
            {wide ? (
              <Button size="sm" {...edit}>
                <Icon icon={Pencil} name="pencil" />
                {t("link.edit")}
              </Button>
            ) : (
              <IconButton label={t("link.edit")} {...edit}>
                <Icon icon={Pencil} name="pencil" />
              </IconButton>
            )}
            <IconButton
              size="sm"
              label={t("link.remove")}
              onClick={() => {
                emptied();
                setValue(null);
              }}
            >
              <Icon icon={X} name="x" />
            </IconButton>
          </span>
        )}
      </div>
    );
  } else if (control.disabled) {
    row = (
      <p id={props.id} tabIndex={-1} className="text-base text-muted">
        {t("field.noValue")}
      </p>
    );
  } else {
    row = (
      <div className="flex">
        <button type="button" {...edit} className={DASHED}>
          <Icon icon={Plus} name="plus" />
          {t("link.add")}
        </button>
      </div>
    );
  }
  return (
    <>
      {row}
      <LinkDialog
        id={`${props.id}-dialog`}
        open={editing}
        current={link}
        text={typeof link?.["text"] === "string" ? link["text"] : ""}
        linkTypes={types}
        onAnswer={(answer) => {
          setEditing(false);
          if (answer.action === "apply") {
            const text = answer.text === "" ? null : (answer.text ?? null);
            setValue({ ...answer.link, text });
          } else if (answer.action === "remove") {
            setValue(null);
          }
        }}
        finalFocus={() => document.getElementById(props.id)}
      />
    </>
  );
}

/** The text of a link and where it leads; without a text the target takes its place. */
function LinkText({ form, link }: { form: LeafForm; link: Record<string, unknown> }) {
  // A lookup can fill in the page or the asset after the first render.
  useFormState(form, (state) => state.refsVersion);
  const parsed = parseLink(link);
  const leaf = parsed !== "malformed" && parsed.type === "page" ? parsed.target : null;
  const summary = leaf === null ? undefined : form.refs.leaves.get(leaf);
  const place = useLeafMeta({ summary, schema: form.schema, site: form.site, showType: false });
  if (parsed === "malformed" || parsed.target === null) {
    return <RowText title={t("richtext.link")} meta={null} />;
  }
  const { type, target, suffix, text } = parsed;
  let status: Status | null = null;
  let title = target;
  let meta: ReactNode = null;
  if (type === "page") {
    title = leafTitle(target, summary);
    status = statusOf(summary);
    meta = (
      <>
        {place}
        {suffix}
      </>
    );
  } else if (type === "asset") {
    const asset = form.refs.assets.get(target);
    if (asset === null) title = t("relation.missing");
    else title = asset?.filename ?? target;
  }
  if (text === null) {
    return (
      <RowText
        title={title}
        meta={type === "page" ? meta : t(`link.type.${type}`)}
        status={status}
      />
    );
  }
  return (
    <RowText
      title={text}
      meta={
        <>
          {title} {meta}
        </>
      }
      status={status}
    />
  );
}
