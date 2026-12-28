import { ArrowLeft } from "lucide-react";
import { ScreenHeading } from "../app/ScreenHeading";
import { t } from "../i18n";
import { buttonClass } from "../ui/Button";
import { DeniedDrawing } from "../ui/drawings/DeniedDrawing";
import { EMPTY_HEADING, EmptyState } from "../ui/EmptyState";
import { Icon } from "../ui/Icon";
import { Link } from "../ui/Link";

/** The permission-denied screen. */
export default function View() {
  return (
    <EmptyState
      fill="screen"
      drawing={<DeniedDrawing />}
      heading={<ScreenHeading title={t("error.denied")} className={EMPTY_HEADING} />}
      text={t("error.deniedText")}
    >
      <Link to="/admin" plain className={buttonClass("secondary")}>
        <Icon icon={ArrowLeft} name="arrow-left" />
        {t("error.home")}
      </Link>
    </EmptyState>
  );
}
