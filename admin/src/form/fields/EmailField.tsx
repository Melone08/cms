import { Mail } from "lucide-react";
import { t } from "../../i18n";
import { Icon } from "../../ui/Icon";
import { useControlProps, useFieldValue, useInCell, useRenderProbe } from "../Field";
import type { FieldProps } from "../registry";
import { INPUT } from "./styles";

/** Email: the string as typed; the empty input is the empty value. */
export function EmailField(props: FieldProps) {
  useRenderProbe(props.name, "EmailField");
  const { value, setValue } = useFieldValue(props);
  const control = useControlProps(props);
  // The header of a table says what the column holds.
  const inCell = useInCell();
  return (
    <span className="relative flex items-center">
      {inCell ? null : (
        <span className="pointer-events-none absolute left-3 text-muted">
          <Icon icon={Mail} name="mail" />
        </span>
      )}
      <input
        {...control}
        type="email"
        placeholder={t("field.email.placeholder")}
        value={typeof value === "string" ? value : ""}
        onChange={(event) => {
          setValue(event.target.value === "" ? null : event.target.value);
        }}
        className={inCell ? INPUT : `${INPUT} pl-9`}
      />
    </span>
  );
}
