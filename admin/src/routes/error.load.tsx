import { useState } from "react";
import { useAdminRouter } from "../app/adminRouter";
import { LoadError } from "../app/LoadError";
import { useIsList } from "../app/ScreenSkeleton";
import { t } from "../i18n";

/** The load error of a screen, with "Try again", which reloads it in place. */
export default function View() {
  const router = useAdminRouter();
  const { query } = router.useScreen();
  const list = useIsList(window.location.pathname);
  const [busy, setBusy] = useState(false);
  return (
    <LoadError
      busy={busy}
      {...(list && Object.keys(query).length > 0 ? { text: t("error.loadText") } : {})}
      onRetry={() => {
        setBusy(true);
        void router.reload().finally(() => {
          setBusy(false);
        });
      }}
    />
  );
}
