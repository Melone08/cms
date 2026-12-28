import { Drawing } from "./shared";

/** The drawing of an empty folder of the library: an open folder on the isometric ground. */
export function AssetsEmptyDrawing() {
  return (
    <Drawing>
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
