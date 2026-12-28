import { Drawing, PANEL } from "./shared";

/** The drawing of a panel without items: a form in front, and the item it makes behind it. */
export function ListEmptyDrawing() {
  return (
    <Drawing>
      <g className="stroke-illustration-line" strokeLinejoin="round">
        <g transform="translate(54 -17)">
          <path d={PANEL} className="fill-surface" strokeWidth={1.3} />
          <path d="M134 63L205 104M134 80L214 126M134 102L183 130" strokeWidth={1.6} />
        </g>
        <g transform="translate(-32 10)">
          <path d={PANEL} className="fill-surface" strokeWidth={1.3} />
          <g transform="translate(134 60) skewY(30)">
            <path d="M0 0H43M0 32H65" strokeWidth={1.7} />
            <path d="M0 8H91V24H0ZM0 40H91V56H0Z" className="stroke-accent" strokeWidth={1.4} />
          </g>
        </g>
      </g>
      <path
        d="M212 135L286 91M213 162L288 119"
        className="stroke-accent"
        strokeDasharray="4 4"
        strokeWidth={1.1}
      />
    </Drawing>
  );
}
