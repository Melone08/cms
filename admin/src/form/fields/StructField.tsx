import { groupOf, stringOption } from "../../data/schema";
import { FieldGrid } from "../FieldGrid";
import { useContext } from "react";
import { AloneContext, Field, useFormContext, useRenderProbe } from "../Field";
import { childPath } from "../paths";
import type { FieldProps } from "../registry";

/** Embedded struct: its fields, inside the field's group. */
export function StructField(props: FieldProps) {
  useRenderProbe(props.name, "StructField");
  const { form } = useFormContext();
  const alone = useContext(AloneContext);
  const group = groupOf(form.schema, stringOption(props.field, "group"));
  return (
    <div id={props.id} className={alone ? undefined : "border-l border-border-raised pl-4"}>
      <AloneContext.Provider value={false}>
        <FieldGrid fields={group?.fields ?? []}>
          {(field) => (
            <Field
              field={field}
              name={`${props.name}.${field.handle}`}
              path={childPath(props.path, { field: field.handle })}
            />
          )}
        </FieldGrid>
      </AloneContext.Provider>
    </div>
  );
}
