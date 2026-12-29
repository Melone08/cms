/** A site by its name with its locale after it: "Nederlands · nl" when it is read. */
export function SiteLocale({ name, locale }: { name: string; locale: string }) {
  return (
    <span className="min-w-0 text-base font-medium wrap-anywhere text-text">
      {name}
      {locale === "" ? null : (
        <>
          <span className="sr-only"> · </span>
          <span className="ml-[7px] text-xs font-normal text-muted">{locale}</span>
        </>
      )}
    </span>
  );
}
