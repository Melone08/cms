import { useSelector } from "@tanstack/react-form";
import { t, tMessage } from "../i18n";
import { FieldError } from "../ui/FieldError";
import { argsOf, controlId } from "./Field";
import { isVisible, useFormState, type LeafForm } from "./model";
import { isSlugPath } from "./paths";
import { SLUG_PATH } from "./types";
import { INPUT } from "./fields/styles";

const pathOf = (parentPath: string, slug: string) =>
  `${parentPath === "/" ? "" : parentPath}/${slug}`;

/** The path the slug gives, where the slug itself is not in view. */
export function SlugPath({ form, parentPath }: { form: LeafForm; parentPath: string }) {
  const slug = useSelector(form.api.store, (state) => state.values.slug);
  return <p className="min-w-0 truncate text-base text-text">{pathOf(parentPath, slug)}</p>;
}

/**
 * The slug of a routable leaf on this site, with its problems and the resulting path.
 */
export function SlugField({
  form,
  parentPath,
  disabled,
  idPrefix = "",
  clash,
}: {
  form: LeafForm;
  /** Prefixes the input's id, when a second form shares the page. */
  idPrefix?: string;
  /** The path of the parent on this site, for the resulting path; `null` hides it. */
  parentPath: string | null;
  disabled: boolean;
  clash?: { slug: string; route: string } | undefined;
}) {
  const id = controlId(SLUG_PATH, idPrefix);
  const slug = useSelector(form.api.store, (state) => state.values.slug);
  const messages = useFormState(form, (state) =>
    state.problems
      .filter((problem) => isSlugPath(problem.path) && isVisible(state, problem))
      .map((problem) => tMessage(problem.key, argsOf(problem, form.schema)))
      .join("\u0000"),
  );
  const errors = messages === "" ? [] : messages.split("\u0000");
  const warning = clash?.slug === slug ? clash.route : null;
  const describedBy = [errors.length > 0 && `${id}-error`, warning && `${id}-route`]
    .filter(Boolean)
    .join(" ");
  const path = parentPath === null ? null : pathOf(parentPath, slug);
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-base font-medium text-text">
        {t("leaf.slug")}
      </label>
      <input
        id={id}
        type="text"
        value={slug}
        disabled={disabled}
        aria-invalid={errors.length > 0 ? true : undefined}
        aria-describedby={describedBy || undefined}
        onChange={(event) => {
          form.setSlug(event.target.value);
        }}
        onBlur={() => {
          form.blur(SLUG_PATH);
        }}
        className={INPUT}
      />
      {errors.length === 0 ? null : (
        <div id={`${id}-error`}>
          {errors.map((message) => (
            <FieldError key={message}>{message}</FieldError>
          ))}
        </div>
      )}
      {warning === null ? null : (
        <p id={`${id}-route`} role="status" className="text-sm text-warning">
          {t("leaf.routeClash", { route: warning })}
        </p>
      )}
      {path === null ? null : <p className="mt-1.5 text-sm break-all text-muted">{path}</p>}
    </div>
  );
}
