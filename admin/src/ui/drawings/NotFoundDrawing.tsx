import { Drawing, PANEL, StatusDimension } from "./shared";

/** The drawing of the not-found screen: a panel that is not there, its footprint solid. */
export function NotFoundDrawing() {
  return (
    <Drawing>
      <path
        d={PANEL}
        className="stroke-illustration-line"
        strokeWidth={1.3}
        strokeDasharray="4 4"
        opacity={0.62}
      />
      <path d="M119 133L242 204" className="stroke-illustration-line" strokeWidth={1.6} />
      <path d="M100 121L75 106M252 211L268 219" className="stroke-accent" strokeWidth={1.4} />
      <StatusDimension status="404" />
    </Drawing>
  );
}
