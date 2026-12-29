import { ArrowLeft, FilePlusCorner } from "lucide-react";
import { useState } from "react";
import { useAdminRouter } from "../app/adminRouter";
import { previousScreen } from "../app/history";
import { ScreenHeading } from "../app/ScreenHeading";
import { t } from "../i18n";
import { buttonClass } from "../ui/Button";
import { EMPTY_HEADING, EmptyState } from "../ui/EmptyState";
import { Icon } from "../ui/Icon";
import { Link } from "../ui/Link";

/**
 * The screen of a leaf that cannot be created here, with a link back to the screen it was opened
 * from; a first screen of the document has none, so it leads to the site's panels.
 */
export default function View() {
  const { site } = useAdminRouter().useScreen().params;
  const [previous] = useState(() => previousScreen());
  const panel = previous === null || previous.includes("/panels/");
  return (
    <EmptyState
      fill="screen"
      icon={FilePlusCorner}
      heading={<ScreenHeading title={t("error.notAllowed")} className={EMPTY_HEADING} />}
      text={t("error.notAllowedText")}
    >
      <Link
        to={previous ?? (site === undefined ? "/admin" : `/admin/sites/${site}`)}
        plain
        className={buttonClass("secondary")}
      >
        <Icon icon={ArrowLeft} name="arrow-left" />
        {t(panel ? "error.notAllowedBack" : "error.back")}
      </Link>
    </EmptyState>
  );
}
