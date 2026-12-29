import { useEffect, useId, useRef, useState, type SubmitEvent } from "react";
import { enteredEmail, rememberEmail } from "../app/auth";
import { useDocumentTitle } from "../app/title";
import { useData } from "../data/context";
import { t } from "../i18n";
import { AUTH_BUTTON, AUTH_LINK, AuthCard } from "../ui/AuthCard";
import { Banner } from "../ui/Banner";
import { Button, buttonClass } from "../ui/Button";
import { Link } from "../ui/Link";
import { TextInput } from "../ui/TextInput";

/** The view `auth.forgot`: ask for a reset link. The answer is the same for every address. */
export default function View() {
  const data = useData();
  const textId = useId();
  const [email, setEmail] = useState(enteredEmail);
  const [sent, setSent] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const title = sent === null ? t("auth.forgot.title") : t("auth.forgot.sentTitle");
  useDocumentTitle(title);
  // The answer takes the place of the form with the focus, so the focus moves to it.
  const next = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (sent !== null) next.current?.querySelector("a")?.focus();
  }, [sent]);

  const submit = async (event: SubmitEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      await data.session("password_forgot", { email });
      setSent(email);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  if (sent !== null) {
    return (
      <AuthCard
        title={title}
        text={t("auth.forgot.sent", { email: sent })}
        textRole="status"
        textId={textId}
      >
        <div ref={next} className="contents">
          <Link
            to="/admin/login"
            plain
            aria-describedby={textId}
            className={buttonClass("primary", AUTH_BUTTON)}
          >
            {t("auth.forgot.back")}
          </Link>
          <Button
            variant="link"
            className={`${AUTH_LINK} text-base!`}
            onClick={() => {
              setSent(null);
            }}
          >
            {t("auth.forgot.other")}
          </Button>
        </div>
      </AuthCard>
    );
  }
  return (
    <AuthCard title={title} text={t("auth.forgot.text")}>
      {failed ? <Banner tone="danger" title={t("error.actionFailed")} /> : null}
      <form className="flex flex-col gap-5 max-md:gap-4.5" onSubmit={(event) => void submit(event)}>
        <TextInput
          label={t("auth.email")}
          type="email"
          name="email"
          autoComplete="username"
          autoFocus
          required
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            rememberEmail(event.target.value);
          }}
        />
        <Button type="submit" variant="primary" busy={busy} className={AUTH_BUTTON}>
          {t("auth.forgot.submit")}
        </Button>
      </form>
      <Link to="/admin/login" className={AUTH_LINK}>
        {t("auth.forgot.back")}
      </Link>
    </AuthCard>
  );
}
