import type { ReactNode } from "react";
import { BrandLogo } from "./BrandLogo";

/** The one action of a sign-in screen, as wide and as high as its fields. */
export const AUTH_BUTTON = "h-11.5! w-full text-[0.9375rem]!";

/** The link below it. */
export const AUTH_LINK = "self-start text-base font-medium";

/**
 * The card of the sign-in screens: the heading with what it asks, and the form. Its four edges run
 * on as full-bleed hairlines, and the logo stands on the upper one (admin-visual.md 8.1).
 */
export function AuthCard({
  title,
  text,
  textRole,
  textId,
  children,
}: {
  title: string;
  /** A line below the heading. */
  text?: string;
  /** Set where the line answers what the user did. */
  textRole?: "status" | "alert";
  /** For what the line describes. */
  textId?: string;
  children: ReactNode;
}) {
  return (
    <div className="-mt-12 w-full max-w-[446px] max-md:-mt-6">
      <div className="px-10 pb-7 max-md:px-[23px] max-md:pb-5">
        <BrandLogo height={24} />
      </div>
      <div className="relative flex flex-col gap-5 border border-border-default bg-surface px-[39px] pt-9 pb-[38px] wrap-anywhere max-md:gap-4.5 max-md:px-[22px] max-md:pt-7 max-md:pb-[30px]">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-px left-1/2 h-px w-[200vw] -translate-x-1/2 bg-border-default"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-px left-1/2 h-px w-[200vw] -translate-x-1/2 bg-border-default"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 -left-px h-[200vh] w-px -translate-y-1/2 bg-border-default"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 -right-px h-[200vh] w-px -translate-y-1/2 bg-border-default"
        />
        <div className="flex flex-col gap-2.5">
          <h1 tabIndex={-1} className="text-xl font-semibold text-text outline-none">
            {title}
          </h1>
          {text === undefined ? null : (
            <p id={textId} role={textRole} className="text-base text-muted">
              {text}
            </p>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}
