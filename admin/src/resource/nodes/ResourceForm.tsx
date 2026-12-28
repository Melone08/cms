// A resource form: its fields through `<Field>` and the field registry, its widgets' editors, the
// client validation of the field types, the server's problems below their fields or at their
// widgets (the others in a summary), no double submit, and the conflict dialog of an update form
// with a version.

import { useEffect, useMemo, useRef, useState, type ReactNode, type SubmitEvent } from "react";
import { useAdminRouter } from "../../app/adminRouter";
import { useCurrentSite } from "../../app/currentSite";
import { useData } from "../../data/context";
import { AdminError, fieldProblems, staleInfo } from "../../data/errors";
import { useSchema } from "../../data/schema";
import { useSession } from "../../data/session";
import { controlId, Field, FormContext, type FormContextValue } from "../../form/Field";
import { useFormState, type LeafForm } from "../../form/model";
import { useUnsavedGuard } from "../../form/guard";
import { useFieldValues, useResourceForm } from "../../form/resource";
import { t, tMessage } from "../../i18n";
import { formatTime } from "../../i18n/format";
import { AlertDialog } from "../../ui/AlertDialog";
import { Banner } from "../../ui/Banner";
import { Button } from "../../ui/Button";
import { DialogActions } from "../../ui/DialogActions";
import { InlineError } from "../../ui/InlineError";
import { useDescription, useTimeZone } from "../context";
import { conflictText } from "../errors";
import { describeFields, initialValues, inputOf } from "../fields";
import { formParts } from "../layout";
import { memberAt, type RefScope } from "../refs";
import { actorText, hintOf, textOf } from "../texts";
import type { FormFieldJson, FormJson, ResourceJson, TextJson } from "../types";
import { widgets } from "../widgets";
import { hasScope } from "../widgets/ScopeMatrix";
import { assignmentsProblem, rolesOf } from "../widgets/RoleAssignments";
import { Part } from "./Part";

/** What a form needs to reload its record after a conflict. */
export interface RecordSource {
  read: string;
  keyInput: string;
  id: string;
}

export interface ResourceFormProps {
  form: FormJson;
  resource: ResourceJson;
  scope: RefScope;
  /** Members the form sends besides its fields: the control's input, the record key, a slot's leaf. */
  input: Readonly<Record<string, unknown>>;
  /** The record an update form starts from. */
  record?: unknown;
  /** Where the record comes from, for "Reload" in the conflict dialog. */
  source?: RecordSource | null;
  /** Prefixes the ids of the controls, when two forms share the page. */
  idPrefix: string;
  /** The action succeeded: its output and the input it was sent. */
  onDone: (output: unknown, sent: Readonly<Record<string, unknown>>) => void | Promise<void>;
  /** The action failed with an error the form does not show itself. */
  onError: (error: AdminError) => void;
  /** The form, once made (a dialog asks it whether it is dirty). */
  onForm?: (form: LeafForm) => void;
  /** A save starts or ends (a dialog stays open meanwhile, for a result that shows once). */
  onSaving?: (saving: boolean) => void;
  /** The buttons of a dialog before the submit button ("Cancel"). */
  actions?: ReactNode;
  /**
   * The form's DOM id, for a submit button in the screen's bar: the form then has none itself.
   * `onSaving` says while it is busy.
   */
  formId?: string;
  /** The form stands on the screen, in parts with a heading, instead of in a dialog. */
  parted?: boolean;
  /** Field inputs the form does not render; their values come from `input`. */
  hidden?: readonly string[];
  /** A page or inline form asks "Leave without saving?" while it is dirty; the guard's title. */
  guardTitle?: string;
}

/** The input a problem's path starts with: `assignments` of `assignments.0.panels`. */
function inputOfPath(path: string): string {
  return path.split(/[.[]/)[0] ?? "";
}

/** What a form's edits start from: a record's version, and its values as the action takes them. */
interface Basis {
  version: unknown;
  input: string;
}

/** A resource form. */
export function ResourceForm(props: ResourceFormProps) {
  const { form: description, resource, scope, idPrefix } = props;
  const data = useData();
  const router = useAdminRouter();
  const schema = useSchema();
  const session = useSession();
  const zone = useTimeZone();
  const describedResources = useDescription();
  // Relation and asset pickers search a site: the screen's, else the user's current one.
  const place = useCurrentSite();
  const hidden = props.hidden ?? [];
  const fields = description.fields.filter((field) => !hidden.includes(field.input));
  const textScope = { ...scope, resource, schema };
  const loadedOptions = memberAt(scope.data, "options");
  // The field descriptions are fixed for the form's life.
  const [described] = useState(() =>
    describeFields(fields, {
      scope: textScope,
      session,
      schema,
      loaded: null,
      loadedOptions,
      auditCodes: describedResources.labels.audit_codes,
    }),
  );
  const form = useResourceForm({
    schema,
    fields: described.fields,
    groups: described.groups,
    values: initialValues(fields, props.record ?? null),
    site: scope.site ?? place?.site.handle ?? "",
    data,
  });
  const onForm = props.onForm;
  useEffect(() => {
    onForm?.(form);
  }, [form, onForm]);
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [conflict, setConflict] = useState<{ actor: string; time: string } | null>(null);
  const [summary, setSummary] = useState<string[]>([]);
  /**
   * The server's problems on a widget's input (`assignments`, `assignments.0.panels`): the message,
   * shown at the widget while its value is still the one that was refused.
   */
  const [widgetRefusals, setWidgetRefusals] = useState<
    readonly { input: string; value: unknown; text: string }[]
  >([]);
  /** Why the action was refused, when the form has its own words for it. */
  const [ownRefusal, setOwnRefusal] = useState<TextJson | null>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const basisOf = (version: unknown, held: Readonly<Record<string, unknown>>): Basis => ({
    version,
    input: JSON.stringify(inputOf(fields, held)),
  });
  const versionOf = (source: unknown): unknown =>
    description.version === null ? null : (memberAt(source, description.version) ?? null);
  const latest = useRef<unknown>(props.record);
  /** A save sends the version of its basis. */
  const [basisRef] = useState(() => ({
    current: basisOf(versionOf(props.record), initialValues(fields, props.record)),
  }));
  /**
   * The record a save replaced, when the action's output has no version to know it by: the screen
   * can still bring it, read before the save.
   */
  const replaced = useRef<Basis | null>(null);
  const saving = useRef(false);
  // The screen can read the record again under the form. A form without edits takes it in. One with
  // edits stays based on its own record, so the server can tell that someone else was first, unless
  // the newer record changes nothing the edits start from, as another control of the screen does
  // ("Deactivate user").
  const takeRecord = () => {
    // The end of the save looks at what came meanwhile: only then is it clear what was saved.
    if (saving.current) return;
    const record = latest.current;
    const held = initialValues(fields, record);
    const next = basisOf(versionOf(record), held);
    const { version, input } = basisRef.current;
    // Read before the save, but shown after it.
    if (typeof next.version === "number" && typeof version === "number" && next.version < version)
      return;
    const old = replaced.current;
    if (old !== null && next.version === old.version && next.input === old.input) return;
    replaced.current = null;
    if (form.getState().dirty) {
      if (next.version === version || next.input === input) basisRef.current = next;
      return;
    }
    basisRef.current = next;
    if (JSON.stringify(held) !== JSON.stringify(form.values.fields))
      form.loadDocument({ slug: "", fields: held }, 0);
  };
  const take = useRef(takeRecord);
  useEffect(() => {
    take.current = takeRecord;
  });
  const dirty = useFormState(form, (state) => state.dirty);
  useEffect(() => {
    latest.current = props.record;
    take.current();
  }, [props.record]);
  // Edits undone by hand: the form takes in what it kept waiting.
  useEffect(() => {
    if (!dirty) take.current();
  }, [dirty]);
  const values = useFieldValues(form);
  const guard = useUnsavedGuard(props.guardTitle !== undefined && dirty, props.guardTitle ?? "", {
    // Read when a navigation asks: the one that follows a save comes before the next render.
    isDirty: () => form.getState().dirty,
  });
  const roles = rolesOf(memberAt(scope.data, "options.roles"));

  const widgetProblem = (input: string): string | null => {
    const field = fields.find((candidate) => candidate.input === input);
    if (field === undefined) return null;
    if (field.widget === "scope_matrix") {
      return field.required && !hasScope(values[input]) ? t("tokens.scopeRequired") : null;
    }
    if (field.widget === "role_assignments")
      return assignmentsProblem(values[input], field.required);
    return null;
  };

  /** The client's problem of a widget, else the server's while its value is unchanged. */
  const widgetError = (input: string): string | null =>
    widgetProblem(input) ??
    widgetRefusals.find(
      (refusal) =>
        refusal.input === input && JSON.stringify(refusal.value) === JSON.stringify(values[input]),
    )?.text ??
    null;

  const widgetInputs = new Set(
    fields.filter((field) => field.type === "widget").map((field) => field.input),
  );

  /** The first field with a problem, else the first widget with one (`refused`: the server's). */
  const focusFirstProblem = (refused: ReadonlySet<string> = new Set()) => {
    for (const problem of form.problems) {
      const head = problem.path[0];
      if (head !== undefined && "field" in head && widgetInputs.has(head.field)) continue;
      const control = document.getElementById(controlId(problem.path, idPrefix));
      if (control !== null) {
        control.focus();
        return;
      }
    }
    const widget = fields.find(
      (field) =>
        field.type === "widget" &&
        (widgetProblem(field.input) !== null || refused.has(field.input)),
    );
    if (widget !== undefined) {
      document
        .getElementById(`${idPrefix}widget-${widget.input}`)
        ?.querySelector<HTMLElement>("input, select, button, [role='checkbox']")
        ?.focus();
    }
  };

  const submit = async (event: SubmitEvent) => {
    event.preventDefault();
    if (busyRef.current) return;
    setSubmitted(true);
    const fieldsOk = form.check();
    const widgetsOk = fields.every(
      (field) => field.type !== "widget" || widgetProblem(field.input) === null,
    );
    if (!fieldsOk || !widgetsOk) {
      requestAnimationFrame(() => {
        focusFirstProblem();
      });
      return;
    }
    const start = form.values.fields;
    const sent: Record<string, unknown> = { ...props.input, ...inputOf(fields, start) };
    if (description.version !== null) {
      sent["base_version"] = basisRef.current.version;
    }
    busyRef.current = true;
    setBusy(true);
    props.onSaving?.(true);
    setSummary([]);
    setOwnRefusal(null);
    setWidgetRefusals([]);
    try {
      const shown = basisOf(versionOf(latest.current), initialValues(fields, latest.current));
      saving.current = true;
      const output = await data.dispatchByName(description.action, sent).finally(() => {
        saving.current = false;
      });
      const savedVersion = versionOf(output);
      replaced.current = savedVersion === null ? shown : null;
      const typed = form.values;
      if (description.mode === "create" || typed.fields === start) {
        form.loadDocument({ slug: "", fields: typed.fields }, 0);
      } else {
        // What was sent is saved; what was typed since then stays an edit.
        const stored = { slug: "", fields: start };
        form.loadDocument(stored, 0);
        form.mergeWith(typed, stored, 0);
      }
      basisRef.current = basisOf(savedVersion ?? basisRef.current.version, start);
      // The saved record comes with the screen's reload, or came before this answer did.
      takeRecord();
      await props.onDone(output, sent);
    } catch (error) {
      takeRecord();
      const failure =
        error instanceof AdminError ? error : new AdminError("internal", 0, String(error));
      if (failure.kind === "validation_failed") {
        form.refuse(failure);
        const inputs = new Set(fields.map((field) => field.input));
        const problems = fieldProblems(failure);
        setSummary(
          problems
            .filter((problem) => !inputs.has(inputOfPath(problem.path)))
            .map((problem) => tMessage(problem.key, problem.args)),
        );
        // A widget shows the server's problems on its input (or below it) itself.
        const refusals = problems
          .filter((problem) => widgetInputs.has(inputOfPath(problem.path)))
          .map((problem) => ({
            input: inputOfPath(problem.path),
            value: form.values.fields[inputOfPath(problem.path)],
            text: tMessage(problem.key, problem.args),
          }));
        setWidgetRefusals(refusals);
        const refused = new Set(refusals.map((refusal) => refusal.input));
        requestAnimationFrame(() => {
          focusFirstProblem(refused);
        });
      } else if (failure.kind === "stale_version" && description.version !== null) {
        const info = staleInfo(failure);
        setConflict({
          actor: actorText(info?.actor ?? null, describedResources).text,
          time: info?.at === null || info === null ? "" : formatTime(info.at, zone),
        });
      } else {
        const own = props.parted === true ? conflictText(failure, description.errors) : null;
        if (own === null) props.onError(failure);
        else setOwnRefusal(own);
      }
    } finally {
      busyRef.current = false;
      setBusy(false);
      props.onSaving?.(false);
    }
  };

  const reloadRecord = async () => {
    setConflict(null);
    const source = props.source;
    if (source === null || source === undefined) return;
    try {
      const record = await data.readByName(source.read, { [source.keyInput]: source.id });
      const held = initialValues(fields, record);
      basisRef.current = basisOf(versionOf(record), held);
      latest.current = record;
      form.loadDocument({ slug: "", fields: held }, 0);
      // The rows behind the form: a leaf slot's own, else the screen's.
      void (scope.slot?.reload?.() ?? router.reload());
    } catch (error) {
      props.onError(
        error instanceof AdminError ? error : new AdminError("internal", 0, String(error)),
      );
    }
  };

  const contextValue = useMemo<FormContextValue>(
    () => ({ form, readOnly: false, editShared: true, groupName: "", leaf: null, idPrefix }),
    [form, idPrefix],
  );

  /** The form's parts: a core form's own, else one with the name of what it is about. */
  const partsOf = (): { heading: string; hint: string | null; fields: FormFieldJson[] }[] => {
    const parts = formParts(description.action);
    if (parts === null) {
      return [{ heading: textOf(resource.singular, textScope), hint: null, fields }];
    }
    return parts.map((part) => ({
      heading: t(part.heading),
      hint: part.hint === null ? null : t(part.hint),
      fields: fields.filter((field) => part.fields.includes(field.input)),
    }));
  };

  /** A field of the form; `heading` is that of its part, which a widget does not repeat. */
  const renderField = (field: FormFieldJson, heading: string | null) => {
    if (field.type !== "widget") {
      const fieldDescription = described.fields.find((entry) => entry.handle === field.input);
      return fieldDescription === undefined ? null : (
        <Field
          key={field.input}
          field={fieldDescription}
          name={`fields.${field.input}`}
          path={[{ field: field.input }]}
        />
      );
    }
    const label = textOf(field.label, textScope);
    const problem = submitted ? widgetError(field.input) : null;
    const setValue = (value: unknown) => {
      form.setValue(`fields.${field.input}`, value);
    };
    return (
      <div key={field.input} id={`${idPrefix}widget-${field.input}`}>
        {field.widget === "scope_matrix" ? (
          <widgets.scope_matrix.Editor
            label={label}
            value={values[field.input]}
            onChange={setValue}
            error={problem}
          />
        ) : field.widget === "role_assignments" ? (
          <widgets.role_assignments.Editor
            label={label}
            hideLabel={label === heading}
            value={values[field.input]}
            onChange={setValue}
            roles={roles}
            error={problem}
          />
        ) : (
          <InlineError>{t("resource.unsupported")}</InlineError>
        )}
      </div>
    );
  };
  const submitButton = (
    <Button type="submit" variant="primary" busy={busy}>
      {textOf(description.submit, textScope)}
    </Button>
  );

  return (
    <FormContext.Provider value={contextValue}>
      <form
        noValidate
        {...(props.formId === undefined ? {} : { id: props.formId })}
        className={props.parted === true ? "flex flex-col" : "flex flex-col gap-5"}
        data-dirty={dirty ? "true" : "false"}
        onSubmit={(event) => {
          void submit(event);
        }}
      >
        {ownRefusal === null ? null : (
          <div className={props.parted === true ? "pt-5" : undefined}>
            <Banner tone="warning" alert title={textOf(ownRefusal, textScope)}>
              {hintOf(ownRefusal) ?? undefined}
            </Banner>
          </div>
        )}
        {summary.length === 0 ? null : (
          <div className={props.parted === true ? "pt-5" : undefined}>
            <Banner tone="danger" title={t("resource.formProblems")}>
              {summary.join(" ")}
            </Banner>
          </div>
        )}
        {props.parted === true
          ? partsOf().map((part, index) => (
              <Part key={index} heading={part.heading} hint={part.hint}>
                {part.fields.map((field) => renderField(field, part.heading))}
              </Part>
            ))
          : fields.map((field) => renderField(field, null))}
        {props.formId === undefined ? (
          props.actions === undefined ? (
            <div className={props.parted === true ? "py-5" : undefined}>{submitButton}</div>
          ) : (
            <DialogActions>
              {props.actions}
              {submitButton}
            </DialogActions>
          )
        ) : null}
      </form>
      {guard}
      <AlertDialog
        open={conflict !== null}
        onOpenChange={(open) => {
          if (!open) setConflict(null);
        }}
        title={t("resource.conflict.title", { type: textOf(resource.singular, textScope) })}
        description={t("resource.conflict.text", {
          actor: conflict?.actor ?? "",
          time: conflict?.time ?? "",
        })}
        closeButton
        initialFocus={cancelRef}
      >
        <Button
          ref={cancelRef}
          onClick={() => {
            setConflict(null);
          }}
        >
          {t("common.cancel")}
        </Button>
        <Button
          variant="primary"
          onClick={() => {
            void reloadRecord();
          }}
        >
          {t("resource.conflict.reload")}
        </Button>
      </AlertDialog>
    </FormContext.Provider>
  );
}
