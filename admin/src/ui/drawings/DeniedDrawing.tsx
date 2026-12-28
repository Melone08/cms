import { Drawing, PANEL, StatusDimension } from "./shared";

/** The drawing of the permission-denied screen: a hatched panel with a lock. */
export function DeniedDrawing() {
  return (
    <Drawing>
      <path
        d={PANEL}
        className="fill-surface stroke-illustration-line"
        strokeWidth={1.3}
        strokeLinejoin="round"
      />
      <path
        d="M119 46L130 41.3M119 56L140 47.1M119 66L150 52.9M119 76L160 58.7M119 86L170 64.4M119 96L180 70.2M119 106L190 76M119 116L200 81.7M119 126L210 87.5M122 134.7L220 93.3M132 140.5L230 99M142 146.3L240 104.8M152 152L242 114M162 157.8L242 124M172 163.6L242 134M182 169.4L242 144M192 175.1L242 154M202 180.9L242 164M212 186.7L242 174M222 192.4L242 184M232 198.2L242 194"
        className="stroke-illustration-line"
        strokeWidth={0.95}
        opacity={0.42}
      />
      <g
        transform="translate(166 98) skewY(30)"
        className="fill-surface stroke-accent"
        strokeWidth={1.7}
      >
        <path d="M5 11V5a9 9 0 0 1 18 0v6" />
        <rect y={11} width={28} height={22} rx={1} />
        <path d="M14 19v6" />
      </g>
      <StatusDimension status="403" />
    </Drawing>
  );
}
