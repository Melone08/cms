import { RefreshCw } from "lucide-react";
import { Component, type ReactNode } from "react";
import { t } from "../i18n";
import { Banner } from "../ui/Banner";
import { Button } from "../ui/Button";
import { Icon } from "../ui/Icon";
import { ScreenError } from "./LoadError";

interface Props {
  children: ReactNode;
}

interface State {
  failed: boolean;
  attempt: number;
}

/** Catches a rendering error of the screen: shows the crash screen, whose "Try again" remounts it. */
export class ErrorBoundary extends Component<Props, State> {
  override state: State = { failed: false, attempt: 0 };

  static getDerivedStateFromError(): Partial<State> {
    return { failed: true };
  }

  override componentDidCatch(error: unknown): void {
    console.error(error);
  }

  override render(): ReactNode {
    if (this.state.failed) {
      return (
        <Crash
          onRetry={() => {
            this.setState((state) => ({ failed: false, attempt: state.attempt + 1 }));
          }}
        />
      );
    }
    return <ErrorBoundaryChild key={this.state.attempt}>{this.props.children}</ErrorBoundaryChild>;
  }
}

function ErrorBoundaryChild({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

function ReloadButton() {
  return (
    <Button
      onClick={() => {
        window.location.reload();
      }}
    >
      <Icon icon={RefreshCw} name="refresh-cw" />
      {t("error.reload")}
    </Button>
  );
}

/** The crash screen: "Reload page", and "Try again" when it can remount the screen. */
export function Crash({ onRetry }: { onRetry?: () => void }) {
  return (
    <ScreenError title={t("error.crashTitle")} text={t("error.crashText")}>
      <ReloadButton />
      {onRetry === undefined ? null : (
        <Button variant="link" onClick={onRetry}>
          {t("common.tryAgain")}
        </Button>
      )}
    </ScreenError>
  );
}

/** The same in the place of the header, above a screen that did load. */
export function HeaderCrash() {
  return (
    <div className="p-gutter pb-0">
      <Banner tone="danger" title={t("error.crashTitle")} actions={<ReloadButton />}>
        {t("error.crashText")}
      </Banner>
    </div>
  );
}
