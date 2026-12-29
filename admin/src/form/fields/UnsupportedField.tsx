import { TriangleAlert } from "lucide-react";
import { t } from "../../i18n";
import { Notice } from "../../ui/Notice";
import { useRenderProbe } from "../Field";
import type { FieldProps } from "../registry";

/** A field type this admin does not know (a newer server): no control, the value untouched. */
export function UnsupportedField(props: FieldProps) {
  const { id } = props;
  useRenderProbe(props.name, "UnsupportedField");
  return (
    <div id={id} tabIndex={-1} data-unsupported="true">
      <Notice tone="warning" icon={TriangleAlert}>
        {t("field.unsupported")}
      </Notice>
    </div>
  );
}
