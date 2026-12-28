import { Drawing, type DrawingProps } from "./shared";

/** The dots of the ground: every 20 px, 17 across and 10 down. */
const DOTS = Array.from({ length: 170 }, (_, index) => {
  const x = 32 + 20 * (index % 17);
  const y = 24 + 20 * Math.floor(index / 17);
  return `M${String(x)} ${String(y)}h.45`;
}).join("");

/** The drawing of an empty folder of the library: an open folder on the isometric ground. */
export function AssetsEmptyDrawing({ className }: DrawingProps) {
  return (
    <Drawing width={384} height={232} className={className}>
      <path
        d="M24 148L173 62L356 167M24 183L186 89L351 183M41 102L232 212M61 176L256 64M142 204L325 98"
        className="stroke-border-raised"
        strokeWidth={0.75}
      />
      <path
        d={DOTS}
        className="stroke-border-strong"
        opacity={0.57}
        strokeWidth={1.5}
        strokeLinecap="round"
      />
      <g className="stroke-illustration-line" strokeWidth={1.45} strokeLinejoin="round">
        <g className="fill-surface">
          <path d="M93 111V43L141 70L155 92L219 129V193Z" />
          <path d="M111 107V31L238 103V184L218 193Z" />
          <path d="M146 91V17L263 84V170L220 194Z" />
          <path d="M94 111L160 78L290 150L219 193Z" />
        </g>
        <path d="M219 193L280 158L302 84L240 119Z" className="fill-surface-sunken" />
        <path d="M94 111L113 42L240 115L219 193Z" className="fill-surface" />
      </g>
      <g className="stroke-accent" strokeWidth={1.5}>
        <path d="M126 70L187 105M122 82L171 110" />
        <circle cx={209} cy={127} r={7} />
      </g>
    </Drawing>
  );
}
