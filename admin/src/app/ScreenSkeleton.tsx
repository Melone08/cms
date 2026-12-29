import { clsx } from "clsx";
import { useContext } from "react";
import { DescriptionContext } from "../data/resources";
import { Skeleton } from "../ui/Skeleton";

/**
 * Whether an admin path is that of a list, with its filters: a panel, the assets or the index of a
 * resource, an extension's included.
 */
export function useIsList(path: string): boolean {
  const { resources } = useContext(DescriptionContext);
  const place = path.replace(/^\/admin/, "").replace(/^\/sites\/[^/]+/, "/sites/{site}");
  return (
    place === "/assets" ||
    /^\/sites\/\{site\}\/panels\/[^/]+$/.test(place) ||
    resources.some((resource) => resource.paths.index === place)
  );
}

/** The widths of the bars of a row, so that the rows do not look alike. */
const TITLES = ["w-47", "w-58", "w-70", "w-82", "w-58"];

/**
 * What stands in the place of a screen that takes a while to load: the bars of a list for a list,
 * and those of a heading with a few fields for every other screen.
 */
export function ScreenSkeleton({ path }: { path: string }) {
  const list = useIsList(path);
  return (
    <div aria-busy="true">
      <div className="-mx-gutter -mt-gutter flex h-bar items-center border-b border-border-default px-gutter">
        <Skeleton className="h-6 w-65 max-w-full" />
      </div>
      {list ? (
        <>
          <div className="flex h-18 items-center gap-2.5">
            <Skeleton className="h-control w-67 max-md:w-full" />
            <Skeleton className="h-control w-36 max-md:hidden" />
            <Skeleton className="h-control w-38 max-md:hidden" />
          </div>
          <div className="-mx-gutter border-t border-border-default">
            {Array.from({ length: 10 }, (_, index) => (
              <div
                key={index}
                className="flex h-15.5 items-center gap-4 border-b border-border-default px-gutter md:pl-[calc(var(--spacing-gutter)+1rem)]"
              >
                <Skeleton className="size-4 shrink-0" />
                <span className="flex-1">
                  <Skeleton className={clsx("h-3 max-w-full", TITLES[index % TITLES.length])} />
                </span>
                <Skeleton className="h-5 w-21 shrink-0" />
                <span className="w-1/4 max-lg:hidden">
                  <Skeleton className="ml-auto h-3 w-30" />
                </span>
              </div>
            ))}
          </div>
        </>
      ) : (
        <div className="flex max-w-[836px] flex-col gap-7 pt-gutter">
          {["h-field", "h-field", "h-45"].map((height, index) => (
            <div key={index} className="flex flex-col gap-2.25">
              <Skeleton className={clsx("h-3", ["w-23", "w-33", "w-18"][index])} />
              <Skeleton className={height} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
