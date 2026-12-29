/** The keys of a shortcut, in the form of the platform. */
export function Kbd({ children }: { children: string }) {
  return (
    <kbd className="inline-flex shrink-0 rounded-sm border border-border-raised bg-surface px-1.25 py-px font-sans text-xs font-medium whitespace-nowrap text-muted">
      {children}
    </kbd>
  );
}
