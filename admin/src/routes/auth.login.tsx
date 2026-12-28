import { useEffect, useId, useRef, useState, type SubmitEvent } from "react";
import { useAdminRouter } from "../app/adminRouter";
import { appName } from "../app/appName";
import { enteredEmail, rememberEmail } from "../app/auth";
import { forgetFlash, takeFlash, type Flash } from "../app/flash";
import { signInTarget } from "../app/redirect";
import { useDocumentTitle } from "../app/title";
import { useData } from "../data/context";
import { AdminError, retryAfterSeconds } from "../data/errors";
import { t } from "../i18n";
import { AUTH_BUTTON, AUTH_LINK, AuthCard } from "../ui/AuthCard";
import { Banner } from "../ui/Banner";
import { Button } from "../ui/Button";
import { Link } from "../ui/Link";
import { PasswordInput, TextInput } from "../ui/TextInput";

/** The flash of the previous screen, read once when the screen mounts. */
function useFlash(): Flash | null {
  const [flash] = useState(() => takeFlash());
  useEffect(() => {
    forgetFlash();
  }, []);
  return flash;
}

/** The view `auth.login`: sign in to Oxleaf. */
export default function View() {
  const data = useData();
  const router = useAdminRouter();
  const screen = router.useScreen();
  const flash = useFlash();
  const title = t("auth.signIn.title", { app: appName() });
  useDocumentTitle(title);
  const alertId = useId();
  const passwordRef = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState(enteredEmail);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: SubmitEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      await data.session("sign_in", { email, password });
      // A full document load, so language, theme and session come from a fresh boot payload.
      window.location.assign(signInTarget(screen.query["redirect"]));
    } catch (failure) {
      const kind = failure instanceof AdminError ? failure.kind : "internal";
      setError(
        kind === "unauthenticated"
          ? t("auth.invalid")
          : kind === "rate_limited" && failure instanceof AdminError
            ? t("auth.throttled", { seconds: retryAfterSeconds(failure) ?? 60 })
            : t("error.actionFailed"),
      );
      setPassword("");
      passwordRef.current?.focus();
      setBusy(false);
    }
  };

  return (
    <AuthCard title={title}>
      {flash === null || error !== null ? null : (
        <Banner
          tone="success"
          title={flash === "signedOut" ? t("auth.signedOut") : t("auth.reset.done")}
        />
      )}
      {error === null ? null : (
        <div id={alertId}>
          <Banner tone="danger" title={error} />
        </div>
      )}
      <form className="flex flex-col gap-5 max-md:gap-4.5" onSubmit={(event) => void submit(event)}>
        <TextInput
          label={t("auth.email")}
          type="email"
          name="email"
          autoComplete="username"
          autoFocus
          required
          value={email}
          aria-describedby={error === null ? undefined : alertId}
          onChange={(event) => {
            setEmail(event.target.value);
            rememberEmail(event.target.value);
          }}
        />
        <PasswordInput
          ref={passwordRef}
          label={t("auth.password")}
          name="password"
          autoComplete="current-password"
          required
          value={password}
          aria-invalid={error === null ? undefined : true}
          aria-describedby={error === null ? undefined : alertId}
          onChange={(event) => {
            setPassword(event.target.value);
          }}
        />
        <Button type="submit" variant="primary" busy={busy} className={AUTH_BUTTON}>
          {t("auth.signIn.submit")}
        </Button>
      </form>
      <Link to="/admin/forgot-password" className={AUTH_LINK}>
        {t("auth.forgot.link")}
      </Link>
    </AuthCard>
  );
}
