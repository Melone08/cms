import { ArrowLeft } from "lucide-react";
import { mayOpenTrash } from "../app/access";
import { ScreenHeading } from "../app/ScreenHeading";
import { useSession } from "../data/session";
import { t } from "../i18n";
import { buttonClass } from "../ui/Button";
import { NotFoundDrawing } from "../ui/drawings/NotFoundDrawing";
import { EMPTY_HEADING, EmptyState } from "../ui/EmptyState";
import { Icon } from "../ui/Icon";
import { Link } from "../ui/Link";

/** The not-found screen. A trashed item reads the same, so it also leads to the trash. */
export default function View() {
  const session = useSession();
  return (
    <EmptyState
      fill="screen"
      drawing={<NotFoundDrawing />}
      heading={<ScreenHeading title={t("error.notFound")} className={EMPTY_HEADING} />}
      text={t("error.notFoundText")}
    >
      <Link to="/admin" plain className={buttonClass("secondary")}>
        <Icon icon={ArrowLeft} name="arrow-left" />
        {t("error.home")}
      </Link>
      {mayOpenTrash(session) ? (
        <Link to="/admin/trash" className="text-base font-medium">
          {t("trash.view")}
        </Link>
      ) : null}
    </EmptyState>
  );
}
